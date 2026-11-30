-- ============================================================================
-- Scalable Product Image Change Log & Delta Sync RPC (10,000+ Product Scale)
-- Tracks deleted/deactivated product images (once unused by any active product)
-- and same-URL replacements so devices reconcile in O(changes) without scanning
-- the entire catalogue or checking each photo individually.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.product_image_changes (
  id BIGSERIAL PRIMARY KEY,
  image_url TEXT NOT NULL,
  change_type TEXT NOT NULL CHECK (change_type IN ('deleted', 'replaced')),
  product_id TEXT,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_product_image_changes_changed_at
  ON public.product_image_changes (changed_at DESC);

CREATE INDEX IF NOT EXISTS idx_product_image_changes_url
  ON public.product_image_changes (image_url);

ALTER TABLE public.product_image_changes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read product image changes" ON public.product_image_changes;
CREATE POLICY "Public read product image changes"
  ON public.product_image_changes
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Extract deduplicated non-empty image URLs from a product row
CREATE OR REPLACE FUNCTION public.extract_product_image_urls(
  p_image TEXT,
  p_gallery JSONB,
  p_variants JSONB
)
RETURNS TEXT[]
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(array_agg(DISTINCT url), ARRAY[]::TEXT[])
  FROM (
    SELECT NULLIF(btrim(COALESCE(p_image, '')), '') AS url
    UNION ALL
    SELECT NULLIF(btrim(g.val), '') AS url
    FROM jsonb_array_elements_text(
      CASE WHEN jsonb_typeof(p_gallery) = 'array' THEN p_gallery ELSE '[]'::jsonb END
    ) AS g(val)
    UNION ALL
    SELECT NULLIF(btrim(v.item->>'image'), '') AS url
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(p_variants) = 'array' THEN p_variants ELSE '[]'::jsonb END
    ) AS v(item)
  ) urls
  WHERE url IS NOT NULL;
$$;

-- Confirm whether any active product still references an image URL
CREATE OR REPLACE FUNCTION public.is_product_image_in_use(
  p_url TEXT,
  p_exclude_product_id TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.products p
    WHERE p.is_active = true
      AND p.status = 'active'
      AND (p_exclude_product_id IS NULL OR p.id <> p_exclude_product_id)
      AND (
        p.image = p_url
        OR (jsonb_typeof(p.gallery) = 'array' AND p.gallery ? p_url)
        OR (
          jsonb_typeof(p.variants) = 'array'
          AND EXISTS (
            SELECT 1
            FROM jsonb_array_elements(p.variants) AS v(item)
            WHERE v.item->>'image' = p_url
          )
        )
      )
  );
$$;

-- Trigger to record deleted or unreferenced product images + bounded 90-day retention
CREATE OR REPLACE FUNCTION public.handle_product_image_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old_urls TEXT[];
  v_new_urls TEXT[];
  v_url TEXT;
  v_became_inactive BOOLEAN := false;
BEGIN
  v_old_urls := public.extract_product_image_urls(OLD.image, OLD.gallery, OLD.variants);

  IF TG_OP = 'DELETE' THEN
    v_became_inactive := true;
    v_new_urls := ARRAY[]::TEXT[];
  ELSE
    v_became_inactive := (OLD.is_active = true AND OLD.status = 'active')
      AND (NEW.is_active = false OR NEW.status <> 'active');
    v_new_urls := CASE
      WHEN v_became_inactive THEN ARRAY[]::TEXT[]
      ELSE public.extract_product_image_urls(NEW.image, NEW.gallery, NEW.variants)
    END;
  END IF;

  FOREACH v_url IN ARRAY v_old_urls LOOP
    IF NOT (v_url = ANY(v_new_urls)) THEN
      IF NOT public.is_product_image_in_use(v_url, OLD.id) THEN
        INSERT INTO public.product_image_changes (image_url, change_type, product_id)
        VALUES (v_url, 'deleted', OLD.id);
      END IF;
    END IF;
  END LOOP;

  -- Prune old change-log entries beyond 90 days to bound table size
  DELETE FROM public.product_image_changes
  WHERE changed_at < timezone('utc'::text, now()) - INTERVAL '90 days';

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS on_products_image_changes ON public.products;
CREATE TRIGGER on_products_image_changes
  AFTER UPDATE OR DELETE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_product_image_changes();

-- Admin RPC for recording same-URL image replacements (when storage object is overwritten in place)
CREATE OR REPLACE FUNCTION public.record_product_image_replacement(
  p_image_url TEXT,
  p_product_id TEXT DEFAULT NULL
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id BIGINT;
  v_clean_url TEXT := NULLIF(btrim(COALESCE(p_image_url, '')), '');
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin privileges required';
  END IF;
  IF v_clean_url IS NULL THEN
    RAISE EXCEPTION 'p_image_url must not be empty';
  END IF;

  INSERT INTO public.product_image_changes (image_url, change_type, product_id)
  VALUES (v_clean_url, 'replaced', p_product_id)
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

-- Public delta-sync RPC for storefront clients (O(changes) scaling)
CREATE OR REPLACE FUNCTION public.get_product_image_changes(
  p_since_id BIGINT DEFAULT NULL,
  p_limit INTEGER DEFAULT 500
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_earliest_id BIGINT;
  v_latest_id BIGINT;
  v_limit INTEGER := LEAST(GREATEST(COALESCE(p_limit, 500), 1), 1000);
  v_changes JSONB := '[]'::jsonb;
  v_count INTEGER := 0;
BEGIN
  SELECT MIN(id), MAX(id)
  INTO v_earliest_id, v_latest_id
  FROM public.product_image_changes;

  -- First visit (no cursor yet): return latest cursor with zero history download
  IF p_since_id IS NULL THEN
    RETURN jsonb_build_object(
      'latest_id', COALESCE(v_latest_id, 0),
      'earliest_id', COALESCE(v_earliest_id, 0),
      'truncated', false,
      'changes', '[]'::jsonb
    );
  END IF;

  -- Long absence beyond retention window: signal O(1) cache reset
  IF v_earliest_id IS NOT NULL AND p_since_id < (v_earliest_id - 1) THEN
    RETURN jsonb_build_object(
      'latest_id', COALESCE(v_latest_id, 0),
      'earliest_id', v_earliest_id,
      'truncated', true,
      'changes', '[]'::jsonb
    );
  END IF;

  SELECT
    COALESCE(jsonb_agg(sub.row_obj ORDER BY sub.id ASC), '[]'::jsonb),
    COUNT(*)
  INTO v_changes, v_count
  FROM (
    SELECT
      c.id,
      jsonb_build_object(
        'id', c.id,
        'image_url', c.image_url,
        'change_type', c.change_type,
        'changed_at', c.changed_at
      ) AS row_obj
    FROM public.product_image_changes c
    WHERE c.id > p_since_id
    ORDER BY c.id ASC
    LIMIT v_limit + 1
  ) sub;

  IF v_count > v_limit THEN
    RETURN jsonb_build_object(
      'latest_id', COALESCE(v_latest_id, 0),
      'earliest_id', COALESCE(v_earliest_id, 0),
      'truncated', true,
      'changes', '[]'::jsonb
    );
  END IF;

  RETURN jsonb_build_object(
    'latest_id', COALESCE(v_latest_id, p_since_id),
    'earliest_id', COALESCE(v_earliest_id, 0),
    'truncated', false,
    'changes', v_changes
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_product_image_changes(BIGINT, INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_product_image_replacement(TEXT, TEXT) TO authenticated;
