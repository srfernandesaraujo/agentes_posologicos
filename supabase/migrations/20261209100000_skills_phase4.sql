-- Fase 4: uso por agente (métricas) e resultado do último teste A/B de cada skill.

CREATE TABLE public.library_skill_usage (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  skill_id UUID NOT NULL REFERENCES public.library_skills(id) ON DELETE CASCADE,
  agent_key TEXT NOT NULL,            -- slug do agente nativo, "custom:<id>" ou "squad:<papel>"
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX library_skill_usage_skill_idx ON public.library_skill_usage (skill_id, created_at DESC);

ALTER TABLE public.library_skill_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read skill usage" ON public.library_skill_usage FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

ALTER TABLE public.library_skills ADD COLUMN ab_result JSONB NULL;
