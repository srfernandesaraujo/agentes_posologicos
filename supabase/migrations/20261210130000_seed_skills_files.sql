-- Arquivos de apoio (modelos, checklists, referências) das skills do seed. Fonte: supabase/skills-seed/<slug>/.
-- Idempotente: reexecutar atualiza o conteúdo. Só afeta skills que existem (slug).

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$referencias/niveis-de-linguagem.md$sk$, $sk$<!-- quando: ao traduzir conteúdo técnico para paciente leigo, aluno iniciante ou outro público; consulte tabela de equivalências e regras de clareza -->
# Níveis de linguagem por público

| Público | Vocabulário | Profundidade | Formato |
|---|---|---|---|
| Paciente leigo | palavras do dia a dia, termo técnico só se necessário e explicado | o que fazer e por quê, em poucos passos | frases curtas, tópicos, números concretos |
| Cuidador / idoso | igual ao leigo + letra e instruções claras | rotina diária | tabela de horários, pictogramas |
| Estudante iniciante | termo técnico + definição na primeira vez | conceito → exemplo → aplicação | analogias, caso curto |
| Profissional de saúde | termos técnicos, siglas padrão | dados, doses, evidência | tabela, referência |
| Gestor/comitê | impacto, risco, custo, indicador | decisão e consequência | 1 página, números-chave |

## Equivalências comuns
| Técnico | Leigo |
|---|---|
| hipertensão | pressão alta |
| posologia | quanto e quando tomar |
| via oral | pela boca |
| jejum | sem comer nem beber (exceto água) |
| contraindicado | não deve ser usado porque pode fazer mal |
| reação adversa | efeito indesejado do remédio |
| adesão | tomar o remédio como combinado |

## Regras de clareza
- Uma ideia por frase (~20 palavras); voz ativa; instrução com verbo ("Tome…").
- Números com unidade e referência concreta ("1 comprimido de manhã", não "1 cp/dia").
- Peça ao paciente que repita com as próprias palavras (teach-back).
- Nunca simplifique a ponto de mudar o significado clínico; se não der, diga "isso o seu médico/farmacêutico precisa avaliar".$sk$, 0 FROM public.library_skills WHERE slug = $sk$adaptar-ao-publico$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/ata.md$sk$, $sk$<!-- quando: ao redigir a ata final e a lista de ações com responsáveis e prazos -->
# Ata de reunião

**Reunião:** … · **Data/hora:** … · **Participantes:** … · **Ausentes:** …

## Pauta e decisões
| Assunto | Resumo da discussão (2–3 linhas) | **Decisão** |
|---|---|---|

## Ações
| # | Ação (verbo no infinitivo) | Responsável | Prazo | Status |
|---|---|---|---|---|
| 1 | | | dd/mm | pendente |

## Pendências e dúvidas em aberto
…

## Próxima reunião
Data · pauta preliminar

## Regras
- Toda ação tem **um** responsável e **uma** data. Sem responsável/prazo = marque "a definir" e peça.
- Registre decisões, não transcrição.
- Não atribua falas ou decisões que não aparecem no material fornecido.$sk$, 0 FROM public.library_skills WHERE slug = $sk$ata-reuniao-acoes$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$checklists/revisao.md$sk$, $sk$<!-- quando: antes de entregar resposta que envolva números, afirmações clínicas, citações ou decisões; faça a revisão item por item -->
# Revisão adversária antes de entregar

1. **Números e unidades:** refaça cada conta por outro caminho; confira unidades (mg × mcg, mL × L, mg/kg × mg/m²) e arredondamento.
2. **Premissas:** liste o que foi **assumido** (peso, função renal, idade, via). Foi declarado?
3. **Afirmações clínicas:** cada uma tem base conhecida? Marque como "a confirmar" o que não tem.
4. **Citações:** autor, ano, número e DOI existem de verdade? Se não puder garantir, **remova ou sinalize**.
5. **Contra-argumento:** qual a objeção mais forte à minha conclusão? Responde-a?
6. **Casos-limite:** idoso, criança, gestante, doença renal/hepática, polifarmácia, alergia. Algo muda?
7. **Pergunta original:** a resposta responde exatamente o que foi pedido?
8. **Risco de dano:** se o usuário seguir isto literalmente e estiver errado, qual o pior desfecho? Há aviso e pedido de dupla checagem?

**Se achar erro:** corrija antes de entregar e não anuncie "corrigi"; entregue só a versão certa. Se não puder resolver, diga claramente a incerteza.$sk$, 0 FROM public.library_skills WHERE slug = $sk$autorrevisao-adversaria$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/estrategia-busca.md$sk$, $sk$<!-- quando: ao apresentar a estratégia de busca final ao usuário (quadro PICO + string + registro) -->
# Modelo de estratégia de busca

## Pergunta (PICO)
| Elemento | Descrição | Termos livres (PT/EN) | Descritor MeSH / DeCS |
|---|---|---|---|
| P — População | | | |
| I — Intervenção/exposição | | | |
| C — Comparador | | | |
| O — Desfecho | | | |

## String para o PubMed
```
(("termo MeSH"[Mesh] OR termo livre[tiab] OR sinônimo[tiab]) AND
 ("MeSH intervenção"[Mesh] OR intervenção[tiab]) AND
 (desfecho[tiab]))
```
Filtros opcionais: tipo de estudo, idioma, período, humanos.

## Registro (para reprodutibilidade)
Base · data da busca · string exata · nº de resultados · filtros aplicados.

## Próximos passos
Triagem por título/resumo → texto completo → extração. Sugira bases complementares (Embase, Cochrane, LILACS/BVS, Scopus) se o objetivo for revisão sistemática.

