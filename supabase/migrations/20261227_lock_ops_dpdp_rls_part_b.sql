-- =========================================================================
-- Batch 2 (Part B): Drop permissive policies & lock down ops/DPDP tables
-- Tables: public.inventory_logs, public.custom_mockups, public.dpdp_grievances
-- Date: 2026-12-27
-- Prerequisite: Part A RPCs applied AND all admin/storefront callers migrated.
-- All reads/writes now go through token-checked SECURITY DEFINER RPCs
-- (admin_list_inventory_logs, admin_add_inventory_log, admin_list_dpdp_grievances,
--  admin_update_dpdp_grievance, admin_upsert_custom_mockup, admin_delete_custom_mockup)
-- or validated public submit_dpdp_grievance RPC (INSERT-only, rate-limited).
-- =========================================================================

-- 1. Drop ALL permissive policies on the 3 private operational/DPDP tables
DROP POLICY IF EXISTS "Allow insert inventory_logs" ON public.inventory_logs;
DROP POLICY IF EXISTS "Allow read inventory_logs" ON public.inventory_logs;
DROP POLICY IF EXISTS "Users manage mockups" ON public.custom_mockups;
DROP POLICY IF EXISTS "Admin update DPDP grievances" ON public.dpdp_grievances;
DROP POLICY IF EXISTS "Anyone can submit a DPDP grievance" ON public.dpdp_grievances;
DROP POLICY IF EXISTS "Public and Admin read DPDP grievances" ON public.dpdp_grievances;

-- 2. Revoke ALL direct table privileges from anon and authenticated
REVOKE ALL PRIVILEGES ON TABLE public.inventory_logs FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON TABLE public.custom_mockups FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON TABLE public.dpdp_grievances FROM anon, authenticated;

-- 3. Ensure RLS remains enabled (fail-closed for non-service_role direct access)
ALTER TABLE public.inventory_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_mockups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dpdp_grievances ENABLE ROW LEVEL SECURITY;

-- =========================================================================
-- ROLLBACK SQL (run ONLY if emergency revert is needed):
--   GRANT SELECT, INSERT, UPDATE, DELETE ON public.inventory_logs, public.custom_mockups, public.dpdp_grievances TO anon, authenticated;
--   CREATE POLICY "Allow read inventory_logs" ON public.inventory_logs FOR SELECT TO public USING (true);
--   CREATE POLICY "Allow insert inventory_logs" ON public.inventory_logs FOR INSERT TO public WITH CHECK (true);
--   CREATE POLICY "Users manage mockups" ON public.custom_mockups FOR ALL TO public USING (true) WITH CHECK (true);
--   CREATE POLICY "Public and Admin read DPDP grievances" ON public.dpdp_grievances FOR SELECT TO public USING (true);
--   CREATE POLICY "Anyone can submit a DPDP grievance" ON public.dpdp_grievances FOR INSERT TO public WITH CHECK (true);
--   CREATE POLICY "Admin update DPDP grievances" ON public.dpdp_grievances FOR ALL TO public USING (true) WITH CHECK (true);
-- =========================================================================
