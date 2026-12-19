import { describe, expect, it } from "vitest";
import {
  SKILL_TOOLS, adjustedBodyWeightKg, bsaDuBois, bsaMosteller, buildToolExtractionPrompt, calvertDoseMg, cockcroftGault,
  idealBodyWeightKg, naranjoScore, parseToolCalls, runToolCalls, sanitizeParams,
} from "../../supabase/functions/_shared/skillTools";

describe("skillTools: fórmulas", () => {
  it("Mosteller e Du Bois", () => {
    expect(bsaMosteller(170, 70)).toBeCloseTo(1.818, 3);
    expect(bsaDuBois(170, 70)).toBeCloseTo(1.81, 1);
  });
  it("Cockcroft-Gault homem e mulher", () => {
    expect(cockcroftGault(60, 70, "M", 1)).toBeCloseTo(77.78, 2);
    expect(cockcroftGault(60, 60, "F", 0.8)).toBeCloseTo(70.83, 2);
  });
  it("peso ideal (Devine) e ajustado", () => {
    expect(idealBodyWeightKg(170, "M")).toBeCloseTo(65.94, 1);
    expect(idealBodyWeightKg(170, "F")).toBeCloseTo(61.44, 1);
    expect(idealBodyWeightKg(140, "F")).toBe(45.5);
    expect(adjustedBodyWeightKg(100, 60)).toBe(76);
  });
  it("Calvert com e sem teto de TFG", () => {
    expect(calvertDoseMg(5, 80)).toEqual({ doseMg: 525, gfrUsed: 80, capped: false });
    expect(calvertDoseMg(5, 140)).toEqual({ doseMg: 750, gfrUsed: 125, capped: true });
  });
  it("Naranjo: orientação de extração distingue 'não houve' de 'não'", () => {
    const ps = SKILL_TOOLS.calc_naranjo.params;
    expect(ps).toHaveLength(10);
    expect(ps[3].description).toMatch(/NÃO houve reexposição[\s\S]*OMITA/);
    expect(ps[9].description).toContain("transaminases");
  });
  it("Naranjo: pergunta sem dado vale 0 e não trava o cálculo", () => {
    const out = runToolCalls([{ tool: "calc_naranjo", params: { q2: "sim", q3: "sim", q5: "nao", q10: "sim" } }]);
    expect(out).toContain("<RESULTADOS_CALCULADOS>");
    expect(out).not.toContain("<DADOS_PENDENTES_CALCULO>");
    expect(out).toContain("Pontuação = 6");
    expect(out).toContain("Pergunta 4 = Desconhecido (0)");
    expect(out).toContain("sem dado informado");
    expect(runToolCalls([{ tool: "calc_naranjo", params: {} }])).toContain("<DADOS_PENDENTES_CALCULO>");
  });
  it("Naranjo", () => {
    const a = ["sim", "sim", "sim", "nao_sei", "nao", "nao_sei", "nao_sei", "nao_sei", "nao", "sim"] as const;
    expect(naranjoScore([...a])).toEqual({ score: 7, category: "provável" });
    expect(naranjoScore(Array(10).fill("nao")).category).toBe("possível");
  });
});

