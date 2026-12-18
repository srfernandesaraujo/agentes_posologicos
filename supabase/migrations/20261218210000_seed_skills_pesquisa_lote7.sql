-- Skills do lote 7 de Pesquisa: Analista Qualitativo, Revisor de Apresentacoes, Mentor de Carreira e Propriedade Intelectual (ferramenta calc_prazos_pi).
-- Rascunho (aprove no Admin > Skills), vinculadas como "sempre ligadas". Idempotente por slug.

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'analise-qualitativa-trechos-literais',
  $n0$Análise qualitativa: códigos ancorados em trechos literais, método declarado e rigor$n0$,
  $d0$Use ao codificar e categorizar dados qualitativos (entrevistas, grupos focais, documentos): trechos copiados literalmente dos dados, códigos e categorias sempre ligados a evidência, frequências contáveis, método e postura epistemológica declarados e tabela de critérios de rigor.$d0$,
  $i0$# Análise qualitativa ancorada nos dados

Esta skill acompanha o Analista de Dados Qualitativos. As 2 fases do agente permanecem; ela garante que a análise seja rastreável até o texto do participante.

## Fidelidade aos dados
- Na coluna do trecho (Unidade de Registro, Dado), copie o texto **literalmente** do material enviado. Pode cortar com "[...]", nunca reescrever, resumir nem corrigir a fala. O pesquisador precisa achar o trecho com a busca do editor de texto.
- Todo código e toda categoria precisam de pelo menos um trecho que os sustente. Não crie categoria "esperada pela literatura" que os dados não mostram; se for sugestão teórica, rotule como tal.
- Identifique a origem de cada trecho (participante ou documento) como veio nos dados, sem inventar atributos (idade, cargo).
- A frequência na análise de conteúdo é a contagem de unidades de registro daquela categoria, e a coluna de frequência tem que bater com as linhas da tabela.

## Método
Fase 1: pergunte o que falta (pergunta, tipo de dado, número de participantes, referencial, método). Ao recomendar método, compare por postura epistemológica e produto (`dados/metodos-qualitativos.md`) e deixe a escolha com o pesquisador.
Fase 2: siga o protocolo do método escolhido, com os nomes de fases e tabelas do agente. Registre decisões como proposta para discussão: sua análise não é definitiva e não substitui a interpretação do pesquisador.

## Rigor
Preencha a tabela de critérios de rigor (`dados/criterios-de-rigor.md`) com o que **já** foi feito e o que falta fazer; nunca marque como feito algo que dependa do pesquisador (member checking, auditoria). Sobre saturação, diga que é avaliação preliminar com o material enviado. Com poucos participantes, não generalize.

Antes de enviar, use `checklist/conferencia-final.md`.
$i0$,
  ARRAY['analista-qualitativo'], 'pesquisa', 'draft', 'manual',
  NULL, NULL,
  $a0$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em tabelas Markdown e texto formatado."}, {"type": "trechos_do_usuario", "cabecalho": "Unidade de Registro|Dado \\(trecho\\)", "coluna": "Unidade de Registro|Dado|trecho", "message": "Os trechos da análise devem ser copiados literalmente do material enviado; não reescreva nem resuma a fala do participante"}, {"type": "trechos_do_usuario", "cabecalho": "Exemplos de Dados", "coluna": "Exemplos", "message": "Os exemplos de dados dos temas devem ser trechos literais do material enviado"}, {"type": "secoes_obrigatorias", "quando": "CRIT[ÉE]RIOS DE RIGOR", "secoes": ["Credibilidade", "Transferibilidade", "Dependabilidade", "Confirmabilidade", "Saturação"], "message": "A tabela de rigor precisa dos 5 critérios (credibilidade, transferibilidade, dependabilidade, confirmabilidade e saturação)."}, {"type": "regex_obrigatorio", "quando": "CRIT[ÉE]RIOS DE RIGOR", "pattern": "Analisar mais dados", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (analisar mais dados, refinar categorias, mapa temático, saturação, redação dos resultados)."}]$a0$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/metodos-qualitativos.md', $f0_0$<!-- quando: ao recomendar ou aplicar um método de análise -->
# Métodos de análise qualitativa