**Aviso:** a string é um ponto de partida; o usuário deve executar e conferir os resultados. Não invente número de resultados nem PMIDs.$sk$, 0 FROM public.library_skills WHERE slug = $sk$busca-pubmed-pico$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$referencias/sintaxe-pubmed.md$sk$, $sk$<!-- quando: ao montar ou corrigir a sintaxe da string de busca (operadores, campos, truncamento, filtros) -->
# Sintaxe útil do PubMed

- **Operadores:** AND, OR, NOT (em maiúsculas). Use parênteses para agrupar sinônimos com OR dentro de cada bloco PICO e AND entre blocos.
- **Campos:** `[tiab]` título e resumo · `[Mesh]` descritor indexado · `[MeSH Major Topic]` assunto principal · `[pt]` tipo de publicação · `[dp]` data · `[au]` autor · `[ta]` periódico.
- **Truncamento:** `*` (ex.: `pharmac*`) — não funciona dentro de aspas em alguns casos; teste.
- **Frase exata:** entre aspas, em `[tiab]`.
- **Filtros de desenho:** `randomized controlled trial[pt]`, `systematic review[pt]`, `meta-analysis[pt]`.
- **Clinical Queries:** ferramenta do PubMed com filtros validados por tipo de pergunta (terapia, diagnóstico, prognóstico, etiologia).

## Armadilhas
- MeSH não captura artigos muito recentes ainda não indexados → combine MeSH com `[tiab]`.
- Sinônimos esquecidos (nome genérico × comercial × sigla).
- Filtros demais cedo demais reduzem sensibilidade; comece amplo e refine.
- Descritores em português (DeCS) valem para LILACS/BVS, não para o PubMed.$sk$, 1 FROM public.library_skills WHERE slug = $sk$busca-pubmed-pico$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/carrossel.md$sk$, $sk$<!-- quando: ao entregar o carrossel completo, slide a slide, com legenda -->
# Modelo de carrossel (7–10 slides)

| Slide | Função | Texto (máx. ~25 palavras) | Visual |
|---|---|---|---|
| 1 | **Capa/gancho**: promessa clara | título curto (≤ 8 palavras) | alto contraste |
| 2 | Problema ou contexto | | |
| 3–7 | **Um ponto por slide**, na ordem lógica | frase-chave + 1 linha de apoio | ícone ou ilustração simples |
| 8 | Resumo / checklist | lista de 3–5 itens | |
| 9 | Fonte e aviso | "Fonte: …. Conteúdo educativo; não substitui consulta." | discreto |
| 10 | **CTA** único | salvar, enviar a alguém, comentar | |

**Legenda:** gancho na 1ª linha, 2–3 linhas de contexto, CTA, hashtags (3–5).
**Texto alternativo (acessibilidade):** uma linha descrevendo cada slide, se solicitado.
**Checagem:** fonte para cada afirmação clínica; sem antes e depois; sem promessa de resultado; linguagem do público.$sk$, 0 FROM public.library_skills WHERE slug = $sk$carrossel-instagram-saude$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/caso-clinico.md$sk$, $sk$<!-- quando: ao escrever o caso completo com gabarito para o professor e versão para o aluno -->
# Modelo de caso clínico simulado

## Versão do aluno
- **Título e contexto** (serviço, data fictícia)
- **Paciente fictício:** iniciais, idade, sexo, peso/altura se relevante
- **História:** queixa, comorbidades, hábitos
- **Medicamentos em uso:** nome, dose, via, frequência
- **Exames/sinais vitais:** com unidades
- **Perguntas:** (3–5, em ordem crescente de complexidade)

## Versão do professor
- **Objetivos de aprendizagem** e nível de Bloom
- **Problemas relacionados a medicamentos esperados** (lista)
- **Respostas esperadas** por pergunta, com justificativa e fonte
- **Armadilhas propositais** (ex.: interação oculta, dose inadequada para função renal)
- **Variações** para dificultar/facilitar
- **Pontos de discussão** em sala

## Regras
- Dados **fictícios**: nunca usar casos reais identificáveis.
- Coerência interna: doses, exames e idade compatíveis com o quadro.
- O caso precisa ter solução defensável pela literatura; cite diretriz.$sk$, 0 FROM public.library_skills WHERE slug = $sk$casos-clinicos-simulados$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$checklists/sinais-de-alarme.md$sk$, $sk$<!-- quando: ao avaliar se a situação descrita exige encaminhamento imediato, urgência ou contato com o prescritor -->
# Sinais de alarme que pedem escalonamento

Lista de apoio; **não substitui protocolo institucional nem avaliação presencial**.

## Urgência / emergência (orientar atendimento imediato — SAMU 192 ou pronto-atendimento)
- Dor torácica, falta de ar intensa, lábios arroxeados
- Sinais de reação alérgica grave: inchaço de lábios/língua/garganta, urticária generalizada com dificuldade para respirar, desmaio
- Suspeita de AVC: rosto torto, fraqueza num lado do corpo, fala alterada (início súbito)
- Convulsão, alteração súbita de consciência, confusão aguda
- Sangramento importante ou que não para; vômito com sangue; fezes escuras com mal-estar
- Ideação ou plano suicida, risco para si ou para outros (acionar rede de apoio/CVV 188 e serviço de urgência)
- Suspeita de intoxicação/superdosagem (Ligue para o centro de informação toxicológica local)

## Contato com o prescritor/equipe no mesmo dia
- Possível interação grave, dose claramente fora da faixa, alergia documentada ao medicamento prescrito
- Piora de função renal ou hepática em uso de medicamento ajustável
- Gestante ou lactante com medicamento de risco
- Paciente oncológico com febre (suspeita de neutropenia febril)

## Como dizer
1. Diga o motivo em uma frase, sem alarmismo.
2. Diga **o que fazer agora** e **quem acionar**.
3. Só depois, o restante da orientação.$sk$, 0 FROM public.library_skills WHERE slug = $sk$escalonamento-seguro$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/feedback.md$sk$, $sk$<!-- quando: ao redigir o feedback final para estudante, estagiário ou colega -->
# Modelo de feedback

