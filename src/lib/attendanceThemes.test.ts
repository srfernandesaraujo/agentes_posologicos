import { describe, expect, it } from "vitest";
import { aggregateThemes, buildThemesPrompt, parseJsonLoose } from "../../supabase/functions/_shared/attendanceThemes";

const Q = ["O que é biodisponibilidade?", "Como calcular a meia-vida", "biodisponibilidade oral do propranolol e primeira passagem", "oi", "Interação com CYP3A4 e suco de toranja"];

describe("temas do painel de atendimento", () => {
  it("o prompt numera as perguntas a partir de 1 e pede só JSON", () => {
    const p = buildThemesPrompt(Q, "Tutor de Farmacologia");
    expect(p.user).toContain("1. O que é biodisponibilidade?");
    expect(p.user).toContain("5. Interação com CYP3A4");
    expect(p.system).toContain('"themes"');
  });
  it("parseJsonLoose aceita cerca de código e texto em volta", () => {
    expect(parseJsonLoose('Aqui:\n```json\n{"themes":[]}\n```')).toEqual({ themes: [] });
    expect(parseJsonLoose("sem json")).toBeNull();
    expect(parseJsonLoose('{"a":')).toBeNull();
  });
  it("conta pelo código: ignora números inválidos e repetidos, uma pergunta em um tema só, 'oi' fica sem tema", () => {
    const r = aggregateThemes({ themes: [
      { name: "Biodisponibilidade", ids: [1, 3, 3, 99, 0, "x"] },
      { name: "Interações", ids: [5, 1] },
      { name: "Meia-vida", ids: [2] },
      { name: "Vazio", ids: [] },
    ] }, Q)!;
    expect(r.themes.map((t) => [t.name, t.count])).toEqual([["Biodisponibilidade", 2], ["Interações", 1], ["Meia-vida", 1]]);
    expect(r.unclassified).toBe(1);
    expect(r.analyzed).toBe(5);
    expect(r.themes[0].share).toBe(40);
    expect(r.themes[0].examples[0]).toContain("propranolol"); // a mais longa vem primeiro
  });
  it("resposta sem temas válidos vira null", () => {
    expect(aggregateThemes({ themes: [{ name: "x", ids: [50] }] }, Q)).toBeNull();
    expect(aggregateThemes({}, Q)).toBeNull();
    expect(aggregateThemes(null, Q)).toBeNull();
  });
});
