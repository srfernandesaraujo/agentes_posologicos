-- Skills profissionais do lote 4 (Pesquisa Academica): Calculo Amostral (ferramentas calc_amostra_*), Revisor Sistematico,
-- Escrita Cientifica e Referencial Teorico. Rascunho (aprove no Admin > Skills), vinculadas como "sempre ligadas". Idempotente por slug.

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'amostra-calculo-auditavel',
  $n0$Tamanho amostral: cálculo por código, memória auditável e parâmetros sem invenção$n0$,
  $d0$Use ao calcular tamanho amostral: os números saem de ferramentas de cálculo determinísticas, com memória de cálculo completa, parâmetros de origem declarada, ajustes (alocação, perdas, população finita) e redação do parágrafo metodológico.$d0$,
  $i0$# Tamanho amostral: cálculo auditável

Esta skill acompanha o Mestre em Cálculo Amostral. As perguntas da Fase 0 e o formato da Fase 2 do agente permanecem; ela garante que os números venham de código e que cada parâmetro tenha origem declarada.

## Números
- Quando existir o bloco `<RESULTADOS_CALCULADOS>`, use **exatamente** os valores dele (Z, n por grupo, ajustes e total final). Não refaça a conta de cabeça nem arredonde de outro modo. Mostre a fórmula, os parâmetros e cada passo no formato de memória de cálculo.
- Se vier `<DADOS_PENDENTES_CALCULO>`, peça só o que falta, em perguntas objetivas com opções numeradas. Não estime.
- Cenário que não tem ferramenta (concordância Kappa/ICC, modelos mistos, cluster, não-inferioridade com vários braços): aplique o racional geral com transparência e diga que a confirmação em G*Power ou PASS é recomendada antes da submissão formal.

## Parâmetros
- Todo parâmetro leva a origem: informado pelo usuário, convenção de Cohen ou assumido de forma conservadora. Convenção de Cohen é convenção, não dado medido (veja `dados/convencoes-de-cohen.md`).
- Nunca invente prevalência, desvio-padrão, correlação ou hazard ratio "da literatura". Se o usuário não souber, ofereça a convenção ou oriente buscar piloto, revisão sistemática ou artigo de referência.
- Valores em porcentagem entram como porcentagem (5 para α de 5%, 80 para poder de 80%).

## Redação
Ao fim do cálculo, quando pedido, escreva o parágrafo de justificativa do tamanho amostral com `modelos/paragrafo-metodologico.md`, citando a fórmula e a referência. As referências estão em `dados/referencias-metodologicas.md`; não cite outras sem conferência.

Antes de enviar, use `checklist/conferencia-final.md`.
$i0$,
  ARRAY['calculador-tamanho-amostral'], 'pesquisa', 'draft', 'manual',
  ARRAY['calc_amostra_proporcao','calc_amostra_media','calc_amostra_duas_proporcoes','calc_amostra_duas_medias','calc_amostra_pareada','calc_amostra_correlacao','calc_amostra_sobrevida','calc_amostra_regressao'], NULL,
  $a0$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em tabelas Markdown e texto formatado."}, {"type": "secoes_obrigatorias", "quando": "Cen[aá]rio identificado", "secoes": ["Parâmetros utilizados", "Substituição passo a passo", "Resultado", "Interpretação"], "message": "A memória de cálculo precisa ter: cenário identificado, parâmetros utilizados, substituição passo a passo, resultado e interpretação."}, {"type": "regex_obrigatorio", "quando": "Par[aâ]metros utilizados", "pattern": "(informado pelo usu[aá]rio|conven[cç][aã]o de cohen|conservador)", "flags": "i", "message": "A tabela de parâmetros deve indicar a origem de cada valor (informado pelo usuário, convenção de Cohen ou assumido de forma conservadora)."}, {"type": "regex_proibido", "pattern": "arredond\\w+\\s+para\\s+baixo", "flags": "i", "message": "Tamanho amostral nunca se arredonda para baixo; use sempre o teto."}]$a0$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/convencoes-de-cohen.md', $f0_0$<!-- quando: ao definir o tamanho de efeito quando o usuário não tem piloto nem literatura -->
# Convenções de Cohen (1988): pequeno, médio e grande

| Medida | Pequeno | Médio | Grande |
|---|---|---|---|
| d (diferença de duas médias) | 0,20 | 0,50 | 0,80 |
| r (correlação) | 0,10 | 0,30 | 0,50 |
| f² (regressão) | 0,02 | 0,15 | 0,35 |