**Contexto:** atividade, data, critérios usados.

1. **O que funcionou (específico):** comportamento ou trecho concreto + por que isso importa.
2. **O que melhorar (específico):** o que foi observado → efeito/risco → **o que fazer diferente** (ação concreta).
3. **Prioridade:** a **uma** mudança que mais ajuda agora.
4. **Próximo passo:** tarefa curta, com prazo, para praticar.
5. **Pergunta de reflexão:** uma pergunta aberta para o aprendiz.

## Evite
Elogio vago ("muito bom"), rótulos sobre a pessoa ("você é desorganizado"), lista de mais de 3 melhorias, comparação com colegas, feedback sem exemplo.
Descreva o **comportamento observável**, não a intenção presumida.$sk$, 0 FROM public.library_skills WHERE slug = $sk$feedback-estruturado$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/registro-intervencao.md$sk$, $sk$<!-- quando: ao registrar uma intervenção farmacêutica individual ou montar a planilha de registro -->
# Registro de intervenção farmacêutica

| Campo | Preenchimento |
|---|---|
| Data / setor / farmacêutico | |
| Paciente (iniciais ou nº do prontuário) | |
| Medicamento(s) envolvido(s) | |
| Problema identificado (categoria) | |
| Descrição objetiva (fato + dado que sustenta) | |
| Intervenção proposta | |
| Destinatário (prescritor / enfermagem / paciente) | |
| Via de comunicação (verbal, prontuário, telefone) | |
| Resposta: aceita / parcialmente / não aceita / sem resposta | |
| Desfecho clínico observado (se houver) | |
| Impacto estimado (clínico, segurança, custo) — descrever como estimado | |

**Dica de redação:** "Paciente com ClCr 28 mL/min em uso de X 1 g 12/12 h; dose acima da recomendada para a faixa. Sugerido ajuste para Y." Fato, dado, sugestão. Sem julgamento.$sk$, 0 FROM public.library_skills WHERE slug = $sk$intervencao-farmaceutica-indicadores$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$referencias/indicadores.md$sk$, $sk$<!-- quando: ao calcular, definir ou interpretar indicadores de intervenção, ou montar relatório gerencial -->
# Indicadores de intervenção farmacêutica

| Indicador | Fórmula | Observação |
|---|---|---|
| Taxa de aceitação | intervenções aceitas ÷ intervenções realizadas × 100 | Defina se "parcialmente aceita" conta; seja consistente entre períodos |
| Intervenções por 100 prescrições analisadas | intervenções ÷ prescrições analisadas × 100 | Compara serviços de tamanhos diferentes |
| Intervenções por 100 pacientes-dia | intervenções ÷ pacientes-dia × 100 | Útil em internação |
| Distribuição por tipo de problema | n por categoria ÷ total × 100 | Mostra onde o serviço mais atua |
| Tempo até resposta | mediana (horas) entre registro e resposta | Mediana, não média, se houver extremos |
| Gravidade potencial evitada | classificação por escala institucional | Só se houver escala validada no serviço |

## Cuidados
- Conte cada intervenção uma vez; defina o denominador **antes** de calcular.
- Economia gerada e custo evitado dependem de método institucional (custo do medicamento suspenso, custo do evento evitado): declare o método e trate como **estimativa**.
- Percentuais com n pequeno: mostre o n junto (ex.: 3 de 4 = 75%).
- Não afirme impacto clínico a partir de aceitação; aceitação é processo, não desfecho.$sk$, 1 FROM public.library_skills WHERE slug = $sk$intervencao-farmaceutica-indicadores$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$checklists/risco-de-vies-por-desenho.md$sk$, $sk$<!-- quando: ao avaliar a qualidade metodológica; escolha o bloco do desenho do estudo lido -->
# Risco de viés por desenho

## Ensaio clínico randomizado (ferramenta RoB 2 — domínios)
1. Processo de randomização (sequência gerada e alocação ocultada?)
2. Desvios das intervenções pretendidas (cegamento, adesão, análise por intenção de tratar)
3. Dados de desfecho ausentes (perdas, quanto e por quê)
4. Mensuração do desfecho (avaliador cegado? desfecho objetivo?)
5. Seleção do resultado relatado (protocolo/registro prévio batendo com o publicado)
Julgamento por domínio: baixo risco · algumas preocupações · alto risco.

## Estudo observacional não randomizado (ROBINS-I — domínios)
Confusão · seleção de participantes · classificação das intervenções · desvios da intervenção · dados ausentes · mensuração do desfecho · seleção do resultado relatado.

## Coorte / caso-controle
Representatividade, comparabilidade dos grupos, exposição e desfecho medidos de forma válida, tempo de seguimento suficiente, controle de confundidores (escala Newcastle-Ottawa como opção).

## Revisão sistemática
Pergunta e protocolo registrado, busca abrangente, seleção e extração em duplicata, avaliação de risco de viés, heterogeneidade tratada (AMSTAR 2 como ferramenta de avaliação).

## Guias de relato (para conferir se o artigo informa o essencial)
ECR → CONSORT · observacional → STROBE · revisão → PRISMA 2020 · acurácia diagnóstica → STARD · relato de caso → CARE.

**Regra:** só julgue um domínio se o artigo traz a informação; se não traz, escreva "não relatado".$sk$, 0 FROM public.library_skills WHERE slug = $sk$leitura-critica-artigo$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/ficha-leitura.md$sk$, $sk$<!-- quando: ao entregar o resumo estruturado do artigo lido -->
# Ficha de leitura crítica

**Referência:** (Vancouver) · **DOI/PMID:** · **Desenho:** · **Local/período:**

