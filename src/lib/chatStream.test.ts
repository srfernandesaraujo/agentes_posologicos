import { describe, expect, it } from "vitest";
import { createSseParser, estimateTokens, readChatStream } from "../../supabase/functions/_shared/llmStream";
import { splitSse } from "@/lib/chatStream";

const chunk = (o: unknown) => `data: ${JSON.stringify(o)}\n\n`;

describe("createSseParser (provedor)", () => {
  it("junta trechos de texto, motivo de parada e uso", () => {
    const p = createSseParser();
    const evs = [
      ...p.feed(chunk({ choices: [{ delta: { content: "Olá" } }] })),
      ...p.feed(chunk({ choices: [{ delta: { content: ", mundo" }, finish_reason: "stop" }] })),
      ...p.feed(chunk({ choices: [], usage: { prompt_tokens: 12, completion_tokens: 5 } })),
      ...p.feed("data: [DONE]\n\n"),
    ];
    expect(evs.filter((e) => e.delta).map((e) => e.delta).join("")).toBe("Olá, mundo");
    expect(evs.find((e) => e.finishReason)?.finishReason).toBe("stop");
    expect(evs.find((e) => e.usage)?.usage).toEqual({ tokensInput: 12, tokensOutput: 5 });
    expect(evs.some((e) => e.done)).toBe(true);
  });

  it("aguarda o evento completo quando o pedaço chega cortado no meio", () => {
    const p = createSseParser();
    const full = chunk({ choices: [{ delta: { content: "texto" } }] });
    expect(p.feed(full.slice(0, 20))).toEqual([]);
    expect(p.feed(full.slice(20)).map((e) => e.delta)).toEqual(["texto"]);
  });

  it("aceita CRLF, ignora JSON inválido e comentários", () => {
    const p = createSseParser();
    const evs = p.feed(": keep-alive\r\n\r\ndata: {quebrado\r\n\r\n" + chunk({ choices: [{ delta: { content: "ok" } }] }).replace(/\n/g, "\r\n"));
    expect(evs.map((e) => e.delta)).toEqual(["ok"]);
  });

  it("processa o último evento mesmo sem linha em branco final", () => {
    const p = createSseParser();
    expect(p.feed(`data: ${JSON.stringify({ choices: [{ delta: { content: "fim" } }] })}`)).toEqual([]);
    expect(p.end().map((e) => e.delta)).toEqual(["fim"]);
  });
});

describe("readChatStream", () => {
  const respOf = (parts: string[], failAfter?: number) => {
    const enc = new TextEncoder();
    let i = 0;
    return new Response(new ReadableStream({
      pull(c) {
        if (failAfter !== undefined && i >= failAfter) { c.error(new Error("caiu")); return; }
        if (i < parts.length) c.enqueue(enc.encode(parts[i++])); else c.close();
      },
    }));
  };

  it("entrega os trechos e devolve texto, parada e uso", async () => {
    const got: string[] = [];
    const r = await readChatStream(respOf([
      chunk({ choices: [{ delta: { content: "A" } }] }),
      chunk({ choices: [{ delta: { content: "B" }, finish_reason: "length" }] }),
      chunk({ choices: [], usage: { prompt_tokens: 3, completion_tokens: 2 } }),
    ]), (t) => got.push(t));
    expect(got).toEqual(["A", "B"]);
    expect(r).toMatchObject({ output: "AB", finishReason: "length", usage: { tokensInput: 3, tokensOutput: 2 }, interrupted: false });
  });

  it("se a conexão cai no meio, devolve o que chegou e marca como interrompido", async () => {
    const r = await readChatStream(respOf([chunk({ choices: [{ delta: { content: "parcial" } }] })], 1), () => {});
    expect(r.output).toBe("parcial");
    expect(r.interrupted).toBe(true);
  });
});

describe("splitSse (cliente)", () => {
  it("separa eventos completos e guarda o resto", () => {
    const a = `data: ${JSON.stringify({ type: "delta", text: "x" })}\n\n`;
    const b = `data: ${JSON.stringify({ type: "done" })}\n\n`;
    const r = splitSse(a + b.slice(0, 10));
    expect(r.events).toEqual([{ type: "delta", text: "x" }]);
    expect(splitSse(r.rest + b.slice(10)).events).toEqual([{ type: "done" }]);
  });
});

describe("estimateTokens", () => {
  it("≈ 4 caracteres por token", () => {
    expect(estimateTokens("abcdefgh")).toBe(2);
    expect(estimateTokens("")).toBe(0);
  });
});
