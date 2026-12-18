import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MarkdownField, MarkdownView, splitWhenComment } from "./MarkdownField";

const md = "<!-- quando: ao interpretar os números -->\n# Como interpretar\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n- [ ] item um\n- [x] item dois\n";

describe("MarkdownField", () => {
  it("separa o comentário 'quando'", () => {
    const r = splitWhenComment(md);
    expect(r.when).toBe("ao interpretar os números");
    expect(r.body.startsWith("# Como")).toBe(true);
    expect(splitWhenComment("# sem comentário").when).toBeNull();
  });
  it("renderiza título, tabela, checklist e a faixa 'Quando usar'", () => {
    const { container } = render(<MarkdownView source={md} />);
    expect(screen.getByRole("heading", { name: "Como interpretar" })).toBeTruthy();
    expect(container.querySelector("table")).toBeTruthy();
    expect(container.textContent).toContain("Quando usar:");
    expect(container.textContent).toContain("item dois");
    expect(container.textContent).not.toContain("<!--");
  });
  it("abre em leitura quando há texto e alterna para edição sem perder o Markdown", () => {
    let v = md;
    const { container, rerender } = render(<MarkdownField value={v} onChange={(x) => { v = x; }} />);
    expect(container.querySelector("textarea")).toBeNull();
    fireEvent.click(screen.getByText("Editar"));
    const ta = container.querySelector("textarea")!;
    expect(ta.value).toBe(md);
    fireEvent.change(ta, { target: { value: "# Novo" } });
    expect(v).toBe("# Novo");
    rerender(<MarkdownField value="" onChange={() => {}} />);
  });
  it("campo vazio abre em edição", () => {
    const { container } = render(<MarkdownField value="" onChange={() => {}} />);
    expect(container.querySelector("textarea")).toBeTruthy();
  });
});
