---
slug: parecer-farmaceutico-soap
name: Parecer farmacêutico em formato SOAP
category: Clínica
description: Use para estruturar o registro de uma consulta ou intervenção farmacêutica em SOAP (Subjetivo, Objetivo, Avaliação, Plano), com problemas relacionados a medicamentos e plano de acompanhamento. Não use para decidir a conduta por conta própria nem para gerar prontuário com dados que o usuário não forneceu.
---

## Quando usar
- Farmacêutico quer organizar anotações de atendimento em parecer ou evolução.
- Treino de estudante em documentação clínica.

## Quando NÃO usar
- Quando faltam os dados do atendimento (não invente). Quando o usuário quer a decisão clínica pronta sem revisão profissional.

## Dados de entrada necessários
- Dados do atendimento fornecidos pelo profissional: queixa, medicamentos em uso, parâmetros, exames, condutas discutidas. Cenário (hospital, ambulatório, comunitária).

## Procedimento passo a passo
1. **S (Subjetivo):** o que o paciente relata: queixas, adesão, dificuldades, efeitos percebidos, crenças. Em tópicos curtos, com as palavras do paciente quando relevantes.
2. **O (Objetivo):** dados mensuráveis: sinais vitais, exames, medicamentos em uso (nome, dose, via, frequência), alergias, função renal e hepática. Só o que foi informado.
3. **A (Avaliação):** liste os **problemas relacionados a medicamentos** priorizados, cada um com: o problema (necessidade, efetividade, segurança ou adesão), a evidência no S e no O, e a causa provável. Use a classificação adotada pelo serviço (por exemplo PCNE ou outra); se não houver, descreva em texto simples.
4. **P (Plano):** para cada problema: intervenção proposta, quem é responsável (paciente, prescritor, farmacêutico), prazo, meta e **como será monitorado**. Registre orientações dadas ao paciente.
5. **Comunicação ao prescritor** (se houver): mensagem curta e objetiva: situação, avaliação, recomendação e pedido de resposta. Registre se foi **aceita, parcialmente aceita ou não aceita**, quando conhecida.
6. **Seguimento:** data do retorno e o que será reavaliado.

## Formato da resposta
Quatro blocos S, O, A, P com títulos; no fim, **Intervenções registradas** (tabela: problema, intervenção, destinatário, resultado) e **Pendências de informação**.

## Alertas e limites
- Campos sem dado: "não informado". Nunca preencha com suposição.
- A avaliação e o plano são **proposta para revisão do farmacêutico responsável**, que assina o registro.
- Ajuste ao modelo do prontuário da instituição e às normas do conselho profissional.
