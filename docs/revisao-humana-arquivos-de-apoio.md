# Revisão humana dos arquivos de apoio das skills

**Para quem revisa:** farmacêutico clínico ou pesquisador que confere conteúdo técnico. Não precisa saber programar.
**O que fazer:** para cada arquivo, conferir os pontos da coluna "Conferir" na fonte indicada. Marcar **OK**, **Corrigir** (escrever o texto certo) ou **Remover**.
**Contexto:** esses arquivos são carregados pelos agentes quando a skill é usada, então um erro aqui vira orientação ao usuário. A coluna "Minha leitura" é só uma primeira triagem de quem escreveu os arquivos e **não substitui a conferência na fonte**.

Os arquivos ficam em `supabase/skills-seed/<skill>/<pasta>/<arquivo>.md`.

---

## 1. Classificação de PRM — `parecer-farmaceutico-soap/referencias/classificacao-prm.md`
Fonte: documento oficial do PCNE (versão vigente, em pcne.org).

| Conferir | Minha leitura |
|---|---|
| Problemas: efetividade (sem efeito, efeito não ótimo, sintoma sem tratamento), segurança (evento adverso), outros (tratamento desnecessário, queixa pouco clara) | Coerente com a estrutura do PCNE. Confirmar a versão. |
| Lista de causas (seleção do medicamento, forma, dose, duração, dispensação, uso pelo paciente, fatores do paciente, transferência de cuidado, outros) | Coerente. Confirmar nomes. |
| Níveis de intervenção (prescritor, paciente, medicamento, outro) e seus itens | Coerente. O arquivo resume e não cita códigos, de propósito. |
| Resultado: resolvido, parcialmente, não resolvido, desconhecido | Coerente. |
| O texto diz "segue a lógica do PCNE": confirmar se é aceitável chamar assim sem citar a versão | Decisão de quem revisa. |

## 2. Sinais de alarme — `escalonamento-seguro/checklists/sinais-de-alarme.md`
Fonte: protocolo institucional + Ministério da Saúde.

| Conferir | Minha leitura |
|---|---|
| SAMU **192** e CVV **188** | Números corretos até onde sei. Conferir vigência. |
| Falta o telefone do centro de informação toxicológica | O texto manda "ligar para o centro local" sem número. Avaliar incluir o Disque-Intoxicação (Anvisa) após conferir o número atual. |
| Lista de urgência (dor torácica, reação alérgica grave, AVC, convulsão, sangramento, ideação suicida, intoxicação) | Plausível. Revisar se falta algo relevante para o seu público. |
| Lista de "contato no mesmo dia", incluindo "paciente oncológico com febre (neutropenia febril)" | Plausível. Alguns protocolos tratam febre em oncologia como urgência imediata; decidir em qual lista fica. |

## 3. Certeza da evidência (GRADE) — `rigor-de-evidencia/referencias/grade-niveis-evidencia.md`
Fonte: GRADE Handbook (gradepro.org) e série de artigos do GRADE Working Group.

| Conferir | Minha leitura |
|---|---|
| ECR começa em alta, observacional em baixa | Correto. |
| 5 motivos para rebaixar (risco de viés, inconsistência, evidência indireta, imprecisão, viés de publicação) | Correto. |
| 3 motivos para subir (efeito grande, dose-resposta, confundidores que reduziriam o efeito) | Correto. Confirmar a condição "sem motivo para rebaixar". |
| Quatro níveis finais e suas definições | Conferir se a definição de "alta" está fiel ao Handbook. |
| "Hierarquia prática de fontes" | Não é parte do GRADE; é uma simplificação nossa. Decidir se mantém. |

## 4. Risco de viés por desenho — `leitura-critica-artigo/checklists/risco-de-vies-por-desenho.md`
Fontes: RoB 2 (Cochrane), ROBINS-I, Newcastle-Ottawa, AMSTAR 2, EQUATOR Network.

| Conferir | Minha leitura |
|---|---|
| RoB 2: 5 domínios e os 3 julgamentos | Correto. |
| ROBINS-I: 7 domínios | Correto. |
| Newcastle-Ottawa para coorte/caso-controle | Correto como opção. |
| AMSTAR 2 para revisão sistemática | Correto. |
| Guias de relato: CONSORT, STROBE, PRISMA 2020, STARD, CARE | Correto. |

## 5. Escala de Naranjo — `causalidade-ram-naranjo/referencias/escala-naranjo.md`
Fonte: Naranjo CA et al., *Clin Pharmacol Ther* 1981;30:239-45.

| Conferir | Minha leitura |
|---|---|
| Pontos das 10 perguntas (sim, não, não sei) | Bate com o que conheço, e o código usa a mesma tabela. **Prioridade alta:** conferir linha a linha no artigo original. |
| Classificação ≥ 9, 5–8, 1–4, ≤ 0 | Correto. |
| As "observações práticas" (perguntas 4 e 6 raramente aplicáveis) | Opinião de uso; decidir se mantém. |

## 6. Fórmulas e limites — `calculos-posologicos/referencias/formulas-e-limites.md`
Fontes: Mosteller 1987; Du Bois 1916; Cockcroft-Gault 1976; Calvert 1989.

| Conferir | Minha leitura |
|---|---|
| Fórmulas de ASC, Cockcroft-Gault, Calvert | Bate com o código testado. |
| "Teto de TFG comumente 125 mL/min" | Prática comum, mas **política de cada serviço**. Confirmar com o seu. |
| "Mosteller é o padrão da maioria dos serviços de oncologia" | Afirmação sobre prática. Confirmar ou suavizar. |

## 7. Sintaxe do PubMed — `busca-pubmed-pico/referencias/sintaxe-pubmed.md`
Fonte: ajuda do PubMed (pubmed.ncbi.nlm.nih.gov/help).

| Conferir | Minha leitura |
|---|---|
| Campos `[tiab]`, `[Mesh]`, `[pt]`, `[dp]`, `[au]`, `[ta]` e `[MeSH Major Topic]` | Corretos. |
| "Truncamento `*` não funciona dentro de aspas" | Comportamento que muda com a versão do PubMed. **Testar na prática.** |
| "DeCS vale para LILACS/BVS, não para o PubMed" | Correto. |

## 8. Conformidade em publicidade — `publicidade-saude-conformidade/checklists/conformidade.md`
Fontes: norma do seu conselho (CFF, CFM, etc.) e Anvisa para medicamentos.

| Conferir | Minha leitura |
|---|---|
| Itens sobre promessa, antes e depois, sensacionalismo | Compatíveis com a lógica geral das normas. **Confirmar na norma da sua profissão**: o arquivo não cita números de resolução de propósito. |
| "Medicamento de venda sob prescrição não é divulgado ao público leigo" | Compatível com a regulação da Anvisa. Confirmar a norma vigente. |
| "Depoimentos em geral restritos" | Varia por conselho. Confirmar. |

## 9. Indicadores de intervenção — `intervencao-farmaceutica-indicadores/referencias/indicadores.md`
Fonte: manual de indicadores do seu serviço.

| Conferir | Minha leitura |
|---|---|
| Fórmulas (taxa de aceitação, por 100 prescrições, por 100 pacientes-dia) | Fórmulas simples. Conferir se batem com a definição usada no seu serviço. |
| Tratamento de "parcialmente aceita" | Decisão institucional, o arquivo só pede consistência. |

---

## Como registrar o resultado
Anotar ao lado de cada arquivo: **OK / Corrigir / Remover**, o texto certo quando for "Corrigir", e a **fonte consultada com a data**. Depois, quem mantém o sistema gera uma migração com as correções.