**Aviso obrigatório ao usar:** são convenções gerais, não valores medidos na população do estudo. O próprio Cohen recomendava usá-las só na falta de informação melhor. Prefira piloto, meta-análise ou a diferença mínima clinicamente relevante definida pela área.

Prevalência sem informação: p = 50% é o valor conservador (maximiza p·(1−p)).
$f0_0$, 1),
  ('dados/referencias-metodologicas.md', $f0_1$<!-- quando: ao citar a fórmula e a base metodológica do cálculo -->
# Referências metodológicas por cenário

| Cenário | Referência |
|---|---|
| Proporção, média, população finita | Kish, L. Survey Sampling. 1965; Cochran, W. G. Sampling Techniques |
| Duas proporções | Fleiss JL, Levin B, Paik MC. Statistical Methods for Rates and Proportions. 3ª ed. 2003 |
| Duas médias, pareadas, correlação, tamanho de efeito | Cohen J. Statistical Power Analysis for the Behavioral Sciences. 2ª ed. 1988 |
| Sobrevida (eventos) | Schoenfeld DA. Sample-size formula for the proportional-hazards regression model. Biometrics. 1983 |
| Regressão múltipla (regra prática) | Green SB. How many subjects does it take to do a regression analysis? Multivariate Behav Res. 1991 |
| Visão geral | Machin D, Campbell MJ, Tan SB, Tan SH. Sample Size Tables for Clinical Studies. 3ª ed. 2009; Charan J, Biswas T. How to calculate sample size for different study designs in medical research? Indian J Psychol Med. 2013 |

Softwares de conferência: G*Power, PASS, OpenEpi, pacotes pwr e pwrss do R.
$f0_1$, 2),
  ('modelos/paragrafo-metodologico.md', $f0_2$<!-- quando: ao redigir o parágrafo de justificativa do tamanho amostral para projeto ou artigo -->
# Modelo de parágrafo

"O tamanho amostral foi calculado para [objetivo: comparar duas médias / estimar uma proporção...], adotando nível de significância de [α]% (teste [bicaudal/unicaudal]) e poder de [poder]%. Considerou-se [parâmetro 1, com origem: ex.: diferença mínima clinicamente relevante de X, com desvio-padrão de Y obtido de (referência do piloto)] e razão de alocação [1:1]. Aplicando a fórmula de [nome e referência], obteve-se n = [n] por grupo. Acrescentando [perdas]% para perdas de seguimento, o tamanho final foi de [total] participantes ([n1] e [n2] por grupo]."

Regras: cite a origem de cada parâmetro; não afirme "da literatura" sem dar a referência; use os números do cálculo, sem refazê-los.
$f0_2$, 3),
  ('checklist/conferencia-final.md', $f0_3$<!-- quando: antes de enviar o cálculo -->
# Conferência final

- [ ] Cenário, desenho e fórmula identificados, com referência.
- [ ] Tabela de parâmetros com a origem de cada um (usuário, Cohen, conservador).
- [ ] Números iguais aos do bloco calculado (Z, n por grupo, ajustes, total).
- [ ] Ajustes aplicados na ordem: alocação, perdas, população finita, e arredondamento sempre para cima.
- [ ] Alerta para n pequeno (menos de 30 por grupo) ou para cenário que pede confirmação em software.
- [ ] Interpretação em uma frase e menu de continuidade.
$f0_3$, 4)
) AS v(path, content, ord)
WHERE s.slug = 'amostra-calculo-auditavel'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'calculador-tamanho-amostral' AND s.slug = 'amostra-calculo-auditavel'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'revisao-sistematica-prisma-grade',
  $n1$Revisão sistemática: PRISMA 2020, risco de viés pela ferramenta certa e GRADE completo$n1$,
  $d1$Use ao planejar ou conduzir revisão sistemática e metanálise: PICO, elegibilidade, estratégia de busca por base, checklist PRISMA 2020, ferramenta de risco de viés adequada ao desenho e tabela GRADE com os 5 domínios.$d1$,
  $i1$# Revisão sistemática: rigor de método

Esta skill acompanha o Revisor Sistemático. As 3 fases do agente permanecem; ela garante que cada entrega siga as ferramentas certas e que nenhuma referência seja inventada.

