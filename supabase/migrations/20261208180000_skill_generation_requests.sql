-- Fase 3: fila de pedidos de geração de skills (manuais do admin ou detectados pelo roteador
-- quando nenhuma skill aprovada serve). A skill gerada sempre nasce como 'draft'.

CREATE TABLE public.library_skill_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  topic TEXT NOT NULL,                    -- tema da skill pedida
  details TEXT NULL,                      -- contexto extra (pedido original do usuário, orientações do admin)
  agent_slug TEXT NULL,
  origin TEXT NOT NULL DEFAULT 'manual' CHECK (origin IN ('manual','auto')),
  requested_by UUID NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','generating','done','failed','dismissed')),
  skill_id UUID NULL REFERENCES public.library_skills(id) ON DELETE SET NULL,
  error TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX library_skill_requests_status_idx ON public.library_skill_requests (status, created_at DESC);

ALTER TABLE public.library_skill_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage skill requests" ON public.library_skill_requests FOR ALL
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER library_skill_requests_touch BEFORE UPDATE ON public.library_skill_requests
  FOR EACH ROW EXECUTE FUNCTION public.library_skills_touch_updated_at();

-- Metadados da geração (modelo, fontes do PubMed, aviso de revisão) na própria skill.
ALTER TABLE public.library_skills ADD COLUMN generation_meta JSONB NULL;
