# Levantamento: migrar os agentes nativos para o formato de skill completa

Data: 2026-12-18. Base: `agent-chat/index.ts`, `_shared/skill*.ts`, migrações de `agents`, funções em `supabase/functions`.

## 1. Como é hoje

**Agentes nativos: 51 no banco.** 45 têm prompt escrito em código (`AGENT_PROMPTS`). 6 vivem só no banco ou em branch próprio: `super-agente`, `roteirista-ganchos-virais`, `revisor-banca`, `arquiteto-prd`, `elaborador-questoes-concurso`, `calculador-tamanho-amostral`.

**Onde está o "poder" de cada agente (dispersão):**

| Capacidade | Onde mora hoje | Quem usa |
|---|---|---|
| Prompt de sistema | `AGENT_PROMPTS` (código) ou `agents.system_prompt` (banco) | todos |
| Consulta externa em tempo real | `if (slug === ...)` solto dentro do `agent-chat` | `especialista-pubmed` (PubMed), `aula-cinema` (TMDB), `consultor-vigiaccess` (OpenFDA) |
| Guias por formato/tipo | tabelas `agent_format_guides`, `agent_review_guides`, detecção por regex no `agent-chat` | `roteirista-ganchos-virais`, `revisor-banca` |
| Base de conhecimento (RAG) | `agent_knowledge_bases` | qualquer agente (aba Documentos) |
| Skills da biblioteca (instruções + arquivos) | `library_skills`, roteador automático | todos, sem controle por agente até hoje |
| Ferramentas de cálculo (código) | `_shared/skillTools.ts`, 16 `calc_*` | só via skill que declara `tools` |
| Validadores (código) | `_shared/skillValidators.ts`: `soap`, `carrossel`, `vancouver`, `aspas_fiel`, `pmid_existe` | só via skill que declara `validators` |
| Funções dedicadas | `osce-*`, `clinical-validator`, `pubmed-evidence-grade`, `sales-agent`, `tts-elevenlabs`, `voice-transcribe` | fora do `agent-chat` |

**Código reaproveitável já existente:** `pubmedSearch.ts` (busca + checagem de PMID), `evidenceGrade.ts` (nível de evidência), `drugLabelFacts.ts` (fatos de bula FDA, sem LLM), `sheetAnalysis.ts` e `fileParsers.ts` (estatística de planilha por código), `src/lib/doseCalculator.ts`.

## 2. A lacuna que você apontou

O formato de skill atual cobre bem **instruções + arquivos de apoio + cálculo determinístico + validador de saída**. Faltam três coisas para atender agentes como o Planejador de Aulas Cinematográficas:

1. **Ferramentas de dados (buscar fora).** Hoje `tools` da skill só sabem *calcular* a partir de números extraídos do pedido. Não existe o tipo "consulta uma API e devolve fatos" (TMDB, PubMed, OpenFDA, DailyMed, ClinicalTrials, Crossref, YouTube, etc.). Essas consultas estão chumbadas no `agent-chat`.
2. **Ferramentas e skills presas à skill, não ao agente.** O agente não declara "eu preciso de TMDB". Só dá para usar uma ferramenta se uma skill aprovada a citar, e o roteador decidir carregá-la.
3. **Dados e guias por agente.** Os guias do Roteirista e do Revisor de Banca têm mecanismo próprio (tabelas + regex). Dados estruturados (tabelas de dose, protocolos, catálogos) não têm lugar de primeira classe.

Além disso, o admin só consegue criar skill com ferramentas/validadores **que já existem em código**; ferramenta nova exige deploy.

## 3. Modelo-alvo proposto

Uma "skill completa" passa a ter, além do que já tem:

- **`data_tools`**: consultas externas declaradas (nome, quando usar, parâmetros, segredo necessário). Executadas por código, nunca pelo modelo. Retornam um bloco `<DADOS_CONSULTADOS>` com fonte e data.
- **`datasets`**: tabelas versionadas (hoje seriam os arquivos de apoio em `.md`; passam a aceitar JSON/CSV consultável por código, com origem e revisão humana registradas).
- **`asserts`** (validadores generalizados): regras da saída em código, com 2 níveis: *corrige antes de responder* (já existe) e *bloqueia/avisa* (novo), mais asserts **de entrada** (campos obrigatórios antes de rodar; hoje só a skill "perguntar antes de calcular" faz isso em texto).
- **`vinculo por agente`** (feito hoje): agente fixa ou restringe skills; agora passa a poder declarar **ferramentas obrigatórias** (ex.: aula-cinema sempre consulta TMDB), não só depender do roteador.
- **Registro único de ferramentas** (`tool registry`): cada ferramenta com id, tipo (calc | data), esquema de parâmetros, segredo, timeout, cache, limite de uso e log. O `agent-chat` deixa de ter `if (slug === ...)`.

