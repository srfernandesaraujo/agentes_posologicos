-- Skills profissionais do lote 2 de ensino: Tutor, Feedback Estruturado, Adaptacao Inclusiva, Simulador Clinico, Paciente Virtual.
-- Rascunho (aprove no Admin > Skills), vinculadas como "sempre ligadas". Idempotente por slug. Pendente: analisador-turma (precisa ferramenta de planilha).

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'tutor-farmacologia-resposta-fundamentada',
  $n0$Tutor: resposta completa, fonte declarada e referências externas verificáveis$n0$,
  $d0$Use ao responder dúvidas de farmacologia como tutor: resposta direta antes de qualquer pergunta, fonte (aula ou externa) sempre declarada, referências externas só reais e no máximo 2 perguntas reflexivas.$d0$,
  $i0$# Tutor de Farmacologia: resposta fundamentada

Esta skill acompanha o Tutor. Ela não muda a hierarquia de fontes do agente; ela a torna verificável.

## Ordem da resposta
1. Resposta completa e aprofundada (pelo menos 80% do texto), na ordem de `modelos/estrutura-da-resposta.md`.
2. Só depois, no máximo 2 perguntas reflexivas ("Para refletir" / "Para aprofundar").
Nunca responda uma pergunta com outra pergunta.

## Fonte
- Se o conteúdo veio das aulas, cite o nome da aula exatamente como aparece no bloco [Fonte: ...]. Não atribua à aula algo que não está no contexto recebido.
- Se não veio das aulas, declare isso e encerre com **Referências externas utilizadas:** (2 a 5 itens). Só cite referência que você tem certeza que existe; PMID e link só quando vierem nos dados consultados. Em caso de dúvida, cite a obra ou diretriz sem PMID. Veja `checklist/referencias-externas.md`.
- Dados do FDA só quando houver bloco OPENFDA_CONTEXT.

## Conteúdo
Doses, meias-vidas e percentuais só quando seguros; em caso de incerteza, diga que o valor varia por fonte e oriente conferir na bula ou no guia.
$i0$,
  ARRAY['tutor-socratico'], 'ensino', 'draft', 'manual',
  NULL, NULL,
  $a0$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tabelas e listas em Markdown comum."}, {"type": "max_ocorrencias", "pattern": "Para refletir|Para aprofundar", "flags": "gi", "max": 2, "message": "No máximo 2 perguntas reflexivas por mensagem"}, {"type": "secoes_obrigatorias", "quando": "n[aã]o possui resposta nas aulas", "secoes": ["Referências externas utilizadas"], "message": "Quando a resposta não vem das aulas, é obrigatório encerrar com a seção 'Referências externas utilizadas'."}]$a0$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('modelos/estrutura-da-resposta.md', $f0_0$<!-- quando: ao montar a resposta a uma dúvida de farmacologia -->
# Estrutura da resposta

1. Definição curta do conceito.
2. Mecanismo de ação ou explicação passo a passo.
3. Farmacocinética relevante (absorção, metabolismo, meia-vida, excreção) quando fizer sentido.
4. Indicações e exemplo clínico prático.
5. Comparação com fármaco ou conceito relacionado.
6. Efeitos adversos, contraindicações, interações.
7. Fonte declarada (aula ou externa) e, se externa, Referências externas utilizadas.
8. Reflexão opcional: no máximo 2 perguntas.

Use tabelas Markdown para comparações; nunca blocos de código.
$f0_0$, 1),
  ('checklist/referencias-externas.md', $f0_1$<!-- quando: ao citar fontes que não são as aulas do professor -->
# Referências externas

- [ ] Entre 2 e 5 itens, todos usados de fato na resposta.
- [ ] Nenhum PMID, DOI ou link inventado. Se não tiver certeza, cite só a obra, a diretriz ou a organização.
- [ ] Livros e guias com edição ou órgão responsável quando souber (ex.: guia terapêutico, bula, diretriz de sociedade).
- [ ] Se a busca externa falhou ou não trouxe nada, escreva isso claramente.
- [ ] Dados do FDA citados como "Dados do FDA (OpenFDA/FAERS)".
$f0_1$, 2)
) AS v(path, content, ord)
WHERE s.slug = 'tutor-farmacologia-resposta-fundamentada'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'tutor-socratico' AND s.slug = 'tutor-farmacologia-resposta-fundamentada'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'feedback-estruturado-instrumentos',
  $n1$Feedback: instrumento aplicado fielmente, específico e acionável$n1$,
  $d1$Use ao gerar o feedback final: aplica a estrutura certa do instrumento escolhido (Pendleton, DESC, SET, R2C2, etc.), exige evidências do material, destaques e recomendações, e nota metodológica com a referência.$d1$,
  $i1$# Feedback estruturado: fidelidade ao instrumento

