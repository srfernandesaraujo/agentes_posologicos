<!-- quando: ao apresentar a estratégia de busca final ao usuário (quadro PICO + string + registro) -->
# Modelo de estratégia de busca

## Pergunta (PICO)
| Elemento | Descrição | Termos livres (PT/EN) | Descritor MeSH / DeCS |
|---|---|---|---|
| P — População | | | |
| I — Intervenção/exposição | | | |
| C — Comparador | | | |
| O — Desfecho | | | |

## String para o PubMed
```
(("termo MeSH"[Mesh] OR termo livre[tiab] OR sinônimo[tiab]) AND
 ("MeSH intervenção"[Mesh] OR intervenção[tiab]) AND
 (desfecho[tiab]))
```
Filtros opcionais: tipo de estudo, idioma, período, humanos.

## Registro (para reprodutibilidade)
Base · data da busca · string exata · nº de resultados · filtros aplicados.

## Próximos passos
Triagem por título/resumo → texto completo → extração. Sugira bases complementares (Embase, Cochrane, LILACS/BVS, Scopus) se o objetivo for revisão sistemática.

**Aviso:** a string é um ponto de partida; o usuário deve executar e conferir os resultados. Não invente número de resultados nem PMIDs.