## 4. Levantamento por agente

Legenda de necessidades: **D** = ferramenta de dados externa, **C** = cálculo em código, **A** = asserts/validadores, **DS** = dataset/guia estruturado, **E** = entrada obrigatória (perguntar antes), **I** = imagem/arquivo/voz.

### 4.1 Prática Clínica e Farmácia (13)

| Agente | Hoje | O que falta (prioridade) |
|---|---|---|
| calculadora-clinica | prompt + skills `calculos-posologicos`, `escores-clinicos` | **Já é o mais maduro.** Falta ligar as 16 `calc_*` ao vínculo direto do agente; A: conferir unidades. (baixa) |
| ajuste-renal-hepatico | prompt, 12 menções de cálculo | **C** (ClCr, Child-Pugh já existem), **DS** tabela de ajuste por fármaco (precisa fonte do usuário), **A** (não inventar dose). (alta) |
| diluicao-iv | prompt; `calc_diluicao` existe | **DS** diluente/estabilidade por fármaco (fonte do usuário: bulário/protocolo), **A** (sempre citar fonte da diluição; recusar se sem dado). (alta) |
| auditor-prescricao | prompt + imagem (9 menções) | **I** OCR/imagem, **C** doses, **DS** limites máximos, **A** (cada alerta aponta item da prescrição). (alta) |
| interacoes-cardiovascular | prompt | **D** interações (bula FDA/`drugLabelFacts.ts` já existe), **C** CHA2DS2-VASc/HAS-BLED (existem). (média) |
| antibioticoterapia | prompt, 5 de cálculo | **DS** diretrizes/antibiograma local, **C** ajuste renal, **A** (dose×função renal). (média) |
| antimicrobianos-especiais | prompt | **DS** gestação/pediatria/idoso por fonte do usuário, **C** Schwartz. (média) |
| farmacovigilancia | prompt, 20 de formato | **C** Naranjo (existe), **A** (seções obrigatórias da notificação). (média) |
| consultor-vigiaccess | OpenFDA chumbado | Migrar para **data_tool** `openfda_eventos`; **A** (números do relatório = números retornados). (alta, é o modelo de migração) |
| comparador-medicamentos | prompt | **D** bula/DailyMed (`drugLabelFacts`), **A** (tabela comparativa com fonte). (média) |
| conciliador-medicamentoso | prompt | **E** lista completa de medicamentos, **A** (nenhuma discrepância sem classificação). (média) |
| educador-cronicas | prompt | **A** (nível de leitura, sem jargão), **DS** metas terapêuticas. (baixa) |
| gerador-pop-sop | prompt | **A** (seções obrigatórias RDC), **DS** modelo de POP. (baixa) |
| super-agente | catálogo dinâmico | Roteador de agentes + ferramentas de outros agentes (orquestrador já existe). (fora do escopo inicial) |

### 4.2 EdTech e Professores 4.0 (12)

