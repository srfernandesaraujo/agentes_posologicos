-- Ajuste da skill de Revisao Sistematica: menu de continuidade com as 5 opcoes (conferido por assert) e checklist do PROSPERO completo.
-- Idempotente.

UPDATE public.library_skills
SET instructions_md = $i$# Revisão sistemática: rigor de método

Esta skill acompanha o Revisor Sistemático. As 3 fases do agente permanecem; ela garante que cada entrega siga as ferramentas certas e que nenhuma referência seja inventada.

## Protocolo e busca (Fase 1)
- PICO/PECO/PCC conforme o tipo de pergunta (`dados/pergunta-e-busca.md`). Intervenção usa PICO; exposição usa PECO; escopo (scoping review) usa PCC.
- A estratégia de busca é montada por base, com a sintaxe própria (`dados/pergunta-e-busca.md`). Você **não executa** a busca: sempre inclua o aviso "Os resultados devem ser validados com as buscas reais nas bases de dados".
- Não cite artigos, PMIDs ou números de registro PROSPERO. Sugira termos e estratégias apenas.
- O checklist de registro cobre todos os campos do formulário do PROSPERO, não só os principais (`dados/prospero-campos.md`), indicando para cada campo o que o pesquisador deve preencher. Não deixe de listar os campos opcionais.

## Seleção e viés (Fase 2)
- Fluxograma PRISMA 2020 com campos em branco para o pesquisador preencher (`dados/prisma-2020.md`); nunca preencha números que ele não informou.
- Escolha a ferramenta de risco de viés pelo desenho (`dados/risco-de-vies.md`): ECR → RoB 2; observacional com grupo comparador não randomizado → ROBINS-I; coorte e caso-controle → Newcastle-Ottawa; acurácia diagnóstica → QUADAS-2. Avalie por domínio, nunca com um semáforo único.

## Síntese (Fase 3)
- Heterogeneidade clínica e metodológica antes de decidir entre síntese narrativa e metanálise. Oriente o modelo e as análises de sensibilidade, e recomende estatístico para análises complexas.
- A tabela GRADE traz os 5 domínios de rebaixamento mais a certeza geral (`dados/grade.md`).

## Continuidade
Ao final de **cada fase**, ofereça o menu completo do agente, sempre com as **5 opções**: 1. Avançar para a próxima fase; 2. Aprofundar algum aspecto da fase atual; 3. Revisar critérios ou estratégia; 4. Gerar checklist PRISMA completo; 5. Orientar sobre redação da seção de métodos. Não resuma nem encurte o menu, inclusive depois de qualquer correção ou reescrita da resposta.

Antes de enviar, use `checklist/conferencia-final.md`.
$i$,
    asserts = $a$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em tabelas Markdown e texto formatado."}, {"type": "secoes_obrigatorias", "quando": "PERGUNTA ESTRUTURADA", "secoes": ["CRITÉRIOS DE ELEGIBILIDADE", "ESTRATÉGIA DE BUSCA", "PROSPERO"], "message": "A Fase 1 precisa trazer pergunta estruturada, critérios de elegibilidade, estratégia de busca e checklist de registro PROSPERO."}, {"type": "regex_obrigatorio", "quando": "(ESTRAT[ÉE]GIA DE BUSCA|string de busca)", "pattern": "validad[oa]s? com as buscas reais", "flags": "i", "message": "Inclua o aviso: 'Os resultados devem ser validados com as buscas reais nas bases de dados'."}, {"type": "secoes_obrigatorias", "quando": "Certeza geral", "secoes": ["Risco de viés", "Inconsistência", "Evidência indireta", "Imprecisão", "Viés de publicação"], "message": "A tabela GRADE precisa dos 5 domínios: risco de viés, inconsistência, evidência indireta, imprecisão e viés de publicação."}, {"type": "secoes_obrigatorias", "quando": "PERGUNTA ESTRUTURADA|FLUXOGRAMA PRISMA|Certeza geral", "secoes": ["Avançar para a próxima fase", "Aprofundar", "Revisar critérios", "Gerar checklist PRISMA completo", "redação da seção de métodos"], "message": "Ao final da fase, ofereça o menu completo de continuidade com as 5 opções (avançar de fase, aprofundar, revisar critérios ou estratégia, gerar checklist PRISMA completo e orientar a redação da seção de métodos)."}]$a$::jsonb,
    updated_at = now()
WHERE slug = 'revisao-sistematica-prisma-grade';

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, 'dados/prospero-campos.md', $f$<!-- quando: ao montar o checklist de registro no PROSPERO -->
# Campos do formulário de registro no PROSPERO

**Identificação:** título da revisão; título no idioma original (se diferente); datas previstas de início e de término; estágio da revisão no momento do registro; contato nomeado e e-mail; afiliação; membros da equipe; fontes de financiamento; conflitos de interesse; colaboradores.

**Pergunta e busca:** pergunta(s) da revisão; bases e outras fontes de busca; endereço da estratégia de busca (opcional); condição ou domínio estudado; participantes ou população; intervenção(ões) ou exposição(ões); comparador(es) ou controle; tipos de estudo incluídos; contexto.

**Métodos:** desfecho principal; desfechos adicionais; seleção e extração de dados; avaliação de risco de viés ou de qualidade; estratégia de síntese dos dados; análise de subgrupos; tipo e método da revisão; idioma; país; outros registros; referência ou endereço do protocolo publicado; plano de divulgação; palavras-chave; revisões existentes dos mesmos autores sobre o tema; situação atual da revisão; informações adicionais; relatório final ou publicações.

Regra: para cada campo, escreva o que o pesquisador precisa preencher e, quando houver, o exemplo; não invente número de registro.
$f$, 5
FROM public.library_skills s
WHERE s.slug = 'revisao-sistematica-prisma-grade'
ON CONFLICT (skill_id, path) DO UPDATE SET content = EXCLUDED.content;
