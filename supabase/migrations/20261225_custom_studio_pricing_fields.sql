-- Migration: Add optional MRP (regular_price), optional badge, bulk-discount toggle, and empty-safe price_label
-- to public.custom_studio_pieces and public.admin_upsert_studio_piece.

ALTER TABLE public.custom_studio_pieces
  ADD COLUMN IF NOT EXISTS regular_price numeric DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS badge text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS enable_bulk_discount boolean NOT NULL DEFAULT false;

ALTER TABLE public.custom_studio_pieces
  ALTER COLUMN price_label SET DEFAULT '';

CREATE OR REPLACE FUNCTION public.admin_upsert_studio_piece(p_piece jsonb, p_token text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id TEXT := COALESCE(NULLIF(btrim(p_piece->>'id'), ''), 'csp_' || substr(md5(random()::text || clock_timestamp()::text), 1, 12));
  v_row public.custom_studio_pieces%ROWTYPE;
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.';
  END IF;

  INSERT INTO public.custom_studio_pieces (
    id,
    title,
    category,
    short_description,
    photos,
    status,
    spec_fields,
    sort_order,
    base_price,
    regular_price,
    badge,
    price_label,
    enable_bulk_discount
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
    NULLIF(GREATEST(0, COALESCE(NULLIF(btrim(COALESCE(p_piece->>'regularPrice', p_piece->>'regular_price', '')), '')::numeric, 0)), 0),
    COALESCE(btrim(COALESCE(p_piece->>'badge', '')), ''),
    COALESCE(btrim(COALESCE(p_piece->>'priceLabel', p_piece->>'price_label', '')), ''),
    COALESCE((p_piece->>'enableBulkDiscount')::boolean, (p_piece->>'enable_bulk_discount')::boolean, false)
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
    regular_price = EXCLUDED.regular_price,
    badge = EXCLUDED.badge,
    price_label = EXCLUDED.price_label,
    enable_bulk_discount = EXCLUDED.enable_bulk_discount,
    updated_at = timezone('utc'::text, now())
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$function$;
