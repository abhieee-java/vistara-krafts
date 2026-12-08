-- ============================================================================
-- Vistāra Krafts — Canonical Order Identity, Idempotency & Synchronization Fix
-- Protects existing production data (backup-first, zero destructive deletes),
-- enforces server-side immutable order identity, separates Razorpay IDs from
-- courier tracking_number, and ensures atomic payment reconciliation.
-- ============================================================================

-- 1. Non-Destructive Historical Data Backup
CREATE TABLE IF NOT EXISTS public.orders_backup_20261208 AS
SELECT *, timezone('utc'::text, now()) AS backed_up_at
FROM public.orders;

CREATE TABLE IF NOT EXISTS public.payments_backup_20261208 AS
SELECT *, timezone('utc'::text, now()) AS backed_up_at
FROM public.payments;

-- 2. Schema Hardening: Separate Gateway Identifiers & Idempotency Key
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS razorpay_order_id TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT DEFAULT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_order_number_unique
  ON public.orders (order_number);

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_razorpay_order_id_unique
  ON public.orders (razorpay_order_id)
  WHERE razorpay_order_id IS NOT NULL AND btrim(razorpay_order_id) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_idempotency_key_unique
  ON public.orders (idempotency_key)
  WHERE idempotency_key IS NOT NULL AND btrim(idempotency_key) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_razorpay_payment_id_unique
  ON public.payments (razorpay_payment_id)
  WHERE razorpay_payment_id IS NOT NULL AND btrim(razorpay_payment_id) <> '';

-- 3. Server-Side Atomic Order Number Sequence
CREATE SEQUENCE IF NOT EXISTS public.vk_order_seq START WITH 1001 INCREMENT BY 1;

CREATE OR REPLACE FUNCTION public.generate_vk_order_number()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_seq BIGINT;
  v_year TEXT;
BEGIN
  v_seq := nextval('public.vk_order_seq');
  v_year := to_char(timezone('Asia/Kolkata', now()), 'YYYY');
  RETURN 'VK-' || v_year || '-' || lpad(v_seq::text, 6, '0');
END;
$$;

-- 4. Immutability Guard: Prevent id or order_number from changing once persisted
CREATE OR REPLACE FUNCTION public.prevent_order_identity_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.id IS DISTINCT FROM NEW.id THEN
    RAISE EXCEPTION 'Order internal id is immutable once created (cannot change % to %).', OLD.id, NEW.id;
  END IF;
  IF OLD.order_number IS DISTINCT FROM NEW.order_number THEN
    RAISE EXCEPTION 'Order number is immutable once created (cannot change % to %).', OLD.order_number, NEW.order_number;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_order_identity_mutation ON public.orders;
CREATE TRIGGER trg_prevent_order_identity_mutation
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_order_identity_mutation();

-- 5. Safe Non-Destructive Backfill of Existing Production Rows
-- 5a. Move Razorpay order_* IDs mistakenly stored in tracking_number into razorpay_order_id
UPDATE public.orders
SET razorpay_order_id = tracking_number,
    tracking_number = '',
    updated_at = timezone('utc'::text, now())
WHERE tracking_number ~ '^order_[A-Za-z0-9]+$'
  AND (razorpay_order_id IS NULL OR btrim(razorpay_order_id) = '');

-- 5b. Clear any remaining Razorpay order_* IDs in tracking_number when razorpay_order_id already matches
UPDATE public.orders
SET tracking_number = '',
    updated_at = timezone('utc'::text, now())
WHERE tracking_number ~ '^order_[A-Za-z0-9]+$'
  AND razorpay_order_id = tracking_number;

-- 5c. Backfill razorpay_order_id / razorpay_payment_id from payments table where missing
UPDATE public.orders o
SET razorpay_order_id = COALESCE(NULLIF(btrim(o.razorpay_order_id), ''), NULLIF(btrim(p.razorpay_order_id), '')),
    razorpay_payment_id = COALESCE(NULLIF(btrim(o.razorpay_payment_id), ''), NULLIF(btrim(p.razorpay_payment_id), ''), NULLIF(btrim(p.payment_id), '')),
    updated_at = timezone('utc'::text, now())
