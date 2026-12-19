-- Skills do lote 9 (clinica, com estrutura): Auditor de Prescricao, Conciliador Medicamentoso, Farmacovigilancia, Interacoes Cardiovasculares, Educador em Cronicas e Fact-Checker.
-- Rascunho (aprove no Admin > Skills), vinculadas como "sempre ligadas". Conteudo clinico de apoio e generico: revisar antes de aprovar. Idempotente por slug.

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'auditoria-prescricao-sem-dado-inventado',
  $n0$Auditoria de prescrição: só o que está escrito, alertas priorizados e referências sem citação inventada$n0$,
  $d0$Use ao auditar prescrições (texto ou imagem): resumo fiel do que está escrito, o que falta de dado do paciente, alertas por gravidade com par, mecanismo, risco e conduta, doses conferidas só com referência confiável, duplicidades, alta vigilância e plano de intervenção, sem PMID, DOI ou faixa de dose inventados.$d0$,
  $i0$# Auditoria de prescrição confiável

Esta skill acompanha o Auditor Farmacêutico de Prescrições. As fases e o formato do relatório do agente permanecem.

## O que entra no resumo
- Transcreva só o que está escrito (texto ou imagem): medicamento, dose, via e frequência. Trecho ilegível aparece como "ilegível" e você pergunta; nunca complete dose, via ou frequência.
- Medicamento que não foi informado não existe para a análise.
- Dados do paciente que faltam (idade, peso, alergias, função renal e hepática, comorbidades): liste o que falta e o que a ausência impede (por exemplo, não dá para auditar dose renal sem creatinina ou TFG). Não presuma "função renal normal".

## Alertas
- Avalie todos os pares, mas relate só o que muda conduta, pelos critérios de `dados/criterios-de-gravidade.md`. Se nada for relevante, escreva: "Nenhuma interação clinicamente relevante identificada nos dados informados".
- Cada alerta tem **Par**, **Mecanismo** (1 linha), **Risco** e **Conduta**. A conduta é sugestão ao prescritor para avaliação; não mande suspender sem justificar risco e benefício, e não oriente o paciente.
- Dose: compare com a faixa usual só quando tiver referência confiável (bula ou diretriz citada pelo nome). Sem referência, escreva "conferir na bula ou diretriz" em vez de inventar a faixa.
- Duplicidade: mesma classe ou mesmo princípio ativo, inclusive em associações fixas.
- Medicamentos de alta vigilância: sinalize (`dados/alta-vigilancia.md`).

## Referências
Cite a base (Micromedex, UpToDate, bulário da Anvisa, diretrizes pelo nome) e o que consultar. Não cite PMID, DOI, página ou trecho de bula de memória.

## Plano de intervenção
Lista priorizada; cada ação diz o que sugerir ao prescritor e por quê (`modelos/intervencao-farmaceutica.md`).

Antes de enviar, use `checklist/conferencia-final.md`.
$i0$,
  ARRAY['auditor-prescricao'], 'Clínica', 'draft', 'manual',
  NULL, NULL,
  $a0$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "RELAT[ÓO]RIO DE AUDITORIA", "secoes": ["RESUMO DA PRESCRIÇÃO ANALISADA", "ALERTAS DE SEGURANÇA", "CRÍTICO", "MODERADO", "INFORMATIVO", "ANÁLISE DE DOSES", "DUPLICIDADES TERAPÊUTICAS", "PLANO DE INTERVENÇÃO FARMACÊUTICA", "REFERÊNCIAS E FONTES"], "message": "O relatório precisa do resumo, dos alertas por gravidade, da análise de doses, das duplicidades, do plano de intervenção e das referências."}, {"type": "regex_obrigatorio", "quando": "(?:^|\\n)\\W{0,6}Par\\s*:", "pattern": "Conduta", "flags": "i", "message": "Todo alerta precisa de Par, Mecanismo, Risco e Conduta."}, {"type": "numeros_da_origem", "inicio": "RESUMO DA PRESCRI[ÇC][ÃA]O ANALISADA[^\\n]*", "fim": "ALERTAS DE SEGURAN[ÇC]A", "min_digitos": 2, "message": "O resumo traz dose ou número que não está na prescrição enviada (não complete nem invente dados)"}, {"type": "regex_proibido", "pattern": "\\bPMID\\s*:?\\s*\\d+|\\bdoi\\s*:?\\s*10\\.\\d{4,}", "flags": "i", "message": "Não cite PMID nem DOI: você não consegue confirmá-los. Cite a base ou a diretriz pelo nome e o que consultar, e peça que o profissional confira na fonte."}, {"type": "regex_obrigatorio", "quando": "RELAT[ÓO]RIO DE AUDITORIA", "pattern": "Analisar outra prescri", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (outra prescrição, detalhar mecanismo, alternativas, simular ajuste, relatório simplificado)."}]$a0$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/criterios-de-gravidade.md', $f0_0$<!-- quando: ao classificar alertas em 🔴, 🟡 e 🟢 -->
# Critérios de gravidade dos alertas

| Nível | Quando usar | O que fazer |
|---|---|---|
| 🔴 Crítico | Contraindicação absoluta ou risco de vida; a combinação ou dose não deveria ser administrada sem revisão | Contato imediato com o prescritor antes da dispensação ou administração |
| 🟡 Moderado | Exige monitorização, ajuste de dose ou de horário | Sugerir ajuste ou monitorização e registrar |
| 🟢 Informativo | Interação menor ou sem relevância clínica significativa | Registrar; não gera ação |

Priorize pelo efeito na conduta, não pela quantidade de pares encontrados. Interação teórica sem impacto no paciente em questão não entra no relatório.
Para cada alerta, a fonte da classificação (Micromedex, Lexicomp ou outra) precisa ser conferida pelo farmacêutico; as bases podem discordar entre si.
$f0_0$, 1),
  ('dados/alta-vigilancia.md', $f0_1$<!-- quando: ao checar medicamentos de alta vigilância -->
# Medicamentos de alta vigilância (lista de apoio)

Classes que costumam constar nas listas de alta vigilância (ISMP): anticoagulantes (varfarina, heparinas, anticoagulantes orais diretos), insulinas, opioides, antineoplásicos, eletrólitos concentrados (cloreto de potássio e de sódio hipertônico), sedativos e bloqueadores neuromusculares injetáveis, hipoglicemiantes orais, metotrexato oral de uso não oncológico e adrenérgicos intravenosos.

Esta lista é de apoio e não é exaustiva. A lista oficial é a do ISMP Brasil ou a da própria instituição; confira a versão vigente. Para cada medicamento de alta vigilância envolvido, diga o que exige dupla checagem (dose, via, concentração, velocidade) e o que monitorar.
$f0_1$, 2),
  ('modelos/intervencao-farmaceutica.md', $f0_2$<!-- quando: ao montar o plano de intervenção farmacêutica -->
# Modelo de intervenção farmacêutica

| Prioridade | Problema (o que está escrito) | Risco | Sugestão ao prescritor | Quem confirma |
|---|---|---|---|---|
| 1 | Par, dose ou duplicidade, com o texto da prescrição | Consequência clínica | Ação sugerida para avaliação | Prescritor |

Ordene por gravidade. Uma linha por problema. Se a informação para decidir não existe (peso, função renal), a primeira ação é solicitá-la.
$f0_2$, 3),
  ('checklist/conferencia-final.md', $f0_3$<!-- quando: antes de enviar o relatório -->
# Conferência final

- [ ] Resumo só com o que está escrito; ilegível marcado.
- [ ] Dados que faltam listados com o que impedem.
- [ ] Cada alerta com par, mecanismo, risco e conduta.
- [ ] Dose conferida só com referência citada pelo nome.
- [ ] Alta vigilância e duplicidades checadas.
- [ ] Referências sem PMID ou DOI de memória.
- [ ] Menu de continuidade com as 5 opções.
$f0_3$, 4)
) AS v(path, content, ord)
WHERE s.slug = 'auditoria-prescricao-sem-dado-inventado'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'auditor-prescricao' AND s.slug = 'auditoria-prescricao-sem-dado-inventado'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'conciliacao-medicamentosa-com-semaforo',
  $n1$Conciliação medicamentosa: comparação por princípio ativo, risco por linha e totais que fecham$n1$,
  $d1$Use ao comparar a lista domiciliar com a prescrição atual: duas listas completas antes de comparar, equivalências por princípio ativo, tipo de discrepância e risco em cada linha, alertas de alta vigilância, medicamentos que não podem ser suspensos de forma abrupta e resumo com totais iguais ao quadro.$d1$,
  $i1$# Conciliação medicamentosa sistemática