describe("skillTools: execução", () => {
  it("calc_asc devolve resultado, fórmula e entradas", () => {
    const t = runToolCalls([{ tool: "calc_asc", params: { peso_kg: 70, altura_cm: 170 } }]);
    expect(t).toContain("ASC = 1,82 m²");
    expect(t).toContain("Mosteller");
    expect(t).toContain("<RESULTADOS_CALCULADOS>");
  });
  it("não calcula quando falta dado e lista o que falta", () => {
    const t = runToolCalls([{ tool: "calc_asc", params: { peso_kg: 70 } }]);
    expect(t).not.toContain("<RESULTADOS_CALCULADOS>");
    expect(t).toContain("<DADOS_PENDENTES_CALCULO>");
    expect(t).toContain("altura (cm)");
  });
  it("recusa valor implausível (altura em metros)", () => {
    const t = runToolCalls([{ tool: "calc_asc", params: { peso_kg: 70, altura_cm: 1.7 } }]);
    expect(t).toContain("fora do intervalo plausível");
    expect(t).not.toContain("ASC =");
  });
  it("peso ideal exige altura", () => {
    expect(SKILL_TOOLS.calc_clearance_cg.missing({ idade_anos: 60, sexo: "M", peso_kg: 70, creatinina_mg_dl: 1, peso_usado: "ideal" })).toHaveLength(1);
  });
  it("Calvert: avisa do teto e usa 125", () => {
    const t = runToolCalls([{ tool: "calc_calvert", params: { auc_alvo: 5, tfg_ml_min: 140 } }]);
    expect(t).toContain("Dose de carboplatina = 750 mg");
    expect(t).toContain("excede o teto");
  });
  it("infusão em mL/h e gotas/min", () => {
    const t = runToolCalls([{ tool: "calc_infusao", params: { volume_ml: 500, tempo_min: 120 } }]);
    expect(t).toContain("250,0 mL/h");
    expect(t).toContain("83 gotas/min");
  });
  it("dose por m² usa Mosteller quando só há peso e altura e respeita o máximo", () => {
    const t = runToolCalls([{ tool: "calc_dose_m2", params: { dose_mg_m2: 100, peso_kg: 70, altura_cm: 170, dose_max_mg: 150 } }]);
    expect(t).toContain("Dose total = 150,00 mg");
    expect(t).toContain("limitada");
  });
});

describe("skillTools: extração", () => {
  it("parseToolCalls ignora ferramentas não permitidas e JSON inválido", () => {
    expect(parseToolCalls("lixo", ["calc_asc"])).toEqual([]);
    const raw = '```json\n{"calls":[{"tool":"calc_asc","params":{"peso_kg":70}},{"tool":"calc_naranjo","params":{}}]}\n```';
    expect(parseToolCalls(raw, ["calc_asc"])).toEqual([{ tool: "calc_asc", params: { peso_kg: 70 } }]);
  });
  it("sanitizeParams converte vírgula e sexo por extenso, descarta tipos errados", () => {
    const r = sanitizeParams(SKILL_TOOLS.calc_clearance_cg, { idade_anos: "60", peso_kg: "70,5", sexo: "feminino", creatinina_mg_dl: "abc" });
    expect(r.params).toEqual({ idade_anos: 60, peso_kg: 70.5, sexo: "F" });
  });
  it("o prompt de extração lista parâmetros e proíbe inventar", () => {
    const p = buildToolExtractionPrompt([SKILL_TOOLS.calc_asc], "calcule a ASC", "");
    expect(p).toContain("peso_kg");
    expect(p).toContain("NUNCA invente");
  });
});

describe("skillTools: encadeamento", () => {
  it("Calvert sem TFG usa o ClCr calculado no mesmo pedido", () => {
    const t = runToolCalls([
      { tool: "calc_calvert", params: { auc_alvo: 5 } },
      { tool: "calc_clearance_cg", params: { idade_anos: 60, sexo: "M", peso_kg: 70, creatinina_mg_dl: 1 } },
    ]);
    // ClCr = 77,8 -> dose = 5 × (77,78 + 25) = 513,9 -> 514 mg
    expect(t).toContain("ClCr = 77,8 mL/min");
    expect(t).toContain("Dose de carboplatina = 514 mg");
    expect(t).toContain("ClCr calculado pelo Cockcroft-Gault");
  });
  it("Calvert sem TFG e sem clearance fica pendente", () => {
    const t = runToolCalls([{ tool: "calc_calvert", params: { auc_alvo: 5 } }]);
    expect(t).toContain("<DADOS_PENDENTES_CALCULO>");
    expect(t).toContain("TFG");
  });
});
