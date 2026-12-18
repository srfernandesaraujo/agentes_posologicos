// Motor estatístico do agente Análise Estatística: tudo por código, sem bibliotecas e sem rede. O modelo só interpreta os números.
// Valores de referência conferidos contra o SciPy em src/lib/statsEngine.test.ts.
import { zQuantile } from "./skillTools.ts";

// ---------- funções especiais ----------
export function lgamma(x: number): number {
  const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
  x -= 1;
  let a = c[0];
  const t = x + g + 0.5;
  for (let i = 1; i < g + 2; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

/** Gama incompleta regularizada P(a, x). */
export function gammaP(a: number, x: number): number {
  if (x <= 0) return 0;
  if (x < a + 1) {
    let sum = 1 / a, del = sum, ap = a;
    for (let n = 0; n < 500; n++) { ap++; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-15) break; }
    return sum * Math.exp(-x + a * Math.log(x) - lgamma(a));
  }
  return 1 - gammaQcf(a, x);
}
function gammaQcf(a: number, x: number): number {
  const tiny = 1e-300;
  let b = x + 1 - a, c = 1 / tiny, d = 1 / b, h = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b; if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c; if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-15) break;
  }
  return Math.exp(-x + a * Math.log(x) - lgamma(a)) * h;
}
export const gammaQ = (a: number, x: number) => (x <= 0 ? 1 : x < a + 1 ? 1 - gammaP(a, x) : gammaQcf(a, x));

/** Beta incompleta regularizada I_x(a, b). */
export function incBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  const cf = (xx: number, aa: number, bb: number) => {
    const tiny = 1e-300;
    let c = 1, d = 1 - ((aa + bb) * xx) / (aa + 1);
    if (Math.abs(d) < tiny) d = tiny;
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= 500; m++) {
      const m2 = 2 * m;
      let aaa = (m * (bb - m) * xx) / ((aa + m2 - 1) * (aa + m2));
      d = 1 + aaa * d; if (Math.abs(d) < tiny) d = tiny;
      c = 1 + aaa / c; if (Math.abs(c) < tiny) c = tiny;
      d = 1 / d; h *= d * c;
      aaa = (-(aa + m) * (aa + bb + m) * xx) / ((aa + m2) * (aa + m2 + 1));
      d = 1 + aaa * d; if (Math.abs(d) < tiny) d = tiny;
      c = 1 + aaa / c; if (Math.abs(c) < tiny) c = tiny;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < 1e-15) break;
    }
    return h;
  };
  return x < (a + 1) / (a + b + 2) ? (bt * cf(x, a, b)) / a : 1 - (bt * cf(1 - x, b, a)) / b;
}

export const normCdf = (z: number) => 0.5 * (1 + (z >= 0 ? 1 : -1) * gammaP(0.5, (z * z) / 2));
export const normSf2 = (z: number) => gammaQ(0.5, (z * z) / 2); // p bicaudal
export const tP2 = (t: number, df: number) => incBeta(df / (df + t * t), df / 2, 0.5); // p bicaudal
export const chi2Sf = (x: number, df: number) => gammaQ(df / 2, x / 2);
export const fSf = (f: number, d1: number, d2: number) => (f <= 0 ? 1 : incBeta(d2 / (d2 + d1 * f), d2 / 2, d1 / 2));
/** Quantil da t de Student (bicaudal: use p = 1 − α/2). */
export function tQuantile(p: number, df: number): number {
  let lo = 0, hi = 1000;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const cdf = 1 - 0.5 * tP2(mid, df);
    if (cdf < p) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// ---------- descritiva ----------
export const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
export const variance = (a: number[]) => { if (a.length < 2) return 0; const m = mean(a); return a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1); };
export const sd = (a: number[]) => Math.sqrt(variance(a));
/** Percentil por interpolação linear (tipo 7, o padrão do R e do NumPy). */
export function percentile(sorted: number[], p: number): number {
  const h = (sorted.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h);
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
}
export interface Describe { n: number; mean: number; sd: number; median: number; min: number; max: number; q1: number; q3: number; se: number }
export function describe(values: number[]): Describe | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const sdv = sd(values);
  return { n: s.length, mean: mean(values), sd: sdv, median: percentile(s, 0.5), min: s[0], max: s[s.length - 1], q1: percentile(s, 0.25), q3: percentile(s, 0.75), se: sdv / Math.sqrt(s.length) };
}
export function ranks(values: number[]): { r: number[]; tieSum: number } {
  const idx = values.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const r = new Array<number>(values.length);
  let tieSum = 0;
  for (let i = 0; i < idx.length;) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) r[idx[k][1]] = avg;
    const t = j - i + 1;
    tieSum += t ** 3 - t;
    i = j + 1;
  }
  return { r, tieSum };
}