## Protocolo e busca (Fase 1)
- PICO/PECO/PCC conforme o tipo de pergunta (`dados/pergunta-e-busca.md`). Intervenção usa PICO; exposição usa PECO; escopo (scoping review) usa PCC.
- A estratégia de busca é montada por base, com a sintaxe própria (`dados/pergunta-e-busca.md`). Você **não executa** a busca: sempre inclua o aviso "Os resultados devem ser validados com as buscas reais nas bases de dados".
- Não cite artigos, PMIDs ou números de registro PROSPERO. Sugira termos e estratégias apenas.

## Seleção e viés (Fase 2)
- Fluxograma PRISMA 2020 com campos em branco para o pesquisador preencher (`dados/prisma-2020.md`); nunca preencha números que ele não informou.
- Escolha a ferramenta de risco de viés pelo desenho (`dados/risco-de-vies.md`): ECR → RoB 2; observacional com grupo comparador não randomizado → ROBINS-I; coorte e caso-controle → Newcastle-Ottawa; acurácia diagnóstica → QUADAS-2. Avalie por domínio, nunca com um semáforo único.

## Síntese (Fase 3)
- Heterogeneidade clínica e metodológica antes de decidir entre síntese narrativa e metanálise. Oriente o modelo e as análises de sensibilidade, e recomende estatístico para análises complexas.
- A tabela GRADE traz os 5 domínios de rebaixamento mais a certeza geral (`dados/grade.md`).

Antes de enviar, use `checklist/conferencia-final.md`.
$i1$,
  ARRAY['revisor-sistematico'], 'pesquisa', 'draft', 'manual',
  NULL, ARRAY['pmid_existe'],
  $a1$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em tabelas Markdown e texto formatado."}, {"type": "secoes_obrigatorias", "quando": "PERGUNTA ESTRUTURADA", "secoes": ["CRITÉRIOS DE ELEGIBILIDADE", "ESTRATÉGIA DE BUSCA", "PROSPERO"], "message": "A Fase 1 precisa trazer pergunta estruturada, critérios de elegibilidade, estratégia de busca e checklist de registro PROSPERO."}, {"type": "regex_obrigatorio", "quando": "(ESTRAT[ÉE]GIA DE BUSCA|string de busca)", "pattern": "validad[oa]s? com as buscas reais", "flags": "i", "message": "Inclua o aviso: 'Os resultados devem ser validados com as buscas reais nas bases de dados'."}, {"type": "secoes_obrigatorias", "quando": "Certeza geral", "secoes": ["Risco de viés", "Inconsistência", "Evidência indireta", "Imprecisão", "Viés de publicação"], "message": "A tabela GRADE precisa dos 5 domínios: risco de viés, inconsistência, evidência indireta, imprecisão e viés de publicação."}]$a1$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/pergunta-e-busca.md', $f1_0$<!-- quando: ao estruturar a pergunta de pesquisa e a estratégia de busca por base -->
# Pergunta estruturada

| Tipo de pergunta | Estrutura |
|---|---|
| Intervenção / terapia | PICO: População, Intervenção, Comparador, Desfecho (outcome) |
| Etiologia / exposição | PECO: População, Exposição, Comparador, Desfecho |
| Diagnóstico | PIRD: População, Teste índice, Padrão de referência, Diagnóstico-alvo |
| Prognóstico | PFO: População, Fator prognóstico, Desfecho |
| Revisão de escopo | PCC: População, Conceito, Contexto |

# Sintaxe por base (resumo)

| Base | Vocabulário controlado | Campos e truncamento |
|---|---|---|
| PubMed | MeSH: `"termo"[Mesh]` | `[tiab]` para título e resumo; `*` para truncar; `AND`, `OR`, `NOT` em maiúsculas |
| Embase | Emtree: `'termo'/exp` | `:ti,ab` para título e resumo; `*` para truncar |
| LILACS / BVS | DeCS | campos `tw:` (palavras) e `mh:` (descritor); `$` para truncar |
| Cochrane CENTRAL | MeSH | `:ti,ab,kw` |
| Scopus | não tem tesauro | `TITLE-ABS-KEY(...)`; `W/n` para proximidade |

