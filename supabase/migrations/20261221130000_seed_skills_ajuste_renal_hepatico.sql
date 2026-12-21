-- Consulta a bula oficial da FDA (openFDA/DailyMed): dominio permitido e duas ferramentas de dados (ingrediente unico e associacao).
-- Sem chave funciona (limite menor do openFDA); se quiser mais folga, cadastre a variavel TOOL_OPENFDA_API_KEY no Supabase (chave gratuita do openFDA).
INSERT INTO public.skill_tool_domains (domain, note) VALUES ('api.fda.gov', 'openFDA - bulas oficiais da FDA (DailyMed)')
ON CONFLICT (domain) DO NOTHING;

INSERT INTO public.skill_data_tools (name, title, description, extraction_hint, url_template, auth, params, result_path, fields, max_items, cache_ttl_seconds, timeout_ms, status)
VALUES
('bula_fda_renal_hepatico', 'Bula FDA: ajuste renal e hepatico (ingrediente unico)',
 'Consulta a bula oficial mais recente da FDA de um medicamento de ingrediente unico e devolve so os trechos sobre funcao renal, hepatica e dialise, com a data da versao. Use para dose em insuficiencia renal ou hepatica.',
 $h1$Informe o NOME GENERICO EM INGLES (DCI), sem sal, sem marca e sem dose (ex.: enoxaparina = enoxaparin; amoxicilina = amoxicillin; cefepima = cefepime; vancomicina = vancomycin; Clexane = enoxaparin). Uma chamada por medicamento. Para associacao fixa (ex.: amoxicilina com clavulanato) use bula_fda_combinacao.$h1$,
 $u1$https://api.fda.gov/drug/label.json?search=openfda.generic_name:%22{{generic_name}}%22%20AND%20NOT%20openfda.generic_name:%22and%22&sort=effective_time:desc&limit=1$u1$,
 $x1${"in":"query","name":"api_key","secret":"TOOL_OPENFDA_API_KEY","optional":true}$x1$::jsonb,
 $p1$[{"name": "generic_name", "type": "string", "description": "nome generico em ingles, sem sal nem dose", "required": true}]$p1$::jsonb,
 'results',
 $f1$[{"label": "Nome (bula)", "path": "openfda.generic_name", "max_chars": 120}, {"label": "Marca", "path": "openfda.brand_name", "max_chars": 120}, {"label": "Data da versão da bula (AAAAMMDD)", "path": "effective_time"}, {"label": "Set ID (DailyMed)", "path": "set_id"}, {"label": "Posologia e administração (trechos sobre função renal e hepática)", "path": "dosage_and_administration", "match": "renal|kidney|creatinine clearance|CrCl|hepatic|liver|Child-Pugh|dialysis|hemodialysis", "max_chars": 4500}, {"label": "Uso em populações especiais (trechos)", "path": "use_in_specific_populations", "match": "renal|kidney|creatinine clearance|CrCl|hepatic|liver|Child-Pugh|dialysis|hemodialysis", "max_chars": 4500}, {"label": "Contraindicações (trechos)", "path": "contraindications", "match": "renal|kidney|creatinine clearance|CrCl|hepatic|liver|Child-Pugh|dialysis|hemodialysis", "max_chars": 1000}, {"label": "Farmacologia clínica (trechos)", "path": "clinical_pharmacology", "match": "renal|kidney|hepatic|liver|excret|urine|protein binding|half-life|dialy|metaboli", "max_chars": 3000}, {"label": "Precauções (trechos; bulas em formato antigo)", "path": "precautions", "match": "renal|kidney|creatinine clearance|CrCl|hepatic|liver|Child-Pugh|dialysis|hemodialysis", "max_chars": 2000}]$f1$::jsonb,
 1, 86400, 8000, 'approved'),
