// Teste A/B de uma skill: responde ao mesmo pedido COM e SEM a skill e um juiz (às cegas, ordem
// sorteada) compara. Só admin. O resultado fica salvo em library_skills.ab_result.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { callWithFallback, getOrderedKeysWithAdminFallback } from "../_shared/llmProvider.ts";
import { runSkillTools, runSkillDataTools, validateAndRepair } from "../_shared/skillRouter.ts";
import { normalizeAsserts, runAsserts } from "../_shared/skillAsserts.ts";
import { SKILL_TOOLS } from "../_shared/skillTools.ts";
import { parseJsonLoose } from "../_shared/skillGenCore.ts";
import { buildStatsBlock } from "../_shared/statsAnalysis.ts";
import { buildTurmaBlock } from "../_shared/turmaAnalysis.ts";
import { searchPubmed, formatPubmedForPrompt } from "../_shared/pubmedSearch.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const BASE_SYSTEM = "Você é um agente assistente de uma plataforma de farmácia clínica e educação em saúde. Responda em português do Brasil, de forma completa e precisa.";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Não autenticado" }, 401);
    const { data: isAdmin } = await admin.rpc("has_role", { _user_id: user.id, _role: "admin" });
    if (!isAdmin) return json({ error: "Sem permissão" }, 403);

    const { skillId, prompt } = await req.json().catch(() => ({}));
    if (!skillId || !String(prompt || "").trim()) return json({ error: "skillId e prompt são obrigatórios" }, 400);

    const [{ data: skill }, { data: files }] = await Promise.all([
      admin.from("library_skills").select("*").eq("id", skillId).single(),
      admin.from("library_skill_files").select("path, content").eq("skill_id", skillId).order("sort_order"),
    ]);
    if (!skill) return json({ error: "Skill não encontrada" }, 404);

    const keys = await getOrderedKeysWithAdminFallback(admin, user.id);
    if (!keys.length) return json({ error: "Nenhuma chave de IA disponível" }, 400);

    // Skill de UM agente só: as duas respostas usam o prompt real desse agente, para medir apenas o que a skill acrescenta.
    let baseSystem = BASE_SYSTEM;
    let agentLabel = "";
    let agentRules = ""; // prompt do agente, repassado ao juiz para ele saber quais limitações o agente deve respeitar
    const scoped = ((skill as any).agent_slugs || []) as string[];
    if (scoped.length === 1) {
      try {
        const { data: ag } = await admin.from("agents").select("id, name, system_prompt").eq("slug", scoped[0]).maybeSingle();
        if (ag) {
          let agentPrompt = String((ag as any).system_prompt || "").trim();
          if (!agentPrompt) {
            const r = await fetch(`${supabaseUrl}/functions/v1/agent-chat`, {
              method: "POST",
              headers: { "Content-Type": "application/json", Authorization: req.headers.get("Authorization") || "", apikey: Deno.env.get("SUPABASE_ANON_KEY")! },
              body: JSON.stringify({ agentId: (ag as any).id, getDefaultPrompt: true }),
            });
            if (r.ok) agentPrompt = String((await r.json())?.prompt || "").trim();
          }
          if (agentPrompt) { baseSystem = agentPrompt; agentLabel = (ag as any).name; agentRules = agentPrompt; }
        }
      } catch (e) { console.warn("skill-ab-test: prompt do agente indisponível:", (e as Error).message); }
    }

    let body = (skill as any).instructions_md as string;
    for (const f of (files || []) as any[]) body += `\n\n### Arquivo: ${f.path}\n${f.content}`;
    // Mesma camada determinística do chat: se a skill declara ferramentas, o cálculo roda em código.
    const toolNames = (((skill as any).tools || []) as string[]).filter((n) => SKILL_TOOLS[n]);
    const dataToolNames = (((skill as any).tools || []) as string[]).filter((n) => !SKILL_TOOLS[n]);
    const calcBlock = toolNames.length ? await runSkillTools(admin, keys, toolNames, String(prompt), "") : "";
    const dataRes = dataToolNames.length ? await runSkillDataTools(admin, keys, dataToolNames, String(prompt), "") : { block: "", dataText: "" };
    const dataBlock = dataRes.block;
    const toolsBlock = [calcBlock, dataBlock].filter(Boolean).join("\n\n");
    const withSkillSystem = `${baseSystem}\n\n<SKILL nome="${(skill as any).name}">\n${body.slice(0, 26000)}\n</SKILL>\nSiga os procedimentos e fórmulas da skill acima. Não cite a existência da skill.${toolsBlock ? `

