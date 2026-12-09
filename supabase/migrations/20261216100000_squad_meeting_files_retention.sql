-- Retenção de 30 dias para os arquivos anexados às Reuniões Vivas (squad_meeting_files).
-- O original nunca é guardado; o que fica é o texto/tabela já mascarados. Passados 30 dias, apagamos.
-- A ata gerada e o histórico da reunião não dependem dessas linhas.
-- Idempotente: pode ser colada no SQL Editor mais de uma vez.

CREATE OR REPLACE FUNCTION public.purge_old_squad_meeting_files()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n integer;
BEGIN
  DELETE FROM public.squad_meeting_files WHERE created_at < now() - interval '30 days';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_old_squad_meeting_files() FROM PUBLIC, anon, authenticated;

DO $$ BEGIN
  PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'squad-meeting-files-retention';
EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- Todo dia às 06:00 UTC (03:00 em Brasília).
SELECT cron.schedule(
  'squad-meeting-files-retention',
  '0 6 * * *',
  $cron$ SELECT public.purge_old_squad_meeting_files(); $cron$
);
