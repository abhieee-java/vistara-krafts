-- =========================================================================
-- Step 4: Tighten safe RLS policies, dedupe inventory_logs policies, & schedule pg_cron retention
-- Date: 2026-12-27
-- =========================================================================

-- 1. Payments: block direct anon/authenticated writes (all payment records go via SECURITY DEFINER RPCs)
DROP POLICY IF EXISTS "System insert payments" ON public.payments;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.payments FROM anon, authenticated;

-- 2. DPDP Consents: drop public SELECT (no storefront/admin public read needed; keep INSERT for consent banner)
DROP POLICY IF EXISTS "Public read consent" ON public.dpdp_consents;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public.dpdp_consents FROM anon, authenticated;

-- 3. Inventory logs: remove duplicate permissive policies (keep single SELECT + INSERT pair until admin RPC migration)
DROP POLICY IF EXISTS "Admin view inventory logs" ON public.inventory_logs;
DROP POLICY IF EXISTS "Admin write inventory logs" ON public.inventory_logs;

-- 4. Automated daily cleanup of expired OTPs (>45 days) via pg_cron
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'vk_cleanup_expired_otps_daily') THEN
      PERFORM cron.schedule(
        'vk_cleanup_expired_otps_daily',
        '15 3 * * *',
        'SELECT public.delete_expired_otps_older_than_45_days();'
      );
    END IF;
  END IF;
END $$;