// ---------- normalidade: Shapiro-Wilk (Royston, 1995; AS R94), 3 ≤ n ≤ 5000 ----------
const poly = (cc: number[], x: number) => cc.reduce((acc, c, i) => acc + c * x ** i, 0);
export function shapiroWilk(values: number[]): { w: number; p: number } | null {
  const n = values.length;
  if (n < 3 || n > 5000) return null;
  const x = [...values].sort((a, b) => a - b);
  if (x[n - 1] - x[0] < 1e-12) return null; // sem variação
  const nn2 = Math.floor(n / 2);
  const a = new Array<number>(nn2 + 1).fill(0);
  if (n === 3) a[1] = Math.SQRT1_2;
  else {
    const an25 = n + 0.25;
    const m = new Array<number>(nn2 + 1).fill(0);
    let summ2 = 0;
    for (let i = 1; i <= nn2; i++) { m[i] = zQuantile((i - 0.375) / an25); summ2 += m[i] * m[i]; }
    summ2 *= 2;
    const ssumm2 = Math.sqrt(summ2), rsn = 1 / Math.sqrt(n);
    const c1 = [0, 0.221157, -0.147981, -2.07119, 4.434685, -2.706056];
    const c2 = [0, 0.042981, -0.293762, -1.752461, 5.682633, -3.582633];
    const a1 = poly(c1, rsn) - m[1] / ssumm2;
    let i1: number, fac: number;
    if (n > 5) {
      i1 = 3;
      const a2 = -m[2] / ssumm2 + poly(c2, rsn);
      fac = Math.sqrt((summ2 - 2 * m[1] ** 2 - 2 * m[2] ** 2) / (1 - 2 * a1 ** 2 - 2 * a2 ** 2));
      a[2] = a2;
    } else {
      i1 = 2;
      fac = Math.sqrt((summ2 - 2 * m[1] ** 2) / (1 - 2 * a1 ** 2));
    }
    a[1] = a1;
    for (let i = i1; i <= nn2; i++) a[i] = -m[i] / fac;
  }
  // coeficientes antissimétricos: o menor valor recebe coeficiente negativo
  const coef = new Array<number>(n).fill(0);
  for (let i = 0; i < nn2; i++) { coef[i] = -a[i + 1]; coef[n - 1 - i] = a[i + 1]; }
  const xm = mean(x);
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += coef[i] * x[i]; den += (x[i] - xm) ** 2; }
  const w = Math.min(1, (num * num) / den);
  if (n === 3) return { w, p: Math.max(0, (6 / Math.PI) * (Math.asin(Math.sqrt(w)) - Math.PI / 3)) };
  const y = Math.log(1 - w), lx = Math.log(n);
  let mu: number, sig: number, yy = y;
  if (n <= 11) {
    const gamma = -2.273 + 0.459 * n;
    if (y >= gamma) return { w, p: 1e-99 };
    yy = -Math.log(gamma - y);
    mu = poly([0.544, -0.39978, 0.025054, -6.714e-4], n);
    sig = Math.exp(poly([1.3822, -0.77857, 0.062767, -0.0020322], n));
  } else {
    mu = poly([-1.5861, -0.31082, -0.083751, 0.0038915], lx);
    sig = Math.exp(poly([-0.4803, -0.082676, 0.0030302], lx));
  }
  return { w, p: 1 - normCdf((yy - mu) / sig) };
}

