-- =========================================================================
-- Fix: Restore `extensions` schema in search_path for pgcrypto functions
-- Date: 2027-01-01
-- Root Cause:
--   20261227_de_step1_search_path_and_rpc_lockdown.sql pinned
--   public.verify_admin_login to `search_path = public, pg_temp`, dropping
--   `extensions` where `pgcrypto` (crypt, gen_random_bytes) is installed.
-- Safety:
--   Keeps strict search_path pinning (`pg_temp` last), preserves all RLS
--   policies, and does NOT re-grant any revoked test/purge RPCs.
-- =========================================================================

ALTER FUNCTION public.verify_admin_login(p_password text, p_client_info jsonb)
  SET search_path = public, extensions, pg_temp;

ALTER FUNCTION public.change_admin_password(p_current_password text, p_new_password text)
  SET search_path = public, extensions, pg_temp;

ALTER FUNCTION public.change_admin_password(p_current_password text, p_new_password text, p_token text)
  SET search_path = public, extensions, pg_temp;

ALTER FUNCTION public.send_admin_security_alert_email(p_failed_count integer, p_client_info jsonb)
  SET search_path = public, extensions, pg_temp;

-- =========================================================================
-- ROLLBACK SQL (not recommended — breaks admin login):
--   ALTER FUNCTION public.verify_admin_login(text, jsonb) SET search_path = public, pg_temp;
-- =========================================================================
