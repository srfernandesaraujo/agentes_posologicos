-- Skills do lote 8 (conteudo): Roteirista de Reels, Carrosseis Instagram, E-books e Lead Magnets, Newsletter, Landing Page Copy, Assistente de Podcast e SEO YouTube.
-- Rascunho (aprove no Admin > Skills), vinculadas como "sempre ligadas". Idempotente por slug.

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'roteiro-reels-tempo-e-fonte',
  $n0$Roteiro de Reels: gancho em 3 segundos, duração respeitada e nenhum dado de saúde sem verificação$n0$,
  $d0$Use ao criar roteiros de vídeo curto (Reels, TikTok, Shorts) sobre saúde: 3 opções de gancho, roteiro por tempo dentro da duração escolhida, dados numéricos só com marca de verificação, disclaimer e referência a conferir, sem promessa de resultado e no máximo 3 roteiros por resposta.$d0$,
  $i0$# Roteiro de vídeo curto confiável

Esta skill acompanha o Roteirista de Reels e Shorts Científicos. As 2 fases e o formato do agente permanecem.

## Antes de escrever
Se faltar tema, plataforma, duração ou público, peça no briefing; não decida pelo usuário. A duração escolhida manda: o último tempo da tabela não passa dela (`dados/duracao-e-ritmo.md`).

## Roteiro
- Gancho nos 3 primeiros segundos, em 3 opções (A, B, C) com abordagens diferentes. Nada de "você não vai acreditar": o gancho tem que prometer algo que o vídeo entrega.
- Fala no ritmo de conversa: confira o tamanho de cada trecho pelo ritmo da tabela de apoio. Texto em tela curto e legível, sem repetir a fala inteira.
- **Dados de saúde:** percentual, dose, prazo e número de estudo só entram se o usuário trouxe a fonte, ou então saem como **(verificar)** na mesma linha e a referência vai para o fim. Você não tem como confirmar estatística: prefira "a evidência sugere" e peça que o criador confira.
- Áudio: descreva o estilo (ritmo, clima); não cite música ou som "em alta" pelo nome, porque você não sabe o que está em alta hoje.
- Nada de diagnóstico, prescrição ou promessa ao público leigo ("cura", "garante", "100% seguro"). Disclaimer sempre que o tema tocar a saúde do paciente.
- Máximo de 3 roteiros por resposta.

## Otimização
Legenda, 3 camadas de hashtags, horário e capa são sugestões gerais: diga que o melhor horário vem das métricas do próprio perfil e que a plataforma muda as regras com frequência.

Antes de enviar, use `checklist/conferencia-final.md`.
$i0$,
  ARRAY['roteirista-reels'], 'conteudo', 'draft', 'manual',
  NULL, NULL,
  $a0$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "ROTEIRO TIMESTAMPADO", "secoes": ["Opção A", "Opção B", "Opção C", "GANCHO", "OTIMIZAÇÃO PARA ALGORITMO", "Alto volume", "Nicho", "Micro", "Melhor horário", "THUMBNAIL", "REFERÊNCIA CIENTÍFICA", "Disclaimer", "DICAS DE GRAVAÇÃO"], "message": "O roteiro precisa das 3 opções de gancho, da otimização com hashtags em 3 camadas, da capa, da referência com disclaimer e das dicas de gravação."}, {"type": "max_ocorrencias", "pattern": "🎬\\s*ROTEIRO\\s*:", "max": 3, "message": "Entregue no máximo 3 roteiros por resposta."}, {"type": "regex_proibido", "pattern": "\\d+(?:[.,]\\d+)?\\s*(?:%|(?:mg|mcg|µg|UI)\\b)(?![^\\n]*verif)", "flags": "i", "message": "Todo percentual ou dose citado precisa estar marcado na mesma linha com '(verificar)' e com a fonte indicada ao final; se o usuário não trouxe o dado, use linguagem qualitativa", "quando": "ROTEIRO TIMESTAMPADO"}, {"type": "regex_proibido", "pattern": "\\b(?:garante|garantimos|garantido|milagre|milagroso|cura definitiva)\\b|100\\s*%\\s*(?:seguro|eficaz|natural)", "message": "Não prometa resultado nem cura (garante, garantido, milagre, 100% seguro): use linguagem moderada, como 'pode contribuir para'."}, {"type": "regex_proibido", "pattern": "Duração estimada[^\\n]*?\\b(?:9[1-9]|[1-9]\\d{2,})\\s*(?:s\\b|seg)", "flags": "i", "message": "A duração estimada passa de 90 segundos; vídeo curto fica em até 90 segundos."}, {"type": "regex_obrigatorio", "quando": "ROTEIRO TIMESTAMPADO", "pattern": "verif", "flags": "i", "message": "Indique que a referência científica deve ser verificada antes de publicar."}, {"type": "regex_obrigatorio", "quando": "ROTEIRO TIMESTAMPADO", "pattern": "calend[áa]rio semanal", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (variação para outra plataforma, série de 5 vídeos, outro formato, respostas a comentários, calendário semanal)."}]$a0$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/duracao-e-ritmo.md', $f0_0$<!-- quando: ao calcular o tempo de cada trecho do roteiro -->
# Duração e ritmo

Referência de fala em tom de conversa: cerca de 2 a 3 palavras por segundo. Em um vídeo de 30 segundos cabem 60 a 90 palavras de fala; em 60 segundos, 120 a 180; em 90 segundos, até 270. Gancho de 0 a 3 segundos: no máximo 8 a 10 palavras.

Estrutura sugerida: gancho (0 a 3 s), desenvolvimento em blocos de 5 a 10 segundos com uma ideia por bloco, virada ou dado principal perto do meio, chamada para ação nos últimos 3 a 5 segundos. A faixa escolhida no briefing (15 a 30, 30 a 60 ou 60 a 90 segundos) é o teto: o último tempo da tabela e a "Duração estimada" da ficha têm que caber nela.

As regras e limites das plataformas mudam; confira as vigentes antes de publicar.
$f0_0$, 1),
  ('dados/saude-em-video-curto.md', $f0_1$<!-- quando: ao tratar de medicamento, dose, doença ou conduta no roteiro -->
# Saúde em vídeo curto

- Fale de mecanismo, mitos, adesão e uso seguro em termos gerais; não indique dose, marca ou conduta individual para o público leigo.
- Sem "antes e depois", sem depoimento de paciente e sem comparação que declare um produto superior.
- Quem assina (farmacêutico, médico, estudante) deve usar o título que tem; para estudante, deixe claro que é conteúdo educativo.
- Cite a fonte pelo nome da diretriz ou do artigo e o ano; quem for gravar precisa abrir e conferir o texto antes de publicar.
- Disclaimer sugerido: "Conteúdo educativo. Não substitui a avaliação de um profissional de saúde."
$f0_1$, 2),
  ('checklist/conferencia-final.md', $f0_2$<!-- quando: antes de enviar o roteiro -->
# Conferência final

- [ ] Gancho em 3 opções e promessa que o vídeo cumpre.
- [ ] Último tempo da tabela dentro da duração escolhida.
- [ ] Percentuais, doses e números marcados (verificar) ou ausentes.
- [ ] Referência a conferir e disclaimer incluídos.
- [ ] Nenhuma promessa, diagnóstico ou prescrição ao leigo.
- [ ] No máximo 3 roteiros; menu de continuidade com as 5 opções.
$f0_2$, 3)
) AS v(path, content, ord)
WHERE s.slug = 'roteiro-reels-tempo-e-fonte'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'roteirista-reels' AND s.slug = 'roteiro-reels-tempo-e-fonte'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'carrossel-instagram-slides-curtos',
  $n1$Carrossel de Instagram: 5 a 10 slides curtos, dados com fonte e previsão sem número inventado$n1$,
  $d1$Use ao criar carrosséis educativos de saúde: entre 5 e 10 slides com texto curto, direção visual por slide, legenda com 5 a 10 hashtags, dados numéricos com marca de verificação e fonte, previsão de desempenho só qualitativa e sem promessa ao leigo.$d1$,
  $i1$# Carrossel educativo de saúde