// ---------- comparação de dois grupos ----------
export interface TwoGroup { test: string; stat: number; df?: number; p: number; effect: number; effectName: string; diff?: number; ci?: [number, number]; note?: string }
export function welchT(a: number[], b: number[]): TwoGroup | null {
  if (a.length < 2 || b.length < 2) return null;
  const va = variance(a), vb = variance(b), na = a.length, nb = b.length;
  const se2 = va / na + vb / nb;
  if (se2 === 0) return null;
  const diff = mean(a) - mean(b), t = diff / Math.sqrt(se2);
  const df = se2 ** 2 / ((va / na) ** 2 / (na - 1) + (vb / nb) ** 2 / (nb - 1));
  const crit = tQuantile(0.975, df);
  const sp = Math.sqrt(((na - 1) * va + (nb - 1) * vb) / (na + nb - 2));
  return { test: "t de Student (Welch)", stat: t, df, p: tP2(t, df), diff, ci: [diff - crit * Math.sqrt(se2), diff + crit * Math.sqrt(se2)], effect: sp === 0 ? 0 : diff / sp, effectName: "d de Cohen" };
}
export function pairedT(a: number[], b: number[]): TwoGroup | null {
  if (a.length !== b.length || a.length < 2) return null;
  const d = a.map((x, i) => x - b[i]), n = d.length, sdd = sd(d);
  if (sdd === 0) return null;
  const t = mean(d) / (sdd / Math.sqrt(n)), df = n - 1, crit = tQuantile(0.975, df);
  return { test: "t pareado", stat: t, df, p: tP2(t, df), diff: mean(d), ci: [mean(d) - (crit * sdd) / Math.sqrt(n), mean(d) + (crit * sdd) / Math.sqrt(n)], effect: mean(d) / sdd, effectName: "d de Cohen (pareado)" };
}
export function mannWhitney(a: number[], b: number[]): TwoGroup | null {
  const n1 = a.length, n2 = b.length;
  if (n1 < 2 || n2 < 2) return null;
  const { r, tieSum } = ranks([...a, ...b]);
  const r1 = r.slice(0, n1).reduce((s, x) => s + x, 0);
  const u1 = r1 - (n1 * (n1 + 1)) / 2, u2 = n1 * n2 - u1;
  const n = n1 + n2, mu = (n1 * n2) / 2;
  const varU = ((n1 * n2) / 12) * (n + 1 - tieSum / (n * (n - 1)));
  if (varU <= 0) return null;
  const u = Math.max(u1, u2);
  const z = (u - mu - 0.5) / Math.sqrt(varU); // correção de continuidade (padrão do SciPy)
  return { test: "U de Mann-Whitney", stat: u1, p: Math.min(1, normSf2(Math.max(0, z))), effect: (2 * u1) / (n1 * n2) - 1, effectName: "correlação bisserial por postos" };
}
export function wilcoxonPaired(a: number[], b: number[]): TwoGroup | null {
  if (a.length !== b.length) return null;
  const d = a.map((x, i) => x - b[i]).filter((x) => x !== 0);
  const n = d.length;
  if (n < 6) return null;
  const { r, tieSum } = ranks(d.map(Math.abs));
  const wPlus = d.reduce((s, x, i) => s + (x > 0 ? r[i] : 0), 0);
  const mu = (n * (n + 1)) / 4, v = (n * (n + 1) * (2 * n + 1)) / 24 - tieSum / 48;
  const z = (Math.abs(wPlus - mu) - 0.5) / Math.sqrt(v);
  return { test: "Wilcoxon (pareado)", stat: Math.min(wPlus, (n * (n + 1)) / 2 - wPlus), p: Math.min(1, normSf2(Math.max(0, z))), effect: (2 * wPlus) / (n * (n + 1)) - 1, effectName: "correlação bisserial por postos" };
}

