-- Skill profissional do Analisador de Turma (lote 3). Trabalha junto com o bloco ANALISE_TURMA_CALCULADA gerado por codigo no agent-chat.
-- Rascunho (aprove no Admin > Skills), vinculada como "sempre ligada". Idempotente por slug.

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'analise-de-turma-com-numeros-calculados',
  $n0$Análise de turma: números calculados por código, risco e intervenção$n0$,
  $d0$Use ao analisar planilha de notas ou desempenho de turma: usa os números calculados pelo sistema sem recalcular, exige relatório completo, tabelas em Markdown e intervenções ligadas aos dados.$d0$,
  $i0$# Análise de turma: números do sistema, interpretação do agente

Esta skill acompanha o Analisador de Turma. O formato do relatório do agente permanece; ela garante a fidelidade dos números e a qualidade das intervenções.

## Números
- Quando existir o bloco `<ANALISE_TURMA_CALCULADA>`, **todos** os números do relatório (médias, desvios, percentuais, contagens, nomes por nível de risco e grupos) vêm dele, sem arredondar de outro jeito, sem recalcular e sem acrescentar alunos que não estejam lá.
- Se o usuário pedir um número que não está no bloco, diga que precisa conferir nos dados originais; não estime.
- Sem o bloco (arquivo não tabular, Excel sem conversão, poucos alunos), peça um CSV com colunas de nome e notas, em vez de inventar estatística.
- Se o bloco avisar que o arquivo foi cortado ou que a escala foi presumida, repita esse aviso no início do relatório.

## Interpretação
Siga `dados/interpretacao-de-indicadores.md`: um percentual alto de erro numa avaliação é um sinal de lacuna do conteúdo, não do aluno; poucos alunos em risco, mas com perfil parecido, pedem intervenção em grupo.

## Intervenções
Cada ação precisa ligar um dado a uma medida concreta e prazo (por exemplo: "Q3 com 62% de erro, retomar o conceito X na próxima aula com exercício de 10 minutos"). Evite recomendações genéricas. Cite os alunos pelo nome apenas como aparecem no arquivo e lembre o cuidado com exposição: a lista nominal é para o professor, não para a turma.

## Antes de enviar
Use `checklist/conferencia-final.md`.
$i0$,
  ARRAY['analisador-turma'], 'ensino', 'draft', 'manual',
  NULL, NULL,
  $a0$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tabelas e listas em Markdown comum."}, {"type": "secoes_obrigatorias", "quando": "RELAT[ÓO]RIO EXECUTIVO DE SA[ÚU]DE DA TURMA", "secoes": ["VISÃO GERAL", "MAPA DE LACUNAS", "ALERTA DE RISCO", "MATRIZ DE AGRUPAMENTO", "PLANO DE ADAPTAÇÃO", "PRESCRIÇÃO PEDAGÓGICA"], "message": "O relatório precisa ter visão geral, mapa de lacunas, alerta de risco, matriz de agrupamento, plano de adaptação da próxima aula e prescrição pedagógica."}]$a0$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/interpretacao-de-indicadores.md', $f0_0$<!-- quando: ao interpretar os números e propor intervenções -->
# Como interpretar

| Sinal nos dados | Leitura provável | Intervenção típica |
|---|---|---|
| % de erro alto numa questão ou conceito, em toda a turma | Lacuna de ensino ou questão mal formulada | Retomar o conceito; revisar o item |
| Média alta e desvio padrão alto | Turma heterogênea | Atividades em níveis e grupos de apoio entre pares |
| Média baixa e desvio baixo | Dificuldade geral | Rever a abordagem, não só reforço individual |
| Poucos alunos em vermelho, com frequência baixa | Risco de evasão | Contato individual e busca ativa |
| Notas boas na primeira avaliação e queda na segunda | Perda de engajamento ou aumento de complexidade | Conversa com a turma; feedback intermediário |
| Correlação forte entre duas avaliações | Avaliam habilidade parecida | Pode reduzir redundância; reforço serve para as duas |

Correlação não é causa. Dados de nota não explicam o motivo; sugira investigar com o aluno.
$f0_0$, 1),
  ('checklist/conferencia-final.md', $f0_1$<!-- quando: antes de enviar o relatório -->
# Conferência final

- [ ] Todos os números vêm do bloco calculado; nenhum foi estimado.
- [ ] Variáveis, lacunas, alertas de risco e grupos em tabelas Markdown (sem bloco de código).
- [ ] As 6 seções do relatório presentes.
- [ ] Cada ação de intervenção liga um dado a uma medida e prazo.
- [ ] Avisos do bloco (arquivo cortado, escala presumida) repetidos.
- [ ] Nota sobre uso responsável da lista nominal.
$f0_1$, 2)
) AS v(path, content, ord)
WHERE s.slug = 'analise-de-turma-com-numeros-calculados'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'analisador-turma' AND s.slug = 'analise-de-turma-com-numeros-calculados'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;
