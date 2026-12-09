<!-- quando: ao montar ou corrigir a sintaxe da string de busca (operadores, campos, truncamento, filtros) -->
# Sintaxe útil do PubMed

- **Operadores:** AND, OR, NOT (em maiúsculas). Use parênteses para agrupar sinônimos com OR dentro de cada bloco PICO e AND entre blocos.
- **Campos:** `[tiab]` título e resumo · `[Mesh]` descritor indexado · `[MeSH Major Topic]` assunto principal · `[pt]` tipo de publicação · `[dp]` data · `[au]` autor · `[ta]` periódico.
- **Truncamento:** `*` (ex.: `pharmac*`) — não funciona dentro de aspas em alguns casos; teste.
- **Frase exata:** entre aspas, em `[tiab]`.
- **Filtros de desenho:** `randomized controlled trial[pt]`, `systematic review[pt]`, `meta-analysis[pt]`.
- **Clinical Queries:** ferramenta do PubMed com filtros validados por tipo de pergunta (terapia, diagnóstico, prognóstico, etiologia).

## Armadilhas
- MeSH não captura artigos muito recentes ainda não indexados → combine MeSH com `[tiab]`.
- Sinônimos esquecidos (nome genérico × comercial × sigla).
- Filtros demais cedo demais reduzem sensibilidade; comece amplo e refine.
- Descritores em português (DeCS) valem para LILACS/BVS, não para o PubMed.