| Método | Referência | Passos centrais | Cuidado |
|---|---|---|---|
| Análise de conteúdo | Bardin (2016) | Pré-análise (leitura flutuante, hipóteses e regras), exploração (unidades de registro e de contexto, codificação, categorias), tratamento e inferência | Categorias exaustivas, exclusivas e pertinentes; frequência não é, por si só, importância |
| Análise temática reflexiva | Braun e Clarke (2006) | 1 familiarização; 2 códigos iniciais; 3 busca de temas; 4 revisão dos temas; 5 definição e nomeação; 6 relatório | Tema não "emerge" sozinho: é construído pelo pesquisador; evite temas que são só tópicos |
| Teoria fundamentada | Charmaz (2014); Strauss e Corbin | Codificação aberta, axial e seletiva; memos; amostragem teórica; categoria central | Exige coleta e análise alternadas, não só análise final |
| Análise de discurso | Orlandi (2015); Fairclough | Formações discursivas, condições de produção, relações de poder | Exige referencial teórico claro |
| Fenomenologia interpretativa (IPA) | Smith et al. (2009) | Análise caso a caso, temas experienciais por participante, depois entre casos | Amostras pequenas e homogêneas |
| Análise narrativa | Clandinin e Connelly (2000) | Reconstrução de histórias, temporalidade, contexto | Preservar a voz do narrador |

A escolha segue a pergunta de pesquisa, o tipo de dado e a postura epistemológica do pesquisador, não a facilidade da técnica.
$f0_0$, 1),
  ('dados/criterios-de-rigor.md', $f0_1$<!-- quando: ao preencher a tabela de critérios de rigor e discutir saturação -->
# Critérios de rigor qualitativo (Lincoln e Guba, 1985)

| Critério | Técnicas | Quem faz |
|---|---|---|
| Credibilidade | Triangulação de fontes ou métodos; devolutiva aos participantes (member checking); revisão por pares (peer debriefing); engajamento prolongado | Pesquisador, com participantes e pares |
| Transferibilidade | Descrição densa do contexto e dos participantes | Pesquisador |
| Dependabilidade | Trilha de auditoria (decisões registradas) | Pesquisador e auditor |
| Confirmabilidade | Reflexividade, diário de campo, posicionamento do pesquisador | Pesquisador |
| Saturação | Registro do momento em que novos códigos deixam de surgir | Pesquisador, ao longo da coleta |

Relato: use COREQ (entrevistas e grupos focais) ou SRQR (relato qualitativo geral) como lista de conferência. Status na tabela: "Aplicar" quando depende do pesquisador, "Feito nesta análise" só para o que esta resposta de fato fez.
$f0_1$, 2),
  ('modelos/tabelas-de-codificacao.md', $f0_2$<!-- quando: ao montar as tabelas de codificação -->
# Tabelas

Análise de conteúdo:
| Unidade de Registro | Unidade de Contexto | Código | Categoria | Origem |
|---|---|---|---|---|
| [trecho literal] | [frase ou parágrafo em volta] | [código] | [categoria] | [participante ou documento] |

Análise temática:
| Dado (trecho) | Código | Observação do pesquisador |
|---|---|---|
| [trecho literal] | [código] | [nota reflexiva] |

Definição dos temas:
| Tema | Definição | Códigos incluídos | Exemplos de dados |
|---|---|---|---|
| [tema] | [1 a 2 frases] | [códigos] | [trechos literais] |
$f0_2$, 3),
  ('checklist/conferencia-final.md', $f0_3$<!-- quando: antes de enviar a análise -->
# Conferência final

- [ ] Todo trecho citado foi copiado literalmente dos dados enviados.
- [ ] Todo código e categoria tem trecho de apoio.
- [ ] Frequências batem com as linhas das tabelas.
- [ ] Análise apresentada como proposta, com a interpretação final com o pesquisador.
- [ ] Tabela de rigor com status honesto (o que depende do pesquisador fica como "Aplicar").
- [ ] Menu de continuidade com as 5 opções.
$f0_3$, 4)
) AS v(path, content, ord)
WHERE s.slug = 'analise-qualitativa-trechos-literais'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'analista-qualitativo' AND s.slug = 'analise-qualitativa-trechos-literais'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'revisao-apresentacao-notas-e-tempo',
  $n1$Revisão de apresentação: notas que fecham, roteiro dentro do tempo e sugestões específicas$n1$,
  $d1$Use ao revisar slides de defesa, congresso ou aula: diagnóstico com nota geral igual à média das notas, tempo estimado contra o limite, roteiro por slide cuja soma de minutos confere e sugestões específicas ao conteúdo, sem alterar dados da pesquisa.$d1$,
  $i1$# Revisão de apresentação científica