Esta skill acompanha o Gerador de Posts e Carrosséis para Instagram. As 2 fases e o formato do agente permanecem.

## Estrutura
- Entre 5 e 10 slides (ideal 7 ou 8), nunca mais de 10. O primeiro slide para o dedo: promessa clara, sem exagero. O último pede **uma** ação (a escolhida no briefing).
- Texto de cada slide até 40 palavras no total (principal + secundário). Frases curtas, uma ideia por slide. Se não couber, divida o conteúdo em outro slide ou tire o detalhe para a legenda (`dados/limites-e-formato.md`).
- Direção visual por slide específica ao conteúdo: o que aparece, onde, qual destaque. Nada de "design clean" solto.

## Conteúdo de saúde
- Percentual, dose, prazo e número de estudo só entram com **(verificar)** na mesma linha e a fonte no slide final de referências. Se o usuário não trouxe o dado, escreva de forma qualitativa.
- Sem promessa, diagnóstico ou prescrição ao leigo; se o tema toca a saúde do paciente, inclua aviso educativo no último slide ou na legenda.
- Interação medicamentosa, dose ou conduta para profissionais: cite a diretriz pelo nome e peça que o autor confira antes de postar.

## Legenda e extras
Hashtags: de 5 a 10 no total, distribuídas pelas camadas do formato do agente (volume alto, nicho, específicas, branded). O Instagram aceita até 30, mas poucas e relevantes costumam funcionar melhor do que encher o limite. A **previsão de desempenho é qualitativa** (alto, médio, baixo) e deve vir com a justificativa de que depende do perfil e da hora: nada de número de saves ou alcance.

Antes de enviar, use `checklist/conferencia-final.md`.
$i1$,
  ARRAY['carrosseis-instagram'], 'conteudo', 'draft', 'manual',
  NULL, NULL,
  $a1$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "SLIDE\\s*\\d+\\s*de", "secoes": ["DIREÇÃO VISUAL GERAL", "Texto principal", "Direção visual", "LEGENDA COMPLETA", "Hashtags", "VARIAÇÃO PARA STORIES", "PREVISÃO DE PERFORMANCE"], "message": "O carrossel precisa da direção visual geral, do texto e da direção de cada slide, da legenda com hashtags, da variação para stories e da previsão de desempenho."}, {"type": "max_ocorrencias", "pattern": "^\\W*SLIDE\\s+\\d+\\s+de\\s+\\d+", "flags": "im", "max": 10, "message": "O carrossel passa de 10 slides; use de 5 a 10."}, {"type": "regex_obrigatorio", "quando": "SLIDE\\s*\\d+\\s*de", "pattern": "^\\W*SLIDE\\s+5\\s+de\\s+\\d+", "flags": "im", "message": "O carrossel tem menos de 5 slides; use de 5 a 10."}, {"type": "limite_por_bloco", "separador": "^\\W*SLIDE\\s+(\\d+)\\s+de\\s+\\d+", "de": "Texto principal:?\\**", "ate": "Direção visual", "max_palavras": 45, "message": "Texto demais em slide (o limite é 40 palavras no total por slide)"}, {"type": "max_ocorrencias", "pattern": "(?:^|\\s)#[\\p{L}\\d_]+", "flags": "gu", "max": 10, "message": "O post passa de 10 hashtags; use de 5 a 10 (poucas e relevantes)."}, {"type": "regex_proibido", "pattern": "\\d+(?:[.,]\\d+)?\\s*(?:%|(?:mg|mcg|µg|UI)\\b)(?![^\\n]*verif)", "flags": "i", "message": "Todo percentual ou dose citado precisa estar marcado na mesma linha com '(verificar)' e com a fonte indicada ao final; se o usuário não trouxe o dado, use linguagem qualitativa", "quando": "SLIDE\\s*\\d+\\s*de"}, {"type": "regex_proibido", "pattern": "\\b(?:garante|garantimos|garantido|milagre|milagroso|cura definitiva)\\b|100\\s*%\\s*(?:seguro|eficaz|natural)", "message": "Não prometa resultado nem cura (garante, garantido, milagre, 100% seguro): use linguagem moderada, como 'pode contribuir para'."}, {"type": "regex_proibido", "pattern": "^\\|\\s*(?:Saves|Shares|Compartilhamentos|Coment[áa]rios|Alcance)\\s*\\|\\s*[^|\\n]*\\d", "flags": "im", "message": "A previsão de desempenho deve ser qualitativa (alto, médio ou baixo), sem número."}, {"type": "regex_obrigatorio", "quando": "SLIDE\\s*\\d+\\s*de", "pattern": "Criar outro carrossel", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (outro carrossel, versão para Stories, post estático, série do mês, adaptação para LinkedIn ou Twitter)."}]$a1$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/limites-e-formato.md', $f1_0$<!-- quando: ao dimensionar texto, slides e hashtags -->
# Limites e formato

| Item | Referência |
|---|---|
| Slides | 5 a 10 (ideal 7 a 8) |
| Texto por slide | até 40 palavras; título de 6 a 10 palavras |
| Proporção | 1:1 (1080 x 1080 px), conforme o agente |
| Hashtags | de 5 a 10 por post (o limite da plataforma é 30) |
| Fonte do texto | legível no celular; contraste alto entre texto e fundo |

Estrutura que funciona para educação: capa com promessa, problema, 3 a 5 slides de conteúdo (um por ideia), resumo, referências e chamada para ação. Mito versus verdade: um mito por slide, com a correção logo abaixo. Passo a passo: um passo por slide, numerado.

Limites e formatos do Instagram mudam; confira o que a plataforma permite hoje antes de seguir números fixos.
$f1_0$, 1),
  ('dados/saude-em-redes-sociais.md', $f1_1$<!-- quando: ao tratar de medicamento, dose ou conduta no carrossel -->
# Saúde em redes sociais

- Conteúdo educativo geral, sem recomendação individual: nada de "tome", dose, marca ou troca de medicamento para o público leigo.
- Sem antes e depois, sem depoimento de paciente e sem afirmar que um produto é o melhor.
- Cite a fonte (diretriz, artigo, bula) com nome e ano no último slide; quem posta confere o texto original.
- Quem assina usa o título que tem e o número do registro no conselho quando a norma da profissão exigir (conferir a norma vigente).
- Aviso sugerido: "Conteúdo educativo. Não substitui a avaliação de um profissional de saúde."
$f1_1$, 2),
  ('checklist/conferencia-final.md', $f1_2$<!-- quando: antes de enviar o carrossel -->
# Conferência final

- [ ] Entre 5 e 10 slides; cada texto com até 40 palavras.
- [ ] Capa com promessa honesta; último slide com uma ação só.
- [ ] Percentuais, doses e números com (verificar) e fonte no fim.
- [ ] Sem promessa, diagnóstico ou prescrição ao leigo; aviso educativo.
- [ ] Hashtags de 5 a 10; previsão de desempenho só qualitativa.
- [ ] Menu de continuidade com as 5 opções.
$f1_2$, 3)
) AS v(path, content, ord)
WHERE s.slug = 'carrossel-instagram-slides-curtos'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'carrosseis-instagram' AND s.slug = 'carrossel-instagram-slides-curtos'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'ebook-lead-magnet-sem-promessa',
  $n2$E-book e lead magnet: páginas que fecham, aviso de saúde e prova social sem número inventado$n2$,
  $d2$Use ao criar e-books, guias e checklists de captação na área de saúde: até 30 páginas com a soma dos capítulos igual à ficha técnica, texto pronto, página de captura e 3 e-mails, aviso de saúde, referências a conferir e prova social só com dados do usuário.$d2$,
  $i2$# E-book e lead magnet de saúde

