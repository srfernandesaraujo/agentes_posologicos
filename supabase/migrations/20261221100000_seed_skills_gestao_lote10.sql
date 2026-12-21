-- Skill do lote 10 (gestao): Gerador de POP/SOP.
-- Rascunho (aprove no Admin > Skills), vinculada como "sempre ligada". A lista de normas de apoio e minha e precisa de revisao antes de aprovar. Idempotente por slug.

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'pop-sop-completo-sem-norma-inventada',
  $n0$POP/SOP completo: 12 seções, controle de versão e normas só as que existem$n0$,
  $d0$Use ao gerar um Procedimento Operacional Padrão (farmácia comunitária, hospitalar ou indústria): cabeçalho com código e controle de versão, as 12 seções do corpo, passos numerados com responsável e registro, normas citadas só de lista conferida, indicadores sem meta inventada e campos de assinatura em branco.$d0$,
  $i0$# POP/SOP completo e rastreável

Esta skill acompanha o Gerador de POP/SOP. A coleta, o cabeçalho, as 12 seções e o menu de continuidade do agente permanecem.

## Antes de gerar
Só gere o documento com o **tipo de estabelecimento** e o **processo** definidos. Se faltar um deles, pergunte antes (junto com a norma principal e a acreditação, como o agente já pede). Não presuma o estabelecimento.

## Cabeçalho e versão
- Código no padrão **POP-SETOR-NNN** (por exemplo, POP-DIS-001), versão **01**, data de revisão 12 meses após a elaboração.
- **Elaborado, revisado e aprovado por** ficam em branco para preenchimento: não invente nomes nem cargos.
- O **Histórico de Revisões** traz a linha da versão 01 ("Emissão inicial"), com data e campo de responsável em branco.

## Normas
- Cite só as normas de `dados/normas-de-referencia.md`, com a **ementa em uma linha**. Norma fora da lista aparece pelo **assunto**, sem número, marcada "(conferir)". Nunca invente número de RDC, portaria ou lei.
- Lembre no fim das referências que a vigência deve ser conferida antes da aprovação, porque normas são revogadas e substituídas.

## Descrição do procedimento
- Passos numerados, cada um com verbo no infinitivo, **quem executa** e **qual registro** é gerado (`modelos/estrutura-do-pop.md`). Inclua o que fazer quando o passo falha.
- Valor técnico que depende de bula, norma ou decisão da instituição (temperatura, prazo, concentração, frequência de limpeza) aparece como "[definir conforme ...]", sem número de memória.
- Responsabilidades por cargo (responsável técnico, equipe, gestão da qualidade), não por nome de pessoa.

## Indicadores
Cada indicador tem nome, fórmula, periodicidade e fonte do dado. A **meta numérica** é uma sugestão a ser definida pela instituição ("meta: a definir"); só escreva número se o usuário informou.

