import { describe, expect, it } from "vitest";
import { buildSourcesFile, normalizeGenerated, parseJsonLoose, slugify } from "../../supabase/functions/_shared/skillGenCore";

describe("skillGenCore", () => {
  it("slugify tira acentos e símbolos", () => {
    expect(slugify("Cálculo de ASC (Mosteller)!")).toBe("calculo-de-asc-mosteller");
    expect(slugify("???")).toBe("skill");
  });

  it("parseJsonLoose aceita cercas e texto em volta", () => {
    expect(parseJsonLoose('Claro:\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseJsonLoose("sem json")).toBeNull();
    expect(parseJsonLoose('{"a":')).toBeNull();
  });

  it("normalizeGenerated exige o essencial e filtra arquivos perigosos", () => {
    const body = "x".repeat(250);
    expect(normalizeGenerated({ name: "A", description: "d", instructions_md: "curto" })).toBeNull();
    const g = normalizeGenerated({
      name: "Skill", description: "d", instructions_md: body,
      files: [{ path: "ref/a.md", content: "ok" }, { path: "../../etc/passwd", content: "x" }, { path: "fontes.md", content: "falso" }, { path: "vazio.md", content: " " }],
    });
    expect(g?.files.map((f) => f.path)).toEqual(["ref/a.md"]);
  });

  it("buildSourcesFile avisa quando não há fontes", () => {
    expect(buildSourcesFile([])).toContain("precisa ser verificado");
    const md = buildSourcesFile([{ pmid: "123456", title: "T", authors: "A", journal: "J", year: "2020", pubTypes: ["RCT"], doi: "", abstract: "", url: "https://pubmed.ncbi.nlm.nih.gov/123456/" }]);
    expect(md).toContain("PMID 123456");
  });
});
