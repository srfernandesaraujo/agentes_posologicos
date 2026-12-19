-- Ajustes das skills clinicas do lote 9 apos A/B: conciliador (legenda e substituicao em uma linha), farmacovigilancia (proximos passos fixos e indicacao nao inferida), educador (Manha/Almoco/Noite e alimentacao). Idempotente.

UPDATE public.library_skills SET instructions_md = $i1$# Conciliação medicamentosa sistemática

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
$i1$ WHERE slug = 'conciliacao-medicamentosa-com-semaforo';

UPDATE public.library_skills SET instructions_md = $i2$# Avaliação de RAM e rascunho de notificação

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
$i2$ WHERE slug = 'farmacovigilancia-naranjo-e-vigimed';

UPDATE public.library_skills SET instructions_md = $i4$# Guia do paciente crônico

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
$i4$ WHERE slug = 'guia-paciente-cronico-sem-alterar-prescricao';

UPDATE public.library_skill_files SET content = $f1_4$<!-- quando: antes de enviar a conciliação -->
# Conferência final

- [ ] As duas listas completas antes de comparar.
- [ ] Comparação por princípio ativo; equivalências registradas.
- [ ] Todo medicamento com linha no quadro, tipo de discrepância e risco; substituição em uma linha só.
- [ ] Legenda "Tipos de Discrepância Identificadas" logo abaixo do quadro.
- [ ] Alta vigilância e "não suspender abruptamente" verificados.
- [ ] Totais do resumo iguais ao quadro.
- [ ] Nenhuma decisão clínica tomada pelo modelo.
- [ ] Menu de continuidade com as 5 opções.
$f1_4$ WHERE path = 'checklist/conferencia-final.md' AND skill_id = (SELECT id FROM public.library_skills WHERE slug = 'conciliacao-medicamentosa-com-semaforo');

UPDATE public.library_skill_files SET content = $f2_0$<!-- quando: ao interpretar a pontuação de Naranjo, a gravidade ou os prazos de notificação -->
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
$f2_0$ WHERE path = 'dados/naranjo-e-gravidade.md' AND skill_id = (SELECT id FROM public.library_skills WHERE slug = 'farmacovigilancia-naranjo-e-vigimed');

UPDATE public.library_skill_files SET content = $f2_2$<!-- quando: antes de enviar a avaliação -->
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
$f2_2$ WHERE path = 'checklist/conferencia-final.md' AND skill_id = (SELECT id FROM public.library_skills WHERE slug = 'farmacovigilancia-naranjo-e-vigimed');

UPDATE public.library_skill_files SET content = $f4_2$<!-- quando: ao montar a rotina de medicação -->
# Cronograma

| Horário | Medicamento | Dose | Como tomar | Com refeição? |
|---|---|---|---|---|
| Manhã | só o que foi prescrito | como prescrito | como prescrito | conforme orientação |
| Almoço | | | | |
| Noite | | | | |

As três linhas (Manhã, Almoço e Noite) aparecem sempre, como pede o agente. Horário sem medicamento: "Nenhum medicamento neste horário". Não crie horário que a prescrição não indicou para um medicamento.
$f4_2$ WHERE path = 'modelos/cronograma-de-medicacao.md' AND skill_id = (SELECT id FROM public.library_skills WHERE slug = 'guia-paciente-cronico-sem-alterar-prescricao');

UPDATE public.library_skill_files SET content = $f4_3$<!-- quando: antes de enviar o guia -->
# Conferência final

- [ ] Tabela com Manhã, Almoço e Noite, só com os medicamentos, doses e horários da prescrição.
- [ ] Condição metabólica com orientação alimentar geral.
- [ ] Nenhuma troca, soma ou ajuste de medicamento sugerido ao paciente.
- [ ] Termos técnicos explicados; analogias fiéis.
- [ ] Sinais de alerta calmos; sem alarmismo.
- [ ] Dose esquecida sem regra inventada.
- [ ] Versão WhatsApp com poucos emojis.
- [ ] Menu de continuidade com as 5 opções.
$f4_3$ WHERE path = 'checklist/conferencia-final.md' AND skill_id = (SELECT id FROM public.library_skills WHERE slug = 'guia-paciente-cronico-sem-alterar-prescricao');

UPDATE public.library_skills SET asserts = asserts || $aa$[{"type": "regex_obrigatorio", "quando": "Rascunho de Notifica", "pattern": "15 dias", "message": "Mantenha o texto de próximos passos do agente, com o prazo de 15 dias para RAM grave."}]$aa$::jsonb WHERE slug = 'farmacovigilancia-naranjo-e-vigimed' AND asserts::text NOT LIKE '%15 dias%';

UPDATE public.library_skills SET asserts = asserts || $ab$[{"type": "secoes_obrigatorias", "quando": "SUA ROTINA DE MEDICA[ÇC][ÃA]O", "secoes": ["Manhã", "Almoço", "Noite"], "message": "A tabela da rotina precisa das três linhas: Manhã, Almoço e Noite (horário sem medicamento fica como 'Nenhum medicamento neste horário')."}]$ab$::jsonb WHERE slug = 'guia-paciente-cronico-sem-alterar-prescricao' AND asserts::text NOT LIKE '%Almoço%';