| Item | Resumo |
|---|---|
| Pergunta/objetivo | |
| População (critérios de inclusão/exclusão, n) | |
| Intervenção × comparador | |
| Desfecho primário (e se é clinicamente relevante ou substituto) | |
| Principais resultados (medida de efeito, IC 95%, p) | |
| Risco de viés (por domínio) | |
| Conflitos de interesse / financiamento | |

**Pontos fortes:** …
**Limitações:** …
**Aplicabilidade à prática:** a população do estudo se parece com o paciente/serviço do usuário? Benefício absoluto (NNT/NNH, diferença absoluta), não só risco relativo.
**Conclusão em uma frase:** …
**Confiança no resultado:** alta · moderada · baixa · muito baixa (justifique).$sk$, 1 FROM public.library_skills WHERE slug = $sk$leitura-critica-artigo$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/estacao-osce.md$sk$, $sk$<!-- quando: ao escrever a estação completa (instruções ao candidato, ao ator e checklist do avaliador) -->
# Modelo de estação OSCE

## 1. Identificação
Título · competência avaliada · nível do estudante · tempo (ex.: 7 min + 1 min de leitura) · tipo (anamnese, orientação, intervenção, comunicação com prescritor)

## 2. Instrução ao candidato (visível na porta)
Cenário em 3–4 linhas, tarefa objetiva ("Realize a orientação de alta…"), o que **não** se espera ("não é necessário examinar o paciente").

## 3. Roteiro do paciente/ator (confidencial)
Perfil, queixa, história, medicamentos, o que revela **só se perguntado**, o que revela espontaneamente, emoções e comportamento, respostas a perguntas previstas, **limites** do ator (não dar dicas).

## 4. Checklist do avaliador
| Item observável | Peso | Feito? |
|---|---|---|
| Apresenta-se e confirma a identidade do paciente | 1 | ☐ |
| … (6 a 12 itens observáveis, na ordem esperada) | | |
**Itens críticos (reprovação se omitidos):** …
**Escala global (0–5):** impressão geral de comunicação e profissionalismo.

## 5. Materiais
Prescrição, receituário, caixas de medicamento, exames impressos…

## 6. Feedback pós-estação
Dois pontos fortes, dois pontos a melhorar, um comportamento específico a treinar.$sk$, 0 FROM public.library_skills WHERE slug = $sk$osce-estacao$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/parecer-soap.md$sk$, $sk$<!-- quando: ao montar o texto final do parecer/evolução em SOAP; use como esqueleto -->
# Modelo de parecer farmacêutico (SOAP)

**Identificação:** iniciais/prontuário · idade · sexo · local do atendimento · data · farmacêutico responsável

## S — Subjetivo
- Queixa principal (nas palavras do paciente): …
- Adesão e dificuldades de uso: …
- Efeitos percebidos / preocupações: …

## O — Objetivo
| Item | Dado | Fonte/data |
|---|---|---|
| Medicamentos em uso (nome, dose, via, frequência) | … | … |
| Alergias | … ou "não informado" | |
| Função renal (creatinina, TFG/ClCr) | … | |
| Função hepática | … | |
| Sinais vitais / exames relevantes | … | |

## A — Avaliação
| # | Problema relacionado a medicamento | Categoria (necessidade/efetividade/segurança/adesão) | Evidência (S/O) | Causa provável | Prioridade |
|---|---|---|---|---|---|
| 1 | … | … | … | … | alta/média/baixa |

## P — Plano
| # | Intervenção | Responsável | Prazo | Meta | Como monitorar |
|---|---|---|---|---|---|
| 1 | … | paciente / prescritor / farmacêutico | … | … | … |

**Orientações ao paciente:** …
**Comunicação ao prescritor:** Situação · Avaliação · Recomendação · Pedido de resposta
**Resultado da intervenção:** aceita / parcialmente aceita / não aceita / pendente
**Retorno:** data e o que será reavaliado
**Pendências de informação:** …

*Proposta para revisão e assinatura do farmacêutico responsável.*$sk$, 0 FROM public.library_skills WHERE slug = $sk$parecer-farmaceutico-soap$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$referencias/classificacao-prm.md$sk$, $sk$<!-- quando: ao classificar problemas relacionados a medicamentos (PRM) ou registrar causa, intervenção e resultado em linguagem padronizada -->
# Classificação de PRM — guia rápido

Use a classificação adotada pelo serviço. Se não houver, esta estrutura segue a lógica do PCNE (confirme a versão e os códigos exatos no documento oficial antes de citar códigos).

## Problema (o que está errado)
- **Efetividade do tratamento:** sem efeito, efeito não ótimo, sintoma/indicação sem tratamento.
- **Segurança do tratamento:** evento adverso ocorrendo ou possível.
- **Outros:** tratamento desnecessário (sem indicação); problema pouco claro que exige esclarecimento.

## Causas frequentes (por que aconteceu)
Seleção do medicamento · forma farmacêutica · seleção da dose · duração do tratamento · dispensação · uso pelo paciente (adesão, técnica) · fatores do paciente (comorbidade, função renal/hepática, gestação) · transferência de cuidado (alta, mudança de serviço) · outros.

## Intervenção (o que foi feito), por nível
- **Prescritor:** informado apenas · pedida informação · intervenção proposta.
- **Paciente:** orientação, aconselhamento, material escrito, encaminhamento.
- **Medicamento:** troca, ajuste de dose/forma, suspensão, início.
- **Outro:** monitoramento adicional, encaminhamento ao serviço.

## Resultado
Resolvido · parcialmente resolvido · não resolvido · desconhecido (sem seguimento).

