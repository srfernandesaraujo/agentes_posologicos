-- As ferramentas de bula da FDA passam a buscar so bulas de medicamentos de PRESCRICAO. As bulas OTC (venda livre) vem no formato "Drug Facts",
-- sem farmacologia clinica, populacoes especiais nem ajuste renal/hepatico, e vinham primeiro na ordenacao por data. Idempotente.
UPDATE public.skill_data_tools
SET url_template = replace(url_template, '&sort=effective_time:desc&limit=1', '%20AND%20openfda.product_type:%22HUMAN%20PRESCRIPTION%20DRUG%22&sort=effective_time:desc&limit=1')
WHERE name IN ('bula_fda_renal_hepatico', 'bula_fda_combinacao')
  AND url_template NOT LIKE '%HUMAN%20PRESCRIPTION%20DRUG%';