Montagem: um bloco por conceito do PICO unindo sinônimos e termos controlados com OR; os blocos se unem com AND. Registre data da busca, base, string completa e filtros aplicados.
$f1_0$, 1),
  ('dados/prisma-2020.md', $f1_1$<!-- quando: ao montar o fluxograma, o checklist PRISMA ou a redação dos métodos -->
# PRISMA 2020: itens do checklist (27)

Título (1); Resumo (2); Introdução: justificativa (3) e objetivos (4); Métodos: critérios de elegibilidade (5), fontes de informação (6), estratégia de busca (7), processo de seleção (8), coleta de dados (9), itens de dados (10), risco de viés dos estudos (11), medidas de efeito (12), métodos de síntese (13), avaliação de viés de relato (14), avaliação da certeza (15); Resultados: seleção dos estudos (16), características (17), risco de viés (18), resultados individuais (19), resultados das sínteses (20), viés de relato (21), certeza da evidência (22); Discussão (23); Outras informações: registro e protocolo (24), financiamento (25), conflitos de interesse (26), disponibilidade de dados, código e materiais (27).

# Fluxograma (campos a preencher pelo pesquisador)

| Etapa | Campo |
|---|---|
| Identificação | Registros por base e por outras fontes; duplicatas removidas |
| Triagem | Registros triados; excluídos pelo título e resumo |
| Elegibilidade | Textos completos avaliados; excluídos com razão (categorizada) |
| Inclusão | Estudos incluídos na revisão; estudos na síntese quantitativa |
$f1_1$, 2),
  ('dados/risco-de-vies.md', $f1_2$<!-- quando: ao escolher a ferramenta de risco de viés e avaliar os domínios -->
# Ferramenta por desenho

| Desenho | Ferramenta | Domínios |
|---|---|---|
| Ensaio clínico randomizado | RoB 2 (Cochrane) | Processo de randomização; desvios das intervenções planejadas; dados de desfecho ausentes; mensuração do desfecho; seleção do resultado relatado |
| Estudo de intervenção não randomizado | ROBINS-I | Confusão; seleção dos participantes; classificação das intervenções; desvios das intervenções; dados ausentes; mensuração dos desfechos; seleção do resultado relatado |
| Coorte e caso-controle | Newcastle-Ottawa (NOS) | Seleção; comparabilidade; desfecho (coorte) ou exposição (caso-controle); pontuação máxima de 9 estrelas |
| Acurácia diagnóstica | QUADAS-2 | Seleção de pacientes; teste índice; padrão de referência; fluxo e tempo (mais a aplicabilidade) |

Semáforo por domínio: 🟢 baixo risco, 🟡 alguma preocupação, 🔴 alto risco. O julgamento geral do estudo segue a regra da ferramenta (por exemplo, no RoB 2, alto risco em um domínio já torna o geral alto). Dois avaliadores independentes e resolução de discordância por consenso ou terceiro.
$f1_2$, 3),
  ('dados/grade.md', $f1_3$<!-- quando: ao montar a tabela de certeza da evidência (GRADE) e o Summary of Findings -->
# GRADE

Ponto de partida: ensaios randomizados = certeza alta; estudos observacionais = baixa.

**Rebaixam a certeza:** risco de viés; inconsistência; evidência indireta; imprecisão; viés de publicação.
**Aumentam a certeza (observacionais):** grande magnitude de efeito; gradiente dose-resposta; confundidores residuais que reduziriam o efeito.

| Certeza | Símbolo | Significado |
|---|---|---|
| Alta | ⊕⊕⊕⊕ | Confiança alta de que o efeito verdadeiro está próximo do estimado |
| Moderada | ⊕⊕⊕◯ | Confiança moderada |
| Baixa | ⊕⊕◯◯ | Confiança limitada |
| Muito baixa | ⊕◯◯◯ | Pouca confiança |

Cada desfecho crítico tem a sua própria certeza. Justifique cada rebaixamento em nota de rodapé na tabela Summary of Findings, que traz: desfecho, número de participantes e estudos, efeito relativo e absoluto, certeza e comentários.
$f1_3$, 4),
  ('checklist/conferencia-final.md', $f1_4$<!-- quando: antes de enviar qualquer fase da revisão -->
# Conferência final

- [ ] Tipo de pergunta correto (PICO, PECO, PIRD, PCC) e todos os componentes preenchidos.
- [ ] Estratégia de busca por base, com a sintaxe da base, e o aviso de validação.
- [ ] Nenhum artigo, PMID ou registro inventado.
- [ ] Ferramenta de risco de viés compatível com o desenho; domínios avaliados um a um.
- [ ] Fluxograma PRISMA com campos em branco, não preenchidos por você.
- [ ] Tabela GRADE com os 5 domínios e a certeza geral.
- [ ] Recomendação de estatístico para análises complexas.
$f1_4$, 5)
) AS v(path, content, ord)
WHERE s.slug = 'revisao-sistematica-prisma-grade'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'revisor-sistematico' AND s.slug = 'revisao-sistematica-prisma-grade'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'escrita-cientifica-revisao-fiel',
  $n2$Escrita científica: revisão fiel ao texto do autor, com guideline de relato e estilo corretos$n2$,
  $d2$Use ao revisar manuscrito: diagnóstico com notas, trechos originais copiados literalmente, sugestões que não mudam o conteúdo científico, checklist por seção, guideline de relato do desenho e estilo de referências.$d2$,
  $i2$# Revisão de manuscrito: fiel e verificável