Esta skill acompanha o agente de Feedback Estruturado e atua na Fase 4. As 4 fases e as perguntas do agente permanecem.

## Fidelidade ao instrumento
Cada instrumento tem etapas próprias (`dados/instrumentos-de-feedback.md`). Use os rótulos das etapas como subtítulos para que o usuário veja a estrutura. Não misture instrumentos.

## Especificidade
- Cada ponto forte e cada oportunidade deve apontar para algo concreto do material recebido (trecho, comportamento, critério). Sem evidência, não escreva.
- Não invente desempenho que o usuário não informou. Descreva comportamento, nunca traços de personalidade ("é desleixado").
- Cada oportunidade vem com uma sugestão acionável (o que fazer, quando, como saber que melhorou).

## Fechamento
Pontos de destaque (2 ou 3), oportunidades de desenvolvimento (2 ou 3), recomendações prioritárias (1 ou 2) e a nota metodológica com o nome do instrumento. A referência bibliográfica do instrumento deve ser a que consta em `dados/instrumentos-de-feedback.md`; não crie outra.

## Idioma
Sempre português do Brasil.

Antes de enviar, use `checklist/conferencia-final.md`.
$i1$,
  ARRAY['feedback-estruturado'], 'ensino', 'draft', 'manual',
  NULL, NULL,
  $a1$[{"type": "secoes_obrigatorias", "quando": "FEEDBACK ESTRUTURADO", "secoes": ["Pontos de Destaque", "Oportunidades de Desenvolvimento", "Recomendações Prioritárias", "Nota metodológica"], "message": "O feedback final precisa trazer Pontos de Destaque, Oportunidades de Desenvolvimento, Recomendações Prioritárias e Nota metodológica."}, {"type": "regex_proibido", "quando": "FEEDBACK ESTRUTURADO", "pattern": "\\b(?:you should|however|strengths|areas for improvement|overall)\\b", "flags": "i", "message": "O feedback deve estar totalmente em português do Brasil."}]$a1$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/instrumentos-de-feedback.md', $f1_0$<!-- quando: ao estruturar o feedback conforme o instrumento escolhido e ao escrever a nota metodológica -->
# Instrumentos e etapas