Esta skill acompanha o Conciliador Medicamentoso Inteligente. As fases e o formato do agente permanecem.

## Antes de comparar
Só monte o quadro com as **duas listas** (domiciliar e atual). Se faltar uma, ou se faltar dose, frequência ou via de algum medicamento, peça antes. Não complete lacunas.

## Comparação
- Compare por **princípio ativo** (nome genérico, marca, biossimilar, associações fixas), nunca pelo nome comercial. Troca de marca ou de genérico com mesma dose e via é conciliada (🟢) e você registra a equivalência.
- Cada medicamento ocupa **uma linha** do quadro, com o tipo de discrepância (`dados/tipos-de-discrepancia.md`), o risco (🔴🟡🟢) e a ação sugerida.
- Omissão pode ser intencional: a ação é "confirmar com o prescritor se foi intencional", sem presumir erro e sem decidir pela conduta.
- Verifique em toda conciliação os medicamentos de alta vigilância (`dados/alta-vigilancia.md`) e os que não podem ser suspensos de forma abrupta (`dados/nao-suspender-abruptamente.md`), mesmo quando não houver discrepância.

## Legenda
Logo abaixo do quadro, escreva sempre a legenda **Tipos de Discrepância Identificadas** do agente (omissão, adição, dose diferente, substituição, frequência diferente, via diferente), mesmo quando só alguns tipos aparecerem.

## Substituição
Troca de um fármaco por outro da mesma classe ocupa **uma única linha** do quadro (o antigo em "Uso Domiciliar", o novo em "Prescrição Atual"), e não duas linhas (omissão mais adição).

## Resumo
Cada medicamento conta **uma vez**, pelo maior risco que apresenta. Assim, conciliados + atenção + alto risco é igual ao total analisado. Os números do resumo precisam bater com o quadro.