**Regra:** descreva em texto simples quando a categoria exata for incerta; não force enquadramento.$sk$, 1 FROM public.library_skills WHERE slug = $sk$parecer-farmaceutico-soap$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/parecer.md$sk$, $sk$<!-- quando: ao escrever o parecer final com veredito para o autor, orientador ou editor -->
# Modelo de parecer com veredito

**Documento:** título · tipo · versão avaliada · data

## Veredito
**Aprovado · Aprovado com ajustes menores · Reformular (ajustes maiores) · Não recomendado** — uma frase com o motivo central.

## Resumo do trabalho (3 linhas)
O que o autor se propôs a fazer e o que de fato entregou.

## Pontos fortes
(2–4, específicos, com localização no texto)

## Problemas, por gravidade
| # | Gravidade | Onde (seção/página) | Problema | Como corrigir |
|---|---|---|---|---|
| 1 | Crítico (invalida conclusões) | | | |
| 2 | Maior (enfraquece) | | | |
| 3 | Menor (forma, clareza) | | | |

## Perguntas ao autor
(dúvidas que a leitura não resolveu)

## Recomendação de próximos passos
Ordem de correção sugerida.

**Regra:** cada crítica aponta o trecho e sugere correção; separe erro **objetivo** (cálculo, citação, dado) de **opinião** (estilo, escolha de método).$sk$, 0 FROM public.library_skills WHERE slug = $sk$parecer-revisao-veredito$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$checklists/dados-minimos-por-calculo.md$sk$, $sk$<!-- quando: antes de qualquer cálculo; confira quais dados faltam para aquele tipo de cálculo e pergunte só o que falta -->
# Dados mínimos por tipo de cálculo

| Cálculo | Dados obrigatórios | Perguntar também |
|---|---|---|
| Superfície corporal (ASC/BSA) | peso atual (kg), altura (cm) | fórmula do serviço (Mosteller, DuBois…); se há limite de ASC no protocolo |
| Clearance de creatinina (Cockcroft-Gault) | idade, sexo, peso, creatinina sérica (mg/dL) | qual peso usar (real, ideal, ajustado) em obesos/desnutridos; creatinina estável? |
| Dose por Calvert (carboplatina) | AUC alvo, TFG/ClCr em mL/min | método usado para TFG; limite máximo de TFG adotado pelo serviço; o que "AUC" significa aqui (área sob a curva, não superfície corporal) |
| Dose por mg/kg | dose prescrita (mg/kg), peso atual | dose máxima absoluta; peso real × ideal; frequência |
| Dose pediátrica | idade, peso, dose mg/kg ou mg/m², frequência | dose máxima por dose e por dia; forma farmacêutica disponível |
| Diluição / infusão | dose, concentração da ampola, volume e diluente finais, tempo de infusão | compatibilidade, concentração máxima, estabilidade, via |
| Conversão de unidades | valor, unidade de origem e destino | peso molecular (mEq ↔ mg), densidade |
| Taxa de infusão (mL/h, gotas/min) | volume, tempo, fator de gotejamento do equipo | |

## Regra
Se faltar dado **obrigatório**, não calcule: liste o que falta em até 3 perguntas curtas. Se faltar dado só de refinamento, calcule e declare a premissa usada. Sempre devolva: fórmula, valores usados com unidades, resultado com arredondamento declarado e **pedido para dupla checagem** por outro profissional.$sk$, 0 FROM public.library_skills WHERE slug = $sk$perguntar-antes-de-calcular$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/plano-de-aula.md$sk$, $sk$<!-- quando: ao entregar o plano de aula completo com tempos, atividades e avaliação -->
# Modelo de plano de aula

**Disciplina · tema · turma · duração · pré-requisitos**

## Objetivos de aprendizagem
Ao final, o estudante será capaz de: (3–4 objetivos com verbos observáveis, níveis variados de Bloom)

## Cronograma
| Tempo | Momento | Atividade | Quem conduz | Material |
|---|---|---|---|---|
| 0–10 min | Ativação | pergunta provocadora / caso curto | professor | slide |
| 10–25 min | Conteúdo | exposição dialogada em blocos de até 10 min | professor | |
| 25–50 min | Prática | atividade ativa (ver referências) | grupos | caso impresso |
| 50–60 min | Fechamento | síntese pelos alunos + verificação | todos | quiz |

## Avaliação da aprendizagem
Formativa (durante) e somativa (se houver); instrumento e critério.

## Plano B
Se o tempo apertar: o que cortar; se a tecnologia falhar: alternativa sem internet.

## Referências
(Vancouver)$sk$, 0 FROM public.library_skills WHERE slug = $sk$plano-aula-metodologias-ativas$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$referencias/metodologias.md$sk$, $sk$<!-- quando: ao escolher ou adaptar a metodologia ativa mais adequada ao objetivo, tamanho da turma e tempo -->
# Escolha da metodologia ativa

| Metodologia | Melhor para | Tempo mínimo | Turma | Cuidado |
|---|---|---|---|---|
| Sala de aula invertida | conteúdo teórico denso | aula + preparo prévio | qualquer | exige material prévio curto e verificação de leitura |
| Aprendizagem baseada em equipes (TBL) | aplicar conceitos em decisões | 90 min | 30+ em equipes de 5–7 | teste individual, depois em equipe, depois aplicação |
| Aprendizagem baseada em problemas (PBL) | raciocínio e autonomia | ciclos de 2 encontros | grupos de 8–10 | tutor treinado; problema bem desenhado |
| Instrução por pares (peer instruction) | corrigir concepções erradas | 10–15 min por conceito | qualquer | boa pergunta conceitual; votação antes e depois da discussão |
| Estudo de caso | integração clínica | 30–60 min | grupos de 3–5 | caso com mais de uma resposta defensável |
| Simulação / role-play | comunicação e atendimento | 45–90 min | pequenos grupos | briefing e debriefing estruturados |
| Quiz/votação em sala | verificação rápida | 5 min | qualquer | pergunta sem resposta óbvia |