| Agente | Hoje | O que falta |
|---|---|---|
| **aula-cinema** | TMDB chumbado no `agent-chat` | **D** `tmdb_busca` e `tmdb_detalhes` (busca PT/EN, filme e série, ficha, onde assistir), **A** (todo filme citado precisa ter ID TMDB retornado; no máx. 3 sugestões; classificação indicativa), **E** (tema, tempo, nível). (alta) |
| gerador-questoes / elaborador-questoes-concurso | prompt | **A** (4/5 alternativas, 1 correta, gabarito comentado, sem "todas as anteriores"), **DS** taxonomia de Bloom, **C** distribuição de dificuldade. (média) |
| construtor-rubricas | prompt | **A** (soma dos pesos = 100%, critérios×níveis completos). (média) |
| analisador-turma | prompt | **C** estatística por código (`sheetAnalysis.ts` já existe), **I** CSV/XLSX (`fileParsers.ts` existe). (alta) |
| metodologias-ativas | prompt (6,5 mil caracteres) | **A** (cronograma soma o tempo da aula), skill `plano-aula-metodologias-ativas` já existe. (média) |
| tutor-socratico | prompt | **D** opcional PubMed; **A** (não dar a resposta direta, só perguntas). (média) |
| feedback-estruturado | prompt grande + skill de mesmo nome | **A** (instrumento aplicado exige evidência citada do texto do aluno). (média) |
| adaptacao-inclusiva | prompt grande | **DS** perfis (TDAH, TEA, etc.) e tecnologias assistivas, **A** (plano cobre todas as seções). (média) |
| simulador-clinico / paciente-virtual-voz | prompt + `osce-*` | **A** (paciente não revela diagnóstico), **I** voz (TTS/STT existem). (média) |
| gerador-mapas-mentais | prompt | **A** (sintaxe Mermaid/markmap válida, validada por código). (média) |

### 4.3 Pesquisa Acadêmica e Dados (12)

| Agente | Hoje | O que falta |
|---|---|---|
| especialista-pubmed | PubMed chumbado | Migrar para **data_tool** `pubmed_busca`; **A** `pmid_existe` (já existe), nível de evidência (`evidenceGrade.ts`). (alta, modelo de migração) |
| revisor-sistematico, referencial-teorico, escrita-cientifica | prompt, 11–13 menções de referência | **D** PubMed/Crossref, **A** `vancouver` + `pmid_existe` + DOI válido. (alta) |
| revisor-artigo, revisor-banca | prompt + guias por tipo | **A** (todo apontamento cita trecho do trabalho), unificar guias como **DS**. (média) |
| calculador-tamanho-amostral | prompt no banco | **C** fórmulas de amostra em código (teste t, proporções, correlação, sobrevida), **A** (parâmetros α, poder, perda declarados). (alta) |
| analise-estatistica | prompt (28 de formato) | **C** estatística por código sobre planilha enviada, **I** arquivo. (alta) |
| tradutor-abstracts | prompt | **A** (limite de palavras, seções, glossário MeSH). (baixa) |
| propriedade-intelectual | prompt | **D** consulta a base de patentes (INPI/Espacenet), **A** (aviso jurídico fixo). (baixa) |
| editais-fomento, narrativa-lattes, mentor-carreira, analista-qualitativo, revisor-apresentacoes | prompt | Poucos dados externos; ganho vem de **A** (seções e limites do edital) e **E**. (baixa) |

### 4.4 Produção de Conteúdo (12)

| Agente | Hoje | O que falta |
|---|---|---|
| fact-checker | prompt curto (770 caracteres) | **D** PubMed + checagem de fonte, **A** (veredito só com fonte verificada). Prompt muito curto: maior ganho de qualidade por unidade de esforço. (alta) |
| roteirista-ganchos-virais | guias por formato no banco | Migrar regex de detecção para skill + **DS** guias. (média) |
| roteirista-reels, carrosseis-instagram | prompt + skills `roteiro-reels-saude`, `carrossel-instagram-saude` | Validador `carrossel` existe; faltam **A** de duração do reels e limite de caracteres. (média) |
| seo-youtube | prompt curto (778 caracteres) | **D** `youtube_transcript` (função existe), busca de termos, **A** (título ≤ 100 caracteres, descrição). (média) |
| newsletter-email, landing-page-copy, ebooks-lead-magnets, assistente-podcast | prompt | **A** (conformidade com publicidade em saúde: skill existe), tamanho/estrutura. (baixa) |
| arquiteto-prd | prompt no banco | **A** (seções do PRD completas). (baixa) |

## 5. Resumo das ferramentas a construir

**Ferramentas de dados (D), em ordem de valor:**
1. `tmdb_busca` / `tmdb_detalhes` (aula-cinema)
2. `pubmed_busca` + `pubmed_verifica` (reuso de `pubmedSearch.ts`): serve ~8 agentes
3. `openfda_eventos` (vigiaccess) e `bula_fatos` (reuso de `drugLabelFacts.ts`)
4. `crossref_doi` (referências)
5. `youtube_transcricao` (seo-youtube)
6. `planilha_analise` (reuso de `sheetAnalysis.ts` + `fileParsers.ts`): analisador-turma, analise-estatistica
7. Opcionais: ClinicalTrials.gov, INPI/Espacenet

