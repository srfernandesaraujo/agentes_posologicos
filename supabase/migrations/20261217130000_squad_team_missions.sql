-- Fase D (D3, parte 2): o editor abre e conduz missões. Cada missão guarda quem a abriu; o gasto dela entra na cota do editor.
-- `actor_id` nulo = missão do dono ou agendada (nunca conta na cota de ninguém).
ALTER TABLE public.squad_missions ADD COLUMN IF NOT EXISTS actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS squad_missions_actor_idx ON public.squad_missions (squad_id, actor_id, created_at);

-- Gasto do mês de um colega = conversa + missões que ele abriu (a missão conta pelo mês em que foi criada). Só a service role chama.
CREATE OR REPLACE FUNCTION public.squad_member_month_spend(p_squad uuid, p_user uuid, p_since timestamptz)
RETURNS numeric
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT COALESCE((SELECT SUM(cost_usd) FROM public.squad_chat_messages WHERE squad_id = p_squad AND actor_id = p_user AND created_at >= p_since), 0)
       + COALESCE((SELECT SUM(cost_usd) FROM public.squad_missions WHERE squad_id = p_squad AND actor_id = p_user AND created_at >= p_since), 0);
$$;
REVOKE ALL ON FUNCTION public.squad_member_month_spend(uuid, uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.squad_member_month_spend(uuid, uuid, timestamptz) TO service_role;
