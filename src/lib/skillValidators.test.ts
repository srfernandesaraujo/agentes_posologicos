import { describe, expect, it } from "vitest";
import { checkAspasFieis, checkCarrossel, checkSoap, checkVancouver, extractPmids, pmidsMissing, buildRepairPrompt } from "../../supabase/functions/_shared/skillValidators";

describe("skillValidators", () => {
  it("SOAP completo passa, incompleto aponta a seção que falta", () => {
    const ok = "## S (Subjetivo)\nx\n## O (Objetivo)\nx\n## A (Avaliação)\nx\n## P (Plano)\nx";
    expect(checkSoap(ok)).toEqual([]);
    const bad = "**S:** dor\n**O:** PA 120\n**A:** ok";
    expect(checkSoap(bad).map((i) => i.message)).toEqual(["Falta a seção P (Plano) do SOAP."]);
  });

  it("carrossel: conta slides e hashtags", () => {
    const txt = ["Slide 1 (capa): Titulo", "Slide 2: A", "Slide 3: B", "Hashtags: #a #b #c #d #e"].join("\n");
    const msgs = checkCarrossel(txt).map((i) => i.message);
    expect(msgs.some((m) => m.includes("3 slides"))).toBe(true);
    expect(checkCarrossel("só uma conversa")).toEqual([]);
  });

  it("vancouver: ano ausente e numeração quebrada", () => {
    const txt = "Texto\n\n## Referências\n1. Silva A. Titulo. J Med. 2020;10(2):1-5.\n3. Souza B. Sem ano. J Med.";
    const msgs = checkVancouver(txt).map((i) => i.message);
    expect(msgs.some((m) => m.includes("referência 3 não tem ano"))).toBe(true);
    expect(msgs.some((m) => m.includes("sequencial"))).toBe(true);
    expect(checkVancouver("sem lista")).toEqual([]);
  });

  it("pmid: extrai e detecta inexistentes", () => {
    expect(extractPmids("veja PMID: 123456 e PMID 987654, PMID 123456")).toEqual(["123456", "987654"]);
    const summary = { result: { "123456": { title: "ok" }, "987654": { error: "cannot get document summary" } } };
    expect(pmidsMissing(["123456", "987654", "555555"], summary)).toEqual(["987654", "555555"]);
  });

  it("prompt de correção lista os problemas", () => {
    expect(buildRepairPrompt("rascunho", [{ validator: "soap", message: "Falta P" }])).toContain("- Falta P");
  });

  it("aspas fiéis: fala inventada é apontada, fala do usuário passa", () => {
    const user = "Paciente relata: sinto tontura quando levanto da cama. Esquece a metformina.";
    const ok = 'Queixa: "Sinto tontura quando levanto da cama."';
    const bad = 'Queixa principal: "Sinto tontura quando me levanto rápido demais."';
    expect(checkAspasFieis(ok, { userText: user })).toEqual([]);
    expect(checkAspasFieis(bad, { userText: user })).toHaveLength(1);
    expect(checkAspasFieis(bad)).toEqual([]); // sem texto do usuário, não confere
    expect(checkAspasFieis('Termo "curto" ok', { userText: user })).toEqual([]); // trechos curtos não contam
  });
});
