// Ferramentas de DADOS das skills: consultas HTTP a APIs externas, definidas no banco (tabela skill_data_tools) por admin/desenvolvedor.
// O modelo só decide QUAIS consultas fazer e com que termos; a chamada, a conferência de segurança e a formatação são código.
// Partes puras (sem Deno/rede) testadas em src/lib/skillDataTools.test.ts.

export interface DataToolParam {
  name: string;
  type: "string" | "number" | "enum";
  description: string;
  required?: boolean;
  options?: string[];
}
export interface DataToolField { label: string; path: string; max_chars?: number }
export interface DataTool {
  name: string;
  title: string;
  description: string;
  extraction_hint?: string | null;
  url_template: string;
  auth?: { in: "query" | "header"; name: string; secret: string; prefix?: string } | null;
  params: DataToolParam[];
  result_path: string;
  fields: DataToolField[];
  max_items: number;
  cache_ttl_seconds: number;
  timeout_ms: number;
}
export interface DataCall { tool: string; params: Record<string, unknown> }

const MAX_PARAM_CHARS = 200;
const MAX_CALLS = 6;
const MAX_RESPONSE_BYTES = 400_000;

// ---- Segurança ------------------------------------------------------------------------------------

/** Só variáveis de ambiente liberadas em código podem ser usadas como segredo (nunca SUPABASE_*, chaves de IA etc.). */
export function isAllowedSecret(name: string): boolean {
  return /^TOOL_[A-Z0-9_]{2,60}$/.test(name) || name === "TMDB_API_KEY";
}

export function isPrivateHost(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".internal") || h.endsWith(".local")) return true;
  if (h.includes(":")) return true; // IPv6 literal: não aceitamos
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a === 10 || a === 127 || a === 0 || a >= 224) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    return true; // qualquer IP literal é recusado: use nome de domínio da lista permitida
  }
  return false;
}

export function hostAllowed(host: string, domains: string[]): boolean {
  const h = host.toLowerCase();
  if (isPrivateHost(h)) return false;
  return domains.some((d) => { const dd = d.toLowerCase(); return h === dd || h.endsWith(`.${dd}`); });
}

// ---- Parâmetros e URL -----------------------------------------------------------------------------

export function sanitizeDataParams(tool: DataTool, raw: Record<string, unknown>): { params: Record<string, string>; missing: string[] } {
  const params: Record<string, string> = {};
  const missing: string[] = [];
  for (const def of tool.params) {
    let v = raw?.[def.name];
    if (v === undefined || v === null || v === "") { if (def.required) missing.push(def.name); continue; }
    if (def.type === "number") {
      const n = typeof v === "number" ? v : parseFloat(String(v).replace(",", "."));
      if (!Number.isFinite(n)) { if (def.required) missing.push(def.name); continue; }
      params[def.name] = String(n);
    } else {
      const s = String(v).replace(/\s+/g, " ").trim().slice(0, MAX_PARAM_CHARS);
      if (!s) { if (def.required) missing.push(def.name); continue; }
      if (def.type === "enum") {
        const opt = (def.options || []).find((o) => o.toLowerCase() === s.toLowerCase());
        if (!opt) { if (def.required) missing.push(def.name); continue; }
        params[def.name] = opt;
      } else params[def.name] = s;
    }
  }
  return { params, missing };
}

/** Substitui {{param}} (URL-encoded). Devolve erro se sobrar marcador sem valor. */
export function buildUrl(template: string, params: Record<string, string>): { url?: string; error?: string } {
  let leftover = false;
  const url = template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, k) => {
    if (params[k] === undefined) { leftover = true; return ""; }
    return encodeURIComponent(params[k]);
  });
  if (leftover) return { error: "parâmetro sem valor" };
  return { url };
}

// ---- Resultado ------------------------------------------------------------------------------------

/** Caminho simples: a.b.c ; "a[].b" mapeia a lista e junta com ", ". Vazio devolve o próprio objeto. */
export function pickPath(obj: any, path: string): any {
  if (!path) return obj;
  let cur: any = obj;
  const parts = path.split(".");
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (cur === undefined || cur === null) return undefined;
    if (p.endsWith("[]")) {
      const arr = cur[p.slice(0, -2)];
      if (!Array.isArray(arr)) return undefined;
      const rest = parts.slice(i + 1).join(".");
      return arr.map((x) => (rest ? pickPath(x, rest) : x)).filter((x) => x !== undefined && x !== null && x !== "").join(", ");
    }
    cur = cur[p];
  }
  return cur;
}

