-- Ajuste da skill de Simulacao Clinica: o erro oculto precisa ser verificado contra um criterio objetivo antes de ir para o gabarito
-- (um teste A/B mostrou caso em que a dose "errada" estava correta). Atualiza instrucoes, cria o arquivo dados/erros-verificaveis.md
-- e acrescenta um item ao checklist. Idempotente.

UPDATE public.library_skills
SET instructions_md = $i$# Simulação clínica: caso e gabarito consistentes

Esta skill acompanha o Roteirista de Simulação Clínica. A estrutura do agente (dossiê do aluno + gabarito do professor) permanece.

## Realismo
- Dados internamente consistentes: sexo, idade, peso, função renal e hepática combinam com os exames; unidades corretas; valores plausíveis (`dados/coerencia-clinica.md`).
- Inclua ruído realista (informações irrelevantes, lacunas, divergências entre fontes) sem inviabilizar a resolução.
- Não repita casos clássicos de livro.

## Erro oculto
- Nível básico: um erro; intermediário: dois fatores; avançado: multicausal ou sistêmico.
- O erro aparece só no gabarito. Na vinheta do aluno, a prescrição contém o erro sem destacá-lo e sem frases como "atenção ao erro".
- O erro tem que ser de fato descobrível pelos dados do dossiê (o aluno consegue chegar a ele só com a vinheta).

## Verificar o erro antes de escrever o gabarito
Antes de entregar, confira cada erro planejado, como faria um revisor:
1. Escreva para si o critério objetivo que torna aquilo um erro (regra da bula ou diretriz, faixa de função renal, interação documentada) e confirme que **os dados do paciente realmente o cumprem**. Exemplo do que NÃO fazer: chamar de "dose inadequada" uma dose que está correta para os critérios do paciente.
2. Se o critério depende de combinação de fatores (por exemplo, ajuste de dose que exige 2 de 3 critérios), confirme a contagem com os dados do caso.
3. O título do erro no gabarito descreve exatamente o que está errado. Uma conduta correta nunca é apresentada como erro, e um erro plantado nunca é "corrigido" por outro dado do mesmo caso.
4. Se não conseguir sustentar o erro com segurança, troque-o por outro que consiga e registre "conferir na bula/diretriz" nos pontos incertos.
Consulte `dados/erros-verificaveis.md` para modelos de erro com o critério que os sustenta.

## Gabarito
Erro central, mecanismo farmacológico, resolução, pontos de discussão e perguntas socráticas. Para cada erro, inclua uma linha "**Critério verificável:**" com a regra ou fonte que o sustenta e o dado do dossiê que a cumpre. Doses e valores citados devem ser conferidos com fonte de referência (bula, diretriz); em dúvida, escreva "conferir na bula/diretriz" em vez de afirmar. Use `checklist/conferencia-final.md`.
$i$,
    updated_at = now()
WHERE slug = 'simulacao-clinica-caso-com-erro-oculto';

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, 'dados/erros-verificaveis.md', $f$<!-- quando: ao escolher e verificar os erros ocultos do caso -->
# Erros ocultos com critério verificável (modelos; conferir sempre na bula ou diretriz vigente antes de usar em aula)

Para cada erro, o caso precisa conter o dado que o torna erro. Se o dado não estiver no dossiê, o erro não vale.

| Tipo de erro | Critério que o sustenta | Dado que o dossiê precisa conter |
|---|---|---|
| Interação farmacocinética relevante | Associação com efeito documentado (ex.: inibidor forte de CYP3A4 e P-gp com anticoagulante oral direto que depende dessas vias, como rivaroxabana com claritromicina) | Os dois fármacos na prescrição, com dose e via |
| Potencialização de anticoagulante | Antimicrobiano que eleva o INR em paciente em uso de varfarina, sem monitorização | Varfarina, o antimicrobiano e a ausência de INR ou INR elevado |
| Dose não ajustada à função renal | Faixa de clearance em que a bula pede ajuste ou contraindica | Idade, peso, creatinina e o cálculo ou a faixa de função renal |
| Ajuste de dose com critérios combinados (ex.: apixabana na fibrilação atrial exige 2 de 3 critérios: idade, peso, creatinina) | Contar quantos critérios o paciente cumpre | Idade, peso e creatinina; só é erro se a contagem não bater com a dose |
| Duplicidade terapêutica | Dois fármacos da mesma classe ou com o mesmo efeito, sem justificativa | Os dois itens da prescrição |
| Alergia documentada ignorada | Alergia registrada e fármaco da mesma classe prescrito | Campo de alergia preenchido e o fármaco |
| Via ou diluição inadequada | Instrução da bula sobre via, diluente ou velocidade | O item da prescrição com os dados |

Regra: se o erro depender de uma regra que você não tem certeza, use outro erro ou escreva "conferir na bula/diretriz" no gabarito.
$f$, 3
FROM public.library_skills s
WHERE s.slug = 'simulacao-clinica-caso-com-erro-oculto'
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content;

UPDATE public.library_skill_files f
SET content = f.content || E'\n' || $c$- [ ] Cada erro tem critério verificável escrito no gabarito e o dossiê cumpre esse critério (nenhuma conduta correta apresentada como erro).
$c$
WHERE f.path = 'checklist/conferencia-final.md'
  AND f.skill_id = (SELECT id FROM public.library_skills WHERE slug = 'simulacao-clinica-caso-com-erro-oculto')
  AND f.content NOT LIKE '%critério verificável%';
