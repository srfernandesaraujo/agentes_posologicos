// Cliente do envio em stream da Conversa com o Time (SSE da função `squad-chat`, ação `send` com `stream: true`).
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, supabase } from "@/integrations/supabase/client";

export type ChatStreamEvent =
  | { type: "message"; message: any }
  | { type: "delta"; agentId: string; text: string }
  | { type: "done"; messages: any[]; usage: any }
  | { type: "error"; error: string; code?: string };

/** Parser incremental de SSE: devolve os objetos JSON de cada `data:` já completo e o resto ainda incompleto. */
export function splitSse(buffer: string): { events: any[]; rest: string } {
  const text = buffer.replace(/\r\n/g, "\n");
  const events: any[] = [];
  let rest = text;
  let idx: number;
  while ((idx = rest.indexOf("\n\n")) >= 0) {
    const block = rest.slice(0, idx);
    rest = rest.slice(idx + 2);
    const data = block.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).replace(/^ /, "")).join("\n");
    if (!data.trim()) continue;
    try { events.push(JSON.parse(data)); } catch { /* pedaço inválido: ignora */ }
  }
  return { events, rest };
}

/** Erro de rede/servidor ANTES de qualquer evento: o chamador pode refazer pelo envio normal sem duplicar nada. */
export class StreamNotStarted extends Error {}

export async function streamChatSend(body: Record<string, unknown>, onEvent: (ev: ChatStreamEvent) => void): Promise<{ messages: any[]; usage: any }> {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  let resp: Response;
  try {
    resp = await fetch(`${SUPABASE_URL}/functions/v1/squad-chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_PUBLISHABLE_KEY, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ ...body, stream: true }),
    });
  } catch (e: any) {
    throw new StreamNotStarted(e?.message || "sem conexão");
  }
  const ctype = resp.headers.get("content-type") || "";
  if (!ctype.includes("text/event-stream")) {
    // Erros anteriores ao stream (401, 404...) chegam como JSON comum: mostra a mensagem do servidor.
    const raw = await resp.text();
    let data: any = null;
    try { data = raw ? JSON.parse(raw) : null; } catch { /* texto puro */ }
    const msg = (data && typeof data === "object" && data.error) || raw || `Erro na requisição (HTTP ${resp.status})`;
    if (resp.status >= 500 || resp.status === 404) throw new StreamNotStarted(String(msg));
    throw new Error(String(msg));
  }
  if (!resp.body) throw new StreamNotStarted("sem corpo");

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let started = false;
  let final: { messages: any[]; usage: any } | null = null;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const { events, rest } = splitSse(buffer);
      buffer = rest;
      for (const ev of events as ChatStreamEvent[]) {
        started = true;
        if (ev.type === "error") throw new Error(ev.error);
        if (ev.type === "done") final = { messages: ev.messages, usage: ev.usage };
        onEvent(ev);
      }
    }
  } catch (e: any) {
    if (!started) throw new StreamNotStarted(e?.message || "conexão interrompida");
    throw e;
  }
  if (!final) throw new Error("A conexão caiu antes do fim da resposta. Atualize a conversa para ver o que já foi gravado.");
  return final;
}
