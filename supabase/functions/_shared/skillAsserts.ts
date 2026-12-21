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
  | { type: "soma_igual"; pattern: string; escopo?: string; alvo?: number; alvo_pattern?: string; alvo_fator?: number; tolerancia?: number; flags?: string; message: string }
  /** O número de ocorrências de `pattern` tem que ser igual ao de `pattern_b` (ex.: toda questão tem gabarito). Se nenhuma ocorrer, não se aplica. */
  | { type: "contagem_igual"; pattern: string; pattern_b: string; flags?: string; message: string }
  /** Os números da resposta (ou da região entre `inicio` e `fim`) têm que existir no texto escrito pelo usuário (tradução não muda valor; narrativa não inventa contagem). Números de `ignorar` e com menos de `min_digitos` dígitos não contam. Sem texto do usuário (arquivo anexado, por exemplo): não se aplica. */
  | { type: "numeros_da_origem"; inicio?: string; fim?: string; somente?: string; ignorar?: string[]; min_digitos?: number; incluir_dados?: boolean; message: string }
  /** Em tabelas Markdown cujo cabeçalho casa com `cabecalho`, o texto da coluna `coluna` (padrão: a primeira) tem que ser trecho literal do que o usuário escreveu (ignora maiúsculas, acentos e pontuação; "[...]" separa trechos). Sem texto do usuário: não se aplica. */
  | { type: "trechos_do_usuario"; cabecalho: string; coluna?: string; min_chars?: number; message: string }
  /** Compara o grupo 1 de `pattern_a` com o de `pattern_b` (`op`: <=, >=, < ou >). Se um deles não aparecer, não se aplica. */
  | { type: "comparacao_numerica"; pattern_a: string; pattern_b: string; op: "<=" | ">=" | "<" | ">"; message: string }
  /** A contagem de palavras declarada na resposta (grupo 1 de `pattern`) tem que bater com as palavras reais da região entre `inicio` e `fim`. */
  /** Limite de tamanho por bloco repetido (ex.: cada slide, cada descrição). Cada ocorrência de `separador` abre um bloco que vai até a próxima; dentro dele conta-se o trecho entre `de` e `ate` (regex opcionais). */
  | { type: "limite_por_bloco"; separador: string; de?: string; ate?: string; max_palavras?: number; max_caracteres?: number; message: string }
  | { type: "palavras_declaradas"; inicio: string; fim: string; pattern: string; tolerancia_pct?: number; message: string }
);

export interface AssertContext { dataText?: string; userText?: string }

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
          out.push({ type: r.type, pattern: r.pattern, escopo: r.escopo, alvo: Number.isFinite(r.alvo) ? r.alvo : undefined, alvo_pattern: r.alvo_pattern, alvo_fator: Number.isFinite(r.alvo_fator) ? r.alvo_fator : undefined, tolerancia: Number.isFinite(r.tolerancia) ? r.tolerancia : undefined, flags: r.flags, message: r.message });
        break;
      case "contagem_igual":
        if (typeof r.message === "string" && safeRegex(r.pattern, r.flags) && safeRegex(r.pattern_b, r.flags)) out.push({ type: r.type, pattern: r.pattern, pattern_b: r.pattern_b, flags: r.flags, message: r.message });
        break;
      case "numeros_da_origem":
        if (typeof r.message === "string" && (r.inicio === undefined || safeRegex(r.inicio)) && (r.fim === undefined || safeRegex(r.fim)) && (r.somente === undefined || safeRegex(r.somente)))
          out.push({ type: r.type, inicio: r.inicio, fim: r.fim, somente: r.somente, ignorar: Array.isArray(r.ignorar) ? r.ignorar.filter((x: any) => typeof x === "string").slice(0, 30) : undefined, min_digitos: Number.isFinite(r.min_digitos) ? r.min_digitos : undefined, incluir_dados: r.incluir_dados === true ? true : undefined, message: r.message });
        break;
      case "trechos_do_usuario":
        if (typeof r.message === "string" && safeRegex(r.cabecalho) && (r.coluna === undefined || safeRegex(r.coluna)))
          out.push({ type: r.type, cabecalho: r.cabecalho, coluna: r.coluna, min_chars: Number.isFinite(r.min_chars) ? r.min_chars : undefined, message: r.message });
        break;
      case "comparacao_numerica":
        if (typeof r.message === "string" && ["<=", ">=", "<", ">"].includes(r.op) && safeRegex(r.pattern_a) && safeRegex(r.pattern_b))
          out.push({ type: r.type, pattern_a: r.pattern_a, pattern_b: r.pattern_b, op: r.op, message: r.message });
        break;
      case "limite_por_bloco":
        if (typeof r.message === "string" && safeRegex(r.separador) && (r.de === undefined || safeRegex(r.de)) && (r.ate === undefined || safeRegex(r.ate)) && (Number.isFinite(r.max_palavras) || Number.isFinite(r.max_caracteres)))
          out.push({ type: r.type, separador: r.separador, de: r.de, ate: r.ate, max_palavras: Number.isFinite(r.max_palavras) ? r.max_palavras : undefined, max_caracteres: Number.isFinite(r.max_caracteres) ? r.max_caracteres : undefined, message: r.message });
        break;
      case "palavras_declaradas":
        if (typeof r.message === "string" && safeRegex(r.inicio) && safeRegex(r.fim) && safeRegex(r.pattern))
          out.push({ type: r.type, inicio: r.inicio, fim: r.fim, pattern: r.pattern, tolerancia_pct: Number.isFinite(r.tolerancia_pct) ? r.tolerancia_pct : undefined, message: r.message });
        break;
    }
    if (out.length > before && typeof r0.quando === "string") {
      if (safeRegex(r0.quando)) out[out.length - 1].quando = r0.quando;
      else out.pop(); // condição inválida: descarta a regra em vez de aplicá-la sempre
    }
  }
  return out;
}