('bula_fda_combinacao', 'Bula FDA: ajuste renal e hepatico (associacao fixa)',
 'Consulta a bula oficial mais recente da FDA de uma associacao fixa de dois medicamentos e devolve so os trechos sobre funcao renal, hepatica e dialise, com a data da versao.',
 $h2$Informe o nome em ingles de CADA componente da associacao fixa, sem sal e sem dose (ex.: amoxicilina com clavulanato = amoxicillin e clavulanate; sulfametoxazol com trimetoprima = sulfamethoxazole e trimethoprim).$h2$,
 $u2$https://api.fda.gov/drug/label.json?search=openfda.generic_name:%22{{generic_name}}%22%20AND%20openfda.generic_name:%22{{componente_b}}%22&sort=effective_time:desc&limit=1$u2$,
 $x2${"in":"query","name":"api_key","secret":"TOOL_OPENFDA_API_KEY","optional":true}$x2$::jsonb,
 $p2$[{"name": "generic_name", "type": "string", "description": "primeiro componente, em ingles, sem sal", "required": true}, {"name": "componente_b", "type": "string", "description": "segundo componente, em ingles, sem sal", "required": true}]$p2$::jsonb,
 'results',
 $f2$[{"label": "Nome (bula)", "path": "openfda.generic_name", "max_chars": 120}, {"label": "Marca", "path": "openfda.brand_name", "max_chars": 120}, {"label": "Data da versão da bula (AAAAMMDD)", "path": "effective_time"}, {"label": "Set ID (DailyMed)", "path": "set_id"}, {"label": "Posologia e administração (trechos sobre função renal e hepática)", "path": "dosage_and_administration", "match": "renal|kidney|creatinine clearance|CrCl|hepatic|liver|Child-Pugh|dialysis|hemodialysis", "max_chars": 4500}, {"label": "Uso em populações especiais (trechos)", "path": "use_in_specific_populations", "match": "renal|kidney|creatinine clearance|CrCl|hepatic|liver|Child-Pugh|dialysis|hemodialysis", "max_chars": 4500}, {"label": "Contraindicações (trechos)", "path": "contraindications", "match": "renal|kidney|creatinine clearance|CrCl|hepatic|liver|Child-Pugh|dialysis|hemodialysis", "max_chars": 1000}, {"label": "Farmacologia clínica (trechos)", "path": "clinical_pharmacology", "match": "renal|kidney|hepatic|liver|excret|urine|protein binding|half-life|dialy|metaboli", "max_chars": 3000}, {"label": "Precauções (trechos; bulas em formato antigo)", "path": "precautions", "match": "renal|kidney|creatinine clearance|CrCl|hepatic|liver|Child-Pugh|dialysis|hemodialysis", "max_chars": 2000}]$f2$::jsonb,
 1, 86400, 8000, 'approved')
ON CONFLICT (name) DO NOTHING;

-- Skill do lote 12: Ajuste Renal/Hepatico com a bula consultada em tempo real. Depende de _shared/skillDataTools.ts e skillAsserts.ts (deploy de agent-chat e skill-ab-test).
-- Rascunho: aprove no Admin > Skills. Idempotente.

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'ajuste-renal-hepatico-bula-consultada',
  $n0$Ajuste renal e hepático com a bula oficial consultada na hora$n0$,
  $d0$Use ao orientar ajuste de dose por função renal (ClCr, diálise) ou hepática (Child-Pugh): a bula oficial da FDA é consultada em tempo real e a tabela de ajuste só traz o que a bula diz, com fonte e data; sem recomendação na bula, o agente diz isso em vez de inventar dose.$d0$,
  $i0$# Ajuste renal e hepático com a bula consultada

Esta skill acompanha o Orientador de Ajuste Renal e Hepático de Doses. A coleta de dados, as tabelas, os alertas e o menu de continuidade do agente permanecem.

## De onde vêm os números de dose
- Os trechos da bula chegam em `<DADOS_CONSULTADOS>`: é a bula oficial da FDA (EUA) mais recente do medicamento, consultada agora por código, com a data da versão. **É a única fonte de dose, faixa de função e percentual de ajuste.** Escreva em português fiel ao trecho, mantendo números e unidades como estão (`dados/como-ler-a-bula-fda.md`).
- Se vier `<CONSULTAS_NAO_REALIZADAS>`, a bula não foi consultada: diga isso, **não preencha dose de memória** e indique onde conferir (bula brasileira da Anvisa, Micromedex, UpToDate, Drug Prescribing in Renal Failure).
- Confira se o "Nome (bula)" é o medicamento pedido. Se for outro, ou uma associação quando o pedido era o fármaco isolado, avise.

## Função do paciente
- Use `<RESULTADOS_CALCULADOS>` (Cockcroft-Gault, Child-Pugh) ou o valor que o usuário informou. Não estime função que não foi dada.
- As bulas costumam usar o **clearance de creatinina (Cockcroft-Gault)**. Use a medida que a bula citar e **não converta** TFG em ClCr. Se o usuário trouxe só uma TFG estimada, diga que a bula usa outra medida.

