import { describe, expect, it } from "vitest";
import { zipSync } from "fflate";

// No ambiente jsdom o TextEncoder devolve um Uint8Array de outro "realm" e o fflate o confundiria com pasta; Buffer evita isso.
const strToU8 = (s: string): Uint8Array => new Uint8Array(Buffer.from(s, "utf-8"));
import { gridToCsv, xlsxToCsv } from "./xlsxToCsv";
import { buildStatsBlock } from "../../supabase/functions/_shared/statsAnalysis";

function makeXlsx(sheets: { name: string; xml: string }[], shared: string[]): Uint8Array {
  const files: Record<string, Uint8Array> = {
    "xl/workbook.xml": strToU8(`<workbook><sheets>${sheets.map((s, i) => `<sheet name="${s.name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<Relationships>${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`),
    "xl/sharedStrings.xml": strToU8(`<sst>${shared.map((s) => `<si><t>${s}</t></si>`).join("")}</sst>`),
    "xl/styles.xml": strToU8(`<styleSheet><cellXfs><xf numFmtId="0"/></cellXfs></styleSheet>`),
  };
  sheets.forEach((s, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(s.xml); });
  return zipSync(files);
}

const row = (r: number, cells: string) => `<row r="${r}">${cells}</row>`;
const sCell = (ref: string, idx: number) => `<c r="${ref}" t="s"><v>${idx}</v></c>`;
const nCell = (ref: string, v: number) => `<c r="${ref}"><v>${v}</v></c>`;

describe("xlsxToCsv", () => {
  it("converte a planilha principal em CSV, com números e textos", () => {
    const shared = ["grupo", "nota", "A", "B, com vírgula"];
    const main = `<worksheet><sheetData>${row(1, sCell("A1", 0) + sCell("B1", 1))}${row(2, sCell("A2", 2) + nCell("B2", 7.5))}${row(3, sCell("A3", 3) + nCell("B3", 9))}</sheetData></worksheet>`;
    const small = `<worksheet><sheetData>${row(1, sCell("A1", 0))}</sheetData></worksheet>`;
    const r = xlsxToCsv(makeXlsx([{ name: "Resumo", xml: small }, { name: "Dados", xml: main }], shared));
    expect(r.sheetName).toBe("Dados");
    expect(r.sheetCount).toBe(2);
    expect(r.csv).toBe('grupo,nota\nA,7.5\n"B, com vírgula",9');
  });
  it("o CSV gerado é lido pelo motor de estatística como o de um arquivo CSV", () => {
    const shared = ["grupo", "nota", "A", "B"];
    const rows = Array.from({ length: 12 }, (_, i) => row(i + 2, sCell(`A${i + 2}`, i % 2 ? 3 : 2) + nCell(`B${i + 2}`, 5 + (i % 5) + (i % 2)))).join("");
    const xml = `<worksheet><sheetData>${row(1, sCell("A1", 0) + sCell("B1", 1))}${rows}</sheetData></worksheet>`;
    const { csv } = xlsxToCsv(makeXlsx([{ name: "Dados", xml }], shared));
    expect(buildStatsBlock([], `Compare os grupos.\n\n[Arquivo: dados.xlsx]\n${csv}`)).toContain('Arquivo "dados.xlsx"');
  });
  it("recusa arquivo que não é xlsx e planilha sem dados", () => {
    expect(() => xlsxToCsv(new Uint8Array([1, 2, 3, 4]))).toThrow(/Não consegui ler/);
    const only = `<worksheet><sheetData>${row(1, sCell("A1", 0))}</sheetData></worksheet>`;
    expect(() => xlsxToCsv(makeXlsx([{ name: "X", xml: only }], ["t"]))).toThrow(/Não encontrei linhas/);
  });
  it("gridToCsv descarta linhas vazias e colunas vazias à direita", () => {
    expect(gridToCsv([["a", "b", null], [], [1, 2, null], [null, null, null]])).toEqual({ csv: "a,b\n1,2", rows: 2, cols: 2 });
  });
  it("a linha de aviso do chat não vira linha de dados e a truncagem continua detectada", () => {
    const shared = ["grupo", "nota", "A", "B"];
    const rows = Array.from({ length: 12 }, (_, i) => row(i + 2, sCell(`A${i + 2}`, i % 2 ? 3 : 2) + nCell(`B${i + 2}`, 5 + (i % 5) + (i % 2)))).join("");
    const xml = `<worksheet><sheetData>${row(1, sCell("A1", 0) + sCell("B1", 1))}${rows}</sheetData></worksheet>`;
    const { csv } = xlsxToCsv(makeXlsx([{ name: "Dados", xml }], shared));
    const note = ' Convertido de Excel: planilha "Dados" de 2; só ela foi enviada.';
    const b = buildStatsBlock([], `x\n\n[Arquivo: d.xlsx]\n${csv}\n[...${note}]`);
    expect(b).toContain('Arquivo "d.xlsx"');
    expect(b).toContain("Linhas: 12.");
    expect(b).not.toContain("foi cortado no envio");
    const cut = buildStatsBlock([], `x\n\n[Arquivo: d.xlsx]\n${csv}\n[... arquivo truncado: só os primeiros 15000 caracteres foram enviados.${note}]`);
    expect(cut).toContain("foi cortado no envio");
  });
});
