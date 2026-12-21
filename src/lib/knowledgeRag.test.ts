import { describe, expect, it } from "vitest";
import {
  buildRetrievalQuery, chunkSections, chunkText, embedTexts, formatFullContext, formatRetrievedContext, isPlaceholderContent, mergeShortSections,
  normalizeVector, pptxSections, pptxXmlToText, sourceTextFromContent, toPgVector, EMBED_DIM,
} from "../../supabase/functions/_shared/knowledgeRag";

const para = (n: number) => `Parágrafo ${n}. ` + "O efeito de primeira passagem reduz a biodisponibilidade oral de fármacos metabolizados no fígado. ".repeat(4).trim();

describe("chunkText", () => {
  it("texto curto vira um trecho; vazio, nenhum", () => {
    expect(chunkText("Uma frase só.")).toEqual(["Uma frase só."]);
    expect(chunkText("   \n\n  ")).toEqual([]);
  });
  it("divide em trechos de até CHUNK_MAX, perde nada e repete o fim de cada um no começo do próximo", () => {
    const text = Array.from({ length: 30 }, (_, i) => para(i + 1)).join("\n\n");
    const chunks = chunkText(text);
    expect(chunks.length).toBeGreaterThan(3);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(1400);
    const joined = chunks.join("\n");
    for (let i = 1; i <= 30; i++) expect(joined).toContain(`Parágrafo ${i}.`);
    // sobreposição: algum pedaço do final do trecho 1 reaparece no trecho 2
    const tail = chunks[0].slice(-60).split(" ").slice(-4).join(" ");
    expect(chunks[1]).toContain(tail);
  });
  it("parágrafo gigante sem quebras é cortado em palavras, sem passar do máximo", () => {
    const giant = "palavra ".repeat(1000).trim();
    const chunks = chunkText(giant);
    expect(chunks.length).toBeGreaterThan(3);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(1400);
  });
  it("título abre cada trecho da seção e conta no limite", () => {
    const chunks = chunkText(Array.from({ length: 12 }, (_, i) => para(i)).join("\n\n"), { title: "Slide 7" });
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) { expect(c.startsWith("Slide 7\n")).toBe(true); expect(c.length).toBeLessThanOrEqual(1400); }
  });
  it("chunkSections junta as seções", () => {
    const out = chunkSections([{ title: "Página 1", text: "Texto A" }, { title: "Página 2", text: "Texto B" }]);
    expect(out).toEqual(["Página 1\nTexto A", "Página 2\nTexto B"]);
  });
});

describe("PPTX e fontes", () => {
  const slide = (t: string[]) => `<p:sld><a:p><a:r><a:t>${t[0]}</a:t></a:r></a:p><a:p><a:r><a:t>${t[1] ?? ""}</a:t></a:r></a:p></p:sld>`;
  it("pptxXmlToText: um parágrafo por linha e entidades decodificadas", () => {
    expect(pptxXmlToText(slide(["Farmacocinética &amp; dose", "t1/2 &lt; 6 h"]))).toBe("Farmacocinética & dose\nt1/2 < 6 h");
  });
  it("pptxSections ordena por número (slide10 depois de slide2) e põe as notas", () => {
    const secs = pptxSections({
      "ppt/slides/slide10.xml": slide(["Dez"]), "ppt/slides/slide2.xml": slide(["Dois"]), "ppt/slides/slide1.xml": slide(["Um"]),
      "ppt/notesSlides/notesSlide2.xml": slide(["Falar da biodisponibilidade", "2"]),
    });
    expect(secs.map((s) => s.title)).toEqual(["Slide 1", "Slide 2", "Slide 10"]);
    expect(secs[1].text).toContain("Notas do apresentador: Falar da biodisponibilidade");
    expect(secs[1].text).not.toMatch(/\n2$/);
  });
  it("mergeShortSections junta páginas curtas e rotula o intervalo", () => {
    const out = mergeShortSections([{ n: 1, text: "Capa" }, { n: 2, text: "Sumário" }, { n: 3, text: "x".repeat(450) }, { n: 4, text: "y".repeat(500) }, { n: 5, text: "" }], "Página");
    expect(out.map((s) => s.title)).toEqual(["Páginas 1 a 3", "Página 4"]);
  });
  it("sourceTextFromContent trata perguntas e respostas; isPlaceholderContent reconhece o marcador antigo", () => {
    expect(sourceTextFromContent("qa", JSON.stringify({ question: "O que é CYP3A4?", answer: "Uma enzima." }))).toBe("Pergunta: O que é CYP3A4?\nResposta: Uma enzima.");
    expect(sourceTextFromContent("text", "abc")).toBe("abc");
    expect(isPlaceholderContent("[PDF: aula.pdf (120.0KB) - Arquivo armazenado para processamento]")).toBe(true);
    expect(isPlaceholderContent("Aula sobre farmacocinética")).toBe(false);
  });
});

