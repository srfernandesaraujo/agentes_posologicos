-- Busca por partes (chunks) na base de conhecimento dos agentes: cada fonte e dividida em trechos, indexada por significado (embeddings Gemini, 768
-- dimensoes) e por palavras (full-text em portugues). O agente recebe so os trechos relevantes a cada pergunta, em vez das 30 primeiras fontes cortadas
-- em 2.000 caracteres. Ligado por base (rag_enabled), desligado por padrao: bases existentes continuam como estao ate o dono ativar.
-- Tambem registra, por pergunta, a melhor similaridade encontrada (base do painel "o aluno perguntou e a base nao tem"). Idempotente.

CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

ALTER TABLE public.knowledge_bases ADD COLUMN IF NOT EXISTS rag_enabled boolean NOT NULL DEFAULT false;

ALTER TABLE public.knowledge_sources
  ADD COLUMN IF NOT EXISTS index_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS index_error text NULL,
  ADD COLUMN IF NOT EXISTS chunk_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS char_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS indexed_at timestamptz NULL;
ALTER TABLE public.knowledge_sources DROP CONSTRAINT IF EXISTS knowledge_sources_index_status_check;
ALTER TABLE public.knowledge_sources
  ADD CONSTRAINT knowledge_sources_index_status_check CHECK (index_status IN ('none', 'indexing', 'indexed', 'error'));

CREATE TABLE IF NOT EXISTS public.knowledge_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES public.knowledge_sources(id) ON DELETE CASCADE,
  knowledge_base_id uuid NOT NULL REFERENCES public.knowledge_bases(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  chunk_index integer NOT NULL,
  content text NOT NULL,
  embedding extensions.vector(768) NOT NULL,
  fts tsvector GENERATED ALWAYS AS (to_tsvector('portuguese', content)) STORED,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS knowledge_chunks_source_idx ON public.knowledge_chunks (source_id, chunk_index);
CREATE INDEX IF NOT EXISTS knowledge_chunks_kb_idx ON public.knowledge_chunks (knowledge_base_id);
CREATE INDEX IF NOT EXISTS knowledge_chunks_fts_idx ON public.knowledge_chunks USING gin (fts);
CREATE INDEX IF NOT EXISTS knowledge_chunks_embedding_idx ON public.knowledge_chunks USING hnsw (embedding extensions.vector_cosine_ops);

ALTER TABLE public.knowledge_chunks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "knowledge_chunks_owner_select" ON public.knowledge_chunks;
CREATE POLICY "knowledge_chunks_owner_select" ON public.knowledge_chunks FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
-- Escrita so pelo servidor (service role): nao ha politica de INSERT/UPDATE/DELETE para usuarios.

CREATE TABLE IF NOT EXISTS public.knowledge_retrieval_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  knowledge_base_id uuid NULL REFERENCES public.knowledge_bases(id) ON DELETE SET NULL,
  agent_id uuid NULL,
  room_id uuid NULL,
  question text NOT NULL,
  mode text NOT NULL DEFAULT 'retrieval',
  top_similarity double precision NULL,
  hit_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS knowledge_retrieval_log_owner_idx ON public.knowledge_retrieval_log (owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS knowledge_retrieval_log_agent_idx ON public.knowledge_retrieval_log (agent_id, created_at DESC);
ALTER TABLE public.knowledge_retrieval_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "knowledge_retrieval_log_owner_select" ON public.knowledge_retrieval_log;
CREATE POLICY "knowledge_retrieval_log_owner_select" ON public.knowledge_retrieval_log FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));

-- Busca hibrida: significado (cosseno) + palavras (full-text), fundidas por posicao (RRF). Devolve os p_limit melhores trechos das bases pedidas.
CREATE OR REPLACE FUNCTION public.match_knowledge_chunks(
  p_kb_ids uuid[],
  p_embedding extensions.vector(768),
  p_query text,
  p_limit integer DEFAULT 8
)
RETURNS TABLE (chunk_id uuid, src_id uuid, src_name text, chunk_idx integer, chunk_text text, similarity double precision, score double precision)
LANGUAGE sql STABLE
SET search_path = public, extensions
AS $$
  WITH q AS (
    SELECT to_tsquery('simple', string_agg(quote_literal(l), ' | ')) AS tsq
    FROM unnest(tsvector_to_array(to_tsvector('portuguese', coalesce(p_query, '')))) AS l
  ),
  sem0 AS (
    SELECT c.id, 1 - (c.embedding <=> p_embedding) AS sim
    FROM public.knowledge_chunks c
    WHERE c.knowledge_base_id = ANY (p_kb_ids)
    ORDER BY c.embedding <=> p_embedding
    LIMIT 24
  ),
  sem AS (SELECT id, sim, row_number() OVER (ORDER BY sim DESC) AS r FROM sem0),
  lex0 AS (
    SELECT c.id, ts_rank_cd(c.fts, q.tsq) AS rk
    FROM public.knowledge_chunks c, q
    WHERE q.tsq IS NOT NULL AND c.knowledge_base_id = ANY (p_kb_ids) AND c.fts @@ q.tsq
    ORDER BY ts_rank_cd(c.fts, q.tsq) DESC
    LIMIT 24
  ),
  lex AS (SELECT id, row_number() OVER (ORDER BY rk DESC) AS r FROM lex0),
  fused AS (
    SELECT coalesce(s.id, l.id) AS id, s.sim,
           coalesce(1.0 / (60 + s.r), 0) + coalesce(1.0 / (60 + l.r), 0) AS score
    FROM sem s FULL OUTER JOIN lex l ON l.id = s.id
  )
  SELECT c.id, c.source_id, ks.name, c.chunk_index, c.content,
         coalesce(f.sim, 1 - (c.embedding <=> p_embedding)) AS similarity, f.score
  FROM fused f
  JOIN public.knowledge_chunks c ON c.id = f.id
  JOIN public.knowledge_sources ks ON ks.id = c.source_id
  ORDER BY f.score DESC
  LIMIT greatest(1, least(p_limit, 20));
$$;

REVOKE ALL ON FUNCTION public.match_knowledge_chunks(uuid[], extensions.vector, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.match_knowledge_chunks(uuid[], extensions.vector, text, integer) TO service_role;
