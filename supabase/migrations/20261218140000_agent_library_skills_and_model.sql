-- Skills da biblioteca (formato novo: arquivos, ferramentas, validadores) por agente, nativo ou personalizado,
-- e modo de uso de skills por agente.
--   auto     = roteador escolhe entre TODAS as skills aprovadas (comportamento atual)
--   selected = roteador escolhe so entre as skills vinculadas ao agente
--   off      = o agente nao usa a biblioteca

ALTER TABLE public.agents        ADD COLUMN IF NOT EXISTS skills_mode text NOT NULL DEFAULT 'auto' CHECK (skills_mode IN ('auto','selected','off'));
ALTER TABLE public.custom_agents ADD COLUMN IF NOT EXISTS skills_mode text NOT NULL DEFAULT 'auto' CHECK (skills_mode IN ('auto','selected','off'));

CREATE TABLE IF NOT EXISTS public.agent_library_skills (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_type text NOT NULL CHECK (agent_type IN ('native','custom')),
  agent_id uuid NOT NULL,
  skill_id uuid NOT NULL REFERENCES public.library_skills(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agent_type, agent_id, skill_id)
);
CREATE INDEX IF NOT EXISTS agent_library_skills_agent_idx ON public.agent_library_skills (agent_type, agent_id);

ALTER TABLE public.agent_library_skills ENABLE ROW LEVEL SECURITY;

-- O roteador usa service role (ignora RLS).
DROP POLICY IF EXISTS "Admins manage agent library skills" ON public.agent_library_skills;
CREATE POLICY "Admins manage agent library skills" ON public.agent_library_skills FOR ALL
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Owners manage custom agent library skills" ON public.agent_library_skills;
CREATE POLICY "Owners manage custom agent library skills" ON public.agent_library_skills FOR ALL
  USING (agent_type = 'custom' AND EXISTS (SELECT 1 FROM public.custom_agents ca WHERE ca.id = agent_id AND ca.user_id = auth.uid()))
  WITH CHECK (agent_type = 'custom' AND EXISTS (SELECT 1 FROM public.custom_agents ca WHERE ca.id = agent_id AND ca.user_id = auth.uid()));

-- Catalogo de skills aprovadas para o seletor (library_skills so e legivel por admin).
-- Devolve so metadados; instrucoes e arquivos de apoio nunca saem daqui.
CREATE OR REPLACE FUNCTION public.list_approved_library_skills()
RETURNS TABLE (id uuid, slug text, name text, description text, category text, tools text[], validators text[], files_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT s.id, s.slug, s.name, s.description, s.category, s.tools, s.validators,
         (SELECT count(*) FROM public.library_skill_files f WHERE f.skill_id = s.id)
  FROM public.library_skills s
  WHERE s.status = 'approved' AND auth.uid() IS NOT NULL
  ORDER BY s.category NULLS LAST, s.name;
$$;
REVOKE ALL ON FUNCTION public.list_approved_library_skills() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_approved_library_skills() TO authenticated;
