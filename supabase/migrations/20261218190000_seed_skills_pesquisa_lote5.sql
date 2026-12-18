-- Skills do lote 5 de Pesquisa: Analise Estatistica (numeros calculados por codigo, bloco ANALISE_ESTATISTICA_CALCULADA) e Especialista PubMed (analise fiel aos resumos).
-- Rascunho (aprove no Admin > Skills), vinculada como "sempre ligada". Idempotente por slug.

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'analise-estatistica-numeros-calculados',
  $n0$Análise estatística: números calculados por código, teste certo para o dado e pressupostos declarados$n0$,
  $d0$Use ao analisar planilha de pesquisa em duas fases: plano de análise aprovado antes de executar, estatísticas e testes vindos do cálculo por código, tamanho de efeito, pressupostos, alertas e texto de Resultados fiel aos números.$d0$,
  $i0$# Análise estatística: números do código, interpretação sua

Esta skill acompanha o Bioestatístico Sênior. As duas fases do agente permanecem: plano primeiro, execução só depois da aprovação.

## Números
- Quando existir o bloco `<ANALISE_ESTATISTICA_CALCULADA>`, todo número (média, DP, mediana, quartis, W de Shapiro-Wilk, estatísticas dos testes, graus de liberdade, valores de p, intervalos de confiança, tamanhos de efeito, correlações) vem dele. Copie sem recalcular, sem arredondar de outro modo e sem trocar o teste por outro.
- Se um teste que o plano exige não está no bloco (regressão, testes pareados, modelos com covariáveis), diga que ele ainda precisa ser executado e peça as variáveis. Não estime nem invente o resultado.
- Sem bloco calculado (arquivo não lido, xlsx, tabela fora do chat): peça CSV e não produza números.
- Valores de p com 3 casas decimais (p < 0,001 quando for o caso). Intervalos de confiança de 95%.

## Fase 1: plano
Use do bloco só o que descreve os dados: variáveis, tipos, n, faltantes, frequências. Não apresente resultados de testes. Escolha o teste pela natureza dos dados (`dados/escolha-do-teste.md`) e justifique. Termine com a pergunta de aprovação do plano.

