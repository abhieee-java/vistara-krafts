-- =========================================================================
-- Batch 1 (Part A): Token-checked SECURITY DEFINER RPCs for products, coupons, categories
-- Date: 2026-12-27
-- Reuses existing public._verify_studio_admin_token(p_token).
-- NOTE: Policies are dropped in Part B AFTER all live callers are migrated.
-- =========================================================================

-- 1. PRODUCTS
CREATE OR REPLACE FUNCTION public.admin_upsert_product(p_product jsonb, p_token text DEFAULT '')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_id text := btrim(COALESCE(p_product->>'id', ''));
  v_price numeric := COALESCE(NULLIF(p_product->>'price', '')::numeric, 0);
  v_compare numeric := COALESCE(NULLIF(p_product->>'compare_at_price', '')::numeric, v_price);
  v_cost numeric := COALESCE(NULLIF(p_product->>'cost_price', '')::numeric, 0);
  v_stock integer := COALESCE(NULLIF(p_product->>'stock', '')::integer, 0);
  v_discount integer := GREATEST(0, LEAST(100, COALESCE(NULLIF(p_product->>'discount', '')::integer, 0)));
  v_row public.products%ROWTYPE;
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.' USING ERRCODE = '42501';
  END IF;
  IF v_id = '' THEN
    RAISE EXCEPTION 'Product id is required.' USING ERRCODE = '22023';
  END IF;
  IF v_price < 0 OR v_compare < 0 OR v_cost < 0 OR v_stock < 0 THEN
    RAISE EXCEPTION 'Price, compare_at_price, cost_price, and stock must be non-negative.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.products (
    id, sku, name, short_name, subtitle, brand, category, subcategory, badge,
    price, compare_at_price, cost_price, discount, tax_rate, hsn_code,
    stock, low_stock_threshold, in_stock, status, featured, is_customizable,
    rating, reviews_count, image, gallery, variants, specs, colors, shapes, sizes,
    gender, gender_affinity, gifting_tags, description, is_active, updated_at
  ) VALUES (
    v_id,
    COALESCE(NULLIF(btrim(p_product->>'sku'), ''), v_id),
    COALESCE(p_product->>'name', ''),
    COALESCE(p_product->>'short_name', ''),
    COALESCE(p_product->>'subtitle', ''),
    COALESCE(p_product->>'brand', ''),
    COALESCE(p_product->>'category', 'casting'),
    COALESCE(p_product->>'subcategory', ''),
    COALESCE(p_product->>'badge', ''),
    v_price,
    v_compare,
    v_cost,
    v_discount,
    COALESCE(NULLIF(p_product->>'tax_rate', '')::numeric, 18),
    COALESCE(p_product->>'hsn_code', ''),
    v_stock,
    GREATEST(0, COALESCE(NULLIF(p_product->>'low_stock_threshold', '')::integer, 5)),
    COALESCE((p_product->>'in_stock')::boolean, v_stock > 0),
    COALESCE(NULLIF(p_product->>'status', ''), 'active'),
    COALESCE((p_product->>'featured')::boolean, false),
    COALESCE((p_product->>'is_customizable')::boolean, false),
    GREATEST(0, LEAST(5, COALESCE(NULLIF(p_product->>'rating', '')::numeric, 0))),
    GREATEST(0, COALESCE(NULLIF(p_product->>'reviews_count', '')::integer, 0)),
    COALESCE(p_product->>'image', ''),
    COALESCE(p_product->'gallery', '[]'::jsonb),
    COALESCE(p_product->'variants', '[]'::jsonb),
    COALESCE(p_product->'specs', '{}'::jsonb),
    COALESCE(p_product->'colors', '[]'::jsonb),
    COALESCE(p_product->'shapes', '[]'::jsonb),
    COALESCE(p_product->'sizes', '[]'::jsonb),
    COALESCE(NULLIF(p_product->>'gender', ''), 'all'),
    COALESCE(NULLIF(p_product->>'gender_affinity', ''), 'neutral'),
    COALESCE(p_product->'gifting_tags', '[]'::jsonb),
    COALESCE(p_product->>'description', ''),
    COALESCE((p_product->>'is_active')::boolean, true),
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    sku = EXCLUDED.sku,
    name = EXCLUDED.name,
    short_name = EXCLUDED.short_name,
    subtitle = EXCLUDED.subtitle,
    brand = EXCLUDED.brand,
    category = EXCLUDED.category,
    subcategory = EXCLUDED.subcategory,
    badge = EXCLUDED.badge,
    price = EXCLUDED.price,
    compare_at_price = EXCLUDED.compare_at_price,
    cost_price = EXCLUDED.cost_price,
    discount = EXCLUDED.discount,
    tax_rate = EXCLUDED.tax_rate,
    hsn_code = EXCLUDED.hsn_code,
    stock = EXCLUDED.stock,
    low_stock_threshold = EXCLUDED.low_stock_threshold,
    in_stock = EXCLUDED.in_stock,
    status = EXCLUDED.status,
    featured = EXCLUDED.featured,
    is_customizable = EXCLUDED.is_customizable,
    rating = EXCLUDED.rating,
    reviews_count = EXCLUDED.reviews_count,
    image = EXCLUDED.image,
    gallery = EXCLUDED.gallery,
    variants = EXCLUDED.variants,
    specs = EXCLUDED.specs,
    colors = EXCLUDED.colors,
    shapes = EXCLUDED.shapes,
    sizes = EXCLUDED.sizes,
    gender = EXCLUDED.gender,
    gender_affinity = EXCLUDED.gender_affinity,
    gifting_tags = EXCLUDED.gifting_tags,
    description = EXCLUDED.description,
    is_active = EXCLUDED.is_active,
    updated_at = now()
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_delete_product(p_id text, p_token text DEFAULT '')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_id text := btrim(COALESCE(p_id, ''));
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.' USING ERRCODE = '42501';
  END IF;
  IF v_id = '' THEN
    RAISE EXCEPTION 'Product id is required.' USING ERRCODE = '22023';
  END IF;
  BEGIN
    DELETE FROM public.products WHERE id = v_id;
    RETURN jsonb_build_object('deleted', true, 'archived', false, 'id', v_id);
  EXCEPTION WHEN foreign_key_violation THEN
    UPDATE public.products SET is_active = false, status = 'archived', updated_at = now() WHERE id = v_id;
    RETURN jsonb_build_object('deleted', false, 'archived', true, 'id', v_id);
  END;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_purge_archived_products(p_token text DEFAULT '')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_count integer := 0;
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.products p
  WHERE (p.is_active = false OR p.status = 'archived')
    AND NOT EXISTS (SELECT 1 FROM public.inventory_logs l WHERE l.product_id = p.id);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN jsonb_build_object('purged', v_count);
END;
$function$;

-- 2. COUPONS
CREATE OR REPLACE FUNCTION public.admin_upsert_coupon(p_coupon jsonb, p_token text DEFAULT '')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_code text := upper(btrim(COALESCE(p_coupon->>'code', '')));
  v_type text := CASE WHEN lower(COALESCE(p_coupon->>'discount_type', 'fixed')) = 'percentage' THEN 'percentage' ELSE 'fixed' END;
  v_val numeric := COALESCE(NULLIF(p_coupon->>'discount_value', '')::numeric, 0);
  v_min numeric := GREATEST(0, COALESCE(NULLIF(p_coupon->>'min_order_value', '')::numeric, 0));
  v_row public.coupons%ROWTYPE;
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.' USING ERRCODE = '42501';
  END IF;
  IF v_code = '' OR v_val <= 0 THEN
    RAISE EXCEPTION 'Valid coupon code and positive discount_value are required.' USING ERRCODE = '22023';
  END IF;
  IF v_type = 'percentage' AND v_val > 100 THEN
    RAISE EXCEPTION 'Percentage discount cannot exceed 100.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.coupons (
    code, discount_type, discount_value, min_order_value, max_discount_value,
    usage_limit, usage_count, is_active, show_in_storefront, expires_at
  ) VALUES (
    v_code,
    v_type,
    v_val,
    v_min,
    NULLIF(p_coupon->>'max_discount_value', '')::numeric,
    GREATEST(1, COALESCE(NULLIF(p_coupon->>'usage_limit', '')::integer, 1000)),
    GREATEST(0, COALESCE(NULLIF(p_coupon->>'usage_count', '')::integer, 0)),
    COALESCE((p_coupon->>'is_active')::boolean, true),
    COALESCE((p_coupon->>'show_in_storefront')::boolean, true),
    NULLIF(p_coupon->>'expires_at', '')::timestamptz
  )
  ON CONFLICT (code) DO UPDATE SET
    discount_type = EXCLUDED.discount_type,
    discount_value = EXCLUDED.discount_value,
    min_order_value = EXCLUDED.min_order_value,
    max_discount_value = EXCLUDED.max_discount_value,
    usage_limit = EXCLUDED.usage_limit,
    usage_count = EXCLUDED.usage_count,
    is_active = EXCLUDED.is_active,
    show_in_storefront = EXCLUDED.show_in_storefront,
    expires_at = EXCLUDED.expires_at
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_toggle_coupon(p_code text, p_is_active boolean, p_token text DEFAULT '')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_code text := upper(btrim(COALESCE(p_code, '')));
  v_row public.coupons%ROWTYPE;
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.coupons SET is_active = COALESCE(p_is_active, false) WHERE code = v_code RETURNING * INTO v_row;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Coupon not found.' USING ERRCODE = 'P0002';
  END IF;
  RETURN to_jsonb(v_row);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_delete_coupon(p_code text, p_token text DEFAULT '')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_code text := upper(btrim(COALESCE(p_code, '')));
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.coupons WHERE code = v_code;
  RETURN jsonb_build_object('deleted', true, 'code', v_code);
