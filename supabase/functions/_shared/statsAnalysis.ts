// Análise estatística feita por código para o agente Análise Estatística: descritivas, normalidade, comparações entre grupos,
// associações e correlações, com tamanho de efeito e pressupostos. O modelo só interpreta e redige; nunca calcula.
// Motor numérico em statsEngine.ts (conferido contra o SciPy); testes em src/lib/statsAnalysis.test.ts.
import { inferColumns, parseNumber, type Cell, type ColumnInfo, type Table } from "./sheetAnalysis.ts";
import { extractTables } from "./turmaAnalysis.ts";
import * as S from "./statsEngine.ts";

export const STATS_MAX_TESTS = 60;
export const STATS_MAX_CAT_LEVELS = 8;
const ID_RE = /(matr[ií]cula|^id$|^ra$|c[oó]digo|prontu[aá]rio|^n[º°o]?$|^#$|^nome$|paciente$)/i;

const f = (n: number, d = 2) => (Number.isFinite(n) ? n.toFixed(d).replace(".", ",") : "—");
export const fmtP = (p: number) => (p < 0.001 ? "< 0,001" : p.toFixed(3).replace(".", ","));

interface NumCol { name: string; vals: (number | null)[]; clean: number[]; missing: number }
interface CatCol { name: string; vals: (string | null)[]; levels: string[]; missing: number }

export interface StatsAnalysis {
  rows: number; text: string; testsRun: number; truncated: boolean;
  numeric: string[]; categorical: string[];
}

function columnsOf(t: Table, info: ColumnInfo[]): { num: NumCol[]; cat: CatCol[]; ignored: string[] } {
  const num: NumCol[] = [], cat: CatCol[] = [], ignored: string[] = [];
  info.forEach((c, ci) => {
    const raw: Cell[] = t.rows.map((r) => r[ci] ?? null);
    if (c.type === "number") {
      const vals = raw.map(parseNumber);
      const clean = vals.filter((v): v is number => v !== null);
      const idLike = ID_RE.test(c.name) || (c.distinct === t.rows.length && clean.every(Number.isInteger) && t.rows.length > 10 && /matr|^id|^ra$|c[oó]d/i.test(c.name));
      if (idLike) { ignored.push(c.name); return; }
      const integers = clean.every(Number.isInteger);
      if (integers && c.distinct <= 4 && clean.length) { // inteiros com poucos valores: provável categoria codificada (0/1, 1/2/3)
        const sv = raw.map((v) => (parseNumber(v) === null ? null : String(parseNumber(v))));
        cat.push({ name: c.name, vals: sv, levels: [...new Set(sv.filter((v): v is string => v !== null))].sort(), missing: sv.filter((v) => v === null).length });
        return;
      }
      num.push({ name: c.name, vals, clean, missing: vals.length - clean.length });
    } else if (c.type === "text") {
      if (ID_RE.test(c.name) || c.distinct > STATS_MAX_CAT_LEVELS || c.distinct < 2) { if (c.distinct > STATS_MAX_CAT_LEVELS || ID_RE.test(c.name)) ignored.push(c.name); return; }
      const sv = raw.map((v) => (v === null || String(v).trim() === "" ? null : String(v).trim()));
      cat.push({ name: c.name, vals: sv, levels: [...new Set(sv.filter((v): v is string => v !== null))].sort(), missing: sv.filter((v) => v === null).length });
    } else ignored.push(c.name);
  });
  return { num, cat, ignored };
}

function groupValues(n: NumCol, g: CatCol): { level: string; vals: number[] }[] {
  return g.levels.map((level) => ({ level, vals: n.vals.filter((v, i): v is number => v !== null && g.vals[i] === level) })).filter((x) => x.vals.length > 0);
}

export function analyzeStats(t: Table, opts: { truncated?: boolean } = {}): StatsAnalysis | null {
  if (t.rows.length < 5 || t.headers.length < 1) return null;
  const info = inferColumns(t);
  const { num, cat, ignored } = columnsOf(t, info);
  if (!num.length && !cat.length) return null;

  const L: string[] = [];
  const warn: string[] = [];
  if (opts.truncated) warn.push("O arquivo foi cortado no envio: os resultados valem só para as linhas recebidas.");
  let tests = 0;
  L.push(`Linhas: ${t.rows.length}. Variáveis numéricas: ${num.map((n) => n.name).join(", ") || "nenhuma"}. Categóricas: ${cat.map((c) => `${c.name} (${c.levels.length} níveis)`).join(", ") || "nenhuma"}.${ignored.length ? ` Ignoradas (identificadores ou texto livre): ${ignored.join(", ")}.` : ""}`);

  // Dados faltantes
  const miss = [...num.map((n) => [n.name, n.missing] as const), ...cat.map((c) => [c.name, c.missing] as const)].filter(([, m]) => m > 0);
  if (miss.length) {
    L.push("\nDADOS FALTANTES\n| Variável | N faltantes | % |\n|---|---|---|");
    for (const [nm, m] of miss) L.push(`| ${nm} | ${m} | ${f((m / t.rows.length) * 100, 1)}% |`);
  }

  // Descritiva + normalidade
  const normal = new Map<string, boolean | null>();
  if (num.length) {
    L.push("\nESTATÍSTICA DESCRITIVA (variáveis contínuas)\n| Variável | n | Média | DP | Mediana | Q1 | Q3 | Mín | Máx | Shapiro-Wilk W | p | Normal (p ≥ 0,05)? |\n|---|---|---|---|---|---|---|---|---|---|---|---|");
    for (const n of num) {
      const d = S.describe(n.clean);
      if (!d) continue;
      const sw = n.clean.length >= 3 && n.clean.length <= 5000 ? S.shapiroWilk(n.clean) : null;
      if (sw) tests++;
      normal.set(n.name, sw ? sw.p >= 0.05 : null);
      L.push(`| ${n.name} | ${d.n} | ${f(d.mean)} | ${f(d.sd)} | ${f(d.median)} | ${f(d.q1)} | ${f(d.q3)} | ${f(d.min)} | ${f(d.max)} | ${sw ? f(sw.w, 3) : "—"} | ${sw ? fmtP(sw.p) : "—"} | ${sw ? (sw.p >= 0.05 ? "sim" : "não") : "não avaliável"} |`);
      if (d.n < 20) warn.push(`${n.name}: n = ${d.n}; a normalidade tem baixo poder com amostras pequenas.`);
    }
  }
  if (cat.length) {
    L.push("\nFREQUÊNCIAS (variáveis categóricas)\n| Variável | Nível | n | % |\n|---|---|---|---|");
    for (const c of cat) {
      const total = c.vals.filter((v) => v !== null).length;
      for (const lv of c.levels) { const k = c.vals.filter((v) => v === lv).length; L.push(`| ${c.name} | ${lv} | ${k} | ${f((k / total) * 100, 1)}% |`); }
    }
  }

  // Comparações numérica × grupos
  const cmp: string[] = [];
  for (const g of cat) for (const n of num) {
    if (tests >= STATS_MAX_TESTS) break;
    const groups = groupValues(n, g);
    if (groups.length < 2) continue;
    const small = groups.filter((x) => x.vals.length < 2);
    if (small.length) { warn.push(`${n.name} por ${g.name}: grupo(s) com menos de 2 observações (${small.map((x) => x.level).join(", ")}); comparação não realizada.`); continue; }
    const allNormal = groups.every((x) => { const sw = S.shapiroWilk(x.vals); return sw ? sw.p >= 0.05 : x.vals.length >= 30; });
    const minN = Math.min(...groups.map((x) => x.vals.length));
    const label = `${n.name} por ${g.name}`;
    const desc = groups.map((x) => `${x.level}: n=${x.vals.length}, média ${f(S.mean(x.vals))} (DP ${f(S.sd(x.vals))}), mediana ${f(S.describe(x.vals)!.median)}`).join("; ");
    if (groups.length === 2) {
      const tt = S.welchT(groups[0].vals, groups[1].vals), mw = S.mannWhitney(groups[0].vals, groups[1].vals);
      if (!tt && !mw) continue;
      tests += 2;
      const rec = allNormal ? "t de Welch (distribuições normais nos dois grupos)" : "Mann-Whitney (normalidade rejeitada em algum grupo)";
      cmp.push(`${label} — ${desc}.${tt ? ` t de Welch: t(${f(tt.df!, 1)}) = ${f(tt.stat)}, p ${fmtP(tt.p).startsWith("<") ? fmtP(tt.p) : "= " + fmtP(tt.p)}, diferença de médias ${f(tt.diff!)} (IC 95% ${f(tt.ci![0])} a ${f(tt.ci![1])}), d de Cohen = ${f(tt.effect)}.` : ""}${mw ? ` Mann-Whitney: U = ${f(mw.stat, 1)}, p ${fmtP(mw.p).startsWith("<") ? fmtP(mw.p) : "= " + fmtP(mw.p)}, correlação bisserial por postos = ${f(mw.effect)}.` : ""} Teste recomendado: ${rec}.${minN < 10 ? " ⚠️ grupo com menos de 10 observações." : ""}`);
    } else {
      const an = S.anovaOneWay(groups.map((x) => x.vals)), kw = S.kruskalWallis(groups.map((x) => x.vals));
      if (!an && !kw) continue;
      tests += 2;
      const rec = allNormal ? "ANOVA de uma via" : "Kruskal-Wallis";
      const main = allNormal ? an : kw;
      let post = "";
      if (main && main.p < 0.05) {
        const pairs: { a: string; b: string; p: number }[] = [];
        for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) {
          const r = allNormal ? S.welchT(groups[i].vals, groups[j].vals) : S.mannWhitney(groups[i].vals, groups[j].vals);
          if (r) pairs.push({ a: groups[i].level, b: groups[j].level, p: r.p });
        }
        const adj = S.holm(pairs.map((x) => x.p));
        post = ` Pós-hoc par a par (${allNormal ? "t de Welch" : "Mann-Whitney"} com correção de Holm): ${pairs.map((x, i) => `${x.a} × ${x.b}: p ajustado ${fmtP(adj[i])}`).join("; ")}.`;
      }
      cmp.push(`${label} — ${desc}.${an ? ` ANOVA: F(${an.df1}, ${an.df2}) = ${f(an.stat)}, p ${fmtP(an.p).startsWith("<") ? fmtP(an.p) : "= " + fmtP(an.p)}, eta² = ${f(an.effect, 3)}.` : ""}${kw ? ` Kruskal-Wallis: H(${kw.df1}) = ${f(kw.stat)}, p ${fmtP(kw.p).startsWith("<") ? fmtP(kw.p) : "= " + fmtP(kw.p)}, epsilon² = ${f(kw.effect, 3)}.` : ""} Teste recomendado: ${rec}.${post}${minN < 5 ? " ⚠️ grupo com menos de 5 observações." : ""}`);
    }
  }
  if (cmp.length) L.push("\nCOMPARAÇÕES ENTRE GRUPOS\n" + cmp.map((c) => "- " + c).join("\n"));

  // Categórica × categórica
  const assoc: string[] = [];
  for (let i = 0; i < cat.length; i++) for (let j = i + 1; j < cat.length; j++) {
    if (tests >= STATS_MAX_TESTS) break;
    const a = cat[i], b = cat[j];
    const table = a.levels.map((la) => b.levels.map((lb) => t.rows.reduce((s, _, k) => s + (a.vals[k] === la && b.vals[k] === lb ? 1 : 0), 0)));
    const ch = S.chiSquare(table, a.levels.length === 2 && b.levels.length === 2);
    if (!ch) continue;
    tests++;
    let line = `${a.name} × ${b.name} — ${ch.test}: χ²(${ch.df}) = ${f(ch.stat)}, p ${fmtP(ch.p).startsWith("<") ? fmtP(ch.p) : "= " + fmtP(ch.p)}, V de Cramér = ${f(ch.v)}.`;
    if (ch.minExpected < 5) {
      line += ` ⚠️ frequência esperada mínima = ${f(ch.minExpected)} (${f(ch.lowExpectedPct, 0)}% das células com esperado < 5).`;
      if (a.levels.length === 2 && b.levels.length === 2) { const fe = S.fisherExact2x2(table); if (fe) { tests++; line += ` Teste exato de Fisher (recomendado): p ${fmtP(fe.p).startsWith("<") ? fmtP(fe.p) : "= " + fmtP(fe.p)}, razão de chances = ${Number.isFinite(fe.oddsRatio) ? f(fe.oddsRatio) : "indefinida"}.`; } }
      else line += " Considere agrupar categorias; o qui-quadrado pode não ser confiável.";
    }
    assoc.push(line);
  }
  if (assoc.length) L.push("\nASSOCIAÇÃO ENTRE VARIÁVEIS CATEGÓRICAS\n" + assoc.map((c) => "- " + c).join("\n"));

  // Correlações
  const corr: { a: string; b: string; pe: S.Corr; sp: S.Corr }[] = [];
  for (let i = 0; i < num.length; i++) for (let j = i + 1; j < num.length; j++) {
    const xs: number[] = [], ys: number[] = [];
    num[i].vals.forEach((v, k) => { const w = num[j].vals[k]; if (v !== null && w !== null) { xs.push(v); ys.push(w); } });
    const pe = S.pearson(xs, ys), sp = S.spearman(xs, ys);
    if (pe && sp) corr.push({ a: num[i].name, b: num[j].name, pe, sp });
  }
  if (corr.length) {
    corr.sort((x, y) => Math.abs(y.pe.r) - Math.abs(x.pe.r));
    const shown = corr.slice(0, 30);
    tests += shown.length * 2;
    const force = (r: number) => { const a = Math.abs(r); return a < 0.1 ? "desprezível" : a < 0.3 ? "fraca" : a < 0.5 ? "moderada" : a < 0.7 ? "forte" : "muito forte"; };
    L.push("\nCORRELAÇÕES (ordenadas por |r|)\n| Var 1 | Var 2 | n | Pearson r | p | IC 95% | Spearman ρ | p | Força (Pearson) | Indicado |\n|---|---|---|---|---|---|---|---|---|---|");
    for (const c of shown) {
      const both = normal.get(c.a) === true && normal.get(c.b) === true;
      L.push(`| ${c.a} | ${c.b} | ${c.pe.n} | ${f(c.pe.r)} | ${fmtP(c.pe.p)} | ${c.pe.ci ? `${f(c.pe.ci[0])} a ${f(c.pe.ci[1])}` : "—"} | ${f(c.sp.r)} | ${fmtP(c.sp.p)} | ${force(c.pe.r)} | ${both ? "Pearson" : "Spearman"} |`);
    }
    if (corr.length > shown.length) warn.push(`Há ${corr.length} pares de variáveis numéricas; foram mostrados os 30 de maior correlação.`);
  }

  if (tests > 20) warn.push(`Foram feitos ${tests} testes; sem correção para comparações múltiplas, espere falsos positivos. Considere Bonferroni (α = ${f(0.05 / tests, 4)}) ou restrinja às hipóteses pré-definidas.`);
  if (tests >= STATS_MAX_TESTS) warn.push(`Limite de ${STATS_MAX_TESTS} testes atingido; algumas combinações não foram calculadas. Peça comparações específicas.`);
  warn.push("Testes pareados (antes × depois), regressão e modelos com covariáveis não foram calculados automaticamente: dependem da estrutura do estudo. Confirme com o usuário quais variáveis entram.");
  L.push("\nALERTAS DO CÁLCULO\n" + warn.map((w) => "- " + w).join("\n"));
  return { rows: t.rows.length, text: L.join("\n"), testsRun: tests, truncated: !!opts.truncated, numeric: num.map((n) => n.name), categorical: cat.map((c) => c.name) };
}