## Fase 2: execução (só depois do "sim")
1. Descritiva e normalidade, na tabela do bloco.
2. Comparações: use o teste que o bloco marca como recomendado (t de Welch ou Mann-Whitney; ANOVA ou Kruskal-Wallis com pós-hoc de Holm). Relate também o tamanho de efeito (`dados/tamanho-de-efeito.md`), que importa tanto quanto o p.
3. Associações categóricas: qui-quadrado, ou Fisher quando o esperado é menor que 5.
4. Correlações: Pearson quando as duas variáveis são normais, Spearman nos demais casos. Correlação não prova causa.
5. Alertas metodológicos: pressupostos violados, n pequeno, comparações múltiplas (veja os alertas do bloco), dados faltantes, limites do desenho.
6. Gráficos no formato ```chart do agente, só com valores do bloco.
7. Texto pronto para a seção Resultados (`modelos/secao-resultados.md`), com os mesmos números das tabelas.

Interpretação: "não significativo" não é "sem efeito"; descreva a direção e o tamanho da diferença, e o intervalo de confiança. Antes de enviar, use `checklist/conferencia-final.md`.
$i0$,
  ARRAY['analise-estatistica'], 'pesquisa', 'draft', 'manual',
  NULL, NULL,
  $a0$[{"type": "regex_proibido", "pattern": "(?<!\\}[ \\t]*\\r?\\n)(?<!\\})```(?!chart)", "message": "Não use blocos de código (```) para tabelas ou nomes de variáveis; use tabelas Markdown. Só o bloco ```chart é permitido, para gráficos."}, {"type": "regex_proibido", "quando": "TESTES DE NORMALIDADE", "pattern": "\\bp\\s*[=<]\\s*0[,.]\\d{4,}", "message": "Os valores de p devem ter 3 casas decimais (use p < 0,001 quando for menor)."}, {"type": "regex_obrigatorio", "quando": "RESUMO DOS DADOS RECEBIDOS", "pattern": "(plano de an[aá]lise[^\\n]*aprovado|aprovado\\?)", "flags": "i", "message": "A Fase 1 deve terminar perguntando se o plano de análise estatística está aprovado."}, {"type": "regex_proibido", "quando": "RESUMO DOS DADOS RECEBIDOS", "pattern": "\\bp\\s*=\\s*0[,.]\\d+|U de Mann|F\\(\\d", "message": "A Fase 1 é só o plano: não apresente resultados de testes antes da aprovação."}, {"type": "secoes_obrigatorias", "quando": "TESTES DE NORMALIDADE", "secoes": ["ALERTAS METODOLÓGICOS", "TEMPLATE"], "message": "A Fase 2 precisa trazer os alertas metodológicos e o texto-modelo para a seção Resultados."}, {"type": "regex_obrigatorio", "quando": "TESTES DE NORMALIDADE", "pattern": "revista internacional", "flags": "i", "message": "Ao final da Fase 2, ofereça o menu de continuidade do agente (incluindo adaptar resultados para revista internacional)."}]$a0$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/escolha-do-teste.md', $f0_0$<!-- quando: ao montar o plano de análise e ao justificar o teste -->
# Escolha do teste

| Pergunta | Dados | Teste paramétrico | Alternativa não paramétrica |
|---|---|---|---|
| Comparar 2 grupos independentes | Contínua | t de Student (Welch, não assume variâncias iguais) | Mann-Whitney |
| Comparar 2 medições do mesmo grupo | Contínua, pareada | t pareado | Wilcoxon |
| Comparar 3 ou mais grupos | Contínua | ANOVA de uma via; pós-hoc de Tukey ou Holm | Kruskal-Wallis; pós-hoc de Dunn ou Mann-Whitney com Holm |
| Associação de 2 variáveis categóricas | Contagens | Qui-quadrado (esperado ≥ 5 na maioria das células) | Exato de Fisher (2×2 com esperado < 5) |
| Relação entre 2 contínuas | Contínua | Correlação de Pearson | Spearman |
| Prever um desfecho contínuo | Contínua | Regressão linear | — |
| Prever desfecho binário | Binária | Regressão logística | — |

Normalidade: Shapiro-Wilk por grupo; com n pequeno ele tem pouco poder e com n grande detecta desvios sem importância. Olhe também o histograma. Com 30 ou mais por grupo, o t é robusto a desvios moderados.

Pressupostos a declarar: independência das observações, normalidade (ou n suficiente), homogeneidade de variâncias (o Welch dispensa), contagens esperadas no qui-quadrado.
$f0_0$, 1),
  ('dados/tamanho-de-efeito.md', $f0_1$<!-- quando: ao relatar o tamanho do efeito e ao interpretar a magnitude -->
# Tamanho de efeito

| Medida | Uso | Pequeno | Médio | Grande |
|---|---|---|---|---|
| d de Cohen | Diferença de 2 médias | 0,2 | 0,5 | 0,8 |
| eta² | ANOVA | 0,01 | 0,06 | 0,14 |
| epsilon² | Kruskal-Wallis | 0,01 | 0,08 | 0,26 |
| V de Cramér | Qui-quadrado | 0,1 | 0,3 | 0,5 |
| r (Pearson, Spearman) | Correlação | 0,1 | 0,3 | 0,5 |
| Correlação bisserial por postos | Mann-Whitney | 0,1 | 0,3 | 0,5 |

Os limiares são convenções gerais (Cohen, 1988), não critério clínico. Um efeito grande com amostra pequena é instável; um efeito pequeno pode ser relevante conforme o desfecho. Relate sempre o valor, o intervalo de confiança quando houver e a leitura em palavras.
$f0_1$, 2),
  ('modelos/secao-resultados.md', $f0_2$<!-- quando: ao redigir o texto da seção Resultados -->
# Modelo de texto

Descritivo: "A amostra foi composta por [n] participantes ([n]% do sexo feminino), com idade média de [média] anos (DP = [dp])."

Dois grupos: "O grupo [A] apresentou [variável] média de [m] (DP = [dp]) e o grupo [B] de [m] (DP = [dp]). A diferença de [dif] (IC 95% [a] a [b]) foi [estatisticamente significativa / não significativa] pelo teste [nome] ([estatística], p [valor]), com tamanho de efeito [magnitude] (d = [d])."

Não paramétrico: "As medianas foram [x] (Q1–Q3: [a]–[b]) e [y] (Q1–Q3: [a]–[b]); [Mann-Whitney: U = [u], p = [p]]."

Associação: "Houve associação [significativa / não significativa] entre [A] e [B] (χ²([gl]) = [x], p = [p]; V de Cramér = [v])."

Correlação: "Observou-se correlação [força], [positiva/negativa], entre [A] e [B] (r = [r], IC 95% [a] a [b], p = [p])."

Fechamento: "Adotou-se nível de significância de 5% (α = 0,05). As análises foram feitas por [software/método]."

Regra: todos os números do texto vêm do bloco calculado, os mesmos das tabelas.
$f0_2$, 3),
  ('checklist/conferencia-final.md', $f0_3$<!-- quando: antes de enviar a análise -->
# Conferência final

- [ ] Cada número vem do bloco calculado (nenhum calculado de cabeça).
- [ ] Fase 1 termina com a pergunta de aprovação e não traz resultado de teste.
- [ ] Teste escolhido compatível com o tipo de dado e com a normalidade.
- [ ] p com 3 casas, IC 95% e tamanho de efeito em cada comparação.
- [ ] Pressupostos, n pequeno, faltantes e comparações múltiplas nos alertas.
- [ ] Testes que não estavam no bloco (regressão, pareados) pedidos ao usuário, não inventados.
- [ ] Texto de Resultados com os mesmos números das tabelas.
$f0_3$, 4)
) AS v(path, content, ord)
WHERE s.slug = 'analise-estatistica-numeros-calculados'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'analise-estatistica' AND s.slug = 'analise-estatistica-numeros-calculados'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'pubmed-analise-bibliografica-fiel',
  $n1$PubMed: análise bibliográfica fiel aos resumos, nível de evidência e buscas melhores$n1$,
  $d1$Use ao analisar artigos do PubMed recebidos na busca: classificação do nível de evidência pelo tipo de estudo, leitura crítica sem ir além do resumo, nenhum PMID nem fator de impacto inventado e sugestões de busca com MeSH e filtros.$d1$,
  $i1$# PubMed: análise fiel ao que a busca trouxe