// ---------- três ou mais grupos ----------
export interface MultiGroup { test: string; stat: number; df1: number; df2?: number; p: number; effect: number; effectName: string }
export function anovaOneWay(groups: number[][]): MultiGroup | null {
  const k = groups.length, all = groups.flat(), n = all.length;
  if (k < 2 || groups.some((g) => g.length < 2) || n - k < 1) return null;
  const gm = mean(all);
  const ssb = groups.reduce((s, g) => s + g.length * (mean(g) - gm) ** 2, 0);
  const ssw = groups.reduce((s, g) => s + g.reduce((q, x) => q + (x - mean(g)) ** 2, 0), 0);
  if (ssw === 0) return null;
  const f = ssb / (k - 1) / (ssw / (n - k));
  return { test: "ANOVA de uma via", stat: f, df1: k - 1, df2: n - k, p: fSf(f, k - 1, n - k), effect: ssb / (ssb + ssw), effectName: "eta²" };
}
export function kruskalWallis(groups: number[][]): MultiGroup | null {
  const k = groups.length, all = groups.flat(), n = all.length;
  if (k < 2 || groups.some((g) => g.length < 2)) return null;
  const { r, tieSum } = ranks(all);
  let pos = 0, h = 0;
  for (const g of groups) { const s = r.slice(pos, pos + g.length).reduce((q, x) => q + x, 0); h += (s * s) / g.length; pos += g.length; }
  h = (12 / (n * (n + 1))) * h - 3 * (n + 1);
  const c = 1 - tieSum / (n ** 3 - n);
  if (c <= 0) return null;
  h /= c;
  return { test: "Kruskal-Wallis", stat: h, df1: k - 1, p: chi2Sf(h, k - 1), effect: Math.max(0, (h - k + 1) / (n - k)), effectName: "epsilon²" };
}
/** Pós-hoc: comparações par a par (Welch ou Mann-Whitney) com correção de Holm. */
export function holm(ps: number[]): number[] {
  const idx = ps.map((p, i) => [p, i] as const).sort((a, b) => a[0] - b[0]);
  const out = new Array<number>(ps.length);
  let run = 0;
  idx.forEach(([p, i], rank) => { run = Math.max(run, Math.min(1, p * (ps.length - rank))); out[i] = run; });
  return out;
}

// ---------- categóricas ----------
export interface ChiRes { test: string; stat: number; df: number; p: number; v: number; minExpected: number; lowExpectedPct: number; note?: string }
export function chiSquare(table: number[][], yates = false): ChiRes | null {
  const r = table.length, c = table[0]?.length ?? 0;
  if (r < 2 || c < 2) return null;
  const rows = table.map((x) => x.reduce((s, v) => s + v, 0)), cols = table[0].map((_, j) => table.reduce((s, x) => s + x[j], 0));
  const n = rows.reduce((s, v) => s + v, 0);
  if (n === 0 || rows.some((x) => x === 0) || cols.some((x) => x === 0)) return null;
  let stat = 0, minE = Infinity, low = 0;
  for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) {
    const e = (rows[i] * cols[j]) / n;
    minE = Math.min(minE, e); if (e < 5) low++;
    const d = Math.abs(table[i][j] - e) - (yates && r === 2 && c === 2 ? Math.min(0.5, Math.abs(table[i][j] - e)) : 0);
    stat += (d * d) / e;
  }
  const df = (r - 1) * (c - 1);
  return { test: yates && r === 2 && c === 2 ? "qui-quadrado (Yates)" : "qui-quadrado de Pearson", stat, df, p: chi2Sf(stat, df), v: Math.sqrt(stat / (n * Math.min(r - 1, c - 1))), minExpected: minE, lowExpectedPct: (low / (r * c)) * 100 };
}
export function fisherExact2x2(t: number[][]): { p: number; oddsRatio: number } | null {
  const [[a, b], [c, d]] = t;
  const r1 = a + b, r2 = c + d, c1 = a + c, n = r1 + r2;
  if (n === 0 || r1 === 0 || r2 === 0 || c1 === 0 || c1 === n) return null;
  const lf = (k: number) => lgamma(k + 1);
  const logp = (x: number) => lf(r1) + lf(r2) + lf(c1) + lf(n - c1) - lf(n) - lf(x) - lf(r1 - x) - lf(c1 - x) - lf(r2 - c1 + x);
  const lo = Math.max(0, c1 - r2), hi = Math.min(r1, c1), p0 = logp(a);
  let p = 0;
  for (let x = lo; x <= hi; x++) { const lp = logp(x); if (lp <= p0 + 1e-7) p += Math.exp(lp); }
  return { p: Math.min(1, p), oddsRatio: b * c === 0 ? (a * d === 0 ? NaN : Infinity) : (a * d) / (b * c) };
}