/** Bloco para o agente: usa a planilha mais recente da conversa (o "SIM" da fase 2 não reenvia o arquivo, então o histórico entra na busca). */
export function buildStatsBlock(history: string[], input: string): string {
  const files = extractTables([...history, input].join("\n\n"));
  if (!files.length) return "";
  const last = new Map<string, (typeof files)[number]>();
  for (const f of files) last.set(f.name, f);
  const out: string[] = [];
  for (const [name, file] of last) {
    const r = analyzeStats(file.table, { truncated: file.truncated });
    if (r) out.push(`Arquivo "${name}":\n${r.text}`);
  }
  if (!out.length) return "";
  return `\n\n<ANALISE_ESTATISTICA_CALCULADA>\nOs números abaixo foram calculados por código (motor conferido contra o SciPy). Use-os exatamente como estão: não recalcule, não altere valores de p, estatísticas ou intervalos e não invente testes que não aparecem aqui. Na FASE 1 use só o que descreve os dados (variáveis, tipos, faltantes, frequências) para montar o plano; os resultados de testes só são apresentados na FASE 2, depois da aprovação. Se faltar um teste que o plano exige (regressão, pareados), diga que ele precisa ser executado à parte e peça as variáveis.\n\n${out.join("\n\n")}\n</ANALISE_ESTATISTICA_CALCULADA>`;
}