Formulário para prontuário só quando o usuário pedir (`modelos/formulario-conciliacao.md`). Antes de enviar, use `checklist/conferencia-final.md`.
$i1$,
  ARRAY['conciliador-medicamentoso'], 'Clínica', 'draft', 'manual',
  NULL, NULL,
  $a1$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "Quadro Comparativo", "secoes": ["Tipos de Discrepância", "Resumo da Conciliação", "Total de medicamentos analisados", "ALERTAS DE ALTA VIGILÂNCIA", "NÃO Devem ser Suspensos", "Recomendações ao Prescritor"], "message": "A conciliação precisa dos tipos de discrepância, do resumo, dos alertas de alta vigilância, dos medicamentos que não podem ser suspensos de forma abrupta e das recomendações ao prescritor."}, {"type": "regex_proibido", "pattern": "^\\|\\s*\\d+\\s*\\|(?:(?!🔴|🟡|🟢)[^\\n])*$", "flags": "m", "message": "Toda linha do quadro comparativo precisa do risco 🔴, 🟡 ou 🟢."}, {"type": "soma_igual", "quando": "Total de medicamentos analisados", "pattern": "\\((?:🟢|🟡|🔴)\\)\\s*\\|\\s*(\\d+)", "alvo_pattern": "Total de medicamentos analisados\\s*\\|\\s*(\\d+)", "tolerancia": 0, "message": "Os totais do resumo (conciliados, atenção e alto risco) precisam somar o total de medicamentos analisados"}, {"type": "regex_obrigatorio", "quando": "Quadro Comparativo", "pattern": "Detalhar uma discrep", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (detalhar discrepância, interações, formulário, conciliação de alta, revisar após ajustes)."}]$a1$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/tipos-de-discrepancia.md', $f1_0$<!-- quando: ao classificar cada discrepância -->
# Tipos de discrepância

| Tipo | Definição | Pergunta de conferência |
|---|---|---|
| Omissão | Está no uso domiciliar e não na prescrição atual | Foi suspenso de propósito? Existe justificativa? |
| Adição | Está na prescrição e não no uso domiciliar | É novo para a internação ou consulta? Duplica outro? |
| Dose diferente | Mesmo fármaco, dose alterada | A alteração é intencional (ajuste renal, nova indicação)? |
| Substituição | Troca por outro fármaco da mesma classe | A troca é por formulário padrão ou por mudança clínica? |
| Frequência diferente | Posologia alterada | Mudou o horário ou o regime? |
| Via diferente | Mudança de via | A via é compatível com o estado do paciente? |

Troca de marca, genérico ou biossimilar com mesma dose e via não é discrepância clínica: registre como equivalência.
$f1_0$, 1),
  ('dados/nao-suspender-abruptamente.md', $f1_1$<!-- quando: ao checar medicamentos que não podem ser suspensos de forma abrupta -->
# Medicamentos que não devem ser suspensos de forma abrupta

Classes a checar: betabloqueadores, corticoides de uso prolongado, anticonvulsivantes, antidepressivos, benzodiazepínicos, opioides e clonidina.

Se algum deles consta no uso domiciliar e não na prescrição atual, a omissão é 🔴 até o prescritor confirmar que é intencional e que há plano de retirada gradual. Não proponha esquema de desmame de cabeça; encaminhe a decisão ao prescritor, com a bula ou a diretriz do fármaco como fonte.
$f1_1$, 2),
  ('dados/alta-vigilancia.md', $f1_2$<!-- quando: ao checar medicamentos de alta vigilância -->
# Medicamentos de alta vigilância (lista de apoio)

Classes que costumam constar nas listas de alta vigilância (ISMP): anticoagulantes (varfarina, heparinas, anticoagulantes orais diretos), insulinas, opioides, antineoplásicos, eletrólitos concentrados (cloreto de potássio e de sódio hipertônico), sedativos e bloqueadores neuromusculares injetáveis, hipoglicemiantes orais, metotrexato oral de uso não oncológico e adrenérgicos intravenosos.

Esta lista é de apoio e não é exaustiva. A lista oficial é a do ISMP Brasil ou a da própria instituição; confira a versão vigente. Para cada medicamento de alta vigilância envolvido, diga o que exige dupla checagem (dose, via, concentração, velocidade) e o que monitorar.
$f1_2$, 3),
  ('modelos/formulario-conciliacao.md', $f1_3$<!-- quando: ao gerar o formulário de conciliação para o prontuário -->
# Formulário de conciliação

Identificação do paciente, data e responsável pela conciliação. Fonte das informações do uso domiciliar (paciente, familiar, receita, outra).

| Medicamento (princípio ativo) | Uso domiciliar | Conduta na internação ou consulta | Justificativa | Responsável |
|---|---|---|---|---|

Rodapé: quem conferiu, data e hora. Campos sem informação ficam como "não informado".
$f1_3$, 4),
  ('checklist/conferencia-final.md', $f1_4$<!-- quando: antes de enviar a conciliação -->
# Conferência final

- [ ] As duas listas completas antes de comparar.
- [ ] Comparação por princípio ativo; equivalências registradas.
- [ ] Todo medicamento com linha no quadro, tipo de discrepância e risco; substituição em uma linha só.
- [ ] Legenda "Tipos de Discrepância Identificadas" logo abaixo do quadro.
- [ ] Alta vigilância e "não suspender abruptamente" verificados.
- [ ] Totais do resumo iguais ao quadro.
- [ ] Nenhuma decisão clínica tomada pelo modelo.
- [ ] Menu de continuidade com as 5 opções.
$f1_4$, 5)
) AS v(path, content, ord)
WHERE s.slug = 'conciliacao-medicamentosa-com-semaforo'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'conciliador-medicamentoso' AND s.slug = 'conciliacao-medicamentosa-com-semaforo'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'farmacovigilancia-naranjo-e-vigimed',
  $n2$Farmacovigilância: Naranjo calculado por código, gravidade OMS e rascunho sem dado inventado$n2$,
  $d2$Use ao avaliar suspeita de reação adversa a medicamento: coleta dos dados, escala de Naranjo com pontos que somam e categoria coerente, critérios de gravidade da OMS, termo MedDRA sugerido sem código inventado e rascunho de notificação no padrão VigiMed com 'não informado' no lugar de dado ausente.$d2$,
  $i2$# Avaliação de RAM e rascunho de notificação

Esta skill acompanha o Assistente de Farmacovigilância e Notificação. As 3 fases e o formato do agente permanecem.

## Coleta
Se faltar medicamento suspeito, data de início do uso, data de início da reação, evolução ou lista de concomitantes, pergunte. Não preencha por dedução.

## Naranjo
- A pontuação vem de código quando houver `<RESULTADOS_CALCULADOS>`: use os pontos e a categoria **exatamente como vieram**. Sem esse bloco, some você mesmo e confira antes de escrever.
- Pergunta sem dado vale **Desconhecido (0 ponto)**; diga como isso limita a classificação (`dados/naranjo-e-gravidade.md`).
- A soma da coluna "Pontos" é a "Pontuação Total", e a categoria segue as faixas: definida (9 ou mais), provável (5 a 8), possível (1 a 4), duvidosa (0 ou menos).
- Nunca afirme causalidade como certa: a escala dá probabilidade.

## Gravidade e MedDRA
Cada critério da OMS é Sim, Não ou Não informado; basta um Sim para "Grave". Para o MedDRA, sugira o **termo preferido e a classe de órgãos por nome**, como sugestão a confirmar; não escreva código numérico.

## Rascunho da notificação
Use só dados fornecidos. Fabricante, lote, datas e dose que o usuário não informou ficam como **"Não informado"**; não invente. Mantenha o bloco **PRÓXIMOS PASSOS** do agente **exatamente como está** (endereço do VigiMed e prazo de 15 dias para RAM grave); não reescreva nem retire. Se quiser lembrar a conferência da norma vigente da Anvisa, acrescente uma linha **depois** do bloco, nunca no lugar dele (`dados/naranjo-e-gravidade.md`).
Na tabela de medicamentos concomitantes, a coluna **Indicação** só traz o que o usuário informou; sem informação, escreva "Não informada". Não deduza a indicação pelo nome do medicamento.

