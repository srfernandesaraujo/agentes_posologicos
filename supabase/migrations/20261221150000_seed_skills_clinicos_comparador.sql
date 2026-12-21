-- Ferramenta de dados do Comparador de Medicamentos: bula oficial da FDA (openFDA/DailyMed), uma consulta por medicamento.
-- O dominio api.fda.gov e a chave opcional TOOL_OPENFDA_API_KEY ja foram configurados no lote do Ajuste Renal/Hepatico (aqui e repetido de forma idempotente).
INSERT INTO public.skill_tool_domains (domain, note) VALUES ('api.fda.gov', 'openFDA - bulas oficiais da FDA (DailyMed)')
ON CONFLICT (domain) DO NOTHING;

INSERT INTO public.skill_data_tools (name, title, description, extraction_hint, url_template, auth, params, result_path, fields, max_items, cache_ttl_seconds, timeout_ms, status)
VALUES
('bula_fda_comparador', 'Bula FDA: comparacao de medicamentos (uma bula por medicamento)',
 'Consulta a bula oficial mais recente da FDA de UM medicamento de ingrediente unico e devolve trechos de indicacoes, mecanismo, meia-vida, posologia, reacoes adversas, contraindicacoes, interacoes e populacoes especiais, com a data da versao. Chame uma vez por medicamento a comparar.',
 $h1$Faca UMA chamada por medicamento a comparar (ate 6). Informe o NOME GENERICO EM INGLES (DCI), sem sal, sem marca e sem dose (ex.: losartana = losartan; enalapril = enalapril; atorvastatina = atorvastatin; Glifage = metformin; Tylenol = acetaminophen; dipirona = metamizole). Nao junte dois medicamentos numa chamada.$h1$,
 $u1$https://api.fda.gov/drug/label.json?search=openfda.generic_name:%22{{generic_name}}%22%20AND%20NOT%20openfda.generic_name:%22and%22%20AND%20openfda.product_type:%22HUMAN%20PRESCRIPTION%20DRUG%22&sort=effective_time:desc&limit=1$u1$,
 $x1${"in":"query","name":"api_key","secret":"TOOL_OPENFDA_API_KEY","optional":true}$x1$::jsonb,
 $p1$[{"name": "generic_name", "type": "string", "description": "nome generico em ingles, sem sal nem dose", "required": true}]$p1$::jsonb,
 'results',
 $f1$[{"label": "Nome (bula)", "path": "openfda.generic_name", "max_chars": 120}, {"label": "Marca", "path": "openfda.brand_name", "max_chars": 120}, {"label": "Data da versão da bula (AAAAMMDD)", "path": "effective_time"}, {"label": "Set ID (DailyMed)", "path": "set_id"}, {"label": "Descrição (classe)", "path": "description", "max_chars": 450}, {"label": "Indicações (bula FDA)", "path": "indications_and_usage", "max_chars": 900}, {"label": "Mecanismo de ação", "path": "mechanism_of_action", "max_chars": 700}, {"label": "Meia-vida, biodisponibilidade e eliminação (trechos de farmacologia clínica)", "path": "clinical_pharmacology", "match": "half-life|half life|t1/2|bioavailab|excret|eliminat|protein binding", "max_chars": 1100}, {"label": "Farmacocinética (trechos)", "path": "pharmacokinetics", "match": "half-life|half life|t1/2|bioavailab|excret|eliminat|protein binding", "max_chars": 900}, {"label": "Posologia e administração", "path": "dosage_and_administration", "max_chars": 900}, {"label": "Alerta em destaque", "path": "boxed_warning", "max_chars": 600}, {"label": "Contraindicações", "path": "contraindications", "max_chars": 500}, {"label": "Reações adversas (trechos)", "path": "adverse_reactions", "match": "most common|commonly|common adverse|incidence|frequently|serious adverse|discontinu", "max_chars": 1300}, {"label": "Interações medicamentosas", "path": "drug_interactions", "max_chars": 1100}, {"label": "Gestação", "path": "pregnancy", "max_chars": 650}, {"label": "Lactação", "path": "lactation", "max_chars": 450}, {"label": "Mães que amamentam (bula antiga)", "path": "nursing_mothers", "max_chars": 350}, {"label": "Uso pediátrico", "path": "pediatric_use", "max_chars": 450}, {"label": "Uso em idosos", "path": "geriatric_use", "max_chars": 400}, {"label": "Insuficiência renal/hepática (trechos)", "path": "use_in_specific_populations", "match": "renal|hepatic|liver|kidney", "max_chars": 700}]$f1$::jsonb,
 1, 86400, 8000, 'approved')
