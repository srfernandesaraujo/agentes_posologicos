-- Adiciona a ferramenta calc_schwartz (TFG pediátrica) à skill escores-clinicos. Idempotente.
UPDATE public.library_skills SET tools = array_append(COALESCE(tools, ARRAY[]::text[]), 'calc_schwartz')
WHERE slug = 'escores-clinicos' AND NOT ('calc_schwartz' = ANY(COALESCE(tools, ARRAY[]::text[])));
UPDATE public.library_skills SET description = replace(description, $sk$Use quando o pedido pedir TFG por CKD-EPI,$sk$, $sk$Use quando o pedido pedir TFG por CKD-EPI (adultos) ou Schwartz bedside (crianças),$sk$) WHERE slug = 'escores-clinicos';
UPDATE public.library_skills SET instructions_md = replace(instructions_md, $sk$5. **Duas medidas de função renal:**$sk$, $sk$5. **Criança/adolescente:** use o Schwartz bedside (derivado para 1–16 anos); acima disso ou em lactentes siga os avisos da ferramenta. Não use CKD-EPI em criança.
6. **Duas medidas de função renal:**$sk$) WHERE slug = 'escores-clinicos';
UPDATE public.library_skills SET instructions_md = replace(instructions_md, $sk$6. Termine com:$sk$, $sk$7. Termine com:$sk$) WHERE slug = 'escores-clinicos' AND instructions_md LIKE '%6. **Duas medidas de função renal:**%';
