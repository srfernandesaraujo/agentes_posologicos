-- Landing page: 'garantia' de reembolso nao e promessa de resultado; menu de continuidade tolerante; oferta deve trazer o preco informado.

UPDATE public.library_skills SET asserts = $a4$[{"type": "regex_proibido", "pattern": "```", "message": "Não use blocos de código (```); apresente tudo em texto formatado e tabelas Markdown."}, {"type": "secoes_obrigatorias", "quando": "SE[ÇC][ÃA]O\\s*\\d+", "secoes": ["Hero", "Problema", "Solução", "Benefícios", "Módulos", "Para quem é", "Para quem NÃO é", "Sobre o autor", "Prova social", "Bônus", "Oferta", "Garantia", "FAQ", "Urgência", "VERSÃO MOBILE", "CHECKLIST DE CONVERSÃO"], "message": "A landing page precisa das 14 seções, da versão mobile e do checklist de conversão."}, {"type": "numeros_da_origem", "inicio": "SE[ÇC][ÃA]O\\s*1\\s*[:\\-—–.][^\\n]*", "fim": "SE[ÇC][ÃA]O\\s*2\\s*[:\\-—–.]", "min_digitos": 1, "message": "O Hero tem promessa numérica que o usuário não informou (prazo, resultado ou quantidade)"}, {"type": "numeros_da_origem", "inicio": "SE[ÇC][ÃA]O\\s*\\d+\\s*[:\\-—–.][^\\n]*Prova social[^\\n]*", "fim": "SE[ÇC][ÃA]O\\s*\\d+\\s*[:\\-—–.][^\\n]*B[ôo]nus", "min_digitos": 1, "message": "A prova social tem número que o usuário não informou"}, {"type": "numeros_da_origem", "inicio": "SE[ÇC][ÃA]O\\s*\\d+\\s*[:\\-—–.][^\\n]*Oferta[^\\n]*", "fim": "SE[ÇC][ÃA]O\\s*\\d+\\s*[:\\-—–.][^\\n]*Garantia", "somente": "R\\$\\s*\\d[\\d.,]*|\\d+\\s*x\\b|\\d+\\s*%", "ignorar": ["100"], "min_digitos": 1, "message": "A oferta tem preço ou condição que o usuário não informou (não invente ancoragem 'de/por')"}, {"type": "numeros_da_origem", "inicio": "SE[ÇC][ÃA]O\\s*\\d+\\s*[:\\-—–.][^\\n]*Garantia[^\\n]*", "fim": "SE[ÇC][ÃA]O\\s*\\d+\\s*[:\\-—–.][^\\n]*FAQ", "ignorar": ["100"], "min_digitos": 1, "message": "A garantia tem prazo que o usuário não informou"}, {"type": "numeros_da_origem", "inicio": "SE[ÇC][ÃA]O\\s*\\d+\\s*[:\\-—–.][^\\n]*Urg[êe]ncia[^\\n]*", "fim": "VERS[ÃA]O MOBILE", "min_digitos": 1, "message": "A urgência tem prazo ou número de vagas que o usuário não informou"}, {"type": "regex_proibido", "pattern": "[—–-]\\s*[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-zà-ú]+(?:\\s+[A-ZÁÉÍÓÚ][a-zà-ú]+)?\\s+[A-Z]\\.?,\\s*(?:farmac|alun|estud|médic|enferm|nutri|profession)", "flags": "", "message": "Não escreva depoimento com nome e profissão: ele seria inventado. Use um espaço reservado como '[depoimento real de um aluno]'."}, {"type": "regex_proibido", "pattern": "\\b(?:milagre|milagroso|cura definitiva)\\b|100\\s*%\\s*(?:seguro|eficaz|natural)|\\bgarant\\w+\\s+(?:o\\s+|a\\s+|de\\s+)?(?:resultado|aprova[çc][ãa]o|sucesso|cura|emprego|renda)", "flags": "i", "message": "Não prometa resultado nem cura (garantimos resultado, milagre, 100% seguro): a garantia da página é a de reembolso; o resultado depende do aluno."}, {"type": "regex_proibido", "pattern": "\\b(?:renda garantida|enriqueç\\w+|fature\\s+R\\$|ganhe\\s+R\\$|sem esfor[çc]o)\\b", "flags": "i", "message": "Não prometa renda nem resultado sem esforço."}, {"type": "regex_proibido", "pattern": "(?:Pixel de rastreamento|P[áa]gina de obrigado configurada|Mobile-friendly)[^\\n]*✅", "flags": "i", "message": "Não marque como feito o que o modelo não pode verificar (pixel, página de obrigado, mobile); deixe ⬜ para o criador."}, {"type": "regex_obrigatorio", "quando": "SE[ÇC][ÃA]O\\s*\\d+", "pattern": "Otimizar se[çc][ãa]o|carrinho abandonado", "flags": "i", "message": "Ao final, ofereça o menu de continuidade do agente (otimizar seção, página de obrigado, anúncios, carrinho abandonado, outro nível de consciência)."}]$a4$::jsonb, instructions_md = $i4$# Landing page honesta e persuasiva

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
$i4$, updated_at = now() WHERE slug = 'landing-page-copy-sem-promessa-falsa';