Esta skill acompanha o Especialista PubMed. O formato de saída do agente permanece; ela garante rigor na leitura e nas citações.

## Fidelidade
- Só cite artigos do contexto recebido, sempre pelo PMID dele. Autor, ano, revista e tipo de estudo vêm do contexto; não complete de memória.
- Achados, tamanho de amostra, desfechos e conclusões só quando estão no resumo recebido. Escreva "o resumo informa..." e, quando o resumo não traz algum dado (amostra, intervalo de confiança), diga que não consta, em vez de supor. Artigo sem resumo: diga que a análise ficou limitada ao título.
- Fator de impacto: não escreva número. Comente o prestígio da revista só de forma geral e oriente conferir o indicador atual (JCR, SJR) quando for decisivo.

## Evidência
- Classifique o tipo de estudo pelo que o contexto informa (tipo de publicação e resumo) e ordene pela hierarquia de `dados/hierarquia-de-evidencia.md`. Se o tipo não está claro, diga "tipo não confirmado" e não force.
- Leitura crítica por desenho com as perguntas de `dados/leitura-critica.md`. Aponte forças e fraquezas que o resumo permite ver; não finja ter lido o texto completo.
- Compare estudos divergentes com razões plausíveis (população, dose, desfecho, desenho) marcadas como hipóteses, sem afirmar.
- Artigo com mais de 10 anos: sinalize que pode haver evidência mais nova.

## Busca
Sugestões de aprofundamento em inglês, com MeSH, campo `[tiab]` e filtros (`modelos/sugestoes-de-busca.md`). Nenhuma busca nova é executada por você.

