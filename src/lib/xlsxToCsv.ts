// Converte uma planilha .xlsx/.xlsm em texto CSV no navegador, para o chat tratá-la como um CSV anexado
// (Analisador de Turma e Análise Estatística leem o bloco "[Arquivo: nome]" com a tabela).
// Reaproveita o leitor de XML das funções (xlsxXml.ts); o zip é aberto com fflate.
import { strFromU8, unzipSync } from "fflate";
import { parseDateStyles, parseSharedStrings, parseSheetXml, parseWorkbook } from "../../supabase/functions/_shared/xlsxXml";

type Cell = string | number | null;

export interface XlsxCsv {
  csv: string;
  sheetName: string;
  sheetCount: number;
  rows: number;
  cols: number;
}

const csvCell = (v: Cell): string => {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Grade de células → CSV (vírgula, ponto decimal). Descarta linhas vazias e as colunas vazias à direita. */
export function gridToCsv(grid: Cell[][]): { csv: string; rows: number; cols: number } {
  const rows = grid.filter((r) => r && r.some((c) => c !== null && c !== ""));
  let cols = 0;
  for (const r of rows) for (let i = r.length - 1; i >= 0; i--) if (r[i] !== null && r[i] !== "") { cols = Math.max(cols, i + 1); break; }
  const lines = rows.map((r) => Array.from({ length: cols }, (_, i) => csvCell(r[i] ?? null)).join(","));
  return { csv: lines.join("\n"), rows: rows.length, cols };
}

export function xlsxToCsv(bytes: Uint8Array): XlsxCsv {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (f) =>
        f.name === "xl/workbook.xml" || f.name === "xl/_rels/workbook.xml.rels" || f.name === "xl/sharedStrings.xml" || f.name === "xl/styles.xml" ||
        (f.name.startsWith("xl/worksheets/") && f.name.endsWith(".xml") && !f.name.slice(14).includes("/")),
    });
  } catch {
    throw new Error("Não consegui ler essa planilha. Confira se o arquivo não está corrompido ou protegido por senha.");
  }
  const text = (name: string) => (files[name] ? strFromU8(files[name]) : "");
  if (!files["xl/workbook.xml"]) throw new Error("Não consegui ler essa planilha. Salve como .xlsx ou .csv e tente de novo.");
  const sheets = parseWorkbook(text("xl/workbook.xml"), text("xl/_rels/workbook.xml.rels"));
  const shared = parseSharedStrings(text("xl/sharedStrings.xml"));
  const dateStyles = parseDateStyles(text("xl/styles.xml"));
  // A planilha com mais células preenchidas é a principal.
  let best: { name: string; out: ReturnType<typeof gridToCsv> } | null = null;
  for (const sh of sheets) {
    if (!files[sh.path]) continue;
    const out = gridToCsv(parseSheetXml(text(sh.path), shared, dateStyles));
    if (!best || out.rows * out.cols > best.out.rows * best.out.cols) best = { name: sh.name, out };
  }
  if (!best || best.out.rows < 2) throw new Error("Não encontrei linhas de dados nessa planilha.");
  return { csv: best.out.csv, sheetName: best.name, sheetCount: sheets.length, rows: best.out.rows, cols: best.out.cols };
}
