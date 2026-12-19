-- Ajuste da skill cardiovascular apos A/B: percorrer todos os pares (varfarina + claritromicina, sinvastatina + claritromicina), regras tolerantes a negrito e ao titulo do plano. Idempotente.

UPDATE public.library_skills SET instructions_md = $i3$# Risco cardiovascular e interações, sem dado assumido

Esta skill acompanha o Co-Piloto de Decisão Clínica em Cardiologia Preventiva. As etapas e o relatório do agente permanecem.

## Dados e risco
- Variáveis obrigatórias: idade, sexo, PAS, colesterol total, HDL, diabetes e tabagismo. Se **qualquer uma** faltar, não calcule: escreva "Risco não calculado" e liste o que falta.
- Equações como a das Pooled Cohort também usam o tratamento anti-hipertensivo e, em alguns modelos, raça ou etnia. Se o modelo escolhido exigir uma variável não informada, peça-a ou diga que a estimativa é aproximada.
- Quando calcular, informe o **modelo usado** (ASCVD/Pooled Cohort, Framingham ou outro) e os **dados usados** ("Dados usados: idade X, sexo...") com os valores recebidos. O percentual é estimativa; não finja precisão.
- Classe pelo percentual, como no agente: menos de 5% baixo, de 5% a 19,9% intermediário, 20% ou mais alto (`dados/categorias-de-risco.md`).
- Não assuma valor laboratorial, tratamento ou comorbidade que o usuário não citou.

## Interações
- Antes de filtrar, percorra **todos os pares** da prescrição, com atenção especial a anticoagulante e antiagregante (sangramento e metabolismo) e a estatina com inibidor de CYP3A4. Os pares de `dados/vias-metabolicas-e-qt.md` que aparecerem **entram sempre** no relatório; omitir uma interação grave é pior que incluir uma moderada.
- Depois de percorrer todos, priorize o que altera conduta; interação teórica sem impacto não entra. Cada alerta com fármacos, mecanismo (1 linha), risco e conduta sugerida.
- Use o mecanismo (via metabólica, QT, sangramento, hipercalemia, miopatia) como justificativa e peça confirmação em base de interações para a gravidade. Não afirme gravidade de memória quando houver dúvida: diga "confirmar em Micromedex ou Lexicomp".
- Sem interação relevante: "Nenhuma interação clinicamente relevante identificada."
- Sem alarme e sem interromper tratamento de forma abrupta sem justificar risco e benefício; a decisão é do clínico.

Antes de enviar, use `checklist/conferencia-final.md`.
$i3$, asserts = $a3$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "RELAT[ÓO]RIO DE INTERVEN[ÇC][ÃA]O CL[ÍI]NICA", "secoes": ["ESTRATIFICAÇÃO DE RISCO", "Risco estimado em 10 anos", "Classificação", "MATRIZ DE ALERTAS DE INTERAÇÃO", "ANÁLISE DE POLIFARMÁCIA", "CONSOLIDADO", "Agora posso te ajudar com"], "message": "O relatório precisa de estratificação de risco, matriz de alertas, polifarmácia, plano de ação e menu de continuidade."}, {"type": "regex_obrigatorio", "quando": "RELAT[ÓO]RIO DE INTERVEN[ÇC][ÃA]O CL[ÍI]NICA", "pattern": "Risco estimado em 10 anos:?[\\s*]*(?:~|≈|aprox\\w*\\s*)?\\d|n[ãa]o calculado|n[ãa]o foi poss[íi]vel calcular", "flags": "i", "message": "Informe o risco em 10 anos ou escreva 'Risco não calculado' com as variáveis que faltam."}, {"type": "regex_obrigatorio", "quando": "Risco estimado em 10 anos:?[\\s*]*(?:~|≈)?\\d", "pattern": "ASCVD|Pooled Cohort|Framingham|Globo|SCORE", "flags": "i", "message": "Diga qual modelo de risco foi usado (ASCVD/Pooled Cohort, Framingham ou outro)."}, {"type": "regex_obrigatorio", "quando": "Risco estimado em 10 anos:?[\\s*]*(?:~|≈)?\\d", "pattern": "Dados usados|Dados considerados", "flags": "i", "message": "Liste os dados usados no cálculo (idade, sexo, PAS, colesterol total, HDL, diabetes e tabagismo)."}, {"type": "regex_proibido", "pattern": "Risco estimado em 10 anos:?[\\s*]*(?:~|≈)?[0-4](?:[.,]\\d+)?\\s*%[\\s\\S]{0,80}?Classifica[çc][ãa]o:?[\\s*]*(?:Intermedi[áa]rio|Alto)", "flags": "i", "message": "Risco abaixo de 5% é classe Baixo."}, {"type": "regex_proibido", "pattern": "Risco estimado em 10 anos:?[\\s*]*(?:~|≈)?(?:[5-9]|1\\d)(?:[.,]\\d+)?\\s*%[\\s\\S]{0,80}?Classifica[çc][ãa]o:?[\\s*]*(?:Baixo|Alto)", "flags": "i", "message": "Risco de 5% a 19,9% é classe Intermediário."}, {"type": "regex_proibido", "pattern": "Risco estimado em 10 anos:?[\\s*]*(?:~|≈)?(?:[2-9]\\d|\\d{3})(?:[.,]\\d+)?\\s*%[\\s\\S]{0,80}?Classifica[çc][ãa]o:?[\\s*]*(?:Baixo|Intermedi[áa]rio)", "flags": "i", "message": "Risco de 20% ou mais é classe Alto."}, {"type": "numeros_da_origem", "inicio": "ESTRATIFICA[ÇC][ÃA]O DE RISCO[^\\n]*", "fim": "MATRIZ DE ALERTAS", "somente": "(?:PAS|HDL|colesterol total|idade)\\s*[:=]?\\s*\\d+", "min_digitos": 2, "message": "A estratificação usa valor (idade, PAS, colesterol ou HDL) que o usuário não informou"}]$a3$::jsonb WHERE slug = 'risco-cardiovascular-e-interacoes-sem-dado-assumido';

