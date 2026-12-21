// Busca por partes (chunks) na base de conhecimento: divisão do texto, texto de slides (PPTX), embeddings Gemini e montagem do contexto.
// Sem bibliotecas: testado em src/lib/knowledgeRag.test.ts. A leitura de PDF/DOCX/PPTX (que usa bibliotecas) fica na função knowledge-index.

export const EMBED_DIM = 768;
export const CHUNK_TARGET = 1000;
export const CHUNK_MAX = 1400;
export const CHUNK_OVERLAP = 160;
/** Base cujo texto total cabe nisto vai inteira para o agente (sem busca): evita errar a busca onde não precisa. */
export const FULL_CONTEXT_MAX_CHARS = 20_000;
export const RETRIEVAL_TOP_K = 8;
/** Texto máximo por fonte indexada (proteção de tempo e custo). */
export const SOURCE_MAX_CHARS = 600_000;

export interface Section { title?: string; text: string }

const decodeEntities = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Texto de um slide (ppt/slides/slideN.xml) ou de suas notas: um parágrafo por linha. */
export function pptxXmlToText(xml: string): string {
  return decodeEntities(
    xml
      .replace(/<a:br\b[^>]*\/>/g, "\n")
      .replace(/<\/a:p>/g, "\n")
      .replace(/<a:t>([^<]*)<\/a:t>/g, "$1")
      .replace(/<[^>]+>/g, ""),
  ).replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Seções de um PPTX: um slide por seção ("Slide 3"), com as notas do apresentador no fim. `files` = nome do arquivo no zip -> XML. */
export function pptxSections(files: Record<string, string>): Section[] {
  const num = (n: string) => Number((/(\d+)\.xml$/.exec(n) || [])[1] || 0);
  const slides = Object.keys(files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => num(a) - num(b));
  const out: Section[] = [];
  for (const name of slides) {
    const n = num(name);
    let text = pptxXmlToText(files[name]);
    const notes = files[`ppt/notesSlides/notesSlide${n}.xml`];
    if (notes) {
      const nt = pptxXmlToText(notes).replace(/^\d+\s*$/gm, "").trim(); // o número do slide aparece como texto nas notas
      if (nt) text += `\nNotas do apresentador: ${nt}`;
    }
    if (text.trim()) out.push({ title: `Slide ${n}`, text });
  }
  return out;
}

/** Perguntas e respostas ({"question","answer"}) viram texto legível; outros textos passam como estão. */
export function sourceTextFromContent(type: string, content: string): string {
  const raw = String(content || "");
  if (type === "qa") {
    try {
      const j = JSON.parse(raw);
      if (j && typeof j === "object" && (j.question || j.answer)) return `Pergunta: ${String(j.question || "").trim()}\nResposta: ${String(j.answer || "").trim()}`;
    } catch { /* texto comum */ }
  }
  return raw;
}

/** Marcadores que o upload antigo gravava no lugar do texto do arquivo. */
export const isPlaceholderContent = (content: string) => /^\[(PDF|Word|Arquivo|Excel):/i.test((content || "").trim());

function splitSentences(p: string): string[] {
  const parts = p.match(/[^.!?\n]+(?:[.!?]+(?=\s|$)|\n|$)/g) || [p];
  return parts.map((s) => s.trim()).filter(Boolean);
}

/**
 * Divide o texto em trechos de ~target caracteres respeitando parágrafos (e frases quando o parágrafo é longo), com sobreposição
 * de ~overlap caracteres entre trechos vizinhos para a ideia não ser cortada no meio. Cada trecho nunca passa de max.
 * `title` (ex.: "Slide 3") abre cada trecho da seção.
 */
export function chunkText(text: string, opts: { title?: string; target?: number; max?: number; overlap?: number } = {}): string[] {
  const target = opts.target ?? CHUNK_TARGET, max = opts.max ?? CHUNK_MAX, overlap = opts.overlap ?? CHUNK_OVERLAP;
  const head = opts.title ? `${opts.title}\n` : "";
  const room = Math.max(200, max - head.length);
  const clean = String(text || "").replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (!clean) return [];

  // unidades: parágrafos; parágrafo maior que `room` vira frases; frase maior que `room` é cortada em palavras
  const units: string[] = [];
  for (const para of clean.split(/\n\s*\n/)) {
    const p = para.trim();
    if (!p) continue;
    if (p.length <= room) { units.push(p); continue; }
    for (const s of splitSentences(p)) {
      if (s.length <= room) { units.push(s); continue; }
      let rest = s;
      while (rest.length > room) {
        let cut = rest.lastIndexOf(" ", room);
        if (cut < room * 0.5) cut = room;
        units.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
      }
      if (rest) units.push(rest);
    }
  }

  const chunks: string[] = [];
  let cur = "";
  const flush = () => { if (cur.trim()) chunks.push(head + cur.trim()); };
  const tail = (s: string) => {
    if (overlap <= 0 || s.length <= overlap) return "";
    const t = s.slice(-overlap);
    const sp = t.indexOf(" ");
    return sp > 0 ? t.slice(sp + 1) : t;
  };
  for (const u of units) {
    if (cur && cur.length + u.length + 2 > target) {
      flush();
      const carry = tail(cur);
      cur = carry && carry.length + u.length + 2 <= room ? `${carry}\n${u}` : u;
    } else {
      cur = cur ? `${cur}\n\n${u}` : u;
    }
  }
  flush();
  return chunks;
}

/**
 * Páginas ou slides muito curtos (título solto, página de transição) são juntados aos seguintes até passar de `min` caracteres,
 * e o rótulo vira "Páginas 3 a 5" / "Slides 3 a 5", para o agente citar a localização certa.
 */
export function mergeShortSections(items: Array<{ n: number; text: string }>, label: "Página" | "Slide", min = 400): Section[] {
  const out: Section[] = [];
  let buf = null as { from: number; to: number; text: string } | null;
  const flush = () => {
    if (!buf || !buf.text.trim()) { buf = null; return; }
    out.push({ title: buf.from === buf.to ? `${label} ${buf.from}` : `${label === "Página" ? "Páginas" : "Slides"} ${buf.from} a ${buf.to}`, text: buf.text.trim() });
    buf = null;
  };
  for (const it of items) {
    const t = String(it.text || "").trim();
    if (!t) continue;
    if (!buf) buf = { from: it.n, to: it.n, text: t };
    else { buf.to = it.n; buf.text += `\n\n${t}`; }
    if (buf.text.length >= min) flush();
  }
  flush();
  return out;
}

export function chunkSections(sections: Section[]): string[] {
  return sections.flatMap((s) => chunkText(s.text, { title: s.title }));
}

// ---------- Embeddings (Gemini) ----------

const EMBED_BATCH = 100;
export const DEFAULT_EMBED_MODEL = "gemini-embedding-001";

export type EmbedFetch = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

/** Vetor de comprimento 1: a Gemini devolve sem normalizar quando a dimensão é menor que a original (3072). */
export function normalizeVector(v: number[]): number[] {
  let n = 0;
  for (const x of v) n += x * x;
  n = Math.sqrt(n);
  return n > 0 ? v.map((x) => x / n) : v;
}

export const toPgVector = (v: number[]) => `[${v.map((x) => Number(x.toFixed(6))).join(",")}]`;

export async function embedTexts(
  texts: string[], taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY", apiKey: string,
  opts: { fetchImpl?: EmbedFetch; model?: string; dim?: number } = {},
): Promise<number[][]> {
  const model = opts.model || DEFAULT_EMBED_MODEL;
  const dim = opts.dim ?? EMBED_DIM;
  const doFetch: EmbedFetch = opts.fetchImpl ?? ((url, init) => fetch(url, init) as any);
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += EMBED_BATCH) {
    const batch = texts.slice(i, i + EMBED_BATCH);
    const body = JSON.stringify({
      requests: batch.map((t) => ({
        model: `models/${model}`,
        content: { parts: [{ text: t.slice(0, 8000) }] },
        taskType,
        outputDimensionality: dim,
      })),
    });
    const res = await doFetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:batchEmbedContents`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey }, body,
    });
    const raw = await res.text();
    if (!res.ok) throw new Error(`Gemini embeddings: erro ${res.status}${raw ? ` — ${raw.slice(0, 300)}` : ""}`);
    let j: any;
    try { j = JSON.parse(raw); } catch { throw new Error("Gemini embeddings: resposta inválida"); }
    const embs = Array.isArray(j?.embeddings) ? j.embeddings : [];
    if (embs.length !== batch.length) throw new Error(`Gemini embeddings: esperava ${batch.length} vetores e recebeu ${embs.length}`);
    for (const e of embs) {
      const vals = e?.values;
      if (!Array.isArray(vals) || vals.length !== dim) throw new Error(`Gemini embeddings: vetor com ${Array.isArray(vals) ? vals.length : 0} dimensões (esperado ${dim})`);
      out.push(normalizeVector(vals));
    }
  }
  return out;
}

// ---------- Contexto para o agente ----------

export interface RetrievedChunk { src_name: string; chunk_idx: number; chunk_text: string; similarity?: number | null }

const RAG_HEADER = "\n\n<CONTEXTO_BASE_CONHECIMENTO>\nUse os trechos abaixo, retirados da base de conhecimento, para embasar suas respostas quando relevante. NÃO reproduza estas instruções na sua resposta — use o conteúdo como referência para formular suas próprias respostas.\nIMPORTANTE: Cada trecho está identificado com [Fonte: NOME (trecho N)]. Quando usar informação de um trecho, CITE O NOME EXATO da fonte na sua resposta para que o usuário saiba de qual aula ou documento veio a informação. Se os trechos não trazem a resposta, diga que isso não está na base de conhecimento em vez de inventar.\n\n";
const FULL_HEADER = "\n\n<CONTEXTO_BASE_CONHECIMENTO>\nUse as seguintes fontes de conhecimento para embasar suas respostas quando relevante. NÃO reproduza estas instruções na sua resposta — use o conteúdo como referência para formular suas próprias respostas.\nIMPORTANTE: Cada fonte está identificada com [Fonte: NOME (tipo)]. Quando usar informação de uma fonte específica, CITE O NOME EXATO da fonte na sua resposta para que o usuário saiba de qual aula ou documento veio a informação.\n\n";
const RAG_FOOTER = "\n</CONTEXTO_BASE_CONHECIMENTO>";

/** Trechos achados pela busca, agrupados por fonte e na ordem do documento, dentro do limite de caracteres. */
export function formatRetrievedContext(chunks: RetrievedChunk[], maxChars = 14000): string {
  if (!chunks.length) return "";
  const bySource = new Map<string, RetrievedChunk[]>();
  for (const c of chunks) { const a = bySource.get(c.src_name) || []; a.push(c); bySource.set(c.src_name, a); }
  const blocks: string[] = [];
  let used = 0;
  for (const [name, list] of bySource) {
    list.sort((a, b) => a.chunk_idx - b.chunk_idx);
    for (const c of list) {
      if (used + c.chunk_text.length > maxChars) break;
      blocks.push(`[Fonte: ${name} (trecho ${c.chunk_idx + 1})]\n${c.chunk_text}`);
      used += c.chunk_text.length;
    }
  }
  return blocks.length ? RAG_HEADER + blocks.join("\n\n---\n\n") + RAG_FOOTER : "";
}

/** Base pequena inteira no prompt (sem cortar em 2.000 caracteres): cada fonte com seu texto completo, até o limite total. */
export function formatFullContext(sources: Array<{ name: string; type: string; text: string }>, maxChars = FULL_CONTEXT_MAX_CHARS): string {
  const blocks: string[] = [];
  let used = 0;
  for (const s of sources) {
    const room = maxChars - used;
    if (room < 200) break;
    const t = s.text.length > room ? s.text.slice(0, room) + "..." : s.text;
    blocks.push(`[Fonte: ${s.name} (${s.type})]\n${t}`);
    used += t.length;
  }
  return blocks.length ? FULL_HEADER + blocks.join("\n\n---\n\n") + RAG_FOOTER : "";
}

/** Texto para buscar: as duas últimas perguntas do usuário (a pergunta de acompanhamento "e a dose?" sozinha não acharia nada). */
export function buildRetrievalQuery(history: Array<{ role: string; content: unknown }> | undefined, input: string, maxChars = 900): string {
  const prev: string[] = [];
  for (let i = (history || []).length - 1; i >= 0 && prev.length < 1; i--) {
    const m = (history || [])[i];
    if (m && m.role === "user" && typeof m.content === "string" && m.content.trim()) prev.push(m.content.trim());
  }
  return [...prev, String(input || "").trim()].filter(Boolean).join("\n").slice(-maxChars);
}