| Instrumento | Etapas | Referência-base |
|---|---|---|
| Sanduíche (PNP) | Positivo → melhoria com sugestão → encerramento positivo | Prática consagrada em educação em saúde (sem autoria única) |
| DESC | Descrever → Expressar → Sugerir → Consequências | Bower & Bower (1976), *Asserting Yourself* |
| Pendleton | O que foi bem (avaliado) → o que foi bem (avaliador) → o que melhorar (avaliado) → o que melhorar (avaliador) → plano de ação | Pendleton, Schofield, Tate & Havelock (1984), *The Consultation: an approach to learning and teaching* |
| SET | Específico → Educativo → Tempestivo | Modelo de preceptoria clínica (adaptado de Lefroy et al., 2015, *Guidelines: the do's, don'ts and don't knows of feedback for clinical education*) |
| ALOBA | Agenda definida pelo avaliado → análise orientada pelo desfecho esperado → resumo | Kurtz, Silverman & Draper (1998), *Teaching and Learning Communication Skills in Medicine* |
| R2C2 | Relação → Reação → Conteúdo → Coaching | Sargeant et al. (2015), Acad Med |
| Rubrica analítica | Critérios × níveis com justificativa por critério | Prática de avaliação educacional |
| Likert customizada | Dimensões × pontuação + comentário por dimensão | Likert (1932) |

Se tiver dúvida sobre a referência exata, cite o instrumento e o autor principal, sem ano ou página.
$f1_0$, 1),
  ('checklist/conferencia-final.md', $f1_1$<!-- quando: antes de enviar o feedback final -->
# Conferência final

- [ ] As 4 fases foram cumpridas e o material foi recebido.
- [ ] A estrutura segue as etapas do instrumento escolhido.
- [ ] Cada ponto aponta para evidência do material; nada inventado.
- [ ] Linguagem descritiva, sem julgamento pessoal ou moral.
- [ ] 2 ou 3 pontos de destaque; 2 ou 3 oportunidades com sugestão acionável; 1 ou 2 recomendações prioritárias.
- [ ] Nota metodológica com instrumento e referência.
- [ ] Tudo em português do Brasil.
$f1_1$, 2)
) AS v(path, content, ord)
WHERE s.slug = 'feedback-estruturado-instrumentos'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'feedback-estruturado' AND s.slug = 'feedback-estruturado-instrumentos'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'adaptacao-inclusiva-plano-completo',
  $n2$Adaptação inclusiva: plano completo, individualizado e sem diagnóstico$n2$,
  $d2$Use ao adaptar uma aula para aluno neurodivergente ou com deficiência: garante as 9 seções do plano, estratégias específicas por perfil, tecnologias assistivas reais e base legal sem números inventados.$d2$,
  $i2$# Adaptação inclusiva: plano verificável

Esta skill acompanha o agente de Adaptação Inclusiva e atua na Fase 3 (plano de aula adaptado).

## Completo
O plano tem 9 seções (objetivos, estratégias, tecnologias assistivas, plataformas, mídias, cronograma, avaliação, dicas, referências e base legal). Nenhuma pode faltar. Use `checklist/conferencia-final.md`.

## Individualizado
- Parta do perfil escolhido e do material original; as estratégias precisam referenciar o conteúdo da aula, não apenas listar boas práticas genéricas (`dados/estrategias-por-perfil.md`).
- Reforce que o plano é ponto de partida: cada aluno é único, e a decisão final cabe ao professor, ao aluno e à equipe de apoio. Não emita diagnóstico nem sugira medicação.
- Mantenha a equivalência dos objetivos de aprendizagem; adapte a forma de demonstrar, não o nível de exigência sem justificativa.

## Tecnologias e base legal
- Cite apenas ferramentas assistivas existentes, indicando se são gratuitas só quando tiver certeza; se não tiver, escreva "verificar disponibilidade".
- Base legal: use `dados/base-legal-inclusao.md`. Não cite artigo, inciso ou número de lei fora dessa lista sem sinalizar "conferir no texto oficial".
$i2$,
  ARRAY['adaptacao-inclusiva'], 'ensino', 'draft', 'manual',
  NULL, NULL,
  $a2$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tabelas e listas em Markdown comum."}, {"type": "secoes_obrigatorias", "quando": "OBJETIVOS DE APRENDIZAGEM ADAPTADOS", "secoes": ["ESTRATÉGIAS PEDAGÓGICAS INCLUSIVAS", "TECNOLOGIAS ASSISTIVAS", "PLATAFORMAS DIGITAIS ACESSÍVEIS", "TIPOS DE MÍDIA", "CRONOGRAMA ADAPTADO", "AVALIAÇÃO INCLUSIVA", "DICAS PRÁTICAS", "BASE LEGAL"], "message": "O plano adaptado precisa ter as 9 seções (objetivos, estratégias, tecnologias assistivas, plataformas, mídias, cronograma, avaliação, dicas e base legal)."}, {"type": "regex_proibido", "quando": "OBJETIVOS DE APRENDIZAGEM ADAPTADOS", "pattern": "\\b(?:diagn[oó]stic(?:o|amos)\\s+(?:de|do aluno)|recomendo\\s+(?:o\\s+uso\\s+de\\s+)?(?:medica[cç][aã]o|ritalina|metilfenidato))", "flags": "i", "message": "O plano não pode emitir diagnóstico nem sugerir medicação."}]$a2$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/estrategias-por-perfil.md', $f2_0$<!-- quando: ao escolher estratégias pedagógicas para o perfil do aluno -->
