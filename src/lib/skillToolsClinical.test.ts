import { describe, expect, it } from "vitest";
import { SKILL_TOOLS, ckdEpi2021, meld, meldNa } from "../../supabase/functions/_shared/skillTools";

const run = (name: string, p: Record<string, any>) => {
  const r = SKILL_TOOLS[name].run(p);
  if (!r.ok) throw new Error((r as { error: string }).error);
  return r.results.join(" | ");
};

describe("skillTools: lote clínico", () => {
  it("CKD-EPI 2021 (mulher 62 anos, Scr 0,9 ≈ 72)", () => {
    expect(ckdEpi2021(62, "F", 0.9)).toBeCloseTo(72.3, 0);
    expect(ckdEpi2021(50, "M", 0.9)).toBeCloseTo(104.0, 0); // 142 × 0,9938^50 (Scr = κ → termos de creatinina = 1)
  });
  it("CKD-EPI: faltantes e categoria", () => {
    expect(SKILL_TOOLS.calc_ckd_epi.missing({ idade: 60 })).toEqual(["sexo", "creatinina sérica (mg/dL)"]);
    expect(run("calc_ckd_epi", { idade: 62, sexo: "F", creatinina_mg_dl: 0.9 })).toContain("G2");
  });
  it("CHA₂DS₂-VASc: 72 anos, mulher, HAS e DM = 4", () => {
    const base = { icc: "nao", avc: "nao", vascular: "nao" };
    expect(run("calc_cha2ds2vasc", { ...base, has: "sim", dm: "sim", idade: 72, sexo: "F" })).toContain("CHA₂DS₂-VASc = 4");
    expect(run("calc_cha2ds2vasc", { ...base, has: "nao", dm: "nao", idade: 76, sexo: "M", avc: "sim" })).toContain("= 4"); // 2 (idade ≥ 75) + 2 (AVC)
  });
  it("CHA₂DS₂-VASc bloqueia com fator omitido", () => {
    expect(SKILL_TOOLS.calc_cha2ds2vasc.missing({ idade: 70, sexo: "F" }).length).toBeGreaterThan(0);
  });
  it("HAS-BLED: idade > 65 + AINE = 2", () => {
    const no = Object.fromEntries(["pas_maior_160", "renal", "hepatica", "avc", "sangramento", "inr_labil", "alcool"].map((k) => [k, "nao"]));
    expect(run("calc_hasbled", { ...no, idade: 70, antiplaquetario_ains: "sim" })).toContain("HAS-BLED = 2");
  });
  it("CURB-65 = 4", () => {
    expect(run("calc_curb65", { confusao: "nao", ureia_mg_dl: 50, fr: 32, pas: 85, pad: 55, idade: 70 })).toContain("CURB-65 = 4");
    expect(run("calc_curb65", { confusao: "nao", ureia_mg_dl: 30, fr: 20, pas: 120, pad: 80, idade: 40 })).toContain("CURB-65 = 0");
  });
  it("Child-Pugh = 8 (classe B)", () => {
    const out = run("calc_child_pugh", { bilirrubina_mg_dl: 2.5, albumina_g_dl: 3.0, inr: 1.5, ascite: "leve_ou_controlada", encefalopatia: "ausente" });
    expect(out).toContain("= 8 pontos");
    expect(out).toContain("Classe = B");
  });
  it("Child-Pugh: limites (bili 2 e 3, albumina 3,5 e 2,8)", () => {
    const o = run("calc_child_pugh", { bilirrubina_mg_dl: 3, albumina_g_dl: 2.8, inr: 2.3, ascite: "ausente", encefalopatia: "ausente" });
    expect(o).toContain("bilirrubina 2, albumina 2, INR 2");
  });
  it("MELD e MELD-Na", () => {
    expect(meld(2, 1.5, 1.2, false)).toBe(15);
    expect(meldNa(15, 130)).toBe(21);
    expect(meldNa(15, 140)).toBe(15); // Na > 137 vira 137: sem acréscimo
    expect(meld(0.5, 0.9, 0.5, false)).toBe(6); // tudo limitado a 1: 6,43 → 6
    expect(meld(1, 1, 1, true)).toBe(Math.round(9.57 * Math.log(4) + 6.43)); // diálise = creatinina 4
  });
  it("MELD sem sódio avisa que MELD-Na não foi calculado", () => {
    const r = SKILL_TOOLS.calc_meld.run({ bilirrubina_mg_dl: 2, inr: 1.5, creatinina_mg_dl: 1.2 });
    expect(r.ok && r.warnings.join(" ")).toContain("MELD-Na não calculado");
  });
});

import { schwartzBedside } from "../../supabase/functions/_shared/skillTools";
describe("Schwartz bedside", () => {
  it("0,413 × 120 cm ÷ 0,5 mg/dL = 99,1", () => {
    expect(schwartzBedside(120, 0.5)).toBeCloseTo(99.12, 2);
    expect(run("calc_schwartz", { altura_cm: 120, creatinina_mg_dl: 0.5, idade: 8 })).toContain("99,1");
  });
  it("avisos de faixa etária e dados faltantes", () => {
    const w = (p: any) => { const r = SKILL_TOOLS.calc_schwartz.run(p); return r.ok ? r.warnings.join(" ") : ""; };
    expect(w({ altura_cm: 60, creatinina_mg_dl: 0.3, idade: 0.5 })).toContain("< 1 ano");
    expect(w({ altura_cm: 170, creatinina_mg_dl: 0.8, idade: 18 })).toContain("U25");
    expect(w({ altura_cm: 120, creatinina_mg_dl: 0.5 })).toContain("Idade não informada");
    expect(SKILL_TOOLS.calc_schwartz.missing({ altura_cm: 120 })).toEqual(["creatinina sérica (mg/dL)"]);
  });
});

import { ckidU25, ckidU25Kappa } from "../../supabase/functions/_shared/skillTools";
describe("CKiD U25", () => {
  it("κ conforme a tabela do NIDDK", () => {
    expect(ckidU25Kappa(12, "F")).toBeCloseTo(36.1, 5);
    expect(ckidU25Kappa(12, "M")).toBeCloseTo(39.0, 5);
    expect(ckidU25Kappa(18, "F")).toBe(41.4);
    expect(ckidU25Kappa(25, "M")).toBe(50.8);
    expect(ckidU25Kappa(8, "F")).toBeCloseTo(36.1 * Math.pow(1.008, -4), 5);
    expect(ckidU25Kappa(15, "M")).toBeCloseTo(39.0 * Math.pow(1.045, 3), 5);
  });
  it("valores calculados à mão", () => {
    expect(ckidU25(8, "F", 130, 0.6)).toBeCloseTo(75.8, 1);
    expect(ckidU25(18, "M", 175, 0.9)).toBeCloseTo(98.8, 1);
    expect(ckidU25(15, "M", 170, 0.8)).toBeCloseTo(94.6, 1);
  });
  it("recusa acima de 25 anos e pede dados faltantes", () => {
    expect(SKILL_TOOLS.calc_ckid_u25.run({ idade: 30, sexo: "F", altura_cm: 165, creatinina_mg_dl: 0.8 }).ok).toBe(false);
    expect(SKILL_TOOLS.calc_ckid_u25.missing({ idade: 10 })).toEqual(["sexo", "altura (cm)", "creatinina sérica (mg/dL)"]);
    expect(run("calc_ckid_u25", { idade: 18, sexo: "M", altura_cm: 175, creatinina_mg_dl: 0.9 })).toContain("98,8");
  });
});
