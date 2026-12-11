-- ============================================================================
-- Vistāra Krafts — Custom Studio v2 Pricing, Quoting & Checkout Order Link
-- ============================================================================

-- 1. Studio Pieces: Admin-editable base/starting price & price label
ALTER TABLE public.custom_studio_pieces
  ADD COLUMN IF NOT EXISTS base_price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS price_label TEXT NOT NULL DEFAULT 'Quote on review';

-- 2. Studio Requests: Address/PIN, Admin Quote Price/Notes, and Linked Order
ALTER TABLE public.custom_studio_requests
  ADD COLUMN IF NOT EXISTS shipping_address TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS pincode TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS quoted_price NUMERIC(10, 2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS quote_note TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS quoted_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS order_id TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS order_number TEXT DEFAULT NULL;

-- Expand allowed status values to include 'booked' after verified payment
ALTER TABLE public.custom_studio_requests
  DROP CONSTRAINT IF EXISTS custom_studio_requests_status_check;

ALTER TABLE public.custom_studio_requests
  ADD CONSTRAINT custom_studio_requests_status_check
  CHECK (status IN ('new', 'reviewed', 'quoted', 'booked', 'archived'));

-- 3. Orders table reference back to custom_studio_requests
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS custom_studio_request_id TEXT DEFAULT NULL;

-- 4. Update admin_upsert_studio_piece RPC to persist basePrice & priceLabel
CREATE OR REPLACE FUNCTION public.admin_upsert_studio_piece(p_piece JSONB, p_token TEXT DEFAULT '')
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_id TEXT := COALESCE(NULLIF(btrim(p_piece->>'id'), ''), 'csp_' || substr(md5(random()::text || clock_timestamp()::text), 1, 12));
  v_row public.custom_studio_pieces%ROWTYPE;
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.';
  END IF;

  INSERT INTO public.custom_studio_pieces (
    id, title, category, short_description, photos, status, spec_fields, sort_order, base_price, price_label
  ) VALUES (
    v_id,
    COALESCE(NULLIF(btrim(p_piece->>'title'), ''), 'Untitled Piece'),
    COALESCE(NULLIF(btrim(p_piece->>'category'), ''), 'Varmala Frames'),
    COALESCE(p_piece->>'shortDescription', p_piece->>'short_description', ''),
    COALESCE(p_piece->'photos', '[]'::jsonb),
    CASE WHEN (p_piece->>'status') = 'published' THEN 'published' ELSE 'draft' END,
    COALESCE(p_piece->'specFields', p_piece->'spec_fields', '[]'::jsonb),
    COALESCE((p_piece->>'sortOrder')::integer, (p_piece->>'sort_order')::integer, 0),
    GREATEST(0, COALESCE((p_piece->>'basePrice')::numeric, (p_piece->>'base_price')::numeric, 0)),
    COALESCE(NULLIF(btrim(p_piece->>'priceLabel'), ''), NULLIF(btrim(p_piece->>'price_label'), ''), 'Quote on review')
  )
  ON CONFLICT (id) DO UPDATE SET
    title = EXCLUDED.title,
    category = EXCLUDED.category,
    short_description = EXCLUDED.short_description,
    photos = EXCLUDED.photos,
    status = EXCLUDED.status,
    spec_fields = EXCLUDED.spec_fields,
    sort_order = EXCLUDED.sort_order,
    base_price = EXCLUDED.base_price,
    price_label = EXCLUDED.price_label,
    updated_at = timezone('utc'::text, now())
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$$;
