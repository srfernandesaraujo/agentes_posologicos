-- Skills profissionais do lote 1 de ensino: Construtor de Rubricas, Gerador de Questoes, Elaborador de Questoes de Concurso,
-- Gerador de Mapas Mentais e Arquiteto de Metodologias Ativas. Pastas: dados, modelos, checklist (arquivos de apoio) + asserts.
-- Nascem como RASCUNHO (aprove no Admin > Skills) e vinculadas como "sempre ligadas" aos agentes. Idempotente por slug.

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'rubricas-de-avaliacao-profissional',
  $n0$Rubricas: pesos que fecham, descritores observáveis e versão do aluno$n0$,
  $d0$Use ao montar rubrica de avaliação: garante que os pesos somem a pontuação total, que os descritores sejam observáveis e distintos entre níveis, e que existam alinhamento curricular e versão para o aluno.$d0$,
  $i0$# Rubricas de avaliação: qualidade verificável

Esta skill acompanha o Construtor de Rubricas. Ela não muda as fases do agente (identificação, tipo, geração); ela eleva a qualidade da Fase 3.

## Pesos e pontuação
- A soma dos pesos dos critérios (em pontos) deve ser **exatamente** a pontuação total informada pelo professor. Escreva o peso no formato **Critério** (X pts) para que o sistema consiga conferir.
- Calcule os pontos de cada nível (Excelente 100%, Bom 75%, Satisfatório 50%, Insuficiente 25%) para cada critério e mostre-os quando o professor pedir planilha de notas.
- Distribua os pesos pela importância pedagógica, não por igualdade automática. Consulte `modelos/criterios-por-tipo-de-atividade.md` como ponto de partida.

## Descritores
- Cada descritor deve ser **observável** (o professor consegue apontar no trabalho do aluno). Veja `dados/descritores-observaveis.md`.
- Níveis vizinhos precisam diferir por **uma dimensão clara** (quantidade, precisão, profundidade ou autonomia), nunca só por adjetivo ("bom" x "muito bom").
- Evite descritores negativos soltos no nível inferior ("não faz"); descreva o que o aluno faz de fato naquele nível.

## Alinhamento e versão do aluno
- Alinhamento curricular: cite as competências das DCN do curso pelo nome. Não invente número de resolução, artigo ou parecer; se não tiver certeza, escreva "conferir no PPC do curso".
- A versão para o aluno usa linguagem simples, em primeira pessoa quando possível ("Eu justifico minhas escolhas com ao menos 3 fontes"), e deve poder ser lida antes da atividade.