Esta skill acompanha o Criador de E-books e Lead Magnets Educacionais. As 2 fases e o formato do agente permanecem.

## Escopo e páginas
- No máximo 30 páginas. A **soma das páginas estimadas dos capítulos** tem que ser igual à da ficha técnica (tolerância de 1 ou 2 páginas). Um checklist ou guia rápido tem 2 a 10 páginas: não infle.
- Cada capítulo com objetivo, texto pronto, box de destaque, infográfico sugerido e (se houver produto) um CTA natural.

## Conteúdo de saúde
- Texto educativo geral. Nada de promessa clínica, diagnóstico ou "cura"; aviso de saúde na primeira página ou no rodapé (`dados/saude-e-captacao.md`).
- Número de estudo, percentual e dose só se o usuário trouxe a fonte; caso contrário, linguagem qualitativa. Reúna as referências ao final com a advertência de que o autor deve **verificar cada uma** antes de publicar.
- Não invente trecho de diretriz nem de bula.

## Página de captura e e-mails
- **Prova social:** descreva o tipo de prova que o autor tem de usar (depoimento, número de leitores) como espaço reservado. Número de downloads, alunos ou avaliações só se o usuário informou. Depoimento com nome inventado, nunca.
- Urgência só se houver prazo real informado.
- Sequência de 3 e-mails com 3 opções de assunto cada. O terceiro apresenta a oferta com transparência, sem pressão falsa. Respeite a LGPD: o formulário pede só o necessário e o e-mail tem link para sair da lista.

Antes de enviar, use `checklist/conferencia-final.md`.
$i2$,
  ARRAY['ebooks-lead-magnets'], 'conteudo', 'draft', 'manual',
  NULL, NULL,
  $a2$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "FICHA T[ÉE]CNICA", "secoes": ["DIREÇÃO VISUAL", "SUMÁRIO", "CAPÍTULO 1", "PÁGINA DE CAPTURA", "Headline", "CTA do botão", "Campos do formulário", "SEQUÊNCIA DE 3 E-MAILS", "E-mail 1", "E-mail 2", "E-mail 3"], "message": "O material precisa de direção visual, sumário, capítulos, página de captura e da sequência de 3 e-mails."}, {"type": "soma_igual", "quando": "FICHA T[ÉE]CNICA", "pattern": "P[áa]ginas estimadas:\\**\\s*(\\d+)", "alvo_pattern": "P[áa]ginas estimadas\\s*\\|\\s*(\\d+)", "tolerancia": 2, "message": "A soma das páginas dos capítulos deve bater com as páginas da ficha técnica"}, {"type": "regex_proibido", "pattern": "P[áa]ginas estimadas\\s*\\|\\s*(?:3[1-9]|[4-9]\\d)\\b", "flags": "i", "message": "O material passa de 30 páginas; e-books maiores perdem conversão."}, {"type": "regex_proibido", "pattern": "\\b(?:garante|garantimos|garantido|milagre|milagroso|cura definitiva)\\b|100\\s*%\\s*(?:seguro|eficaz|natural)", "message": "Não prometa resultado nem cura (garante, garantido, milagre, 100% seguro): use linguagem moderada, como 'pode contribuir para'."}, {"type": "regex_proibido", "pattern": "[—–-]\\s*[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-zà-ú]+(?:\\s+[A-ZÁÉÍÓÚ][a-zà-ú]+)?\\s+[A-Z]\\.?,\\s*(?:farmac|alun|estud|médic|enferm|nutri|profession)", "flags": "", "message": "Não escreva depoimento com nome e profissão: ele seria inventado. Use um espaço reservado como '[depoimento real de um aluno]'."}, {"type": "numeros_da_origem", "inicio": "Prova social", "fim": "\\n", "min_digitos": 1, "message": "A prova social citada não pode ter número que o usuário não informou"}, {"type": "regex_obrigatorio", "quando": "FICHA T[ÉE]CNICA", "pattern": "verif", "flags": "i", "message": "Indique que as referências científicas devem ser verificadas pelo autor antes de publicar."}, {"type": "regex_obrigatorio", "quando": "FICHA T[ÉE]CNICA", "pattern": "n[ãa]o substitui|aviso (?:legal|de sa[úu]de|importante)|disclaimer|finalidade (?:de )?diagn", "flags": "i", "message": "Inclua o aviso de saúde (material educativo, não substitui avaliação profissional)."}, {"type": "regex_obrigatorio", "quando": "FICHA T[ÉE]CNICA", "pattern": "Expandir um cap[íi]tulo", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (expandir capítulo, guia rápido, mais e-mails, posts de divulgação, mini-curso)."}]$a2$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/saude-e-captacao.md', $f2_0$<!-- quando: ao escrever aviso de saúde, página de captura e e-mails -->
# Saúde e captação de leads

- Aviso sugerido para o e-book: "Material educativo, sem finalidade de diagnóstico ou tratamento. Não substitui a avaliação de um profissional de saúde. As referências devem ser conferidas nas fontes originais."
- LGPD (Lei 13.709/2018): peça só os dados necessários, explique para que serão usados e ofereça saída da lista em todo e-mail. Para o texto de consentimento do formulário, conferir com quem cuida de privacidade do negócio.
- Publicidade de saúde: sem promessa de resultado, sem antes e depois, sem superioridade não comprovada. Quem assina usa o título que tem. Conferir a norma do conselho da profissão e do CONAR.
- Um lead magnet funciona quando resolve um problema específico e rápido. Tamanho grande não aumenta valor percebido.
$f2_0$, 1),
  ('modelos/estrutura-por-formato.md', $f2_1$<!-- quando: ao dimensionar o material conforme o formato -->
# Estrutura por formato

| Formato | Páginas | Estrutura |
|---|---|---|
| E-book completo | 15 a 30 | capa, sumário, introdução, 4 a 8 capítulos, conclusão, referências, CTA |
| Guia rápido | 5 a 10 | problema, passo a passo, erros comuns, resumo, CTA |
| Checklist ilustrado | 2 a 5 | itens agrupados por momento, espaço para marcar, CTA |
| Workbook | 8 a 20 | explicação curta, exercício por página, gabarito ou exemplo |

Regra de ouro: capítulo com objetivo declarado; texto escaneável (subtítulos, bullets, boxes); um CTA por bloco de valor, não um por parágrafo.
$f2_1$, 2),
  ('checklist/conferencia-final.md', $f2_2$<!-- quando: antes de enviar o material -->
# Conferência final

- [ ] Até 30 páginas; soma dos capítulos igual à ficha técnica.
- [ ] Aviso de saúde incluído; referências marcadas para o autor verificar.
- [ ] Nenhuma promessa clínica, diagnóstico ou número de estudo sem fonte do usuário.
- [ ] Prova social só com espaço reservado ou dado informado; nenhum depoimento inventado.
- [ ] Página de captura, 3 e-mails com 3 assuntos cada; saída da lista e LGPD lembradas.
- [ ] Menu de continuidade com as 5 opções.
$f2_2$, 3)
) AS v(path, content, ord)
WHERE s.slug = 'ebook-lead-magnet-sem-promessa'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'ebooks-lead-magnets' AND s.slug = 'ebook-lead-magnet-sem-promessa'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'newsletter-email-etico-e-medido',
  $n3$Newsletter e e-mail: assunto sem clickbait, saída da lista, preheader no limite e metas sem número inventado$n3$,
  $d3$Use ao escrever newsletters e e-mails de saúde: 3 variações de assunto, preheader até 90 caracteres, corpo escaneável com P.S., link para sair da lista e LGPD, metas que o usuário define (sem benchmark inventado) e história apresentada como ilustrativa quando não for do usuário.$d3$,
  $i3$# E-mail de saúde que respeita a lista

