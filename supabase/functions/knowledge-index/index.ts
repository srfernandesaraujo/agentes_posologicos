// Indexa as fontes de uma base de conhecimento para a busca por partes: lê o arquivo inteiro (PDF, Word, PowerPoint, texto), divide em
// trechos, gera embeddings (Gemini) e grava em knowledge_chunks. Cada chamada faz pouco trabalho (limite de CPU/memória da função, erro 546):
// o navegador conduz os passos. Ações: ping (testa a chave), plan (lista as fontes a indexar), prepare (lê e divide uma fonte, grava os trechos
// sem vetor) e embed (gera os vetores de um lote de trechos; quando acaba, marca a fonte como indexada).
// O dono da base (ou admin) chama; a escrita usa service role.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { unzipSync, strFromU8 } from "https://esm.sh/fflate@0.8.2";
import { extractText, getDocumentProxy } from "https://esm.sh/unpdf@0.12.1";
import { docxXmlToText, tidyPdfText } from "../_shared/fileText.ts";
import {
  chunkSections, chunkText, embedTexts, isPlaceholderContent, mergeShortSections, pptxSections, sourceTextFromContent, toPgVector,
  DEFAULT_EMBED_MODEL, EMBED_DIM, SOURCE_MAX_CHARS, type Section,
} from "../_shared/knowledgeRag.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const FILE_MAX_BYTES = 20 * 1024 * 1024;
const EMBED_LOTE = 40;
const BUCKET = "knowledge-files";

function decodeText(bytes: Uint8Array): string {
  const utf8 = new TextDecoder("utf-8").decode(bytes);
  if (!utf8.includes("�")) return utf8;
  return new TextDecoder("windows-1252").decode(bytes);
}

async function readFileSections(name: string, bytes: Uint8Array): Promise<{ sections: Section[]; pages: number | null }> {
  const ext = (name.toLowerCase().split(".").pop() || "").trim();
  if (!bytes.length) throw new Error("O arquivo está vazio.");
  if (bytes.length > FILE_MAX_BYTES) throw new Error("O arquivo passa de 20 MB. Envie uma versão menor ou divida em partes.");
  if (ext === "pdf") {
    let pdfText: string[] = []; let total = 0;
    try {
      const pdf = await getDocumentProxy(new Uint8Array(bytes));
      const r = await extractText(pdf, { mergePages: false });
      total = r.totalPages; pdfText = (r.text as unknown as string[]).map((t) => tidyPdfText(String(t || "")));
    } catch { throw new Error("Não consegui ler esse PDF. Confira se não está corrompido ou protegido por senha."); }
    const sections = mergeShortSections(pdfText.map((t, i) => ({ n: i + 1, text: t })), "Página");
    if (!sections.length || sections.reduce((n, x) => n + x.text.length, 0) < 40) throw new Error("Esse PDF não tem texto selecionável (talvez seja escaneado). Envie uma versão com texto.");
    return { sections, pages: total };
  }
  if (ext === "docx") {
    const files = unzipSync(bytes, { filter: (f) => f.name === "word/document.xml" });
    const xml = files["word/document.xml"];
    if (!xml) throw new Error("Não consegui ler esse arquivo do Word.");
    const text = docxXmlToText(strFromU8(xml));
    if (!text.trim()) throw new Error("O documento não tem texto.");
    return { sections: [{ text }], pages: null };
  }
  if (ext === "pptx") {
    const files = unzipSync(bytes, { filter: (f) => /^ppt\/(slides\/slide|notesSlides\/notesSlide)\d+\.xml$/.test(f.name) });
    const xmls: Record<string, string> = {};
    for (const [k, v] of Object.entries(files)) xmls[k] = strFromU8(v);
    const slides = pptxSections(xmls);
    if (!slides.length) throw new Error("Não encontrei texto nos slides.");
    const items = slides.map((s) => ({ n: Number(/(\d+)/.exec(s.title || "")?.[1] || 0), text: s.text }));
    return { sections: mergeShortSections(items, "Slide"), pages: slides.length };
  }
  if (["txt", "md", "csv", "tsv", "json", "html", "htm"].includes(ext)) {
    const text = decodeText(bytes).replace(/\r/g, "");
    if (!text.trim()) throw new Error("O documento não tem texto.");
    return { sections: [{ text }], pages: null };
  }
  if (ext === "doc" || ext === "ppt" || ext === "xls" || ext === "xlsx") throw new Error(`Arquivos .${ext} não são lidos. Salve como .docx, .pptx ou PDF e envie de novo.`);
  throw new Error(`Formato .${ext || "?"} não suportado. Use PDF, DOCX, PPTX, TXT ou MD.`);
}

