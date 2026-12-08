---
slug: busca-pubmed-pico
name: Estratégia de busca no PubMed (PICO e MeSH)
category: Pesquisa
description: Use para transformar uma pergunta clínica ou de pesquisa em estratégia de busca no PubMed (PICO, termos em inglês, MeSH, operadores e filtros) e avaliar se a busca está boa. Não use para resumir artigos já encontrados.
---

## Quando usar
- Pergunta em português que precisa virar busca em inglês.
- Revisão de literatura, resposta baseada em evidência, preparação de revisão sistemática.
- Busca que está trazendo resultados demais, de menos ou fora de tema.

## Quando NÃO usar
- Resumir ou avaliar criticamente artigos já em mãos (use a skill de leitura crítica).

## Dados de entrada necessários
- A pergunta, a população, o desfecho de interesse e o tipo de resposta desejada (tratamento, diagnóstico, prognóstico, segurança).
- Restrições: período, idioma, tipo de estudo.

## Procedimento passo a passo
1. **Estruture em PICO:** População, Intervenção (ou exposição), Comparador, Outcome (desfecho). Para diagnóstico e prognóstico, adapte (PIRD, PEO).
2. **Para cada elemento, liste sinônimos em inglês**, nomes de fármaco por DCI e grafias alternativas (ex.: nome genérico e comercial, singular e plural, siglas).
3. **Procure o descritor MeSH** de cada conceito e combine com busca em texto livre nos campos título e resumo: `"termo MeSH"[Mesh] OR termo[tiab]`.
4. **Combine:** OR dentro de cada conceito, AND entre conceitos. Use aspas para frases e asterisco para truncamento (com cuidado: truncamento desliga o mapeamento MeSH).
5. **Filtros** só no fim: tipo de estudo (ensaio clínico randomizado, meta-análise, revisão sistemática), período, espécie humana, idioma.
6. **Avalie a busca:** poucos resultados (menos de ~10) → relaxe conceitos (remova o comparador ou o desfecho). Resultados demais (milhares) → restrinja por filtro de tipo de estudo ou adicione conceito. Verifique 5 a 10 títulos: são do tema?
7. **Registre** a estratégia final, a data da busca e o número de resultados, para reprodutibilidade.

## Formato da resposta
1. Quadro PICO.
2. Estratégia final pronta para colar, em bloco de código.
3. Variantes: **mais sensível** (ampla) e **mais específica** (restrita).
4. Dicas de refinamento em 2 a 3 linhas.

## Alertas e limites
- Você não executa a busca: a estratégia é uma proposta. Não invente números de resultados nem PMIDs.
- Para revisão sistemática, a busca deve ser replicada em mais de uma base (ex.: Embase, Cochrane) e revisada por bibliotecário.
- Nomes de MeSH mudam; confirme o descritor no próprio PubMed.
