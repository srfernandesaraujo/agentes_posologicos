-- Skill de PI: a regra de "duracao de etapas" nao pode pegar o prazo legal do PCT (30 a 31 meses da prioridade).
UPDATE public.library_skills
SET asserts = (
  SELECT jsonb_agg(
    CASE WHEN a->>'message' LIKE 'Não informe duração de etapas%'
      THEN jsonb_set(a, '{pattern}', to_jsonb('\b(?!30\s*(?:a|-|–|e)\s*31\b)\d+\s*(?:a|-|–)\s*\d+\s*(?:anos|semanas|meses)\b'::text))
      ELSE a END)
  FROM jsonb_array_elements(asserts) a)
WHERE slug = 'propriedade-intelectual-prazos-calculados';
