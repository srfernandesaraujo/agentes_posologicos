// Agente master criador de skills (Fase 3).
// Recebe { requestId } (chamada interna com service role, vinda do roteador) ou { topic, details? }
// (admin logado). Responde na hora e gera em segundo plano: plano -> busca PubMed (por código) ->
// redação -> grava como RASCUNHO em library_skills. Nada vai ao ar sem aprovação do admin.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { callWithFallback, getOrderedKeysWithAdminFallback } from "../_shared/llmProvider.ts";
import { searchPubmed, scrubUnknownPmids, formatPubmedForPrompt, type PubmedArticle } from "../_shared/pubmedSearch.ts";
import { buildSourcesFile, normalizeGenerated, parseJsonLoose, slugify } from "../_shared/skillGenCore.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// Modelos mais fortes por provedor (o "agente master"); o restante usa o padrão da chave.
const STRONG_MODELS: Record<string, string> = {
  google: "gemini-3.1-pro-preview", // 2.5-pro devolve 404 em contas novas
  openai: "gpt-4o",
  anthropic: "claude-sonnet-4-20250514",
  openrouter: "google/gemini-2.5-pro",
};

const PLAN_PROMPT = (topic: string, details: string) => `Você planeja uma "skill" para agentes de IA de uma plataforma de farmácia clínica e educação em saúde.
Skill = pacote de conhecimento de especialista: instruções passo a passo, fórmulas, critérios, modelos e checklists que um agente consulta ao executar uma tarefa.

TEMA: ${topic}
CONTEXTO: ${details || "(nenhum)"}

Responda SOMENTE com JSON:
{"name":"nome curto em português","slug":"kebab-case","clinical":true|false,"pubmed_queries":["até 3 consultas em inglês, específicas"],"outline":"tópicos que a skill deve cobrir"}
"clinical" = true se envolve conduta, dose, interação, diagnóstico ou qualquer afirmação de saúde que exija evidência.`;

const WRITE_PROMPT = (topic: string, details: string, plan: any, pubmed: string) => `Você é o agente master de criação de skills. Escreva a skill completa e utilizável.

TEMA: ${topic}
CONTEXTO: ${details || "(nenhum)"}
PLANO: ${JSON.stringify(plan)}

EVIDÊNCIA DISPONÍVEL (PubMed):
${pubmed || "(nenhuma pesquisa feita — tema não clínico)"}

REGRAS INEGOCIÁVEIS:
1. Cite artigos SOMENTE pelo PMID listado acima. Nunca invente PMID, autor, ano, número, estatística ou citação literal.
2. Toda afirmação clínica que NÃO vier das fontes acima deve terminar com "[conhecimento geral — verificar]".
3. Doses, limites e valores de referência: inclua só o que tiver certeza e sempre oriente conferir bula/diretriz vigente. Prefira ensinar o PROCEDIMENTO e a fórmula a listar números soltos.
4. Estrutura obrigatória de instructions_md: "## Quando usar", "## Quando NÃO usar", "## Dados de entrada necessários", "## Procedimento passo a passo", "## Fórmulas e critérios", "## Formato da resposta", "## Alertas e limites". Em português do Brasil.
5. Para fórmulas matemáticas use LaTeX entre $$ ... $$.
6. "files": 0 a 4 arquivos de apoio úteis (ex.: "referencias/tabela.md", "modelos/relatorio.md", "checklists/conferencia.md"). Não crie "fontes.md" (é gerado pelo sistema).
7. "description": 1 a 2 linhas dizendo QUANDO usar a skill (é o que o roteador lê).

Responda SOMENTE com JSON:
{"name":"","slug":"","description":"","instructions_md":"","files":[{"path":"","content":""}]}`;