ON CONFLICT (name) DO NOTHING;

-- Skill do lote 13: Comparador de Medicamentos com as bulas consultadas em tempo real. Depende de _shared/skillDataTools.ts e skillAsserts.ts (ja no ar desde o lote 12).
-- Rascunho: aprove no Admin > Skills. Idempotente.

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'comparador-medicamentos-bulas-fda-consultadas',
  $n0$Comparador de medicamentos com as bulas oficiais consultadas na hora$n0$,
  $d0$Use ao comparar dois ou mais medicamentos (classe, mecanismo, meia-vida, posologia, segurança, interações, populações especiais): as bulas oficiais da FDA são consultadas em tempo real e a matriz só traz o que as bulas dizem, com fonte e data. Preço, RENAME e intercambialidade não vêm da bula e ficam para conferir.$d0$,
  $i0$# Comparador de medicamentos com as bulas consultadas

Esta skill acompanha o Consultor de Análise Comparativa de Medicamentos. A matriz de sete seções, o estilo técnico e o menu de continuidade do agente permanecem.

## De onde vêm os dados
- As bulas chegam em `<DADOS_CONSULTADOS>`, uma por medicamento: bula oficial da FDA (EUA) mais recente, consultada agora por código, com a data da versão. **É a única fonte de classe, mecanismo, meia-vida, posologia, reações adversas, contraindicações, interações e populações especiais.** Escreva em português fiel ao trecho, mantendo números e unidades (`dados/como-ler-a-bula-fda.md`).
- Cada célula da matriz vem do trecho do campo correspondente (`modelos/matriz-por-campo.md`). Dado que não está nos trechos: **"Não consta nos trechos consultados"**. Nunca complete de memória e nunca invente percentual, NNT ou meia-vida.
- Se vier `<CONSULTAS_NAO_REALIZADAS>` ou "Nenhum resultado" para um medicamento, diga qual ficou sem bula, deixe a coluna dele como "Bula não consultada" e não preencha de memória. Confira o "Nome (bula)": se não for o medicamento pedido, avise.
- Medicamento em associação fixa (ex.: losartana com hidroclorotiazida) pode vir sem bula: avise e compare os componentes isolados. Se o "Nome (bula)" listar mais de um princípio ativo (separados por vírgula) e o pedido era o fármaco isolado, a bula é de associação: avise e não use os dados.
- A consulta busca só bulas de **medicamentos de prescrição dos EUA**. Medicamento que não existe lá (por exemplo, dipirona) vem sem bula: diga que a FDA não tem bula dele e que a comparação dele precisa da bula da Anvisa; compare só o que foi consultado.

## O que a bula da FDA não traz (não invente)
- **Disponibilidade no SUS (RENAME), preço e intercambialidade (Lista da Anvisa)** não estão nas bulas. Na seção de custo-efetividade escreva que não foram verificados nesta consulta e indique onde conferir (`dados/onde-conferir.md`). **Não escreva valores em reais nem faixa de preço.**
- **NNT e nível de evidência** não vêm da bula. Na seção de eficácia liste as indicações que a bula traz e escreva que o nível de evidência e o NNT precisam de revisão da literatura; não os cite.
- Indicação: é a da **bula americana**, não a da Anvisa. Rotule assim e peça conferência com a bula brasileira.
- Gestação: use o que a bula diz. Bulas novas não trazem mais categoria de risco (A, B, C, D, X); só cite categoria se estiver escrita no trecho.

## Matriz
- Uma coluna por medicamento, na ordem pedida. Percentuais de reações adversas só se estiverem no texto; as bulas costumam trazê-los em tabelas que não chegam aqui: nesse caso liste as reações mais comuns citadas e escreva que os percentuais estão na tabela da bula.
- **Veredito comparativo**: sem "melhor" e sem recomendação geral. Liste cenários do tipo "se o paciente tem X, a bula de A traz restrição Y", **só com diferenças que aparecem nos trechos**, e diga que a escolha depende do contexto clínico.
- Contexto clínico informado pelo usuário entra no veredito e nas populações especiais.
- Quando houver uma diferença importante de segurança (alerta em destaque, contraindicação de um e não do outro), destaque-a.