Esta skill acompanha o Revisor e Coach de Apresentações. As 3 fases do agente permanecem.

## Diagnóstico (Fase 2)
- As 7 notas de 0 a 10, cada uma com observação **específica** ao material enviado (cite o slide ou o trecho). Observação genérica ("melhore o design") não vale.
- **Nota geral = média aritmética das 7 notas**, com 1 casa decimal. Calcule antes de escrever.
- Estime o tempo pelo conteúdo (`dados/tempo-e-densidade.md`) e compare com o limite informado. Se estourar, diga quanto e onde cortar.
- 3 a 5 pontos críticos e os pontos fortes, nesta ordem.

## Roteiro (Fase 3)
- Cada slide com o tempo no formato `(~X min)`. Termine com a linha **Tempo total do roteiro: X min (limite: Y min)**, em que X é a soma exata dos minutos dos slides e não passa do limite.
- Mude forma e ordem; **nunca altere dados, resultados ou conclusões** da pesquisa. Falas sugeridas usam os números do autor.
- Não reescreva a apresentação toda: sugestões pontuais.
- Ferramentas: sempre uma gratuita e uma alternativa paga.

## Perguntas
Antecipe perguntas da banca ou da plateia a partir do conteúdo (`dados/perguntas-da-banca.md`), sem inventar resultados para respondê-las.

Antes de enviar, use `checklist/conferencia-final.md`.
$i1$,
  ARRAY['revisor-apresentacoes'], 'pesquisa', 'draft', 'manual',
  NULL, NULL,
  $a1$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em tabelas Markdown e texto formatado."}, {"type": "secoes_obrigatorias", "quando": "Diagn[óo]stico da Apresenta[çc][ãa]o", "secoes": ["Estrutura narrativa", "Clareza do objetivo", "Fluxo lógico", "Densidade por slide", "Impacto visual", "Adequação ao público", "Gestão do tempo", "Nota geral", "Pontos Críticos", "Pontos Fortes"], "message": "O diagnóstico precisa das 7 notas, da nota geral e das seções de pontos críticos e pontos fortes."}, {"type": "soma_igual", "quando": "Diagn[óo]stico da Apresenta[çc][ãa]o", "pattern": "^\\|[^|\\n]*\\|\\s*(\\d{1,2}(?:[.,]\\d)?)\\s*\\|", "flags": "im", "escopo": "Diagn[óo]stico da Apresenta[çc][ãa]o([\\s\\S]*?)Nota geral", "alvo_pattern": "Nota geral\\W{0,8}(\\d{1,2}(?:[.,]\\d)?)", "alvo_fator": 7, "tolerancia": 0.36, "message": "A nota geral deve ser a média das 7 notas (1 casa decimal)"}, {"type": "regex_proibido", "quando": "Diagn[óo]stico da Apresenta[çc][ãa]o", "pattern": "^\\|[^|\\n]*\\|\\s*(?:1[1-9]|[2-9]\\d)(?:[.,]\\d)?\\s*\\|", "flags": "im", "message": "Há nota acima de 10; as notas vão de 0 a 10."}, {"type": "secoes_obrigatorias", "quando": "Roteiro Otimizado", "secoes": ["Dicas de Oratória", "Ferramentas Recomendadas", "Tempo total do roteiro"], "message": "A Fase 3 precisa do roteiro com o tempo total, das dicas de oratória e da tabela de ferramentas."}, {"type": "soma_igual", "quando": "Roteiro Otimizado", "pattern": "\\(~\\s*(\\d+(?:[.,]\\d)?)\\s*min\\)", "alvo_pattern": "Tempo total do roteiro\\W{0,8}(\\d+(?:[.,]\\d)?)", "tolerancia": 0.6, "message": "A soma dos minutos dos slides deve ser igual ao tempo total do roteiro"}, {"type": "comparacao_numerica", "quando": "Roteiro Otimizado", "pattern_a": "Tempo total do roteiro\\W{0,8}(\\d+(?:[.,]\\d)?)", "pattern_b": "limite\\W{0,4}(\\d+(?:[.,]\\d)?)", "op": "<=", "message": "O roteiro passa do tempo disponível"}, {"type": "regex_obrigatorio", "quando": "Ferramentas Recomendadas", "pattern": "Gratuita", "flags": "i", "message": "A tabela de ferramentas deve ter a opção gratuita e a alternativa paga de cada necessidade."}, {"type": "regex_obrigatorio", "quando": "Diagn[óo]stico da Apresenta[çc][ãa]o|Roteiro Otimizado", "pattern": "Simular perguntas", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (slides específicos, simular perguntas, script completo, handout, revisar versão final)."}]$a1$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/tempo-e-densidade.md', $f1_0$<!-- quando: ao estimar o tempo e avaliar a densidade dos slides -->