function oneLine(v: unknown, max?: number): string {
  let s = typeof v === "object" ? JSON.stringify(v) : String(v);
  s = s.replace(/\s+/g, " ").trim();
  return max && s.length > max ? s.slice(0, max).trimEnd() + "…" : s;
}

/** Formata a resposta JSON em linhas "Rótulo: valor" por item. Só vai para o prompt o que está em `fields`. */
export function renderDataResult(tool: DataTool, json: any): { text: string; count: number } {
  const root = pickPath(json, tool.result_path);
  const items: any[] = Array.isArray(root) ? root.slice(0, tool.max_items) : root && typeof root === "object" ? [root] : [];
  const blocks = items.map((it) => {
    const lines = tool.fields
      .map((f) => { const v = pickPath(it, f.path); return v === undefined || v === null || v === "" ? "" : `${f.label}: ${oneLine(v, f.max_chars ?? 300)}`; })
      .filter(Boolean);
    return lines.join("\n");
  }).filter(Boolean);
  return { text: blocks.join("\n---\n"), count: blocks.length };
}

// ---- Extração (LLM só escolhe consultas e termos) ----------------------------------------------------

export function buildDataExtractionPrompt(tools: DataTool[], input: string, recent: string): string {
  const spec = tools.map((t) =>
    `- ${t.name}: ${t.description}${t.extraction_hint ? `\n    Dica: ${t.extraction_hint}` : ""}\n` +
    t.params.map((p) => `    · ${p.name} (${p.type === "enum" ? `uma de: ${(p.options || []).join(" | ")}` : p.type}${p.required ? ", obrigatório" : ""}): ${p.description}`).join("\n")).join("\n");
  return `Você escolhe consultas a bases de dados externas para ajudar a responder o pedido. Você NÃO responde o pedido.

FERRAMENTAS DISPONÍVEIS:
${spec}

REGRAS:
- Escolha apenas ferramentas que realmente ajudam neste pedido. Se nenhuma, devolva {"calls": []}.
- Use somente informação do pedido ou da conversa para montar os parâmetros. Não invente dados do usuário.
- Pode chamar a mesma ferramenta mais de uma vez com termos diferentes (máximo ${MAX_CALLS} chamadas no total).

CONVERSA RECENTE:
${recent || "(início)"}

PEDIDO ATUAL:
${input.slice(0, 3000)}

Responda SOMENTE com JSON: {"calls": [{"tool": "nome", "params": {"param": "valor"}}]}`;
}

export function parseDataCalls(raw: string, allowed: string[]): DataCall[] {
  let parsed: any;
  try { parsed = JSON.parse(raw.replace(/^```json\s*|```\s*$/g, "").trim()); } catch { return []; }
  const calls = Array.isArray(parsed?.calls) ? parsed.calls : [];
  return calls
    .filter((c: any) => c && typeof c.tool === "string" && allowed.includes(c.tool))
    .slice(0, MAX_CALLS)
    .map((c: any) => ({ tool: c.tool, params: c.params && typeof c.params === "object" ? c.params : {} }));
}

// ---- Execução -------------------------------------------------------------------------------------

type FetchLike = (url: string, init: { headers: Record<string, string>; signal: AbortSignal; redirect: "error" }) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;
const cache = new Map<string, { exp: number; text: string; count: number }>();

export interface DataRunOpts {
  domains: string[];
  getSecret: (name: string) => string | undefined;
  fetchImpl?: FetchLike;
  now?: () => number;
}

export interface DataRunResult { block: string; dataText: string }

