-- Ferramentas de DADOS (consultas HTTP a APIs externas) criadas por admin/desenvolvedor, asserts declarativos por skill
-- e skills "sempre ligadas" por agente. Quem executa a consulta e o codigo (skillDataTools.ts), nunca o modelo.
--
-- Seguranca: so admin cria/edita; so HTTPS; so dominios da lista abaixo; segredos so por NOME de variavel de ambiente
-- e apenas as permitidas em codigo (TOOL_* ou TMDB_API_KEY). O segredo nunca e gravado no banco.

CREATE TABLE IF NOT EXISTS public.skill_tool_domains (
  domain text PRIMARY KEY CHECK (domain ~ '^[a-z0-9.-]+\.[a-z]{2,}$'),
  note text NULL,
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.skill_data_tools (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL UNIQUE CHECK (name ~ '^[a-z][a-z0-9_]{2,60}$'),
  title text NOT NULL,
  description text NOT NULL,                 -- quando usar (o modelo extrator le isto)
  extraction_hint text NULL,                 -- instrucao extra para montar os parametros (ex.: termos de busca)
  url_template text NOT NULL,                -- https://host/caminho?x={{param}}
  auth jsonb NULL,                           -- {"in":"query"|"header","name":"api_key","secret":"TMDB_API_KEY","prefix":"Bearer "}
  params jsonb NOT NULL DEFAULT '[]'::jsonb, -- [{name,type:string|number|enum,description,required,options}]
  result_path text NOT NULL DEFAULT '',      -- caminho da lista/objeto no JSON (ex.: results)
  fields jsonb NOT NULL DEFAULT '[]'::jsonb, -- [{label,path,max_chars}]
  max_items integer NOT NULL DEFAULT 5 CHECK (max_items BETWEEN 1 AND 20),
  cache_ttl_seconds integer NOT NULL DEFAULT 600 CHECK (cache_ttl_seconds BETWEEN 0 AND 86400),
  timeout_ms integer NOT NULL DEFAULT 6000 CHECK (timeout_ms BETWEEN 500 AND 10000),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','disabled')),
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.skill_tool_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_data_tools ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage skill tool domains" ON public.skill_tool_domains;
CREATE POLICY "Admins manage skill tool domains" ON public.skill_tool_domains FOR ALL
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admins manage skill data tools" ON public.skill_data_tools;
CREATE POLICY "Admins manage skill data tools" ON public.skill_data_tools FOR ALL
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Asserts declarativos (regras sobre a resposta) por skill; ver skillAsserts.ts para os tipos.
ALTER TABLE public.library_skills ADD COLUMN IF NOT EXISTS asserts jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Skill "sempre ligada" no agente: entra em toda conversa, sem depender da escolha do roteador.
ALTER TABLE public.agent_library_skills ADD COLUMN IF NOT EXISTS always_on boolean NOT NULL DEFAULT false;

-- Seed: TMDB (ja usado pelo Planejador de Aulas Cinematograficas; TMDB_API_KEY ja existe no ambiente)
INSERT INTO public.skill_tool_domains (domain, note) VALUES ('api.themoviedb.org', 'TMDB - filmes e series')
ON CONFLICT (domain) DO NOTHING;

INSERT INTO public.skill_data_tools (name, title, description, extraction_hint, url_template, auth, params, result_path, fields, max_items, cache_ttl_seconds, status)
VALUES
('tmdb_buscar_filme', 'TMDB: buscar filmes',
 'Busca filmes reais no TMDB por palavras-chave. Use para propor filmes que ilustrem o tema de uma aula.',
 'Monte 1 a 3 consultas curtas (1 a 4 palavras) ligadas ao TEMA da aula, em portugues ou ingles (filmes costumam ter titulo/sinopse em ingles). Nao invente titulos de filme.',
 'https://api.themoviedb.org/3/search/movie?query={{query}}&language=pt-BR&include_adult=false&page=1',
 '{"in":"query","name":"api_key","secret":"TMDB_API_KEY"}'::jsonb,
 '[{"name":"query","type":"string","description":"termos de busca do filme","required":true}]'::jsonb,
 'results',
 '[{"label":"ID TMDB","path":"id"},{"label":"Titulo","path":"title"},{"label":"Titulo original","path":"original_title"},{"label":"Lancamento","path":"release_date"},{"label":"Nota TMDB","path":"vote_average"},{"label":"Sinopse","path":"overview","max_chars":350}]'::jsonb,
 5, 3600, 'approved'),
('tmdb_buscar_serie', 'TMDB: buscar series',
 'Busca series de TV reais no TMDB por palavras-chave. Use para propor series que ilustrem o tema de uma aula.',
 'Monte 1 a 3 consultas curtas (1 a 4 palavras) ligadas ao TEMA da aula, em portugues ou ingles. Nao invente titulos de serie.',
 'https://api.themoviedb.org/3/search/tv?query={{query}}&language=pt-BR&include_adult=false&page=1',
 '{"in":"query","name":"api_key","secret":"TMDB_API_KEY"}'::jsonb,
 '[{"name":"query","type":"string","description":"termos de busca da serie","required":true}]'::jsonb,
 'results',
 '[{"label":"ID TMDB","path":"id"},{"label":"Titulo","path":"name"},{"label":"Titulo original","path":"original_name"},{"label":"Estreia","path":"first_air_date"},{"label":"Nota TMDB","path":"vote_average"},{"label":"Sinopse","path":"overview","max_chars":350}]'::jsonb,
 5, 3600, 'approved')
ON CONFLICT (name) DO NOTHING;
