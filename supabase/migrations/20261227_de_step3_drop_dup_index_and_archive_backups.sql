-- =========================================================================
-- Step 3: Drop duplicate unique index & archive manual backup tables
-- Date: 2026-12-27
-- =========================================================================

-- 1. Drop redundant duplicate UNIQUE index on orders(order_number) (keeps constraint-backed orders_order_number_key)
DROP INDEX IF EXISTS public.idx_orders_order_number_unique;

-- 2. Move manual snapshot tables out of public schema into private archive schema
CREATE SCHEMA IF NOT EXISTS archive;
REVOKE ALL ON SCHEMA archive FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'orders_backup_20261208') THEN
    ALTER TABLE public.orders_backup_20261208 SET SCHEMA archive;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'payments_backup_20261208') THEN
    ALTER TABLE public.payments_backup_20261208 SET SCHEMA archive;
  END IF;
END $$;

REVOKE ALL ON ALL TABLES IN SCHEMA archive FROM PUBLIC, anon, authenticated;