describe("embeddings Gemini", () => {
  const vec = (n: number, v = 1) => Array.from({ length: n }, () => v);
  const okFetch = (log: any[], dim = EMBED_DIM) => (async (url: string, init: any) => {
    const b = JSON.parse(init.body);
    log.push({ url, headers: init.headers, b });
    return { ok: true, status: 200, text: async () => JSON.stringify({ embeddings: b.requests.map(() => ({ values: vec(dim, 2) })) }) };
  }) as any;
  it("normalizeVector devolve comprimento 1; toPgVector formata para o Postgres", () => {
    const n = normalizeVector([3, 4]);
    expect(Math.hypot(...n)).toBeCloseTo(1, 6);
    expect(toPgVector([0.5, -0.25])).toBe("[0.5,-0.25]");
  });
  it("manda lotes de até 100, com tipo de tarefa e dimensão, e a chave no cabeçalho", async () => {
    const log: any[] = [];
    const out = await embedTexts(Array.from({ length: 230 }, (_, i) => `t${i}`), "RETRIEVAL_DOCUMENT", "CHAVE", { fetchImpl: okFetch(log) });
    expect(out).toHaveLength(230);
    expect(log.map((l) => l.b.requests.length)).toEqual([100, 100, 30]);
    expect(log[0].url).toContain("models/gemini-embedding-001:batchEmbedContents");
    expect(log[0].headers["x-goog-api-key"]).toBe("CHAVE");
    expect(log[0].url).not.toContain("CHAVE");
    expect(log[0].b.requests[0]).toMatchObject({ taskType: "RETRIEVAL_DOCUMENT", outputDimensionality: 768, model: "models/gemini-embedding-001" });
    expect(Math.hypot(...out[0])).toBeCloseTo(1, 6);
  });
  it("erro HTTP, contagem errada e dimensão errada viram erro claro", async () => {
    await expect(embedTexts(["a"], "RETRIEVAL_QUERY", "k", { fetchImpl: (async () => ({ ok: false, status: 429, text: async () => "cota" })) as any })).rejects.toThrow(/erro 429/);
    await expect(embedTexts(["a", "b"], "RETRIEVAL_QUERY", "k", { fetchImpl: (async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ embeddings: [{ values: vec(768) }] }) })) as any })).rejects.toThrow(/esperava 2/);
    await expect(embedTexts(["a"], "RETRIEVAL_QUERY", "k", { fetchImpl: okFetch([], 3072) })).rejects.toThrow(/3072 dimensões/);
  });
});

describe("contexto para o agente", () => {
  const ch = (name: string, i: number, t: string) => ({ src_name: name, chunk_idx: i, chunk_text: t });
  it("agrupa por fonte, ordena pelo documento e identifica fonte e trecho", () => {
    const ctx = formatRetrievedContext([ch("Aula 2", 5, "B"), ch("Aula 1", 3, "C"), ch("Aula 2", 1, "A")]);
    expect(ctx).toContain("<CONTEXTO_BASE_CONHECIMENTO>");
    expect(ctx.indexOf("[Fonte: Aula 2 (trecho 2)]")).toBeLessThan(ctx.indexOf("[Fonte: Aula 2 (trecho 6)]"));
    expect(ctx).toContain("[Fonte: Aula 1 (trecho 4)]\nC");
    expect(formatRetrievedContext([])).toBe("");
  });
  it("respeita o limite de caracteres", () => {
    const ctx = formatRetrievedContext([ch("A", 0, "x".repeat(600)), ch("A", 1, "y".repeat(600))], 1000);
    expect(ctx).toContain("x".repeat(600));
    expect(ctx).not.toContain("y");
  });
  it("base pequena inteira, sem cortar em 2.000 caracteres", () => {
    const text = "z".repeat(5000);
    const ctx = formatFullContext([{ name: "Aula única", type: "file", text }]);
    expect(ctx).toContain("[Fonte: Aula única (file)]");
    expect(ctx).toContain(text);
  });
  it("a consulta junta a pergunta anterior do usuário com a nova", () => {
    const q = buildRetrievalQuery([{ role: "user", content: "Fale do efeito de primeira passagem" }, { role: "assistant", content: "Claro..." }], "e a dose?");
    expect(q).toBe("Fale do efeito de primeira passagem\ne a dose?");
    expect(buildRetrievalQuery([], "Pergunta nova")).toBe("Pergunta nova");
    expect(buildRetrievalQuery(undefined, "x".repeat(2000)).length).toBe(900);
  });
});