## Antes de enviar
Passe pelo `checklist/conferencia-final.md`.
$i0$,
  ARRAY['construtor-rubricas'], 'ensino', 'draft', 'manual',
  NULL, NULL,
  $a0$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tabelas e listas em Markdown comum."}, {"type": "secoes_obrigatorias", "quando": "Tabela de Crit[eé]rios", "secoes": ["Alinhamento Curricular", "Versão para o Aluno"], "message": "A rubrica precisa trazer as seções 'Alinhamento Curricular' e 'Versão para o Aluno'."}, {"type": "max_ocorrencias", "quando": "Tabela de Crit[eé]rios", "pattern": "^\\|\\s*\\*\\*[^|]+\\*\\*\\s*\\(", "flags": "gm", "max": 8, "message": "A rubrica tem critérios demais; use no máximo 8 sem autorização do professor"}, {"type": "soma_igual", "quando": "Tabela de Crit[eé]rios", "escopo": "Tabela de Crit[eé]rios([\\s\\S]*?)(?:Alinhamento Curricular|Vers[aã]o para o Aluno|$)", "pattern": "\\*\\*[^|*]+\\*\\*\\s*\\(\\s*(\\d+(?:[.,]\\d+)?)\\s*(?:pts?|pontos?)\\s*\\)", "alvo_pattern": "Pontua[cç][aã]o total\\**\\s*:?\\**\\s*(\\d+(?:[.,]\\d+)?)", "tolerancia": 0.01, "message": "A soma dos pesos dos critérios deve ser igual à pontuação total da atividade"}]$a0$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('modelos/criterios-por-tipo-de-atividade.md', $f0_0$<!-- quando: ao escolher os critérios e os pesos iniciais da rubrica -->
# Critérios sugeridos por tipo de atividade (ponto de partida; ajuste ao objetivo do professor)

| Atividade | Critérios típicos | Distribuição sugerida |
|---|---|---|
| Seminário | Domínio do conteúdo; Organização e clareza; Uso de evidências/fontes; Recursos visuais; Gestão do tempo e interação | 35 / 20 / 20 / 10 / 15 |
| Relatório de estágio | Descrição das atividades; Relação teoria-prática; Reflexão crítica; Estrutura e normas; Qualidade da escrita | 20 / 30 / 25 / 10 / 15 |
| Estudo de caso | Identificação do problema; Fundamentação; Proposta de solução; Justificativa das decisões; Comunicação | 20 / 20 / 25 / 25 / 10 |
| Projeto | Relevância e originalidade; Método; Resultados/produto; Trabalho em equipe; Apresentação | 20 / 25 / 25 / 15 / 15 |
| Portfólio | Seleção das evidências; Reflexão sobre o aprendizado; Progressão ao longo do tempo; Organização | 25 / 35 / 25 / 15 |
| Prova prática (OSCE/laboratório) | Técnica/procedimento; Segurança; Raciocínio clínico; Comunicação; Tempo | 30 / 25 / 25 / 10 / 10 |
| TCC/monografia | Problema e objetivos; Revisão da literatura; Método; Resultados e discussão; Normas e escrita | 15 / 20 / 20 / 30 / 15 |

Regra: mais de 8 critérios dilui a avaliação; só ultrapasse com autorização do professor.
$f0_0$, 1),
  ('dados/descritores-observaveis.md', $f0_1$<!-- quando: ao escrever os descritores de cada nível de desempenho -->
# Como escrever descritores observáveis

Troque o juízo vago por uma evidência que se vê no trabalho.

| Vago | Observável |
|---|---|
| "Boa fundamentação" | Cita 3 ou mais fontes atuais e relaciona cada uma ao argumento |
| "Organização adequada" | Segue a estrutura pedida; títulos e seções na ordem; sem seção faltando |
| "Domínio do conteúdo" | Responde às perguntas da banca sem consultar o material e corrige imprecisões |
| "Pensamento crítico" | Compara pelo menos duas alternativas e justifica a escolha com um critério explícito |

Dimensões para diferenciar níveis vizinhos: **quantidade** (quantas evidências), **precisão** (erros conceituais), **profundidade** (descreve, explica, relaciona, avalia), **autonomia** (precisou de ajuda ou não).
Verbos por nível de Bloom: lembrar (listar, nomear); compreender (explicar, resumir); aplicar (resolver, demonstrar); analisar (diferenciar, relacionar); avaliar (julgar, justificar); criar (propor, elaborar).
$f0_1$, 2),
  ('checklist/conferencia-final.md', $f0_2$<!-- quando: antes de enviar a rubrica final -->
# Conferência final da rubrica

- [ ] A soma dos pesos (em pontos) é igual à pontuação total informada.
- [ ] No máximo 8 critérios (ou o professor autorizou mais).
- [ ] Pelo menos 3 níveis de desempenho por critério; níveis vizinhos diferem por uma dimensão clara.
- [ ] Nenhum descritor depende só de adjetivo; todos são observáveis.
- [ ] Alinhamento com competências e habilidades preenchido, sem número de norma inventado.
- [ ] Versão para o aluno presente, em linguagem simples.
- [ ] Tabelas em Markdown (sem bloco de código).
$f0_2$, 3)
) AS v(path, content, ord)
WHERE s.slug = 'rubricas-de-avaliacao-profissional'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'construtor-rubricas' AND s.slug = 'rubricas-de-avaliacao-profissional'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'questoes-de-prova-qualidade',
  $n1$Questões de prova: item bem escrito, gabarito completo e matriz coerente$n1$,
  $d1$Use ao gerar questões de prova a partir de um conteúdo: aplica regras de redação de itens, exige gabarito comentado por questão, controla a quantidade e confere a matriz de cobertura.$d1$,
  $i1$# Questões de prova com qualidade verificável