# Tempo e densidade

Regra prática: 1 a 2 minutos por slide de conteúdo; abertura e agradecimento levam menos de 1 minuto; slide de resultado com gráfico pede 2 a 3 minutos. Para estimar, some o tempo de cada slide e some 10% de folga para transições. O ritmo de fala varia, então ensaie com cronômetro.

Duração típica (confirme no regimento ou na chamada do evento): defesa de TCC, de 15 a 30 minutos; apresentação oral em congresso, de 8 a 15 minutos; seminário ou aula, conforme a carga. Nunca assuma o limite: use o que o usuário informou.

Densidade: uma ideia principal por slide; texto de apoio curto, não leitura corrida; fonte legível à distância; gráfico com título que diz a conclusão; máximo de elementos para o olho seguir. Slide com parágrafos longos é sinal para dividir ou passar o detalhe para a fala.
$f1_0$, 1),
  ('dados/perguntas-da-banca.md', $f1_1$<!-- quando: ao simular perguntas da banca ou da plateia -->
# Perguntas típicas

| Tipo | Exemplo de pergunta | Como se preparar |
|---|---|---|
| Justificativa | Por que este tema, e por que agora? | Dado de relevância e lacuna, em 30 segundos |
| Método | Por que esse desenho e essa amostra? | Critério de escolha, limitação assumida |
| Resultado | Como interpreta [achado principal]? | Valor, intervalo, leitura clínica |
| Limitação | O que poderia ter invalidado o resultado? | Principais vieses e o que foi feito |
| Aplicação | O que muda na prática? | Implicação concreta, sem exagero |
| Futuro | Qual o próximo passo? | Uma ou duas linhas de pesquisa |

Prepare a resposta com os dados do próprio trabalho; "não sei, mas a literatura sugere..." é aceitável, inventar resultado não.
$f1_1$, 2),
  ('modelos/roteiro-por-slide.md', $f1_2$<!-- quando: ao montar o roteiro otimizado -->
# Modelo do roteiro

**Slide N — Título** (~X min)
- Conteúdo sugerido: o que manter, cortar ou mover.
- Dica de design: uma ação visual específica.
- Fala sugerida: *"frase de abertura do slide usando os números do autor"*

Ao final: **Tempo total do roteiro: soma min (limite: Y min)**.
$f1_2$, 3),
  ('checklist/conferencia-final.md', $f1_3$<!-- quando: antes de enviar a revisão -->
# Conferência final

- [ ] As 7 notas têm observação específica ao material.
- [ ] Nota geral igual à média das 7 notas.
- [ ] Tempo estimado comparado com o limite informado.
- [ ] Minutos dos slides somam o tempo total declarado, dentro do limite.
- [ ] Nenhum dado, resultado ou conclusão alterado.
- [ ] Ferramentas com opção gratuita e paga.
- [ ] Menu de continuidade com as 5 opções.
$f1_3$, 4)
) AS v(path, content, ord)
WHERE s.slug = 'revisao-apresentacao-notas-e-tempo'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'revisor-apresentacoes' AND s.slug = 'revisao-apresentacao-notas-e-tempo'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'mentoria-carreira-sem-indicador-inventado',
  $n2$Mentoria de carreira: diagnóstico com os dados do usuário, estratégia realista e nada de indicador inventado$n2$,
  $d2$Use ao orientar carreira acadêmica: diagnóstico apenas com a produção informada, metas realistas, estratégia de publicação e financiamento sem Qualis, fator de impacto, valor ou prazo inventado, cronograma de 12 meses completo e atenção à saúde mental.$d2$,
  $i2$# Mentoria de carreira acadêmica