## Tabelas de ajuste
- Preencha cada faixa **só com o que o trecho diz**. Faixa que a bula não traz: "Sem recomendação específica na bula consultada". Não interpole entre faixas nem complete hemodiálise, diálise peritoneal ou CRRT que a bula não cita.
- Diga em que faixa o paciente se encaixa e qual é a recomendação da bula para ela. **Não faça a conta da nova dose**: escreva a regra como a bula (por exemplo, "metade da dose usual") e deixe o cálculo ao prescritor.
- Se o trecho remete a uma tabela de doses ("as follows", "Table 1") que **não veio** no texto consultado, diga que a bula traz a tabela e que ela não pôde ser lida aqui; peça conferência na bula. Não reconstrua a tabela.
- Colunas como **Intervalo**: preencha só se o trecho disser; senão escreva "—" (não repita "1 vez ao dia" por hábito). A faixa > 60 mL/min é "Dose usual da bula", sem número seu.
- Bula que diz que não há ajuste, que o uso deve ser evitado ou que é contraindicado em determinada faixa: coloque isso em destaque nos alertas.
- Perfil farmacocinético, metabólitos e ligação proteica: só se estiverem nos trechos; senão "não consta nos trechos consultados".

## Fonte e limites
- Feche com a linha **Fonte:** bula da FDA, nome, data da versão escrita como AAAA-MM-DD (a consulta traz AAAAMMDD: 20261204 vira 2026-12-04; nunca escreva os oito dígitos juntos) e o link `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=` seguido do Set ID.
- Avise que é a bula **americana, em inglês**: o ajuste costuma coincidir com a brasileira, mas não sempre, e o prescritor confere a bula da Anvisa e a diretriz do serviço.
- Alternativas terapêuticas: só o **nome** e uma razão geral e prudente (por exemplo, "menor dependência da eliminação renal"), **sem dose, sem exame de monitoramento e sem dado farmacocinético que não esteja nos trechos**. Na coluna "Necessita ajuste?" escreva "Conferir na bula própria", não afirme.
- **Termine sempre com o menu de continuidade do agente** (as 5 opções, a primeira "Ajustar outro medicamento para o mesmo paciente"), depois da linha de Fonte.