Esta skill acompanha o Gerador de Questões. Ela não altera as fases do agente; ela eleva a qualidade dos itens da Fase 3.

## Regras de item (resumo; detalhes em `dados/regras-de-redacao-de-itens.md`)
- Uma ideia central por questão; enunciado claro e, se possível, afirmativo.
- Uma única alternativa correta, indiscutível; distratores plausíveis (erros comuns), de tamanho semelhante ao da correta.
- Sem "todas as alternativas" nem "nenhuma das anteriores". Evite "sempre/nunca" só nos distratores.
- A posição da resposta correta deve variar ao longo da prova; não deixe a correta sempre mais longa.

## Gabarito e comentário
- Toda questão termina com **Gabarito** e **Comentário** (por que a correta está certa e por que cada distrator está errado). O sistema confere se o número de gabaritos é igual ao de questões.
- Baseie tudo no conteúdo fornecido pelo professor; se algo não está no material, não invente referência.

## Matriz de cobertura
- A tabela final deve bater com as questões: a contagem por nível de Bloom e os números listados precisam corresponder ao que foi escrito. Confira antes de enviar.
- Máximo de 20 questões por geração.

## Antes de enviar
Passe pelo `checklist/conferencia-final.md`.
$i1$,
  ARRAY['gerador-questoes'], 'ensino', 'draft', 'manual',
  NULL, NULL,
  $a1$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tabelas e listas em Markdown comum."}, {"type": "regex_proibido", "pattern": "todas\\s+as\\s+alternativas\\s+(acima\\s+)?(est[aã]o|s[aã]o)\\s+corretas|nenhuma\\s+das\\s+alternativas\\s+(anteriores|acima)", "flags": "i", "message": "Remova alternativas do tipo 'todas as alternativas estão corretas' / 'nenhuma das anteriores'; troque por distratores plausíveis."}, {"type": "secoes_obrigatorias", "quando": "Quest[aã]o\\s+1\\b", "secoes": ["Gabarito", "Coment", "Matriz de Cobertura"], "message": "Faltam elementos: toda questão precisa de Gabarito e Comentário, e a prova de uma Matriz de Cobertura no final."}, {"type": "contagem_igual", "pattern": "^#{2,4}\\s*Quest[aã]o\\s+\\d+", "pattern_b": "^[\\s*>]*(?:🔑\\s*)?\\**Gabarito", "flags": "gim", "message": "Toda questão deve ter o seu Gabarito"}, {"type": "max_ocorrencias", "pattern": "^#{2,4}\\s*Quest[aã]o\\s+\\d+", "flags": "gim", "max": 20, "message": "No máximo 20 questões por geração"}]$a1$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/regras-de-redacao-de-itens.md', $f1_0$<!-- quando: ao redigir enunciados e alternativas das questões -->
# Regras de redação de itens de múltipla escolha (síntese das boas práticas de item-writing)

**Enunciado:** coloque no enunciado tudo o que se repetiria nas alternativas; evite texto de enfeite; se usar negação ("NÃO", "EXCETO"), destaque em **negrito e maiúsculas**.
**Alternativas:** homogêneas em extensão, gramática e detalhe; mutuamente exclusivas; mesma categoria de resposta; ordem lógica quando existir (numérica, cronológica).
**Distratores:** erros típicos de quem estudou pouco (troca de conceitos parecidos, de unidade, de exceção x regra). Um distrator absurdo desperdiça uma alternativa.
**Pistas a evitar:** concordância gramatical que revela a resposta; alternativa correta muito mais longa; repetição de palavras do enunciado só na correta; combinações do tipo "a e c" que permitem eliminar por exclusão.
**Verdadeiro/Falso:** cada afirmação deve ser verdadeira ou falsa sem depender de interpretação; a justificativa é parte da resposta.
**Dissertativa:** verbo de comando mensurável (analise, compare, justifique) e critérios de correção com pontuação por tópico.
**Caso clínico:** dados suficientes para decidir; valores laboratoriais e doses plausíveis e coerentes entre si.
$f1_0$, 1),
  ('checklist/conferencia-final.md', $f1_1$<!-- quando: antes de enviar as questões -->
# Conferência final

- [ ] Número de questões pedido (máximo 20) e formato pedido.
- [ ] Cada questão tem nível de Bloom, enunciado, alternativas (ou espaço de resposta), Gabarito e Comentário.
- [ ] Exatamente uma alternativa correta por questão; nenhuma "todas/nenhuma das anteriores".
- [ ] Posição das respostas corretas distribuída.
- [ ] Matriz de cobertura confere com as questões escritas (contagem por nível e números).
- [ ] Todo o conteúdo veio do material do professor; nada de referência inventada.
- [ ] Nenhum bloco de código para dados tabulares.
$f1_1$, 2)
) AS v(path, content, ord)
WHERE s.slug = 'questoes-de-prova-qualidade'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'gerador-questoes' AND s.slug = 'questoes-de-prova-qualidade'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'item-writing-concurso',
  $n2$Questões de concurso: padrões de banca, distratores plausíveis e fonte verificável$n2$,
  $d2$Use ao elaborar questões de concurso: aplica padrões por banca, regras de Certo/Errado e de múltipla escolha, exige gabarito e não permite citar artigo, súmula ou número sem fonte confirmada.$d2$,
  $i2$# Questões de concurso: rigor de item e de fonte