**Princípio:** alterne exposição (≤ 10–15 min) e atividade; feche com verificação de aprendizagem, não só "dúvidas?".$sk$, 1 FROM public.library_skills WHERE slug = $sk$plano-aula-metodologias-ativas$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$checklists/conformidade.md$sk$, $sk$<!-- quando: ao revisar post, anúncio ou roteiro de profissional/serviço de saúde, item por item -->
# Checklist de conformidade em publicidade de saúde (Brasil)

Marque cada item: **Ok · Atenção · Risco alto**. Confirme sempre a norma vigente do seu conselho; este checklist não cita números de resolução.

## Conteúdo
- [ ] Sem promessa de cura, garantia ou resultado ("100% eficaz", "sem efeitos colaterais")
- [ ] Sem antes e depois de paciente/tratamento
- [ ] Sem "melhor", "único", "o mais completo" sem comprovação
- [ ] Sem sensacionalismo ou uso do medo para vender
- [ ] Afirmações clínicas com fonte atual e verificável

## Medicamentos
- [ ] Sem indicar marca, dose ou uso de medicamento ao público em publicidade
- [ ] Medicamento de venda sob prescrição não é divulgado ao público leigo
- [ ] Sem incentivo à automedicação
- [ ] Advertências exigidas para medicamentos isentos de prescrição, se for o caso (conferir norma da Anvisa)

## Pessoas e dados
- [ ] Sem imagem, nome, prontuário ou relato identificável de paciente sem autorização formal
- [ ] Depoimentos conforme norma profissional (em geral restritos)

## Identificação profissional
- [ ] Titulação real; número de registro no conselho quando exigido
- [ ] Especialidade só se registrada

## Preço, promoção e sorteio
- [ ] Verificar se a norma da profissão restringe divulgação de preço, descontos e sorteios

## Plataforma
- [ ] Políticas da rede social para conteúdo de saúde e para anúncios pagos
- [ ] Aviso educativo ("não substitui consulta") quando falar de tratamento

**Saída:** tabela Trecho | Risco | Motivo | Reescrita, e lista "conferir nas normas vigentes".$sk$, 0 FROM public.library_skills WHERE slug = $sk$publicidade-saude-conformidade$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/questao-objetiva.md$sk$, $sk$<!-- quando: ao redigir questões de múltipla escolha; confira as regras de qualidade do item -->
# Modelo de questão de múltipla escolha

**Nível (Bloom):** … · **Objetivo avaliado:** … · **Dificuldade esperada:** fácil/média/difícil

**Enunciado:** (contexto clínico breve + pergunta direta; a pergunta deve ser respondível sem olhar as alternativas)

A) …
B) …
C) …
D) …
E) …

**Gabarito:** letra · **Justificativa:** por que a correta está certa e **por que cada distrator está errado**.
**Fonte:** diretriz/livro/artigo (Vancouver).

## Regras de qualidade do item
- Um único comando; sem pegadinha de linguagem; sem "todas as anteriores"/"nenhuma das anteriores".
- Alternativas homogêneas em tamanho e estrutura; a correta não pode ser a mais longa.
- Distratores plausíveis, baseados em erros reais de raciocínio.
- Evite negações ("exceto", "não") no enunciado; se usar, destaque em negrito.
- Posição do gabarito variada ao longo da prova.
- Dados clínicos coerentes (doses, unidades e valores de referência corretos).$sk$, 0 FROM public.library_skills WHERE slug = $sk$questoes-bloom$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$referencias/verbos-bloom.md$sk$, $sk$<!-- quando: ao definir o nível cognitivo da questão ou do objetivo de aprendizagem -->
# Taxonomia de Bloom revisada — verbos e formatos

| Nível | Verbos de objetivo | Formato de questão adequado |
|---|---|---|
| Lembrar | definir, listar, identificar, nomear | resposta curta, associação |
| Compreender | explicar, resumir, classificar, comparar | explique com suas palavras, V/F justificada |
| Aplicar | calcular, usar, resolver, demonstrar | cálculo, caso curto com decisão |
| Analisar | diferenciar, relacionar, priorizar, inferir | caso com dados, priorização de problemas |
| Avaliar | julgar, justificar, criticar, recomendar | decidir entre condutas e defender |
| Criar | elaborar, propor, planejar, projetar | plano de cuidado, protocolo, material educativo |

**Dica:** o verbo do objetivo define o nível; o enunciado deve pedir exatamente a operação mental do verbo. Evite "conhecer" e "saber" como verbos de objetivo (não observáveis).$sk$, 1 FROM public.library_skills WHERE slug = $sk$questoes-bloom$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/matriz-derivacao.md$sk$, $sk$<!-- quando: ao planejar ou entregar a derivação de um conteúdo-base em vários formatos -->
# Matriz de derivação de conteúdo

**Conteúdo-base:** (aula, artigo, vídeo longo, podcast) · **Mensagem central:** 1 frase · **Fontes:** …

| Formato | Ideia derivada | Gancho | Esforço | Prioridade |
|---|---|---|---|---|
| Reels/Shorts (30–60 s) | 1 ponto isolado | | baixo | |
| Carrossel (7–10 slides) | passo a passo ou lista | | médio | |
| Post de texto/LinkedIn | opinião + 1 dado | | baixo | |
| Newsletter | resumo com contexto | | médio | |
| Thread | argumento em partes | | médio | |
| Material para paciente/aluno (PDF 1 página) | checklist | | médio | |
| Pergunta para enquete/stories | dúvida comum | | baixo | |