FROM (
  SELECT DISTINCT ON (order_id)
    order_id, razorpay_order_id, razorpay_payment_id, payment_id
  FROM public.payments
  WHERE status = 'captured'
  ORDER BY order_id, created_at DESC
) p
WHERE o.id = p.order_id
  AND (
    (o.razorpay_order_id IS NULL OR btrim(o.razorpay_order_id) = '')
    OR (o.razorpay_payment_id IS NULL OR btrim(o.razorpay_payment_id) = '')
  );

-- 5d. Backfill razorpay_payment_id from legacy notes tag '| PAID:pay_...' if still null
UPDATE public.orders
SET razorpay_payment_id = substring(notes FROM 'PAID:(pay_[A-Za-z0-9]+)'),
    updated_at = timezone('utc'::text, now())
WHERE (razorpay_payment_id IS NULL OR btrim(razorpay_payment_id) = '')
  AND notes ~ 'PAID:pay_[A-Za-z0-9]+';

-- 6. Lookup RPC: Match by canonical id, order_number, or razorpay_order_id
CREATE OR REPLACE FUNCTION public.get_order_by_identifier(p_identifier TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_clean TEXT := btrim(COALESCE(p_identifier, ''));
  v_row JSONB;
BEGIN
  IF v_clean = '' THEN
    RETURN NULL;
  END IF;

  SELECT to_jsonb(o.*)
  INTO v_row
  FROM public.orders o
  WHERE o.id = v_clean
     OR o.order_number = v_clean
     OR o.razorpay_order_id = v_clean
     OR o.tracking_number = v_clean
  ORDER BY o.created_at DESC
  LIMIT 1;

  RETURN v_row;
END;
$$;

-- 7. Atomic Pending Checkout Order Creation (with idempotency key deduplication)
CREATE OR REPLACE FUNCTION public.create_pending_checkout_order(
  p_id TEXT,
  p_order_number TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL,
  p_user_id UUID DEFAULT NULL,
  p_customer_name TEXT DEFAULT '',
  p_customer_email TEXT DEFAULT '',
  p_phone TEXT DEFAULT '',
  p_address TEXT DEFAULT '',
  p_city TEXT DEFAULT '',
  p_state TEXT DEFAULT '',
  p_pincode TEXT DEFAULT '',
  p_subtotal NUMERIC DEFAULT 0,
  p_discount NUMERIC DEFAULT 0,
  p_coupon_code TEXT DEFAULT '',
  p_gst_amount NUMERIC DEFAULT 0,
  p_shipping_fee NUMERIC DEFAULT 0,
  p_total NUMERIC DEFAULT 0,
  p_payment_method TEXT DEFAULT 'UPI / Razorpay',
  p_gift_wrap BOOLEAN DEFAULT false,
  p_items JSONB DEFAULT '[]'::jsonb,
  p_razorpay_order_id TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_existing public.orders%ROWTYPE;
  v_order_number TEXT;
  v_inserted public.orders%ROWTYPE;
  v_clean_idem TEXT := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
  v_clean_rzp TEXT := NULLIF(btrim(COALESCE(p_razorpay_order_id, '')), '');
BEGIN
  IF v_clean_idem IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.orders
    WHERE idempotency_key = v_clean_idem
    LIMIT 1;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'success', true,
        'idempotent_reuse', true,
        'order', to_jsonb(v_existing)
      );
    END IF;
  END IF;

  v_order_number := COALESCE(NULLIF(btrim(p_order_number), ''), public.generate_vk_order_number());

  INSERT INTO public.orders (
    id,
    order_number,
    idempotency_key,
    user_id,
    customer_name,
    customer_email,
    phone,
    address,
    city,
    state,
    pincode,
    subtotal,
    discount,
    coupon_code,
    gst_amount,
    shipping_fee,
    total,
    payment_method,
    payment_status,
    order_status,
    stage_index,
    gift_wrap,
    mockup_approved,
    items,
    courier,
    tracking_number,
    razorpay_order_id,
    notes,
    created_at,
    updated_at
  ) VALUES (
    p_id,
    v_order_number,
    v_clean_idem,
    p_user_id,
    p_customer_name,
    p_customer_email,
    p_phone,
    p_address,
    COALESCE(p_city, ''),
    COALESCE(p_state, ''),
    p_pincode,
    COALESCE(p_subtotal, 0),
    COALESCE(p_discount, 0),
    COALESCE(p_coupon_code, ''),
    COALESCE(p_gst_amount, 0),
    COALESCE(p_shipping_fee, 0),
    COALESCE(p_total, 0),
    COALESCE(p_payment_method, 'UPI / Razorpay'),
    'pending',
    'pending_payment',
    1,
    COALESCE(p_gift_wrap, false),
    false,
    COALESCE(p_items, '[]'::jsonb),
    NULL,
    '',
    v_clean_rzp,
    COALESCE(p_notes, ''),
    timezone('utc'::text, now()),
    timezone('utc'::text, now())
  )
  RETURNING * INTO v_inserted;

  RETURN jsonb_build_object(
    'success', true,
    'idempotent_reuse', false,
    'order', to_jsonb(v_inserted)
  );
END;
$$;

-- 8. Atomic Idempotent Payment Reconciliation (verify-payment + webhook safe)
CREATE OR REPLACE FUNCTION public.reconcile_order_payment(
  p_order_number TEXT DEFAULT NULL,
  p_payment_id TEXT DEFAULT NULL,
  p_razorpay_order_id TEXT DEFAULT NULL,
  p_amount NUMERIC DEFAULT NULL,
  p_signature TEXT DEFAULT '',
  p_method TEXT DEFAULT 'upi'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_updated public.orders%ROWTYPE;
  v_clean_num TEXT := NULLIF(btrim(COALESCE(p_order_number, '')), '');
  v_clean_rzp TEXT := NULLIF(btrim(COALESCE(p_razorpay_order_id, '')), '');
  v_clean_pay TEXT := NULLIF(btrim(COALESCE(p_payment_id, '')), '');
  v_item JSONB;
  v_pid TEXT;
  v_qty INTEGER;
  v_sku TEXT;
  v_stock_res JSONB;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE (v_clean_rzp IS NOT NULL AND (razorpay_order_id = v_clean_rzp OR tracking_number = v_clean_rzp))
     OR (v_clean_num IS NOT NULL AND (order_number = v_clean_num OR id = v_clean_num))
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'ORDER_NOT_FOUND', 'error', 'Order not found');
  END IF;

  -- Idempotent fast-path if already paid
  IF v_order.payment_status = 'paid' THEN
    IF v_clean_pay IS NOT NULL THEN
      INSERT INTO public.payments (
        payment_id, order_id, amount, currency, status, method, razorpay_order_id, razorpay_payment_id, razorpay_signature, created_at
      ) VALUES (
        v_clean_pay, v_order.id, COALESCE(p_amount, v_order.total), 'INR', 'captured', COALESCE(NULLIF(p_method, ''), 'razorpay'),
        COALESCE(v_clean_rzp, v_order.razorpay_order_id, ''), v_clean_pay, COALESCE(p_signature, ''), timezone('utc'::text, now())
      )
      ON CONFLICT (payment_id) DO NOTHING;
    END IF;

    RETURN jsonb_build_object(
      'success', true,
      'already_paid', true,
      'order_id', v_order.id,
      'order_number', v_order.order_number,
      'order', to_jsonb(v_order)
    );
  END IF;

  -- Atomic stock deduction per item
  IF jsonb_typeof(v_order.items) = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_order.items)
    LOOP
      v_pid := COALESCE(v_item->>'productId', v_item->>'id', '');
      v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::int, (v_item->>'qty')::int, 1));
      v_sku := COALESCE(v_item->>'sku', 'VK-STD');
      IF v_pid <> '' AND EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'deduct_product_stock_atomic') THEN
        SELECT public.deduct_product_stock_atomic(v_pid, v_qty, v_order.order_number, v_sku) INTO v_stock_res;
        IF v_stock_res IS NOT NULL AND (v_stock_res->>'success') = 'false' THEN
          RETURN jsonb_build_object(
            'success', false,
            'code', COALESCE(v_stock_res->>'code', 'OUT_OF_STOCK'),
            'error', COALESCE(v_stock_res->>'error', 'Out of stock')
          );
        END IF;
      END IF;
    END LOOP;
  END IF;

  UPDATE public.orders
  SET payment_status = 'paid',
      order_status = CASE
        WHEN order_status IN ('pending_payment', 'payment_failed', 'pending') THEN 'processing'
        ELSE order_status
      END,
      stage_index = GREATEST(COALESCE(stage_index, 1), 2),
      razorpay_order_id = COALESCE(NULLIF(btrim(razorpay_order_id), ''), v_clean_rzp),
      razorpay_payment_id = COALESCE(NULLIF(btrim(razorpay_payment_id), ''), v_clean_pay),
      tracking_number = CASE WHEN tracking_number ~ '^order_[A-Za-z0-9]+$' THEN '' ELSE tracking_number END,
      updated_at = timezone('utc'::text, now())
  WHERE id = v_order.id
  RETURNING * INTO v_updated;

  IF v_clean_pay IS NOT NULL THEN
    INSERT INTO public.payments (
      payment_id, order_id, amount, currency, status, method, razorpay_order_id, razorpay_payment_id, razorpay_signature, created_at
    ) VALUES (
      v_clean_pay, v_updated.id, COALESCE(p_amount, v_updated.total), 'INR', 'captured', COALESCE(NULLIF(p_method, ''), 'razorpay'),
      COALESCE(v_clean_rzp, v_updated.razorpay_order_id, ''), v_clean_pay, COALESCE(p_signature, ''), timezone('utc'::text, now())
    )
    ON CONFLICT (payment_id) DO UPDATE SET
      status = 'captured',
      razorpay_order_id = COALESCE(NULLIF(EXCLUDED.razorpay_order_id, ''), public.payments.razorpay_order_id),
      razorpay_signature = COALESCE(NULLIF(EXCLUDED.razorpay_signature, ''), public.payments.razorpay_signature);
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'already_paid', false,
    'order_id', v_updated.id,
    'order_number', v_updated.order_number,
    'order', to_jsonb(v_updated)
  );
