-- Biblioteca de skills: cada skill é uma "pasta" (instruções + arquivos de apoio).
-- O agente só vê nome + descrição de cada skill (catálogo); o conteúdo completo é
-- carregado sob demanda pelo roteador em agent-chat. Só skills 'approved' são usadas.

CREATE TABLE public.library_skills (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,            -- 1-2 linhas: quando usar esta skill (é o que o roteador lê)
  instructions_md TEXT NOT NULL,        -- o "SKILL.md": passo a passo, regras, procedimentos
  agent_slugs TEXT[] NULL,              -- NULL = todos os agentes; senão só estes slugs
  category TEXT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','archived')),
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','generated')),
  version INTEGER NOT NULL DEFAULT 1,
  usage_count INTEGER NOT NULL DEFAULT 0,
  created_by UUID NULL,
  approved_by UUID NULL,
  approved_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.library_skill_files (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  skill_id UUID NOT NULL REFERENCES public.library_skills(id) ON DELETE CASCADE,
  path TEXT NOT NULL,                   -- ex.: referencias/formulas.md, modelos/relatorio.md
  content TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (skill_id, path)
);

CREATE INDEX library_skills_status_idx ON public.library_skills (status);
CREATE INDEX library_skill_files_skill_idx ON public.library_skill_files (skill_id);

ALTER TABLE public.library_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_skill_files ENABLE ROW LEVEL SECURITY;

-- Admin gerencia tudo; o roteador usa service role (ignora RLS).
CREATE POLICY "Admins manage library skills" ON public.library_skills FOR ALL
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage library skill files" ON public.library_skill_files FOR ALL
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.library_skills_touch_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER library_skills_touch BEFORE UPDATE ON public.library_skills
  FOR EACH ROW EXECUTE FUNCTION public.library_skills_touch_updated_at();

CREATE OR REPLACE FUNCTION public.increment_library_skill_usage(_ids uuid[]) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.library_skills SET usage_count = usage_count + 1 WHERE id = ANY(_ids);
$$;
REVOKE ALL ON FUNCTION public.increment_library_skill_usage(uuid[]) FROM PUBLIC, anon, authenticated;