/** Executa as chamadas. Falha de uma consulta vira aviso no bloco; nunca derruba a resposta. */
export async function runDataCalls(tools: DataTool[], calls: DataCall[], opts: DataRunOpts): Promise<DataRunResult> {
  const byName = new Map(tools.map((t) => [t.name, t]));
  const doFetch: FetchLike = opts.fetchImpl ?? ((url, init) => fetch(url, init) as any);
  const now = opts.now ?? (() => Date.now());
  const sections: string[] = [];
  const notes: string[] = [];
  const seen = new Set<string>();

  for (const c of calls) {
    const tool = byName.get(c.tool);
    if (!tool) continue;
    const { params, missing } = sanitizeDataParams(tool, c.params);
    if (missing.length) { notes.push(`- ${tool.title}: faltou ${missing.join(", ")}.`); continue; }
    const built = buildUrl(tool.url_template, params);
    if (!built.url) { notes.push(`- ${tool.title}: ${built.error}.`); continue; }

    let u: URL;
    try { u = new URL(built.url); } catch { notes.push(`- ${tool.title}: endereço inválido.`); continue; }
    if (u.protocol !== "https:") { notes.push(`- ${tool.title}: só HTTPS é permitido.`); continue; }
    if (!hostAllowed(u.hostname, opts.domains)) { notes.push(`- ${tool.title}: domínio ${u.hostname} não está na lista permitida.`); continue; }

    const headers: Record<string, string> = { Accept: "application/json" };
    if (tool.auth) {
      if (!isAllowedSecret(tool.auth.secret)) { notes.push(`- ${tool.title}: segredo não permitido.`); continue; }
      const secret = opts.getSecret(tool.auth.secret);
      if (!secret) { notes.push(`- ${tool.title}: chave de acesso não configurada.`); continue; }
      if (tool.auth.in === "query") u.searchParams.set(tool.auth.name, secret);
      else headers[tool.auth.name] = `${tool.auth.prefix ?? ""}${secret}`;
    }

    // chave do cache NÃO inclui o segredo
    const cacheKey = `${tool.name}|${built.url}`;
    if (seen.has(cacheKey)) continue;
    seen.add(cacheKey);
    const hit = cache.get(cacheKey);
    let text: string; let count: number;
    if (hit && hit.exp > now()) { text = hit.text; count = hit.count; }
    else {
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), Math.min(tool.timeout_ms, 10000));
        let res: Awaited<ReturnType<FetchLike>>;
        let body: string;
        try {
          res = await doFetch(u.toString(), { headers, signal: ctl.signal, redirect: "error" });
          if (!res.ok) { notes.push(`- ${tool.title}: a fonte respondeu erro ${res.status}.`); continue; }
          body = await res.text();
        } finally { clearTimeout(timer); }
        if (body.length > MAX_RESPONSE_BYTES) { notes.push(`- ${tool.title}: resposta grande demais.`); continue; }
        ({ text, count } = renderDataResult(tool, JSON.parse(body)));
        if (tool.cache_ttl_seconds > 0) cache.set(cacheKey, { exp: now() + tool.cache_ttl_seconds * 1000, text, count });
      } catch (e) {
        notes.push(`- ${tool.title}: não foi possível consultar (${(e as Error).name === "AbortError" ? "tempo esgotado" : "falha de conexão"}).`);
        continue;
      }
    }
    const label = Object.entries(params).map(([k, v]) => `${k}="${v}"`).join(", ");
    sections.push(`[${tool.title} — ${label}]\n${count ? text : "Nenhum resultado."}`);
  }

  if (!sections.length && !notes.length) return { block: "", dataText: "" };
  let block = "";
  if (sections.length) {
    block += `<DADOS_CONSULTADOS>\nOs dados abaixo vieram de consultas reais a fontes externas, feitas por código. Use SOMENTE estes dados para citar itens específicos (títulos, IDs, anos, notas); não invente itens que não estejam aqui. Se nada serve, diga isso e sugira com base no seu conhecimento deixando claro que não foi verificado.\n\n${sections.join("\n\n")}\n</DADOS_CONSULTADOS>`;
  }
  if (notes.length) {
    block += `${block ? "\n\n" : ""}<CONSULTAS_NAO_REALIZADAS>\nAs consultas abaixo não puderam ser feitas. Avise o usuário de forma breve que estes dados não foram verificados.\n${notes.join("\n")}\n</CONSULTAS_NAO_REALIZADAS>`;
  }
  return { block, dataText: sections.join("\n\n") };
}

/** Só para testes. */
export function _clearDataToolCache() { cache.clear(); }
