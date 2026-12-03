-- ============================================================================
-- Vistāra Krafts — Product Reviews System (Component 2)
-- Server-authoritative verified purchase check, duplicate prevention,
-- optional tags & photos, and zero private profile exposure.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.product_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id TEXT NOT NULL,
  user_id UUID NOT NULL,
  author_name TEXT NOT NULL,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  tags TEXT[] NOT NULL DEFAULT '{}',
  review_text TEXT NOT NULL,
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  verified_purchase BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT uq_product_reviews_user_product UNIQUE (product_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_product_reviews_product_id ON public.product_reviews(product_id, created_at DESC);

ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read product reviews" ON public.product_reviews;
CREATE POLICY "Public can read product reviews"
  ON public.product_reviews
  FOR SELECT
  USING (true);

CREATE OR REPLACE FUNCTION public.submit_product_review(
  p_product_id TEXT,
  p_rating INT,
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
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'AUTH_REQUIRED',
      'error', 'Please sign in to submit a review.'
    );
  END IF;

  IF p_product_id IS NULL OR TRIM(p_product_id) = '' THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_PRODUCT', 'error', 'Invalid product.');
  END IF;

  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_RATING', 'error', 'Select a rating from 1 to 5 stars.');
  END IF;

  v_clean_text := TRIM(COALESCE(p_review_text, ''));
  IF LENGTH(v_clean_text) < 3 THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_REVIEW', 'error', 'Please share a few words about your experience.');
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

  -- Server-authoritative verified purchase check against paid orders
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

  v_photos := CASE
    WHEN p_photos IS NOT NULL AND jsonb_typeof(p_photos) = 'array' THEN p_photos
    ELSE '[]'::jsonb
  END;

  INSERT INTO public.product_reviews (
    product_id, user_id, author_name, rating, tags, review_text, photos, verified_purchase
  ) VALUES (
    TRIM(p_product_id),
    v_uid,
    LEFT(COALESCE(v_author, 'Customer'), 60),
    p_rating,
    COALESCE(p_tags, '{}'),
    LEFT(v_clean_text, 2000),
    v_photos,
    v_verified
  )
  RETURNING id, created_at INTO v_review_id, v_created_at;

  RETURN jsonb_build_object(
    'success', true,
    'review', jsonb_build_object(
      'id', v_review_id,
      'productId', TRIM(p_product_id),
      'author', LEFT(COALESCE(v_author, 'Customer'), 60),
      'rating', p_rating,
      'tags', COALESCE(p_tags, '{}'),
      'text', LEFT(v_clean_text, 2000),
      'photos', v_photos,
      'verified', v_verified,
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
