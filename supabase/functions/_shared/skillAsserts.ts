// Asserts declarativos das skills: regras sobre a resposta pronta, escritas como dados (JSON em library_skills.asserts),
// executadas por código. Se falhar, o roteador pede UMA correção (mesmo mecanismo dos validadores).
// Módulo puro, testado em src/lib/skillAsserts.test.ts.
import type { ValidatorIssue } from "./skillValidators.ts";

/** `quando` (opcional, qualquer regra): regex; a regra só vale se a resposta casar com ela (ex.: só na fase "PLANO COMPLETO"). */
export type AssertRule = { quando?: string } & (
  | { type: "secoes_obrigatorias"; secoes: string[]; message?: string }
  | { type: "limite_caracteres"; max?: number; min?: number; message?: string }
  | { type: "regex_obrigatorio"; pattern: string; flags?: string; message: string }
  | { type: "regex_proibido"; pattern: string; flags?: string; message: string }
  | { type: "max_ocorrencias"; pattern: string; flags?: string; max: number; message: string }
  | { type: "ids_nos_dados"; pattern: string; flags?: string; message?: string }
  /** Soma o grupo 1 de cada ocorrência de `pattern` (dentro de `escopo`, grupo 1, se houver) e compara com `alvo` ou com o grupo 1 de `alvo_pattern`. Sem ocorrências ou sem alvo: não se aplica. */
  | { type: "soma_igual"; pattern: string; escopo?: string; alvo?: number; alvo_pattern?: string; tolerancia?: number; flags?: string; message: string }
  /** O número de ocorrências de `pattern` tem que ser igual ao de `pattern_b` (ex.: toda questão tem gabarito). Se nenhuma ocorrer, não se aplica. */
  | { type: "contagem_igual"; pattern: string; pattern_b: string; flags?: string; message: string }
);

export interface AssertContext { dataText?: string }

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const MAX_PATTERN = 300;

function safeRegex(pattern: string, flags = "i"): RegExp | null {
  if (!pattern || pattern.length > MAX_PATTERN) return null;
  try { return new RegExp(pattern, flags.replace(/[^gimsu]/g, "")); } catch { return null; }
}

/** Valida o formato das regras vindas do banco (tipo desconhecido ou regex inválida = regra ignorada). */
export function normalizeAsserts(raw: unknown): AssertRule[] {
  if (!Array.isArray(raw)) return [];
  const out: AssertRule[] = [];
  for (const r0 of raw.slice(0, 30) as any[]) {
    if (!r0 || typeof r0.type !== "string") continue;
    const before = out.length;
    const r = r0;
    switch (r.type) {
      case "secoes_obrigatorias":
        if (Array.isArray(r.secoes) && r.secoes.every((s: any) => typeof s === "string") && r.secoes.length) out.push({ type: r.type, secoes: r.secoes.slice(0, 30), message: r.message });
        break;
      case "limite_caracteres":
        if (Number.isFinite(r.max) || Number.isFinite(r.min)) out.push({ type: r.type, max: Number.isFinite(r.max) ? r.max : undefined, min: Number.isFinite(r.min) ? r.min : undefined, message: r.message });
        break;
      case "regex_obrigatorio":
      case "regex_proibido":
        if (typeof r.message === "string" && safeRegex(r.pattern, r.flags)) out.push({ type: r.type, pattern: r.pattern, flags: r.flags, message: r.message });
        break;
      case "max_ocorrencias":
        if (typeof r.message === "string" && Number.isFinite(r.max) && safeRegex(r.pattern, r.flags)) out.push({ type: r.type, pattern: r.pattern, flags: r.flags, max: r.max, message: r.message });
        break;
      case "ids_nos_dados":
        if (safeRegex(r.pattern, r.flags)) out.push({ type: r.type, pattern: r.pattern, flags: r.flags, message: r.message });
        break;
      case "soma_igual":
        if (typeof r.message === "string" && safeRegex(r.pattern, r.flags) && (r.escopo === undefined || safeRegex(r.escopo, "i"))
          && (Number.isFinite(r.alvo) || safeRegex(r.alvo_pattern, "i")))
          out.push({ type: r.type, pattern: r.pattern, escopo: r.escopo, alvo: Number.isFinite(r.alvo) ? r.alvo : undefined, alvo_pattern: r.alvo_pattern, tolerancia: Number.isFinite(r.tolerancia) ? r.tolerancia : undefined, flags: r.flags, message: r.message });
        break;
      case "contagem_igual":
        if (typeof r.message === "string" && safeRegex(r.pattern, r.flags) && safeRegex(r.pattern_b, r.flags)) out.push({ type: r.type, pattern: r.pattern, pattern_b: r.pattern_b, flags: r.flags, message: r.message });
        break;
    }
    if (out.length > before && typeof r0.quando === "string") {
      if (safeRegex(r0.quando)) out[out.length - 1].quando = r0.quando;
      else out.pop(); // condição inválida: descarta a regra em vez de aplicá-la sempre
    }
  }
  return out;
}