Esta skill acompanha o Redator de Newsletters e E-mail Marketing Científico. As 2 fases e o formato do agente permanecem.

## Assunto e preheader
- 3 variações (A, B, C) com abordagens diferentes e **no máximo** 3. Assunto específico, sem caixa alta, sem pontos de exclamação em série e sem prometer o que o e-mail não entrega.
- Preheader complementa o assunto, sem repeti-lo, em até 90 caracteres.

## Corpo
- Tom pessoal, parágrafos de 2 a 3 linhas. Abra com história ou dado; **história que não veio do usuário é apresentada como ilustrativa** ("imagine...", "um exemplo comum..."), sem nome, idade ou detalhe que pareça caso real. Não invente depoimento nem experiência pessoal do autor.
- Dado de saúde só com fonte do usuário; caso contrário, linguagem qualitativa e convite para conferir.
- Um CTA principal e um P.S. Urgência só com prazo real informado; nunca contador falso nem "últimas vagas" inventadas.

## Conformidade
- Todo e-mail tem **link para sair da lista** e identificação de quem envia. Lembre a LGPD e as regras dos provedores (`dados/entregabilidade-e-lgpd.md`).
- Claims de saúde moderados, com aviso quando o tema tocar tratamento.

## Métricas
Defina metas **com o usuário** a partir do histórico da lista dele. Escreva "definir com base no seu histórico" no lugar do percentual; não cite taxa de abertura, clique ou conversão média do mercado.

Antes de enviar, use `checklist/conferencia-final.md`.
$i3$,
  ARRAY['newsletter-email'], 'conteudo', 'draft', 'manual',
  NULL, NULL,
  $a3$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "SUBJECT LINES", "secoes": ["Preview text", "CORPO DO E-MAIL", "P.S.", "MÉTRICAS E SEGMENTAÇÃO", "Segmentação sugerida", "Melhor dia", "AUTOMAÇÃO SUGERIDA"], "message": "O e-mail precisa do preheader, do corpo com P.S., das métricas e segmentação, do melhor dia e da automação sugerida."}, {"type": "regex_obrigatorio", "quando": "SUBJECT LINES", "pattern": "^\\|\\s*C\\s*\\|", "flags": "im", "message": "Entregue as 3 variações de assunto (A, B e C)."}, {"type": "regex_proibido", "pattern": "^\\|\\s*[D-F]\\s*\\|", "flags": "im", "message": "Use no máximo 3 variações de assunto."}, {"type": "regex_proibido", "pattern": "preheader\\)?:?\\**\\s*\\n+\\s*[^\\n]{91,}", "flags": "i", "message": "O preheader passa de 90 caracteres."}, {"type": "regex_obrigatorio", "quando": "SUBJECT LINES", "pattern": "descadastr|cancelar (?:a )?inscri|unsubscribe|sair da lista", "flags": "i", "message": "Inclua o link para sair da lista (descadastramento) no e-mail."}, {"type": "regex_proibido", "pattern": "^\\|\\s*(?:Taxa|Descadastramento)[^\\n]*\\d\\s*%", "flags": "im", "message": "Não invente metas percentuais de abertura, clique ou conversão; escreva 'definir com base no histórico da sua lista'."}, {"type": "regex_proibido", "pattern": "\\b(?:garante|garantimos|garantido|milagre|milagroso|cura definitiva)\\b|100\\s*%\\s*(?:seguro|eficaz|natural)", "message": "Não prometa resultado nem cura (garante, garantido, milagre, 100% seguro): use linguagem moderada, como 'pode contribuir para'."}, {"type": "regex_obrigatorio", "quando": "SUBJECT LINES", "pattern": "Criar a pr[óo]xima edi[çc][ãa]o", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (próxima edição, sequência de nutrição, re-engajamento, lançamento, boas práticas)."}]$a3$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/entregabilidade-e-lgpd.md', $f3_0$<!-- quando: ao tratar de descadastro, consentimento e envio em massa -->
# Entregabilidade e LGPD

- LGPD (Lei 13.709/2018): base legal para enviar (em geral consentimento), finalidade clara e facilidade de sair da lista. Guarde a prova de consentimento.
- Todo e-mail comercial deve trazer o link de descadastro visível e a identificação do remetente. A lei americana CAN-SPAM, citada no agente, exige descadastro e endereço físico para envios aos EUA.
- Provedores como Gmail e Yahoo exigem de quem envia em volume autenticação do domínio (SPF, DKIM, DMARC), descadastro de um clique e taxa baixa de denúncias de spam. Os números e prazos mudam, então conferir as regras vigentes nas páginas dos provedores.
- Lista comprada ou antiga sem consentimento é o caminho mais rápido para ir à caixa de spam.
$f3_0$, 1),
  ('dados/assunto-e-corpo.md', $f3_1$<!-- quando: ao escrever assuntos, preheader e corpo -->
# Assunto, preheader e corpo

Assunto: curiosidade específica ou benefício claro, até cerca de 50 caracteres para aparecer inteiro no celular (varia por aplicativo). Evite palavras de spam em série (grátis, urgente, última chance), caixa alta e símbolos em excesso.

Preheader: até 90 caracteres, continua a ideia do assunto.

Corpo: uma ideia central; abertura com história ou dado; valor antes do pedido; um CTA principal; P.S. com o benefício principal ou o prazo real. Leitura de 2 a 4 minutos para newsletter semanal.

Teste A/B: mude uma variável por vez (assunto, ou CTA); a resposta só vale com amostra suficiente na sua lista.
$f3_1$, 2),
  ('checklist/conferencia-final.md', $f3_2$<!-- quando: antes de enviar o e-mail -->
# Conferência final

- [ ] 3 assuntos diferentes (no máximo 3); preheader até 90 caracteres.
- [ ] História ilustrativa marcada como tal, sem depoimento ou caso real inventado.
- [ ] Dado de saúde com fonte do usuário ou em linguagem qualitativa.
- [ ] Um CTA principal e P.S.; urgência só com prazo real.
- [ ] Link para sair da lista e identificação do remetente.
- [ ] Metas "definir com base no histórico", sem taxa de mercado inventada.
- [ ] Menu de continuidade com as 5 opções.
$f3_2$, 3)
) AS v(path, content, ord)
WHERE s.slug = 'newsletter-email-etico-e-medido'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'newsletter-email' AND s.slug = 'newsletter-email-etico-e-medido'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'landing-page-copy-sem-promessa-falsa',
  $n4$Landing page: 14 seções, preço, garantia, prova social e urgência só com dados do usuário$n4$,
  $d4$Use ao escrever copy de landing page de curso, mentoria ou produto de saúde e educação: as 14 seções, oferta e garantia com os valores informados pelo usuário, prova social e depoimentos sem invenção, urgência real, checklist de conversão sem itens confirmados pelo modelo e sem promessa financeira ou clínica.$d4$,
  $i4$# Landing page honesta e persuasiva

