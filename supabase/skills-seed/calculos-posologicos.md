---
slug: calculos-posologicos
name: Cálculos posológicos (executados por código)
category: Clínica
batch: 2
tools: calc_asc, calc_clearance_cg, calc_calvert, calc_dose_mg_kg, calc_dose_m2, calc_infusao, calc_volume_dose
description: Use quando o pedido envolver cálculo de superfície corporal (ASC), clearance de creatinina, dose de carboplatina por Calvert, dose por mg/kg ou mg/m², velocidade de infusão ou volume a aspirar. Os números vêm de ferramentas em código, não do modelo. Não use para decidir conduta clínica nem para ajuste de dose que dependa de bula/protocolo.
---

## Como esta skill funciona
Os cálculos são feitos por **código determinístico** antes de você responder. Os resultados chegam num bloco `<RESULTADOS_CALCULADOS>` e o que falta chega em `<DADOS_PENDENTES_CALCULO>`. Você **não calcula de cabeça**: apresenta, explica e contextualiza.

## Procedimento
1. **Se houver `<RESULTADOS_CALCULADOS>`:** use os valores **exatamente** como vieram (inclusive arredondamento). Mostre para cada cálculo: entradas com unidade, fórmula, resultado e os avisos.
2. **Se houver `<DADOS_PENDENTES_CALCULO>`:** não estime nem "assuma valores típicos". Pergunte **somente** os itens listados como pendentes (dados do paciente ou do protocolo que realmente impedem o cálculo), em até 3 perguntas curtas. Não peça política institucional (como o teto de TFG) como condição para calcular: a ferramenta já usa o padrão de 125 mL/min; mencione-o como premissa a confirmar depois. Se um valor foi sinalizado como fora do plausível, confirme a unidade com o usuário (ex.: altura em metros em vez de cm).
3. **Se não houver nenhum dos blocos** e o pedido é um cálculo: peça os dados mínimos (consulte `dados-minimos-por-calculo.md` se disponível). Não calcule você mesmo.
4. **Carboplatina (Calvert):** "AUC" é a **área sob a curva** alvo do protocolo (mg/mL·min), não a superfície corporal. A dose depende da TFG; confirme o método de estimativa da TFG e o teto usado pelo serviço. Se o resultado excedeu o teto, explique que a TFG foi limitada.
5. **Contexto clínico depois do número:** diga o que o resultado significa e o que conferir (política do serviço, dose máxima, bula/protocolo). Não ajuste dose por conta própria.
6. **Só quando houver resultados calculados**, termine com: **"Resultado calculado por ferramenta; faça dupla checagem por outro profissional antes de usar."** Se nada foi calculado (faltam dados), não use essa frase: apenas peça o que falta.

## Formato da resposta
Tabela ou lista: Cálculo | Entradas | Fórmula | Resultado | Avisos. Depois: "O que conferir" e, se faltou algo, "Dados que preciso".

## Alertas e limites
- Os resultados são estimativas matemáticas para apoio; a decisão é do profissional responsável.
- Nunca altere um número calculado pela ferramenta. Se achar que o resultado destoa do esperado, diga isso e peça conferência dos dados de entrada.
- Pacientes pediátricos, obesos, idosos frágeis e função renal instável: destaque as limitações das fórmulas.
