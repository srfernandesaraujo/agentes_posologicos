import { describe, expect, it } from "vitest";
import { analyzeStats, buildStatsBlock, fmtP } from "../../supabase/functions/_shared/statsAnalysis";
import { toTable } from "../../supabase/functions/_shared/sheetAnalysis";
import { parseCsv } from "../../supabase/functions/_shared/fileText";

function csv(n: number) {
  const rows = ["id;grupo;sexo;idade;pa_antes;pa_depois;adesao"];
  for (let i = 0; i < n; i++) {
    const g = i % 2 === 0 ? "controle" : "intervencao";
    const base = 130 + ((i * 7) % 15);
    rows.push(`${i + 1};${g};${i % 3 === 0 ? "F" : "M"};${40 + ((i * 3) % 30)};${base};${base - (g === "controle" ? 2 : 12) - (i % 4)};${g === "controle" ? (i % 5 === 0 ? "sim" : "nao") : (i % 5 === 0 ? "nao" : "sim")}`);
  }
  return rows.join("\n");
}
const table = (n = 40) => toTable(parseCsv(csv(n)));

describe("analyzeStats", () => {
  it("calcula descritivas, comparações, associações e correlações", () => {
    const r = analyzeStats(table())!;
    expect(r.numeric).toEqual(expect.arrayContaining(["idade", "pa_antes", "pa_depois"]));
    expect(r.categorical).toEqual(expect.arrayContaining(["grupo", "sexo", "adesao"]));
    expect(r.text).toContain("ESTATÍSTICA DESCRITIVA");
    expect(r.text).toContain("pa_depois por grupo");
    expect(r.text).toContain("t de Welch");
    expect(r.text).toContain("Mann-Whitney");
    expect(r.text).toContain("grupo × adesao");
    expect(r.text).toContain("CORRELAÇÕES");
    expect(r.text).not.toMatch(/NaN|undefined/);
  });
  it("ignora identificadores", () => {
    const r = analyzeStats(table())!;
    expect(r.numeric).not.toContain("id");
  });
  it("avisa de tabela muito pequena e devolve null com menos de 5 linhas", () => {
    expect(analyzeStats(table(4))).toBeNull();
    expect(analyzeStats(table(8))!.text).toContain("menos de 10 observações");
  });
  it("formata p", () => { expect(fmtP(0.0002)).toBe("< 0,001"); expect(fmtP(0.04567)).toBe("0,046"); });
});

describe("buildStatsBlock", () => {
  const file = `[Arquivo: dados.csv]\n${csv(30)}`;
  it("usa a planilha do histórico quando a mensagem é só 'SIM'", () => {
    const b = buildStatsBlock(["Segue os dados\n\n" + file, "plano..."], "SIM");
    expect(b).toContain("<ANALISE_ESTATISTICA_CALCULADA>");
    expect(b).toContain('Arquivo "dados.csv"');
  });
  it("vazio sem arquivo", () => { expect(buildStatsBlock([], "olá")).toBe(""); });
  it("marca arquivo truncado", () => {
    const b = buildStatsBlock([], `${file}\n[... arquivo truncado ...]`);
    expect(b).toContain("foi cortado no envio");
  });
});