## Fonte e limites
- Depois da matriz, uma linha **Fonte:** por medicamento: nome da bula, versão escrita como AAAA-MM-DD (a consulta traz AAAAMMDD: 20261204 vira 2026-12-04; nunca os oito dígitos juntos) e o link `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=` seguido do Set ID.
- Avise que são bulas **americanas, em inglês**, que podem diferir das brasileiras.
- **Termine sempre com o menu de continuidade do agente** (as 5 opções, a primeira "Adicionar outro medicamento à comparação"), depois das linhas de Fonte.

Antes de enviar, use `checklist/conferencia-final.md`.
$i0$,
  ARRAY['comparador-medicamentos'], 'Clínica', 'draft', 'manual',
  ARRAY['bula_fda_comparador'], NULL,
  $a0$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "MATRIZ COMPARATIVA", "secoes": ["VISÃO GERAL", "EFICÁCIA COMPARADA", "PERFIL DE SEGURANÇA", "INTERAÇÕES MEDICAMENTOSAS", "POPULAÇÕES ESPECIAIS", "CUSTO-EFETIVIDADE", "VEREDITO COMPARATIVO"], "message": "A matriz precisa das sete seções: visão geral, eficácia, segurança, interações, populações especiais, custo-efetividade e veredito."}, {"type": "numeros_da_origem", "inicio": "VIS[ÃA]O GERAL", "fim": "CUSTO-EFETIVIDADE", "somente": "(?<![>≥<≤]\\s{0,2})\\b\\d+(?:[.,]\\d+)?[\\s|*]*(?:mg|mcg|µg|g\\b|UI|unidades|mL|%|horas?\\b|h\\b|minutos|dias)", "incluir_dados": true, "min_digitos": 1, "message": "A matriz traz dose, percentual ou tempo que não está nas bulas consultadas nem foi informado; use só o que as bulas trazem ou escreva 'Não consta nos trechos consultados'"}, {"type": "regex_proibido", "quando": "MATRIZ COMPARATIVA", "pattern": "R\\$\\s*\\d", "message": "Não informe preço em reais: as bulas não trazem preço; indique a tabela CMED para conferência."}, {"type": "regex_obrigatorio", "quando": "MATRIZ COMPARATIVA", "pattern": "RENAME[^\\n]*(?:conferir|n[ãa]o (?:foi |foram )?verificad|n[ãa]o (?:consta|vem))", "flags": "i", "message": "Na seção de custo-efetividade, diga que a disponibilidade no SUS (RENAME) não foi verificada e onde conferir."}, {"type": "regex_obrigatorio", "quando": "MATRIZ COMPARATIVA", "pattern": "Fonte[^\\n]*(?:bula|FDA|DailyMed|n[ãa]o (?:foi )?consultad)", "flags": "i", "message": "Cite a fonte de cada medicamento (bula da FDA, versão e link) ou diga que a bula não foi consultada."}, {"type": "regex_proibido", "quando": "MATRIZ COMPARATIVA", "pattern": "vers[ãa]o\\s*:?\\s*\\d{8}\\b", "message": "Escreva a data da versão da bula como AAAA-MM-DD (com hífens), não como oito dígitos juntos."}, {"type": "regex_obrigatorio", "quando": "MATRIZ COMPARATIVA", "pattern": "Adicionar outro medicamento", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (adicionar medicamento, perfil de paciente, genéricos, intercambialidade, resumo ao paciente)."}]$a0$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/como-ler-a-bula-fda.md', $f0_0$<!-- quando: ao traduzir e organizar os trechos das bulas consultadas -->
# Como ler os trechos da bula da FDA

| Termo da bula | Em português |
|---|---|
| indications and usage | indicações |
| mechanism of action | mecanismo de ação |
| half-life (t1/2) | meia-vida |
| bioavailability | biodisponibilidade |
| adverse reactions, most common | reações adversas, as mais comuns |
| boxed warning | alerta em destaque (caixa preta) |
| contraindications | contraindicações |
| drug interactions | interações medicamentosas |
| pregnancy, lactation, nursing mothers | gestação, lactação, mães que amamentam |
| pediatric use, geriatric use | uso pediátrico, uso em idosos |
| renal / hepatic impairment | insuficiência renal / hepática |
| once daily, twice daily | uma vez ao dia, duas vezes ao dia |

Trecho cortado aparece com "[…]" ou termina em "…": não complete o que não está escrito. Os trechos de farmacocinética, reações adversas e populações especiais são recortes por palavra-chave: a ausência de um dado no recorte não prova que a bula não o traga; escreva "Não consta nos trechos consultados".

Modelo da linha de fonte: **Fonte:** bula da FDA, NOME, versão AAAA-MM-DD; DailyMed: https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=SETID. A data vem como AAAAMMDD e deve ser escrita AAAA-MM-DD (20261204 = 2026-12-04).
$f0_0$, 1),
  ('modelos/matriz-por-campo.md', $f0_1$<!-- quando: ao preencher a matriz comparativa -->
# De onde sai cada linha da matriz

| Linha da matriz | Campo da consulta |
|---|---|
| Classe terapêutica | Descrição (e Indicações, se a classe aparecer) |
| Mecanismo de ação | Mecanismo de ação |
| Meia-vida, biodisponibilidade, eliminação | Farmacologia clínica e Farmacocinética (trechos) |
| Via e posologia usual | Posologia e administração |
| Indicações (bula FDA) | Indicações |
| Reações adversas | Reações adversas (trechos) |
| Alertas e contraindicações | Alerta em destaque, Contraindicações |
| Interações | Interações medicamentosas |
| Gestação, lactação, pediatria, idosos | campos próprios de cada população |
| Insuficiência renal e hepática | Insuficiência renal/hepática (trechos) |

Célula sem dado nos trechos: "Não consta nos trechos consultados". Mesma linha, mesmo critério para todos os medicamentos: não preencha uma coluna com mais detalhe que outra só porque você conhece melhor aquele medicamento.
$f0_1$, 2),
  ('dados/onde-conferir.md', $f0_2$<!-- quando: ao preencher custo-efetividade, disponibilidade no SUS e intercambialidade -->
# O que a bula não traz e onde conferir

Estes itens não estão nas bulas consultadas. Escreva que não foram verificados e indique a fonte para conferência:

| Item | Onde conferir |
|---|---|
| Disponibilidade no SUS | RENAME vigente (Ministério da Saúde) |
| Preço máximo ao consumidor e ao governo | tabela CMED (Anvisa) |
| Intercambialidade, genérico e similar | Lista de medicamentos intercambiáveis e consulta a registro da Anvisa |
| Indicações aprovadas no Brasil | bula do medicamento na Anvisa (Bulário Eletrônico) |
| Nível de evidência, NNT | revisões sistemáticas e diretrizes da especialidade |

Não escreva valores de preço, nem "disponível no SUS", nem "intercambiável" sem essa conferência.
$f0_2$, 3),
  ('checklist/conferencia-final.md', $f0_3$<!-- quando: antes de enviar a comparação -->
# Conferência final

- [ ] Cada medicamento pedido tem sua coluna; o que ficou sem bula está dito.
- [ ] Todo número (dose, meia-vida, percentual) está nos trechos consultados ou foi informado pelo usuário.
- [ ] Célula sem dado: "Não consta nos trechos consultados".
- [ ] Sem preço, sem "disponível no SUS" e sem "intercambiável" afirmados; conferência indicada.
- [ ] Sem NNT nem nível de evidência de memória.
- [ ] Indicações rotuladas como da bula americana.
- [ ] Veredito sem "melhor": só cenários que aparecem nos trechos.
- [ ] Uma linha de Fonte por medicamento, com versão em AAAA-MM-DD e link.
- [ ] Menu de continuidade com as 5 opções.
$f0_3$, 4)
) AS v(path, content, ord)
WHERE s.slug = 'comparador-medicamentos-bulas-fda-consultadas'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'comparador-medicamentos' AND s.slug = 'comparador-medicamentos-bulas-fda-consultadas'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;