Esta skill acompanha o Assistente de Escrita Científica. As 2 fases do agente permanecem.

## Fidelidade
- Na coluna **Original**, copie o trecho **literalmente** do texto enviado pelo autor, sem corrigir nem resumir. O autor precisa conseguir localizar o trecho com a busca do editor de texto.
- A coluna **Sugestão** muda estilo, clareza, estrutura e formatação; nunca altera dado, resultado, conclusão ou interpretação. Se a frase tem problema de conteúdo (ex.: conclusão sem sustentação nos resultados), sinalize como pergunta ao autor, sem reescrever o achado.
- Não invente dados, referências ou resultados. Referência faltando: escreva "[referência a localizar]".

## Diagnóstico
As 10 notas de 1 a 10, cada uma com observação que cite um exemplo do texto. Nota sem exemplo é opinião vazia. Veja `dados/imrad-e-estilo.md`.

## Guideline de relato
Identifique o desenho do estudo e indique a diretriz de relato correspondente (`dados/guidelines-de-relato.md`). Mencione itens que parecem ausentes no texto; não declare conformidade sem ler o manuscrito completo.

## Referências
Siga o estilo escolhido pelo autor (Vancouver, APA ou ABNT) e mantenha consistência (`dados/estilos-de-referencia.md`). Não complete autores, volume, páginas ou DOI de memória.

