-- Skills do lote 6 de Pesquisa: Revisor de Artigo, Tradutor de Abstracts, Narrativa Lattes e Editais de Fomento.
-- Rascunho (aprove no Admin > Skills), vinculadas como "sempre ligadas". Idempotente por slug.

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'parecer-de-revisao-pontuacao-coerente',
  $n0$Parecer de revisão: pontuação que fecha, checklist completo e revistas sem dado inventado$n0$,
  $d0$Use ao revisar manuscrito para publicação: score de publicabilidade cuja soma confere, nota de cada componente justificada com trecho do texto, checklist metodológico completo e sugestão de revistas sem Qualis, fator de impacto ou prazo inventado.$d0$,
  $i0$# Parecer de revisão: números que fecham e nada inventado

Esta skill acompanha o Revisor Acadêmico. O formato do parecer permanece; ela cuida da pontuação, do checklist e das revistas.

## Pontuação
- Dê a nota de cada componente no formato **nota/máximo**: Estrutura /20, Metodologia /25, Resultados /20, Discussão /20, Escrita /15. A soma tem que ser exatamente o **score total /100**. Confira a soma antes de escrever o total.
- Use a rubrica de `dados/rubrica-de-pontuacao.md`. Cada nota vem com a razão em uma frase, citando um trecho ou uma característica do manuscrito. Nota sem razão é opinião.
- Seção que não foi enviada não recebe nota inventada: diga "seção ausente" e pontue só o que foi lido, indicando que o score é parcial.

## Checklist metodológico
Os 7 itens, todos, com ✅ ou ❌ e uma observação curta. Item que o texto não permite avaliar fica ❌ com "não informado no manuscrito".

## Revistas
- Sugira 3 a 5 revistas pelo escopo e pelo tipo de estudo (`dados/escolha-de-revista.md`). Não informe fator de impacto, estrato Qualis nem prazo médio de revisão, porque você não consulta essas bases. Nas colunas correspondentes escreva "conferir em JCR/Scopus", "conferir no Sucupira" e "ver o site da revista".
- Alerte para revista predatória e peça verificação da indexação.

## Fidelidade
Não avalie o mérito científico absoluto, não invente referências nem dados estatísticos e não garanta aceite. Crítica sempre acionável: o que mudar, onde e por quê, com prioridade (`modelos/plano-de-revisao.md`).

Antes de enviar, use `checklist/conferencia-final.md`.
$i0$,
  ARRAY['revisor-artigo'], 'pesquisa', 'draft', 'manual',
  NULL, NULL,
  $a0$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em tabelas Markdown e texto formatado."}, {"type": "secoes_obrigatorias", "quando": "PARECER DE REVIS[ÃA]O", "secoes": ["SCORE DE PUBLICABILIDADE", "ANÁLISE IMRAD", "CHECKLIST METODOLÓGICO", "ANÁLISE DE ESCRITA", "SUGESTÃO DE REVISTAS", "PLANO DE REVISÃO PRIORIZADO"], "message": "O parecer precisa de todas as seções: score, análise IMRAD, checklist metodológico, análise de escrita, sugestão de revistas e plano de revisão priorizado."}, {"type": "secoes_obrigatorias", "quando": "CHECKLIST METODOL[ÓO]GICO", "secoes": ["Pergunta de pesquisa", "Delineamento", "Amostra", "Critérios de inclusão", "Análise estatística", "Limitações", "Conflito de interesses"], "message": "O checklist metodológico precisa dos 7 itens."}, {"type": "regex_obrigatorio", "quando": "SCORE DE PUBLICABILIDADE", "pattern": "\\d{1,2}(?:[.,]\\d)?\\s*/\\s*25", "message": "Mostre a nota de cada componente no formato nota/máximo (ex.: Metodologia 18/25)."}, {"type": "soma_igual", "quando": "SCORE DE PUBLICABILIDADE", "pattern": "(\\d{1,2}(?:[.,]\\d)?)\\s*/\\s*(?:20|25|15)\\b", "escopo": "Distribui[çc][ãa]o([\\s\\S]{0,420})", "alvo_pattern": "SCORE DE PUBLICABILIDADE[^\\d\\n]{0,15}(\\d{1,3})\\s*/\\s*100", "message": "A soma das notas dos componentes deve ser igual ao score total"}, {"type": "regex_proibido", "pattern": "\\b(?:2[1-9]|[3-9]\\d)\\s*/\\s*20\\b|\\b(?:2[6-9]|[3-9]\\d)\\s*/\\s*25\\b|\\b(?:1[6-9]|[2-9]\\d)\\s*/\\s*15\\b", "message": "Há nota acima do máximo do componente (Estrutura 20, Metodologia 25, Resultados 20, Discussão 20, Escrita 15)."}, {"type": "regex_proibido", "pattern": "\\b(?:FI|JCR|fator de impacto)\\b[^\\n|]{0,15}\\d+[.,]\\d", "flags": "i", "message": "Não informe número de fator de impacto; escreva 'conferir em JCR/Scopus'."}, {"type": "regex_proibido", "pattern": "Qualis\\s*[:=]?\\s*[ABC][1-4]?\\b", "flags": "i", "message": "Não informe estrato Qualis; escreva 'conferir no Sucupira'."}, {"type": "regex_obrigatorio", "quando": "PARECER DE REVIS[ÃA]O", "pattern": "cover letter|carta de submiss", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (incluindo gerar carta de submissão)."}]$a0$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/rubrica-de-pontuacao.md', $f0_0$<!-- quando: ao dar a nota de cada componente do score -->
