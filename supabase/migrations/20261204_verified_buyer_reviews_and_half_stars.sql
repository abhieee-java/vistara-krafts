-- ============================================================================
-- Vistāra Krafts — Enforce Verified-Buyer-Only Reviews & Half-Star Ratings
-- ============================================================================

ALTER TABLE public.product_reviews ADD COLUMN IF NOT EXISTS rating_exact NUMERIC(2,1);

CREATE OR REPLACE FUNCTION public.check_verified_purchase(p_product_id TEXT)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $function$
DECLARE
  v_uid UUID;
  v_email TEXT;
  v_verified BOOLEAN := false;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('authenticated', false, 'verified', false);
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;

  SELECT EXISTS (
    SELECT 1
    FROM public.orders o
    WHERE o.payment_status = 'paid'
      AND o.order_status NOT IN ('cancelled', 'refunded', 'payment_failed', 'pending_payment')
      AND (
        o.user_id = v_uid
        OR (v_email IS NOT NULL AND LOWER(o.customer_email) = LOWER(v_email))
      )
      AND o.items IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM jsonb_array_elements(o.items) AS item
        WHERE COALESCE(item->>'productId', item->>'id', item->>'product_id') = TRIM(COALESCE(p_product_id, ''))
      )
  ) INTO v_verified;

  RETURN jsonb_build_object('authenticated', true, 'verified', v_verified);
END;
$function$;

CREATE OR REPLACE FUNCTION public.submit_verified_product_review(
  p_product_id TEXT,
  p_rating NUMERIC,
  p_tags TEXT[] DEFAULT '{}',
  p_review_text TEXT DEFAULT '',
  p_photos JSONB DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $function$
DECLARE
  v_uid UUID;
  v_email TEXT;
  v_author TEXT;
  v_clean_text TEXT;
  v_verified BOOLEAN := false;
  v_review_id UUID;
  v_created_at TIMESTAMPTZ;
  v_photos JSONB;
  v_stored_rating INT;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'AUTH_REQUIRED',
      'error', 'Please sign in with your verified account to submit a review.'
    );
  END IF;

  IF p_product_id IS NULL OR TRIM(p_product_id) = '' THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_PRODUCT', 'error', 'Invalid product.');
  END IF;

  IF p_rating IS NULL OR p_rating < 0.5 OR p_rating > 5.0 OR (p_rating * 2) <> FLOOR(p_rating * 2) THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_RATING', 'error', 'Select a rating from 0.5 to 5 stars.');
  END IF;

  v_clean_text := TRIM(COALESCE(p_review_text, ''));
  v_photos := CASE
    WHEN p_photos IS NOT NULL AND jsonb_typeof(p_photos) = 'array' THEN p_photos
    ELSE '[]'::jsonb
  END;

  IF LENGTH(v_clean_text) < 3 AND COALESCE(array_length(p_tags, 1), 0) = 0 AND jsonb_array_length(v_photos) = 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_REVIEW', 'error', 'Please share a few words, select a highlight, or add a photo.');
  END IF;

  SELECT
    email,
    COALESCE(
      NULLIF(TRIM(raw_user_meta_data->>'full_name'), ''),
      NULLIF(TRIM(raw_user_meta_data->>'name'), ''),
      NULLIF(SPLIT_PART(COALESCE(email, ''), '@', 1), ''),
      'Verified Customer'
    )
  INTO v_email, v_author
  FROM auth.users
  WHERE id = v_uid;

  SELECT EXISTS (
    SELECT 1
    FROM public.orders o
    WHERE o.payment_status = 'paid'
      AND o.order_status NOT IN ('cancelled', 'refunded', 'payment_failed', 'pending_payment')
      AND (
        o.user_id = v_uid
        OR (v_email IS NOT NULL AND LOWER(o.customer_email) = LOWER(v_email))
      )
      AND o.items IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM jsonb_array_elements(o.items) AS item
        WHERE COALESCE(item->>'productId', item->>'id', item->>'product_id') = TRIM(p_product_id)
      )
  ) INTO v_verified;

  IF NOT v_verified THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'VERIFIED_PURCHASE_REQUIRED',
      'error', 'Only verified customers who purchased this product can leave a review.'
    );
  END IF;

  v_stored_rating := GREATEST(1, LEAST(5, ROUND(p_rating)::INT));

  INSERT INTO public.product_reviews (
    product_id, user_id, author_name, rating, rating_exact, tags, review_text, photos, verified_purchase
  ) VALUES (
    TRIM(p_product_id),
    v_uid,
    LEFT(COALESCE(v_author, 'Verified Customer'), 60),
    v_stored_rating,
    p_rating,
    COALESCE(p_tags, '{}'),
    LEFT(v_clean_text, 2000),
    v_photos,
    true
  )
  RETURNING id, created_at INTO v_review_id, v_created_at;

  RETURN jsonb_build_object(
    'success', true,
    'review', jsonb_build_object(
      'id', v_review_id,
      'productId', TRIM(p_product_id),
      'author', LEFT(COALESCE(v_author, 'Verified Customer'), 60),
      'rating', p_rating,
      'tags', COALESCE(p_tags, '{}'),
      'text', LEFT(v_clean_text, 2000),
      'photos', v_photos,
      'verified', true,
      'createdAt', v_created_at
    )
  );
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'DUPLICATE_REVIEW',
      'error', 'You have already submitted a review for this product.'
    );
END;
$function$;
