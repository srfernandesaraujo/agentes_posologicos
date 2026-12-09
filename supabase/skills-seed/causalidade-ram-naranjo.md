---
slug: causalidade-ram-naranjo
name: Causalidade de reação adversa (Naranjo)
category: Clínica
batch: 2
tools: calc_naranjo
description: Use quando o usuário quiser avaliar a causalidade entre um medicamento e uma suspeita de reação adversa (RAM) pela escala de Naranjo. A pontuação é calculada por código. Não use para decidir suspensão do medicamento nem para notificar sem os dados do caso.
---

## Como esta skill funciona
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
- Registre sempre o medicamento suspeito, a dose, as datas e os medicamentos concomitantes.
