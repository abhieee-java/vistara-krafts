-- Fix: Skip regular product stock deduction for made-to-order Custom Order pieces
-- (custom_studio_pieces / studioRequestId) while keeping strict atomic stock deduction
-- for all regular catalogue products.

CREATE OR REPLACE FUNCTION public.reconcile_order_payment(
  p_order_number text DEFAULT NULL::text,
  p_payment_id text DEFAULT NULL::text,
  p_razorpay_order_id text DEFAULT NULL::text,
  p_amount numeric DEFAULT NULL::numeric,
  p_signature text DEFAULT ''::text,
  p_method text DEFAULT 'upi'::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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
  v_is_custom_mto BOOLEAN;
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

  -- Atomic stock deduction per regular catalogue item (skip made-to-order Custom Order pieces)
  IF jsonb_typeof(v_order.items) = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_order.items)
    LOOP
      v_pid := COALESCE(v_item->>'productId', v_item->>'id', '');
      v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::int, (v_item->>'qty')::int, 1));
      v_sku := COALESCE(v_item->>'sku', 'VK-STD');

      v_is_custom_mto := (
        (
          COALESCE(lower(v_item->>'isCustomOrder'), 'false') = 'true'
          OR v_pid LIKE 'csp_%'
        )
        AND EXISTS (
          SELECT 1 FROM public.custom_studio_pieces csp WHERE csp.id = v_pid
        )
      ) OR (
        COALESCE(v_item->'customDetails'->>'studioRequestId', '') <> ''
      );

      IF NOT v_is_custom_mto AND v_pid <> '' AND EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'deduct_product_stock_atomic') THEN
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
$function$;