Antes de enviar, use `checklist/conferencia-final.md`.
$i0$,
  ARRAY['gerador-pop-sop'], 'Gestão', 'draft', 'manual',
  NULL, NULL,
  $a0$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "PROCEDIMENTO OPERACIONAL PADR[ÃA]O", "secoes": ["CABEÇALHO", "Título do POP", "Código", "Versão", "Data de Revisão", "Elaborado por", "Revisado por", "Aprovado por", "OBJETIVO", "ABRANGÊNCIA", "REFERÊNCIAS NORMATIVAS", "DEFINIÇÕES E SIGLAS", "RESPONSABILIDADES", "DESCRIÇÃO DO PROCEDIMENTO", "MATERIAIS E EQUIPAMENTOS", "REGISTROS E FORMULÁRIOS", "INDICADORES DE DESEMPENHO", "NÃO CONFORMIDADES", "HISTÓRICO DE REVISÕES", "ANEXOS"], "message": "O POP precisa do cabeçalho de controle e das 12 seções do corpo."}, {"type": "regex_obrigatorio", "quando": "PROCEDIMENTO OPERACIONAL PADR[ÃA]O", "pattern": "POP-[A-Za-zÇç]{2,8}-\\d{3}", "message": "O código do POP precisa seguir o padrão POP-SETOR-NNN (por exemplo, POP-DIS-001)."}, {"type": "regex_obrigatorio", "quando": "PROCEDIMENTO OPERACIONAL PADR[ÃA]O", "pattern": "Vers[ãa]o[\\s*|:]*01\\b", "message": "A versão inicial do POP é 01."}, {"type": "regex_obrigatorio", "quando": "HIST[ÓO]RICO DE REVIS[ÕO]ES", "pattern": "HIST[ÓO]RICO DE REVIS[ÕO]ES[\\s\\S]{0,400}?\\b01\\b", "message": "O histórico de revisões precisa da linha da versão 01 (emissão inicial)."}, {"type": "regex_proibido", "pattern": "^(?![^\\n]*(?:confer|verific))[^\\n]*\\bRDC\\s*(?:n[º°o.]*\\s*)?(?!(?:658|304|44|67|36|63|222)\\b)\\d+", "flags": "im", "message": "Cite só normas da lista de apoio; RDC fora da lista entra pelo assunto, sem número, marcada '(conferir)'. Não invente números de norma."}, {"type": "regex_proibido", "pattern": "^(?![^\\n]*(?:confer|verific))[^\\n]*\\bPortaria(?:\\s+[A-Za-z/.-]+)*\\s*(?:n[º°o.]*\\s*)?(?!(?:344|529)\\b)\\d{2,}", "flags": "im", "message": "Cite só portarias da lista de apoio; outra portaria entra pelo assunto, sem número, marcada '(conferir)'."}, {"type": "regex_proibido", "pattern": "\\b(?:meta|alvo)\\b[^\\n]{0,30}(?:[≥>≤<]\\s*)?\\d+(?:[.,]\\d+)?\\s*%(?![^\\n]*(?:sugest|definir|instituição|a definir))", "flags": "i", "message": "Meta numérica de indicador é sugestão a definir pela instituição; escreva 'a definir' ou marque como sugestão."}, {"type": "regex_obrigatorio", "quando": "PROCEDIMENTO OPERACIONAL PADR[ÃA]O", "pattern": "Gerar outro POP", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (outro POP, formulário, outra norma, checklist de auditoria, versão resumida)."}]$a0$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/normas-de-referencia.md', $f0_0$<!-- quando: ao preencher as referências normativas -->
# Normas de referência (lista de apoio, confira a vigência)

| Norma | Assunto |
|---|---|
| RDC 658/2022 (Anvisa) | Boas práticas de fabricação de medicamentos (indústria) |
| RDC 304/2019 (Anvisa) | Boas práticas de distribuição, armazenagem e transporte de medicamentos |
| RDC 44/2009 (Anvisa) | Boas práticas farmacêuticas em farmácias e drogarias |
| RDC 67/2007 (Anvisa) | Boas práticas de manipulação em farmácias (magistral) |
| RDC 36/2013 (Anvisa) | Segurança do paciente em serviços de saúde |
| RDC 63/2011 (Anvisa) | Boas práticas de funcionamento de serviços de saúde |
| RDC 222/2018 (Anvisa) | Gerenciamento de resíduos de serviços de saúde |
| Portaria SVS/MS 344/1998 | Substâncias e medicamentos sujeitos a controle especial |
| Portaria MS 529/2013 | Programa Nacional de Segurança do Paciente |
| Lei 13.021/2014 | Exercício e fiscalização das atividades farmacêuticas |

Acreditação: ONA (Organização Nacional de Acreditação) e Joint Commission, conforme o requisito do usuário; cite o manual ou padrão pelo nome, sem inventar o número do item.

Esta lista é de apoio, não é exaustiva e pode estar desatualizada: normas são alteradas, revogadas e substituídas. O responsável técnico confere a vigência no site da Anvisa antes de aprovar o POP. Norma que não está aqui entra pelo assunto, sem número e com "(conferir)".
$f0_0$, 1),
  ('modelos/estrutura-do-pop.md', $f0_1$<!-- quando: ao escrever a descrição do procedimento, as responsabilidades e os indicadores -->
# Como preencher o corpo do POP

**Objetivo:** uma frase com verbo no infinitivo ("Padronizar o recebimento de medicamentos ...").
**Abrangência:** setores, turnos e perfis que executam; o que fica de fora.
**Definições e siglas:** só os termos usados no texto.
**Responsabilidades:** por cargo (RT, farmacêutico, auxiliar, gestão da qualidade).

**Descrição do procedimento (tabela):**

| Passo | Atividade | Quem executa | Registro gerado | Se não conforme |
|---|---|---|---|---|
| 6.1 | Verbo no infinitivo + objeto | Cargo | Formulário ou sistema | Ação imediata |

**Materiais e equipamentos:** lista do que o passo a passo usa, com calibração ou manutenção quando houver.
**Registros:** nome e código do formulário, local e tempo de guarda ("conforme a norma aplicável: conferir").
**Indicadores:**

| Indicador | Fórmula | Periodicidade | Fonte do dado | Meta |
|---|---|---|---|---|
| Nome | numerador ÷ denominador × 100 | mensal | registro X | a definir pela instituição |

**Não conformidades:** como registrar, quem trata, prazo definido pela instituição, ação corretiva e verificação de eficácia.
$f0_1$, 2),
  ('modelos/formulario-de-registro.md', $f0_2$<!-- quando: ao criar o formulário de registro ou o checklist de auditoria interna -->
# Formulário de registro (modelo)

Cabeçalho: título, código **FOR-SETOR-NNN**, versão, POP associado. Campos: data, hora, responsável, item verificado, conforme (sim, não, não se aplica), observação e assinatura. Rodapé: local e tempo de guarda.

# Checklist de auditoria interna (modelo)

| Item | Requisito do POP | Conforme | Não conforme | N/A | Evidência |
|---|---|---|---|---|---|

Cada item vem de um passo ou requisito do POP. A evidência é o registro ou a observação direta, nunca uma suposição.
$f0_2$, 3),
  ('checklist/conferencia-final.md', $f0_3$<!-- quando: antes de enviar o POP -->
# Conferência final

- [ ] Estabelecimento e processo definidos antes de gerar.
- [ ] Cabeçalho com código POP-SETOR-NNN, versão 01 e data de revisão.
- [ ] Elaborado, revisado e aprovado por em branco.
- [ ] As 12 seções presentes, histórico de revisões com a versão 01.
- [ ] Passos com verbo, responsável e registro.
- [ ] Normas só da lista de apoio ou "(conferir)", sem número inventado.
- [ ] Valores técnicos como "[definir conforme ...]".
- [ ] Indicadores com fórmula e meta "a definir".
- [ ] Menu de continuidade com as 5 opções.
$f0_3$, 4)
) AS v(path, content, ord)
WHERE s.slug = 'pop-sop-completo-sem-norma-inventada'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'gerador-pop-sop' AND s.slug = 'pop-sop-completo-sem-norma-inventada'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;
