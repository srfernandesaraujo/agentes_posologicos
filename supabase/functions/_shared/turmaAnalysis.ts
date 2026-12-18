// Análise de desempenho de turma feita por código para o agente Analisador de Turma: estatísticas por coluna, mapa de lacunas,
// alunos em risco e grupos por desempenho. O modelo só interpreta os números prontos; nunca calcula. Sem rede e sem bibliotecas:
// testado em src/lib/turmaAnalysis.test.ts.
import { correlation, fmtNum, inferColumns, parseNumber, toTable, type Cell, type ColumnInfo, type Table } from "./sheetAnalysis.ts";
import { parseCsv } from "./fileText.ts";

export const TURMA_PASS_RATIO = 0.6; // abaixo de 60% da escala = risco vermelho
export const TURMA_FREQ_MIN = 75; // frequência mínima usual (%)

const AGG_RE = /(m[eé]dia|total|final|soma|conceito|resultado|situa)/i;
const ID_HEADER_RE = /(matr[ií]cula|^id$|^ra$|c[oó]digo|turma|^n[º°o]?$|^#$)/i;
const NAME_HEADER_RE = /(nome|aluno|estudante|discente)/i;
const FREQ_RE = /(frequ[eê]ncia|presen[cç]a|assiduidade)/i;

export interface TurmaColumn {
  name: string; n: number; missing: number; scale: number;
  mean: number; median: number; sd: number; min: number; max: number;
  belowPct: number; // % dos alunos abaixo de 60% da escala
  errorPct: number; // 100 - média em % da escala
  aggregate: boolean;
}
export interface TurmaStudent { name: string; pct: number; level: "red" | "yellow" | "green"; reasons: string[] }
export interface TurmaAnalysis {
  rows: number; idColumn: string | null; columns: TurmaColumn[]; freqColumn: string | null;
  students: TurmaStudent[]; groups: { reforco: string[]; intermediario: string[]; avancado: string[] };
  classMeanPct: number | null; classSdPct: number | null; correlations: string[]; warnings: string[]; text: string;
}

const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a: number[]) => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const i = Math.floor(s.length / 2); return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
const pct1 = (n: number) => `${n.toFixed(1).replace(".", ",")}%`;
/** Escala provável da coluna: 0 a 1, 0 a 10, 0 a 100 ou o máximo observado (avisado no texto). */
export function guessScale(max: number): number { return max <= 1 ? 1 : max <= 10 ? 10 : max <= 100 ? 100 : max; }

