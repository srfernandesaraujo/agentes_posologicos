// Contexto da base de conhecimento para o agente quando a base tem a "busca por partes" ligada (knowledge_bases.rag_enabled).
// Base pequena: vai inteira. Base grande: embedding da pergunta + busca híbrida nos trechos. Qualquer falha devolve handled = [] e o
// agent-chat segue com o caminho antigo (fontes cortadas em 2.000 caracteres), então nada quebra se a chave ou a busca falharem.
import {
  embedTexts, formatFullContext, formatRetrievedContext, buildRetrievalQuery, isPlaceholderContent, sourceTextFromContent, toPgVector,
  FULL_CONTEXT_MAX_CHARS, RETRIEVAL_TOP_K, DEFAULT_EMBED_MODEL, type RetrievedChunk,
} from "./knowledgeRag.ts";

export interface KnowledgeContextResult {
  /** Bases tratadas aqui: o agent-chat não deve aplicar o caminho antigo a elas. */
  handled: string[];
  context: string;
}

const LEGACY_EXCERPT = 2000;

const legacyBlock = (name: string, type: string, content: string) =>
  `[Fonte: ${name} (${type})]\n${content.length > LEGACY_EXCERPT ? content.slice(0, LEGACY_EXCERPT) + "..." : content}`;

export async function buildRagContext(
  admin: any,
  o: { kbIds: string[]; agentId: string; roomId?: string | null; input: string; history?: Array<{ role: string; content: unknown }> },
): Promise<KnowledgeContextResult> {
  const none: KnowledgeContextResult = { handled: [], context: "" };
  try {
    if (!o.kbIds.length) return none;
    const { data: bases } = await admin.from("knowledge_bases").select("id, user_id, rag_enabled").in("id", o.kbIds);
    const ragBases = ((bases || []) as any[]).filter((b) => b.rag_enabled);
    if (!ragBases.length) return none;
    const ragIds = ragBases.map((b) => b.id as string);

    const { data: srcRows } = await admin
      .from("knowledge_sources")
      .select("id, name, type, content, index_status, char_count")
      .in("knowledge_base_id", ragIds)
      .eq("status", "ready")
      .limit(200);
    const sources = ((srcRows || []) as any[]).map((s) => ({ ...s, text: sourceTextFromContent(s.type, s.content) }));
    const indexed = sources.filter((s) => s.index_status === "indexed");
    // Fontes ainda não indexadas não podem sumir: entram como no caminho antigo (primeiros 2.000 caracteres).
    const pending = sources
      .filter((s) => s.index_status !== "indexed" && s.text.trim().length >= 20 && !isPlaceholderContent(s.text))
      .slice(0, 30)
      .map((s) => legacyBlock(s.name, s.type, s.text));

    const question = buildRetrievalQuery(o.history, o.input);
    const logBase = { owner_id: ragBases[0].user_id, knowledge_base_id: ragIds[0], agent_id: o.agentId, room_id: o.roomId || null, question: String(o.input || "").slice(0, 500) };
    const log = async (mode: string, top: number | null, hits: number) => {
      try { await admin.from("knowledge_retrieval_log").insert({ ...logBase, mode, top_similarity: top, hit_count: hits }); } catch { /* o log nunca derruba a resposta */ }
    };

    let context = "";
    const totalChars = indexed.reduce((n, s) => n + s.text.length, 0);
    if (indexed.length && totalChars <= FULL_CONTEXT_MAX_CHARS) {
      context = formatFullContext(indexed.map((s) => ({ name: s.name, type: s.type, text: s.text })));
      await log("full", null, indexed.length);
    } else if (indexed.length) {
      const key = Deno.env.get("GEMINI_API_KEY");
      if (!key) { console.warn("knowledgeContext: GEMINI_API_KEY ausente; usando o caminho antigo"); return none; }
      const [vec] = await embedTexts([question], "RETRIEVAL_QUERY", key, { model: Deno.env.get("GEMINI_EMBEDDING_MODEL") || DEFAULT_EMBED_MODEL });
      const { data: hits, error } = await admin.rpc("match_knowledge_chunks", { p_kb_ids: ragIds, p_embedding: toPgVector(vec), p_query: question, p_limit: RETRIEVAL_TOP_K });
      if (error) { console.warn("knowledgeContext: busca falhou:", error.message); return none; }
      const chunks = (hits || []) as RetrievedChunk[];
      context = formatRetrievedContext(chunks);
      const top = chunks.reduce((m, c) => Math.max(m, Number(c.similarity ?? 0)), 0);
      await log("retrieval", chunks.length ? top : 0, chunks.length);
    }

    if (pending.length) {
      const extra = pending.join("\n\n---\n\n");
      context = context
        ? context.replace("\n</CONTEXTO_BASE_CONHECIMENTO>", `\n\n---\n\n${extra}\n</CONTEXTO_BASE_CONHECIMENTO>`)
        : `\n\n<CONTEXTO_BASE_CONHECIMENTO>\nUse as seguintes fontes de conhecimento para embasar suas respostas quando relevante. NÃO reproduza estas instruções na sua resposta. Cite o nome exato da fonte quando usar uma informação.\n\n${extra}\n</CONTEXTO_BASE_CONHECIMENTO>`;
    }
    return { handled: ragIds, context };
  } catch (e) {
    console.warn("knowledgeContext error:", (e as Error).message);
    return none;
  }
}