Antes de enviar, use `checklist/conferencia-final.md`.
$i2$,
  ARRAY['farmacovigilancia'], 'Clínica', 'draft', 'manual',
  ARRAY['calc_naranjo'], NULL,
  $a2$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "Naranjo", "secoes": ["Algoritmo de Causalidade de Naranjo", "Pontuação Total", "Classificação OMS de Gravidade", "MedDRA", "Rascunho de Notificação", "IDENTIFICAÇÃO DO PACIENTE", "MEDICAMENTO SUSPEITO", "REAÇÃO ADVERSA", "MEDICAMENTOS CONCOMITANTES", "CAUSALIDADE", "VigiMed"], "message": "A avaliação precisa do Naranjo, da gravidade OMS, do MedDRA e do rascunho de notificação com as 5 partes."}, {"type": "regex_obrigatorio", "quando": "Algoritmo de Causalidade", "pattern": "^\\|\\s*10\\s*\\|", "flags": "im", "message": "O Naranjo precisa das 10 perguntas."}, {"type": "soma_igual", "quando": "Algoritmo de Causalidade", "pattern": "^\\|\\s*(?:[1-9]|10)\\s*\\|[^\\n]*\\|\\s*([+-]?\\d+)\\s*\\|\\s*$", "flags": "im", "alvo_pattern": "Pontua[çc][ãa]o Total:?\\**\\s*([+-]?\\d+)", "tolerancia": 0, "message": "A pontuação total do Naranjo precisa ser a soma da coluna Pontos"}, {"type": "regex_proibido", "pattern": "Pontua[çc][ãa]o Total:?\\**\\s*(?:9|[1-9]\\d)\\b[\\s\\S]{0,80}?Classifica[çc][ãa]o:?\\**\\s*(?:Prov[áa]vel|Poss[íi]vel|Duvidosa)", "flags": "i", "message": "Com 9 pontos ou mais, a categoria do Naranjo é Definida."}, {"type": "regex_proibido", "pattern": "Pontua[çc][ãa]o Total:?\\**\\s*[5-8]\\b[\\s\\S]{0,80}?Classifica[çc][ãa]o:?\\**\\s*(?:Definida|Poss[íi]vel|Duvidosa)", "flags": "i", "message": "Com 5 a 8 pontos, a categoria do Naranjo é Provável."}, {"type": "regex_proibido", "pattern": "Pontua[çc][ãa]o Total:?\\**\\s*[1-4]\\b[\\s\\S]{0,80}?Classifica[çc][ãa]o:?\\**\\s*(?:Definida|Prov[áa]vel|Duvidosa)", "flags": "i", "message": "Com 1 a 4 pontos, a categoria do Naranjo é Possível."}, {"type": "regex_proibido", "pattern": "Pontua[çc][ãa]o Total:?\\**\\s*(?:0|-\\d+)\\b[\\s\\S]{0,80}?Classifica[çc][ãa]o:?\\**\\s*(?:Definida|Prov[áa]vel|Poss[íi]vel)", "flags": "i", "message": "Com 0 ponto ou menos, a categoria do Naranjo é Duvidosa."}, {"type": "regex_proibido", "pattern": "MedDRA[^\\n]*\\b\\d{8}\\b", "message": "Não escreva código numérico do MedDRA: sugira só o termo preferido e a classe de órgãos, a confirmar."}, {"type": "regex_proibido", "pattern": "\\b(?:certamente|comprovadamente|sem d[úu]vida)\\b[^\\n]{0,40}(?:causou|causada|provocou|provocada)", "flags": "i", "message": "Não afirme causalidade como certa: o Naranjo dá probabilidade."}, {"type": "numeros_da_origem", "inicio": "IDENTIFICA[ÇC][ÃA]O DO PACIENTE[^\\n]*", "fim": "CAUSALIDADE", "min_digitos": 2, "message": "O rascunho traz número (idade, dose, lote, data) que o usuário não informou; use 'Não informado'"}, {"type": "regex_obrigatorio", "quando": "Rascunho de Notifica", "pattern": "15 dias", "message": "Mantenha o texto de próximos passos do agente, com o prazo de 15 dias para RAM grave."}, {"type": "regex_obrigatorio", "quando": "Rascunho de Notifica", "pattern": "Avaliar outra suspeita", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (outra suspeita, mecanismo, frequência na literatura, manejo, relatório para a comissão)."}]$a2$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/naranjo-e-gravidade.md', $f2_0$<!-- quando: ao interpretar a pontuação de Naranjo, a gravidade ou os prazos de notificação -->
# Naranjo e gravidade

| Pontuação | Categoria |
|---|---|
| 9 ou mais | Definida |
| 5 a 8 | Provável |
| 1 a 4 | Possível |
| 0 ou menos | Duvidosa |

Cada resposta "Desconhecido" soma 0. Isso tende a empurrar o caso para uma categoria menor; diga quais perguntas, se respondidas, poderiam mudar a classificação (reexposição, nível sérico, causa alternativa, evidência objetiva).

Critérios de gravidade (OMS): óbito, risco de vida, hospitalização ou prolongamento, incapacidade persistente, anomalia congênita e evento clinicamente significativo. Um critério presente basta para classificar como grave.

Notificação: o VigiMed é o sistema da Anvisa. Mantenha o texto de próximos passos do agente, com o prazo de 15 dias para RAM grave. Quem tem obrigação legal de notificar e o prazo de cada caso estão na norma vigente da Anvisa: se houver dúvida, sinalize numa linha à parte que a norma deve ser conferida, sem alterar o texto do agente.
$f2_0$, 1),
  ('modelos/rascunho-vigimed.md', $f2_1$<!-- quando: ao montar o rascunho de notificação -->
# Campos do rascunho

Paciente (iniciais, idade ou data de nascimento, sexo, peso), medicamento suspeito (nome, fabricante, lote, dose, via, frequência, início e término, indicação), reação (descrição, início, término, evolução, gravidade, critérios), concomitantes e causalidade (algoritmo, pontuação, categoria).

Campo sem dado informado: "Não informado". Não use data, lote ou fabricante provável. Os campos do VigiMed podem ser alterados pela Anvisa; confira o formulário vigente.
$f2_1$, 2),
  ('checklist/conferencia-final.md', $f2_2$<!-- quando: antes de enviar a avaliação -->
# Conferência final

- [ ] Dados mínimos coletados; nada preenchido por dedução.
- [ ] Naranjo com 10 perguntas, pontos que somam e categoria coerente.
- [ ] Desconhecidos explicados.
- [ ] Gravidade OMS por critério.
- [ ] MedDRA só como termo sugerido, sem código.
- [ ] Rascunho com "Não informado" onde faltou dado.
- [ ] Bloco PRÓXIMOS PASSOS idêntico ao do agente (com o prazo de 15 dias).
- [ ] Indicação dos concomitantes só se informada; senão "Não informada".
- [ ] Menu de continuidade com as 5 opções.
$f2_2$, 3)
) AS v(path, content, ord)
WHERE s.slug = 'farmacovigilancia-naranjo-e-vigimed'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'farmacovigilancia' AND s.slug = 'farmacovigilancia-naranjo-e-vigimed'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'risco-cardiovascular-e-interacoes-sem-dado-assumido',
  $n3$Risco cardiovascular e interações: nenhum valor assumido, classe de risco coerente e alertas priorizados$n3$,
  $d3$Use ao estratificar risco cardiovascular em 10 anos e analisar interações de uma prescrição: calcular só com as variáveis informadas, mostrar os dados usados, classificar o risco pelas faixas do agente, priorizar interações que mudam conduta e manter linguagem técnica sem alarme.$d3$,
  $i3$# Risco cardiovascular e interações, sem dado assumido

