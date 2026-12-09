-- Liga o validador aspas_fiel (frase entre aspas só se o usuário a escreveu) à skill SOAP. Idempotente.
UPDATE public.library_skills SET validators = array_append(COALESCE(validators, ARRAY[]::text[]), 'aspas_fiel')
WHERE slug = 'parecer-farmaceutico-soap' AND NOT ('aspas_fiel' = ANY(COALESCE(validators, ARRAY[]::text[])));