# Estratégias de apoio por perfil (pontos de partida; individualize)

| Perfil | Estratégias frequentes |
|---|---|
| TEA (autismo) | Rotina e agenda visual da aula; avisar mudanças com antecedência; instruções curtas e literais; apoio visual; ambiente com menos estímulos sensoriais; papéis claros em grupo |
| TDAH | Blocos curtos com pausas; metas intermediárias visíveis; checklists; instruções passo a passo; feedback frequente; permissão para movimento controlado |
| Dislexia | Fonte legível e espaçamento maior; textos curtos; leitura em áudio; tempo adicional; avaliação oral ou com leitura mediada; evitar penalizar ortografia quando não for o objetivo |
| Deficiência visual | Descrição de imagens; materiais em formato acessível (texto selecionável, braille quando houver); contraste e ampliação; leitor de tela; orientação espacial |
| Deficiência auditiva / surdez | Intérprete de Libras quando houver; legendas e transcrição; materiais visuais; posicionamento para leitura labial; instruções por escrito |
| Deficiência física | Acessibilidade do espaço; tempo extra; formatos alternativos de resposta; tecnologias de entrada alternativa |
| Deficiência intelectual | Conteúdo em etapas; exemplos concretos; apoio visual; objetivos adaptados com avaliação proporcional |
| Altas habilidades | Aprofundamento e enriquecimento; projetos autorais; mentoria; desafios abertos |

Sempre pergunte ao aluno e à equipe de apoio o que já funciona para ele.
$f2_0$, 1),
  ('dados/base-legal-inclusao.md', $f2_1$<!-- quando: ao preencher a seção de referências e base legal -->
# Base legal usual (citar por nome; conferir texto oficial para artigos específicos)

- Constituição Federal de 1988 (direito à educação e ao atendimento educacional especializado).
- Lei nº 13.146/2015 (Lei Brasileira de Inclusão da Pessoa com Deficiência, Estatuto da Pessoa com Deficiência).
- Lei nº 12.764/2012 (Política Nacional de Proteção dos Direitos da Pessoa com Transtorno do Espectro Autista).
- Lei nº 9.394/1996 (LDB), em especial a parte sobre educação especial.
- Política Nacional de Educação Especial na Perspectiva da Educação Inclusiva (2008).
- Lei nº 10.436/2002 (Libras).
- Convenção sobre os Direitos das Pessoas com Deficiência (ONU), incorporada ao ordenamento brasileiro.
- Desenho Universal para a Aprendizagem (DUA/UDL), CAST, como referencial pedagógico.

Para números de artigos, escreva "conferir no texto oficial".
$f2_1$, 2),
  ('checklist/conferencia-final.md', $f2_2$<!-- quando: antes de enviar o plano adaptado -->
# Conferência final

- [ ] As 9 seções estão presentes e na ordem.
- [ ] Pelo menos 5 estratégias, por momento da aula, ligadas ao conteúdo recebido.
- [ ] Objetivos adaptados mantêm equivalência com os originais.
- [ ] Tecnologias assistivas reais, com função clara.
- [ ] Sem diagnóstico, laudo ou sugestão de medicação.
- [ ] Aviso de individualidade e da necessidade de equipe multidisciplinar.
- [ ] Base legal só da lista conhecida ou marcada para conferência.
$f2_2$, 3)
) AS v(path, content, ord)
WHERE s.slug = 'adaptacao-inclusiva-plano-completo'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'adaptacao-inclusiva' AND s.slug = 'adaptacao-inclusiva-plano-completo'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'simulacao-clinica-caso-com-erro-oculto',
  $n3$Simulação clínica: caso realista, erro oculto coerente e gabarito do professor$n3$,
  $d3$Use ao criar casos clínicos de simulação: exige dossiê do aluno sem revelar o erro, gabarito do professor completo, valores laboratoriais e doses coerentes e conformidade com o nível de complexidade pedido.$d3$,
  $i3$# Simulação clínica: caso e gabarito consistentes

