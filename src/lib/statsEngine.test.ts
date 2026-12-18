import { describe, expect, it } from "vitest";
import * as S from "../../supabase/functions/_shared/statsEngine";

// Valores de referência gerados com SciPy 1.18 (script no scratchpad da sessão).
const a = [50.0, 53.0, 47.3, 41.1, 45.5, 40.1, 50.6, 63.4, 45.1, 43.8, 54.9, 53.6, 51.1, 40.7, 49.7, 57.0, 36.6, 45.4];
const b = [35.2, 42.5, 35.9, 55.2, 42.8, 61.3, 59.9, 55.8, 27.8, 51.5, 57.4, 59.4, 39.6, 52.3, 46.3, 48.3, 70.7, 48.3, 57.6, 68.6, 51.0, 56.7];
const c = [66.0, 65.6, 54.0, 65.7, 77.2, 51.1, 72.7, 66.1, 59.2, 83.0, 71.9, 54.2, 65.7, 70.2, 63.3];
const sk = [1.73, 0.95, 1.71, 3.16, 0.58, 1.18, 0.69, 1.11, 0.39, 0.63, 0.85, 2.05, 2.5, 0.35, 0.53, 1.68, 0.2, 0.69, 0.93, 2.73, 1.74, 0.77, 0.74, 0.82, 3.38, 0.71, 0.78, 1.33, 0.91, 0.85];
const x = [-1.11, -0.01, -0.44, 1.17, 0.65, -0.02, 0.67, -0.34, 1.05, -0.01, 0.58, -1.29, 0.35, -1.69, -2.04, -0.3, -0.9, 0.16, 2.24, -0.83, -0.62, 0.21, 0.49, -0.18, -0.21];
const y = [-1.52, 0.5, -1.91, 2.26, 1.34, -1.09, 1.6, -1.54, 3.07, 0.17, 1.25, -3.17, 0.58, -5.38, -5.21, -0.24, -3.93, 1.17, 2.73, -0.9, -2.09, 1.2, 1.11, -1.9, 0.83];
const near = (v: number, r: number, tol = 1e-4) => expect(Math.abs(v - r)).toBeLessThan(tol * Math.max(1, Math.abs(r)));

describe("statsEngine vs SciPy", () => {
  it("funções especiais", () => {
    near(S.tQuantile(0.975, 7.5), 2.333039626864974, 1e-6);
    near(S.tQuantile(0.975, 30), 2.0422724563012378, 1e-6);
    near(S.normCdf(1.96), 0.9750021, 1e-6);
    near(S.chi2Sf(3.84, 1), 0.050044, 1e-4);
  });
  it("percentis (tipo 7)", () => {
    const s = [...a].sort((p, q) => p - q);
    near(S.percentile(s, 0.25), 44.125, 1e-9);
    near(S.percentile(s, 0.75), 52.525, 1e-9);
  });
  it("Shapiro-Wilk", () => {
    for (const [v, k] of [[a, "sw_a"], [sk, "sw_sk"], [x, "sw_x"], [a.slice(0, 5), "sw_5"], [a.slice(0, 3), "sw_3"], [a.slice(0, 9), "sw_9"]] as const) {
      const ref = ({ sw_a: [0.9823004582155891, 0.9705915352619896], sw_sk: [0.8538521181113972, 0.0007473583150797257], sw_x: [0.9861799979107915, 0.9747966279791741], sw_5: [0.9937111567600655, 0.990941263988792], sw_3: [0.9990774907749082, 0.9419832318422319], sw_9: [0.9200235230826594, 0.39243449228739036] } as any)[k];
      const r = S.shapiroWilk(v as number[])!;
      near(r.w, ref[0], 2e-3);
      expect(Math.abs(r.p - ref[1])).toBeLessThan(Math.max(0.01, ref[1] * 0.1));
    }
  });
  it("t de Welch, Mann-Whitney, pareados", () => {
    const t = S.welchT(a, b)!;
    near(t.stat, -1.0102515315867602, 1e-6); near(t.p, 0.3191483279409785, 1e-5); near(t.df!, 35.83270544651645, 1e-6);
    near(t.ci![0], -8.491829414958005, 1e-5); near(t.ci![1], 2.845364768493339, 1e-5);
    const m = S.mannWhitney(a, b)!;
    near(m.stat, 154.0, 1e-9); near(m.p, 0.2369430359387953, 1e-4);
    const p = S.pairedT(a.slice(0, 15), b.slice(0, 15))!;
    near(p.stat, 0.15383102810644084, 1e-6); near(p.p, 0.8799384013060724, 1e-5);
    const w = S.wilcoxonPaired(a.slice(0, 15), b.slice(0, 15))!;
    near(w.stat, 56.0, 1e-9); near(w.p, 0.8424296456125092, 1e-3);
  });
  it("ANOVA e Kruskal-Wallis", () => {
    const an = S.anovaOneWay([a, b, c])!;
    near(an.stat, 17.229325813793256, 1e-6); near(an.p, 1.8157958612439527e-06, 1e-4);
    const kw = S.kruskalWallis([a, b, c])!;
    near(kw.stat, 21.351532535004754, 1e-6); near(kw.p, 2.30979597348855e-05, 1e-4);
  });
  it("correlações", () => {
    const pr = S.pearson(x, y)!;
    near(pr.r, 0.9107368736860302, 1e-6); near(pr.p, 2.6302432984160375e-10, 1e-3);
    near(pr.ci![0], 0.8054584934489095, 1e-4); near(pr.ci![1], 0.9602955481506461, 1e-4);
    const sp = S.spearman(x, y)!;
    near(sp.r, 0.9390267532810928, 1e-6); near(sp.p, 3.7817567006459375e-12, 1e-2);
  });
  it("qui-quadrado e Fisher", () => {
    const ch = S.chiSquare([[20, 15, 5], [10, 18, 12]])!;
    near(ch.stat, 6.488413547237077, 1e-6); near(ch.p, 0.03899948751349137, 1e-5); expect(ch.df).toBe(2);
    const y2 = S.chiSquare([[12, 5], [4, 14]], true)!;
    near(y2.stat, 6.407580301857583, 1e-6); near(y2.p, 0.011363416602876389, 1e-5);
    const f = S.fisherExact2x2([[12, 5], [4, 14]])!;
    near(f.p, 0.006709548451580661, 1e-5); near(f.oddsRatio, 8.4, 1e-9);
  });
  it("regressão linear múltipla", () => {
    const r = S.olsRegression(y, x.map((v) => [v, v * v]), ["x", "x2"])!;
    const ref = {"b": [0.06487883696402388, 2.217475396040348, -0.342279931675729], "se": [0.21148191251433837, 0.19141744456512372, 0.13652085142206632], "r2": 0.8673442044331648};
    r.coefs.forEach((cf, i) => { near(cf.b, ref.b[i], 1e-6); near(cf.se, ref.se[i], 1e-6); });
    near(r.r2, ref.r2, 1e-8);
  });
  it("Holm e casos degenerados", () => {
    expect(S.holm([0.01, 0.04, 0.03]).map((v) => +v.toFixed(3))).toEqual([0.03, 0.06, 0.06]);
    expect(S.shapiroWilk([1, 1, 1, 1])).toBeNull();
    expect(S.welchT([1], [2, 3])).toBeNull();
    expect(S.pearson([1, 2, 3], [1, 2, 3])).toBeNull();
  });
});