END;
$function$;

-- 3. CATEGORIES
CREATE OR REPLACE FUNCTION public.admin_upsert_category(p_category jsonb, p_token text DEFAULT '')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_id text := btrim(COALESCE(p_category->>'id', ''));
  v_slug text := btrim(COALESCE(p_category->>'slug', v_id));
  v_row public.categories%ROWTYPE;
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.' USING ERRCODE = '42501';
  END IF;
  IF v_id = '' THEN
    RAISE EXCEPTION 'Category id is required.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.categories (id, slug, name, description, icon, display_order, is_active)
  VALUES (
    v_id,
    v_slug,
    COALESCE(p_category->>'name', v_id),
    COALESCE(p_category->>'description', ''),
    COALESCE(p_category->>'icon', ''),
    COALESCE(NULLIF(p_category->>'display_order', '')::integer, 0),
    COALESCE((p_category->>'is_active')::boolean, true)
  )
  ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    icon = EXCLUDED.icon,
    display_order = EXCLUDED.display_order,
    is_active = EXCLUDED.is_active
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_delete_category(p_id text, p_token text DEFAULT '')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.categories WHERE id = btrim(COALESCE(p_id, ''));
  RETURN jsonb_build_object('deleted', true, 'id', btrim(COALESCE(p_id, '')));
END;
$function$;

-- Grants (all functions verify p_token inside body!)
REVOKE ALL ON FUNCTION public.admin_upsert_product(jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_delete_product(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_purge_archived_products(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_upsert_coupon(jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_toggle_coupon(text, boolean, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_delete_coupon(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_upsert_category(jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_delete_category(text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.admin_upsert_product(jsonb, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_delete_product(text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_purge_archived_products(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_upsert_coupon(jsonb, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_toggle_coupon(text, boolean, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_delete_coupon(text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_upsert_category(jsonb, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_delete_category(text, text) TO anon, authenticated, service_role;
