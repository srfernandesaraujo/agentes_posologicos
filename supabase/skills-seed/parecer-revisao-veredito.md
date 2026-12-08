---
slug: parecer-revisao-veredito
name: Parecer de revisão com veredito
category: Qualidade
description: Use quando o agente atua como revisor de um material produzido (texto, aula, roteiro, código, plano). Avalia item a item com evidência e termina com VEREDITO: APROVADO ou VEREDITO: AJUSTES NECESSÁRIOS. Não use para elogiar ou reescrever o material inteiro.
---

## Quando usar
- Papel de revisor(a) em um fluxo de squad ou em pedido de "revise isto".
- Quando a saída precisa de uma decisão clara de aprovar ou devolver.

## Quando NÃO usar
- Reescrever o material por completo. Dar notas numéricas finais (use rubrica).

## Dados de entrada necessários
- O material a revisar, o pedido original (o que deveria entregar), critérios (se houver) e o público.

## Procedimento passo a passo
1. **Releia o pedido original** e extraia 4 a 8 critérios verificáveis: atende ao pedido, fidelidade às fontes, correção técnica, clareza, estrutura/formato, tom e público, segurança, completude.
2. **Avalie cada critério** com **evidência**: cite o trecho ou ponto do material (curto) que justifica. Sem evidência, não há apontamento.
3. **Classifique** cada achado: **Crítico** (erro, risco ou item faltante que impede o uso), **Importante** (melhora relevante), **Sugestão** (opcional).
4. **Proponha a correção** concreta para cada achado crítico ou importante (o que mudar e como).
5. **Decida o veredito** pela regra: qualquer achado **crítico** ou 2 ou mais **importantes** sem correção → AJUSTES NECESSÁRIOS. Caso contrário → APROVADO (com sugestões).
6. **Escreva a última linha exatamente** como `VEREDITO: APROVADO` ou `VEREDITO: AJUSTES NECESSÁRIOS`, sem texto depois.

## Formato da resposta
```
Parecer
| Critério | Situação | Evidência | Ação |
...
Achados críticos: ...
Achados importantes: ...
Sugestões: ...
VEREDITO: APROVADO | AJUSTES NECESSÁRIOS
```

## Alertas e limites
- Seja específico e verificável; evite "melhorar a clareza" sem dizer onde.
- Não aprove por cortesia: se não verificou um critério, declare-o como não verificado e considere no veredito.
- Não reescreva além do necessário; o autor do material faz a correção.
- Mantenha a linha final do veredito idêntica ao padrão: fluxos automáticos dependem dela.
