-- Painel de atendimento do agente customizado: numeros exatos (por SQL) sobre as perguntas dos alunos nas salas por PIN
-- e cache da analise de temas feita por IA. So o dono do agente (ou admin) le. Idempotente.

CREATE TABLE IF NOT EXISTS public.agent_attendance_analysis (
  agent_id uuid NOT NULL,
  days integer NOT NULL,
  owner_id uuid NOT NULL,
  result jsonb NOT NULL,
  question_count integer NOT NULL DEFAULT 0,
  generated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (agent_id, days)
);
ALTER TABLE public.agent_attendance_analysis ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "agent_attendance_analysis_owner_select" ON public.agent_attendance_analysis;
CREATE POLICY "agent_attendance_analysis_owner_select" ON public.agent_attendance_analysis
  FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));

CREATE INDEX IF NOT EXISTS idx_room_messages_room_created ON public.room_messages (room_id, created_at);

CREATE OR REPLACE FUNCTION public.agent_attendance_stats(p_agent_id uuid, p_days integer DEFAULT 30, p_with_questions boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner uuid;
  v_days integer := greatest(1, least(coalesce(p_days, 30), 365));
  v_since timestamptz;
  v_tz constant text := 'America/Sao_Paulo';
  v_res jsonb;
BEGIN
  SELECT user_id INTO v_owner FROM public.custom_agents WHERE id = p_agent_id;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Agente não encontrado'; END IF;
  IF auth.uid() IS NULL OR (auth.uid() <> v_owner AND NOT public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'Sem permissão';
  END IF;
  v_since := now() - make_interval(days => v_days);

  WITH q AS MATERIALIZED (
    SELECT m.id, m.content, m.created_at,
           coalesce(m.participant_token::text, nullif(m.sender_email, ''), m.sender_name) AS who, m.room_id
    FROM public.room_messages m
    JOIN public.virtual_rooms r ON r.id = m.room_id
    WHERE r.agent_id = p_agent_id AND r.room_type = 'pin'
      AND m.role = 'user' AND NOT m.is_broadcast AND m.source = 'chat'
      AND m.created_at >= v_since
  ),
  lg AS MATERIALIZED (
    SELECT l.question, l.top_similarity, l.created_at
    FROM public.knowledge_retrieval_log l
    JOIN public.virtual_rooms r ON r.id = l.room_id AND r.room_type = 'pin'
    WHERE l.agent_id = p_agent_id AND l.mode = 'retrieval' AND l.created_at >= v_since
  )
  SELECT jsonb_build_object(
    'days', v_days,
    'total_questions', (SELECT count(*) FROM q),
    'students', (SELECT count(DISTINCT who) FROM q),
    'rooms', (SELECT count(DISTINCT room_id) FROM q),
    'by_hour', (SELECT coalesce(jsonb_agg(coalesce(x.c, 0) ORDER BY g.h), '[]'::jsonb)
                FROM generate_series(0, 23) AS g(h)
                LEFT JOIN (SELECT extract(hour FROM created_at AT TIME ZONE v_tz)::int AS h, count(*) AS c FROM q GROUP BY 1) x ON x.h = g.h),
    'by_weekday', (SELECT coalesce(jsonb_agg(coalesce(x.c, 0) ORDER BY g.d), '[]'::jsonb)
                   FROM generate_series(0, 6) AS g(d)
                   LEFT JOIN (SELECT extract(dow FROM created_at AT TIME ZONE v_tz)::int AS d, count(*) AS c FROM q GROUP BY 1) x ON x.d = g.d),
    'by_day', (SELECT coalesce(jsonb_agg(jsonb_build_object('d', d, 'n', n) ORDER BY d), '[]'::jsonb)
               FROM (SELECT (created_at AT TIME ZONE v_tz)::date AS d, count(*) AS n FROM q GROUP BY 1) t),
    'retrieval_total', (SELECT count(*) FROM lg),
    'retrieval_low', (SELECT count(*) FROM lg WHERE top_similarity < 0.6),
    'low_coverage', (SELECT coalesce(jsonb_agg(jsonb_build_object('question', left(question, 300), 'similarity', round(top_similarity::numeric, 3), 'at', created_at) ORDER BY top_similarity), '[]'::jsonb)
                     FROM (SELECT question, top_similarity, created_at FROM lg WHERE top_similarity < 0.6 ORDER BY top_similarity LIMIT 30) s),
    'questions', CASE WHEN p_with_questions
                 THEN (SELECT coalesce(jsonb_agg(left(content, 300) ORDER BY created_at DESC), '[]'::jsonb) FROM (SELECT content, created_at FROM q ORDER BY created_at DESC LIMIT 300) s)
                 ELSE '[]'::jsonb END
  ) INTO v_res;
  RETURN v_res;
END;
$$;

REVOKE ALL ON FUNCTION public.agent_attendance_stats(uuid, integer, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agent_attendance_stats(uuid, integer, boolean) TO authenticated, service_role;