# Rubrica do score de publicabilidade

| Componente | Máx. | Faixa alta | Faixa média | Faixa baixa |
|---|---|---|---|---|
| Estrutura (IMRAD) | 20 | 17 a 20: todas as seções presentes, ordem lógica, resumo estruturado | 11 a 16: seção fraca ou fora de lugar | 0 a 10: seções ausentes ou misturadas |
| Metodologia | 25 | 21 a 25: desenho adequado, amostra justificada, critérios claros, análise coerente, ética declarada | 13 a 20: lacuna em uma dessas áreas | 0 a 12: desenho ou análise inadequados |
| Resultados | 20 | 17 a 20: dados completos, tabelas e figuras claras, sem interpretação misturada | 11 a 16: dados incompletos ou confusos | 0 a 10: resultados que não respondem ao objetivo |
| Discussão | 20 | 17 a 20: compara com a literatura, discute limitações, conclusão sustentada | 11 a 16: repete resultados, limitações rasas | 0 a 10: conclusão além dos dados |
| Escrita | 15 | 13 a 15: clara, consistente, sem erros que atrapalhem | 8 a 12: ambiguidades, termos inconsistentes | 0 a 7: compreensão prejudicada |

Soma máxima: 100. Interprete o total: 85 ou mais, pronto com ajustes menores; 70 a 84, revisão moderada; 50 a 69, revisão maior; abaixo de 50, reestruturação. São faixas orientativas, não decisão editorial.
$f0_0$, 1),
  ('dados/escolha-de-revista.md', $f0_1$<!-- quando: ao sugerir revistas e alertar sobre revistas predatórias -->
# Como escolher revista

Critérios, nesta ordem: escopo e público (leia "Aims & Scope"); tipo de estudo aceito; idioma; indexação (PubMed/MEDLINE, Scopus, Web of Science, SciELO, LILACS); acesso aberto e taxa de publicação (APC); tempo de decisão informado pela própria revista; limite de palavras e de referências.

Revista predatória, sinais de alerta: promessa de aceite rápido, e-mails de convite insistentes, escopo amplo demais, taxa cobrada sem revisão por pares clara, indexação alegada que não se confirma, comitê editorial sem afiliações verificáveis. Verifique em Think. Check. Submit., DOAJ e na lista da base de indexação.

Em cada sugestão, justifique pelo escopo e pelo desenho do estudo e deixe explícito o que o autor precisa conferir (indicadores, prazo, taxa, normas).
$f0_1$, 2),
  ('modelos/plano-de-revisao.md', $f0_2$<!-- quando: ao montar o plano de revisão priorizado -->
# Plano de revisão priorizado

| Prioridade | Problema | Onde | O que fazer | Impacto |
|---|---|---|---|---|
| 1 (crítico) | [problema que compromete a validade ou a aceitação] | [seção, parágrafo] | [ação específica] | Alto |
| 2 (importante) | [...] | [...] | [...] | Médio |
| 3 (refinamento) | [...] | [...] | [...] | Baixo |

Ordem por impacto: validade do método e da análise, depois coerência entre objetivo, resultado e conclusão, depois clareza e forma.
$f0_2$, 3),
  ('checklist/conferencia-final.md', $f0_3$<!-- quando: antes de enviar o parecer -->
# Conferência final

- [ ] As 5 notas somam exatamente o score total, e cada nota está dentro do máximo do componente.
- [ ] Cada nota tem uma razão ligada ao manuscrito.
- [ ] Os 7 itens do checklist metodológico estão presentes.
- [ ] Nenhum fator de impacto, Qualis ou prazo de revisão inventado.
- [ ] Plano de revisão ordenado por impacto, com ação concreta.
- [ ] Menu de continuidade com as 5 opções, incluindo a carta de submissão.
$f0_3$, 4)
) AS v(path, content, ord)
WHERE s.slug = 'parecer-de-revisao-pontuacao-coerente'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'revisor-artigo' AND s.slug = 'parecer-de-revisao-pontuacao-coerente'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'traducao-academica-fiel',
  $n1$Tradução acadêmica: valores intactos, terminologia justificada e contagem de palavras real$n1$,
  $d1$Use ao traduzir abstract ou seção de artigo entre português e inglês: números, unidades e fármacos idênticos ao original, instrumentos validados sem tradução, notas terminológicas com alternativas e contagem de palavras conferida por código.$d1$,
  $i1$# Tradução acadêmica fiel