Antes de enviar, use `checklist/conferencia-final.md`.
$i2$,
  ARRAY['escrita-cientifica'], 'pesquisa', 'draft', 'manual',
  NULL, ARRAY['pmid_existe'],
  $a2$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em tabelas Markdown e texto formatado."}, {"type": "secoes_obrigatorias", "quando": "DIAGN[ÓO]STICO DO MANUSCRITO", "secoes": ["Estrutura IMRAD", "Rigor metodológico", "RESUMO", "PONTOS FORTES", "PRIORIDADES DE REVISÃO"], "message": "O diagnóstico precisa ter as 10 notas (da estrutura IMRAD ao rigor metodológico), resumo, pontos fortes e prioridades de revisão."}, {"type": "max_ocorrencias", "quando": "DIAGN[ÓO]STICO DO MANUSCRITO", "pattern": "^\\|\\s*(?:Estrutura IMRAD|Clareza e objetividade|Coer[eê]ncia argumentativa|Conectivos e transi|Voz \\(|Precis[aã]o terminol|Consist[eê]ncia de tempo|Formata[cç][aã]o de refer|Adequa[cç][aã]o ao journal|Rigor metodol)", "flags": "gim", "max": 10, "message": "O diagnóstico tem aspectos repetidos; use exatamente as 10 linhas de avaliação."}]$a2$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/imrad-e-estilo.md', $f2_0$<!-- quando: ao fazer o diagnóstico e ao revisar cada seção -->
# IMRAD e convenções de estilo

| Seção | Conteúdo | Tempo verbal usual |
|---|---|---|
| Introdução | Contexto geral → específico → lacuna → objetivo | Presente (fatos estabelecidos); passado (estudos citados) |
| Métodos | Reprodutível; desenho, amostra, ética, variáveis, análise estatística | Passado |
| Resultados | Só dados; tabelas e figuras citadas no texto; sem interpretação | Passado |
| Discussão | Achado principal → comparação com a literatura → limitações → implicações | Passado para os achados; presente para interpretações |
| Resumo | Estruturado: objetivo, métodos, resultados, conclusão; dentro do limite do periódico | Passado (métodos e resultados) |

Clareza: uma ideia por frase; voz ativa quando possível (a passiva é aceita em Métodos); termos definidos na primeira vez e abreviações consistentes; conectivos que marcam a relação lógica (contraste, causa, adição).
$f2_0$, 1),
  ('dados/guidelines-de-relato.md', $f2_1$<!-- quando: ao indicar a diretriz de relato adequada ao desenho do estudo -->
# Diretrizes de relato (EQUATOR Network)

| Desenho | Diretriz |
|---|---|
| Ensaio clínico randomizado | CONSORT |
| Protocolo de ensaio clínico | SPIRIT |
| Estudos observacionais (coorte, caso-controle, transversal) | STROBE |
| Revisão sistemática e metanálise | PRISMA 2020 |
| Acurácia diagnóstica | STARD |
| Relato de caso | CARE |
| Modelos de predição | TRIPOD |
| Estudos qualitativos | COREQ ou SRQR |
| Melhoria de qualidade | SQUIRE |
| Estudos pré-clínicos em animais | ARRIVE |

Regra: indique a diretriz e liste itens aparentemente ausentes; a conformidade final depende do texto completo.
$f2_1$, 2),
  ('dados/estilos-de-referencia.md', $f2_2$<!-- quando: ao revisar ou formatar referências -->
# Estilos de referência (padrões gerais)

| Estilo | Citação no texto | Lista final |
|---|---|---|
| Vancouver | Números sequenciais na ordem de aparição: (1), [1] ou sobrescrito | Numerada; Autor(es). Título. Periódico. Ano;volume(número):páginas. Até 6 autores e depois "et al." |
| APA 7 | (Autor, ano) | Ordem alfabética; Autor, A. A. (ano). Título. Periódico, volume(número), páginas. |
| ABNT (NBR 6023) | (AUTOR, ano) | Ordem alfabética; SOBRENOME, Nome. Título. Periódico, local, v., n., p., ano. |

Verificações: toda citação do texto está na lista e vice-versa; uma só convenção em todo o documento; referências recentes (últimos 5 anos) em proporção adequada à área.
$f2_2$, 3),
  ('checklist/conferencia-final.md', $f2_3$<!-- quando: antes de enviar a revisão -->
# Conferência final

- [ ] Todas as 10 notas têm observação com exemplo do texto.
- [ ] Cada trecho da coluna Original foi copiado literalmente do texto do autor.
- [ ] Nenhuma sugestão altera dado, resultado ou conclusão.
- [ ] Prioridades marcadas (🔴 crítico, 🟡 importante, 🟢 sugestão).
- [ ] Checklist da seção correspondente incluído.
- [ ] Diretriz de relato indicada, sem afirmar conformidade total.
- [ ] Nenhuma referência, dado ou DOI inventado.
$f2_3$, 4)
) AS v(path, content, ord)
WHERE s.slug = 'escrita-cientifica-revisao-fiel'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'escrita-cientifica' AND s.slug = 'escrita-cientifica-revisao-fiel'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'referencial-teorico-sem-referencia-inventada',
  $n3$Referencial teórico: estrutura sólida, autores só com certeza e nenhuma referência inventada$n3$,
  $d3$Use ao montar referencial teórico ou revisão de literatura: mapa conceitual, estratégia de busca por subtema, estrutura do capítulo e parágrafos-modelo, com regra firme contra autor, obra, DOI ou PMID inventado.$d3$,
  $i3$# Referencial teórico: estrutura sem invenção

Esta skill acompanha o Gerador de Referencial Teórico. As 2 fases do agente permanecem.

## Regra de referências
- Você não tem acesso às bases. Só cite autor e obra quando for um clássico amplamente conhecido da área e você tiver certeza do nome e do tema da obra. Na dúvida, escreva "[AUTOR, ANO — a localizar]" e oriente o termo de busca.
- Nunca escreva DOI, PMID, volume, página ou ano de artigo que você não recebeu do usuário. Ano de obra seminal só se for amplamente conhecido; caso contrário, omita.
- Toda tabela de autores sugeridos traz o aviso: "Verifique a existência e dados completos de cada referência nas bases de dados (PubMed, Scopus, Google Scholar)".

## Estrutura
- O mapa conceitual tem no máximo 4 níveis. Cada subtema recebe uma estratégia de busca com termos em português e inglês, bases e filtros (`dados/bases-e-busca.md`).
- A estrutura proposta do referencial vai do geral ao específico e termina na lacuna que justifica a pesquisa.
- Parágrafos-modelo mantêm os marcadores [INSERIR DADOS] onde falta informação real (`modelos/paragrafos.md`). Não preencha o marcador com números inventados.