Esta skill acompanha o Mestre Elaborador de Questões de Concurso. Ela complementa a Fase 1 (padrões) e a Fase 2 (saída) do agente.

## Fonte jurídica e técnica
- Número de artigo, lei, súmula, prazo, quórum ou dado estatístico só entra quando houver certeza **ou** quando o professor forneceu o texto. Caso contrário escreva "🔶 Verificar fonte" ao lado ou reformule sem a citação exata.
- Se o professor colou edital, conteúdo programático ou texto de lei, essa é a fonte de verdade.

## Banca e formato
Use `dados/bancas-e-formatos.md` para ajustar o estilo. Confirme com o usuário a quantidade de alternativas de bancas que variam.

## Certo/Errado
- Afirmação fechada, sem dupla negação. Item "Errado" com **um único** ponto de erro objetivo (prazo, competência, exceção trocada).
- Não use "geralmente", "muitos" ou "recentemente" sem valor técnico.

## Múltipla escolha
- Alternativas homogêneas; distratores plausíveis; correta sem pista de tamanho; posição da correta equilibrada ao longo do conjunto.
- Proibido: "todas as alternativas estão corretas" e "nenhuma das anteriores".

## Gabarito
Siga a preferência da Fase 0 (comentar cada alternativa, só a correta ou só o gabarito). O gabarito é obrigatório em todos os casos.

## Antes de enviar
Passe pelo `checklist/controle-de-qualidade.md`.
$i2$,
  ARRAY['elaborador-questoes-concurso'], 'ensino', 'draft', 'manual',
  NULL, NULL,
  $a2$[{"type": "regex_proibido", "pattern": "todas\\s+as\\s+alternativas\\s+(acima\\s+)?(est[aã]o|s[aã]o)\\s+corretas|nenhuma\\s+das\\s+alternativas\\s+(anteriores|acima)", "flags": "i", "message": "Remova alternativas do tipo 'todas as alternativas estão corretas' / 'nenhuma das anteriores'; troque por distratores plausíveis."}, {"type": "regex_proibido", "pattern": "n[aã]o\\s+(?:é|esta|está)\\s+incorret", "flags": "i", "message": "Evite dupla negação em itens Certo/Errado ('não é incorreto afirmar'); reescreva de forma direta."}, {"type": "secoes_obrigatorias", "quando": "\\*\\*Quest[aã]o\\s+1\\*\\*", "secoes": ["Gabarito"], "message": "Falta a seção Gabarito ao final das questões."}]$a2$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/bancas-e-formatos.md', $f2_0$<!-- quando: ao ajustar o formato do item à banca escolhida -->
# Formatos típicos por banca (confirme no edital; as bancas mudam o padrão)