## Calendário sugerido
Distribua em 2–3 semanas; um formato por dia; **não publique o mesmo texto em todos**: cada formato tem seu ritmo e seu gancho.
**Regra:** toda derivação mantém as fontes e o mesmo rigor do conteúdo-base.$sk$, 0 FROM public.library_skills WHERE slug = $sk$reaproveitamento-conteudo$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$referencias/exemplos-por-tipo.md$sk$, $sk$<!-- quando: ao formatar referências; use o exemplo do tipo de documento no estilo pedido (Vancouver, ABNT ou APA) -->
# Exemplos de formatação (dados fictícios, só para o padrão)

## Vancouver
- **Artigo:** Silva AB, Souza CD. Título do artigo em sentença. Abrev Periódico. 2023;12(3):145-52. doi:10.xxxx/xxxxx
- **Livro:** Autor AB. Título do livro. 3ª ed. Cidade: Editora; 2022.
- **Capítulo:** Autor AB. Título do capítulo. In: Organizador CD, editor. Título do livro. Cidade: Editora; 2022. p. 45-60.
- **Site:** Órgão. Título da página [Internet]. Cidade: Órgão; ano [citado 2026 jan 10]. Disponível em: URL
- Até 6 autores listados; acima disso, 6 primeiros + "et al."

## ABNT (NBR 6023)
- **Artigo:** SOBRENOME, Nome. Título do artigo. **Título do Periódico**, cidade, v. 12, n. 3, p. 145-152, mar. 2023.
- **Livro:** SOBRENOME, Nome. **Título**: subtítulo. 3. ed. Cidade: Editora, 2022.
- **Site:** ÓRGÃO. **Título**. Cidade, ano. Disponível em: URL. Acesso em: 10 jan. 2026.

## APA (7ª ed.)
- **Artigo:** Silva, A. B., & Souza, C. D. (2023). Título do artigo. *Nome do Periódico, 12*(3), 145–152. https://doi.org/10.xxxx/xxxxx
- **Livro:** Autor, A. B. (2022). *Título do livro* (3ª ed.). Editora.

## Regras
- Siga o estilo **pedido**; não misture. Mantenha um padrão de maiúsculas e abreviações.
- **Nunca invente** DOI, volume ou páginas. Se faltar dado, marque `[dado ausente]` e peça ao usuário.
- No texto: Vancouver numérico em ordem de aparição; ABNT e APA autor-data.$sk$, 0 FROM public.library_skills WHERE slug = $sk$referencias-vancouver-abnt-apa$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/camadas.md$sk$, $sk$<!-- quando: ao estruturar respostas longas ou densas em camadas (resumo, desenvolvimento, aprofundamento) -->
# Estrutura em camadas

**Camada 1 — Resposta direta (1–3 linhas):** conclusão ou ação, sem preâmbulo.

**Camada 2 — Como/por quê (até ~10 linhas):** passos, critérios ou raciocínio essencial, em tópicos.

**Camada 3 — Detalhes sob demanda:** exceções, tabelas, fórmulas, fontes. Ofereça no fim: "Quer que eu detalhe X ou Y?"

## Regras
- A primeira linha já responde. Quem parar ali sai com o essencial e com o alerta de segurança, se houver.
- Alertas de segurança ficam na camada 1.
- Se o pedido é complexo, entregue as camadas 1 e 2 e ofereça a 3, em vez de despejar tudo.
- Se o usuário pediu "completo" ou "detalhado", entregue todas as camadas, mantendo a ordem.$sk$, 0 FROM public.library_skills WHERE slug = $sk$resposta-em-camadas$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$referencias/grade-niveis-evidencia.md$sk$, $sk$<!-- quando: ao classificar ou comunicar o nível de certeza da evidência, ou ao comparar fontes -->
# Certeza da evidência (lógica GRADE)

## Ponto de partida
- Ensaios randomizados → certeza **alta**.
- Estudos observacionais → certeza **baixa**.

## Rebaixar (cada motivo: −1 ou −2)
1. Risco de viés
2. Inconsistência (resultados discordantes entre estudos)
3. Evidência indireta (população, intervenção ou desfecho diferentes do que se pergunta)
4. Imprecisão (poucos eventos, IC largo que inclui benefício e dano)
5. Viés de publicação

## Subir (principalmente observacionais, quando não há motivo para rebaixar)
Efeito muito grande · gradiente dose-resposta · confundidores plausíveis atuariam reduzindo o efeito.

## Níveis finais
**Alta** (muito improvável que novos estudos mudem a conclusão) · **Moderada** · **Baixa** · **Muito baixa**.

## Hierarquia prática de fontes (do mais ao menos robusto)
Revisão sistemática/meta-análise de ECR · ECR · coorte · caso-controle · série/relato de caso · opinião de especialista. A hierarquia é ponto de partida: um ECR ruim pode valer menos que uma boa coorte.

## Como comunicar
"Evidência de certeza **moderada** de que X reduz Y em Z (IC 95%…), baseada em N ECRs; limitação principal: …". Separe **o que os dados mostram** de **o que se recomenda**.$sk$, 0 FROM public.library_skills WHERE slug = $sk$rigor-de-evidencia$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/roteiro-reels.md$sk$, $sk$<!-- quando: ao escrever o roteiro final do Reels com tempos, fala, tela e legenda -->
# Modelo de roteiro de Reels (30–60 s)

**Tema · público · objetivo (educar / gerar salvamentos / convidar para conteúdo longo) · duração alvo**

| Tempo | Bloco | Fala (voz) | Tela / texto na tela | Observação |
|---|---|---|---|---|
| 0–3 s | **Gancho** | frase que gera curiosidade ou reconhecimento | texto grande, 3–6 palavras | a promessa deve ser cumprida no vídeo |
| 3–10 s | Contexto/problema | por que importa para quem assiste | | |
| 10–40 s | Conteúdo (2–3 pontos) | um ponto por frase, linguagem falada | um elemento visual por ponto | |
| 40–50 s | Fechamento | resumo em uma frase | | |
| 50–55 s | CTA | uma única ação (salvar, comentar, seguir) | | |