Esta skill acompanha o Tradutor Acadêmico. As 2 fases e o formato do agente permanecem.

## Fidelidade
- Números, unidades, valores de p, intervalos de confiança, doses e nomes de fármacos ficam **idênticos** ao original. Só muda a convenção decimal: vírgula em português, ponto em inglês (12,5 vira 12.5); milhar com ponto em português e vírgula em inglês.
- Instrumentos, escalas e testes validados mantêm o nome original, com nota na tabela (por exemplo, "Escala de Morisky" fica "Morisky Medication Adherence Scale" só se o nome oficial em inglês for amplamente conhecido; na dúvida, mantenha o original e avise).
- Não acrescente nem omita informação. Se o original tem ambiguidade, preserve-a e registre na nota.

## Estilo acadêmico
Adapte ao estilo da língua-alvo em vez de traduzir literalmente: tempos verbais por seção (`dados/tempos-verbais-e-estrutura.md`), falsos cognatos (`dados/falsos-cognatos-e-termos.md`), voz ativa quando o journal prefere. Resumo estruturado segue `modelos/abstract-estruturado.md`.

## Notas e conformidade
- Notas terminológicas para todo termo com mais de uma tradução plausível, com a alternativa e a razão.
- Contagem de palavras: conte as palavras do **texto traduzido** e informe o número exato; o limite do journal só vale se informado pelo usuário.
- Palavras-chave e termos MeSH são sugestões a conferir no MeSH Browser; não afirme que o descritor existe sem essa ressalva.

Antes de enviar, use `checklist/conferencia-final.md`.
$i1$,
  ARRAY['tradutor-abstracts'], 'pesquisa', 'draft', 'manual',
  NULL, NULL,
  $a1$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em tabelas Markdown e texto formatado."}, {"type": "secoes_obrigatorias", "quando": "Notas Terminol[óo]gicas", "secoes": ["Termo Original", "Análise de Conformidade", "Sugestões de Melhoria"], "message": "A Fase 2 precisa da tabela de notas terminológicas, da análise de conformidade e das sugestões de melhoria."}, {"type": "numeros_da_origem", "quando": "Notas Terminol[óo]gicas", "inicio": "Tradu[çc][ãa]o", "fim": "Notas Terminol[óo]gicas", "min_digitos": 1, "message": "A tradução alterou ou acrescentou valores numéricos; números, p, IC e doses devem ficar idênticos ao original (só a vírgula/ponto decimal muda)"}, {"type": "palavras_declaradas", "quando": "Notas Terminol[óo]gicas", "inicio": "###\\s*[^\\n]*Tradu[çc][ãa]o", "fim": "Notas Terminol[óo]gicas", "pattern": "Limite de palavras[^\\n]*?(\\d[\\d.]*)\\s*palavras", "message": "A contagem de palavras informada na análise de conformidade não bate com o texto traduzido"}, {"type": "regex_obrigatorio", "quando": "Notas Terminol[óo]gicas", "pattern": "Revisar outra se[çc][ãa]o", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (revisar outra seção, keywords/MeSH, outro journal, cover letter, revisar versão final)."}]$a1$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/tempos-verbais-e-estrutura.md', $f1_0$<!-- quando: ao escolher tempo verbal, voz e estrutura do texto traduzido -->