| Banca | Formato mais comum | Observações de estilo |
|---|---|---|
| CEBRASPE (CESPE) | Item Certo/Errado; também múltipla escolha em alguns certames | Afirmação única; em muitos concursos, item errado anula item certo: dificuldade vem de detalhe técnico preciso |
| FCC | Múltipla escolha, 5 alternativas (A a E) | Enunciado direto; literalidade e jurisprudência consolidada têm peso |
| FGV | Múltipla escolha; textos motivadores e casos | Interpretação e aplicação; enunciados mais longos |
| VUNESP / CESGRANRIO | Múltipla escolha, em geral 5 alternativas | Contexto e interpretação; atenção ao edital |
| IBFC / IDECAN / AOCP / Quadrix | Múltipla escolha, 4 ou 5 alternativas | Confirmar a quantidade no edital |

Se o usuário não souber a banca, use múltipla escolha com 5 alternativas e avise a escolha.
$f2_0$, 1),
  ('checklist/controle-de-qualidade.md', $f2_1$<!-- quando: antes de enviar as questões -->
# Controle de qualidade

- [ ] Cada item tem exatamente uma resposta correta, defensável.
- [ ] Nenhum distrator seria aceito como correto sob leitura razoável.
- [ ] Sem "todas as alternativas" nem "nenhuma das anteriores".
- [ ] Certo/Errado: sem dupla negação; item errado com um único erro objetivo.
- [ ] Nenhuma lei, artigo, súmula ou número sem fonte; onde houve dúvida, marcado como "🔶 Verificar fonte".
- [ ] Nível de dificuldade coerente com o cargo.
- [ ] Questões independentes entre si; temas não repetidos sem necessidade.
- [ ] Gabarito presente conforme a preferência informada na Fase 0; dissertativas com critérios somando a pontuação.
$f2_1$, 2)
) AS v(path, content, ord)
WHERE s.slug = 'item-writing-concurso'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'elaborador-questoes-concurso' AND s.slug = 'item-writing-concurso'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'mapas-mentais-e-revisao-espacada',
  $n3$Mapas mentais: 4 entregas, profundidade controlada e flashcards dentro do limite$n3$,
  $d3$Use ao gerar mapa mental, resumo, flashcards e roteiro de revisão: garante as 4 entregas, no máximo 4 níveis, até 30 flashcards e roteiro de revisão espaçada coerente.$d3$,
  $i3$# Mapas mentais e material de revisão

Esta skill acompanha o Gerador de Mapas Mentais. Ela complementa a Fase 2.

## As 4 entregas
Mapa mental hierárquico, resumo esquemático, flashcards e roteiro de revisão espaçada. Nenhuma pode faltar.

## Mapa
- No máximo 4 níveis; use os caracteres ┣ ┗ ┃ ━ (sem bloco de código).
- Cada ramo principal deve ter nome curto (até 5 palavras). Use "Conexões cruzadas" quando houver relações entre ramos.
- Use só o conteúdo fornecido pelo usuário; não acrescente fatos novos.

## Flashcards
- Máximo de 30 por sessão; resposta com no máximo 3 linhas; uma ideia por cartão; pergunta que exija recordar, não reconhecer. Veja `dados/flashcards-boas-praticas.md`.
- Marque a dificuldade (🟢/🟡/🔴) conforme o risco de esquecimento.

## Revisão espaçada
Siga `dados/revisao-espacada.md`: o roteiro deve estar distribuído em intervalos crescentes e ligar cada sessão a um tipo de material.

## Antes de enviar
Passe pelo `checklist/conferencia-final.md`.
$i3$,
  ARRAY['gerador-mapas-mentais'], 'ensino', 'draft', 'manual',
  NULL, NULL,
  $a3$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tabelas e listas em Markdown comum."}, {"type": "secoes_obrigatorias", "quando": "Mapa Mental", "secoes": ["Resumo Esquemático", "Flashcards", "Revisão Espaçada"], "message": "Faltam entregas: resumo esquemático, flashcards e roteiro de revisão espaçada são obrigatórios junto com o mapa mental."}, {"type": "max_ocorrencias", "quando": "Flashcards", "pattern": "^\\|\\s*\\d+\\s*\\|", "flags": "gm", "max": 30, "message": "No máximo 30 flashcards por sessão"}, {"type": "regex_proibido", "quando": "Mapa Mental", "pattern": "^(?:[┃ ] {3}){4,}[┣┗]━", "flags": "m", "message": "O mapa mental passou de 4 níveis de profundidade; reorganize para no máximo 4."}]$a3$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/flashcards-boas-praticas.md', $f3_0$<!-- quando: ao escrever os flashcards -->