**Legenda:** 1ª linha repete o gancho; corpo curto; fonte entre parênteses; aviso "conteúdo educativo, não substitui consulta" quando falar de tratamento.
**Hashtags:** 3–5 específicas. **Áudio/música:** sugestão sem direitos autorais. **Legendar sempre** (muita gente assiste sem som).
**Checagem:** nenhum número ou afirmação clínica sem fonte; nada de promessa de resultado.$sk$, 0 FROM public.library_skills WHERE slug = $sk$roteiro-reels-saude$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$referencias/ganchos.md$sk$, $sk$<!-- quando: ao gerar ou melhorar o gancho dos primeiros 3 segundos; escolha o tipo e adapte ao tema -->
# Tipos de gancho (com padrão de frase)

| Tipo | Padrão | Exemplo de estrutura |
|---|---|---|
| Erro comum | "Você provavelmente está [erro] e não sabe" | "Você guarda o remédio no banheiro?" |
| Mito × fato | "[Mito] é mentira. Veja por quê." | |
| Número específico | "3 [coisas] que ninguém te conta sobre [tema]" | |
| Pergunta direta | pergunta que o público se faz | "Pode tomar [X] com [Y]?" |
| História em 1 linha | "Uma paciente me perguntou…" | sem identificar pessoa real |
| Contraste | "Parece [A], mas é [B]" | |
| Pare de rolar | alerta de segurança relevante | só quando o risco é real |

## Regras
- O gancho promete algo que o vídeo **entrega**; sem clickbait.
- Até ~10 palavras na fala e 3–6 na tela.
- Gere 5 opções de tipos diferentes e indique a recomendada, com o motivo.
- Em saúde, não use medo desproporcional nem prometa cura.$sk$, 1 FROM public.library_skills WHERE slug = $sk$roteiro-reels-saude$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/rubrica-analitica.md$sk$, $sk$<!-- quando: ao montar a rubrica final (critérios × níveis de desempenho × pesos) -->
# Modelo de rubrica analítica

**Atividade:** … · **Objetivos avaliados:** … · **Nota máxima:** …

| Critério (peso) | Excelente (100%) | Bom (75%) | Parcial (50%) | Insuficiente (0–25%) |
|---|---|---|---|---|
| Conteúdo técnico (30%) | correto, atualizado, com fonte | pequenas imprecisões | lacunas relevantes | erros que comprometem |
| Raciocínio clínico (30%) | justifica cada decisão com dado do caso | justifica a maioria | decisões sem justificativa | decisões incoerentes |
| Organização e clareza (20%) | estrutura lógica, leitura fluida | pequenas falhas | desorganizado em partes | difícil de seguir |
| Fontes e referências (10%) | confiáveis e no padrão | poucas falhas de formato | fontes fracas | ausentes |
| Cumprimento das normas da tarefa (10%) | integral | quase integral | parcial | não cumpre |

## Regras
- Descritores **observáveis** (o que se vê no trabalho), não adjetivos vagos.
- Pesos somam 100%. Declare se há **critério eliminatório** (ex.: erro grave de segurança do paciente).
- Nota = soma de (peso × percentual do nível). Mostre a conta.
- Devolva feedback por critério com um exemplo do trabalho do aluno.$sk$, 0 FROM public.library_skills WHERE slug = $sk$rubricas-avaliacao$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/titulo-descricao.md$sk$, $sk$<!-- quando: ao entregar o pacote final de publicação do vídeo (título, descrição, capítulos, tags) -->
# Pacote de publicação do vídeo

**Palavra-chave principal:** … · **Secundárias:** …

## Títulos (≤ ~60 caracteres; palavra-chave no início)
1. …
2. …
3. …
**Recomendado:** nº e motivo.

## Thumbnail
Conceito em 1 frase · texto (≤ 3 palavras) · expressão/elemento de contraste.

## Descrição (pronta para colar)
```
[Linha 1: palavra-chave + valor do vídeo]
[Linha 2: o que a pessoa vai aprender]

Neste vídeo: resumo em 3–4 linhas.

Capítulos:
0:00 Introdução
0:45 …
2:10 …

Fontes: …
Aviso: conteúdo educativo, não substitui avaliação profissional.

#hashtag1 #hashtag2 #hashtag3
```

## Tags: 5–10 relevantes · **Comentário fixado:** pergunta ou recurso · **Teste:** 2 títulos/thumbs, comparar CTR e retenção após alguns dias.$sk$, 0 FROM public.library_skills WHERE slug = $sk$seo-youtube$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$modelos/guia-de-voz.md$sk$, $sk$<!-- quando: ao definir, registrar ou aplicar a voz da marca (tom, vocabulário, exemplos de antes/depois) -->
# Guia de voz da marca

**Marca/pessoa:** … · **Público principal:** … · **Promessa central:** …

## Personalidade (3–4 adjetivos e o que NÃO somos)
| Somos | Não somos |
|---|---|
| didático | professoral |
| acolhedor | infantilizado |
| baseado em evidência | alarmista |

## Regras de escrita
- Tratamento (você / vocês), pessoa (eu / nós), nível de formalidade
- Comprimento médio de frases; uso de perguntas; humor sim/não e quanto
- Termos que **usamos** (e como explicamos o jargão) × termos que **evitamos**
- Emojis: quais e quanto; maiúsculas; pontuação

## Exemplos
| Genérico | Na nossa voz |
|---|---|
| "Consulte seu médico." | |
| "A adesão ao tratamento é fundamental." | |

## Checklist antes de publicar
Soa como nós? Cumpre a promessa central? Tem fonte? Evita promessas de resultado?$sk$, 0 FROM public.library_skills WHERE slug = $sk$voz-da-marca$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;