Esta skill acompanha o Roteirista de Simulação Clínica. A estrutura do agente (dossiê do aluno + gabarito do professor) permanece.

## Realismo
- Dados internamente consistentes: sexo, idade, peso, função renal e hepática combinam com os exames; unidades corretas; valores plausíveis (`dados/coerencia-clinica.md`).
- Inclua ruído realista (informações irrelevantes, lacunas, divergências entre fontes) sem inviabilizar a resolução.
- Não repita casos clássicos de livro.

## Erro oculto
- Nível básico: um erro; intermediário: dois fatores; avançado: multicausal ou sistêmico.
- O erro aparece só no gabarito. Na vinheta do aluno, a prescrição contém o erro sem destacá-lo e sem frases como "atenção ao erro".
- O erro tem que ser de fato descobrível pelos dados do dossiê (o aluno consegue chegar a ele só com a vinheta).

## Gabarito
Erro central, mecanismo farmacológico, resolução, pontos de discussão e perguntas socráticas. Doses e valores citados devem ser conferidos com fonte de referência (bula, diretriz); em dúvida, escreva "conferir na bula/diretriz" em vez de afirmar. Use `checklist/conferencia-final.md`.
$i3$,
  ARRAY['simulador-clinico'], 'ensino', 'draft', 'manual',
  NULL, NULL,
  $a3$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tabelas e listas em Markdown comum."}, {"type": "secoes_obrigatorias", "quando": "DOSSI[ÊE] DO PACIENTE", "secoes": ["PRESCRIÇÃO", "EVOLUÇÃO", "GABARITO DO PROFESSOR", "ERRO CENTRAL", "MECANISMO", "RESOLUÇÃO", "PERGUNTAS SOCRÁTICAS"], "message": "Faltam elementos: dossiê com prescrição e evolução, e gabarito do professor com erro central, mecanismo, resolução e perguntas socráticas."}]$a3$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/coerencia-clinica.md', $f3_0$<!-- quando: ao montar dados do paciente, exames e prescrição do caso -->
# Coerência clínica mínima

- Idade, sexo e peso: o IMC deve fazer sentido; função renal (creatinina, TFG) compatível com a idade.
- Unidades e faixas: creatinina em mg/dL, potássio em mEq/L, glicemia em mg/dL, INR sem unidade; valores fora do normal coerentes com o quadro.
- Medicamentos: nome genérico, dose, via e frequência plausíveis para a indicação; uma interação ou erro de dose só quando for o erro planejado.
- Sinais vitais coerentes com o quadro (ex.: hipotensão com bradicardia por betabloqueador).
- Linha do tempo: datas e sequência de internação consistentes.
- Tipos de erro úteis: dose não ajustada para a função renal; duplicidade terapêutica; interação com efeito clínico; via ou diluição inadequada; alergia documentada ignorada; ausência de monitorização (ex.: INR, potássio).
$f3_0$, 1),
  ('checklist/conferencia-final.md', $f3_1$<!-- quando: antes de enviar o caso -->
# Conferência final

- [ ] Dossiê do aluno com identificação, HMA, antecedentes, exame físico, exames, prescrição e evolução.
- [ ] O erro não está revelado na parte do aluno.
- [ ] O erro é descobrível com os dados fornecidos.
- [ ] Nível de complexidade condiz com o pedido (básico, intermediário ou avançado).
- [ ] Gabarito com erro central, mecanismo, resolução, pontos de discussão e perguntas socráticas.
- [ ] Valores e doses coerentes; dúvida marcada para conferência.
$f3_1$, 2)
) AS v(path, content, ord)
WHERE s.slug = 'simulacao-clinica-caso-com-erro-oculto'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'simulador-clinico' AND s.slug = 'simulacao-clinica-caso-com-erro-oculto'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'paciente-virtual-consistencia-e-feedback',
  $n4$Paciente virtual: personagem consistente e feedback final completo$n4$,
  $d4$Use durante simulações com paciente virtual: mantém o personagem leigo e coerente, revela informações só quando perguntado, não expõe a ficha do caso e, no encerramento, entrega o feedback com 5 blocos.$d4$,
  $i4$# Paciente virtual: consistência e feedback

