-- =========================================================================
-- Performance Optimization Migration (2026-12-31)
-- 1. Add missing index on public.admin_auth_attempts (had 1,277 seq_scans, 0 idx_scans)
-- 2. Relax pg_cron cadence to cut unnecessary background DB work:
--    - process_expired_account_deletions(50): every 15 min -> hourly
--    - purge_expired_temporary_data(): hourly -> daily (03:30 UTC)
-- =========================================================================

CREATE INDEX IF NOT EXISTS idx_admin_auth_attempts_created_at
  ON public.admin_auth_attempts (created_at DESC);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobid = 4 AND command LIKE '%process_expired_account_deletions%') THEN
    PERFORM cron.alter_job(4, schedule := '0 * * * *');
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobid = 2 AND command LIKE '%purge_expired_temporary_data%') THEN
    PERFORM cron.alter_job(2, schedule := '30 3 * * *');
  END IF;
END $$;

-- =========================================================================
-- ROLLBACK SQL:
--   DROP INDEX IF EXISTS public.idx_admin_auth_attempts_created_at;
--   SELECT cron.alter_job(4, schedule := '*/15 * * * *');
--   SELECT cron.alter_job(2, schedule := '0 * * * *');
-- =========================================================================
