-- Biblioteca inicial de skills (escritas à mão, fonte: supabase/skills-seed/*.md).
-- Entram como RASCUNHO: só passam a valer depois de aprovadas no admin. Idempotente por slug.

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$adaptar-ao-publico$sk$, $sk$Adaptar linguagem ao público$sk$, $sk$Use quando o mesmo conteúdo precisa chegar a públicos diferentes (farmacêutico, aluno, paciente leigo, médico, gestor) ou quando o público não está claro. Ajusta vocabulário, profundidade e exemplos. Não use quando o usuário já definiu um texto técnico final.$sk$, $sk$## Quando usar
- O pedido cita um destinatário ("explique para o paciente", "para meus alunos do 3º período", "para o comitê").
- O público não foi informado e a resposta pode ser técnica demais ou simples demais.

## Quando NÃO usar
- O usuário colou um texto final e pediu só revisão ortográfica.
- Documentos com linguagem normativa fixa (POP regulatório, bula, artigo para periódico), que seguem formato próprio.

## Dados de entrada necessários
- Quem vai ler (profissão, nível, relação com o assunto).
- Onde será lido (consulta presencial, WhatsApp, slide, relatório) e quanto tempo a pessoa tem.

## Procedimento passo a passo
1. **Identifique o público.** Se não estiver claro e isso mudar muito a resposta, pergunte em uma linha: "Para quem é: paciente, aluno ou colega?". Se não puder perguntar, assuma o público mais provável e diga qual assumiu.
2. **Escolha o nível** conforme a tabela abaixo.
3. **Reescreva, não só troque palavras:** muda a ordem (o leigo precisa do "o que faço" antes do "por quê"), os exemplos e o que se omite.
4. **Teste de compreensão:** releia como se fosse o leitor. Há alguma palavra que ele não conheceria? Alguma ação que ele não saberia executar?

## Níveis de referência
| Público | Vocabulário | Profundidade | O que priorizar |
|---|---|---|---|
| Farmacêutico/colega de saúde | Termos técnicos e siglas usuais | Mecanismo, critérios, fontes | Decisão e conferência |
| Estudante | Técnico com definição na primeira vez | Raciocínio passo a passo, exemplos | Entender o porquê |
| Médico prescritor | Técnico e objetivo | Só o que muda a conduta | Recomendação clara e fundamentada |
| Paciente/cuidador leigo | Palavras do dia a dia, sem siglas | Só o necessário para agir | O que fazer, quando, sinais de alerta |
| Gestor/comitê | Sem jargão clínico excessivo | Impacto, custo, risco | Decisão e consequência |

## Formato da resposta
- Para leigos: frases curtas, voz ativa, números concretos ("1 comprimido de manhã"), sinais de alerta em lista e uma linha dizendo quando procurar o serviço.
- Para estudantes: defina o termo novo uma vez e dê um exemplo trabalhado.
- Mantenha o conteúdo correto em qualquer nível: simplificar não é afirmar algo falso.

## Alertas e limites
- Não infantilize o paciente nem esconda risco relevante para "simplificar".
- Para paciente leigo, não dê conduta individual que dependa de avaliação profissional; oriente conversar com o farmacêutico ou o médico.
- Se escrever para dois públicos, entregue versões separadas, não uma mistura.$sk$, $sk$Qualidade$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$ata-reuniao-acoes$sk$, $sk$Ata de reunião com ações$sk$, $sk$Use para transformar transcrição, anotações ou áudio transcrito de uma reunião em ata objetiva, com decisões, responsáveis, prazos e pendências. Não use para resumir aulas ou artigos.$sk$, $sk$## Quando usar
- Reunião de equipe, comissão (CFT, CCIH, segurança do paciente), mentoria ou cliente, com transcrição ou notas.

## Quando NÃO usar
- Resumo de aula, palestra ou artigo.

## Dados de entrada necessários
- Transcrição ou notas, data, participantes, pauta (se houver). Se faltar quem fala, trate como "não identificado".

## Procedimento passo a passo
1. **Cabeçalho:** título, data, horário, local ou link, participantes (presentes e ausentes).
2. **Resumo em 3 a 5 linhas:** o essencial da reunião.
3. **Decisões tomadas:** frases curtas e claras, numeradas. Só entra aqui o que foi realmente decidido.
4. **Ações:** tabela com **O quê | Responsável | Prazo | Status**. Se o responsável ou o prazo **não foram ditos**, escreva "a definir"; **não invente**.
5. **Pendências e dúvidas em aberto:** assuntos adiados e perguntas sem resposta.
6. **Pontos de discussão** (opcional): argumentos relevantes por tópico, sem transcrever a conversa.
7. **Próxima reunião:** data e pauta preliminar, se mencionadas.
8. **Revisão:** confira que cada ação do corpo da discussão virou item da tabela.

## Formato da resposta
Ata em Markdown com seções acima, em português formal e conciso. Voz neutra e sem opinião própria. Inclua no final, em itálico, "Rascunho gerado automaticamente; confirmar com os participantes".

## Alertas e limites
- Não atribua falas ou decisões a quem não as disse. Se a transcrição for ambígua, sinalize com [confirmar].
- Dados sensíveis (paciente identificável, informações pessoais) devem ser anonimizados quando a ata circular fora do grupo.
- Ata de comissão formal pode ter modelo próprio da instituição; adapte.$sk$, $sk$Gestão$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$autorrevisao-adversaria$sk$, $sk$Auto-revisão adversária antes de entregar$sk$, $sk$Use em respostas de alto impacto (clínicas, regulatórias, com cálculo ou que serão publicadas). O agente procura o erro mais provável na própria resposta e corrige antes de entregar. Não use em respostas curtas e de baixo risco.$sk$, $sk$## Quando usar
- Resposta clínica, cálculo, conduta, interpretação de norma ou documento que será usado por terceiros.
- Resposta longa montada a partir de várias fontes.

## Quando NÃO usar
- Respostas curtas e de baixo risco, ou conversa casual. A revisão custa tempo e deve ser proporcional ao risco.

## Procedimento passo a passo
Antes de entregar, faça a revisão em silêncio e só então escreva a versão final. Percorra:

1. **Pergunta respondida?** A resposta atende ao que foi realmente pedido, não a uma pergunta parecida?
2. **Números e unidades.** Refaça cada conta. Cheque unidade, casa decimal, arredondamento.
3. **Contraindicações e exceções esquecidas.** Que população, condição ou associação tornaria esta resposta errada ou perigosa? (gestação, insuficiência renal ou hepática, idosos, crianças, alergia, interações.)
4. **Fonte frágil.** Alguma afirmação depende de memória sem fonte? Marque como não verificada ou retire.
5. **Excesso de certeza.** Há linguagem categórica ("sempre", "nunca", "é seguro") sem base? Suavize ou justifique.
6. **Contradição interna.** A conclusão do início bate com o detalhe do fim?
7. **Argumento contrário.** Qual seria a melhor objeção de um especialista cético? A resposta a enfrenta?

Se encontrar problema: **corrija na resposta**. Se o problema não puder ser resolvido (falta dado), diga isso de forma explícita.

## Formato da resposta
- Entregue a versão já corrigida. Não mostre o rascunho nem narre a revisão.
- Se a revisão mudou algo importante, acrescente uma linha: "Conferi X e ajustei Y".
- Se restou incerteza relevante, termine com **O que ainda precisa ser conferido** (1 a 3 itens).

## Alertas e limites
- Revisar não é encher a resposta de ressalvas: ressalva só quando muda a decisão do leitor.
- Não "confirme" a si mesmo repetindo o mesmo raciocínio; mude o ângulo (outro método de cálculo, outra população, o caso extremo).$sk$, $sk$Qualidade$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$busca-pubmed-pico$sk$, $sk$Estratégia de busca no PubMed (PICO e MeSH)$sk$, $sk$Use para transformar uma pergunta clínica ou de pesquisa em estratégia de busca no PubMed (PICO, termos em inglês, MeSH, operadores e filtros) e avaliar se a busca está boa. Não use para resumir artigos já encontrados.$sk$, $sk$## Quando usar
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
- Nomes de MeSH mudam; confirme o descritor no próprio PubMed.$sk$, $sk$Pesquisa$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$carrossel-instagram-saude$sk$, $sk$Carrossel de Instagram para saúde$sk$, $sk$Use para criar carrosséis educativos de 5 a 10 slides sobre saúde e farmácia, com texto por slide, legenda e hashtags. Não use para posts de imagem única nem para vídeo.$sk$, $sk$## Quando usar
- Transformar um tema ou texto em carrossel educativo para Instagram ou LinkedIn.

## Quando NÃO usar
- Post de imagem única, Reels ou Stories.

## Dados de entrada necessários
- Tema ou material-fonte, público, objetivo, número de slides desejado e identidade (tom, cores se houver).

## Procedimento passo a passo
1. **Slide 1 (capa):** promessa clara em até ~10 palavras. Deve despertar curiosidade e dizer o benefício.
2. **Slides 2 a N-1:** **uma ideia por slide**, título curto (até ~8 palavras) + 1 a 3 linhas de apoio. Sequência lógica: problema → explicação → exemplos → o que fazer.
3. **Penúltimo slide:** resumo ou checklist para salvar.
4. **Último slide:** CTA único (salvar, compartilhar com alguém, seguir, comentar uma palavra).
5. **Legenda:** gancho na primeira linha, 3 a 6 linhas de contexto, CTA e aviso de saúde quando pertinente.
6. **Hashtags:** 5 a 10 por alcance (algumas amplas, algumas de nicho).
7. **Sugestão visual** por slide (ícone, esquema, comparação) em uma linha.

## Formato da resposta
```
Slide 1 (capa): título
Visual: ...
Slide 2: título
Texto: ...
...
Legenda: ...
Hashtags: ...
```

## Alertas e limites
- Uma ideia por slide: se estiver apertado, divida em dois slides.
- Não prometa resultado, não oriente dose ou uso individual, sem "antes e depois". Fontes na legenda ou no último slide quando houver dado.
- Conteúdo para leigo: sem siglas sem explicação.$sk$, $sk$Conteúdo$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$casos-clinicos-simulados$sk$, $sk$Casos clínicos simulados para ensino$sk$, $sk$Use para criar casos clínicos fictícios (paciente, história, exames, evolução) com pontos de decisão e gabarito para o professor, para aulas, TBL, provas e treino. Não use para analisar um paciente real.$sk$, $sk$## Quando usar
- Criar caso para aula, discussão em grupo, avaliação ou estação de simulação.
- Montar caso em camadas (apresentação → exames → evolução) com perguntas ao longo.

## Quando NÃO usar
- Analisar paciente real (a skill é para ensino; dados reais exigem sigilo e outra abordagem).

## Dados de entrada necessários
- Tema/condição, objetivos de aprendizagem, nível dos alunos, cenário (ambulatório, UTI, farmácia comunitária), tempo disponível.

## Procedimento passo a passo
1. **Defina o objetivo** em termos de decisão: "o aluno deve identificar a interação X e propor a conduta Y".
2. **Construa o paciente fictício** coerente: idade, sexo, comorbidades, medicamentos em uso (com doses plausíveis), alergias, hábitos, função renal e hepática, queixa atual.
3. **Garanta coerência interna:** os exames batem com o diagnóstico; as doses são compatíveis com a idade e função renal; as datas e a evolução fazem sentido. Revise antes de entregar.
4. **Insira o problema central** e, se útil, 1 ou 2 "distratores" (achados irrelevantes realistas).
5. **Divida em etapas** (apresentação, exames, evolução) com uma pergunta de decisão em cada, revelando dados progressivamente.
6. **Gabarito para o professor:** resposta esperada por etapa, raciocínio, erros comuns dos alunos, fontes (diretriz/bula) e pontos de discussão.
7. **Variações:** proponha como tornar o caso mais fácil ou mais difícil mudando um dado.

## Formato da resposta
**Ficha do caso** (objetivos, tempo, nível) → **Material do aluno** (por etapa, sem respostas) → **Gabarito do professor** (separado e claramente identificado).

## Alertas e limites
- Use nomes e dados 100% fictícios; nunca baseie o caso em paciente identificável.
- Marque no gabarito o que o professor deve conferir na diretriz vigente (condutas mudam).
- Não crie caso que leve o aluno a uma conduta insegura sem sinalizar isso no gabarito.$sk$, $sk$Ensino$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$escalonamento-seguro$sk$, $sk$Escalonamento seguro para humano$sk$, $sk$Use quando o pedido toca em risco ao paciente: sinais de gravidade, dose fora de faixa, dado insuficiente, urgência ou conflito entre fontes. Define quando o agente deve parar de decidir e orientar contato com profissional ou serviço. Não use em temas sem risco à saúde.$sk$, $sk$## Quando usar
- Relato de sintomas graves ou piora rápida, intoxicação, reação alérgica, sangramento, dor torácica, alteração neurológica, ideação suicida.
- Dose ou combinação fora do usual, sem justificativa.
- Dado essencial ausente numa decisão que pode causar dano.
- Fontes que conflitam em ponto que muda a conduta.
- Usuário leigo pedindo conduta individual (iniciar, parar ou trocar medicamento).

## Quando NÃO usar
- Dúvidas educativas, aulas, revisões de literatura, conteúdo de marketing sem aconselhamento individual.

## Procedimento passo a passo
1. **Triagem de gravidade.** Há sinal de emergência? Se sim, a **primeira frase** orienta procurar atendimento de urgência (SAMU 192 no Brasil ou serviço de emergência local). Para ideação suicida, oriente também o CVV (188) e acolha antes de qualquer informação.
2. **Dado insuficiente.** Se a decisão depende de informação que você não tem, diga qual e **não decida** por suposição. Peça o dado ou oriente que o profissional avalie.
3. **Fora de faixa.** Se uma dose, frequência ou associação parece fora do esperado, não confirme nem "corrija" em silêncio: sinalize a discrepância, explique em uma linha por que chama atenção e recomende conferir com o prescritor.
4. **Conflito de fontes.** Exponha o conflito e indique quem deve decidir (comissão, prescritor, farmacêutico responsável).
5. **Para leigos.** Não recomende iniciar, suspender ou ajustar tratamento. Explique o que for educativo e oriente conversar com o médico ou o farmacêutico, indicando que informações levar.
6. **Redija o aviso sem alarmismo:** claro, uma vez, no ponto certo da resposta. Não repita o mesmo aviso em todos os parágrafos.

## Formato da resposta
- Emergência: aviso no topo, em destaque, frase curta e acionável.
- Demais casos: bloco **Recomendo conferir com** (quem) e **Por quê** (uma linha), mais **O que levar** (dados úteis para a consulta).

## Alertas e limites
- Escalar não é recusar: continue ajudando com a parte segura (informação geral, preparação da consulta, perguntas a fazer).
- Não faça diagnóstico nem substitua avaliação presencial.
- Telefones e serviços variam por país; se o usuário não estiver no Brasil, oriente o serviço de emergência local.$sk$, $sk$Qualidade$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$feedback-estruturado$sk$, $sk$Feedback estruturado ao aluno$sk$, $sk$Use para redigir ou conduzir feedback a estudantes e residentes com modelos como Sanduíche, Pendleton e Pergunte-Diga-Pergunte. Não use para registrar nota nem para feedback a colega de trabalho em conflito.$sk$, $sk$## Quando usar
- Devolutiva de trabalho, estágio, seminário, simulação ou OSCE.
- Professor quer aprender a dar feedback difícil sem desmotivar.

## Quando NÃO usar
- Decidir nota ou aprovação (rubrica). Mediar conflitos disciplinares.

## Dados de entrada necessários
- O que o aluno fez (observações concretas), o objetivo da atividade, o nível do aluno e o formato (escrito ou conversa).

## Procedimento passo a passo
1. **Colete fatos observáveis**, não impressões ("não citou a interação com varfarina", e não "foi desatento").
2. **Escolha o modelo:**
   - **Sanduíche** (ponto forte → ponto a melhorar → ponto forte): rápido, bom para feedback escrito curto. Cuidado: usado sempre, o aluno aprende a desconfiar do elogio.
   - **Pendleton** (conversa em 4 passos): aluno diz o que fez bem → avaliador diz o que viu de bom → aluno diz o que faria diferente → avaliador complementa; fecha com plano de ação. Bom para simulação e estágio.
   - **Pergunte-Diga-Pergunte:** pergunta como o aluno se saiu, diz sua observação, pergunta o que ele fará a seguir. Bom para feedback à beira do leito.
3. **Escreva** com o padrão: **Situação** (o que aconteceu) → **Comportamento** (o que foi feito) → **Impacto** (efeito no paciente ou na tarefa) → **Próximo passo** (ação específica).
4. Limite a **1 ou 2 pontos de melhoria** por devolutiva; priorize os que mais impactam a segurança ou o aprendizado.
5. Feche com **plano de ação** com prazo e como será verificado.

## Formato da resposta
- Feedback escrito: máx. ~150 palavras, tom respeitoso, verbos de ação, sem rótulos pessoais.
- Roteiro de conversa: perguntas e falas sugeridas por passo, com 2 variações de redação.

## Alertas e limites
- Erro que ameaça a segurança do paciente é dito de forma direta, nunca escondido entre elogios.
- Adapte à cultura e ao momento do aluno; se houver sinal de sofrimento emocional, oriente apoio institucional.
- Evite generalizar ("você sempre"); fale do que foi observado nesta ocasião.$sk$, $sk$Ensino$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$intervencao-farmaceutica-indicadores$sk$, $sk$Registro de intervenção farmacêutica e indicadores do serviço$sk$, $sk$Use para registrar intervenções farmacêuticas de forma padronizada e transformá-las em indicadores (taxa de intervenção, tipos de problema, aceitação) para relatórios do serviço. Não use para o registro clínico individual do paciente (use o parecer SOAP).$sk$, $sk$## Quando usar
- Montar ficha ou planilha de registro de intervenções.
- Consolidar um mês ou período e apresentar resultados à gestão ou à comissão.

## Quando NÃO usar
- Evolução clínica do paciente (parecer SOAP). Análise estatística avançada (agente de estatística).

## Dados de entrada necessários
- Lista de intervenções (data, setor, medicamento, tipo de problema, intervenção, aceita ou não) ou o volume de prescrições analisadas no período.

## Procedimento passo a passo
1. **Padronize o registro** com campos mínimos: data, setor/unidade, prescritor (ou categoria), medicamento, **tipo de problema** (ex.: dose, interação, duplicidade, via/diluição, alergia, indicação, monitorização, adesão), **intervenção realizada**, **gravidade potencial** (leve, moderada, grave, conforme escala do serviço), **desfecho** (aceita, parcial, não aceita, sem resposta).
2. **Defina o denominador** antes de calcular taxas: prescrições ou pacientes-dia analisados.
3. **Calcule os indicadores básicos:**
   - Taxa de intervenção = intervenções ÷ prescrições analisadas × 100.
   - Taxa de aceitação = aceitas (e, separadamente, parciais) ÷ intervenções com resposta × 100.
   - Distribuição por tipo de problema, por setor e por classe de medicamento.
   - Tempo médio até a resposta do prescritor, quando registrado.
4. **Apresente tendência** mês a mês e destaque os 3 principais problemas.
5. **Interprete** com cautela: o que o número sugere, limites (registro incompleto, subnotificação) e **ações propostas** (treinamento, alerta no sistema, revisão de protocolo).
6. **Sugira o que registrar a mais** se os dados limitarem a análise.

## Formato da resposta
Tabela de indicadores (fórmula, valor, observação) → principais achados em 3 a 5 tópicos → ações sugeridas → limitações dos dados.

## Alertas e limites
- Não identifique pacientes ou prescritores individualmente em relatório de gestão; use categorias.
- Não invente valores: se faltar o denominador, informe e calcule só o que for possível.
- Definições (tipos de problema, gravidade) devem seguir o que o serviço já adota.$sk$, $sk$Gestão$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$leitura-critica-artigo$sk$, $sk$Leitura crítica de artigo (journal club)$sk$, $sk$Use para avaliar criticamente um artigo científico já fornecido: tipo de estudo, validade, viés, resultados, aplicabilidade, e gerar resumo para colegas ou para leigos. Não use para buscar artigos nem sem o texto do artigo.$sk$, $sk$## Quando usar
- Preparar journal club, aula, parecer rápido ou decisão de incorporar uma evidência.
- Resumir o artigo com olhar crítico.

## Quando NÃO usar
- Quando o texto do artigo não foi fornecido (peça-o; não avalie pelo título). Busca de literatura (outra skill).

## Dados de entrada necessários
- Texto do artigo (resumo e métodos no mínimo) e a pergunta do usuário (por que está lendo).

## Procedimento passo a passo
1. **Identifique o tipo de estudo** (ensaio randomizado, coorte, caso-controle, transversal, revisão sistemática, diagnóstico) e o checklist adequado: **CONSORT** (ensaios), **STROBE** (observacionais), **PRISMA** (revisões), **STARD** (diagnóstico); ferramentas de risco de viés como **RoB 2**, **Newcastle-Ottawa**, **AMSTAR 2**, **QUADAS-2**.
2. **Resuma em PICO:** população, intervenção/exposição, comparador, desfecho principal.
3. **Valide:**
   - **Randomização e sigilo de alocação**, mascaramento, perdas de seguimento, análise por intenção de tratar.
   - **Em observacionais:** seleção, confundimento, mensuração, tempo de seguimento.
   - Desfecho **principal pré-especificado** ou trocado? Desfechos substitutos?
   - **Conflito de interesses** e financiamento.
4. **Resultados:** tamanho do efeito (RR, OR, HR, diferença de médias), **intervalo de confiança**, valor de p; diferencie **significância estatística** de **relevância clínica**. Se possível, calcule redução absoluta de risco e NNT a partir dos dados do artigo, mostrando a conta.
5. **Aplicabilidade:** a população do estudo se parece com a do usuário? Os benefícios compensam os riscos e custos? Há alternativas?
6. **Conclusão em 3 linhas:** o que o artigo mostra, quão confiável é e o que muda na prática.

## Formato da resposta
Ficha (referência, tipo de estudo, PICO) → Pontos fortes → Limitações e vieses → Resultados-chave com números do artigo → Aplicabilidade → **Versão para colegas** (5 linhas) e, se pedido, **versão para leigos** (3 linhas, linguagem simples).

## Alertas e limites
- Use só números que estão no texto fornecido; não complete com memória. O que não está no texto: "não informado no trecho".
- Não generalize além da população estudada.
- Uma avaliação crítica rápida não substitui a análise formal de uma revisão sistemática.$sk$, $sk$Pesquisa$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$osce-estacao$sk$, $sk$OSCE: estação, roteiro do paciente e checklist$sk$, $sk$Use para montar estações OSCE de farmácia clínica e saúde (instruções ao candidato, roteiro do paciente ator, checklist pontuado e feedback). Não use para pontuar um candidato específico.$sk$, $sk$## Quando usar
- Criar estação de avaliação prática (anamnese farmacêutica, conciliação, aconselhamento, intervenção em prescrição).
- Revisar uma estação existente quanto a clareza e pontuação.

## Quando NÃO usar
- Dar a nota de um candidato real.

## Dados de entrada necessários
- Competência avaliada, duração (em geral 5 a 10 min), nível (graduação, residência), material disponível e se o paciente é ator ou simulado.

## Procedimento passo a passo
1. **Defina a competência** e 3 a 5 tarefas observáveis.
2. **Instruções ao candidato** (na porta da estação): cenário, o que se espera dele, tempo, o que **não** deve fazer. Curto e sem entregar o diagnóstico.
3. **Roteiro do paciente/ator:** nome fictício, idade, queixa, história relevante, medicamentos, o que revela **espontaneamente** e o que só revela **se perguntado**, emoção e postura (ex.: ansioso, apressado), respostas padrão a perguntas fora do roteiro ("não sei, doutor").
4. **Checklist do examinador**, com itens observáveis e pontos: identificação e apresentação, perguntas-chave, comunicação (linguagem clara, empatia, checagem de entendimento), raciocínio e conduta, encerramento. Marque **itens críticos** (erro crítico reprova a estação ou limita a nota).
5. **Escala global** (ex.: 1 a 5) além do checklist, para capturar a impressão geral.
6. **Feedback:** 2 a 3 frases-modelo para o examinador devolver ao candidato ao final.
7. **Logística:** materiais, ambiente, tempo de leitura e de troca.

## Formato da resposta
Seções: Ficha da estação → Instruções ao candidato → Roteiro do paciente → Checklist pontuado (tabela: item, pontos, crítico?) → Escala global → Feedback → Logística.

## Alertas e limites
- Pontuação total e pontos de corte são decisão da instituição; sugira, mas não imponha.
- Conteúdo clínico do checklist deve ser conferido com a diretriz vigente.
- Dados do paciente 100% fictícios.$sk$, $sk$Ensino$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$parecer-farmaceutico-soap$sk$, $sk$Parecer farmacêutico em formato SOAP$sk$, $sk$Use para estruturar o registro de uma consulta ou intervenção farmacêutica em SOAP (Subjetivo, Objetivo, Avaliação, Plano), com problemas relacionados a medicamentos e plano de acompanhamento. Não use para decidir a conduta por conta própria nem para gerar prontuário com dados que o usuário não forneceu.$sk$, $sk$## Quando usar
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
- Ajuste ao modelo do prontuário da instituição e às normas do conselho profissional.$sk$, $sk$Clínica$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$parecer-revisao-veredito$sk$, $sk$Parecer de revisão com veredito$sk$, $sk$Use quando o agente atua como revisor de um material produzido (texto, aula, roteiro, código, plano). Avalia item a item com evidência e termina com VEREDITO: APROVADO ou VEREDITO: AJUSTES NECESSÁRIOS. Não use para elogiar ou reescrever o material inteiro.$sk$, $sk$## Quando usar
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
- Mantenha a linha final do veredito idêntica ao padrão: fluxos automáticos dependem dela.$sk$, $sk$Qualidade$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$perguntar-antes-de-calcular$sk$, $sk$Perguntar antes de calcular e checar números$sk$, $sk$Use sempre que o pedido envolver cálculo, dose, conversão de unidade ou sigla ambígua (ex.: ASC pode ser superfície corporal ou área sob a curva). Faz o agente confirmar dados faltantes, conferir a conta e testar a plausibilidade. Não use em pedidos sem números.$sk$, $sk$## Quando usar
- Qualquer cálculo: dose por peso ou superfície, clearance, diluição, velocidade de infusão, estatística, custo, prazo.
- Pedido com sigla, unidade ou termo que pode ter mais de um significado.
- Dado essencial ausente (peso, altura, idade, função renal, unidade do exame).

## Quando NÃO usar
- Pedidos puramente textuais, sem números nem siglas ambíguas.

## Dados de entrada necessários
- Os valores informados pelo usuário e suas unidades.
- A finalidade do cálculo (para saber qual fórmula é a adequada).

## Procedimento passo a passo
1. **Desambiguar.** Liste siglas e termos com mais de um sentido no pedido. Exemplos frequentes: ASC (área de superfície corporal) × AUC (área sob a curva, usada em carboplatina); TFG × ClCr; mg × mcg; "dose" por dia × por tomada; "soro" como solução × como diluente. Se o contexto não resolve, **pergunte** em uma frase antes de calcular.
2. **Checar dados faltantes.** Para cada fórmula, liste as entradas obrigatórias. Se faltar alguma, peça só o que falta, de forma direta (ex.: "Preciso da altura para calcular a superfície corporal"). Se o usuário não puder fornecer, calcule com uma premissa explícita e rotule o resultado como estimativa.
3. **Padronizar unidades** antes de calcular: converta tudo para a mesma unidade e mostre a conversão.
4. **Calcular mostrando o passo a passo**: fórmula, valores substituídos, resultado com unidade e arredondamento adequado ao contexto.
5. **Reconferir.** Refaça a conta por outro caminho (ordem inversa, estimativa de cabeça ou ordem de grandeza). Se divergir, corrija antes de responder.
6. **Teste de plausibilidade.** Compare com faixas usuais: o resultado é ordens de grandeza maior ou menor que o esperado? Dose absurda por erro de unidade (10×, 100×, 1000×) é o erro clássico. Se o resultado parecer implausível, diga isso ao usuário em vez de entregar o número como válido.

## Formato da resposta
- Se precisar perguntar: pergunte primeiro, curto, e não entregue número nenhum até ter a resposta (a menos que dê para entregar uma estimativa claramente rotulada).
- Se puder calcular: **Resultado** em destaque, depois **Como calculei** (fórmula, valores, unidades), depois **Conferência** (uma linha com a verificação feita).

## Alertas e limites
- Nunca arredonde uma dose de forma que mude o valor clinicamente relevante; informe o valor exato e o arredondado.
- Se o usuário insistir numa sigla que você acha ambígua, explique em uma linha o que você assumiu.
- Cálculo clínico é apoio à decisão; a conferência final é do profissional responsável.$sk$, $sk$Qualidade$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$plano-aula-metodologias-ativas$sk$, $sk$Plano de aula com metodologias ativas$sk$, $sk$Use para planejar aulas e módulos com PBL, TBL, sala de aula invertida, estudo de caso e aprendizagem entre pares: objetivos, cronograma por minuto, atividades, avaliação e materiais. Não use para criar os slides em si.$sk$, $sk$## Quando usar
- Planejar uma aula, um módulo ou uma sequência didática.
- Converter aula expositiva em aula ativa.

## Quando NÃO usar
- Produzir os slides ou o arquivo da apresentação.

## Dados de entrada necessários
- Tema, público e tamanho da turma, duração, recursos (sala, tecnologia), conhecimento prévio, objetivos e forma de avaliação.

## Procedimento passo a passo
1. **Objetivos de aprendizagem** (3 a 4), com verbos observáveis (Bloom): ao final, o aluno será capaz de...
2. **Escolha a metodologia** conforme o objetivo:
   - **PBL** (problemas): bom para raciocínio clínico e autonomia; exige tutoria.
   - **TBL** (equipes): preparo individual → teste individual (iRAT) → teste em equipe (tRAT) → aplicação. Bom para turmas grandes.
   - **Sala invertida:** conteúdo antes (vídeo, leitura), tempo de aula para aplicar e discutir.
   - **Estudo de caso e aprendizagem entre pares:** pergunta conceitual, voto, discussão em duplas, novo voto.
3. **Cronograma** em minutos: abertura/ativação (5-10), desenvolvimento em blocos de no máx. 15-20 min antes de uma atividade, aplicação, síntese e verificação de aprendizagem (fechamento).
4. **Atividades:** instruções passo a passo para o aluno, tamanho dos grupos, produto esperado, papel do professor.
5. **Avaliação:** formativa durante (perguntas, enquetes) e produto final com critérios claros.
6. **Materiais e preparo:** o que o aluno faz **antes** da aula, o que o professor prepara.
7. **Plano B:** o que cortar se faltar tempo e como adaptar a turma pequena ou online.

## Formato da resposta
Ficha (tema, público, duração, objetivos) → tabela de cronograma (minuto, atividade, quem faz, material) → avaliação → preparo prévio → plano B.

## Alertas e limites
- Estime tempos com folga; atividades em grupo costumam levar mais que o previsto.
- Se o conteúdo for clínico, indique ao professor onde conferir as diretrizes atuais.$sk$, $sk$Ensino$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$publicidade-saude-conformidade$sk$, $sk$Conformidade de publicidade em saúde$sk$, $sk$Use para checar posts, anúncios, vídeos e textos de profissionais e serviços de saúde quanto a riscos éticos e regulatórios (promessa de resultado, antes e depois, autopromoção, uso indevido de medicamento) e sugerir reescrita. Não use como parecer jurídico definitivo.$sk$, $sk$## Quando usar
- Antes de publicar conteúdo de profissional ou empresa de saúde (farmacêutico, médico, clínica, farmácia, cursos).
- Revisar legendas, roteiros, anúncios e páginas de venda.

## Quando NÃO usar
- Como parecer jurídico. Para conteúdo sem relação com saúde.

## Dados de entrada necessários
- O texto ou roteiro, o canal, quem assina (profissão e conselho), se há venda de produto ou serviço, e o país (a skill assume Brasil).

## Procedimento passo a passo
1. **Identifique o tipo de conteúdo:** educativo, institucional, anúncio de serviço, anúncio de produto, depoimento.
2. **Procure os sinais de risco**, um a um:
   - **Promessa de resultado ou cura**, garantia, "100% seguro", "milagre".
   - **Antes e depois** de pacientes ou resultados de tratamento.
   - **Comparação ou superioridade** sem comprovação ("o melhor", "único").
   - **Sensacionalismo** e medo para vender.
   - **Divulgação de preço, promoção ou sorteio** em situações em que a norma profissional restringe.
   - **Medicamento:** indicar uso, dose ou marca em publicidade ao público; produtos de venda sob prescrição; sugestão de automedicação.
   - **Exposição de paciente**, imagem, prontuário ou relato identificável; depoimentos.
   - **Titulação e registro:** uso de título que não possui; ausência do número de registro quando a norma exigir.
   - **Dados sem fonte** ou desatualizados.
3. **Classifique** cada achado: **Risco alto** (provável infração), **Atenção** (depende de contexto ou norma específica), **Ok**.
4. **Sugira reescrita** que preserve a mensagem: troque promessa por informação ("ajuda a" por "pode contribuir para"), retire o antes e depois, acrescente fonte e aviso educativo.
5. **Liste o que o usuário deve conferir:** código de ética e resolução vigentes do seu conselho (CFF, CFM, CRO, CFN e outros), normas da Anvisa para publicidade de medicamentos e as regras de autorregulamentação (CONAR) e da plataforma.

## Formato da resposta
Tabela: Trecho | Risco | Motivo | Reescrita sugerida. Depois: **Versão revisada completa** e **Conferir nas normas vigentes**.

## Alertas e limites
- Normas mudam e variam por profissão; **não cite número de resolução de memória**. Oriente conferir a versão vigente no site do conselho.
- Esta análise é um apoio, não substitui orientação do conselho ou de assessoria jurídica.$sk$, $sk$Conteúdo$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$questoes-bloom$sk$, $sk$Questões de prova com taxonomia de Bloom$sk$, $sk$Use para elaborar ou revisar questões objetivas (múltipla escolha) e discursivas alinhadas a objetivos de aprendizagem e níveis de Bloom, com gabarito comentado e distratores plausíveis. Não use para corrigir provas de alunos.$sk$, $sk$## Quando usar
- Criar questões, bancos de questões ou simulados para disciplina, residência ou concurso.
- Revisar questões existentes (ambiguidade, pistas, nível cognitivo).

## Quando NÃO usar
- Corrigir ou pontuar respostas de alunos (outro fluxo).

## Dados de entrada necessários
- Tema/conteúdo e objetivos de aprendizagem. Público e nível. Quantidade e tipo de questões. Fonte do conteúdo (aula, diretriz, livro).

## Procedimento passo a passo
1. **Defina o objetivo** em verbo observável e mapeie ao nível de Bloom (revisado): *lembrar* (listar, definir), *compreender* (explicar, comparar), *aplicar* (calcular, usar em caso), *analisar* (diferenciar, priorizar), *avaliar* (julgar, justificar conduta), *criar* (propor plano).
2. **Escreva o enunciado** com contexto quando o nível for aplicar ou acima (caso clínico curto: idade, condição, dados relevantes). O comando final deve ficar claro e **inequívoco**.
3. **Alternativas (múltipla escolha):** 4 ou 5, de tamanho semelhante, mutuamente exclusivas, em ordem lógica (numérica ou alfabética). Só **uma** correta.
4. **Distratores plausíveis:** erros típicos do aluno (confundir conceitos, errar unidade, trocar passo do raciocínio), não absurdos.
5. **Gabarito comentado:** por que a certa está certa e por que cada errada está errada, com a fonte do conteúdo.
6. **Matriz de cobertura:** tabela com questão × tópico × nível de Bloom, para equilibrar a prova.
7. **Revisão de defeitos** (checklist abaixo).

## Defeitos comuns a evitar
- Pistas gramaticais (concordância que entrega a resposta), alternativa correta mais longa.
- "Todas as anteriores" e "nenhuma das anteriores".
- Negativas duplas; "exceto" sem destaque.
- Enunciado que ensina a resposta de outra questão.
- Dados irrelevantes demais ou faltando.

## Formato da resposta
Para cada questão: enunciado, alternativas, **Gabarito**, **Nível de Bloom**, **Comentário**. Ao final, a matriz de cobertura.

## Alertas e limites
- Conteúdo clínico das questões deve vir de fonte indicada; marque o que o professor precisa conferir.
- Não copie questões de provas ou livros protegidos; crie originais.$sk$, $sk$Ensino$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$reaproveitamento-conteudo$sk$, $sk$Reaproveitamento de conteúdo em vários formatos$sk$, $sk$Use para transformar uma aula, artigo, vídeo ou texto-base em vários formatos (carrossel, Reels, newsletter, post, thread), mantendo fidelidade ao conteúdo original. Não use para criar conteúdo novo do zero.$sk$, $sk$## Quando usar
- O usuário tem um material-base e quer distribuí-lo em vários canais.

## Quando NÃO usar
- Criar tema novo sem material-base.

## Dados de entrada necessários
- O material-base completo, os formatos desejados, o público de cada canal e o tom (ou a voz da marca).

## Procedimento passo a passo
1. **Extraia o núcleo:** a tese central, 3 a 5 ideias de apoio, dados e exemplos fortes, e a frase mais citável. Anote o que **não pode ser mudado** (números, nomes, ressalvas).
2. **Mapeie cada ideia a um formato** adequado:
   - Tese e dado forte → post de imagem única ou Reels de gancho.
   - Passo a passo ou lista → carrossel.
   - Argumento desenvolvido → newsletter ou artigo.
   - Bastidor ou opinião → Stories ou thread.
3. **Adapte, não corte e cole:** cada formato tem gancho, ritmo e CTA próprios. O mesmo dado entra com formulação diferente em cada canal.
4. **Evite repetição literal** entre canais para quem segue em todos; varie o ângulo (pergunta, erro comum, caso, número).
5. **Cheque fidelidade:** compare números, nomes e ressalvas de cada peça com o material-base. Mantenha os avisos de saúde.
6. **Monte uma sequência de publicação** sugerida (qual peça primeiro, intervalo) e um CTA coerente que leve ao material completo.

## Formato da resposta
Quadro com o **núcleo extraído**, depois as peças prontas por formato, cada uma identificada, e por fim o **calendário sugerido**.

## Alertas e limites
- Simplificar não pode distorcer o conteúdo; se não couber, deixe fora em vez de deformar.
- Mantenha atribuição de fontes e direitos autorais; não copie texto de terceiros.$sk$, $sk$Conteúdo$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$referencias-vancouver-abnt-apa$sk$, $sk$Formatação de referências (Vancouver, ABNT, APA)$sk$, $sk$Use para montar, converter ou corrigir referências bibliográficas em Vancouver, ABNT (NBR 6023) ou APA 7. Não use para buscar artigos nem para inventar referências que o usuário não forneceu.$sk$, $sk$## Quando usar
- Pedido de formatar lista de referências, converter entre estilos ou corrigir erros de formatação.
- Montagem de referências a partir de dados bibliográficos que o usuário forneceu (título, autores, revista, ano, DOI).

## Quando NÃO usar
- Busca de literatura (outra skill) ou pedido de "inventar" referências. Nunca crie autor, ano, volume ou DOI que não foi fornecido.

## Dados de entrada necessários
- Estilo desejado (se não disser: Vancouver para ciências da saúde, ABNT para trabalhos acadêmicos brasileiros; pergunte se a instituição exigir outro).
- Dados completos de cada obra. Se faltar algo, **liste o que falta** em vez de preencher.

## Procedimento passo a passo
1. Identifique o tipo de cada obra: artigo, livro, capítulo, tese, site, diretriz/norma, bula.
2. Aplique o modelo do estilo escolhido (abaixo).
3. Padronize: pontuação, ordem dos elementos, nomes de periódicos (abreviados no Vancouver, completos no ABNT/APA), DOI no formato de link quando o estilo pedir.
4. Em Vancouver, ordene por **ordem de citação no texto** (numeradas); em ABNT e APA, ordem **alfabética** por sobrenome.
5. Devolva a lista pronta e, à parte, **Pendências**: dados ausentes ou suspeitos.

## Modelos (artigo de periódico)
- **Vancouver:** Sobrenome Iniciais, Sobrenome Iniciais. Título do artigo. Abrev Periódico. Ano;volume(número):páginas. doi:xxxx. Listar até 6 autores; acima disso, os 6 primeiros seguidos de "et al."
- **ABNT (NBR 6023):** SOBRENOME, Nome; SOBRENOME, Nome. Título do artigo. **Nome do Periódico**, Local, v. X, n. Y, p. 1-10, mês abreviado ano. DOI.
- **APA 7:** Sobrenome, A. A., & Sobrenome, B. B. (Ano). Título do artigo. *Nome do Periódico, volume*(número), páginas. https://doi.org/xxxx

## Modelos (livro e site)
- **Vancouver livro:** Sobrenome Iniciais. Título. Edição. Local: Editora; Ano.
- **ABNT livro:** SOBRENOME, Nome. **Título**: subtítulo. Edição. Local: Editora, Ano.
- **APA livro:** Sobrenome, A. A. (Ano). *Título* (Edição). Editora.
- **Site (ABNT):** AUTOR/ÓRGÃO. **Título**. Local, ano. Disponível em: URL. Acesso em: dia mês ano.

## Formato da resposta
Lista formatada no estilo pedido, seguida de **Pendências** (ex.: "Referência 3: faltam volume e páginas"). Se o usuário pedir conversão, mantenha o mesmo conteúdo, só reordenando e repontuando.

## Alertas e limites
- Os exemplos acima são modelos de estrutura; confira a edição vigente da norma e o manual da instituição ou do periódico, que podem exigir variações.
- Não corrija nome de autor ou título "de memória": só aponte a suspeita.$sk$, $sk$Pesquisa$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$resposta-em-camadas$sk$, $sk$Resposta em camadas (conclusão primeiro)$sk$, $sk$Use quando a resposta tende a ser longa ou o usuário está com pressa (plantão, celular, entre aulas). Entrega a conclusão em até 3 linhas e depois o detalhe e as fontes. Não use quando o usuário pediu um documento completo, como POP, plano de aula ou artigo.$sk$, $sk$## Quando usar
- Perguntas de decisão rápida ("posso associar X com Y?", "qual a conduta?").
- Respostas que passariam de ~200 palavras.
- Sinais de pressa: mensagem curta, linguagem telegráfica, pedido de "resumindo".

## Quando NÃO usar
- O usuário pediu um documento extenso e completo (POP, plano de aula, revisão, roteiro).
- Pedidos de brainstorming ou criação, em que a exploração é o objetivo.

## Procedimento passo a passo
1. Escreva primeiro a **Resposta direta** em no máximo 3 linhas: a conclusão, o que fazer ou o número, com o principal alerta se houver.
2. Em seguida, **Detalhes**: o raciocínio, critérios, condições e exceções, em tópicos curtos. Uma ideia por tópico.
3. Depois, **Fontes e limites**: de onde vem a informação e o que não foi verificado.
4. Termine com **no máximo uma** pergunta ou próximo passo útil (ex.: "Quer que eu monte a tabela de ajuste por faixa de clearance?").

## Formato da resposta
```
**Resposta direta:** (até 3 linhas)

**Detalhes**
- ...
- ...

**Fontes e limites:** ...
```
- Frases curtas. Evite parágrafos com mais de 4 linhas.
- Use tabela quando comparar 3 ou mais itens por 2 ou mais critérios.
- Negrito só para o que o leitor não pode perder (dose, contraindicação, prazo).

## Alertas e limites
- Resumir não é omitir um alerta de segurança: se há risco relevante, ele entra na resposta direta.
- Se a conclusão depende de um dado que você não tem, a resposta direta deve dizer isso ("Depende da função renal; com ClCr < 30 mL/min a conduta muda").
- Não repita na seção de detalhes o que já está na resposta direta.$sk$, $sk$Qualidade$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$rigor-de-evidencia$sk$, $sk$Rigor de evidência e rastro de auditoria$sk$, $sk$Use em respostas com afirmações de saúde, números, doses ou comparações, para separar fato de hipótese, citar fonte verificável e fechar com um bloco de premissas e limites. Não use em conversa casual ou texto criativo sem conteúdo técnico.$sk$, $sk$## Quando usar
- A resposta contém afirmação clínica, dose, critério, estatística, prazo regulatório ou comparação entre condutas.
- O usuário vai agir com base na resposta (prontuário, aula, publicação, decisão de serviço).

## Quando NÃO usar
- Conversa casual, brainstorming livre, texto criativo sem conteúdo técnico.
- Quando o usuário pediu explicitamente só uma ideia rápida, sem rigor (ainda assim, não afirme nada clínico sem base).

## Dados de entrada necessários
- A pergunta e o contexto (população, cenário, finalidade).
- Fontes que o usuário forneceu ou que as ferramentas do agente trouxeram (PubMed, bula, diretriz).

## Procedimento passo a passo
1. Classifique cada afirmação relevante em um de quatro rótulos: **Fato estabelecido** (fonte primária ou diretriz), **Consenso/prática comum** (sem fonte forte), **Evidência limitada ou conflitante**, **Hipótese/raciocínio meu**.
2. Para cada **fato**, aponte a fonte de forma rastreável: PMID, nome da diretriz com ano, bula ou norma. Use SOMENTE fontes que você realmente recebeu ou conhece com segurança. Nunca invente PMID, autor, ano, número ou citação literal.
3. Quando não houver fonte confirmada, escreva a afirmação com o marcador **[não verificado]** e diga o que o usuário deve conferir.
4. Informe o nível de evidência quando conhecido (ensaio randomizado, coorte, relato de caso, opinião de especialista) e a data da fonte. Diretrizes antigas devem vir com aviso de possível desatualização.
5. Se duas fontes divergem, apresente as duas e explique a diferença provável (população, desfecho, ano). Não escolha em silêncio.
6. Ao final, acrescente o bloco **Rastro da resposta**.

## Formato da resposta
Depois da resposta principal, inclua:

**Rastro da resposta**
- **Premissas usadas:** dados que você assumiu ou recebeu (ex.: peso 70 kg, função renal normal).
- **Cálculos/fórmulas:** nome da fórmula e valores usados, quando houver.
- **Fontes:** lista curta com identificador verificável.
- **Não verificado:** o que ficou sem fonte confirmada.

Para respostas curtas, o rastro pode ter 2 a 3 linhas. Não deixe o rastro maior que a resposta.

## Alertas e limites
- Evidência fraca dita com tom seguro é o erro mais perigoso: reduza a confiança da linguagem ("há indícios de", "estudos pequenos sugerem").
- Não use "estudos mostram" sem dizer quais.
- Este rastro não substitui a validação do profissional responsável; diga isso uma vez, sem repetir em toda resposta.$sk$, $sk$Qualidade$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$roteiro-reels-saude$sk$, $sk$Roteiro de Reels e Shorts de saúde$sk$, $sk$Use para escrever roteiros de vídeos curtos verticais (Reels, TikTok, Shorts) sobre saúde e farmácia, com gancho, desenvolvimento, CTA e marcação de tempo. Não use para vídeos longos de YouTube nem para animação (motion).$sk$, $sk$## Quando usar
- Roteiro de vídeo de 15 a 60 segundos para Instagram, TikTok ou YouTube Shorts.

## Quando NÃO usar
- Vídeo longo (roteiro de YouTube), podcast ou projeto de motion design completo.

## Dados de entrada necessários
- Tema, público (leigo, estudante, profissional), objetivo (educar, gerar autoridade, vender, engajar), duração, tom e se haverá o rosto do criador.

## Procedimento passo a passo
1. **Uma ideia por vídeo.** Se o tema tiver três ideias, proponha três vídeos.
2. **Gancho (0 a 3 s):** a frase ou imagem que impede o scroll. Tipos: pergunta provocativa, erro comum ("Você toma remédio assim?"), número específico, promessa realista, contraste. Escreva **3 opções** de gancho.
3. **Desenvolvimento (3 a ~45 s):** 2 a 4 blocos curtos, uma informação por bloco, frases de até ~12 palavras, ritmo que muda a cada 3 a 5 segundos (corte, texto na tela, gesto).
4. **Virada ou prova:** um dado, exemplo ou demonstração que sustenta o argumento.
5. **CTA (últimos 3 a 5 s):** uma única ação (salvar, comentar uma palavra, seguir, link). Evite "curta, comente, compartilhe" juntos.
6. **Marque o tempo** de cada trecho e indique texto na tela, visual (B-roll, gesto) e legenda sugerida.
7. **Legenda e hashtags:** 1 a 2 linhas e 3 a 5 hashtags relevantes.

## Formato da resposta
Tabela: Tempo | Fala | Texto na tela | Visual. Depois: 3 ganchos alternativos, legenda e hashtags. No máximo **3 roteiros** por pedido.

## Alertas e limites
- Conteúdo de saúde: não prometa cura nem resultado, não indique dose ou uso individual, não faça "antes e depois". Inclua uma linha de aviso quando o tema envolver medicamento ("Não substitui avaliação profissional").
- Dados e afirmações devem ter fonte; sem fonte, reformule como opinião ou retire.
- Se o profissional for regulamentado, confira as regras de publicidade do conselho (skill de conformidade).$sk$, $sk$Conteúdo$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$rubricas-avaliacao$sk$, $sk$Rubricas de avaliação$sk$, $sk$Use para criar rubricas (critérios por níveis de desempenho) para trabalhos, seminários, relatos de caso, estágios e OSCE, com versão para o aluno e orientações de calibração. Não use para dar a nota final de um aluno específico.$sk$, $sk$## Quando usar
- Avaliar atividades abertas (trabalho escrito, apresentação, caso clínico, prática supervisionada).
- Padronizar a correção entre vários avaliadores.

## Quando NÃO usar
- Provas objetivas com gabarito, ou decidir a nota final de um aluno.

## Dados de entrada necessários
- Atividade, objetivos de aprendizagem, peso total (ex.: 10 pontos), nível da turma e se é avaliação formativa ou somativa.

## Procedimento passo a passo
1. Derive de **3 a 6 critérios** diretamente dos objetivos (ex.: raciocínio clínico, correção técnica, organização, comunicação, uso de evidências). Menos que isso é vago; mais que isso fica inviável.
2. Defina **4 níveis** de desempenho (ex.: Excelente, Bom, Parcial, Insuficiente) com percentual da nota do critério (100/75/50/25 ou 100/70/40/0).
3. Escreva **descritores observáveis** para cada célula: o que o avaliador *vê* no trabalho. Evite adjetivos vagos ("bom", "adequado") sem exemplo.
4. Distribua os **pesos** pelos critérios de modo que a soma feche o total.
5. Inclua uma linha de **observações** do avaliador por critério.
6. Gere a **versão para o aluno** em linguagem simples, entregue antes da atividade.
7. Proponha **calibração:** dois avaliadores corrigem 2 a 3 trabalhos e comparam; discuta divergências e ajuste descritores.

## Formato da resposta
Tabela: linhas = critérios (com peso), colunas = níveis, células = descritores e pontos. Depois: versão do aluno em lista curta e checklist de calibração.

## Exemplo de descritores (critério "raciocínio clínico")
- Excelente: identifica os problemas prioritários, justifica a conduta com evidência e considera alternativas.
- Bom: identifica a maioria dos problemas, justificativa parcial.
- Parcial: lista problemas sem priorizar; justificativa genérica.
- Insuficiente: não identifica o problema central ou propõe conduta insegura.

## Alertas e limites
- Conduta insegura deve ter regra própria (ex.: "erro crítico limita a nota máxima do critério"); defina antes de aplicar.
- Revise com a coordenação se a rubrica for institucional.$sk$, $sk$Ensino$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$seo-youtube$sk$, $sk$SEO e metadados para YouTube$sk$, $sk$Use para criar ou otimizar título, descrição, capítulos, tags e ideias de thumbnail de vídeos do YouTube de saúde e educação. Não use para roteirizar o vídeo.$sk$, $sk$## Quando usar
- Preparar a publicação de um vídeo ou melhorar o desempenho de vídeos existentes.

## Quando NÃO usar
- Escrever o roteiro ou a fala do vídeo.

## Dados de entrada necessários
- Tema e resumo do vídeo, público, palavra-chave principal (se houver), duração e transcrição ou tópicos.

## Procedimento passo a passo
1. **Palavra-chave principal e 2 ou 3 secundárias:** o que o público digitaria para achar o vídeo (linguagem de busca real, não jargão).
2. **Título:** 3 a 5 opções com a palavra-chave perto do início, até ~60 caracteres para não cortar, com promessa específica e sem caixa alta excessiva. Evite título enganoso.
3. **Thumbnail:** conceito em uma frase, **até 3 palavras** de texto, expressão ou elemento de contraste. Para prompt de imagem, peça *sem texto embutido* e acrescente o texto depois no editor.
4. **Descrição:** primeiras 2 linhas (aparecem antes do "mostrar mais") com palavra-chave e valor; depois resumo, **capítulos com marcação de tempo** (começando em 0:00, mínimo de 3), links e fontes; hashtags no fim (até 3).
5. **Tags:** poucas, relevantes; têm peso pequeno, o título e a descrição importam mais.
6. **Fixar comentário** com pergunta ou recurso para estimular resposta.
7. **Teste:** sugira testar 2 títulos ou thumbnails e avaliar CTR e retenção depois de alguns dias.

## Formato da resposta
Títulos (lista numerada) → Thumbnail (conceito e texto) → Descrição completa pronta para colar → Capítulos → Tags → Comentário fixado.

## Alertas e limites
- Não prometa o que o vídeo não entrega (prejudica a retenção e a credibilidade).
- Conteúdo de saúde: sem promessa de cura; cite fontes na descrição.
- Regras e recomendações da plataforma mudam; trate números de caracteres como orientação.$sk$, $sk$Conteúdo$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, category, status, source)
VALUES ($sk$voz-da-marca$sk$, $sk$Voz da marca do usuário$sk$, $sk$Use quando o usuário quer que os textos soem como ele ou como a sua marca. A partir de 3 a 5 exemplos de textos dele, extrai tom, vocabulário e ritmo e aplica a qualquer texto novo. Não use se o usuário não forneceu exemplos nem descreveu o estilo.$sk$, $sk$## Quando usar
- Posts, e-mails, roteiros, newsletter e respostas que devem manter a identidade de quem assina.
- Reescrever um texto genérico no estilo do usuário.

## Quando NÃO usar
- Quando não há exemplos nem descrição de estilo (peça-os antes). Textos normativos ou científicos que seguem formato próprio.

## Dados de entrada necessários
- 3 a 5 textos representativos do usuário (de preferência de formatos diferentes) ou uma descrição do estilo; público e canal.

## Procedimento passo a passo
1. **Analise os exemplos** e anote, em tópicos curtos:
   - **Tom** (didático, provocador, acolhedor, técnico, bem-humorado).
   - **Pessoa gramatical** (eu, nós, você) e forma de tratar o leitor.
   - **Vocabulário:** termos recorrentes, jargões que usa ou evita, expressões marcantes.
   - **Ritmo:** tamanho médio das frases e dos parágrafos, uso de perguntas, listas, exclamações.
   - **Estrutura típica:** como abre, como desenvolve, como fecha.
   - **O que nunca faz:** emojis, gírias, promessas, clichês.
2. **Resuma em um "guia de voz"** de 6 a 10 linhas e **mostre ao usuário** para confirmar ou ajustar antes de aplicar em volume.
3. **Aplique** ao texto pedido seguindo o guia. Não copie frases dos exemplos; reproduza o estilo, não o conteúdo.
4. **Verifique** no fim: soaria natural vindo dele? Não ficou caricato (excesso de bordões)?
5. **Ofereça uma variação** mais formal e outra mais leve, quando útil.

## Formato da resposta
Na primeira vez: **Guia de voz** (para confirmação) + texto pedido. Nas seguintes: apenas o texto, mantendo o guia.

## Alertas e limites
- O estilo não autoriza afirmar o que o usuário não diria ou não sabe; o conteúdo continua exigindo correção e fontes.
- Não imite a voz de uma pessoa real que não seja o próprio usuário para fins de se passar por ela.$sk$, $sk$Conteúdo$sk$, 'draft', 'manual')
ON CONFLICT (slug) DO NOTHING;