async function generate(admin: any, requestId: string) {
  const fail = async (msg: string) => {
    await admin.from("library_skill_requests").update({ status: "failed", error: msg.slice(0, 500) }).eq("id", requestId);
    console.warn("skill-generate failed:", msg);
  };
  try {
    const { data: req } = await admin.from("library_skill_requests").select("*").eq("id", requestId).single();
    if (!req) return;
    await admin.from("library_skill_requests").update({ status: "generating", error: null }).eq("id", requestId);

    const keys = await getOrderedKeysWithAdminFallback(admin, null);
    if (!keys.length) return await fail("Nenhuma chave de IA disponível na conta admin");
    const call = (prompt: string, maxTokens: number, timeoutMs: number, strong: boolean) => callWithFallback(admin, keys, {
      messages: [{ role: "user", content: prompt }], temperature: 0.3, mode: "json", maxTokens, timeoutMs,
      modelOverridePerProvider: strong ? STRONG_MODELS : undefined,
    });

    // 1) Plano
    // (planejar é tarefa simples: modelo rápido, com folga de tokens)
    const planRes = await call(PLAN_PROMPT(req.topic, req.details || ""), 3000, 45000, false);
    const plan = planRes?.ok ? parseJsonLoose<any>(planRes.output || "") : null;
    if (!plan) {
      console.warn("skill-generate plan raw:", planRes?.ok ? (planRes.output || "").slice(0, 500) : planRes?.errorText);
      return await fail(`Não consegui planejar a skill: ${planRes?.ok ? `resposta inválida (${(planRes.output || "").slice(0, 120)})` : (planRes?.errorText || "nenhum provedor respondeu")}`);
    }

    // 2) Evidência (busca feita por código; o modelo só recebe o que voltou)
    const articles: PubmedArticle[] = [];
    let pubmedBlock = "";
    if (plan.clinical) {
      const queries: string[] = (Array.isArray(plan.pubmed_queries) ? plan.pubmed_queries : []).slice(0, 3).map(String);
      const results = await Promise.all(queries.map((q) => searchPubmed(q, 5)));
      const seen = new Set<string>();
      for (const r of results) for (const a of r.articles) if (!seen.has(a.pmid)) { seen.add(a.pmid); articles.push(a); }
      pubmedBlock = results.map((r) => formatPubmedForPrompt(r)).join("\n\n");
    }

    // 3) Redação
    const writePrompt = WRITE_PROMPT(req.topic, req.details || "", plan, pubmedBlock);
    let wr = await call(writePrompt, 14000, 100000, true);
    let gen = wr?.ok ? normalizeGenerated(parseJsonLoose<any>(wr.output || "")) : null;
    if (!gen) {
      // Modelo forte falhou ou veio inválido: tenta uma vez com o modelo padrão.
      console.warn("skill-generate: redação forte falhou, tentando modelo padrão:", wr?.ok ? (wr.output || "").slice(0, 300) : wr?.errorText);
      wr = await call(writePrompt, 14000, 100000, false);
      gen = wr?.ok ? normalizeGenerated(parseJsonLoose<any>(wr.output || "")) : null;
    }
    if (!wr?.ok) return await fail(`Falha na redação: ${wr?.errorText || "sem resposta dos provedores"}`);
    if (!gen) return await fail(`A skill gerada veio incompleta ou em formato inválido (${(wr.output || "").slice(0, 120)})`);

    // 4) Pós-processamento: remove PMIDs que o modelo citou fora da busca
    const allowed = articles.map((a) => a.pmid);
    let removedTotal = 0;
    const scrub = (t: string) => { const r = scrubUnknownPmids(t, allowed); removedTotal += r.removed; return r.text; };
    gen.instructions_md = scrub(gen.instructions_md);
    gen.files = gen.files.map((f) => ({ path: f.path, content: scrub(f.content) }));
    gen.files.push({ path: "fontes.md", content: buildSourcesFile(articles) });

    // 5) Grava como RASCUNHO (slug único)
    let slug = gen.slug || slugify(gen.name);
    const { data: clash } = await admin.from("library_skills").select("id").eq("slug", slug).maybeSingle();
    if (clash) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
    const { data: skill, error: insErr } = await admin.from("library_skills").insert({
      slug, name: gen.name, description: gen.description, instructions_md: gen.instructions_md,
      status: "draft", source: "generated", created_by: req.requested_by || null,
      generation_meta: {
        model: wr.model, provider: wr.provider, clinical: !!plan.clinical, request_id: requestId,
        pmids: allowed, unverified_pmids_removed: removedTotal,
        notice: "Gerada por IA. Revise conteúdo, fórmulas e fontes antes de aprovar.",
      },
    }).select("id").single();
    if (insErr || !skill) return await fail(`Erro ao salvar: ${insErr?.message}`);
    await admin.from("library_skill_files").insert(gen.files.map((f, i) => ({ skill_id: skill.id, path: f.path, content: f.content, sort_order: i })));
    await admin.from("library_skill_requests").update({ status: "done", skill_id: skill.id }).eq("id", requestId);
    console.log(`skill-generate: draft "${slug}" criada (${allowed.length} fontes, ${removedTotal} PMIDs removidos)`);
  } catch (e) {
    await fail((e as Error).message || "Erro inesperado");
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(supabaseUrl, serviceKey);
    const authHeader = req.headers.get("Authorization") || "";
    const internal = authHeader === `Bearer ${serviceKey}`;

    let callerId: string | null = null;
    if (!internal) {
      const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } } });
      const { data: { user } } = await userClient.auth.getUser();
      if (!user) return json({ error: "Não autenticado" }, 401);
      const { data: isAdmin } = await admin.rpc("has_role", { _user_id: user.id, _role: "admin" });
      if (!isAdmin) return json({ error: "Sem permissão" }, 403);
      callerId = user.id;
    }

    const body = await req.json().catch(() => ({}));
    let requestId = String(body.requestId || "");
    if (!requestId) {
      const topic = String(body.topic || "").trim();
      if (topic.length < 5) return json({ error: "Descreva o tema da skill (mín. 5 caracteres)" }, 400);
      const { data: row, error } = await admin.from("library_skill_requests").insert({
        topic: topic.slice(0, 300), details: String(body.details || "").slice(0, 3000) || null,
        origin: "manual", requested_by: callerId,
      }).select("id").single();
      if (error || !row) return json({ error: error?.message || "Erro ao criar pedido" }, 500);
      requestId = row.id;
    }

    const bg = generate(admin, requestId);
    const rt = (globalThis as any).EdgeRuntime;
    if (rt?.waitUntil) rt.waitUntil(bg); else bg.catch(() => {});
    return json({ ok: true, requestId });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
