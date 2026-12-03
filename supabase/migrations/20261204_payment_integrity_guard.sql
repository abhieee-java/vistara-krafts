-- ============================================================================
-- Vistāra Krafts — P0 Payment Integrity Guard Migration
-- Ensures pending/failed Razorpay attempts never become confirmed ('new') orders,
-- provides cross-instance webhook idempotency, and safe failure recording.
-- ============================================================================

-- 1. Expand orders_order_status_check to allow 'pending_payment' and 'payment_failed'
ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_order_status_check;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_order_status_check
  CHECK (order_status = ANY (ARRAY[
    'pending_payment'::text,
    'payment_failed'::text,
    'new'::text,
    'pending'::text,
    'processing'::text,
    'curing'::text,
    'packed'::text,
    'shipped'::text,
    'delivered'::text,
    'cancelled'::text,
    'refunded'::text
  ]));

-- 2. Cross-instance webhook deduplication ledger
CREATE TABLE IF NOT EXISTS public.processed_webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.processed_webhook_events ENABLE ROW LEVEL SECURITY;

-- 3. Safe RPC to record a failed Razorpay payment attempt without ever overwriting a paid order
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
  WHERE (p_order_number IS NOT NULL AND order_number = p_order_number)
     OR (p_razorpay_order_id IS NOT NULL AND (
          tracking_number = p_razorpay_order_id
          OR notes LIKE '%RZP:' || p_razorpay_order_id || '%'
        ))
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found', 'code', 'ORDER_NOT_FOUND');
  END IF;

  -- Never overwrite an already-paid order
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