Esta skill acompanha o Co-Piloto de Decisão Clínica em Cardiologia Preventiva. As etapas e o relatório do agente permanecem.

## Dados e risco
- Variáveis obrigatórias: idade, sexo, PAS, colesterol total, HDL, diabetes e tabagismo. Se **qualquer uma** faltar, não calcule: escreva "Risco não calculado" e liste o que falta.
- Equações como a das Pooled Cohort também usam o tratamento anti-hipertensivo e, em alguns modelos, raça ou etnia. Se o modelo escolhido exigir uma variável não informada, peça-a ou diga que a estimativa é aproximada.
- Quando calcular, informe o **modelo usado** (ASCVD/Pooled Cohort, Framingham ou outro) e os **dados usados** ("Dados usados: idade X, sexo...") com os valores recebidos. O percentual é estimativa; não finja precisão.
- Classe pelo percentual, como no agente: menos de 5% baixo, de 5% a 19,9% intermediário, 20% ou mais alto (`dados/categorias-de-risco.md`).
- Não assuma valor laboratorial, tratamento ou comorbidade que o usuário não citou.

## Interações
- Antes de filtrar, percorra **todos os pares** da prescrição, com atenção especial a anticoagulante e antiagregante (sangramento e metabolismo) e a estatina com inibidor de CYP3A4. Os pares de `dados/vias-metabolicas-e-qt.md` que aparecerem **entram sempre** no relatório; omitir uma interação grave é pior que incluir uma moderada.
- Depois de percorrer todos, priorize o que altera conduta; interação teórica sem impacto não entra. Cada alerta com fármacos, mecanismo (1 linha), risco e conduta sugerida.
- Use o mecanismo (via metabólica, QT, sangramento, hipercalemia, miopatia) como justificativa e peça confirmação em base de interações para a gravidade. Não afirme gravidade de memória quando houver dúvida: diga "confirmar em Micromedex ou Lexicomp".
- Sem interação relevante: "Nenhuma interação clinicamente relevante identificada."
- Sem alarme e sem interromper tratamento de forma abrupta sem justificar risco e benefício; a decisão é do clínico.

Antes de enviar, use `checklist/conferencia-final.md`.
$i3$,
  ARRAY['interacoes-cardiovascular'], 'Clínica', 'draft', 'manual',
  NULL, NULL,
  $a3$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "RELAT[ÓO]RIO DE INTERVEN[ÇC][ÃA]O CL[ÍI]NICA", "secoes": ["ESTRATIFICAÇÃO DE RISCO", "Risco estimado em 10 anos", "Classificação", "MATRIZ DE ALERTAS DE INTERAÇÃO", "ANÁLISE DE POLIFARMÁCIA", "CONSOLIDADO", "Agora posso te ajudar com"], "message": "O relatório precisa de estratificação de risco, matriz de alertas, polifarmácia, plano de ação e menu de continuidade."}, {"type": "regex_obrigatorio", "quando": "RELAT[ÓO]RIO DE INTERVEN[ÇC][ÃA]O CL[ÍI]NICA", "pattern": "Risco estimado em 10 anos:?[\\s*]*(?:~|≈|aprox\\w*\\s*)?\\d|n[ãa]o calculado|n[ãa]o foi poss[íi]vel calcular", "flags": "i", "message": "Informe o risco em 10 anos ou escreva 'Risco não calculado' com as variáveis que faltam."}, {"type": "regex_obrigatorio", "quando": "Risco estimado em 10 anos:?[\\s*]*(?:~|≈)?\\d", "pattern": "ASCVD|Pooled Cohort|Framingham|Globo|SCORE", "flags": "i", "message": "Diga qual modelo de risco foi usado (ASCVD/Pooled Cohort, Framingham ou outro)."}, {"type": "regex_obrigatorio", "quando": "Risco estimado em 10 anos:?[\\s*]*(?:~|≈)?\\d", "pattern": "Dados usados|Dados considerados", "flags": "i", "message": "Liste os dados usados no cálculo (idade, sexo, PAS, colesterol total, HDL, diabetes e tabagismo)."}, {"type": "regex_proibido", "pattern": "Risco estimado em 10 anos:?[\\s*]*(?:~|≈)?[0-4](?:[.,]\\d+)?\\s*%[\\s\\S]{0,80}?Classifica[çc][ãa]o:?[\\s*]*(?:Intermedi[áa]rio|Alto)", "flags": "i", "message": "Risco abaixo de 5% é classe Baixo."}, {"type": "regex_proibido", "pattern": "Risco estimado em 10 anos:?[\\s*]*(?:~|≈)?(?:[5-9]|1\\d)(?:[.,]\\d+)?\\s*%[\\s\\S]{0,80}?Classifica[çc][ãa]o:?[\\s*]*(?:Baixo|Alto)", "flags": "i", "message": "Risco de 5% a 19,9% é classe Intermediário."}, {"type": "regex_proibido", "pattern": "Risco estimado em 10 anos:?[\\s*]*(?:~|≈)?(?:[2-9]\\d|\\d{3})(?:[.,]\\d+)?\\s*%[\\s\\S]{0,80}?Classifica[çc][ãa]o:?[\\s*]*(?:Baixo|Intermedi[áa]rio)", "flags": "i", "message": "Risco de 20% ou mais é classe Alto."}, {"type": "numeros_da_origem", "inicio": "ESTRATIFICA[ÇC][ÃA]O DE RISCO[^\\n]*", "fim": "MATRIZ DE ALERTAS", "somente": "(?:PAS|HDL|colesterol total|idade)\\s*[:=]?\\s*\\d+", "min_digitos": 2, "message": "A estratificação usa valor (idade, PAS, colesterol ou HDL) que o usuário não informou"}]$a3$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/categorias-de-risco.md', $f3_0$<!-- quando: ao classificar o risco estimado e ao sinalizar estatina -->
# Categorias de risco em 10 anos (como no agente)

| Risco estimado | Classe |
|---|---|
| menos de 5% | Baixo |
| 5% a 19,9% | Intermediário |
| 20% ou mais | Alto |