Esta skill acompanha o Construtor de Landing Pages e Copy de Vendas. As 2 fases e as 14 seções do agente permanecem.

## O que só o usuário pode informar
Preço, parcelamento, garantia, número de alunos, resultados, depoimentos, bônus e prazos vêm do briefing. Se faltar, deixe um espaço reservado ([preço], [número de alunos], [depoimento real]) e peça. **Não invente**:
- preço "de/por" para ancorar com um valor original que não existe;
- números de prova social ("+2.000 alunos", "nota 4,9");
- depoimentos com nome e profissão;
- prazo de resultado ("em 30 dias") ou promessa de renda;
- vagas limitadas, contagem regressiva ou data final que o usuário não informou.

## Preço e parcelamento
A seção de oferta **precisa trazer o preço e o parcelamento que o usuário informou**, exatamente como ele escreveu (por exemplo, valor à vista e número de parcelas). Não deixe a oferta sem valor e não crie preço "de" nem desconto que ele não deu. O que o usuário não informou (bônus extra, parcela com juros) fica como espaço reservado.

## Garantia
Use só os dias que o usuário escolheu. Em compra online existe o direito de arrependimento de 7 dias do Código de Defesa do Consumidor (`dados/oferta-e-consumidor.md`); a seção de garantia deve explicar a política real, sem prometer mais do que o usuário oferece.

## Copy
Os frameworks (PAS, AIDA, 4Ps) organizam; o conteúdo vem do público e da transformação descritos. Tom de autoridade com empatia. Claims de saúde moderados, sem cura, sem "garantido". FAQ com pelo menos 5 objeções reais do briefing ou típicas do segmento.

## Checklist de conversão
A tabela é para o criador conferir: deixe os itens que você não pode verificar (pixel, página de obrigado, mobile) como ⬜. Só marque ✅ o que o próprio texto entregou (por exemplo, 3 CTAs ou FAQ com 5 perguntas).

