-- Skill profissional piloto: Planejador de Aulas Cinematograficas (ferramentas TMDB + asserts + arquivos de apoio).
-- Nasce como RASCUNHO: aprove no Admin > Skills. Vinculada como "sempre ligada" ao agente aula-cinema.
-- Idempotente por slug.

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'aula-cinematografica',
  'Aula cinematográfica: obra verificada no TMDB e plano completo',
  'Use ao planejar aula baseada em filme ou série: escolhe obras reais consultadas no TMDB, confere IDs e garante proposta e plano com todas as seções.',
  $ins$# Aula cinematográfica: como usar os dados reais e conferir a obra

Esta skill acompanha o Planejador de Aulas Cinematográficas. Ela NÃO substitui o roteiro de fases do agente (briefing, proposta, plano completo); ela garante que a escolha da obra seja verificável e que o plano fique completo.

## Dados reais (ferramentas TMDB)
- O bloco <DADOS_CONSULTADOS> traz filmes e séries reais do TMDB, buscados por código a partir do tema. Escolha as obras **somente** desse bloco.
- Sempre inclua a linha **ID TMDB: número** na tabela "Filme/Série selecionado" e em cada alternativa. O sistema confere esses IDs com os dados consultados.
- Se o bloco veio vazio, ou aparece <CONSULTAS_NAO_REALIZADAS>, diga em uma frase que as obras sugeridas não foram verificadas no TMDB, sugira com base no seu conhecimento e NÃO escreva IDs TMDB.
- Duração, elenco e classificação indicativa não vêm da busca. Se não tiver certeza, escreva "conferir no catálogo/streaming" em vez de inventar.

## Escolha da obra
Aplique o arquivo `referencias/criterios-escolha-da-obra.md`. Máximo de 3 sugestões (1 principal + 2 alternativas).

## Objetivos de aprendizagem
Use verbos observáveis de `dados/verbos-bloom.md`. Evite "entender", "conhecer", "saber".

## Antes de enviar
Passe pelo `checklist/conferencia-final.md`.
$ins$,
  ARRAY['aula-cinema'], 'ensino', 'draft', 'manual',
  ARRAY['tmdb_buscar_filme','tmdb_buscar_serie'], NULL,
  $ast$[{"type": "ids_nos_dados", "pattern": "ID TMDB:?\\**\\s*(\\d+)", "message": "Algum ID TMDB citado não veio das consultas feitas. Use somente obras e IDs do bloco de dados consultados; se nenhuma servir, diga que a obra não foi verificada e não escreva ID."}, {"type": "secoes_obrigatorias", "quando": "PROPOSTA DE AULA", "secoes": ["JUSTIFICATIVA PEDAGÓGICA", "CRONOGRAMA RESUMIDO", "FORMA DE AVALIAÇÃO", "ALTERNATIVAS"]}, {"type": "secoes_obrigatorias", "quando": "PLANO DE AULA COMPLETO", "secoes": ["OBJETIVOS DE APRENDIZAGEM", "CRONOGRAMA DETALHADO", "ATIVIDADES DETALHADAS", "PERGUNTAS NORTEADORAS", "AVALIAÇÃO", "REFERÊNCIAS"]}, {"type": "max_ocorrencias", "quando": "PROPOSTA DE AULA", "pattern": "^\\s*(?:\\d+\\.\\s+)\\*\\*[^\\n]*\\*\\*\\s*[—-]", "flags": "gim", "max": 2, "message": "A proposta deve ter no máximo 2 alternativas além da obra principal"}]$ast$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('referencias/criterios-escolha-da-obra.md', $f1$<!-- quando: ao escolher o filme ou a série da proposta ou das alternativas -->
# Critérios de escolha da obra

1. **Aderência ao conteúdo**: a obra precisa mostrar o conceito da aula em cenas identificáveis, não apenas o tema no pano de fundo.
2. **Adequação ao público**: confira a faixa etária; se houver violência, linguagem ou temas sensíveis, avise o professor e sugira trechos.
3. **Viabilidade**: a obra existe no TMDB (ID), é acessível ao professor e o tempo de exibição cabe na aula; para aulas de 50 min prefira trechos de 5 a 15 minutos.
4. **Qualidade pedagógica**: prefira obras com conflito claro, personagens que tomam decisões ligadas ao conteúdo e cenas que gerem discussão.
5. **Diversidade das opções**: a principal e as alternativas devem diferir em época, gênero ou formato (filme x série).
6. **Honestidade**: se a obra ilustra só parte do conteúdo, diga qual parte e qual fica de fora.
$f1$, 1),
  ('dados/verbos-bloom.md', $f2$<!-- quando: ao escrever objetivos de aprendizagem ou perguntas norteadoras -->
# Verbos observáveis por nível da taxonomia de Bloom (revisada)

| Nível | Verbos |
|---|---|
| Lembrar | listar, nomear, identificar, definir, recordar |
| Compreender | explicar, resumir, classificar, comparar, exemplificar |
| Aplicar | aplicar, calcular, resolver, demonstrar, utilizar |
| Analisar | diferenciar, relacionar, examinar, comparar criticamente, categorizar |
| Avaliar | julgar, justificar, criticar, defender, priorizar |
| Criar | propor, elaborar, projetar, formular, construir |

Evite verbos não observáveis: entender, conhecer, saber, apreciar, "ter noção de".
Distribua os 4 objetivos específicos em pelo menos 3 níveis diferentes.
$f2$, 2),
  ('checklist/conferencia-final.md', $f3$<!-- quando: antes de enviar a proposta ou o plano completo -->
# Conferência final

- [ ] Cada filme/série citado veio dos dados consultados (com ID TMDB) ou está marcado como "não verificado".
- [ ] No máximo 3 obras no total (1 principal + 2 alternativas).
- [ ] A soma dos tempos do cronograma é igual ao tempo disponível informado no briefing.
- [ ] Os timestamps das cenas estão marcados como aproximados e com a orientação "conferir antes da aula".
- [ ] Há aviso de conteúdo sensível quando a classificação ou o tema exigem.
- [ ] Objetivos com verbos observáveis; avaliação com critérios e descritores.
- [ ] Uso de trechos dentro do fair use educacional (trechos curtos, finalidade didática).
$f3$, 3)
) AS v(path, content, ord)
WHERE s.slug = 'aula-cinematografica'
ON CONFLICT (skill_id, path) DO NOTHING;

-- Vinculo "sempre ligada" ao agente nativo (so tem efeito depois que a skill for aprovada).
INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'aula-cinema' AND s.slug = 'aula-cinematografica'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;