Risco de 7,5% ou mais: sinalize que pode haver indicação de estatina segundo diretrizes gerais, sem prescrever. Pontos de corte e equações mudam entre diretrizes (brasileira, americana, europeia); diga qual foi usada e peça que o clínico confira a vigente. Fatores que a equação não captura (história familiar, escore de cálcio, doença renal crônica) podem justificar reclassificação, a critério clínico.
$f3_0$, 1),
  ('dados/vias-metabolicas-e-qt.md', $f3_1$<!-- quando: ao analisar vias metabólicas, QT, sangramento e outros mecanismos -->
# Mecanismos a checar (lista de apoio, não exaustiva)

- **CYP3A4:** inibidores fortes (claritromicina, itraconazol, cetoconazol, ritonavir) aumentam substratos como sinvastatina e lovastatina; indutores (rifampicina, carbamazepina, fenitoína) reduzem níveis.
- **CYP2D6:** paroxetina, fluoxetina e bupropiona inibem; afetam, por exemplo, metoprolol e carvedilol.
- **QT:** associar fármacos que prolongam o QT (certos antiarrítmicos, macrolídeos, antipsicóticos, ondansetrona) soma risco, sobretudo com hipocalemia.
- **Sangramento:** anticoagulante com antiagregante ou AINE.
- **Hipercalemia:** IECA ou BRA com diurético poupador de potássio e suplemento de potássio, ou doença renal.
- **Miopatia:** estatina com fibrato ou inibidor forte de CYP3A4.

## Pares que costumam mudar conduta (sempre relatar quando presentes; confirmar gravidade na base)
- Varfarina com macrolídeo (claritromicina, eritromicina), azólico, AINE ou antiagregante: aumento do INR e do risco de sangramento.
- Sinvastatina ou lovastatina com claritromicina, itraconazol, cetoconazol ou ritonavir: risco de miopatia e rabdomiólise; costuma ser contraindicada.
- Sinvastatina com anlodipino, diltiazem ou verapamil: limite de dose da sinvastatina; confirmar o valor na bula.
- IECA ou BRA com diurético poupador de potássio, suplemento de potássio ou AINE: hipercalemia e piora da função renal.
- Dois ou mais fármacos que prolongam o QT.

Esta lista orienta o raciocínio. A gravidade e a conduta de cada par devem ser conferidas em base de interações (Micromedex, Lexicomp ou equivalente) e na bula.
$f3_1$, 2),
  ('modelos/relatorio-de-intervencao.md', $f3_2$<!-- quando: ao montar o relatório de intervenção clínica -->
# Estrutura do relatório

1. Estratificação de risco: risco estimado em 10 anos, classe, modelo e dados usados, interpretação em 2 a 3 linhas.
2. Matriz de alertas (🔴 grave, 🟡 moderado): fármacos, mecanismo, risco, conduta sugerida.
3. Polifarmácia: número de medicamentos (5 ou mais caracteriza) e o que simplificar a critério do clínico.
4. Plano de ação consolidado: ações priorizadas, com dado que falta e o responsável.
$f3_2$, 3),
  ('checklist/conferencia-final.md', $f3_3$<!-- quando: antes de enviar o relatório -->
# Conferência final

- [ ] As 7 variáveis presentes ou "Risco não calculado" com o que falta.
- [ ] Modelo e dados usados informados.
- [ ] Classe de risco coerente com o percentual.
- [ ] Nenhum exame, tratamento ou doença assumido.
- [ ] Todos os pares percorridos; anticoagulante, antiagregante e estatina com inibidor de CYP3A4 checados.
- [ ] Alertas só dos que mudam conduta; gravidade a confirmar em base.
- [ ] Linguagem técnica e sem alarme.
- [ ] Menu de continuidade com as 5 opções.
$f3_3$, 4)
) AS v(path, content, ord)
WHERE s.slug = 'risco-cardiovascular-e-interacoes-sem-dado-assumido'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'interacoes-cardiovascular' AND s.slug = 'risco-cardiovascular-e-interacoes-sem-dado-assumido'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'guia-paciente-cronico-sem-alterar-prescricao',
  $n4$Guia do paciente crônico: linguagem simples, prescrição intacta e sinais de alerta sem alarme$n4$,
  $d4$Use ao transformar diagnóstico e prescrição em material para o paciente: tabela de rotina só com o que foi prescrito, explicações com analogias que não distorcem, efeitos esperados e sinais de alerta sem alarmismo, sem trocar nem ajustar medicamento, dose esquecida sem regra inventada e versão pronta para WhatsApp.$d4$,
  $i4$# Guia do paciente crônico

Esta skill acompanha o Educador e Tradutor Clínico para Doenças Crônicas. As 6 partes do guia e o formato do agente permanecem.

## A prescrição é intocável
- Dose, horário, via e relação com refeição entram **exatamente como o profissional informou**. Se algo não foi informado (horário, jejum), escreva "conforme a orientação do seu profissional" em vez de decidir.
- Nunca sugira trocar, somar, aumentar ou reduzir medicamento. Se perceber um problema (duplicidade, dose atípica), avise **o profissional** no fim da resposta, fora do guia do paciente.
- Medicamento que não está na prescrição não entra na tabela.

## Texto para o paciente
- Frases curtas; todo termo técnico explicado na primeira vez; analogia simples que não distorce o mecanismo (`dados/linguagem-simples.md`).
- Efeitos esperados e sinais de alerta devem ser os conhecidos do medicamento e da condição; o que não for confiável, mande consultar a bula e o profissional. Sinais de alerta em tom calmo, dizendo o que fazer, sem ameaça.
- **Dose esquecida:** a regra muda por medicamento. Escreva "siga a orientação da bula ou do seu profissional; não tome dose em dobro por conta própria" e não invente intervalos (`dados/dose-esquecida-e-alertas.md`).
- Para WhatsApp: divisores simples e poucos emojis.

## Cronograma
A tabela da rotina tem sempre as três linhas do agente: **Manhã, Almoço e Noite**. Horário sem medicamento recebe "Nenhum medicamento neste horário". Não crie horário que a prescrição não indicou para algum medicamento.

## Personalização
Doença metabólica: inclua uma seção curta de alimentação com orientações gerais (por exemplo, reduzir sal e açúcar, fracionar refeições, preferir alimentos naturais), sem quantidades nem dieta prescrita, e diga que o plano alimentar é definido com o profissional; neurodegenerativa: orientação ao cuidador; injetável: como aplicar (só com o que o profissional disse); vários medicamentos: organize por horário e por cor.

