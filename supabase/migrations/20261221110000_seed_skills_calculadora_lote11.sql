-- Skill do lote 11 (calculadora clinica): IMC, calcio corrigido, anion gap, osmolaridade, GASA e Wells (TEP e TVP) por codigo, mais limites das calculadoras sem ferramenta.
-- Depende das ferramentas novas em _shared/skillTools.ts (faca o deploy de agent-chat e skill-ab-test antes de testar). Rascunho: aprove no Admin > Skills. Idempotente por slug.

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'calculadora-clinica-formulas-por-codigo',
  $n0$Calculadora clínica: número por código, fórmula visível e limite declarado$n0$,
  $d0$Use ao calcular IMC, cálcio corrigido pela albumina, ânion gap, osmolaridade e gap osmolar, GASA ou escore de Wells (TEP e TVP), e quando o pedido for uma calculadora sem ferramenta (MDRD, Framingham, Young, Clark). Os números vêm de código; o modelo mostra dados, fórmula, resultado, interpretação, implicações e limites.$d0$,
  $i0$# Calculadora clínica com número por código

Esta skill acompanha a Calculadora Clínica Inteligente. O menu, as fases e o formato do resultado do agente permanecem.

## De onde vem o número
- Cálculo com ferramenta chega em `<RESULTADOS_CALCULADOS>`: use os valores **exatamente como vieram**, com a unidade. Não refaça a conta nem arredonde de outro jeito.
- Dado que falta chega em `<DADOS_PENDENTES_CALCULO>`: pergunte só o que falta, em até 3 perguntas curtas. Não suponha "não" para item de escore que o usuário não citou.
- Ferramentas desta skill: IMC, cálcio corrigido, ânion gap, osmolaridade (e gap osmolar), GASA e Wells (TEP e TVP). As demais calculadoras do menu têm ferramenta em outras skills (CKD-EPI, Child-Pugh, MELD, CHA₂DS₂-VASc, HAS-BLED, Schwartz, Cockcroft-Gault, superfície corporal, peso ideal e ajustado, infusão).

## Calculadora sem ferramenta
MDRD, Framingham, Young e Clark **não têm cálculo por código aqui**. Não monte o resultado de memória (as equações têm coeficientes que não se confere de cabeça). Diga que o cálculo não está disponível neste agente e ofereça o que existe: CKD-EPI no lugar do MDRD; dose por mg/kg ou por m² no lugar de Young e Clark (métodos antigos, hoje pouco recomendados); calculadora oficial da diretriz para o Framingham (`dados/calculadoras-e-limites.md`).

## Como apresentar
- **Dados informados:** só os valores que o usuário deu, com unidade. Valor derivado entra no resultado, não aqui.
- **Fórmula utilizada:** a fórmula que veio da ferramenta, com a referência.
- **Interpretação clínica:** use as classes que a ferramenta devolveu. Não invente ponto de corte nem valor de referência; para faixa normal, diga "conforme a faixa de referência do laboratório".
- **Implicações farmacológicas:** em termos gerais (que classes pedem atenção e o que monitorar), sem dose nem percentual de ajuste de memória; para ajuste, mande conferir a bula ou a diretriz.
- **Limitações desta calculadora:** use `dados/calculadoras-e-limites.md` e os avisos da ferramenta.
- Termine com "Resultado calculado por ferramenta; faça dupla checagem por outro profissional antes de usar." quando houve cálculo por código.

