-- Fase D (D3, parte 1): o editor conversa no #time e cuida da memória. Autoria e gasto por pessoa.
-- `actor_id` = quem disparou a linha (o editor, ou o dono). O gasto do editor é a soma das linhas dele; o teto do dono continua
-- somando tudo (todas as linhas têm o squad_id), então o gasto do editor sai do teto do dono e da cota dele ao mesmo tempo.
ALTER TABLE public.squad_chat_messages ADD COLUMN IF NOT EXISTS actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS squad_chat_actor_idx ON public.squad_chat_messages (squad_id, actor_id, created_at);

-- Quem criou o item de memória (nulo = dono/automático antigo).
ALTER TABLE public.squad_memories ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.squad_memories ADD COLUMN IF NOT EXISTS created_by_name text;

-- Gasto do mês de um colega (hoje só a conversa; a parte 2 soma as missões). Só a service role chama.
CREATE OR REPLACE FUNCTION public.squad_member_month_spend(p_squad uuid, p_user uuid, p_since timestamptz)
RETURNS numeric
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(SUM(cost_usd), 0) FROM public.squad_chat_messages WHERE squad_id = p_squad AND actor_id = p_user AND created_at >= p_since;
$$;
REVOKE ALL ON FUNCTION public.squad_member_month_spend(uuid, uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.squad_member_month_spend(uuid, uuid, timestamptz) TO service_role;