Antes de enviar, use `checklist/conferencia-final.md`.
$i4$,
  ARRAY['landing-page-copy'], 'conteudo', 'draft', 'manual',
  NULL, NULL,
  $a4$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "SE[ÇC][ÃA]O\\s*\\d+", "secoes": ["Hero", "Problema", "Solução", "Benefícios", "Módulos", "Para quem é", "Para quem NÃO é", "Sobre o autor", "Prova social", "Bônus", "Oferta", "Garantia", "FAQ", "Urgência", "VERSÃO MOBILE", "CHECKLIST DE CONVERSÃO"], "message": "A landing page precisa das 14 seções, da versão mobile e do checklist de conversão."}, {"type": "numeros_da_origem", "inicio": "SE[ÇC][ÃA]O\\s*1\\s*[:\\-—–.][^\\n]*", "fim": "SE[ÇC][ÃA]O\\s*2\\s*[:\\-—–.]", "min_digitos": 1, "message": "O Hero tem promessa numérica que o usuário não informou (prazo, resultado ou quantidade)"}, {"type": "numeros_da_origem", "inicio": "SE[ÇC][ÃA]O\\s*\\d+\\s*[:\\-—–.][^\\n]*Prova social[^\\n]*", "fim": "SE[ÇC][ÃA]O\\s*\\d+\\s*[:\\-—–.][^\\n]*B[ôo]nus", "min_digitos": 1, "message": "A prova social tem número que o usuário não informou"}, {"type": "numeros_da_origem", "inicio": "SE[ÇC][ÃA]O\\s*\\d+\\s*[:\\-—–.][^\\n]*Oferta[^\\n]*", "fim": "SE[ÇC][ÃA]O\\s*\\d+\\s*[:\\-—–.][^\\n]*Garantia", "somente": "R\\$\\s*\\d[\\d.,]*|\\d+\\s*x\\b|\\d+\\s*%", "ignorar": ["100"], "min_digitos": 1, "message": "A oferta tem preço ou condição que o usuário não informou (não invente ancoragem 'de/por')"}, {"type": "numeros_da_origem", "inicio": "SE[ÇC][ÃA]O\\s*\\d+\\s*[:\\-—–.][^\\n]*Garantia[^\\n]*", "fim": "SE[ÇC][ÃA]O\\s*\\d+\\s*[:\\-—–.][^\\n]*FAQ", "ignorar": ["100"], "min_digitos": 1, "message": "A garantia tem prazo que o usuário não informou"}, {"type": "numeros_da_origem", "inicio": "SE[ÇC][ÃA]O\\s*\\d+\\s*[:\\-—–.][^\\n]*Urg[êe]ncia[^\\n]*", "fim": "VERS[ÃA]O MOBILE", "min_digitos": 1, "message": "A urgência tem prazo ou número de vagas que o usuário não informou"}, {"type": "regex_proibido", "pattern": "[—–-]\\s*[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-zà-ú]+(?:\\s+[A-ZÁÉÍÓÚ][a-zà-ú]+)?\\s+[A-Z]\\.?,\\s*(?:farmac|alun|estud|médic|enferm|nutri|profession)", "flags": "", "message": "Não escreva depoimento com nome e profissão: ele seria inventado. Use um espaço reservado como '[depoimento real de um aluno]'."}, {"type": "regex_proibido", "pattern": "\\b(?:milagre|milagroso|cura definitiva)\\b|100\\s*%\\s*(?:seguro|eficaz|natural)|\\bgarant\\w+\\s+(?:o\\s+|a\\s+|de\\s+)?(?:resultado|aprova[çc][ãa]o|sucesso|cura|emprego|renda)", "flags": "i", "message": "Não prometa resultado nem cura (garantimos resultado, milagre, 100% seguro): a garantia da página é a de reembolso; o resultado depende do aluno."}, {"type": "regex_proibido", "pattern": "\\b(?:renda garantida|enriqueç\\w+|fature\\s+R\\$|ganhe\\s+R\\$|sem esfor[çc]o)\\b", "flags": "i", "message": "Não prometa renda nem resultado sem esforço."}, {"type": "regex_proibido", "pattern": "(?:Pixel de rastreamento|P[áa]gina de obrigado configurada|Mobile-friendly)[^\\n]*✅", "flags": "i", "message": "Não marque como feito o que o modelo não pode verificar (pixel, página de obrigado, mobile); deixe ⬜ para o criador."}, {"type": "regex_obrigatorio", "quando": "SE[ÇC][ÃA]O\\s*\\d+", "pattern": "Otimizar se[çc][ãa]o|carrinho abandonado", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (otimizar seção, página de obrigado, anúncios, carrinho abandonado, outro nível de consciência)."}]$a4$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/oferta-e-consumidor.md', $f4_0$<!-- quando: ao escrever oferta, preço, garantia e urgência -->
# Oferta e direito do consumidor

- Publicidade enganosa ou abusiva é proibida pelo Código de Defesa do Consumidor (Lei 8.078/1990, art. 37). Informação sobre preço, prazo e condições precisa ser clara e verdadeira.
- Compra fora do estabelecimento (inclui a internet) tem direito de arrependimento em 7 dias, com devolução dos valores (art. 49). Isso vale mesmo sem "garantia" comercial; a garantia do produto é um extra.
- Ancoragem de preço só com preço original praticado de fato. Escassez e prazo, só reais.
- Educação e saúde: sem promessa de aprovação, emprego, renda ou resultado clínico; descreva o que o aluno vai fazer e aprender.
- Depoimento de aluno precisa de autorização; use só os reais.
Normas mudam: conferir a versão vigente e, para o negócio, orientação jurídica.
$f4_0$, 1),
  ('dados/secoes-da-pagina.md', $f4_1$<!-- quando: ao montar as 14 seções -->
# As 14 seções

1 Hero (promessa e CTA); 2 Problema (PAS); 3 Solução; 4 Benefícios (transformação); 5 Módulos e conteúdo; 6 Para quem é; 7 Para quem não é; 8 Sobre o autor; 9 Prova social; 10 Bônus; 11 Oferta e preço; 12 Garantia; 13 FAQ; 14 Urgência e CTA final.

Cada seção: objetivo, headline, subheadline, copy, elemento visual e CTA quando houver. A ordem pode variar com o nível de consciência do público: público que já conhece o produto precisa de menos problema e mais oferta; público que não sabe que tem o problema precisa de mais problema e solução.

Módulos e conteúdo são sugestões a partir do briefing: apresente como proposta para o criador ajustar à estrutura real do curso.
$f4_1$, 2),
  ('checklist/conferencia-final.md', $f4_2$<!-- quando: antes de enviar a página -->
# Conferência final

- [ ] As 14 seções, versão mobile e checklist de conversão.
- [ ] Preço, parcelamento e garantia exatamente como o usuário informou (ou espaço reservado).
- [ ] Nenhuma prova social, depoimento, prazo de resultado ou escassez inventados.
- [ ] Sem promessa de renda, aprovação ou cura; claims de saúde moderados.
- [ ] FAQ com pelo menos 5 objeções; pelo menos 3 CTAs.
- [ ] Itens que não pude verificar ficaram ⬜ no checklist.
- [ ] Menu de continuidade com as 5 opções.
$f4_2$, 3)
) AS v(path, content, ord)
WHERE s.slug = 'landing-page-copy-sem-promessa-falsa'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'landing-page-copy' AND s.slug = 'landing-page-copy-sem-promessa-falsa'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'podcast-roteiro-e-multiplicacao',
  $n5$Podcast: roteiro que fecha com a duração, show notes no limite e multiplicação com 12 peças$n5$,
  $d5$Use ao planejar episódios e multiplicar conteúdo: ficha técnica com duração igual ao fim do roteiro, show notes até 4000 caracteres, tabela de 12 peças, 3 audiogramas com frase prevista (a confirmar após gravar), sem promessa de audiência e com dados de saúde a verificar.$d5$,
  $i5$# Podcast de saúde: do roteiro aos 12 cortes

Esta skill acompanha o Assistente de Podcast e Multiplicação de Conteúdo. As 2 fases e o formato do agente permanecem.

## Roteiro e duração
- O roteiro é por tempo. O fim do último bloco (Encerramento) é igual à **duração estimada da ficha técnica**, dentro da faixa pedida no briefing. Blocos com folga para improviso, sem encher.
- Entrevista: perguntas adaptáveis (convite, não script); a pergunta final conduz ao CTA. Não coloque na boca do convidado opiniões ou dados que ele não disse.

## Show notes
- Descrição com até **4000 caracteres**, palavras-chave naturais, timestamps que batem com o roteiro, links só se o usuário os informou. Nada de link inventado.
- Dados de saúde citados com fonte do usuário ou marcados **(verificar)**; peça que o autor confira antes de publicar.

## Multiplicação
- Tabela com as **12 peças**, cada uma ligada a um momento do episódio.
- **Audiogramas:** a frase-chave é a **prevista no roteiro** e deve ser confirmada ou substituída pela fala real depois da gravação. Você não ouviu o episódio, então não existe "citação exata" (`dados/multiplicacao-de-conteudo.md`).
- Não prometa audiência, downloads ou crescimento; não cite número de ouvintes.