export function analyzeTurma(t: Table, opts: { passRatio?: number; truncated?: boolean } = {}): TurmaAnalysis | null {
  const pass = opts.passRatio ?? TURMA_PASS_RATIO;
  if (t.rows.length < 3) return null;
  const info: ColumnInfo[] = inferColumns(t);
  const idx = (c: ColumnInfo) => t.headers.indexOf(c.name);

  const nameCol = info.find((c) => c.type === "text" && NAME_HEADER_RE.test(c.name))
    ?? info.find((c) => c.type === "text" && c.distinct >= Math.max(3, t.rows.length * 0.9))
    ?? null;
  const freqCol = info.find((c) => c.type === "number" && FREQ_RE.test(c.name)) ?? null;
  const numeric = info.filter((c) => c.type === "number" && c !== freqCol && !ID_HEADER_RE.test(c.name)
    && !(c.distinct === t.rows.length && /matr|^id|^ra$/i.test(c.name)));
  if (numeric.length === 0) return null;

  const warnings: string[] = [];
  if (opts.truncated) warnings.push("O arquivo foi cortado no envio: os números abaixo valem só para as linhas recebidas, não para a turma toda.");

  const columns: TurmaColumn[] = numeric.map((c) => {
    const vals = t.rows.map((r) => parseNumber(r[idx(c)])).filter((v): v is number => v !== null);
    const scale = guessScale(c.max ?? 0);
    const m = mean(vals);
    return {
      name: c.name, n: vals.length, missing: t.rows.length - vals.length, scale,
      mean: m, median: median(vals), sd: sd(vals), min: Math.min(...vals), max: Math.max(...vals),
      belowPct: (vals.filter((v) => v / scale < pass).length / vals.length) * 100,
      errorPct: Math.max(0, 100 - (m / scale) * 100),
      aggregate: AGG_RE.test(c.name),
    };
  });
  if (columns.some((c) => c.max > 100 && !c.aggregate)) warnings.push("Há coluna com valores acima de 100; usei o maior valor como escala. Confirme a escala (0–10, 0–100).");

  const item = columns.filter((c) => !c.aggregate);
  const basis = item.length ? item : columns;
  const aggCol = columns.find((c) => c.aggregate);

  // desempenho de cada aluno: média dos percentuais das colunas de avaliação (ou a coluna de média/total, se existir)
  const students: TurmaStudent[] = [];
  const pctOf: Array<number | null> = t.rows.map((r) => {
    const cols = aggCol && !item.length ? [aggCol] : basis;
    const ps = cols.map((c) => { const v = parseNumber(r[t.headers.indexOf(c.name)]); return v === null ? null : (v / c.scale) * 100; }).filter((x): x is number => x !== null);
    return ps.length ? mean(ps) : null;
  });
  const valid = pctOf.filter((x): x is number => x !== null);
  if (valid.length < 3) return null;
  const classMean = mean(valid), classSd = sd(valid);
  const q = (p: number) => { const s = [...valid].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
  const q1 = q(0.25), q3 = q(0.75);
  const groups = { reforco: [] as string[], intermediario: [] as string[], avancado: [] as string[] };

  t.rows.forEach((r, i) => {
    const p = pctOf[i];
    if (p === null) return;
    const name = String((nameCol ? r[t.headers.indexOf(nameCol.name)] : null) ?? `Linha ${i + 1}`).trim().slice(0, 60);
    const reasons: string[] = [];
    let level: TurmaStudent["level"] = "green";
    if (p < pass * 100) { level = "red"; reasons.push(`desempenho médio ${pct1(p)} (abaixo de ${pct1(pass * 100)})`); }
    else if (p < pass * 100 + 10 || (classSd > 0 && (p - classMean) / classSd <= -1)) { level = "yellow"; reasons.push(`desempenho médio ${pct1(p)} (perto do limite ou 1 desvio abaixo da turma)`); }
    if (freqCol) {
      const f = parseNumber(r[idx(freqCol)]);
      const fPct = f !== null && f <= 1 ? f * 100 : f;
      if (fPct !== null && fPct < TURMA_FREQ_MIN) { level = "red"; reasons.push(`frequência ${pct1(fPct)} (abaixo de ${TURMA_FREQ_MIN}%)`); }
    }
    const missingItems = basis.filter((c) => parseNumber(r[t.headers.indexOf(c.name)]) === null).length;
    if (missingItems >= Math.max(2, Math.ceil(basis.length / 3))) { if (level === "green") level = "yellow"; reasons.push(`${missingItems} avaliações sem nota`); }
    students.push({ name, pct: p, level, reasons });
    (p <= q1 ? groups.reforco : p >= q3 ? groups.avancado : groups.intermediario).push(name);
  });

  // correlações entre colunas de avaliação (só as relevantes)
  const correlations: string[] = [];
  const pairs: Array<{ r: number; text: string }> = [];
  for (let i = 0; i < item.length && i < 8; i++) for (let j = i + 1; j < item.length && j < 8; j++) {
    const c = correlation(t, info, item[i].name, item[j].name);
    if (c && Math.abs(c.r) >= 0.5) pairs.push({ r: c.r, text: c.text });
  }
  pairs.sort((a, b) => Math.abs(b.r) - Math.abs(a.r)).slice(0, 3).forEach((p) => correlations.push(p.text));

  // ---------- texto ----------
  const reds = students.filter((s) => s.level === "red").sort((a, b) => a.pct - b.pct);
  const yellows = students.filter((s) => s.level === "yellow").sort((a, b) => a.pct - b.pct);
  const L: string[] = [];
  L.push(`Cálculos feitos por código sobre ${t.rows.length} linhas (${students.length} com nota) e ${columns.length} colunas numéricas. Corte de risco: ${pct1(pass * 100)} da escala de cada avaliação.`);
  L.push(`Visão geral: desempenho médio da turma ${pct1(classMean)}, desvio padrão ${pct1(classSd)}, mínimo ${pct1(Math.min(...valid))}, máximo ${pct1(Math.max(...valid))}, mediana ${pct1(median(valid))}.`);
  L.push(`Faixas de desempenho: ${[[0, 40], [40, 60], [60, 80], [80, 101]].map(([a, b]) => `${a}–${b === 101 ? 100 : b}%: ${valid.filter((v) => v >= a && v < b).length}`).join("; ")}.`);
  L.push("", "Variáveis (tabela por coluna): | Coluna | N | Faltantes | Escala | Média | Mediana | Desvio | Mín | Máx | % abaixo do corte | % de erro |");
  for (const c of columns) L.push(`| ${c.name}${c.aggregate ? " (agregada)" : ""} | ${c.n} | ${c.missing} | 0–${fmtNum(c.scale)} | ${fmtNum(c.mean)} | ${fmtNum(c.median)} | ${fmtNum(c.sd)} | ${fmtNum(c.min)} | ${fmtNum(c.max)} | ${pct1(c.belowPct)} | ${pct1(c.errorPct)} |`);
  L.push("", "Mapa de lacunas (colunas de avaliação em ordem decrescente de % de erro = 100% menos a média em % da escala):");
  [...basis].sort((a, b) => b.errorPct - a.errorPct).slice(0, 10).forEach((c) => L.push(`- ${c.name}: ${pct1(c.errorPct)} de erro; ${pct1(c.belowPct)} dos alunos abaixo do corte`));
  L.push("", `Alertas de risco: ${reds.length} em vermelho, ${yellows.length} em amarelo, ${students.length - reds.length - yellows.length} em verde.`);
  reds.slice(0, 25).forEach((s) => L.push(`- 🔴 ${s.name}: ${s.reasons.join("; ")}`));
  yellows.slice(0, 25).forEach((s) => L.push(`- 🟡 ${s.name}: ${s.reasons.join("; ")}`));
  if (reds.length > 25 || yellows.length > 25) L.push("(lista cortada em 25 por nível)");
  L.push("", `Grupos por quartil de desempenho (até ${pct1(q1)} = reforço; de ${pct1(q1)} a ${pct1(q3)} = intermediário; a partir de ${pct1(q3)} = avançado):`);
  (Object.entries(groups) as Array<[keyof typeof groups, string[]]>).forEach(([k, v]) => L.push(`- ${k}: ${v.length} alunos${v.length ? ` — ${v.slice(0, 15).join(", ")}${v.length > 15 ? ", ..." : ""}` : ""}`));
  if (correlations.length) { L.push("", "Relações entre avaliações:"); correlations.forEach((c) => L.push(`- ${c}`)); }
  if (warnings.length) { L.push("", "Avisos:"); warnings.forEach((w) => L.push(`- ${w}`)); }

  return { rows: t.rows.length, idColumn: nameCol?.name ?? null, columns, freqColumn: freqCol?.name ?? null, students, groups, classMeanPct: classMean, classSdPct: classSd, correlations, warnings, text: L.join("\n") };
}

/** Procura os blocos "[Arquivo: nome]\n<csv>" que o chat anexa e devolve cada um como tabela (arquivos não tabulares são ignorados). */
export function extractTables(input: string): { name: string; table: Table; truncated: boolean }[] {
  const out: { name: string; table: Table; truncated: boolean }[] = [];
  const re = /\[(?:Arquivo|Conteúdo do arquivo): ([^\]\n]+)\]\n([\s\S]*?)(?=\n\n\[(?:Arquivo|Conteúdo do arquivo)|$)/g;
  for (const m of input.matchAll(re)) {
    const name = m[1];
    if (!/\.(csv|tsv|txt|xlsx|xlsm)$/i.test(name)) continue;
    const truncated = /\[\.\.\. ?(?:arquivo |conteúdo |mensagem )?truncad[oa]/i.test(m[2]);
    try {
      // Texto que o chat anexa depois do arquivo (conversas anexadas) entra como parágrafo à parte: só segue quem repete o separador do cabeçalho.
      const parts = m[2].replace(/\n\[\.\.\.[^\n]*$/, "").split(/\n[ \t]*\n/);
      const sep = /[;\t,|]/.exec(parts[0].split("\n")[0] ?? "")?.[0];
      const body = parts.filter((p, i) => i === 0 || (sep && (p.split("\n")[0] ?? "").includes(sep))).join("\n");
      const grid: Cell[][] = parseCsv(body);
      out.push({ name, table: toTable(grid), truncated });
    } catch { /* arquivo não tabular: ignora */ }
  }
  return out;
}

/**
 * Procura, no texto da mensagem, os blocos "[Arquivo: nome]\n<csv>" que o chat anexa e analisa cada um.
 * Devolve o bloco para o agente ou "" quando não há tabela de notas utilizável.
 */
export function buildTurmaBlock(input: string): string {
  const out: string[] = [];
  for (const f of extractTables(input)) {
    const res = analyzeTurma(f.table, { truncated: f.truncated });
    if (res) out.push(`Arquivo "${f.name}":\n${res.text}`);
  }
  if (!out.length) return "";
  return `\n\n<ANALISE_TURMA_CALCULADA>\nOs números abaixo foram calculados por código a partir dos arquivos enviados. Use-os exatamente como estão no relatório; não recalcule nem altere. Se algo que o usuário pediu não está aqui, diga que precisa ser conferido nos dados originais.\n${out.join("\n\n")}\n</ANALISE_TURMA_CALCULADA>`;
}