END;
$$;

-- 9. Update mark_order_payment_failed to match razorpay_order_id cleanly
CREATE OR REPLACE FUNCTION public.mark_order_payment_failed(
  p_order_number TEXT DEFAULT NULL,
  p_razorpay_order_id TEXT DEFAULT NULL,
  p_payment_id TEXT DEFAULT NULL,
  p_reason TEXT DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_order record;
  v_clean_reason TEXT;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE (p_razorpay_order_id IS NOT NULL AND (
          razorpay_order_id = p_razorpay_order_id
          OR tracking_number = p_razorpay_order_id
          OR notes LIKE '%RZP:' || p_razorpay_order_id || '%'
        ))
     OR (p_order_number IS NOT NULL AND (order_number = p_order_number OR id = p_order_number))
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found', 'code', 'ORDER_NOT_FOUND');
  END IF;

  IF v_order.payment_status = 'paid' THEN
    RETURN jsonb_build_object(
      'success', true,
      'ignored', true,
      'reason', 'Order already paid',
      'order_number', v_order.order_number,
      'payment_status', 'paid'
    );
  END IF;

  v_clean_reason := LEFT(COALESCE(NULLIF(TRIM(p_reason), ''), 'Payment failed at gateway'), 200);

  UPDATE public.orders
  SET payment_status = 'failed',
      order_status = 'payment_failed',
      razorpay_order_id = COALESCE(NULLIF(btrim(razorpay_order_id), ''), NULLIF(btrim(p_razorpay_order_id), '')),
      notes = CASE
        WHEN COALESCE(notes, '') LIKE '%FAIL:%' THEN notes
        ELSE TRIM(COALESCE(notes, '') || ' | FAIL:' || v_clean_reason)
      END,
      updated_at = timezone('utc'::text, now())
  WHERE id = v_order.id;

  IF p_payment_id IS NOT NULL AND TRIM(p_payment_id) <> '' THEN
    INSERT INTO public.payments (
      payment_id, order_id, amount, currency, status, method, razorpay_order_id, razorpay_payment_id, created_at
    ) VALUES (
      TRIM(p_payment_id), v_order.id, v_order.total, 'INR', 'failed', 'razorpay', p_razorpay_order_id, TRIM(p_payment_id), timezone('utc'::text, now())
    )
    ON CONFLICT (payment_id) DO NOTHING;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'order_number', v_order.order_number,
    'payment_status', 'failed',
    'order_status', 'payment_failed'
  );
END;
$function$;