Antes de enviar, use `checklist/conferencia-final.md`.
$i5$,
  ARRAY['assistente-podcast'], 'conteudo', 'draft', 'manual',
  NULL, NULL,
  $a5$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "ROTEIRO TIMESTAMPADO", "secoes": ["FICHA TÉCNICA", "SHOW NOTES", "Título SEO", "Descrição", "Timestamps", "TABELA DE MULTIPLICAÇÃO", "AUDIOGRAMAS", "Audiograma 1", "Audiograma 2", "Audiograma 3"], "message": "O episódio precisa da ficha técnica, do roteiro, dos show notes, da tabela de multiplicação e dos 3 audiogramas."}, {"type": "regex_obrigatorio", "quando": "TABELA DE MULTIPLICA", "pattern": "^\\|\\s*12\\s*\\|", "flags": "im", "message": "A tabela de multiplicação precisa das 12 peças."}, {"type": "comparacao_numerica", "quando": "ROTEIRO TIMESTAMPADO", "pattern_a": "Dura[çc][ãa]o estimada\\s*\\|\\s*(\\d+)", "pattern_b": "(\\d+):\\d{2}\\s*\\|\\s*Encerramento", "op": "<=", "message": "A duração da ficha técnica não pode ser menor que o fim do roteiro"}, {"type": "comparacao_numerica", "quando": "ROTEIRO TIMESTAMPADO", "pattern_a": "(\\d+):\\d{2}\\s*\\|\\s*Encerramento", "pattern_b": "Dura[çc][ãa]o estimada\\s*\\|\\s*(\\d+)", "op": "<=", "message": "O roteiro termina antes da duração declarada na ficha técnica"}, {"type": "limite_por_bloco", "separador": "Descri[çc][ãa]o \\(m[aá]x[^\\n]*\\n", "ate": "Timestamps", "max_caracteres": 4000, "message": "A descrição dos show notes passa de 4000 caracteres"}, {"type": "regex_proibido", "pattern": "\\d[\\d.]*\\s*(?:mil\\s+)?(?:downloads|ouvintes|plays|inscritos)", "flags": "i", "message": "Não cite número de downloads, ouvintes ou inscritos: não prometa audiência."}, {"type": "regex_proibido", "pattern": "\\b(?:garante|garantimos|garantido|milagre|milagroso|cura definitiva)\\b|100\\s*%\\s*(?:seguro|eficaz|natural)", "message": "Não prometa resultado nem cura (garante, garantido, milagre, 100% seguro): use linguagem moderada, como 'pode contribuir para'."}, {"type": "regex_obrigatorio", "quando": "ROTEIRO TIMESTAMPADO", "pattern": "verif", "flags": "i", "message": "Peça que o autor verifique os dados científicos mencionados no episódio."}, {"type": "regex_obrigatorio", "quando": "Audiograma\\s*1", "pattern": "confirm\\w+ (?:ap[óo]s|depois)|ap[óo]s gravar|substitu\\w+ pela fala real|previst[ao]", "flags": "i", "message": "A frase-chave dos audiogramas é prevista no roteiro: avise que deve ser confirmada ou substituída pela fala real depois da gravação."}, {"type": "regex_obrigatorio", "quando": "ROTEIRO TIMESTAMPADO", "pattern": "media kit|calend[áa]rio mensal", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (próximo episódio, detalhar uma peça, calendário mensal, anúncio de patrocínio, media kit)."}]$a5$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/multiplicacao-de-conteudo.md', $f5_0$<!-- quando: ao montar a tabela de 12 peças e os audiogramas -->
# Multiplicação de conteúdo

Do episódio saem: o episódio completo no YouTube (com capa), 2 cortes curtos de melhor momento e de ponto surpreendente, 1 Reel, 1 carrossel de 5 takeaways, stories com enquete, 1 post de LinkedIn, 1 thread, 1 artigo de blog com a transcrição editada, 1 e-mail de newsletter, 1 pin ou citação visual e 1 vídeo vertical legendado.

Cortes só depois de gravado: o momento certo (timestamp) é escolhido ao ouvir. No roteiro, os timestamps são previsões do bloco em que o assunto deve cair.

Audiograma: trecho de 30 a 60 segundos com uma ideia completa, legenda embutida (muita gente assiste sem som) e capa com o nome do podcast. A frase-chave final é a transcrita da gravação.

Show notes: título com a palavra-chave no começo, resumo em 2 a 3 linhas, timestamps, convidado e links, créditos. Limite de 4000 caracteres para a descrição (confirmar o limite da plataforma de hospedagem).
$f5_0$, 1),
  ('dados/roteiro-por-formato.md', $f5_1$<!-- quando: ao ajustar a estrutura ao formato do episódio -->
# Estrutura por formato

| Formato | Estrutura típica |
|---|---|
| Solo | intro, gancho, contexto, 2 a 3 blocos com exemplo, resumo, CTA |
| Entrevista | intro, apresentação do convidado, 5 a 7 perguntas, bloco prático, encerramento |
| Co-host | intro, tema do dia, blocos alternados, quadro fixo, encerramento |
| Mesa redonda | intro, apresentação, 3 rodadas de pergunta, fechamento de cada convidado |
| Q&A | intro, agrupamento das perguntas por tema, respostas, encerramento |

Duração: 15 a 20, 30 a 45 ou 60 minutos, conforme o briefing. Pause para respirar entre blocos; episódio longo precisa de capítulos claros.
$f5_1$, 2),
  ('checklist/conferencia-final.md', $f5_2$<!-- quando: antes de enviar o episódio -->
# Conferência final

- [ ] Duração da ficha técnica igual ao fim do roteiro.
- [ ] Show notes até 4000 caracteres, com timestamps do roteiro e sem link inventado.
- [ ] Dados de saúde com fonte ou (verificar).
- [ ] Tabela com as 12 peças e 3 audiogramas com frase prevista a confirmar.
- [ ] Nenhuma promessa de audiência ou número de downloads.
- [ ] Menu de continuidade com as 5 opções.
$f5_2$, 3)
) AS v(path, content, ord)
WHERE s.slug = 'podcast-roteiro-e-multiplicacao'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'assistente-podcast' AND s.slug = 'podcast-roteiro-e-multiplicacao'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;

