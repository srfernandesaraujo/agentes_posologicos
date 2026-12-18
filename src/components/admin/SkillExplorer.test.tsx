import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SkillExplorer, buildTree } from "./SkillExplorer";

describe("buildTree", () => {
  it("agrupa em pastas, pastas primeiro e em ordem alfabética", () => {
    const t = buildTree([{ path: "dados/b.md" }, { path: "checklist/x.md" }, { path: "leia-me.md" }, { path: "dados/sub/c.md" }, { path: "dados/a.md" }]);
    expect(t.map((n) => n.name)).toEqual(["checklist", "dados", "leia-me.md"]);
    const dados = t[1] as any;
    expect(dados.children.map((n: any) => n.name)).toEqual(["sub", "a.md", "b.md"]);
    expect(dados.children[2].index).toBe(0);
  });
  it("caminho vazio não quebra", () => { expect(buildTree([{ path: "" }])[0].name).toBe("(sem nome)"); });
});

describe("SkillExplorer", () => {
  const base = { skillName: "Minha skill", instructions: "# Título\n\ntexto", onInstructions: () => {}, onFiles: () => {}, assertsText: "[]", onAsserts: () => {}, tools: [] as any[] };
  it("mostra a árvore e abre o arquivo selecionado", () => {
    render(<SkillExplorer {...base} files={[{ path: "dados/ref.md", content: "<!-- quando: x -->\n# Ref", sort_order: 0 }]}
      tools={[{ name: "calc_asc", kind: "cálculo", title: "ASC", description: "Área de superfície", params: ["Peso (kg): peso"] }]} />);
    expect(screen.getByText("dados")).toBeTruthy();
    fireEvent.click(screen.getByText("ref.md"));
    expect(screen.getByRole("heading", { name: "Ref" })).toBeTruthy();
    fireEvent.click(screen.getByText("calc_asc"));
    expect(screen.getByText(/Área de superfície/)).toBeTruthy();
    fireEvent.click(screen.getByText("asserts.json"));
    expect((document.querySelector("textarea") as HTMLTextAreaElement).value).toBe("[]");
  });
  it("adiciona arquivo novo e exclui", () => {
    let files = [{ path: "a.md", content: "x", sort_order: 0 }];
    const { rerender } = render(<SkillExplorer {...base} files={files} onFiles={(f) => { files = f; }} />);
    fireEvent.click(screen.getByText("Arquivo de apoio"));
    expect(files.map((f) => f.path)).toEqual(["a.md", "novo-arquivo.md"]);
    rerender(<SkillExplorer {...base} files={files} onFiles={(f) => { files = f; }} />);
    fireEvent.click(screen.getByTitle("Excluir arquivo"));
    expect(files.map((f) => f.path)).toEqual(["a.md"]);
  });
});
