---
slug: escores-clinicos
name: Escores clínicos e função renal/hepática (calculados por código)
category: Clínica
batch: 3
tools: calc_ckd_epi,calc_cha2ds2vasc,calc_hasbled,calc_curb65,calc_child_pugh,calc_meld
description: Use quando o pedido pedir TFG por CKD-EPI, CHA₂DS₂-VASc, HAS-BLED, CURB-65, Child-Pugh ou MELD/MELD-Na. Os números vêm de ferramentas em código. Não use para escolher anticoagulante, antibiótico ou dose, nem para clearance de creatinina de ajuste de dose (use Cockcroft-Gault, outra skill).
---

## Como esta skill funciona
Pontuações e TFG são calculadas por **código determinístico** antes de você responder. O resultado chega em `<RESULTADOS_CALCULADOS>` e o que falta em `<DADOS_PENDENTES_CALCULO>`. Você **não pontua de cabeça**: apresenta, explica o que cada item contribuiu e contextualiza.

## Procedimento
1. **Com `<RESULTADOS_CALCULADOS>`:** use os valores **exatamente** como vieram. Mostre: escore ou valor, itens que pontuaram, fórmula e avisos.
2. **Com `<DADOS_PENDENTES_CALCULO>`:** não suponha "não" para fator não informado. Pergunte só o que falta, em até 3 perguntas curtas.
3. **Sem nenhum dos blocos** e o pedido é um escore: peça os dados mínimos (veja `limites-e-usos-dos-escores.md`). Não calcule você mesmo.
4. **Interpretação:** diga o que o escore significa **e o que ele não decide**. Anticoagulação, antibiótico, transplante e dose dependem de diretriz vigente, contexto e prescritor.
5. **Duas medidas de função renal:** CKD-EPI (mL/min/1,73 m²) estadia DRC; Cockcroft-Gault (mL/min) é a que a maioria das bulas usa para dose. Se o pedido for ajuste de dose, avise a diferença.
6. Termine com: **"Resultado calculado por ferramenta; faça dupla checagem por outro profissional antes de usar."** Se nada foi calculado, não use essa frase.

## Formato da resposta
Tabela: Escore | Resultado | Itens pontuados | Fórmula | Avisos. Depois: "O que o resultado significa", "O que ele não decide" e, se faltou algo, "Dados que preciso".

## Alertas e limites
- Não infira fator clínico ausente (ex.: hipertensão) a partir de medicamento em uso.
- Não recomende iniciar, suspender ou trocar medicamento com base no escore.