**Cálculos novos (C):** tamanho amostral, ajuste renal por fármaco (depende de dataset), distribuição de dificuldade de prova, estatística descritiva/inferencial básica.

**Asserts novos (A):** `tmdb_ids_existem`, `soma_pesos_100`, `questao_estrutura`, `mermaid_valido`, `secoes_obrigatorias` (parametrizável, cobre POP, PRD, notificação), `limite_caracteres`, `doi_existe`, `citacao_literal` (apontamento cita trecho real), `dose_fonte_citada`.

**Datasets (DS) que dependem de você (fonte e revisão humana):** diluição/estabilidade IV, ajuste renal/hepático por fármaco, doses pediátricas, diretrizes de antimicrobianos, limites máximos de dose. Sem fonte autorizada, o agente deve **recusar** em vez de inventar (assert `dose_fonte_citada`).

## 6. Plano em fases

| Fase | Entrega | Agentes beneficiados | Esforço |
|---|---|---|---|
| 0 | Registro de ferramentas (calc + data), log, timeout, cache, segredos por ferramenta; agente declara ferramentas obrigatórias; ferramentas aparecem na aba Skills/Ferramentas do editor | base | médio |
| 1 | Migrar os 3 `if (slug)` chumbados (PubMed, TMDB, OpenFDA) para o registro, **sem mudar comportamento** | pubmed, aula-cinema, vigiaccess | médio |
| 2 | Asserts de entrada e de saída generalizados (`secoes_obrigatorias`, `limite_caracteres`, `tmdb_ids_existem`, `doi_existe`) | ~25 agentes | médio |
| 3 | PubMed/Crossref como ferramenta compartilhada + `vancouver`/`pmid_existe` nos agentes de escrita e revisão | 8 agentes de pesquisa | médio |
| 4 | Cálculo: amostral, planilha (`sheetAnalysis`) | amostral, estatística, turma | médio |
| 5 | Datasets clínicos (você fornece fontes) + `dose_fonte_citada` | ajuste renal, diluição, antimicrobianos, auditor | depende de você |
| 6 | Guias de Roteirista e Revisor de Banca viram datasets; remover regex do `agent-chat` | 2 agentes | baixo |
| 7 | Reescrever prompts curtos (fact-checker, seo-youtube, editais, e outros) já com skill + ferramenta | ~10 agentes | médio |

Cada fase com teste A/B (skill-ab-test, que já existe) antes de ligar para todos.

## 7. Riscos e cuidados

- **Segredos:** TMDB já usa `TMDB_API_KEY` do ambiente; ferramentas novas precisam de gestão de chave por ferramenta, nunca exposta ao navegador.
- **Custo e latência:** cada ferramenta de dados soma chamadas externas por mensagem; precisa de cache, timeout curto e degradação suave (como o TMDB faz hoje: segue sem dados e avisa).
- **Regressão:** migrar os `if (slug)` só depois de teste comparando saída antes/depois.
- **Conteúdo clínico:** datasets sem fonte autorizada não devem entrar; revisão humana obrigatória (já definida para as skills atuais).
- **Compatibilidade:** agentes personalizados e squads continuam consumindo a biblioteca; mudanças no roteador precisam manter o modo `auto` como padrão.

## 8. Decisões que precisam de você

1. **Ordem das fases.** Sugiro 0 → 1 (TMDB resolve seu exemplo) → 2 → 3.
2. **Quem cria ferramentas novas:** só desenvolvedor (código + deploy, mais seguro) ou também o admin pela interface (ferramenta HTTP configurável: URL, parâmetros, chave)? A segunda dá autonomia, mas exige limites de segurança (lista de domínios permitidos, sem acesso a dados internos).
3. **Datasets clínicos:** quais fontes você pode fornecer (bulário, protocolo institucional, Harriet Lane, diretrizes), e quem revisa.
4. **Prompts:** reescrever os prompts dos agentes ao migrar (ganho maior, risco maior) ou manter o texto e só ligar ferramentas e asserts primeiro.