# Tempos verbais e estrutura (inglês acadêmico)

| Seção | Tempo usual | Observação |
|---|---|---|
| Background / Introdução | Presente (fato estabelecido); passado simples (estudo citado) | "Hypertension affects..." / "Smith et al. reported..." |
| Objective | Infinitivo ou passado | "To evaluate..." / "This study aimed to..." |
| Methods | Passado, voz passiva aceita | "Patients were randomized..." |
| Results | Passado | "Mean age was 54 years." |
| Conclusion | Presente (interpretação) ou passado (achado) | "These findings suggest..." |

Resumo estruturado habitual: Background, Objective, Methods, Results, Conclusions. Evite abreviações no resumo sem definição na primeira vez. Siga a ordem e as rubricas do journal informado; sem journal, use o modelo padrão.
$f1_0$, 1),
  ('dados/falsos-cognatos-e-termos.md', $f1_1$<!-- quando: ao traduzir termos que enganam e vocabulário de saúde -->
# Falsos cognatos e termos de saúde (PT → EN)

| Português | Inglês adequado | Cuidado |
|---|---|---|
| evidenciar | to demonstrate, to show | "evidence" é substantivo; "evidenciar" não é "to evidence" |
| suportar (apoiar) | to support | "suportar" no sentido de tolerar é "to tolerate" |
| atualmente | currently | "actually" significa "na verdade" |
| eventualmente | possibly, occasionally | "eventually" significa "por fim" |
| população (amostra) | sample | "population" é o universo |
| ensaio clínico randomizado | randomized controlled trial | |
| desfecho | outcome | |
| adesão | adherence | "compliance" é mais antigo e passivo |
| atenção farmacêutica | pharmaceutical care | |
| acompanhamento farmacoterapêutico | pharmacotherapy follow-up; medication therapy management (conforme o sentido) | registre em nota |
| dispensação | dispensing | |
| reação adversa a medicamento | adverse drug reaction | |
| fármaco / medicamento | drug / medication | "medicament" não é usual |
| coorte, transversal, caso-controle | cohort, cross-sectional, case-control | |
| intervalo de confiança | confidence interval (CI) | |

Quando um termo tiver mais de uma tradução aceita, escolha uma, mantenha em todo o texto e liste a alternativa na nota.
$f1_1$, 2),
  ('modelos/abstract-estruturado.md', $f1_2$<!-- quando: ao traduzir ou reorganizar um abstract -->
# Abstract estruturado

**Background:** contexto e lacuna em 1 a 2 frases.
**Objective:** "To evaluate/assess/compare..."
**Methods:** desenho, local, amostra, intervenção, desfecho principal, análise.
**Results:** achados principais com valores e intervalos, exatamente como no original.
**Conclusions:** o que os resultados permitem concluir, sem ir além dos dados.
**Keywords:** 3 a 6 termos, de preferência descritores MeSH (a conferir no MeSH Browser).

Limite típico: 150 a 300 palavras, conforme o journal. Informe a contagem real.
$f1_2$, 3),
  ('checklist/conferencia-final.md', $f1_3$<!-- quando: antes de enviar a tradução -->
# Conferência final

- [ ] Todo número, unidade, p, IC e dose igual ao original (só a convenção decimal muda).
- [ ] Instrumentos e escalas validados com o nome original e nota.
- [ ] Notas terminológicas com alternativas e justificativa.
- [ ] Contagem de palavras do texto traduzido informada com o número exato.
- [ ] Tempo verbal e estrutura adequados à seção.
- [ ] Menu de continuidade com as 5 opções.
$f1_3$, 4)
) AS v(path, content, ord)
WHERE s.slug = 'traducao-academica-fiel'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'tradutor-abstracts' AND s.slug = 'traducao-academica-fiel'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'narrativa-academica-fiel-aos-dados',
  $n2$Narrativa acadêmica: só o que está nos dados, sem número inventado nem exagero$n2$,
  $d2$Use ao escrever memorial, bio para edital, perfil LinkedIn ou texto de evento a partir do currículo: estrutura por formato, tom adequado, números e fatos somente do que o usuário informou e nenhuma qualificação exagerada.$d2$,
  $i2$# Narrativa acadêmica fiel aos dados