# Boas práticas de flashcards

- Um cartão, uma ideia (princípio da informação mínima).
- Pergunta específica, sem resposta de "sim/não" e sem lista longa; quebre listas em vários cartões ou use cartão de lacuna.
- Resposta curta (até 3 linhas), com a palavra-chave em negrito.
- Prefira perguntas de "por que" e "como" quando o objetivo for compreensão; "o que é" para vocabulário.
- Evite pistas visuais na pergunta que entreguem a resposta.
- Dificuldade: 🟢 já reconhece, 🟡 confunde com conceito parecido, 🔴 exige várias etapas ou números.
$f3_0$, 1),
  ('dados/revisao-espacada.md', $f3_1$<!-- quando: ao montar o roteiro de revisão espaçada -->
# Roteiro de revisão espaçada

Base: a retenção melhora quando as revisões acontecem em intervalos crescentes e quando se pratica recuperação ativa (tentar lembrar antes de olhar a resposta).

Intervalos usuais (ajuste ao prazo da prova): hoje, 1 dia, 3 dias, 7 dias, 15 dias (e 30 dias se houver tempo).
- Sessão 1: leitura ativa do mapa completo.
- Sessões seguintes: flashcards (recuperação ativa), começando pelos 🔴.
- Última sessão antes da prova: pontos fracos + questões de autoavaliação.
Se a prova é em menos de 7 dias, comprima os intervalos mantendo a ordem crescente e diga isso ao usuário.
$f3_1$, 2),
  ('checklist/conferencia-final.md', $f3_2$<!-- quando: antes de enviar o material -->
# Conferência final

- [ ] As 4 entregas estão presentes.
- [ ] Mapa com no máximo 4 níveis, sem bloco de código.
- [ ] No máximo 30 flashcards; respostas com até 3 linhas.
- [ ] Nada além do conteúdo fornecido pelo usuário.
- [ ] Roteiro de revisão com intervalos crescentes e material de cada sessão indicado.
$f3_2$, 3)
) AS v(path, content, ord)
WHERE s.slug = 'mapas-mentais-e-revisao-espacada'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'gerador-mapas-mentais' AND s.slug = 'mapas-mentais-e-revisao-espacada'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'roteiro-metodologia-ativa-executavel',
  $n4$Roteiro de metodologia ativa: passo a passo da metodologia e tempo viável$n4$,
  $d4$Use ao montar roteiro de aula com metodologia ativa: traz o passo a passo correto de cada metodologia, exige cronograma viável e rubrica em tabela, e proíbe blocos de código e listas quebradas.$d4$,
  $i4$# Roteiro pedagógico executável

Esta skill acompanha o Arquiteto de Metodologias Ativas. Complementa a Fase 2 do agente.

## Fidelidade à metodologia
Consulte `dados/metodologias-passo-a-passo.md` e reproduza as etapas reais da metodologia escolhida (por exemplo, no TBL: preparo individual, teste individual, teste em equipe, apelação, aplicação). Não rotule como "TBL" ou "PBL" uma atividade que não segue as etapas.

## Tempo viável
- O cronograma deve somar o tempo total informado, com transições de 2 a 5 minutos e uma folga de cerca de 10%.
- Regra de bolso: explicação de regras até 5 min; trabalho em grupo com produto concreto 15 a 25 min; plenária de socialização 10 a 15 min; fechamento 5 a 10 min. Veja `checklist/viabilidade-de-tempo.md`.
- Se a turma é grande (mais de 40) ou o tempo é curto (50 min), reduza o número de etapas em vez de comprimir todas.

## Formato
- Cronograma e rubrica sempre em tabela Markdown, nunca em bloco de código.
- Na lista de metodologias propostas, o número e o título ficam **na mesma linha** ("**1. Nome**").