// ---------- correlação ----------
export interface Corr { test: string; r: number; n: number; p: number; ci?: [number, number] }
export function pearson(x: number[], y: number[]): Corr | null {
  const n = x.length;
  if (n < 4 || n !== y.length) return null;
  const mx = mean(x), my = mean(y);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  if (sxx === 0 || syy === 0) return null;
  const r = Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy)));
  const p = Math.abs(r) === 1 ? 0 : tP2((r * Math.sqrt(n - 2)) / Math.sqrt(1 - r * r), n - 2);
  const z = Math.atanh(r), se = 1 / Math.sqrt(n - 3), zc = zQuantile(0.975);
  return { test: "Pearson", r, n, p, ci: Math.abs(r) === 1 ? undefined : [Math.tanh(z - zc * se), Math.tanh(z + zc * se)] };
}
export function spearman(x: number[], y: number[]): Corr | null {
  const c = pearson(ranks(x).r, ranks(y).r);
  return c ? { test: "Spearman", r: c.r, n: c.n, p: c.p } : null;
}

// ---------- regressão linear (MQO) ----------
export interface OlsCoef { name: string; b: number; se: number; t: number; p: number; ci: [number, number] }
export interface Ols { n: number; k: number; r2: number; r2adj: number; fStat: number; fP: number; df1: number; df2: number; coefs: OlsCoef[]; rmse: number }
function solve(A: number[][], B: number[][]): number[][] | null { // Gauss-Jordan: A·X = B
  const n = A.length;
  const M = A.map((row, i) => [...row, ...B[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-12) return null;
    [M[c], M[piv]] = [M[piv], M[c]];
    const d = M[c][c];
    for (let j = 0; j < M[c].length; j++) M[c][j] /= d;
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c]; if (f !== 0) for (let j = 0; j < M[r].length; j++) M[r][j] -= f * M[c][j]; }
  }
  return M.map((row) => row.slice(n));
}
export function olsRegression(y: number[], X: number[][], names: string[]): Ols | null {
  const n = y.length, p = X[0]?.length ?? 0;
  if (n <= p + 1 || X.length !== n) return null;
  const Z = X.map((row) => [1, ...row]);
  const k = p + 1;
  const XtX = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => Z.reduce((s, r) => s + r[i] * r[j], 0)));
  const Xty = Array.from({ length: k }, (_, i) => [Z.reduce((s, r, idx) => s + r[i] * y[idx], 0)]);
  const I = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => (i === j ? 1 : 0)));
  const inv = solve(XtX, I), bm = solve(XtX, Xty);
  if (!inv || !bm) return null; // colinearidade perfeita
  const b = bm.map((r) => r[0]);
  const res = y.map((yy, i) => yy - Z[i].reduce((s, v, j) => s + v * b[j], 0));
  const sse = res.reduce((s, e) => s + e * e, 0), my = mean(y), sst = y.reduce((s, v) => s + (v - my) ** 2, 0);
  const df2 = n - k, s2 = sse / df2;
  const crit = tQuantile(0.975, df2);
  const r2 = sst === 0 ? 0 : 1 - sse / sst;
  const coefs = b.map((bb, i) => { const se = Math.sqrt(s2 * inv[i][i]), t = bb / se; return { name: i === 0 ? "(Intercepto)" : names[i - 1], b: bb, se, t, p: tP2(t, df2), ci: [bb - crit * se, bb + crit * se] as [number, number] }; });
  const fStat = sst === 0 || p === 0 ? 0 : (r2 / p) / ((1 - r2) / df2);
  return { n, k, r2, r2adj: 1 - (1 - r2) * ((n - 1) / df2), fStat, fP: fSf(fStat, p, df2), df1: p, df2, coefs, rmse: Math.sqrt(s2) };
}