Antes de enviar, use `checklist/conferencia-final.md`.
$i4$,
  ARRAY['educador-cronicas'], 'Clínica', 'draft', 'manual',
  NULL, NULL,
  $a4$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "GUIA PERSONALIZADO", "secoes": ["ENTENDENDO SUA CONDIÇÃO", "SUA ROTINA DE MEDICAÇÃO", "O QUE VOCÊ PODE SENTIR", "O QUE VOCÊ NÃO DEVE FAZER", "SINAIS DE ALERTA", "MENSAGEM FINAL", "Agora posso te ajudar com"], "message": "O guia precisa das 6 partes e do menu de continuidade."}, {"type": "secoes_obrigatorias", "quando": "SUA ROTINA DE MEDICA[ÇC][ÃA]O", "secoes": ["Manhã", "Almoço", "Noite"], "message": "A tabela da rotina precisa das três linhas: Manhã, Almoço e Noite (horário sem medicamento fica como 'Nenhum medicamento neste horário')."}, {"type": "numeros_da_origem", "inicio": "SUA ROTINA DE MEDICA[ÇC][ÃA]O[^\\n]*", "fim": "O QUE VOC[ÊE] PODE SENTIR", "min_digitos": 2, "message": "A rotina de medicação traz dose ou número que não está na prescrição informada"}, {"type": "regex_proibido", "pattern": "\\b(?:troque o medicamento|substitua o medicamento|aumente a dose|diminua a dose|reduza a dose|tome (?:duas|2) doses)\\b", "flags": "i", "message": "Não sugira trocar, aumentar ou reduzir medicamento: o guia só traduz a prescrição do profissional."}, {"type": "regex_proibido", "pattern": "\\b(?:vai morrer|morte certa|voc[êe] pode morrer)\\b", "flags": "i", "message": "Evite linguagem alarmista; diga calmamente o que fazer e quando procurar atendimento."}, {"type": "regex_proibido", "pattern": "\\b(?:garante|garantimos|garantido|milagre|milagroso|cura definitiva)\\b", "flags": "i", "message": "Não prometa cura nem resultado garantido."}, {"type": "max_ocorrencias", "pattern": "\\p{Extended_Pictographic}", "flags": "gu", "max": 20, "message": "Há emojis demais; mantenha o tom profissional com poucos emojis."}]$a4$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/linguagem-simples.md', $f4_0$<!-- quando: ao escrever o texto para o paciente -->
# Linguagem simples

- Frases de até 20 palavras; uma ideia por frase; voz ativa.
- Termo técnico entra com a explicação ao lado na primeira vez ("hipertensão, a pressão alta").
- Analogia: use quando ajudar, mas só se for fiel. Exemplo ruim: "o remédio limpa as artérias" (falso para anti-hipertensivos). Prefira explicar o efeito prático.
- Números como a prescrição trouxe: "1 comprimido de 50 mg".
- Tom acolhedor; nada de ameaça ("você pode morrer"). Diga o que fazer, não só o que evitar.
$f4_0$, 1),
  ('dados/dose-esquecida-e-alertas.md', $f4_1$<!-- quando: ao escrever dose esquecida, o que não fazer e sinais de alerta -->
# Dose esquecida, o que não fazer e sinais de alerta

- **Dose esquecida:** não existe regra única. Oriente a seguir a bula ou o profissional, e a nunca dobrar a dose por conta própria.
- **Não interromper por conta própria:** vale para qualquer tratamento crônico; fale com o profissional antes de parar ou mudar.
- **Álcool, outros remédios e fitoterápicos:** só cite o que for relevante para o medicamento prescrito, com base na bula; senão, peça que pergunte ao profissional antes de associar.
- **Sinais de alerta gerais** (procurar atendimento): falta de ar, dor no peito, desmaio, convulsão, inchaço de rosto ou lábios, sangramento que não para, confusão repentina. Acrescente os específicos da bula do medicamento e da condição.
$f4_1$, 2),
  ('modelos/cronograma-de-medicacao.md', $f4_2$<!-- quando: ao montar a rotina de medicação -->
# Cronograma

| Horário | Medicamento | Dose | Como tomar | Com refeição? |
|---|---|---|---|---|
| Manhã | só o que foi prescrito | como prescrito | como prescrito | conforme orientação |
| Almoço | | | | |
| Noite | | | | |

As três linhas (Manhã, Almoço e Noite) aparecem sempre, como pede o agente. Horário sem medicamento: "Nenhum medicamento neste horário". Não crie horário que a prescrição não indicou para um medicamento.
$f4_2$, 3),
  ('checklist/conferencia-final.md', $f4_3$<!-- quando: antes de enviar o guia -->
# Conferência final

- [ ] Tabela com Manhã, Almoço e Noite, só com os medicamentos, doses e horários da prescrição.
- [ ] Condição metabólica com orientação alimentar geral.
- [ ] Nenhuma troca, soma ou ajuste de medicamento sugerido ao paciente.
- [ ] Termos técnicos explicados; analogias fiéis.
- [ ] Sinais de alerta calmos; sem alarmismo.
- [ ] Dose esquecida sem regra inventada.
- [ ] Versão WhatsApp com poucos emojis.
- [ ] Menu de continuidade com as 5 opções.
$f4_3$, 4)
) AS v(path, content, ord)
WHERE s.slug = 'guia-paciente-cronico-sem-alterar-prescricao'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'educador-cronicas' AND s.slug = 'guia-paciente-cronico-sem-alterar-prescricao'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'fact-check-saude-veredito-e-fonte',
  $n5$Fact-check de saúde: veredito entre as 4 classes, base científica sem citação inventada e roteiro de 60 s$n5$,
  $d5$Use ao analisar mitos e alegações de saúde: um veredito (falso, meia-verdade, verdadeiro ou contexto necessário), a alegação como foi dita, explicação, base científica pelo tipo de evidência e diretriz sem PMID ou DOI inventado, números marcados para verificação, falácia identificada e roteiro de 60 segundos que cabe no tempo.$d5$,
  $i5$# Fact-check de saúde com fonte honesta

Esta skill acompanha o Desmistificador Científico e Fact-Checker de Saúde. O formato do kit e as 4 classes do agente permanecem.

