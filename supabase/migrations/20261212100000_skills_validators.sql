-- Validadores em código (supabase/functions/_shared/skillValidators.ts): conferem a resposta final das skills.
-- Nomes válidos: soap, carrossel, vancouver, pmid_existe. Idempotente.
ALTER TABLE public.library_skills ADD COLUMN IF NOT EXISTS validators TEXT[] NULL;

UPDATE public.library_skills SET validators = ARRAY['soap'] WHERE slug = 'parecer-farmaceutico-soap';
UPDATE public.library_skills SET validators = ARRAY['carrossel'] WHERE slug = 'carrossel-instagram-saude';
UPDATE public.library_skills SET validators = ARRAY['pmid_existe'] WHERE slug = 'busca-pubmed-pico';
UPDATE public.library_skills SET validators = ARRAY['vancouver','pmid_existe'] WHERE slug = 'referencias-vancouver-abnt-apa';
