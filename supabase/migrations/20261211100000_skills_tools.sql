-- Camada determinística: skills declaram ferramentas (código) que o roteador executa antes da resposta.
-- Fonte das skills deste lote: supabase/skills-seed/*.md com "batch: 2". Idempotente.
ALTER TABLE public.library_skills ADD COLUMN IF NOT EXISTS tools TEXT[] NULL;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source, tools)
VALUES ($sk$calculos-posologicos$sk$, $sk$Cálculos posológicos (executados por código)$sk$, $sk$Use quando o pedido envolver cálculo de superfície corporal (ASC), clearance de creatinina, dose de carboplatina por Calvert, dose por mg/kg ou mg/m², velocidade de infusão ou volume a aspirar. Os números vêm de ferramentas em código, não do modelo. Não use para decidir conduta clínica nem para ajuste de dose que dependa de bula/protocolo.$sk$, $sk$## Como esta skill funciona
Os cálculos são feitos por **código determinístico** antes de você responder. Os resultados chegam num bloco `<RESULTADOS_CALCULADOS>` e o que falta chega em `<DADOS_PENDENTES_CALCULO>`. Você **não calcula de cabeça**: apresenta, explica e contextualiza.

## Procedimento
1. **Se houver `<RESULTADOS_CALCULADOS>`:** use os valores **exatamente** como vieram (inclusive arredondamento). Mostre para cada cálculo: entradas com unidade, fórmula, resultado e os avisos.
2. **Se houver `<DADOS_PENDENTES_CALCULO>`:** não estime nem "assuma valores típicos". Pergunte só o que falta, em até 3 perguntas curtas. Se um valor foi sinalizado como fora do plausível, confirme a unidade com o usuário (ex.: altura em metros em vez de cm).
3. **Se não houver nenhum dos blocos** e o pedido é um cálculo: peça os dados mínimos (consulte `dados-minimos-por-calculo.md` se disponível). Não calcule você mesmo.
4. **Carboplatina (Calvert):** "AUC" é a **área sob a curva** alvo do protocolo (mg/mL·min), não a superfície corporal. A dose depende da TFG; confirme o método de estimativa da TFG e o teto usado pelo serviço. Se o resultado excedeu o teto, explique que a TFG foi limitada.
5. **Contexto clínico depois do número:** diga o que o resultado significa e o que conferir (política do serviço, dose máxima, bula/protocolo). Não ajuste dose por conta própria.
6. Termine com: **"Resultado calculado por ferramenta; faça dupla checagem por outro profissional antes de usar."**

## Formato da resposta
Tabela ou lista: Cálculo | Entradas | Fórmula | Resultado | Avisos. Depois: "O que conferir" e, se faltou algo, "Dados que preciso".

## Alertas e limites
- Os resultados são estimativas matemáticas para apoio; a decisão é do profissional responsável.
- Nunca altere um número calculado pela ferramenta. Se achar que o resultado destoa do esperado, diga isso e peça conferência dos dados de entrada.
- Pacientes pediátricos, obesos, idosos frágeis e função renal instável: destaque as limitações das fórmulas.$sk$, $sk$Clínica$sk$, 'draft', 'manual', ARRAY[$sk$calc_asc$sk$, $sk$calc_clearance_cg$sk$, $sk$calc_calvert$sk$, $sk$calc_dose_mg_kg$sk$, $sk$calc_dose_m2$sk$, $sk$calc_infusao$sk$, $sk$calc_volume_dose$sk$]::text[])
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$referencias/formulas-e-limites.md$sk$, $sk$<!-- quando: ao explicar as fórmulas usadas, seus limites de validade e o que conferir antes de usar o resultado -->
# Fórmulas das ferramentas e seus limites

| Ferramenta | Fórmula | Limites e cuidados |
|---|---|---|
| ASC (Mosteller) | √[(altura cm × peso kg) / 3600] | padrão da maioria dos serviços de oncologia; Du Bois dá valores muito próximos |
| ASC (Du Bois) | 0,007184 × altura^0,725 × peso^0,425 | só se o serviço adota |
| Cockcroft-Gault | [(140 − idade) × peso × (0,85 se F)] / (72 × creatinina) | estimativa para creatinina estável; menos confiável em obesidade, caquexia, idosos muito frágeis e criança; peso ideal = Devine; ajustado = ideal + 0,4 × (real − ideal) |
| Calvert | dose (mg) = AUC alvo × (TFG + 25) | TFG com teto (comumente 125 mL/min) para evitar superdosagem; o método de TFG influencia muito a dose |
| Dose mg/kg | dose × peso | verifique dose máxima absoluta e qual peso (real, ideal) o protocolo usa |
| Dose mg/m² | dose × ASC | verifique dose máxima e arredondamento permitido pelo serviço (variação aceitável da dose) |
| Infusão | mL/h = volume ÷ tempo × 60; gotas/min = volume × fator ÷ tempo (20 macro; 60 micro) | confirme o fator do equipo e se o fármaco exige bomba |
| Volume a aspirar | dose ÷ concentração | não avalia compatibilidade, diluente ou estabilidade |

## Sempre conferir
- Unidades de entrada (kg, cm, mg/dL) e arredondamento.
- Política institucional (limite de ASC, teto de TFG, variação de dose aceitável, peso a usar).
- Bula e protocolo do medicamento.$sk$, 0 FROM public.library_skills WHERE slug = $sk$calculos-posologicos$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source, tools)
VALUES ($sk$causalidade-ram-naranjo$sk$, $sk$Causalidade de reação adversa (Naranjo)$sk$, $sk$Use quando o usuário quiser avaliar a causalidade entre um medicamento e uma suspeita de reação adversa (RAM) pela escala de Naranjo. A pontuação é calculada por código. Não use para decidir suspensão do medicamento nem para notificar sem os dados do caso.$sk$, $sk$## Como esta skill funciona
A pontuação e a classificação (definida, provável, possível, duvidosa) são calculadas por **código**. Seu papel é conduzir as 10 perguntas com o usuário e interpretar o resultado.

## Procedimento
1. **Identifique o par medicamento–evento** e a cronologia (início do medicamento, início do evento, suspensão, evolução). Se faltar, pergunte.
2. **Conduza as 10 perguntas de Naranjo** (ver `escala-naranjo.md`). Pergunte só as que o usuário ainda não respondeu, em blocos curtos. **Não responda por ele**: se o dado não existe, a resposta é "não sei" (vale 0 ponto).
3. **Se houver `<RESULTADOS_CALCULADOS>`:** apresente a pontuação e a categoria exatamente como vieram, com a tabela de respostas e os pontos de cada uma.
4. **Se houver `<DADOS_PENDENTES_CALCULO>`:** liste as perguntas que faltam; não estime.
5. **Interprete:** o que sustenta e o que enfraquece a causalidade (causas alternativas, cronologia, reexposição). Aponte dados que, se obtidos, mudariam a classificação.
6. **Próximos passos:** discutir com o prescritor, considerar notificação ao sistema de farmacovigilância (por exemplo, o VigiMed da Anvisa) conforme o serviço, e seguimento do paciente.

## Formato da resposta
Tabela: # | Pergunta | Resposta | Pontos. Depois: **Pontuação e categoria**, **Leitura clínica**, **O que falta para firmar a causalidade**, **Próximos passos**.

## Alertas e limites
- A escala apoia a avaliação; **não** decide sozinha suspender o medicamento nem a conduta.
- Eventos graves ou ameaçadores à vida: oriente avaliação clínica imediata antes da pontuação.
- Registre sempre o medicamento suspeito, a dose, as datas e os medicamentos concomitantes.$sk$, $sk$Clínica$sk$, 'draft', 'manual', ARRAY[$sk$calc_naranjo$sk$]::text[])
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$referencias/escala-naranjo.md$sk$, $sk$<!-- quando: ao conduzir as perguntas da escala de Naranjo e explicar a pontuação de cada resposta -->
# Escala de Naranjo (probabilidade de RAM)

| # | Pergunta | Sim | Não | Não sei |
|---|---|---|---|---|
| 1 | Há relatos conclusivos prévios desta reação? | +1 | 0 | 0 |
| 2 | O evento surgiu depois da administração do medicamento suspeito? | +2 | −1 | 0 |
| 3 | A reação melhorou ao suspender o medicamento ou ao usar antagonista específico? | +1 | 0 | 0 |
| 4 | A reação reapareceu ao readministrar o medicamento? | +2 | −1 | 0 |
| 5 | Existem causas alternativas que poderiam explicar a reação? | −1 | +2 | 0 |
| 6 | A reação ocorreu com placebo? | −1 | +1 | 0 |
| 7 | O medicamento foi detectado no sangue em concentração tóxica? | +1 | 0 | 0 |
| 8 | A reação foi mais intensa com aumento da dose ou menos intensa com redução? | +1 | 0 | 0 |
| 9 | O paciente teve reação semelhante em exposição anterior ao mesmo medicamento ou a similar? | +1 | 0 | 0 |
| 10 | O evento foi confirmado por evidência objetiva (exame, medida)? | +1 | 0 | 0 |

## Classificação
**≥ 9** definida · **5–8** provável · **1–4** possível · **≤ 0** duvidosa.

## Observações práticas
- A pergunta 4 (reexposição) quase nunca se aplica por segurança: "não sei" é comum e esperado.
- A pergunta 6 (placebo) raramente é conhecida na prática clínica.
- A escala não distingue gravidade; gravidade e evitabilidade são avaliadas à parte.
- Referência original: Naranjo CA et al., Clin Pharmacol Ther 1981.$sk$, 0 FROM public.library_skills WHERE slug = $sk$causalidade-ram-naranjo$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;
