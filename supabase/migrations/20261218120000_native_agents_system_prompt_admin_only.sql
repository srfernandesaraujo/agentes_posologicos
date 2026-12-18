-- System prompt dos agentes nativos: so o admin pode ler.
-- Antes: policy "Authenticated users can read agents" (USING true) deixava qualquer usuario logado
-- ler agents.system_prompt via API. Agora o privilegio de SELECT e por coluna: todas as colunas
-- continuam legiveis, exceto system_prompt. As edge functions usam service role e nao sao afetadas.
-- ATENCAO: coluna nova em public.agents precisa de GRANT SELECT (coluna) TO authenticated.

REVOKE SELECT ON public.agents FROM authenticated, anon;

DO $$
DECLARE
  cols text;
BEGIN
  SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position)
    INTO cols
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'agents'
    AND column_name <> 'system_prompt';

  EXECUTE format('GRANT SELECT (%s) ON public.agents TO authenticated', cols);
END $$;

-- Leitura completa (inclui system_prompt) apenas para admin, via RPC.
CREATE OR REPLACE FUNCTION public.admin_get_native_agent(_agent_id uuid)
RETURNS SETOF public.agents
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Sem permissao' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT * FROM public.agents WHERE id = _agent_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_native_agent(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_native_agent(uuid) TO authenticated;
