import { describe, expect, it } from "vitest";
import {
  SKILL_TOOLS, eventsSchoenfeld, nCorrelation, nPairedMeans, nProportionEstimate, nTwoMeans, nTwoProportions, runToolCalls, zQuantile,
} from "../../supabase/functions/_shared/skillTools";

const o = (alfaPct = 5, poderPct = 80, caudas: "bicaudal" | "unicaudal" = "bicaudal") => ({ alfaPct, poderPct, caudas });

describe("tamanho amostral: Z exato", () => {
  it("bate com a tabela do agente", () => {
    expect(zQuantile(0.975)).toBeCloseTo(1.96, 3);
    expect(zQuantile(0.995)).toBeCloseTo(2.5758, 3);
    expect(zQuantile(0.95)).toBeCloseTo(1.6449, 3);
    expect(zQuantile(0.8)).toBeCloseTo(0.8416, 3);
    expect(zQuantile(0.9)).toBeCloseTo(1.2816, 3);
    expect(zQuantile(0.5)).toBeCloseTo(0, 10);
    expect(zQuantile(0.025)).toBeCloseTo(-1.96, 3);
    expect(Number.isNaN(zQuantile(1))).toBe(true);
  });
});

describe("tamanho amostral: fórmulas", () => {
  it("proporção: 50% ± 5 pp, α 5% = 385", () => {
    const r = nProportionEstimate(0.5, 0.05, 5);
    expect(Math.ceil(r.n)).toBe(385);
    expect(Math.ceil(nProportionEstimate(0.5, 0.05, 5, 1000).nAdj!)).toBe(278);
  });
  it("duas médias: d = 0,5, 80% de poder = 63 por grupo", () => { expect(Math.ceil(nTwoMeans(5, 10, o()))).toBe(63); });
  it("duas proporções: 40% x 20%, 80% de poder = 82 por grupo", () => { expect(Math.ceil(nTwoProportions(0.4, 0.2, o()))).toBe(82); });
  it("pareadas: Δ 5, σd 10, 80% = 32", () => { expect(Math.ceil(nPairedMeans(5, 10, o()))).toBe(32); });
  it("correlação: r = 0,30, 80% = 85", () => { expect(Math.ceil(nCorrelation(0.3, o()))).toBe(85); });
  it("sobrevida: HR 0,7, 80% = 247 eventos", () => { expect(Math.ceil(eventsSchoenfeld(0.7, o()))).toBe(247); });
  it("unicaudal exige menos que bicaudal", () => { expect(nTwoMeans(5, 10, o(5, 80, "unicaudal"))).toBeLessThan(nTwoMeans(5, 10, o())); });
});

describe("ferramentas calc_amostra_*", () => {
  it("estão registradas", () => {
    for (const n of ["proporcao", "media", "duas_proporcoes", "duas_medias", "pareada", "correlacao", "sobrevida", "regressao"]) expect(SKILL_TOOLS[`calc_amostra_${n}`]).toBeTruthy();
  });
  it("duas médias com perdas e alocação 2:1", () => {
    const out = runToolCalls([{ tool: "calc_amostra_duas_medias", params: { diferenca: 5, desvio_padrao: 10, alfa_pct: 5, poder_pct: 80, perdas_pct: 10, razao_alocacao: 2 } }]);
    expect(out).toContain("RESULTADOS_CALCULADOS");
    expect(out).toContain("n1 = 71, n2 = 142"); // 62,79 × (1+2)²/(4·2) = 70,6 e 141,3
    expect(out).toContain("n1 = 79, n2 = 158"); // 71/0,9 e 142/0,9
    expect(out).toContain("Total final = 237");
  });
  it("d de Cohen no lugar de Δ e σ", () => {
    const out = runToolCalls([{ tool: "calc_amostra_duas_medias", params: { d_cohen: 0.5, alfa_pct: 5, poder_pct: 80 } }]);
    expect(out).toContain("63");
    expect(out).toContain("Total final = 126");
  });
  it("sem α ou poder, pede os dados e não calcula", () => {
    const out = runToolCalls([{ tool: "calc_amostra_correlacao", params: { r_esperado: 0.3 } }]);
    expect(out).toContain("DADOS_PENDENTES_CALCULO");
    expect(out).toContain("poder");
    expect(out).not.toContain("RESULTADOS_CALCULADOS");
  });
  it("p1 = p2 é recusado; HR = 1 também", () => {
    expect(runToolCalls([{ tool: "calc_amostra_duas_proporcoes", params: { p1_pct: 30, p2_pct: 30, alfa_pct: 5, poder_pct: 80 } }])).toContain("não há efeito");
    expect(runToolCalls([{ tool: "calc_amostra_sobrevida", params: { hazard_ratio: 1, alfa_pct: 5, poder_pct: 80 } }])).toContain("não há efeito");
  });
  it("sobrevida converte eventos em total", () => {
    const out = runToolCalls([{ tool: "calc_amostra_sobrevida", params: { hazard_ratio: 0.7, alfa_pct: 5, poder_pct: 80, proporcao_eventos_pct: 40 } }]);
    expect(out).toContain("247");
    expect(out).toContain("618"); // 247 / 0,4 = 617,5
  });
  it("valor fora do plausível é acusado", () => {
    expect(runToolCalls([{ tool: "calc_amostra_media", params: { desvio_padrao: 10, margem_erro: 2, alfa_pct: 95 } }])).toContain("fora do intervalo");
  });
});