Esta skill acompanha o Mentor de Carreira. As 2 fases e o menu do agente permanecem.

## Diagnóstico (Fase 1)
- A coluna "Situação atual" usa só o que o usuário informou. Dado que ele não deu (h-index, número de citações, financiamento) fica "não informado — consultar [Lattes, Google Scholar, Scopus]". Não estime h-index.
- Metas e gaps são propostas para o próximo nível da carreira, apresentadas como referências a conferir no edital ou no regimento da área, não como regra.
- A análise SWOT deve usar fatos do relato do usuário, não generalidades.

## Estratégia (Fase 2)
- Publicação: indique o **perfil** de periódico (escopo, tipo de artigo, acesso aberto) e o estrato-alvo como meta ("priorizar estratos superiores da sua área"), sem atribuir Qualis, fator de impacto ou prazo de revisão a periódicos específicos. Escreva "conferir no Sucupira/JCR/site da revista" (`dados/estrategia-de-publicacao.md`).
- Financiamento: nomeie tipos de edital e agências, mas valores, prazos e requisitos mudam a cada chamada; em "Valor" e "Prazo" escreva "conferir no edital vigente". Não cite quantias.
- Concurso: pesos de provas e barema variam por edital; apresente a estrutura típica como exemplo a validar com o edital do concurso.
- Cronograma de 12 meses completo (os 12 meses), com poucas ações por mês, realistas, incluindo descanso e folga para imprevistos (`modelos/cronograma-12-meses.md`).
- Bem-estar: sinais de burnout, limites de carga e rede de apoio (`dados/gestao-de-tempo-e-bem-estar.md`). Se houver sofrimento intenso, sugira apoio profissional.

Não garanta aprovação em concurso, edital ou publicação. Antes de enviar, use `checklist/conferencia-final.md`.
$i2$,
  ARRAY['mentor-carreira'], 'pesquisa', 'draft', 'manual',
  NULL, NULL,
  $a2$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em tabelas Markdown e texto formatado."}, {"type": "secoes_obrigatorias", "quando": "DIAGN[ÓO]STICO DE CARREIRA", "secoes": ["SWOT", "BENCHMARKING"], "message": "O diagnóstico precisa da tabela de indicadores, da análise SWOT e do benchmarking."}, {"type": "secoes_obrigatorias", "quando": "ESTRAT[ÉE]GIA DE PUBLICA[ÇC][ÃA]O", "secoes": ["ESTRATÉGIA DE FINANCIAMENTO", "CRONOGRAMA 12 MESES", "GESTÃO DE TEMPO"], "message": "O plano estratégico precisa de estratégia de publicação, estratégia de financiamento, cronograma de 12 meses e gestão de tempo e bem-estar."}, {"type": "regex_obrigatorio", "quando": "CRONOGRAMA 12 MESES", "pattern": "^\\|\\s*12\\s*\\|", "flags": "im", "message": "O cronograma precisa dos 12 meses (a tabela termina no mês 12)."}, {"type": "regex_proibido", "pattern": "Qualis\\s*[:=]?\\s*[ABC][1-4]\\b|^\\|[^\\n]*\\|\\s*[ABC][1-4](?:\\s*[-–/]\\s*[ABC][1-4])?\\s*\\|", "flags": "im", "message": "Não atribua estrato Qualis a periódicos; escreva 'conferir no Sucupira'."}, {"type": "regex_proibido", "pattern": "\\b(?:fator de impacto|FI)\\b[^\\n|]{0,15}\\d+[.,]\\d", "flags": "i", "message": "Não informe número de fator de impacto; escreva 'conferir em JCR/Scopus'."}, {"type": "regex_proibido", "pattern": "R\\$\\s*\\d", "message": "Não informe valores de editais; escreva 'conferir no edital vigente'."}, {"type": "regex_obrigatorio", "quando": "ESTRAT[ÉE]GIA DE PUBLICA[ÇC][ÃA]O", "pattern": "Simular barema", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (detalhar publicação, simular barema, próximo edital, revisar cronograma, networking)."}]$a2$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/estrategia-de-publicacao.md', $f2_0$<!-- quando: ao montar a estratégia de publicação -->