const squashText = (s: string) => norm(s).replace(/[^a-z0-9]+/g, " ").trim();
/** Região do texto entre o primeiro `inicio` e o primeiro `fim` depois dele (sem `inicio`, o texto todo; sem `fim`, até o final). */
function regionOf(text: string, inicio?: string, fim?: string): string | null {
  if (!inicio) return text;
  const mi = safeRegex(inicio)?.exec(text);
  if (!mi) return null;
  const from = mi.index + mi[0].length;
  const rest = text.slice(from);
  const mf = fim ? safeRegex(fim)?.exec(rest) : null;
  return mf ? rest.slice(0, mf.index) : rest;
}
/** Números como "12,5", "1.234" ou "0.05" viram uma forma única ("12.5", "1234", "0.05") para comparar português com inglês. */
export function numberTokens(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\d+(?:[.,]\d+)*/g)) {
    let t = m[0];
    if (/^\d{1,3}(?:[.,]\d{3})+$/.test(t)) t = t.replace(/[.,]/g, ""); // separador de milhar
    else t = t.replace(",", ".");
    out.push(t.replace(/^0+(?=\d)/, ""));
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
        if (r.alvo_fator !== undefined) alvo *= r.alvo_fator;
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
      case "numeros_da_origem": {
        // `incluir_dados`: números das consultas externas (ctx.dataText) também contam como origem válida.
        if (!ctx.userText && !(r.incluir_dados && ctx.dataText)) break;
        const region = regionOf(text, r.inicio, r.fim);
        if (!region) break;
        const have = new Set([...numberTokens(ctx.userText || ""), ...(r.incluir_dados ? numberTokens(ctx.dataText || "") : [])]);
        const skip = new Set((r.ignorar || []).flatMap((x) => numberTokens(x)));
        const minD = r.min_digitos ?? 2;
        const bad = new Set<string>();
        // `somente`: só contam os trechos que casam com a regex (ex.: valores em R$), ignorando o resto da região.
        const somente = r.somente ? safeRegex(r.somente, "gi") : null;
        const scoped = somente ? (region.match(somente) || []).join("\n") : region;
        for (const tok of numberTokens(scoped)) {
          const intPart = tok.split(".")[0];
          if (skip.has(tok) || (!tok.includes(".") && intPart.length < minD) || have.has(tok)) continue;
          bad.add(tok);
        }
        if (bad.size) push(`${r.message} (números sem origem ${r.incluir_dados ? "no texto do usuário nem nos dados consultados" : "no texto do usuário"}: ${[...bad].slice(0, 8).join("; ")}).`);
        break;
      }
      case "trechos_do_usuario": {
        if (!ctx.userText) break;
        const user = squashText(ctx.userText);
        const head = safeRegex(r.cabecalho), colRe = r.coluna ? safeRegex(r.coluna) : null;
        const minC = r.min_chars ?? 15;
        const lines = text.split("\n");
        const bad: string[] = [];
        for (let i = 0; i < lines.length; i++) {
          if (!lines[i].trim().startsWith("|") || !head?.test(lines[i])) continue;
          const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
          const hc = cells(lines[i]);
          const ci = colRe ? hc.findIndex((c) => colRe.test(c)) : 0;
          if (ci < 0) continue;
          for (let j = i + 2; j < lines.length && lines[j].trim().startsWith("|"); j++) {
            const cell = (cells(lines[j])[ci] || "").replace(/[*_“”"]/g, "");
            if (/^\[[^\]]*\]$/.test(cell.trim())) continue; // modelo não preenchido
            for (const seg of cell.split(/\[\s*(?:\.\.\.|…)\s*\]|\.\.\.|…/)) {
              const sq = squashText(seg);
              if (sq.length >= minC && !user.includes(sq)) bad.push(seg.trim().slice(0, 50));
            }
          }
        }
        if (bad.length) push(`${r.message} (trechos que não estão no texto do usuário: ${bad.slice(0, 4).map((b) => `"${b}"`).join("; ")}).`);
        break;
      }
      case "comparacao_numerica": {
        const ma = safeRegex(r.pattern_a, "i")?.exec(text), mb = safeRegex(r.pattern_b, "i")?.exec(text);
        if (!ma || !mb) break;
        const a = parseFloat(String(ma[1]).replace(",", ".")), b = parseFloat(String(mb[1]).replace(",", "."));
        if (!Number.isFinite(a) || !Number.isFinite(b)) break;
        const ok = r.op === "<=" ? a <= b : r.op === ">=" ? a >= b : r.op === "<" ? a < b : a > b;
        if (!ok) push(`${r.message} (${String(a).replace(".", ",")} ${r.op === "<=" ? "deveria ser no máximo" : r.op === ">=" ? "deveria ser no mínimo" : r.op === "<" ? "deveria ser menor que" : "deveria ser maior que"} ${String(b).replace(".", ",")}).`);
        break;
      }
      case "limite_por_bloco": {
        const sep = safeRegex(r.separador, "gim");
        if (!sep) break;
        const marks = [...text.matchAll(sep)];
        const over: string[] = [];
        marks.forEach((m, i) => {
          let block = text.slice(m.index! + m[0].length, i + 1 < marks.length ? marks[i + 1].index : undefined);
          if (r.de) { const d = safeRegex(r.de)?.exec(block); if (!d) return; block = block.slice(d.index + d[0].length); }
          if (r.ate) { const a = safeRegex(r.ate)?.exec(block); if (a) block = block.slice(0, a.index); }
          const label = String(m[1] ?? i + 1);
          const words = (block.replace(/[*_#>|`]/g, " ").match(/[\p{L}\p{N}][\p{L}\p{N}'’\-]*/gu) || []).length;
          const chars = block.trim().length;
          if (r.max_palavras !== undefined && words > r.max_palavras) over.push(`bloco ${label}: ${words} palavras (máx. ${r.max_palavras})`);
          else if (r.max_caracteres !== undefined && chars > r.max_caracteres) over.push(`bloco ${label}: ${chars} caracteres (máx. ${r.max_caracteres})`);
        });
        if (over.length) push(`${r.message} (${over.slice(0, 6).join("; ")}).`);
        break;
      }
      case "palavras_declaradas": {
        const region = regionOf(text, r.inicio, r.fim);
        const claim = safeRegex(r.pattern, "i")?.exec(text);
        if (!region || !claim) break;
        const claimed = parseInt(String(claim[1]).replace(/[.\s]/g, ""), 10);
        if (!Number.isFinite(claimed)) break;
        const real = (region.replace(/[*_#>|`]/g, " ").match(/[\p{L}\p{N}][\p{L}\p{N}'’\-]*/gu) || []).length;
        const tol = Math.max(3, Math.round(real * ((r.tolerancia_pct ?? 3) / 100)));
        if (Math.abs(real - claimed) > tol) push(`${r.message} (declarado: ${claimed}; contagem real: ${real}).`);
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
