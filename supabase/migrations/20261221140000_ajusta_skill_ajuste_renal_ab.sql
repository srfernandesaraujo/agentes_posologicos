-- Ajuste da skill do Ajuste Renal/Hepatico apos A/B: intervalo so se a bula disser, data da versao em AAAA-MM-DD, alternativas sem dose nem monitoramento inventado, menu final obrigatorio. Idempotente.

UPDATE public.library_skills SET instructions_md = $i0$# Ajuste renal e hepático com a bula consultada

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
  asserts = $a0$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "Ajuste Posol[óo]gico\\s*:", "secoes": ["Perfil Farmacocinético Relevante", "Ajuste por Função RENAL", "Ajuste por Função HEPÁTICA", "Alertas Críticos", "Monitoramento Recomendado", "Alternativas Terapêuticas"], "message": "A orientação precisa do perfil farmacocinético, do ajuste renal, do ajuste hepático, dos alertas, do monitoramento e das alternativas."}, {"type": "numeros_da_origem", "inicio": "Ajuste Posol[óo]gico\\s*:[^\\n]*", "fim": "Alternativas Terap", "somente": "(?<![>≥<≤]\\s{0,2})\\b\\d+(?:[.,]\\d+)?[\\s|*]*(?:mg|mcg|µg|g\\b|UI|unidades|mL|%)", "ignorar": ["> 60", "30-59", "15-29", "< 15"], "incluir_dados": true, "min_digitos": 1, "message": "A orientação traz dose, percentual ou faixa que não está na bula consultada nem foi informada; use só o que a bula traz ou escreva 'sem recomendação específica na bula consultada'"}, {"type": "regex_obrigatorio", "quando": "Ajuste Posol[óo]gico\\s*:", "pattern": "Fonte[^\\n]*(?:bula|FDA|DailyMed|n[ãa]o (?:foi )?consultad)", "flags": "i", "message": "Cite a fonte (bula da FDA, versão e link) ou diga que a bula não foi consultada."}, {"type": "regex_proibido", "quando": "Ajuste Posol[óo]gico\\s*:", "pattern": "vers[ãa]o\\s*:?\\s*\\d{8}\\b", "message": "Escreva a data da versão da bula como AAAA-MM-DD (com hífens), não como oito dígitos juntos."}, {"type": "regex_obrigatorio", "quando": "Ajuste Posol[óo]gico\\s*:", "pattern": "Ajustar outro medicamento", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (outro medicamento, TFG, interações, tabela consolidada, monitoramento)."}]$a0$::jsonb
WHERE slug = 'ajuste-renal-hepatico-bula-consultada';

UPDATE public.library_skill_files SET content = $f0_0$<!-- quando: ao traduzir e organizar os trechos da bula consultada -->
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
$f0_0$
WHERE path = 'dados/como-ler-a-bula-fda.md' AND skill_id = (SELECT id FROM public.library_skills WHERE slug = 'ajuste-renal-hepatico-bula-consultada');

UPDATE public.library_skill_files SET content = $f0_1$<!-- quando: ao preencher as tabelas de ajuste renal e hepático -->
# Preenchimento das tabelas

Mantenha as tabelas do agente (faixas de TFG, Child-Pugh). Em cada célula de "Dose Recomendada":

- o que a bula diz, em português, com os números dela ("clearance abaixo de 30 mL/min: reduzir a dose para 1 mg/kg uma vez ao dia"); ou
- "Sem recomendação específica na bula consultada".

Em "Observações", escreva a rotulagem da bula (evitar, contraindicado, usar com cautela) e a exigência de monitoramento que ela cita. Linha da faixa em que o paciente se encaixa: marque com ➜ e repita a recomendação em uma frase abaixo da tabela.

Rodapé obrigatório: Fonte (nome, versão e link da bula) e o aviso de que é bula americana, a conferir com a bula da Anvisa.
$f0_1$
WHERE path = 'modelos/ficha-de-ajuste.md' AND skill_id = (SELECT id FROM public.library_skills WHERE slug = 'ajuste-renal-hepatico-bula-consultada');

UPDATE public.library_skill_files SET content = $f0_2$<!-- quando: antes de enviar a orientação -->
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
$f0_2$
WHERE path = 'checklist/conferencia-final.md' AND skill_id = (SELECT id FROM public.library_skills WHERE slug = 'ajuste-renal-hepatico-bula-consultada');