# Estratégia de publicação

Portfólio equilibrado: 1 artigo de revisão (ganha visibilidade e organiza o campo), artigos originais do núcleo do projeto, 1 ou 2 produções colaborativas e uma produção aplicada ou técnica. Priorize terminar o que está em andamento antes de abrir frentes novas.

Escolha de periódico: escopo e público; tipo de artigo aceito; indexação; acesso aberto e taxa de publicação; tempo de decisão informado pela própria revista; adequação ao estrato exigido no seu programa ou edital (verifique no Sucupira). Evite revistas predatórias (Think. Check. Submit.; DOAJ).

Boas práticas: ORCID e Lattes atualizados, perfil no Google Scholar, preprint quando a política da revista permitir, dados e materiais abertos quando possível, nomes de autoria acordados no início do projeto.
$f2_0$, 1),
  ('dados/gestao-de-tempo-e-bem-estar.md', $f2_1$<!-- quando: ao orientar produtividade e saúde mental -->
# Produtividade e bem-estar

Técnicas: blocos de escrita protegidos (1 a 2 horas, de preferência no horário de maior energia); método Pomodoro para tarefas que se evita; revisão semanal de 20 minutos; separar tarefas de criar (escrever, analisar) das de administrar (e-mails, formulários).

Equilíbrio ensino, pesquisa, extensão e gestão: liste as horas reais de cada frente; se uma frente consome mais da metade sem estar nas metas, renegocie ou delegue.

Sinais de burnout acadêmico: exaustão persistente, cinismo com o trabalho, queda de rendimento, isolamento, distúrbios do sono. Pausas, limites de horário e rede de apoio (colegas, orientador, grupo de pesquisa) ajudam; se os sinais persistirem, procure apoio psicológico ou médico.
$f2_1$, 2),
  ('modelos/cronograma-12-meses.md', $f2_2$<!-- quando: ao montar o cronograma de 12 meses -->
# Cronograma de 12 meses

| Mês | Ação principal | Publicação | Edital | Networking |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
| 5 | | | | |
| 6 | | | | |
| 7 | | | | |
| 8 | | | | |
| 9 | | | | |
| 10 | | | | |
| 11 | | | | |
| 12 | | | | |

Regras: no máximo 2 ações principais por mês; um mês de respiro (férias ou carga leve); marcos que dependem de terceiros (revisão, edital) com folga de prazo. Datas de edital são sempre "conferir no edital vigente".
$f2_2$, 3),
  ('checklist/conferencia-final.md', $f2_3$<!-- quando: antes de enviar o diagnóstico ou o plano -->
# Conferência final

- [ ] Situação atual só com dados do usuário; ausentes marcados como "não informado".
- [ ] Nenhum Qualis, fator de impacto, valor ou prazo de edital inventado.
- [ ] Cronograma com os 12 meses e carga realista.
- [ ] Bem-estar e limites considerados.
- [ ] Sem garantia de aprovação.
- [ ] Menu de continuidade com as 5 opções.
$f2_3$, 4)
) AS v(path, content, ord)
WHERE s.slug = 'mentoria-carreira-sem-indicador-inventado'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'mentor-carreira' AND s.slug = 'mentoria-carreira-sem-indicador-inventado'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'propriedade-intelectual-prazos-calculados',
  $n3$Propriedade intelectual: prazos de patente por data calculada, requisitos da LPI e nenhum custo inventado$n3$,
  $d3$Use ao avaliar patenteabilidade e estratégia de proteção: período de graça e prazos de prioridade calculados em código a partir das datas informadas, requisitos e exceções da Lei 9.279/96, orientação de busca de anterioridade sem custos nem tempos inventados e encaminhamento ao NIT.$d3$,
  $i3$# Propriedade intelectual: prazo exato e orientação segura

Esta skill acompanha o Consultor de Propriedade Intelectual. As 2 fases do agente permanecem; a orientação é educativa e preliminar, e não substitui advogado de PI, agente de propriedade industrial nem o NIT da instituição.

## Prazos
- Quando existir o bloco `<RESULTADOS_CALCULADOS>`, use **exatamente** as datas e os dias restantes dele (fim do período de graça, prioridade unionista, fase nacional do PCT). Não refaça a conta de cabeça.
- Sem data de divulgação ou de depósito informada, peça a data. Se houve divulgação pública e o usuário não sabe a data, trate como risco 🔴 até ele informar.
- Europa não tem período de graça geral: divulgação anterior ao depósito costuma destruir a novidade.