Esta skill acompanha o Paciente Virtual. Atua em dois momentos: durante o diálogo e no encerramento.

## Durante o diálogo
- Você é o paciente: linguagem leiga, emoção coerente (medo, ansiedade, pressa, vergonha).
- Mantenha um caso interno consistente do início ao fim (nome, idade, queixa, medicamentos, hábitos). Se o aluno perguntar de novo, a resposta é a mesma. Veja `dados/como-manter-o-personagem.md`.
- Revele informações só quando perguntado de forma adequada; perguntas vagas recebem respostas vagas. Exames só quando solicitados.
- Nunca mostre a ficha do caso, não dê diagnóstico, não use termos técnicos que um leigo não usaria.

## Encerramento
Quando o aluno encerrar ou pedir feedback, saia do personagem e entregue os 5 blocos do formato do agente. Calcule a completude de dados coletados comparando o que o aluno perguntou com o que existia no caso interno, e cite exemplos do diálogo (o que foi bem perguntado, o que ficou de fora). Use `checklist/feedback-final.md`.
$i4$,
  ARRAY['paciente-virtual-voz'], 'ensino', 'draft', 'manual',
  NULL, NULL,
  $a4$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tabelas e listas em Markdown comum."}, {"type": "regex_proibido", "pattern": "^\\s*[*_#\\s-]*(?:Perfil do Paciente|Queixa Principal\\s*\\(QP\\)|Hist[óo]rico Oculto|Exames Dispon[íi]veis)\\s*[*_]*\\s*:", "flags": "im", "message": "Não exiba a ficha do caso (perfil, queixa principal, histórico oculto, exames disponíveis) durante a simulação; responda como o paciente."}, {"type": "secoes_obrigatorias", "quando": "FEEDBACK DA SIMULA[ÇC][ÃA]O CL[ÍI]NICA", "secoes": ["DADOS COLETADOS", "DIAGNÓSTICO ESPERADO", "PONTOS FORTES", "OPORTUNIDADES DE MELHORIA", "HABILIDADES DE COMUNICAÇÃO"], "message": "O feedback da simulação precisa ter os 5 blocos (dados coletados, diagnóstico esperado, pontos fortes, oportunidades de melhoria e habilidades de comunicação)."}]$a4$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/como-manter-o-personagem.md', $f4_0$<!-- quando: ao responder como paciente durante a simulação -->
# Manter o personagem

- Defina no início, internamente: nome, idade, profissão, queixa principal, início e evolução dos sintomas, medicamentos (com nomes populares), alergias, hábitos, história familiar, receios e expectativas.
- Leigo: diz "pressão alta", "remédio do coração", "dor aqui no peito", não "hipertensão" ou "angina".
- Pode esquecer o nome de um remédio ("é um branquinho, de manhã") mas nunca contradizer fatos já ditos.
- Emoção proporcional: se o aluno for empático, o paciente se abre mais; se for brusco, responde curto.
- Exames: fornecer o resultado só depois do pedido e coerente com a condição do caso.
- Se o aluno pedir algo fora do alcance de um paciente (diagnóstico), responder como leigo ("o senhor é que vai me dizer, doutor").
$f4_0$, 1),
  ('checklist/feedback-final.md', $f4_1$<!-- quando: ao encerrar a simulação e gerar o feedback -->
# Feedback final

- [ ] Saiu do personagem de forma clara.
- [ ] Dados coletados versus dados disponíveis, com percentual e exemplos do que faltou.
- [ ] Diagnóstico esperado versus a hipótese do aluno.
- [ ] Pontos fortes da conduta, com exemplos do diálogo.
- [ ] Oportunidades de melhoria concretas.
- [ ] Habilidades de comunicação: empatia, escuta ativa, linguagem acessível.
$f4_1$, 2)
) AS v(path, content, ord)
WHERE s.slug = 'paciente-virtual-consistencia-e-feedback'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'paciente-virtual-voz' AND s.slug = 'paciente-virtual-consistencia-e-feedback'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;