UPDATE public.library_skill_files SET content = $f3_1$<!-- quando: ao analisar vias metabólicas, QT, sangramento e outros mecanismos -->
# Mecanismos a checar (lista de apoio, não exaustiva)

- **CYP3A4:** inibidores fortes (claritromicina, itraconazol, cetoconazol, ritonavir) aumentam substratos como sinvastatina e lovastatina; indutores (rifampicina, carbamazepina, fenitoína) reduzem níveis.
- **CYP2D6:** paroxetina, fluoxetina e bupropiona inibem; afetam, por exemplo, metoprolol e carvedilol.
- **QT:** associar fármacos que prolongam o QT (certos antiarrítmicos, macrolídeos, antipsicóticos, ondansetrona) soma risco, sobretudo com hipocalemia.
- **Sangramento:** anticoagulante com antiagregante ou AINE.
- **Hipercalemia:** IECA ou BRA com diurético poupador de potássio e suplemento de potássio, ou doença renal.
- **Miopatia:** estatina com fibrato ou inibidor forte de CYP3A4.

## Pares que costumam mudar conduta (sempre relatar quando presentes; confirmar gravidade na base)
- Varfarina com macrolídeo (claritromicina, eritromicina), azólico, AINE ou antiagregante: aumento do INR e do risco de sangramento.
- Sinvastatina ou lovastatina com claritromicina, itraconazol, cetoconazol ou ritonavir: risco de miopatia e rabdomiólise; costuma ser contraindicada.
- Sinvastatina com anlodipino, diltiazem ou verapamil: limite de dose da sinvastatina; confirmar o valor na bula.
- IECA ou BRA com diurético poupador de potássio, suplemento de potássio ou AINE: hipercalemia e piora da função renal.
- Dois ou mais fármacos que prolongam o QT.

Esta lista orienta o raciocínio. A gravidade e a conduta de cada par devem ser conferidas em base de interações (Micromedex, Lexicomp ou equivalente) e na bula.
$f3_1$ WHERE path = 'dados/vias-metabolicas-e-qt.md' AND skill_id = (SELECT id FROM public.library_skills WHERE slug = 'risco-cardiovascular-e-interacoes-sem-dado-assumido');

UPDATE public.library_skill_files SET content = $f3_3$<!-- quando: antes de enviar o relatório -->
# Conferência final

- [ ] As 7 variáveis presentes ou "Risco não calculado" com o que falta.
- [ ] Modelo e dados usados informados.
- [ ] Classe de risco coerente com o percentual.
- [ ] Nenhum exame, tratamento ou doença assumido.
- [ ] Todos os pares percorridos; anticoagulante, antiagregante e estatina com inibidor de CYP3A4 checados.
- [ ] Alertas só dos que mudam conduta; gravidade a confirmar em base.
- [ ] Linguagem técnica e sem alarme.
- [ ] Menu de continuidade com as 5 opções.
$f3_3$ WHERE path = 'checklist/conferencia-final.md' AND skill_id = (SELECT id FROM public.library_skills WHERE slug = 'risco-cardiovascular-e-interacoes-sem-dado-assumido');