Antes de enviar, use `checklist/conferencia-final.md`.
$i1$,
  ARRAY['especialista-pubmed'], 'pesquisa', 'draft', 'manual',
  NULL, ARRAY['pmid_existe'],
  $a1$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "AN[ÁA]LISE BIBLIOGR[ÁA]FICA ESPECIALIZADA", "secoes": ["PERGUNTA DE PESQUISA", "ARTIGOS MAIS RELEVANTES", "SÍNTESE INTEGRATIVA", "RECOMENDAÇÃO DE LEITURA PRIORITÁRIA", "LIMITAÇÕES E GAPS", "SUGESTÕES PARA APROFUNDAMENTO"], "message": "A análise precisa de todas as seções do formato: pergunta de pesquisa, artigos mais relevantes, síntese integrativa, recomendação de leitura prioritária, limitações e gaps e sugestões para aprofundamento."}, {"type": "regex_obrigatorio", "quando": "ARTIGOS MAIS RELEVANTES", "pattern": "pubmed\\.ncbi\\.nlm\\.nih\\.gov/\\d+", "message": "Cada artigo deve ter o link direto https://pubmed.ncbi.nlm.nih.gov/PMID/."}, {"type": "regex_proibido", "pattern": "fator de impacto[^.\\n]{0,40}\\d+[,.]\\d", "flags": "i", "message": "Não informe número de fator de impacto; comente o prestígio da revista de forma geral e oriente conferir JCR ou SJR."}, {"type": "regex_obrigatorio", "quando": "ARTIGOS MAIS RELEVANTES", "pattern": "Refinar a busca", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (refinar a busca, focar em um tipo de estudo, período, comparar evidências, resumo estruturado)."}]$a1$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/hierarquia-de-evidencia.md', $f1_0$<!-- quando: ao classificar e ranquear os artigos por nível de evidência -->
# Hierarquia de evidência (perguntas de intervenção)

| Nível | Tipo de estudo | Termos no PubMed (Publication Type) |
|---|---|---|
| 1 | Revisão sistemática e metanálise de ensaios randomizados | Systematic Review; Meta-Analysis |
| 2 | Ensaio clínico randomizado | Randomized Controlled Trial |
| 3 | Estudo de coorte | Cohort Studies (termo MeSH; nem sempre no tipo de publicação) |
| 4 | Caso-controle | Case-Control Studies |
| 5 | Série e relato de casos, estudo transversal descritivo | Case Reports |
| 6 | Opinião de especialistas, editorial, estudo pré-clínico | Editorial; Comment |

Observações: a hierarquia muda conforme a pergunta (prognóstico e etiologia valorizam coortes; diagnóstico valoriza estudos de acurácia). Revisão narrativa não é revisão sistemática. Uma metanálise de estudos ruins continua com baixa certeza. Resumo de congresso e preprint têm menos confiabilidade.
$f1_0$, 1),
  ('dados/leitura-critica.md', $f1_1$<!-- quando: ao comentar pontos fortes e fracos de cada artigo -->
# Leitura crítica rápida por desenho (a partir do resumo)

| Desenho | Perguntas que o resumo ajuda a responder |
|---|---|
| Ensaio randomizado | Houve randomização e cegamento? Tamanho amostral e perdas? Desfecho primário definido? Análise por intenção de tratar? Seguimento suficiente? |
| Coorte | Grupos comparáveis? Confundidores ajustados? Tempo de seguimento? Perdas? |
| Caso-controle | Como os controles foram escolhidos? Viés de memória? Medida de associação (OR) com IC? |
| Revisão sistemática | Bases e período? Critérios de elegibilidade? Risco de viés avaliado? Heterogeneidade? Metanálise justificada? |
| Acurácia diagnóstica | Padrão de referência? Espectro dos pacientes? Sensibilidade e especificidade com IC? |

Marque como "não informado no resumo" o que o resumo não traz. Diferença estatisticamente significativa não é o mesmo que relevância clínica: comente o tamanho do efeito quando constar.
$f1_1$, 2),
  ('modelos/sugestoes-de-busca.md', $f1_2$<!-- quando: ao propor termos de busca em inglês para refinar a pesquisa -->
# Sugestões de busca no PubMed

- Estruture a pergunta em PICO e monte um bloco por conceito, unindo sinônimos com OR e os blocos com AND.
- Termo controlado e texto livre juntos: `"Hypertension"[Mesh] OR hypertension[tiab]`.
- Truncamento: `adheren*`. Frase exata: `"medication adherence"[tiab]`.
- Filtros úteis: tipo de artigo (Meta-Analysis, Systematic Review, Randomized Controlled Trial), período (últimos 5 ou 10 anos), espécie (Humans), idioma, texto completo.
- Para evitar vieses de busca, consulte também Embase, Cochrane e LILACS quando for revisão formal.
- Exemplo: `("Medication Adherence"[Mesh] OR adherence[tiab]) AND ("Pharmacists"[Mesh] OR pharmacist*[tiab]) AND hypertension[tiab] AND (Randomized Controlled Trial[pt] OR Meta-Analysis[pt])`
$f1_2$, 3),
  ('checklist/conferencia-final.md', $f1_3$<!-- quando: antes de enviar a análise -->
# Conferência final

- [ ] Todo artigo citado está no contexto da busca, com o PMID dele.
- [ ] Achados limitados ao que o resumo informa; lacunas marcadas como "não informado".
- [ ] Tipo de estudo e nível de evidência coerentes com o que o contexto informa.
- [ ] Nenhum número de fator de impacto.
- [ ] Artigos com mais de 10 anos sinalizados.
- [ ] Todas as seções do formato presentes, com links e menu de continuidade.
$f1_3$, 4)
) AS v(path, content, ord)
WHERE s.slug = 'pubmed-analise-bibliografica-fiel'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'especialista-pubmed' AND s.slug = 'pubmed-analise-bibliografica-fiel'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;