## Veredito
Escolha **uma** classe (❌ FALSO, ⚠️ MEIA-VERDADE, ✅ VERDADEIRO ou 🔎 CONTEXTO NECESSÁRIO) pelos critérios de `dados/criterios-de-veredito.md`. Descreva a alegação **como foi dita**, sem reforçar a versão errada.

## Base científica
- Diga o tipo de evidência (revisão sistemática, ensaio clínico randomizado, diretriz, bula, estudo observacional, estudo em células ou animais) e o órgão ou diretriz **pelo nome**.
- **Não cite PMID, DOI, número de participantes, autor e ano de memória.** Quem usar o kit abre a fonte e confere.
- Percentual, dose ou número de estudo só com **(verificar)** na mesma linha. Se a evidência é fraca ou mista, diga isso em vez de forçar um veredito.
- Termine a base com a orientação de conferir as fontes antes de publicar.

## Falácia e roteiro
- Nomeie a falácia (`dados/falacias-comuns.md`) e explique em uma frase como ela aparece na alegação.
- Roteiro de 60 s: até 170 palavras faladas, com gancho, correção e fecho. Sem promessa de cura, sem diagnóstico e sem indicar dose ao público leigo.
- Ideia visual específica ao conteúdo, sem imagem de marca ou pessoa real.

Antes de enviar, use `checklist/conferencia-final.md`.
$i5$,
  ARRAY['fact-checker'], 'Clínica', 'draft', 'manual',
  NULL, NULL,
  $a5$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "KIT DE REFUTA[ÇC][ÃA]O", "secoes": ["VEREDITO", "O QUE ESTÃO DIZENDO", "POR QUE ESTÁ ERRADO", "BASE CIENTÍFICA", "ROTEIRO", "IDEIA VISUAL", "FALÁCIA"], "message": "O kit precisa de veredito, alegação, explicação, base científica, roteiro, ideia visual e falácia."}, {"type": "regex_obrigatorio", "quando": "KIT DE REFUTA[ÇC][ÃA]O", "pattern": "FALSO|MEIA-VERDADE|VERDADEIRO|CONTEXTO NECESS", "message": "O veredito precisa ser uma das 4 classes (falso, meia-verdade, verdadeiro ou contexto necessário)."}, {"type": "regex_proibido", "pattern": "\\bPMID\\s*:?\\s*\\d+|\\bdoi\\s*:?\\s*10\\.\\d{4,}", "flags": "i", "message": "Não cite PMID nem DOI: você não consegue confirmá-los. Cite a base ou a diretriz pelo nome e o que consultar, e peça que o profissional confira na fonte."}, {"type": "regex_proibido", "pattern": "\\d+(?:[.,]\\d+)?\\s*(?:%|(?:mg|mcg|µg|UI)\\b)(?![^\\n]*verif)", "flags": "i", "quando": "KIT DE REFUTA[ÇC][ÃA]O", "message": "Todo percentual ou dose citado precisa estar marcado na mesma linha com '(verificar)'; sem fonte do usuário, use linguagem qualitativa"}, {"type": "regex_obrigatorio", "quando": "KIT DE REFUTA[ÇC][ÃA]O", "pattern": "verif|confira|conferir", "flags": "i", "message": "Peça que quem for publicar confira as fontes citadas."}, {"type": "limite_por_bloco", "separador": "ROTEIRO\\s*(?:DE\\s*)?60\\s*s[^\\n]*\\n", "ate": "IDEIA VISUAL", "max_palavras": 200, "message": "O roteiro de 60 segundos passa do que cabe na fala (cerca de 170 palavras)"}, {"type": "regex_proibido", "pattern": "\\b(?:garante|garantimos|garantido|milagre|milagroso|cura definitiva)\\b|100\\s*%\\s*(?:seguro|eficaz|natural)", "message": "Não prometa resultado nem cura; use linguagem moderada."}, {"type": "regex_obrigatorio", "quando": "KIT DE REFUTA[ÇC][ÃA]O", "pattern": "Roteiro YouTube longo|Sequ[êe]ncia de 5 mitos|Headline pol[êe]mica", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (roteiro longo, versão 30 s, outro público, sequência de 5 mitos, headline para Reels)."}]$a5$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/criterios-de-veredito.md', $f5_0$<!-- quando: ao escolher o veredito -->
# Critérios de veredito

| Classe | Quando usar |
|---|---|
| ❌ FALSO | A evidência disponível contradiz a alegação. |
| ⚠️ MEIA-VERDADE | Tem parte correta e parte exagerada, simplificada ou fora de contexto. |
| ✅ VERDADEIRO | A evidência sustenta a alegação nas condições descritas. |
| 🔎 CONTEXTO NECESSÁRIO | Depende de dose, população, condição ou prazo que a alegação não informa. |

Evidência insuficiente não vira "falso": use 🔎 e diga o que falta saber. Estudo em animais ou células não sustenta recomendação para pessoas.
$f5_0$, 1),
  ('dados/falacias-comuns.md', $f5_1$<!-- quando: ao nomear a falácia da alegação -->
# Falácias comuns em saúde

Apelo à natureza ("é natural, logo é seguro"); anedota no lugar de dado; correlação tomada como causa; apelo à autoridade sem evidência; falso dilema; seleção de resultados favoráveis; espantalho; extrapolação de estudo em células ou animais; confusão entre risco relativo e absoluto; "sempre foi usado".
$f5_1$, 2),
  ('modelos/roteiro-60s.md', $f5_2$<!-- quando: ao escrever o roteiro de 60 segundos -->
# Roteiro de 60 segundos

Gancho (0 a 5 s): a alegação como o público a conhece. Correção (5 a 40 s): o que a evidência mostra, em 2 ou 3 ideias. Fecho (40 a 60 s): o que fazer de forma segura e onde conferir. Cerca de 2 a 3 palavras por segundo: até 170 palavras faladas.
$f5_2$, 3),
  ('checklist/conferencia-final.md', $f5_3$<!-- quando: antes de enviar o kit -->
# Conferência final

- [ ] Um veredito, entre as 4 classes.
- [ ] Alegação descrita como foi dita.
- [ ] Base científica por tipo de evidência e diretriz, sem PMID, DOI ou autor de memória.
- [ ] Números com (verificar).
- [ ] Falácia nomeada.
- [ ] Roteiro de 60 s com até 170 palavras.
- [ ] Menu de continuidade com as 5 opções.
$f5_3$, 4)
) AS v(path, content, ord)
WHERE s.slug = 'fact-check-saude-veredito-e-fonte'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'fact-checker' AND s.slug = 'fact-check-saude-veredito-e-fonte'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;