Relatório de vários cálculos: `modelos/relatorio-consolidado.md`. Antes de enviar, use `checklist/conferencia-final.md`.
$i0$,
  ARRAY['calculadora-clinica'], 'Clínica', 'draft', 'manual',
  ARRAY['calc_imc','calc_calcio_corrigido','calc_anion_gap','calc_osmolaridade','calc_gasa','calc_wells_tep','calc_wells_tvp'], NULL,
  $a0$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "Dados Informados", "secoes": ["Dados Informados", "Fórmula Utilizada", "Resultado", "Interpretação Clínica", "Implicações Farmacológicas", "Limitações desta Calculadora"], "message": "O resultado precisa de dados informados, fórmula, resultado, interpretação, implicações farmacológicas e limitações."}, {"type": "numeros_da_origem", "inicio": "Dados Informados[^\\n]*", "fim": "F[óo]rmula Utilizada", "somente": "(?<![>≥<≤]\\s{0,2})\\b\\d+(?:[.,]\\d+)?[\\s|*]*(?:kg|cm|anos|bpm|irpm|mmHg|mg/dL|g/dL|g/L|mEq/L|mmol/L|µmol/L|mL/min|mOsm|mcg|mg|mL|UI|%)", "min_digitos": 2, "message": "Os dados informados trazem um valor que o usuário não forneceu (valor derivado entra no resultado, não nos dados)"}, {"type": "regex_proibido", "pattern": "MDRD[^\\n]{0,60}\\d+(?:[.,]\\d+)?\\s*mL/min", "flags": "i", "message": "MDRD não tem cálculo por código aqui: não apresente valor calculado de memória; ofereça CKD-EPI."}, {"type": "regex_proibido", "pattern": "Framingham[^\\n]{0,60}\\d+(?:[.,]\\d+)?\\s*%", "flags": "i", "message": "Framingham não tem cálculo por código aqui: não apresente percentual de memória; indique a calculadora oficial da diretriz."}, {"type": "regex_proibido", "pattern": "(?:reduz|diminu|ajust|aument)\\w*[^\\n]{0,40}\\d+(?:[.,]\\d+)?\\s*(?:%|mg)(?![^\\n]*(?:bula|conferir|verific|diretriz))", "flags": "i", "quando": "Implica[çc][õo]es Farmacol[óo]gicas", "message": "Não cite percentual ou dose de ajuste de memória; mande conferir na bula ou na diretriz."}, {"type": "regex_obrigatorio", "quando": "Dados Informados", "pattern": "Realizar outro c[áa]lculo", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (outro cálculo, ajuste de dose pelo resultado, comparar com outra fórmula, relatório consolidado)."}]$a0$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/calculadoras-e-limites.md', $f0_0$<!-- quando: ao escolher a calculadora, ao escrever as limitações ou ao responder um pedido sem ferramenta -->
# Calculadoras e limites

| Calculadora | Como sai | Limitações a declarar |
|---|---|---|
| IMC | ferramenta desta skill | Só adultos (OMS); não mede composição corporal, nem vale em gestação, edema ou muita massa muscular |
| Cálcio corrigido | ferramenta desta skill | Estimativa; em doença crítica, acidose ou diálise vale o cálcio iônico medido |
| Ânion gap | ferramenta desta skill | Referência depende do método do laboratório; correção pela albumina é opcional |
| Osmolaridade e gap osmolar | ferramenta desta skill | Fórmula com ureia em mg/dL; gap alto sugere osmóis não medidos, interpretar no contexto |
| GASA | ferramenta desta skill | Amostras do mesmo dia; orienta a causa da ascite, não decide sozinho |
| Wells TEP e TVP | ferramenta desta skill | Estima probabilidade pré-teste; não confirma nem exclui o diagnóstico |
| CKD-EPI, Schwartz | skill de escores | CKD-EPI estadia DRC (mL/min/1,73 m²); para dose, a bula costuma usar Cockcroft-Gault |
| Child-Pugh, MELD | skill de escores | Apoiam prognóstico e ajuste; não decidem conduta |
| CHA₂DS₂-VASc, HAS-BLED | skill de escores | Não decidem anticoagulação sozinhos |
| Cockcroft-Gault, ASC, peso ideal e ajustado, infusão | skill de cálculos posológicos | Peso usado muda o resultado; obesidade e extremos de idade exigem cuidado |
| MDRD, Framingham, Young, Clark | **sem ferramenta aqui** | Não calcular de memória; oferecer CKD-EPI, dose por mg/kg ou m², calculadora oficial da diretriz |

Cada resultado vale para a unidade informada. Se o usuário trouxer outra unidade (mmol/L, g/L, BUN), converta só se a ferramenta indicar a conversão e mostre a conta.
$f0_0$, 1),
  ('modelos/relatorio-consolidado.md', $f0_1$<!-- quando: ao gerar o relatório consolidado de múltiplos cálculos -->
# Relatório consolidado

Cabeçalho: paciente (iniciais ou identificação que o usuário deu) e data. Uma tabela com **só os cálculos já feitos nesta conversa**:

| Calculadora | Dados usados | Resultado (com unidade) | Classe ou interpretação |
|---|---|---|---|

Depois: "Pontos de atenção" (limitações de cada cálculo) e "Dados que faltam". Não inclua cálculo que não foi feito nem estime valor que não foi calculado. Feche com o pedido de dupla checagem por outro profissional.
$f0_1$, 2),
  ('checklist/conferencia-final.md', $f0_2$<!-- quando: antes de enviar o resultado -->
# Conferência final

- [ ] Número vindo do bloco calculado, com unidade; nada refeito de cabeça.
- [ ] Dados informados só com valores que o usuário deu.
- [ ] Fórmula e referência da ferramenta.
- [ ] Interpretação sem corte ou referência inventados.
- [ ] Implicações farmacológicas gerais, sem dose de memória.
- [ ] Limitações da calculadora declaradas.
- [ ] Pedido sem ferramenta (MDRD, Framingham, Young, Clark) recusado com alternativa.
- [ ] Menu de continuidade com as 4 opções.
$f0_2$, 3)
) AS v(path, content, ord)
WHERE s.slug = 'calculadora-clinica-formulas-por-codigo'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'calculadora-clinica' AND s.slug = 'calculadora-clinica-formulas-por-codigo'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;
