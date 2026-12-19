// Roteador de skills: dado o pedido do usuário, escolhe (com um modelo barato) quais skills
// aprovadas da biblioteca se aplicam e devolve um bloco <SKILLS_CARREGADAS> para o prompt.
// Divulgação progressiva: o modelo só vê nome+descrição; o conteúdo só entra se for escolhido.
import { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { callWithFallback, getOrderedKeysWithAdminFallback } from "./llmProvider.ts";
import { SKILL_VALIDATORS, runValidators, buildRepairPrompt } from "./skillValidators.ts";
import { SKILL_TOOLS, buildToolExtractionPrompt, parseToolCalls, runToolCalls } from "./skillTools.ts";
import { buildDataExtractionPrompt, parseDataCalls, runDataCalls, type DataTool } from "./skillDataTools.ts";
import { normalizeAsserts, runAsserts, type AssertRule } from "./skillAsserts.ts";

const MAX_SKILLS = 2;
const MAX_CHARS_PER_SKILL = 14000;
const MAX_FILE_CHARS_PER_SKILL = 12000; // orçamento só dos arquivos de apoio de cada skill

// Primeira linha do arquivo: <!-- quando: descrição de quando carregar -->
function fileHint(content: string): string {
  const m = (content || "").match(/^\s*<!--\s*quando:\s*([\s\S]*?)-->/i);
  return m ? m[1].trim() : "";
}
const MIN_INPUT_CHARS = 12;

/**
 * Camada determinística: um modelo barato só EXTRAI parâmetros do pedido; o cálculo roda em código (skillTools.ts).
 * Devolve o bloco <RESULTADOS_CALCULADOS>/<DADOS_PENDENTES_CALCULO> ou "" (falha silenciosa).
 */
export async function runSkillTools(
  admin: SupabaseClient, keys: any[], toolNames: string[], input: string, recent: string,
): Promise<string> {
  try {
    const tools = toolNames.map((n) => SKILL_TOOLS[n]).filter(Boolean);
    if (tools.length === 0) return "";
    const res = await callWithFallback(admin, keys, {
      messages: [{ role: "user", content: buildToolExtractionPrompt(tools, input, recent) }],
      temperature: 0, mode: "json", maxTokens: 700, timeoutMs: 10000,
    });
    if (!res?.ok || !res.output) return "";
    return runToolCalls(parseToolCalls(res.output, tools.map((t) => t.name)));
  } catch (e) {
    console.warn("runSkillTools error:", (e as Error).message);
    return "";
  }
}

/**
 * Ferramentas de dados (consultas HTTP configuradas no banco): o modelo barato só escolhe consultas e termos;
 * a chamada, a lista de domínios permitidos e a formatação são código (skillDataTools.ts). Falha silenciosa.
 */
export async function runSkillDataTools(
  admin: SupabaseClient, keys: any[], toolNames: string[], input: string, recent: string,
): Promise<{ block: string; dataText: string }> {
  const empty = { block: "", dataText: "" };
  try {
    if (toolNames.length === 0) return empty;
    const [{ data: toolRows }, { data: domainRows }] = await Promise.all([
      admin.from("skill_data_tools").select("*").in("name", toolNames).eq("status", "approved"),
      admin.from("skill_tool_domains").select("domain"),
    ]);
    const tools = (toolRows || []) as unknown as DataTool[];
    if (tools.length === 0) return empty;
    const res = await callWithFallback(admin, keys, {
      messages: [{ role: "user", content: buildDataExtractionPrompt(tools, input, recent) }],
      temperature: 0, mode: "json", maxTokens: 500, timeoutMs: 10000,
    });
    if (!res?.ok || !res.output) return empty;
    const calls = parseDataCalls(res.output, tools.map((t) => t.name));
    if (calls.length === 0) return empty;
    return await runDataCalls(tools, calls, {
      domains: (domainRows || []).map((d: any) => d.domain),
      getSecret: (n) => Deno.env.get(n),
    });
  } catch (e) {
    console.warn("runSkillDataTools error:", (e as Error).message);
    return empty;
  }
}

export type AgentSkillConfig = { mode: "auto" | "selected" | "off"; skillIds: string[]; alwaysIds?: string[] };

/** Lê o modo de skills e as skills vinculadas de um agente (nativo ou personalizado). Falha = comportamento padrão (auto). */
export async function loadAgentSkillConfig(
  admin: SupabaseClient, agentType: "native" | "custom", agentId: string, rawMode?: string | null,
): Promise<AgentSkillConfig> {
  const mode = rawMode === "selected" || rawMode === "off" ? rawMode : "auto";
  if (mode === "off") return { mode, skillIds: [] };
  try {
    let { data, error } = await admin.from("agent_library_skills").select("skill_id, always_on").eq("agent_type", agentType).eq("agent_id", agentId);
    if (error) ({ data } = await admin.from("agent_library_skills").select("skill_id").eq("agent_type", agentType).eq("agent_id", agentId) as any);
    return { mode, skillIds: (data || []).map((r: any) => r.skill_id), alwaysIds: (data || []).filter((r: any) => r.always_on).map((r: any) => r.skill_id) };
  } catch (_) {
    return { mode: "auto", skillIds: [] };
  }
}

export async function buildSkillsContext(
  admin: SupabaseClient,
  opts: {
    agentSlug: string; userId: string | null; input: string; history?: Array<{ role: string; content: any }>;
    /** Só agentes nativos disparam a geração automática de skills; custom/squads apenas consomem a biblioteca. */
    allowGeneration?: boolean;
    /** Recebe os validadores (em código) das skills escolhidas, para conferir a resposta final. */
    out?: { validators: string[]; asserts?: AssertRule[]; dataText?: string };
    /** Configuração por agente (aba Skills do editor): auto = biblioteca toda; selected = só as vinculadas; off = nenhuma. */
    skillConfig?: AgentSkillConfig;
  },
): Promise<string> {
  try {
    const input = (opts.input || "").trim();
    if (input.length < MIN_INPUT_CHARS) return "";
    const skillMode = opts.skillConfig?.mode || "auto";
    if (skillMode === "off") return "";

    let { data: rows, error: rowsErr } = await admin
      .from("library_skills")
      .select("id, slug, name, description, agent_slugs, tools, validators, asserts")
      .eq("status", "approved");
    if (rowsErr) { // colunas novas ainda não migradas: segue sem elas em vez de desligar as skills
      ({ data: rows } = await admin.from("library_skills").select("id, slug, name, description, agent_slugs, tools:id, validators:id, asserts:id").eq("status", "approved") as any);
    }
    const allowedIds = new Set(opts.skillConfig?.skillIds || []);
    const catalog = (rows || []).filter(
      (s: any) => (!s.agent_slugs || s.agent_slugs.length === 0 || s.agent_slugs.includes(opts.agentSlug))
        && (skillMode !== "selected" || allowedIds.has(s.id)),
    );
    if (skillMode === "selected" && catalog.length === 0) return "";
    // Arquivos de apoio por skill (divulgação progressiva: o roteador vê só caminho + "quando carregar").
    const filesBySkill = new Map<string, Array<{ path: string; content: string; hint: string }>>();
    if (catalog.length) {
      const { data: allFiles } = await admin.from("library_skill_files")
        .select("skill_id, path, content, sort_order").in("skill_id", catalog.map((c: any) => c.id)).order("sort_order");
      for (const f of (allFiles || []) as any[]) {
        const arr = filesBySkill.get(f.skill_id) || [];
        arr.push({ path: f.path, content: f.content, hint: fileHint(f.content) });
        filesBySkill.set(f.skill_id, arr);
      }
    }
    const autoGen = opts.allowGeneration !== false && skillMode === "auto" && Deno.env.get("SKILLS_AUTO_GENERATE") !== "off";
    if (catalog.length === 0 && !autoGen) return "";

    const keys = await getOrderedKeysWithAdminFallback(admin, opts.userId, { excludeProviders: ["anthropic"] });
    if (keys.length === 0) return "";

    let inProgress = "";
    if (autoGen) {
      const [{ data: drafts }, { data: reqs }] = await Promise.all([
        admin.from("library_skills").select("name").eq("status", "draft").limit(40),
        admin.from("library_skill_requests").select("topic").in("status", ["pending", "generating"]).limit(40),
      ]);
      inProgress = [...(drafts || []).map((d: any) => d.name), ...(reqs || []).map((r: any) => r.topic)].map((t) => `- ${t}`).join("\n");
    }

    const recent = (opts.history || []).slice(-4)
      .map((m) => `${m.role}: ${typeof m.content === "string" ? m.content.slice(0, 400) : ""}`).join("\n");
    const list = catalog.length
      ? catalog.map((s: any) => `- ${s.slug}: ${s.name} — ${s.description}`).join("\n")
      : "(vazio)";
    const prompt =
`Você é o roteador de skills de um sistema de agentes. Dado o pedido do usuário, escolha até ${MAX_SKILLS} skills do catálogo que realmente ajudariam a executar a tarefa. Se nenhuma se aplicar claramente, devolva lista vazia. Não force escolha. Algumas skills têm arquivos de apoio (modelos, checklists, referências): para cada skill escolhida, liste em "files" apenas os arquivos cujo momento de uso ("carregar quando") corresponde a este pedido; não carregue arquivos desnecessários.

CATÁLOGO:
${list}

CONVERSA RECENTE:
${recent || "(início)"}

PEDIDO ATUAL:
${input.slice(0, 1500)}

${autoGen ? `LACUNA: se nenhuma skill do catálogo serve E o pedido é uma tarefa especializada e repetível (procedimento, cálculo, protocolo, método, formato técnico) em que instruções/fórmulas/referências específicas melhorariam muito a resposta, informe a lacuna. NÃO informe lacuna para conversa casual, perguntas simples, tarefas já bem cobertas pelo prompt do agente, ou temas já em elaboração.

JÁ EM ELABORAÇÃO (não peça de novo):
${inProgress || "(nada)"}

Responda SOMENTE com JSON: {"skills": [{"slug": "slug1", "files": ["caminho/arquivo.md"]}], "gap": null}  ou, com lacuna: {"skills": [], "gap": {"topic": "tema da skill que falta, curto e genérico (não o pedido literal)"}}` : `Responda SOMENTE com JSON: {"skills": [{"slug": "slug1", "files": ["caminho/arquivo.md"]}]}`}`;

    const res = await callWithFallback(admin, keys, {
      messages: [{ role: "user", content: prompt }],
      temperature: 0,
      mode: "json",
      maxTokens: 200,
      timeoutMs: 8000,
    });
    if (!res?.ok || !res.output) return "";
    const parsed = JSON.parse(res.output.replace(/^```json\s*|```$/g, "").trim());
    // Aceita ["slug"] (formato antigo: carrega todos os arquivos) ou [{slug, files}].
    const wantedFiles = new Map<string, string[] | null>();
    for (const w of (Array.isArray(parsed?.skills) ? parsed.skills : []) as any[]) {
      if (typeof w === "string") wantedFiles.set(w, null);
      else if (w && typeof w.slug === "string") wantedFiles.set(w.slug, Array.isArray(w.files) ? w.files.filter((x: any) => typeof x === "string") : []);
    }
    const alwaysOn = new Set(opts.skillConfig?.alwaysIds || []);
    const routed = catalog.filter((s: any) => wantedFiles.has(s.slug) && !alwaysOn.has(s.id)).slice(0, MAX_SKILLS);
    // Skills "sempre ligadas" no agente entram em toda conversa, além das que o roteador escolheu.
    const chosen = [...catalog.filter((s: any) => alwaysOn.has(s.id)), ...routed];
    if (chosen.length === 0) {
      const topic = typeof parsed?.gap?.topic === "string" ? parsed.gap.topic.trim() : "";
      if (autoGen && topic.length >= 5) await requestGeneration(admin, { topic, input, agentSlug: opts.agentSlug, userId: opts.userId });
      return "";
    }

    const blocks: string[] = [];
    for (const s of chosen as any[]) {
      const [{ data: full }, { data: files }] = await Promise.all([
        admin.from("library_skills").select("instructions_md").eq("id", s.id).single(),
        admin.from("library_skill_files").select("path, content").eq("skill_id", s.id).order("sort_order"),
      ]);
      let body = `${(full as any)?.instructions_md || ""}`;
      for (const f of (files || []) as any[]) body += `\n\n### Arquivo: ${f.path}\n${f.content}`;
      if (body.length > MAX_CHARS_PER_SKILL) body = body.slice(0, MAX_CHARS_PER_SKILL) + "\n...[skill truncada]";
      blocks.push(`<SKILL nome="${s.name}" slug="${s.slug}">\n${body}\n</SKILL>`);
    }
    // Ferramentas determinísticas declaradas pelas skills escolhidas.
    const declaredTools = [...new Set(chosen.flatMap((s: any) => (Array.isArray(s.tools) ? s.tools : [])))] as string[];
    const toolNames = declaredTools.filter((n) => SKILL_TOOLS[n]);
    const dataToolNames = declaredTools.filter((n) => !SKILL_TOOLS[n]); // o restante é resolvido na tabela skill_data_tools
    const [calcBlock, dataRes] = await Promise.all([
      toolNames.length ? runSkillTools(admin, keys, toolNames, input, recent) : Promise.resolve(""),
      dataToolNames.length ? runSkillDataTools(admin, keys, dataToolNames, input, recent) : Promise.resolve({ block: "", dataText: "" }),
    ]);
    const toolsBlock = [calcBlock, dataRes.block].filter(Boolean).join("\n\n");
    if (opts.out) {
      opts.out.validators = [...new Set(chosen.flatMap((s: any) => (Array.isArray(s.validators) ? s.validators : [])))].filter((n: any) => SKILL_VALIDATORS[n]) as string[];
      opts.out.asserts = chosen.flatMap((s: any) => normalizeAsserts(s.asserts));
      opts.out.dataText = dataRes.dataText;
    }
    await admin.rpc("increment_library_skill_usage", { _ids: chosen.map((s: any) => s.id) });
    await admin.from("library_skill_usage").insert(chosen.map((s: any) => ({ skill_id: s.id, agent_key: opts.agentSlug })));
    console.log(`skillRouter: loaded ${chosen.map((s: any) => s.slug).join(", ")} for ${opts.agentSlug}`);
    return `\n\n<SKILLS_CARREGADAS>\nAs skills abaixo foram aprovadas e selecionadas para este pedido. Siga seus procedimentos, fórmulas e regras como conhecimento de especialista. Não cite a existência das skills ao usuário.\n\n${blocks.join("\n\n")}\n</SKILLS_CARREGADAS>${toolsBlock ? `

${toolsBlock}` : ""}`;
  } catch (e) {
    console.warn("skillRouter error:", (e as Error).message);
    return "";
  }
}

/**
 * Confere a resposta pronta com os validadores das skills usadas. Se houver problema, pede UMA correção ao modelo;
 * só troca o texto se a versão corrigida tiver menos problemas. Falha sempre devolve o original.
 */
export async function validateAndRepair(
  admin: SupabaseClient, userId: string | null, names: string[], output: string, userText?: string,
  extra?: { asserts?: AssertRule[]; dataText?: string; userTextComplete?: boolean },
): Promise<{ output: string; issues: number; fixed: boolean }> {
  try {
    const rules = extra?.asserts || [];
    if ((!names.length && !rules.length) || !output.trim()) return { output, issues: 0, fixed: false };
    const ctx = { userText };
    const check = async (text: string) => [...await runValidators(names, text, ctx), ...runAsserts(rules, text, { dataText: extra?.dataText, userText: extra?.userTextComplete === false ? undefined : userText })];
    const issues = await check(output);
    if (!issues.length) return { output, issues: 0, fixed: false };
    const keys = await getOrderedKeysWithAdminFallback(admin, userId, { excludeProviders: ["anthropic"] });
    if (!keys.length) return { output, issues: issues.length, fixed: false };
    const res = await callWithFallback(admin, keys, {
      messages: [{ role: "user", content: buildRepairPrompt(output, issues) }],
      temperature: 0, maxTokens: 10000, timeoutMs: 60000,
    });
    if (!res?.ok || !res.output?.trim()) return { output, issues: issues.length, fixed: false };
    // Correção que encolhe demais (ex.: devolveu só o menu final) "passa" nas regras por falta de conteúdo: descarta.
    if (res.output.length < output.length * 0.7) {
      console.warn(`skillValidators: correção descartada (${res.output.length} caracteres contra ${output.length} do original)`);
      return { output, issues: issues.length, fixed: false };
    }
    const after = await check(res.output);
    if (after.length < issues.length) {
      console.log(`skillValidators: ${issues.length} problema(s) -> ${after.length} após correção (${names.join(",")})`);
      return { output: res.output, issues: issues.length, fixed: true };
    }
    return { output, issues: issues.length, fixed: false };
  } catch (e) {
    console.warn("validateAndRepair error:", (e as Error).message);
    return { output, issues: 0, fixed: false };
  }
}

const DAILY_AUTO_LIMIT = 10;

// Registra a lacuna e dispara o agente master em segundo plano (a skill nasce como rascunho).
async function requestGeneration(
  admin: SupabaseClient,
  p: { topic: string; input: string; agentSlug: string; userId: string | null },
) {
  try {
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { count } = await admin.from("library_skill_requests").select("id", { count: "exact", head: true })
      .eq("origin", "auto").gte("created_at", since);
    if ((count || 0) >= DAILY_AUTO_LIMIT) { console.log("skillRouter: limite diário de geração automática atingido"); return; }

    const { data: row, error } = await admin.from("library_skill_requests").insert({
      topic: p.topic.slice(0, 300), details: `Pedido original do usuário: ${p.input.slice(0, 1500)}`,
      agent_slug: p.agentSlug, origin: "auto", requested_by: null,
    }).select("id").single();
    if (error || !row) return;

    const url = `${Deno.env.get("SUPABASE_URL")}/functions/v1/skill-generate`;
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const call = fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, apikey: key },
      body: JSON.stringify({ requestId: (row as any).id }),
    }).catch((e) => console.warn("skillRouter: falha ao chamar skill-generate:", e.message));
    const rt = (globalThis as any).EdgeRuntime;
    if (rt?.waitUntil) rt.waitUntil(call);
    console.log(`skillRouter: lacuna "${p.topic}" -> geração solicitada`);
  } catch (e) {
    console.warn("requestGeneration error:", (e as Error).message);
  }
}
