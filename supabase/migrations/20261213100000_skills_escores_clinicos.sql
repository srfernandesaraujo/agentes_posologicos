-- Lote 3: skill escores-clinicos (ferramentas calc_ckd_epi, calc_cha2ds2vasc, calc_hasbled, calc_curb65, calc_child_pugh, calc_meld). Idempotente.

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source, tools)
VALUES ($sk$escores-clinicos$sk$, $sk$Escores clínicos e função renal/hepática (calculados por código)$sk$, $sk$Use quando o pedido pedir TFG por CKD-EPI, CHA₂DS₂-VASc, HAS-BLED, CURB-65, Child-Pugh ou MELD/MELD-Na. Os números vêm de ferramentas em código. Não use para escolher anticoagulante, antibiótico ou dose, nem para clearance de creatinina de ajuste de dose (use Cockcroft-Gault, outra skill).$sk$, $sk$## Como esta skill funciona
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
- Não recomende iniciar, suspender ou trocar medicamento com base no escore.$sk$, $sk$Clínica$sk$, 'draft', 'manual', ARRAY[$sk$calc_ckd_epi$sk$, $sk$calc_cha2ds2vasc$sk$, $sk$calc_hasbled$sk$, $sk$calc_curb65$sk$, $sk$calc_child_pugh$sk$, $sk$calc_meld$sk$]::text[])
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT id, $sk$referencias/limites-e-usos-dos-escores.md$sk$, $sk$<!-- quando: ao interpretar o resultado de um escore, ao pedir os dados mínimos, ou quando o usuário pergunta para que serve cada escore -->
# Limites e usos dos escores

| Escore | Dados mínimos | Para que serve | O que NÃO decide |
|---|---|---|---|
| CKD-EPI 2021 | idade, sexo, creatinina | Estadiar DRC (KDIGO G1–G5) | Ajuste de dose (a maioria das bulas usa Cockcroft-Gault) |
| CHA₂DS₂-VASc | ICC, HAS, idade, DM, AVC/AIT/TE, doença vascular, sexo | Risco tromboembólico na FA não valvar | Escolha do anticoagulante; não vale em estenose mitral moderada/grave ou prótese valvar mecânica |
| HAS-BLED | 9 itens (PAS, renal, hepático, AVC, sangramento, INR lábil, idade, fármacos, álcool) | Apontar fatores de sangramento modificáveis | Suspensão da anticoagulação |
| CURB-65 | confusão, ureia, FR, PA, idade | Gravidade da pneumonia comunitária e local de cuidado | Antibiótico; considerar também SpO₂ e contexto |
| Child-Pugh | bilirrubina, albumina, INR, ascite, encefalopatia | Classificar cirrose (A/B/C) | Dose: depende da bula de cada fármaco |
| MELD / MELD-Na | bilirrubina, INR, creatinina (± sódio, diálise) | Gravidade e priorização em transplante | Dose; não é medida de função hepática para ajuste |

## Observações de conferência
- CHA₂DS₂-VASc: idade ≥ 75 vale 2; idade 65–74 vale 1; AVC/AIT/TE vale 2; sexo feminino vale 1.
- CURB-65 usa ureia > 7 mmol/L (≈ 42 mg/dL, BUN > 19 mg/dL).
- Para MELD, valores < 1 viram 1, creatinina máxima 4 (ou 4 se diálise), sódio entre 125 e 137.
- Ascite "controlada com diurético" conta como leve no Child-Pugh; encefalopatia controlada com medicação conta como grau 1–2.
- Revise as versões das diretrizes antes de usar em decisão: pontos de corte de risco mudam.$sk$, 0 FROM public.library_skills WHERE slug = $sk$escores-clinicos$sk$
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content, sort_order = EXCLUDED.sort_order;
