// Leitura de respostas em stream (SSE) dos provedores compatíveis com a API da OpenAI.
// Parte pura (sem rede): `createSseParser` recebe pedaços de texto e devolve os eventos já decodificados.

export interface StreamEvent {
  /** Trecho novo de texto da resposta. */
  delta?: string;
  /** Motivo de parada informado pelo provedor ("stop", "length"...). */
  finishReason?: string;
  /** Uso de tokens (vem no último pedaço quando pedimos `include_usage`). */
  usage?: { tokensInput: number; tokensOutput: number };
  /** Fim do fluxo (`data: [DONE]`). */
  done?: boolean;
}

/** Parser incremental: um evento SSE termina em linha em branco; pedaços podem chegar cortados no meio de uma linha. */
export function createSseParser() {
  let buffer = "";

  const parseData = (data: string): StreamEvent | null => {
    const d = data.trim();
    if (!d) return null;
    if (d === "[DONE]") return { done: true };
    let obj: any;
    try { obj = JSON.parse(d); } catch { return null; }
    const ev: StreamEvent = {};
    const choice = obj?.choices?.[0];
    const delta = choice?.delta?.content;
    if (typeof delta === "string" && delta) ev.delta = delta;
    if (choice?.finish_reason) ev.finishReason = String(choice.finish_reason);
    if (obj?.usage && (obj.usage.prompt_tokens != null || obj.usage.completion_tokens != null)) {
      ev.usage = { tokensInput: Number(obj.usage.prompt_tokens) || 0, tokensOutput: Number(obj.usage.completion_tokens) || 0 };
    }
    return ev.delta || ev.finishReason || ev.usage ? ev : null;
  };

  const drain = (final: boolean): StreamEvent[] => {
    const out: StreamEvent[] = [];
    buffer = buffer.replace(/\r\n/g, "\n");
    let idx: number;
    while ((idx = buffer.indexOf("\n\n")) >= 0) {
      const block = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      const data = block.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).replace(/^ /, "")).join("\n");
      const ev = parseData(data);
      if (ev) out.push(ev);
    }
    if (final && buffer.trim()) {
      const data = buffer.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).replace(/^ /, "")).join("\n");
      buffer = "";
      const ev = parseData(data);
      if (ev) out.push(ev);
    }
    return out;
  };

  return {
    feed(text: string): StreamEvent[] { buffer += text; return drain(false); },
    end(): StreamEvent[] { return drain(true); },
  };
}

/** Estimativa de tokens (≈ 4 caracteres) para quando o provedor não devolve o uso no stream. */
export function estimateTokens(text: string): number {
  return Math.ceil((text || "").length / 4);
}

export interface StreamedResult {
  output: string;
  finishReason?: string;
  usage?: { tokensInput: number; tokensOutput: number };
  /** O fluxo caiu antes do fim normal (tempo esgotado ou conexão cortada). */
  interrupted: boolean;
}

/** Lê a resposta HTTP até o fim, chamando `onDelta` a cada trecho. Nunca lança: devolve o que chegou. */
export async function readChatStream(resp: Response, onDelta: (text: string) => void): Promise<StreamedResult> {
  const parser = createSseParser();
  const result: StreamedResult = { output: "", interrupted: false };
  const apply = (events: StreamEvent[]) => {
    for (const ev of events) {
      if (ev.delta) { result.output += ev.delta; onDelta(ev.delta); }
      if (ev.finishReason) result.finishReason = ev.finishReason;
      if (ev.usage) result.usage = ev.usage;
    }
  };
  try {
    if (!resp.body) throw new Error("sem corpo");
    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      apply(parser.feed(decoder.decode(value, { stream: true })));
    }
    apply(parser.end());
  } catch {
    result.interrupted = true;
    apply(parser.end());
  }
  return result;
}
