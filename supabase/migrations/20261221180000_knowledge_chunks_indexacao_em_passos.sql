-- Indexacao em passos: primeiro os trechos de texto sao gravados (sem vetor), depois os vetores entram em lotes pequenos, para cada chamada da
-- funcao caber no limite de CPU/memoria (erro 546). Por isso o vetor passa a poder ficar vazio enquanto a fonte esta sendo indexada;
-- a busca ignora trechos sem vetor. Idempotente.

ALTER TABLE public.knowledge_chunks ALTER COLUMN embedding DROP NOT NULL;
CREATE INDEX IF NOT EXISTS knowledge_chunks_pending_idx ON public.knowledge_chunks (source_id, chunk_index) WHERE embedding IS NULL;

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
    WHERE c.knowledge_base_id = ANY (p_kb_ids) AND c.embedding IS NOT NULL
    ORDER BY c.embedding <=> p_embedding
    LIMIT 24
  ),
  sem AS (SELECT id, sim, row_number() OVER (ORDER BY sim DESC) AS r FROM sem0),
  lex0 AS (
    SELECT c.id, ts_rank_cd(c.fts, q.tsq) AS rk
    FROM public.knowledge_chunks c, q
    WHERE q.tsq IS NOT NULL AND c.knowledge_base_id = ANY (p_kb_ids) AND c.embedding IS NOT NULL AND c.fts @@ q.tsq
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