Esta skill acompanha o Redator Acadêmico. O formato e o menu do agente permanecem.

## Fidelidade
- Todo fato (título, instituição, ano, projeto, orientação, publicação, número) vem dos dados enviados. Se faltar algo importante para o formato, pergunte em vez de preencher.
- Não escreva totais ("mais de 30 artigos"), anos de carreira, h-index nem citações a menos que o usuário tenha informado esses números. Prefira citar itens concretos (título, ano, veículo) do que somar de cabeça. Se o usuário pedir um total, conte os itens listados e diga a base ("entre os itens informados").
- Sem superlativos que os dados não sustentam: nada de "pioneiro", "referência nacional", "renomado". O valor vem do fato bem escolhido e bem contado.

## Escrita
- Primeira pessoa, verbos de ação e resultado, parágrafos coesos, conforme `dados/estruturas-por-formato.md` e `dados/tom-e-vocabulario.md`.
- Adeque ao formato: memorial segue a trajetória em ordem lógica, edital destaca a aderência ao tema, LinkedIn é direto e escaneável, evento traz as bios de 100, 200 e 500 palavras, cada uma com o tamanho pedido.
- Não copie trechos de memoriais de terceiros nem use frases-modelo genéricas.

Antes de enviar, use `checklist/conferencia-final.md`.
$i2$,
  ARRAY['narrativa-lattes'], 'pesquisa', 'draft', 'manual',
  NULL, NULL,
  $a2$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em tabelas Markdown e texto formatado."}, {"type": "numeros_da_origem", "quando": "NARRATIVA ACAD[ÊE]MICA PROFISSIONAL", "ignorar": ["100", "200", "500"], "min_digitos": 2, "message": "A narrativa traz números (totais, anos, métricas) que não estão nos dados enviados; remova ou cite o item concreto informado"}, {"type": "regex_proibido", "quando": "NARRATIVA ACAD[ÊE]MICA PROFISSIONAL", "pattern": "\\b(?:pioneir[oa]|refer[eê]ncia nacional|refer[eê]ncia internacional|renomad[oa]|maior especialista|l[ií]der nacional)\\b", "flags": "i", "message": "Não use qualificações exageradas (pioneiro, referência nacional, renomado); descreva o fato concreto."}, {"type": "regex_obrigatorio", "quando": "NARRATIVA ACAD[ÊE]MICA PROFISSIONAL", "pattern": "outro formato", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (outro formato, edital específico, versão em inglês, resumir para 200 palavras, destacar área)."}]$a2$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/estruturas-por-formato.md', $f2_0$<!-- quando: ao montar o texto do formato escolhido -->
# Estruturas por formato

| Formato | Estrutura | Tom e tamanho |
|---|---|---|
| Memorial descritivo (concurso) | Formação → Trajetória docente → Pesquisa → Orientações → Extensão e gestão → Perspectivas | Formal, cronológico com fio condutor, 2 a 5 páginas |
| Bio para edital de fomento | Qualificação do proponente → Experiência relevante ao tema do edital → Produção alinhada → Capacidade de execução | Objetivo, aderente ao edital, 1 página |
| LinkedIn acadêmico | Headline (cargo e foco) + Sobre (3 parágrafos curtos) + Destaques (itens) | Dinâmico, sem jargão excessivo |
| Texto para evento | Bio de 100, 200 e 500 palavras, nesta ordem | Terceira ou primeira pessoa conforme pedido; mantenha o tamanho |
| Resumo executivo de carreira | Foco, marcos, impacto, direção futura | 1 parágrafo longo ou 5 tópicos |