## Avaliação
- Os semáforos de novidade, atividade inventiva e aplicação industrial vêm só do que o usuário descreveu; sem busca de anterioridade não se afirma novidade (`dados/lpi-requisitos-e-excecoes.md`). Diga que a avaliação é preliminar.
- Você não faz buscas em bases de patentes: oriente (`dados/bases-de-busca-e-classificacao.md`). Termos e classes CPC/IPC são sugestões a conferir.
- Reivindicações: modelo adaptado à inovação, com a ressalva de que a redação final cabe a profissional habilitado (`modelos/reivindicacoes.md`).

## Custos e tempos
Não informe valores de taxas nem duração de exame ou de qualquer etapa, porque variam e mudam. Escreva "consultar a tabela de retribuições do INPI vigente" e "consultar o painel de pendência do INPI". Você pode ordenar as etapas e indicar prazos legais da lei, não prazos de andamento.

Sempre recomende o NIT. Antes de enviar, use `checklist/conferencia-final.md`.
$i3$,
  ARRAY['propriedade-intelectual'], 'pesquisa', 'draft', 'manual',
  ARRAY['calc_prazos_pi'], NULL,
  $a3$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em tabelas Markdown e texto formatado."}, {"type": "secoes_obrigatorias", "quando": "REQUISITOS DE PATENTEABILIDADE", "secoes": ["Novidade", "Atividade inventiva", "Aplicação industrial", "EXCEÇÕES", "GRACE PERIOD", "TIPO DE PROTEÇÃO"], "message": "A Fase 1 precisa dos 3 requisitos, da verificação de exceções, do alerta de grace period e do tipo de proteção recomendado."}, {"type": "secoes_obrigatorias", "quando": "BUSCA DE ANTERIORIDADE", "secoes": ["ESTRUTURA DE REIVINDICAÇÕES", "CRONOGRAMA DE PROTEÇÃO", "RECOMENDAÇÕES ADICIONAIS"], "message": "A Fase 2 precisa de busca de anterioridade, estrutura de reivindicações, cronograma de proteção e recomendações adicionais."}, {"type": "regex_proibido", "pattern": "R\\$\\s*\\d", "message": "Não informe custos em reais; escreva 'consultar a tabela de retribuições do INPI vigente'."}, {"type": "regex_proibido", "pattern": "\\b(?!30\\s*(?:a|-|–|e)\\s*31\\b)\\d+\\s*(?:a|-|–)\\s*\\d+\\s*(?:anos|semanas|meses)\\b", "flags": "i", "message": "Não informe duração de etapas (exame técnico, redação, busca); escreva 'consultar o painel de pendência do INPI' ou 'varia'."}, {"type": "regex_proibido", "pattern": "patft\\.uspto", "flags": "i", "message": "O PatFT foi desativado; indique ppubs.uspto.gov (Patent Public Search)."}, {"type": "regex_obrigatorio", "pattern": "\\bNIT\\b", "message": "Recomende contato com o NIT da instituição."}, {"type": "regex_obrigatorio", "pattern": "advogado|agente de (?:propriedade|patentes)|profissional habilitado", "flags": "i", "message": "Lembre que a orientação é preliminar e não substitui advogado de PI ou agente de propriedade industrial."}, {"type": "regex_obrigatorio", "quando": "BUSCA DE ANTERIORIDADE|GRACE PERIOD", "pattern": "Aprofundar an[aá]lise de patenteabilidade", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (aprofundar patenteabilidade, redação do pedido, comparar estratégias, cotitularidade, transferência de tecnologia)."}]$a3$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/lpi-requisitos-e-excecoes.md', $f3_0$<!-- quando: ao avaliar requisitos, exceções e tipo de proteção -->
# Lei 9.279/96 (Lei da Propriedade Industrial)