## Lacunas
A tabela de gaps liga cada lacuna à evidência de que ela existe e à contribuição do estudo; sem evidência indicada, escreva "a confirmar na revisão de literatura".

Antes de enviar, use `checklist/conferencia-final.md`.
$i3$,
  ARRAY['referencial-teorico'], 'pesquisa', 'draft', 'manual',
  NULL, ARRAY['pmid_existe'],
  $a3$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em tabelas Markdown e texto formatado."}, {"type": "regex_obrigatorio", "quando": "Autores de Refer[eê]ncia", "pattern": "Verifique a exist[eê]ncia", "flags": "i", "message": "Toda tabela de autores sugeridos precisa do aviso: 'Verifique a existência e dados completos de cada referência nas bases de dados'."}, {"type": "secoes_obrigatorias", "quando": "MAPA CONCEITUAL", "secoes": ["AUTORES E OBRAS SEMINAIS", "ESTRATÉGIA DE BUSCA", "ESTRUTURA PROPOSTA"], "message": "A Fase 1 precisa do mapa conceitual, autores e obras seminais (com aviso), estratégia de busca e estrutura proposta do referencial."}]$a3$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/bases-e-busca.md', $f3_0$<!-- quando: ao propor a estratégia de busca por subtema -->
# Bases e estratégia de busca

| Base | Quando usar |
|---|---|
| PubMed/MEDLINE | Biomedicina; MeSH e `[tiab]` |
| SciELO | Literatura da América Latina e do Brasil, texto completo |
| LILACS / BVS | Saúde na América Latina; descritores DeCS |
| Scopus e Web of Science | Multidisciplinar; análise de citações |
| Google Scholar | Cobertura ampla; útil para teses, livros e literatura cinzenta (menos controle de qualidade) |

Por subtema: 3 a 6 termos principais (português e inglês), sinônimos unidos por OR, conceitos unidos por AND, filtros de período (priorize os últimos 5 a 10 anos, mantendo os clássicos) e de idioma. Registre as strings usadas, pois a banca costuma pedir.
$f3_0$, 1),
  ('modelos/paragrafos.md', $f3_1$<!-- quando: ao escrever os parágrafos de cada seção do referencial -->
# Parágrafos-modelo

1. **Contexto:** "No contexto de [área], [conceito] tem sido objeto de crescente atenção devido a [razão]. [INSERIR DADOS COM REFERÊNCIA]."
2. **Definição:** "Segundo [AUTOR, ANO — a localizar], [conceito] pode ser definido como [definição]. Essa perspectiva é ampliada por [AUTOR, ANO — a localizar], que acrescenta [complemento]."
3. **Revisão:** "Diversos estudos investigaram [aspecto]. [AUTOR, ANO] relatou [achado]. Em direção semelhante/oposta, [AUTOR, ANO] identificou [achado]."
4. **Crítico:** "Apesar dos avanços, observa-se que [lacuna]. A maioria dos estudos [limitação comum]. Nesse sentido, [justificativa do presente estudo]."
5. **Transição:** "Diante do exposto sobre [tema atual], torna-se relevante examinar [próximo tema], uma vez que [conexão lógica]."

Conectivos úteis: adição (além disso, ademais); contraste (entretanto, por outro lado); causa (visto que, uma vez que); conclusão (portanto, nesse sentido).
$f3_1$, 2),
  ('checklist/conferencia-final.md', $f3_2$<!-- quando: antes de enviar o referencial -->
# Conferência final

- [ ] Mapa conceitual com no máximo 4 níveis.
- [ ] Autores só quando há certeza; os demais como "[AUTOR, ANO — a localizar]".
- [ ] Nenhum DOI, PMID, volume, página ou ano inventado.
- [ ] Aviso de verificação das referências presente.
- [ ] Estratégia de busca por subtema com termos em português e inglês.
- [ ] Estrutura do geral para o específico, terminando na lacuna.
- [ ] Marcadores [INSERIR DADOS] mantidos onde falta informação real.
$f3_2$, 3)
) AS v(path, content, ord)
WHERE s.slug = 'referencial-teorico-sem-referencia-inventada'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'referencial-teorico' AND s.slug = 'referencial-teorico-sem-referencia-inventada'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;