/** Passo 1: lê a fonte inteira, divide em trechos e grava os trechos (sem vetor). Troca o marcador antigo de arquivo pelo texto lido. */
async function prepareSource(admin: any, src: any): Promise<{ chunks: number; chars: number; pages: number | null; truncated: boolean }> {
  await admin.from("knowledge_sources").update({ index_status: "indexing", index_error: null }).eq("id", src.id);
  try {
    let sections: Section[];
    let pages: number | null = null;
    let replaceContent: string | null = null;
    const content = String(src.content || "");
    if (src.type === "file" && src.file_path) {
      const { data: blob, error } = await admin.storage.from(BUCKET).download(src.file_path);
      if (error || !blob) throw new Error("Não consegui baixar o arquivo enviado.");
      const read = await readFileSections(src.file_path.split("/").pop() || src.name, new Uint8Array(await blob.arrayBuffer()));
      sections = read.sections; pages = read.pages;
      if (!content.trim() || isPlaceholderContent(content)) replaceContent = sections.map((s) => (s.title ? `${s.title}\n${s.text}` : s.text)).join("\n\n");
    } else {
      const text = sourceTextFromContent(src.type, content);
      if (!text.trim() || isPlaceholderContent(text)) throw new Error("Esta fonte não tem texto para indexar.");
      sections = [{ text }];
    }
    let total = sections.reduce((n, s) => n + s.text.length, 0);
    let truncated = false;
    if (total > SOURCE_MAX_CHARS) {
      truncated = true; let left = SOURCE_MAX_CHARS;
      sections = sections.map((s) => { const t = s.text.slice(0, Math.max(0, left)); left -= t.length; return { ...s, text: t }; }).filter((s) => s.text.trim());
      total = sections.reduce((n, s) => n + s.text.length, 0);
    }
    const chunks = sections.length === 1 && !sections[0].title ? chunkText(sections[0].text) : chunkSections(sections);
    if (!chunks.length) throw new Error("Não consegui extrair trechos desta fonte.");

    await admin.from("knowledge_chunks").delete().eq("source_id", src.id);
    for (let i = 0; i < chunks.length; i += 100) {
      const rows = chunks.slice(i, i + 100).map((c, k) => ({ source_id: src.id, knowledge_base_id: src.knowledge_base_id, user_id: src.user_id, chunk_index: i + k, content: c }));
      const { error } = await admin.from("knowledge_chunks").insert(rows);
      if (error) throw new Error(`Falha ao gravar os trechos: ${error.message}`);
    }
    const patch: Record<string, unknown> = { index_status: "indexing", chunk_count: chunks.length, char_count: total, indexed_at: null };
    if (replaceContent !== null) {
      patch.content = replaceContent.slice(0, SOURCE_MAX_CHARS);
      patch.metadata = { ...(src.metadata || {}), extracted: true, pages, truncated };
    }
    await admin.from("knowledge_sources").update(patch).eq("id", src.id);
    return { chunks: chunks.length, chars: total, pages, truncated };
  } catch (e) {
    await admin.from("knowledge_sources").update({ index_status: "error", index_error: ((e as Error).message || "Falha ao indexar").slice(0, 300) }).eq("id", src.id);
    throw e;
  }
}