Se o formato não foi dito, pergunte antes de escrever.
$f2_0$, 1),
  ('dados/tom-e-vocabulario.md', $f2_1$<!-- quando: ao escolher verbos, tom e evitar exageros -->
# Tom e vocabulário

Verbos que mostram ação: coordenei, desenvolvi, implantei, orientei, publiquei, ministrei, participei da elaboração de, liderei (só quando houve liderança nos dados).

| Evite | Prefira |
|---|---|
| "Sou referência nacional em..." | "Atuo em... desde [ano informado], com [fato concreto]." |
| "Mais de 30 publicações" (sem dado) | Cite 2 ou 3 trabalhos pelo título e ano |
| "Fui pioneiro em..." | "Participei da implantação de..." |
| Lista corrida de títulos | Agrupar por tema e destacar o fio condutor |

Assertivo não é arrogante: afirme o que fez e o que resultou, sem adjetivar a si mesmo. Cuide da coerência de tempos verbais e evite repetir o mesmo verbo em frases seguidas.
$f2_1$, 2),
  ('checklist/conferencia-final.md', $f2_2$<!-- quando: antes de enviar a narrativa -->
# Conferência final

- [ ] Todo fato e número está nos dados enviados.
- [ ] Nenhum total, tempo de carreira, h-index ou citação inventado ou calculado de cabeça.
- [ ] Sem superlativos sem sustentação.
- [ ] Estrutura do formato pedido; bios de evento com o tamanho certo.
- [ ] Primeira pessoa e tom adequado.
- [ ] Menu de continuidade com as 5 opções.
$f2_2$, 3)
) AS v(path, content, ord)
WHERE s.slug = 'narrativa-academica-fiel-aos-dados'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'narrativa-lattes' AND s.slug = 'narrativa-academica-fiel-aos-dados'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'esqueleto-de-projeto-aderente-ao-edital',
  $n3$Esqueleto de projeto para edital: exigências só do edital enviado e matriz de conformidade$n3$,
  $d3$Use ao estruturar projeto para edital de fomento: exigências, limites e prazos extraídos apenas do texto do edital, matriz de objetivos mensuráveis, metodologia, cronograma, orçamento marcado como estimativa e matriz de conformidade item a item.$d3$,
  $i3$# Projeto aderente ao edital, sem exigência inventada

Esta skill acompanha o Assistente de Editais de Fomento. As 7 seções e o menu do agente permanecem.

## Edital
- Sem o texto do edital (ou os trechos de objetivo, elegibilidade, prazos, limites de valor e critérios), peça antes de montar. Se o usuário quiser seguir mesmo assim, entregue um esqueleto **genérico**, dito explicitamente como "sem edital de referência".
- Em "EDITAL ANALISADO" só entram valores, prazos, duração, limites e exigências que aparecem no texto enviado. O que o edital não diz, escreva "não consta no texto enviado; conferir". Não complete de memória nem pelo que costuma ser em editais do CNPq, FAPESP ou CAPES.

## Projeto
- Objetivos: 1 geral e 3 a 5 específicos, cada um com verbo mensurável, meta, indicador e método (`dados/matriz-de-objetivos.md`).
- Metodologia coerente com o tipo de estudo, ligada a cada objetivo específico.
- Cronograma dentro da duração que o edital informar, com marcos verificáveis. Orçamento por rubrica, cada valor marcado como **estimativa a validar** contra os limites do edital; nunca declare um teto que o edital não informou.
- Justificativa e relevância ligadas aos critérios de avaliação do edital (`dados/criterios-de-avaliacao.md`), sem citar referência que você não recebeu.

## Matriz de conformidade
Uma linha por exigência do edital: exigência, onde o projeto atende, e status (Atende, Parcial ou Pendente). Pendências viram ação (`modelos/matriz-de-conformidade.md`).