Antes de enviar, use `checklist/conferencia-final.md`.
$i0$,
  ARRAY['ajuste-renal-hepatico'], 'Clínica', 'draft', 'manual',
  ARRAY['bula_fda_renal_hepatico','bula_fda_combinacao','calc_clearance_cg','calc_child_pugh'], NULL,
  $a0$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "Ajuste Posol[óo]gico\\s*:", "secoes": ["Perfil Farmacocinético Relevante", "Ajuste por Função RENAL", "Ajuste por Função HEPÁTICA", "Alertas Críticos", "Monitoramento Recomendado", "Alternativas Terapêuticas"], "message": "A orientação precisa do perfil farmacocinético, do ajuste renal, do ajuste hepático, dos alertas, do monitoramento e das alternativas."}, {"type": "numeros_da_origem", "inicio": "Ajuste Posol[óo]gico\\s*:[^\\n]*", "fim": "Alternativas Terap", "somente": "(?<![>≥<≤]\\s{0,2})\\b\\d+(?:[.,]\\d+)?[\\s|*]*(?:mg|mcg|µg|g\\b|UI|unidades|mL|%)", "ignorar": ["> 60", "30-59", "15-29", "< 15"], "incluir_dados": true, "min_digitos": 1, "message": "A orientação traz dose, percentual ou faixa que não está na bula consultada nem foi informada; use só o que a bula traz ou escreva 'sem recomendação específica na bula consultada'"}, {"type": "regex_obrigatorio", "quando": "Ajuste Posol[óo]gico\\s*:", "pattern": "Fonte[^\\n]*(?:bula|FDA|DailyMed|n[ãa]o (?:foi )?consultad)", "flags": "i", "message": "Cite a fonte (bula da FDA, versão e link) ou diga que a bula não foi consultada."}, {"type": "regex_proibido", "quando": "Ajuste Posol[óo]gico\\s*:", "pattern": "vers[ãa]o\\s*:?\\s*\\d{8}\\b", "message": "Escreva a data da versão da bula como AAAA-MM-DD (com hífens), não como oito dígitos juntos."}, {"type": "regex_obrigatorio", "quando": "Ajuste Posol[óo]gico\\s*:", "pattern": "Ajustar outro medicamento", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (outro medicamento, TFG, interações, tabela consolidada, monitoramento)."}]$a0$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/como-ler-a-bula-fda.md', $f0_0$<!-- quando: ao traduzir e organizar os trechos da bula consultada -->
# Como ler os trechos da bula da FDA

| Termo da bula | Em português |
|---|---|
| renal impairment, renal insufficiency | insuficiência renal |
| creatinine clearance (CrCl, CLcr) | clearance de creatinina |
| hepatic impairment (Child-Pugh A, B, C) | insuficiência hepática |
| dose adjustment, dosage reduction | ajuste ou redução de dose |
| no dosage adjustment is necessary | não é necessário ajuste de dose |
| avoid use, not recommended | evitar o uso, não recomendado |
| contraindicated | contraindicado |
| hemodialysis, peritoneal dialysis, CRRT | hemodiálise, diálise peritoneal, terapia renal substitutiva contínua |
| every 12 hours, twice daily | a cada 12 horas, duas vezes ao dia |
| usual dose, recommended dose | dose usual, dose recomendada |

Seções que trazem o ajuste: "Dosage and Administration" (ajuste por função), "Use in Specific Populations" (renal e hepática) e "Clinical Pharmacology" (eliminação e metabolismo). Bulas em formato antigo usam "Precautions". Trecho cortado aparece com "[…]": não complete o que não está escrito.

Modelo da linha de fonte: **Fonte:** bula da FDA, NOME, versão AAAA-MM-DD; DailyMed: https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=SETID. A data vem como AAAAMMDD e deve ser escrita AAAA-MM-DD (20261204 = 2026-12-04).

Algumas bulas trazem a tabela de ajuste como imagem; ela não chega no texto. Nesse caso o trecho cita a tabela mas não mostra os valores: avise e não invente.

Se a bula do medicamento não tem trecho sobre função renal ou hepática, escreva "A bula consultada não traz recomendação de ajuste para esta condição" e oriente conferir outras fontes. Ausência de trecho não prova que não há ajuste.
$f0_0$, 1),
  ('modelos/ficha-de-ajuste.md', $f0_1$<!-- quando: ao preencher as tabelas de ajuste renal e hepático -->
# Preenchimento das tabelas

Mantenha as tabelas do agente (faixas de TFG, Child-Pugh). Em cada célula de "Dose Recomendada":

- o que a bula diz, em português, com os números dela ("clearance abaixo de 30 mL/min: reduzir a dose para 1 mg/kg uma vez ao dia"); ou
- "Sem recomendação específica na bula consultada".

Em "Observações", escreva a rotulagem da bula (evitar, contraindicado, usar com cautela) e a exigência de monitoramento que ela cita. Linha da faixa em que o paciente se encaixa: marque com ➜ e repita a recomendação em uma frase abaixo da tabela.

Rodapé obrigatório: Fonte (nome, versão e link da bula) e o aviso de que é bula americana, a conferir com a bula da Anvisa.
$f0_1$, 2),
  ('checklist/conferencia-final.md', $f0_2$<!-- quando: antes de enviar a orientação -->
# Conferência final

- [ ] O nome da bula consultada é o do medicamento pedido (ou o desvio foi avisado).
- [ ] Toda dose, faixa e percentual vêm dos trechos consultados ou do usuário.
- [ ] Faixa sem recomendação na bula: "Sem recomendação específica na bula consultada".
- [ ] Função do paciente de código ou informada, sem estimativa minha; medida igual à da bula.
- [ ] Nova dose não calculada por mim.
- [ ] Consulta não realizada: dito claramente, sem dose de memória.
- [ ] Linha de fonte com a versão em AAAA-MM-DD (com hífens), link e aviso de bula americana.
- [ ] Coluna Intervalo só com o que a bula diz; senão "—".
- [ ] Alternativas sem dose.
- [ ] Menu de continuidade com as 5 opções.
$f0_2$, 3)
) AS v(path, content, ord)
WHERE s.slug = 'ajuste-renal-hepatico-bula-consultada'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'ajuste-renal-hepatico' AND s.slug = 'ajuste-renal-hepatico-bula-consultada'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;
