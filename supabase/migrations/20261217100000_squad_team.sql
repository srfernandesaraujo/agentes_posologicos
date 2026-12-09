-- Fase D (D1): colegas humanos no mesmo squad. Base de dados e convites.
-- De propósito NÃO há nenhuma política para `authenticated`/`anon` nas duas tabelas novas: com RLS ligado e sem política, só a função
-- `squad-team` (service role) lê e escreve aqui. As tabelas existentes (squads, missões, memória, chat...) continuam legíveis só pelo
-- dono; o colega lê pela função, que confere o papel a cada ação e devolve só campos seguros.

CREATE TABLE IF NOT EXISTS public.squad_members (
  squad_id uuid NOT NULL REFERENCES public.squads(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('editor', 'viewer')),
  display_name text NOT NULL,
  -- Cota mensal de gasto do editor, em US$, tirada do teto do dono (D3 aplica). Leitor não gasta.
  monthly_cap_usd numeric(10, 2) NOT NULL DEFAULT 2.00 CHECK (monthly_cap_usd >= 0 AND monthly_cap_usd <= 100),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (squad_id, user_id)
);
CREATE INDEX IF NOT EXISTS squad_members_user_idx ON public.squad_members (user_id);
ALTER TABLE public.squad_members ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.squad_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  squad_id uuid NOT NULL REFERENCES public.squads(id) ON DELETE CASCADE,
  -- SHA-256 do token; o token em si só aparece uma vez, para o dono copiar o link.
  token_hash text NOT NULL UNIQUE,
  role text NOT NULL CHECK (role IN ('editor', 'viewer')),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  -- Uso único: preenchido na reserva atômica de quem aceita.
  used_at timestamptz,
  used_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS squad_invites_squad_idx ON public.squad_invites (squad_id, created_at DESC);
ALTER TABLE public.squad_invites ENABLE ROW LEVEL SECURITY;

-- Squads de saúde só aceitam colegas depois de o dono confirmar que o conteúdo é anonimizado e que os colegas têm autorização.
ALTER TABLE public.squads ADD COLUMN IF NOT EXISTS team_health_ack_at timestamptz;