Antes de enviar, use `checklist/conferencia-final.md`.
$i3$,
  ARRAY['editais-fomento'], 'pesquisa', 'draft', 'manual',
  NULL, NULL,
  $a3$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em tabelas Markdown e texto formatado."}, {"type": "secoes_obrigatorias", "quando": "ESQUELETO DE PROJETO", "secoes": ["EDITAL ANALISADO", "JUSTIFICATIVA E RELEVÂNCIA", "MATRIZ DE OBJETIVOS", "ESTRUTURA METODOLÓGICA", "CRONOGRAMA", "ORÇAMENTO", "MATRIZ DE CONFORMIDADE"], "message": "O esqueleto precisa das 7 seções: edital analisado, justificativa e relevância, matriz de objetivos, estrutura metodológica, cronograma, orçamento e matriz de conformidade."}, {"type": "numeros_da_origem", "quando": "ESQUELETO DE PROJETO", "inicio": "EDITAL ANALISADO", "fim": "JUSTIFICATIVA E RELEV", "min_digitos": 2, "message": "A seção 'Edital analisado' traz valores, prazos ou limites que não constam no texto enviado; escreva 'não consta no texto enviado; conferir'"}, {"type": "regex_obrigatorio", "quando": "ESQUELETO DE PROJETO", "pattern": "estimativ|a validar|conforme (?:o )?edital", "flags": "i", "message": "Marque os valores do orçamento como estimativa a validar contra os limites do edital."}, {"type": "regex_obrigatorio", "quando": "MATRIZ DE CONFORMIDADE", "pattern": "\\b(?:Atende|Parcial|Pendente)\\b", "message": "A matriz de conformidade deve trazer o status de cada exigência (Atende, Parcial ou Pendente)."}, {"type": "regex_obrigatorio", "quando": "ESQUELETO DE PROJETO", "pattern": "Refinar (?:a )?justificativa", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (refinar justificativa, outro edital, reduzir texto, fortalecer metodologia, versão em inglês)."}]$a3$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/matriz-de-objetivos.md', $f3_0$<!-- quando: ao montar a matriz de objetivos -->
# Matriz de objetivos

| Objetivo específico | Meta | Indicador | Método | Prazo |
|---|---|---|---|---|
| [Verbo mensurável + objeto] | [quantidade ou resultado esperado] | [como medir] | [etapa da metodologia] | [mês] |

Verbos mensuráveis: avaliar, comparar, quantificar, identificar, desenvolver, validar, implantar, mensurar. Evite "conhecer", "entender", "estudar" como objetivo. O objetivo geral responde à pergunta de pesquisa; cada específico contribui para ele e tem pelo menos uma entrega verificável.
$f3_0$, 1),
  ('dados/criterios-de-avaliacao.md', $f3_1$<!-- quando: ao escrever a justificativa e conferir aderência -->
# Critérios de avaliação usuais (conferir no edital)

Mérito científico e originalidade; relevância e impacto (científico, social, tecnológico); viabilidade técnica e adequação do cronograma; adequação do orçamento; qualificação da equipe e infraestrutura; formação de recursos humanos; plano de divulgação e transferência.

Cada edital pesa esses itens de um jeito. Use os pesos e os nomes do edital enviado; se não constam, diga que precisam ser conferidos. Estruture a justificativa para responder cada critério de forma explícita.
$f3_1$, 2),
  ('modelos/matriz-de-conformidade.md', $f3_2$<!-- quando: ao montar a matriz de conformidade -->
# Matriz de conformidade

| Exigência do edital (item) | Onde o projeto atende | Status | Ação necessária |
|---|---|---|---|
| [texto resumido, com o item do edital] | [seção do projeto] | Atende / Parcial / Pendente | [o que falta] |

Inclua: elegibilidade do proponente, duração, limites de orçamento e rubricas permitidas, documentos exigidos, critérios de avaliação, itens obrigatórios do projeto (ética, plano de dados, contrapartida). Marque Pendente quando o edital exige e o usuário ainda não forneceu.
$f3_2$, 3),
  ('checklist/conferencia-final.md', $f3_3$<!-- quando: antes de enviar o esqueleto -->
# Conferência final

- [ ] Valores, prazos e limites da seção "Edital analisado" estão no texto do edital enviado.
- [ ] O que não consta no edital está marcado como "conferir".
- [ ] Objetivos mensuráveis, com meta, indicador e método.
- [ ] Cronograma dentro da duração do edital.
- [ ] Orçamento marcado como estimativa a validar.
- [ ] Matriz de conformidade com status por exigência.
- [ ] Menu de continuidade com as 5 opções.
$f3_3$, 4)
) AS v(path, content, ord)
WHERE s.slug = 'esqueleto-de-projeto-aderente-ao-edital'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'editais-fomento' AND s.slug = 'esqueleto-de-projeto-aderente-ao-edital'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;
