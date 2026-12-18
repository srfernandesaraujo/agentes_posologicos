import { describe, expect, it } from "vitest";
import { SKILL_TOOLS, addMonthsUtc } from "../../supabase/functions/_shared/skillTools";

const tool = SKILL_TOOLS.calc_prazos_pi;
describe("calc_prazos_pi", () => {
  it("soma meses com fim de mês e ano bissexto", () => {
    expect(addMonthsUtc(2024, 2, 29, 12).toISOString().slice(0, 10)).toBe("2025-02-28");
    expect(addMonthsUtc(2024, 8, 31, 6).toISOString().slice(0, 10)).toBe("2025-02-28");
    expect(addMonthsUtc(2024, 11, 15, 2).toISOString().slice(0, 10)).toBe("2025-01-15");
  });
  it("graça e prioridade com semáforo", () => {
    const r: any = tool.run({ divulgacao_dia: 10, divulgacao_mes: 3, divulgacao_ano: 2025, deposito_dia: 20, deposito_mes: 1, deposito_ano: 2025, _hoje: "2025-06-01" });
    expect(r.ok).toBe(true);
    const txt = r.results.join("\n");
    expect(txt).toContain("10/03/2026");
    expect(txt).toContain("🟢 faltam 282 dia(s)");
    expect(txt).toContain("20/01/2026");
    expect(txt).toContain("20/07/2027"); // 30 meses
    expect(txt).toContain("20/08/2027"); // 31 meses
  });
  it("vencido e perto do fim", () => {
    const r: any = tool.run({ divulgacao_dia: 1, divulgacao_mes: 1, divulgacao_ano: 2024, _hoje: "2025-03-01" });
    expect(r.results.join("\n")).toContain("🔴 vencido há 59 dia(s)");
    const r2: any = tool.run({ deposito_dia: 1, deposito_mes: 5, deposito_ano: 2024, _hoje: "2025-04-01" });
    expect(r2.results.join("\n")).toContain("🟡 faltam 30 dia(s)");
  });
  it("pede dados e recusa data inexistente", () => {
    expect(tool.missing({})).toHaveLength(1);
    expect(tool.missing({ divulgacao_dia: 1 })).toHaveLength(1);
    expect(tool.missing({ divulgacao_dia: 1, divulgacao_mes: 2, divulgacao_ano: 2025 })).toEqual([]);
    const bad: any = tool.run({ divulgacao_dia: 31, divulgacao_mes: 2, divulgacao_ano: 2025 });
    expect(bad.ok).toBe(false);
  });
});
