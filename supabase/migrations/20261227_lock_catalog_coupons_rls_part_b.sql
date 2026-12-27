-- =========================================================================
-- Batch 1 (Part B): Drop permissive write policies & revoke anon/auth writes
-- Tables: public.products, public.coupons, public.categories
-- Date: 2026-12-27
-- Prerequisite: Part A RPCs applied AND all admin callers migrated.
-- Public SELECT policies remain active so storefront reads continue normally.
-- =========================================================================

-- 1. Drop permissive FOR ALL USING (true) policies
DROP POLICY IF EXISTS "Admin write products" ON public.products;
DROP POLICY IF EXISTS "Admin manage coupons" ON public.coupons;
DROP POLICY IF EXISTS "Allow write categories" ON public.categories;

-- 2. Revoke table-level write privileges from anon and authenticated
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.products FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.coupons FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.categories FROM anon, authenticated;

-- 3. Ensure RLS is enabled and public SELECT stays intact
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON TABLE public.products TO anon, authenticated;
GRANT SELECT ON TABLE public.coupons TO anon, authenticated;
GRANT SELECT ON TABLE public.categories TO anon, authenticated;

-- =========================================================================
-- ROLLBACK SQL (run ONLY if emergency revert is needed):
--   GRANT INSERT, UPDATE, DELETE ON public.products, public.coupons, public.categories TO anon, authenticated;
--   CREATE POLICY "Admin write products" ON public.products FOR ALL TO public USING (true) WITH CHECK (true);
--   CREATE POLICY "Admin manage coupons" ON public.coupons FOR ALL TO public USING (true) WITH CHECK (true);
--   CREATE POLICY "Allow write categories" ON public.categories FOR ALL TO public USING (true) WITH CHECK (true);
-- =========================================================================