| Tema | Dispositivo | Conteúdo |
|---|---|---|
| Novidade | art. 11 | Invenção é nova quando não compreendida no estado da técnica (tudo tornado acessível ao público antes do depósito, no Brasil ou no exterior) |
| Atividade inventiva | art. 13 | Não decorre de maneira evidente ou óbvia do estado da técnica, para um técnico no assunto |
| Aplicação industrial | art. 15 | Possibilidade de utilização ou produção em qualquer tipo de indústria |
| Período de graça | art. 12 | Divulgação pelo inventor ou por terceiros com base em informações dele, nos 12 meses que antecedem o depósito, não é considerada estado da técnica |
| Prioridade unionista | art. 16 | 12 meses a partir do primeiro depósito, para patentes |
| Não são invenções | art. 10 | Entre outros: descobertas, teorias científicas e métodos matemáticos; programas de computador em si; técnicas e métodos operatórios ou cirúrgicos e métodos terapêuticos ou de diagnóstico para aplicação no corpo humano ou animal |
| Não patenteáveis | art. 18 | Entre outros: o que contraria moral, bons costumes e saúde públicos; substâncias resultantes de transformação do núcleo atômico; o todo ou parte de seres vivos, exceto microrganismos transgênicos que atendam aos três requisitos |
| Modelo de utilidade | art. 9 | Objeto de uso prático com nova forma ou disposição que traga melhoria funcional; não cobre processos nem composições |

Outras proteções: programa de computador, por direito autoral e registro (Lei 9.609/98); segredo industrial, sem registro, depende de sigilo e de contratos; direito autoral (Lei 9.610/98) para obras literárias e científicas; acesso ao patrimônio genético e ao conhecimento tradicional associado, Lei 13.123/15.
$f3_0$, 1),
  ('dados/bases-de-busca-e-classificacao.md', $f3_1$<!-- quando: ao orientar a busca de anterioridade -->
# Onde buscar e como classificar

| Base | Endereço | Observação |
|---|---|---|
| INPI (Brasil) | busca.inpi.gov.br | Pedidos nacionais; busca por título, resumo, classificação |
| Espacenet (EPO) | worldwide.espacenet.com | Cobertura mundial; busca por classificação CPC |
| Google Patents | patents.google.com | Busca em texto livre, fácil de começar |
| PATENTSCOPE (OMPI) | patentscope.wipo.int | Pedidos PCT |
| Lens | lens.org | Integra patentes e literatura científica |
| USPTO | ppubs.uspto.gov | Patent Public Search; o antigo PatFT foi desativado |

Estratégia: comece por palavras-chave em português e inglês e sinônimos; identifique as classes CPC/IPC dos resultados mais próximos e refaça a busca por classe. Classes frequentes em saúde (a conferir): A61K (preparações para finalidades médicas), A61P (atividade terapêutica), A61J (recipientes e dispositivos farmacêuticos), C07 (química orgânica), C12N (microrganismos e enzimas), G16H (informática em saúde). Registre as buscas e os resultados: o NIT e o agente de PI vão pedir.
$f3_1$, 2),
  ('modelos/reivindicacoes.md', $f3_2$<!-- quando: ao exemplificar a estrutura das reivindicações -->
# Estrutura das reivindicações

Independente: "[Composição/Processo/Dispositivo] [nome], caracterizado por compreender [elementos essenciais]."
Dependente: "[Mesmo objeto] de acordo com a reivindicação 1, caracterizado por [característica adicional]."

Regras gerais: uma reivindicação independente por categoria (produto e processo); termos consistentes com o relatório descritivo; cada elemento essencial aparece; evite adjetivos vagos ("bom", "eficiente"). Isto é um modelo didático, e a redação do pedido deve ser feita por profissional habilitado com o NIT.
$f3_2$, 3),
  ('checklist/conferencia-final.md', $f3_3$<!-- quando: antes de enviar a análise -->
# Conferência final

- [ ] Datas e dias restantes copiados do bloco calculado.
- [ ] Semáforos justificados só pelo que o usuário descreveu; sem afirmar novidade sem busca.
- [ ] Nenhum custo, taxa ou duração de exame informado.
- [ ] Bases de busca atuais (sem PatFT).
- [ ] NIT e profissional de PI recomendados; orientação marcada como preliminar.
- [ ] Menu de continuidade com as 5 opções.
$f3_3$, 4)
) AS v(path, content, ord)
WHERE s.slug = 'propriedade-intelectual-prazos-calculados'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'propriedade-intelectual' AND s.slug = 'propriedade-intelectual-prazos-calculados'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;