/** Passo 2 (repetido): gera os vetores de um lote de trechos ainda sem vetor. Quando não sobra nenhum, marca a fonte como indexada. */
async function embedBatch(admin: any, src: any, apiKey: string): Promise<{ remaining: number; total: number; done: boolean }> {
  try {
    const { data: rows, error } = await admin.from("knowledge_chunks")
      .select("id, source_id, knowledge_base_id, user_id, chunk_index, content")
      .eq("source_id", src.id).is("embedding", null).order("chunk_index").limit(EMBED_LOTE);
    if (error) throw new Error(`Falha ao ler os trechos: ${error.message}`);
    const batch = (rows || []) as any[];
    if (batch.length) {
      const vectors = await embedTexts(batch.map((r) => r.content), "RETRIEVAL_DOCUMENT", apiKey, { model: Deno.env.get("GEMINI_EMBEDDING_MODEL") || DEFAULT_EMBED_MODEL });
      const up = batch.map((r, k) => ({ ...r, embedding: toPgVector(vectors[k]) }));
      const { error: upErr } = await admin.from("knowledge_chunks").upsert(up, { onConflict: "id" });
      if (upErr) throw new Error(`Falha ao gravar os vetores: ${upErr.message}`);
    }
    const { count: remaining } = await admin.from("knowledge_chunks").select("id", { count: "exact", head: true }).eq("source_id", src.id).is("embedding", null);
    const left = remaining || 0;
    if (left === 0) await admin.from("knowledge_sources").update({ index_status: "indexed", index_error: null, indexed_at: new Date().toISOString() }).eq("id", src.id);
    return { remaining: left, total: src.chunk_count || 0, done: left === 0 };
  } catch (e) {
    await admin.from("knowledge_sources").update({ index_status: "error", index_error: ((e as Error).message || "Falha ao indexar").slice(0, 300) }).eq("id", src.id);
    throw e;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Não autenticado" }, 401);
    const { data: isAdmin } = await admin.rpc("has_role", { _user_id: user.id, _role: "admin" });

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");
    const apiKey = Deno.env.get("GEMINI_API_KEY");

    if (action === "ping") {
      if (!apiKey) return json({ ok: false, error: "A chave GEMINI_API_KEY não está configurada nos segredos do Supabase." }, 200);
      try {
        const [v] = await embedTexts(["teste de conexão"], "RETRIEVAL_QUERY", apiKey, { model: Deno.env.get("GEMINI_EMBEDDING_MODEL") || DEFAULT_EMBED_MODEL });
        return json({ ok: true, dim: v.length, expected: EMBED_DIM, model: Deno.env.get("GEMINI_EMBEDDING_MODEL") || DEFAULT_EMBED_MODEL });
      } catch (e) { return json({ ok: false, error: (e as Error).message }, 200); }
    }
    if (!apiKey) return json({ error: "A chave GEMINI_API_KEY não está configurada no servidor." }, 500);

    const canUse = (src: { user_id: string }) => isAdmin || src.user_id === user.id;

    if (action === "plan") {
      const { data: kb } = await admin.from("knowledge_bases").select("id, user_id").eq("id", String(body.knowledge_base_id || "")).maybeSingle();
      if (!kb) return json({ error: "Base não encontrada" }, 404);
      if (!canUse(kb)) return json({ error: "Sem permissão" }, 403);
      let q = admin.from("knowledge_sources").select("id, name, index_status").eq("knowledge_base_id", kb.id).eq("status", "ready").order("created_at");
      if (body.force !== true) q = q.neq("index_status", "indexed");
      const { data } = await q;
      return json({ ok: true, sources: data || [] });
    }

    if (action === "prepare" || action === "embed") {
      const { data: src } = await admin.from("knowledge_sources").select("*").eq("id", String(body.source_id || "")).maybeSingle();
      if (!src) return json({ error: "Fonte não encontrada" }, 404);
      if (!canUse(src)) return json({ error: "Sem permissão" }, 403);
      try {
        if (action === "prepare") return json({ ok: true, ...(await prepareSource(admin, src)) });
        return json({ ok: true, ...(await embedBatch(admin, src, apiKey)) });
      } catch (e) { return json({ ok: false, error: (e as Error).message }); }
    }

    return json({ error: "Ação inválida" }, 400);
  } catch (e) {
    console.error("knowledge-index error:", (e as Error).message);
    return json({ error: (e as Error).message }, 500);
  }
});