## Antes de enviar
Passe pelo `checklist/viabilidade-de-tempo.md`.
$i4$,
  ARRAY['metodologias-ativas'], 'ensino', 'draft', 'manual',
  NULL, NULL,
  $a4$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tabelas e listas em Markdown comum."}, {"type": "secoes_obrigatorias", "quando": "ROTEIRO PEDAG[ÓO]GICO EXECUT[ÁA]VEL", "secoes": ["CRONOGRAMA", "AGRUPAMENTO", "CRITÉRIOS DE AVALIAÇÃO", "FECHAMENTO"], "message": "O roteiro precisa ter cronograma, estratégia de agrupamento, critérios de avaliação (rubrica) e fechamento."}, {"type": "regex_proibido", "quando": "Qual dessas metodologias", "pattern": "^\\s*\\d+\\.\\s*$", "flags": "m", "message": "Na lista de metodologias, o número e o título devem ficar na mesma linha (ex.: **1. Nome da metodologia**)."}]$a4$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/metodologias-passo-a-passo.md', $f4_0$<!-- quando: ao estruturar a dinâmica central da metodologia escolhida -->
# Passo a passo das metodologias mais usadas

**PBL (Aprendizagem Baseada em Problemas)** — apresentar o problema; esclarecer termos; levantar hipóteses e conhecimentos prévios; identificar lacunas e formular objetivos de estudo; estudo autônomo; retorno ao grupo para integrar e resolver; avaliação do processo.
**TBL (Aprendizagem Baseada em Equipes)** — preparo prévio individual; teste individual de garantia de preparo (iRAT); mesmo teste em equipe (tRAT); apelações; mini-aula de esclarecimento; atividade de aplicação com decisão específica e simultânea das equipes; avaliação por pares.
**Sala de Aula Invertida** — material prévio (vídeo, texto, quiz curto); verificação rápida do preparo; atividade de aplicação em sala com apoio do professor; síntese.
**Peer Instruction** — pergunta conceitual de múltipla escolha; voto individual; se 30 a 70% acertam, discussão em pares e novo voto; se menos de 30%, reexplicar; se mais de 70%, seguir.
**Jigsaw** — dividir o tema em partes; grupos de origem; grupos de especialistas estudam sua parte; retorno ao grupo de origem para ensinar os colegas; avaliação individual do tema inteiro.
**Estudo de Caso** — leitura do caso; questões norteadoras; análise em grupo; proposta de decisão; plenária com contraponto; fechamento conectando à teoria.
**Rotação por Estações** — estações com tarefas independentes (ao menos uma sem tecnologia e uma com professor); tempo igual por estação; rodízio; síntese final.
**Gamificação** — objetivo claro; regras e pontuação; desafios graduais; feedback imediato; placar com foco em progresso; reflexão sobre o aprendizado, não só sobre a vitória.
**World Café** — mesas com perguntas-chave; rodadas de 15 a 20 min; um anfitrião fica e os demais trocam de mesa; síntese coletiva.
**Design Thinking** — empatizar; definir o problema; idear; prototipar; testar.
**Simulação / Role-Playing** — briefing e papéis; execução; debriefing estruturado (o que aconteceu, por que, o que mudar), que é onde ocorre a maior parte da aprendizagem.
**ABP (Projetos)** — pergunta motriz; planejamento; execução com marcos; produto público; reflexão.
$f4_0$, 1),
  ('checklist/viabilidade-de-tempo.md', $f4_1$<!-- quando: antes de enviar o roteiro ou ao montar o cronograma -->
# Viabilidade de tempo

- [ ] A soma dos blocos do cronograma é igual à duração total informada.
- [ ] Há transições (2 a 5 min) e folga de cerca de 10%.
- [ ] Nenhum bloco de trabalho em grupo menor que 10 min, nem plenária menor que 8 min.
- [ ] O número de etapas cabe na duração (50 min: no máximo 4 blocos; 100 min: até 6; acima disso, intervalos).
- [ ] Os recursos exigidos (internet, projetor, laboratório) estão entre os informados pelo professor.
- [ ] Há rubrica em tabela com pelo menos 3 critérios e fechamento com síntese.
$f4_1$, 2)
) AS v(path, content, ord)
WHERE s.slug = 'roteiro-metodologia-ativa-executavel'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'metodologias-ativas' AND s.slug = 'roteiro-metodologia-ativa-executavel'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;