export function runAsserts(rules: AssertRule[], text: string, ctx: AssertContext = {}): ValidatorIssue[] {
  const issues: ValidatorIssue[] = [];
  const push = (message: string) => issues.push({ validator: "assert", message });
  const t = norm(text);
  for (const r of rules) {
    if (r.quando) { const w = safeRegex(r.quando); if (!w || !w.test(text)) continue; }
    switch (r.type) {
      case "secoes_obrigatorias": {
        const missing = r.secoes.filter((s) => !t.includes(norm(s)));
        if (missing.length) push(r.message ? `${r.message} (faltando: ${missing.join("; ")})` : `Faltam seções obrigatórias: ${missing.join("; ")}.`);
        break;
      }
      case "limite_caracteres": {
        if (r.max !== undefined && text.length > r.max) push(r.message || `A resposta tem ${text.length} caracteres; o máximo é ${r.max}.`);
        if (r.min !== undefined && text.length < r.min) push(r.message || `A resposta tem ${text.length} caracteres; o mínimo é ${r.min}.`);
        break;
      }
      case "regex_obrigatorio": {
        const re = safeRegex(r.pattern, r.flags); if (re && !re.test(text)) push(r.message);
        break;
      }
      case "regex_proibido": {
        const re = safeRegex(r.pattern, r.flags); if (re && re.test(text)) push(r.message);
        break;
      }
      case "max_ocorrencias": {
        const re = safeRegex(r.pattern, (r.flags || "i").includes("g") ? r.flags : `${r.flags || "i"}g`);
        if (re) { const n = (text.match(re) || []).length; if (n > r.max) push(`${r.message} (encontrado: ${n}; máximo: ${r.max}).`); }
        break;
      }
      case "soma_igual": {
        const g = (r.flags || "i").includes("g") ? r.flags : `${r.flags || "i"}g`;
        const re = safeRegex(r.pattern, g);
        if (!re) break;
        let region = text;
        if (r.escopo) { const m = text.match(safeRegex(r.escopo, "i")!); if (!m) break; region = m[1] ?? m[0]; }
        const nums = [...region.matchAll(re)].map((m) => parseFloat(String(m[1]).replace(",", ".")));
        if (!nums.length || nums.some((n) => !Number.isFinite(n))) break;
        let alvo = r.alvo;
        if (alvo === undefined && r.alvo_pattern) { const m = text.match(safeRegex(r.alvo_pattern, "i")!); if (m) alvo = parseFloat(String(m[1]).replace(",", ".")); }
        if (alvo === undefined || !Number.isFinite(alvo)) break;
        const total = nums.reduce((a, b) => a + b, 0);
        if (Math.abs(total - alvo) > (r.tolerancia ?? 0.01)) push(`${r.message} (soma encontrada: ${String(Math.round(total * 100) / 100).replace(".", ",")}; esperado: ${String(alvo).replace(".", ",")}).`);
        break;
      }
      case "contagem_igual": {
        const g = (r.flags || "i").includes("g") ? r.flags : `${r.flags || "i"}g`;
        const a = (text.match(safeRegex(r.pattern, g)!) || []).length;
        const b = (text.match(safeRegex(r.pattern_b, g)!) || []).length;
        if (a > 0 && a !== b) push(`${r.message} (encontrado: ${a} contra ${b}).`);
        break;
      }
      case "ids_nos_dados": {
        if (!ctx.dataText) break; // sem consulta feita, não há o que conferir
        const re = safeRegex(r.pattern, (r.flags || "i").includes("g") ? r.flags : `${r.flags || "i"}g`);
        if (!re) break;
        const data = norm(ctx.dataText);
        const bad = new Set<string>();
        for (const m of text.matchAll(re)) { const id = (m[1] ?? m[0]).trim(); if (id && !data.includes(norm(id))) bad.add(id); }
        if (bad.size) push(r.message || `Estes itens não vieram das consultas feitas e devem ser removidos ou trocados por itens dos dados: ${[...bad].slice(0, 8).join("; ")}.`);
        break;
      }
    }
  }
  return issues;
}