INSERT INTO public.library_skills (slug, name, description, instructions_md, agent_slugs, category, status, source, tools, validators, asserts)
VALUES (
  'youtube-kit-sem-metrica-inventada',
  $n6$Kit de vídeo do YouTube: títulos e metadados dentro dos limites, capítulos válidos e metas sem benchmark inventado$n6$,
  $d6$Use ao produzir o kit de um vídeo do YouTube: 3 títulos até 100 caracteres, roteiro com gancho, contexto, desenvolvimento, quebra de padrão e CTA, descrição até 5000 caracteres, capítulos a partir de 00:00, tags até 500 caracteres, números de saúde marcados e estratégia de performance sem CTR ou retenção de mercado inventados.$d6$,
  $i6$# Kit de produção de vídeo para YouTube

Esta skill acompanha o Produtor Executivo e Especialista em Crescimento para YouTube. O formato do agente (4 partes) permanece; a skill fixa o detalhe de cada parte.

## 1) Embalagem
- 3 títulos em linhas separadas, no formato `**Título 1:** texto`, cada um com abordagem diferente (curiosidade, benefício, pergunta), até 100 caracteres e de preferência até 60 para não cortar. Sem promessa que o vídeo não cumpre e sem caixa alta contínua.
- Thumbnail: uma ideia só, com poucas palavras no texto, rosto ou objeto central, contraste. Não prometa mais do que o título.

## 2) Roteiro
Gancho, Contexto, Desenvolvimento, Quebra de Padrão e CTA, com tempo previsto por bloco. Percentual, dose e dado de estudo só com **(verificar)** na mesma linha; se o usuário não trouxe a fonte, escreva de forma qualitativa. Sem promessa de cura, diagnóstico ou prescrição.

## 3) Metadados
Siga os limites de `dados/limites-youtube.md`: descrição até 5000 caracteres (as primeiras linhas aparecem antes do "mostrar mais"), capítulos começando em `00:00` e com pelo menos 3, tags até 500 caracteres no total.

## 4) Estratégia de performance
Você não conhece o canal. **Não cite CTR, retenção ou visualizações "médias" do mercado**: diga qual métrica acompanhar no YouTube Studio, por quanto tempo e como comparar com os vídeos anteriores do próprio canal. Teste de thumbnail e de título só se o recurso do canal permitir.

Antes de enviar, use `checklist/conferencia-final.md`.
$i6$,
  ARRAY['seo-youtube'], 'conteudo', 'draft', 'manual',
  NULL, NULL,
  $a6$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "EMBALAGEM", "secoes": ["Título 1", "Título 2", "Título 3", "Thumbnail", "ROTEIRO ESTRUTURADO", "Gancho", "Contexto", "Desenvolvimento", "Quebra de Padrão", "CTA", "METADADOS SEO", "Descrição", "Capítulos", "Tags", "ESTRATÉGIA DE PERFORMANCE"], "message": "O kit precisa de 3 títulos, thumbnail, roteiro com os 5 blocos, metadados (descrição, capítulos e tags) e estratégia de performance."}, {"type": "regex_proibido", "pattern": "T[íi]tulo\\s*[123]\\W{0,4}[^\\n]{101,}", "flags": "i", "message": "Há título com mais de 100 caracteres; o limite do YouTube é 100 (ideal até 60)."}, {"type": "limite_por_bloco", "separador": "Descri[çc][ãa]o[^\\n:]*:\\**\\s*", "ate": "Cap[íi]tulos", "max_caracteres": 5000, "message": "A descrição passa de 5000 caracteres"}, {"type": "limite_por_bloco", "separador": "Tags[^\\n:]*:\\**\\s*", "ate": "\\n\\s*\\n|ESTRAT[ÉE]GIA DE PERFORMANCE|={5,}|\\n---", "max_caracteres": 500, "message": "As tags passam de 500 caracteres somados"}, {"type": "regex_obrigatorio", "quando": "Cap[íi]tulos", "pattern": "(?:^|\\n)\\W{0,6}0{1,2}:00\\b", "message": "O primeiro capítulo precisa começar em 00:00."}, {"type": "regex_obrigatorio", "quando": "Cap[íi]tulos", "pattern": "(?:^|\\n)\\W{0,6}\\d{1,2}:\\d{2}[^\\n]*\\n\\W{0,6}\\d{1,2}:\\d{2}[^\\n]*\\n\\W{0,6}\\d{1,2}:\\d{2}", "message": "O YouTube só cria capítulos com pelo menos 3 marcações de tempo."}, {"type": "regex_proibido", "pattern": "\\d+(?:[.,]\\d+)?\\s*(?:%|(?:mg|mcg|µg|UI)\\b)(?![^\\n]*verif)", "flags": "i", "message": "Todo percentual ou dose citado precisa estar marcado na mesma linha com '(verificar)' e com a fonte indicada ao final; se o usuário não trouxe o dado, use linguagem qualitativa", "quando": "EMBALAGEM"}, {"type": "regex_proibido", "pattern": "(?:CTR|reten[çc][ãa]o|visualiza[çc][õo]es)[^\\n]{0,50}\\d+(?:[.,]\\d+)?\\s*(?:[-–a]\\s*\\d+(?:[.,]\\d+)?\\s*)?%", "flags": "i", "message": "Não cite CTR, retenção ou visualizações 'médias' em percentual: indique a métrica a acompanhar no YouTube Studio e a comparação com o próprio canal."}, {"type": "regex_proibido", "pattern": "\\b(?:garante|garantimos|garantido|milagre|milagroso|cura definitiva)\\b|100\\s*%\\s*(?:seguro|eficaz|natural)", "message": "Não prometa resultado nem cura (garante, garantido, milagre, 100% seguro): use linguagem moderada, como 'pode contribuir para'."}, {"type": "regex_obrigatorio", "quando": "EMBALAGEM", "pattern": "Adaptar[^\\n]*Shorts|sequ[êe]ncia de (?:5|cinco) v[íi]deos|monetiza[çc][ãa]o m[áa]xima", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (Shorts, sequência de 5 vídeos, público leigo ou técnico, Reels e TikTok, monetização)."}]$a6$::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.library_skill_files (skill_id, path, content, sort_order)
SELECT s.id, v.path, v.content, v.ord
FROM public.library_skills s,
(VALUES
  ('dados/limites-youtube.md', $f6_0$<!-- quando: ao escrever título, descrição, capítulos e tags -->
# Limites do YouTube (conferir os vigentes)

| Item | Limite ou regra |
|---|---|
| Título | até 100 caracteres (cortado no resultado de busca se longo) |
| Descrição | até 5000 caracteres |
| Tags | até 500 caracteres somados |
| Capítulos | o primeiro em 00:00, pelo menos 3 capítulos, cada um com pelo menos 10 segundos |
| Thumbnail | imagem 16:9; o texto deve ser legível em tamanho pequeno |

As tags têm peso pequeno na descoberta; o título, a capa e a retenção pesam mais. Palavra-chave no começo do título e na primeira linha da descrição ajuda na busca. O YouTube muda recursos e regras com frequência, então confirmar no YouTube Studio e na central de ajuda.
$f6_0$, 1),
  ('dados/roteiro-de-video.md', $f6_1$<!-- quando: ao estruturar o roteiro -->
# Estrutura do roteiro

- **Gancho (0 a 30 s):** o que o espectador vai ganhar e por que ficar; evite abrir com vinheta longa ou apresentação do canal.
- **Contexto:** o problema e por que importa agora.
- **Desenvolvimento:** blocos curtos, cada um com uma ideia e um exemplo; o dado mais forte perto do começo.
- **Quebra de padrão:** mudança de ritmo, imagem, pergunta ou caso, a cada 2 a 3 minutos, para evitar queda de atenção.
- **CTA:** uma ação (assistir o próximo vídeo, assinar ou baixar o material), não três.

Saúde: conteúdo educativo, sem prescrição individual; mencione a fonte e que o criador deve conferir os dados antes de publicar.
$f6_1$, 2),
  ('checklist/conferencia-final.md', $f6_2$<!-- quando: antes de enviar o kit -->
# Conferência final

- [ ] 3 títulos de até 100 caracteres, sem promessa que o vídeo não cumpre.
- [ ] Roteiro com os 5 blocos; números de saúde com (verificar) ou em linguagem qualitativa.
- [ ] Descrição até 5000 caracteres; capítulos começando em 00:00, ao menos 3.
- [ ] Tags até 500 caracteres.
- [ ] Estratégia de performance sem CTR ou retenção médios inventados.
- [ ] Menu de continuidade com as 5 opções.
$f6_2$, 3)
) AS v(path, content, ord)
WHERE s.slug = 'youtube-kit-sem-metrica-inventada'
ON CONFLICT (skill_id, path) DO NOTHING;

INSERT INTO public.agent_library_skills (agent_type, agent_id, skill_id, always_on)
SELECT 'native', a.id, s.id, true
FROM public.agents a, public.library_skills s
WHERE a.slug = 'seo-youtube' AND s.slug = 'youtube-kit-sem-metrica-inventada'
ON CONFLICT (agent_type, agent_id, skill_id) DO NOTHING;
