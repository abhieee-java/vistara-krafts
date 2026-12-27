-- =========================================================================
-- Step 2: Financial/Audit FK Protection, Unique razorpay_payment_id, & Storage XSS Defense
-- Date: 2026-12-27
-- =========================================================================

-- 1. Protect immutable payment & stock ledger history from CASCADE deletes
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_order_id_fkey;
ALTER TABLE public.payments
  ADD CONSTRAINT payments_order_id_fkey
  FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT;

ALTER TABLE public.inventory_logs DROP CONSTRAINT IF EXISTS inventory_logs_product_id_fkey;
ALTER TABLE public.inventory_logs
  ADD CONSTRAINT inventory_logs_product_id_fkey
  FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE RESTRICT;

-- 2. Enforce uniqueness on orders.razorpay_payment_id (partial index ignores null/empty)
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_razorpay_payment_id_unique
  ON public.orders (razorpay_payment_id)
  WHERE razorpay_payment_id IS NOT NULL AND btrim(razorpay_payment_id) <> '';

-- 3. Remove image/svg+xml from public product-images bucket (stored XSS defense)
UPDATE storage.buckets
SET allowed_mime_types = array_remove(allowed_mime_types, 'image/svg+xml')
WHERE id = 'product-images';