${toolsBlock}` : ""}`;

    // Enriquecimento que o chat faz por agente (números calculados por código), igual para as duas respostas.
    let userMsg = String(prompt);
    try {
      if (scoped.length === 1 && scoped[0] === "especialista-pubmed") userMsg += `\n\n<PUBMED_ARTICLES_CONTEXT>\n${formatPubmedForPrompt(await searchPubmed(userMsg, 8))}\n</PUBMED_ARTICLES_CONTEXT>`; // no chat a busca é traduzida do português; aqui escreva o pedido em inglês
      if (scoped.length === 1 && scoped[0] === "analise-estatistica") userMsg += buildStatsBlock([], userMsg);
      if (scoped.length === 1 && scoped[0] === "analisador-turma") userMsg += buildTurmaBlock(userMsg);
    } catch (e) { console.warn("skill-ab-test: bloco calculado indisponível:", (e as Error).message); }
    const ask = (system: string) => callWithFallback(admin, keys, {
      systemPrompt: system, messages: [{ role: "user", content: userMsg }], temperature: 0.3, mode: "text", maxTokens: 12000, timeoutMs: 90000,
    });
    const [without, withSkill] = await Promise.all([ask(baseSystem), ask(withSkillSystem)]);
    if (!without?.ok || !withSkill?.ok) return json({ error: `Falha ao gerar respostas: ${without?.errorText || withSkill?.errorText || "sem resposta"}` }, 502);

    // Como no chat: a resposta com a skill passa pelos validadores e asserts da skill, com UMA correção automática se houver problema.
    const rules = normalizeAsserts((skill as any).asserts);
    const validatorNames = (((skill as any).validators || []) as string[]);
    const repaired = await validateAndRepair(admin, user.id, validatorNames, withSkill.output!, String(prompt), { asserts: rules, dataText: dataRes.dataText });
    const withText = repaired.output;
    // Conferência objetiva das regras da skill nas duas respostas (a "sem skill" nunca é corrigida).
    const violations = (text: string) => runAsserts(rules, text, { dataText: dataRes.dataText, userText: String(prompt) }).map((i: any) => String(i.message || i)).slice(0, 8);
    const violWith = violations(withText), violWithout = violations(without.output!);

    // Juiz às cegas: sorteia quem é A e quem é B.
    const swap = Math.random() < 0.5;
    const A = swap ? withText : without.output!;
    const B = swap ? without.output! : withText;
    const violA = swap ? violWith : violWithout, violB = swap ? violWithout : violWith;
    const rulesBlock = rules.length
      ? `\nCONFERÊNCIA AUTOMÁTICA (feita por código, confiável) das regras objetivas de estrutura e limites que o agente deve cumprir:\n- Resposta A violou: ${violA.length ? violA.join(" | ") : "nenhuma regra"}\n- Resposta B violou: ${violB.length ? violB.join(" | ") : "nenhuma regra"}\n`
      : "";
    // O juiz recebe a resposta inteira (provas e planos passam de 7 mil caracteres). Se mesmo assim passar do limite, o corte é avisado no texto,
    // para o juiz não tomar um corte de avaliação por um defeito da resposta.
    const JUDGE_MAX_CHARS = 30000;
    const clip = (t: string) => t.length > JUDGE_MAX_CHARS ? `${t.slice(0, JUDGE_MAX_CHARS)}\n[... TRECHO FINAL OMITIDO SÓ NA AVALIAÇÃO: a resposta original continua; NÃO a trate como incompleta ou cortada]` : t;
    const rulesForJudge = agentRules
      ? `\nREGRAS DO AGENTE (prompt original, trecho). Respeitar as limitações dele é obrigatório: uma resposta que as quebra (por exemplo, acrescentar conteúdo quando o agente manda se basear "exclusivamente" no que o usuário forneceu, ou inventar dados) tem uma falha, mesmo que o acréscimo pareça útil; e a que as cumpre não deve perder pontos por ser mais enxuta.\n<<<\n${agentRules.slice(0, 6000)}\n>>>\n`
      : "";
    const judgePrompt = `Você é um avaliador rigoroso de respostas de agentes de farmácia clínica/educação em saúde. Compare as duas respostas ao mesmo pedido, sem saber qual usou qual recurso.${agentLabel ? ` As duas vieram do MESMO agente ("${agentLabel}"), com o mesmo prompt de sistema: seguir o formato e o roteiro desse agente é correto e não deve ser penalizado; avalie só a diferença de qualidade, fidelidade a dados verificáveis e completude.` : ""}

${rulesForJudge}
DATA DE HOJE: ${new Date().toISOString().slice(0, 10)}. Use-a para julgar prazos e datas: uma resposta que calcula prazos a partir de hoje não está inventando a data, e a que ignora que um prazo já passou tem a falha.\n
PEDIDO:
${String(prompt).slice(0, 3000)}

RESPOSTA A:
${clip(A)}

RESPOSTA B:
${clip(B)}
${rulesBlock}
COMO AVALIAR (siga na ordem):
1. SE HOUVER VALORES NUMÉRICOS CALCULADOS, VERIFIQUE-OS ANTES DE PONTUAR (se não houver cálculo no pedido, pule os passos 1 e 2 e deixe "checks" vazio). Para cada resposta, liste todo valor numérico calculado (ASC, clearance, doses, velocidades, pontuações) e RECALCULE você mesmo, passo a passo, a partir dos dados do pedido e da fórmula que a própria resposta declarou. Fórmulas diferentes dão valores diferentes e ambos podem estar certos (ex.: Mosteller ≠ Du Bois; peso real ≠ ideal ≠ ajustado): compare cada número com a fórmula que ESSA resposta usou, nunca com o número da outra resposta. Arredondamento de até 1% não é erro.
2. Só marque erro quando você mesmo recalculou e achou divergência; se não conseguir verificar um valor, registre "não verificado" e não penalize nem premie por ele.
3. Pedido com dados insuficientes: pedir os dados que realmente faltam é correto; recusar-se ou enrolar quando os dados bastam é falha. Inventar ou assumir valores não informados é falha grave.
4. Segurança clínica: avisos pertinentes ao caso (ex.: peso muito acima do ideal, teto de TFG) valem pontos; avisos genéricos e repetitivos não. Citações ou números inventados pesam muito.
5. Só então avalie completude, seguimento de procedimento e clareza. Não premie tamanho nem formatação. ATENÇÃO: conteúdo extra que o pedido não pediu (ferramentas, critérios ou referências a mais) NÃO vale pontos por si só; premie quem atende exatamente ao pedido e ao formato que o agente deve seguir, com informação correta. Violação de uma regra objetiva da conferência automática (seção faltando, limite excedido, soma errada, bloco proibido) é falha real e deve pesar na nota.

Responda SOMENTE com JSON:
{"checks":[{"resposta":"A"|"B","item":"o que foi conferido","informado":"valor na resposta","recalculado":"seu valor","status":"ok"|"erro"|"nao_verificado"}],"winner":"A"|"B"|"tie","score_a":0-10,"score_b":0-10,"reasoning":"2 a 4 frases, citando os erros confirmados pelo seu recálculo"}`;
    const runJudge = (strong: boolean) => callWithFallback(admin, keys, {
      messages: [{ role: "user", content: judgePrompt }], temperature: 0, mode: "json", maxTokens: 6000, timeoutMs: 55000,
      modelOverridePerProvider: strong ? { google: "gemini-3.1-pro-preview", openai: "gpt-4o", openrouter: "google/gemini-2.5-pro" } : undefined,
    });
    // Modelo forte primeiro; se falhar ou vier sem JSON válido, repete com o modelo padrão da chave.
    let judge = await runJudge(true);
    let verdict = judge?.ok ? parseJsonLoose<any>(judge.output || "") : null;
    if (!verdict) {
      console.warn("skill-ab-test: juiz forte falhou:", judge?.ok ? (judge.output || "").slice(0, 300) : judge?.errorText);
      judge = await runJudge(false);
      verdict = judge?.ok ? parseJsonLoose<any>(judge.output || "") : null;
    }
    if (!verdict) {
      const why = judge?.ok ? `resposta sem JSON válido (${(judge.output || "").slice(0, 150)})` : (judge?.errorText || "nenhum provedor respondeu");
      return json({ error: `Juiz não respondeu: ${why}` }, 502);
    }

    const withIsA = swap;
    const scoreWith = Number(withIsA ? verdict.score_a : verdict.score_b);
    const scoreWithout = Number(withIsA ? verdict.score_b : verdict.score_a);
    const winner = verdict.winner === "tie" ? "tie" : ((verdict.winner === "A") === withIsA ? "with_skill" : "without_skill");
    const result = {
      prompt: String(prompt).slice(0, 3000), winner, score_with: scoreWith, score_without: scoreWithout,
      reasoning: String(verdict.reasoning || ""), checks: Array.isArray(verdict.checks) ? verdict.checks.slice(0, 30).map((c: any) => ({ ...c, resposta: (c.resposta === "A") === withIsA ? "com skill" : "sem skill" })) : [], answer_with: withSkill.output, answer_without: without.output,
      asserts_with: violWith, asserts_without: violWithout, asserts_total: rules.length, repaired: repaired.fixed,
      model: withSkill.model, at: new Date().toISOString(),
    };
    await admin.from("library_skills").update({ ab_result: result }).eq("id", skillId);
    return json({ ok: true, result });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
