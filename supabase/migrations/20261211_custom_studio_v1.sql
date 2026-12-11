-- ============================================================================
-- Vistāra Krafts — Custom Studio v1 Schema, Permissions & RPCs
-- Strictly isolated from regular public.products catalogue and booked orders.
-- ============================================================================

-- 1. Studio Pieces Table (Admin Products -> Custom Studio tab)
CREATE TABLE IF NOT EXISTS public.custom_studio_pieces (
  id TEXT PRIMARY KEY DEFAULT ('csp_' || substr(md5(random()::text || clock_timestamp()::text), 1, 12)),
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Varmala Frames',
  short_description TEXT NOT NULL DEFAULT '',
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  spec_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_custom_studio_pieces_status
  ON public.custom_studio_pieces (status, sort_order ASC, created_at DESC);

DROP TRIGGER IF EXISTS on_custom_studio_pieces_updated ON public.custom_studio_pieces;
CREATE TRIGGER on_custom_studio_pieces_updated
  BEFORE UPDATE ON public.custom_studio_pieces
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.custom_studio_pieces ENABLE ROW LEVEL SECURITY;

-- Public/storefront may ONLY read published studio pieces (drafts stay hidden)
DROP POLICY IF EXISTS "Public view published studio pieces" ON public.custom_studio_pieces;
CREATE POLICY "Public view published studio pieces" ON public.custom_studio_pieces
  FOR SELECT USING (status = 'published' OR public.is_admin());

DROP POLICY IF EXISTS "Admin manage studio pieces" ON public.custom_studio_pieces;
CREATE POLICY "Admin manage studio pieces" ON public.custom_studio_pieces
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 2. Custom Studio Requests / Enquiries Table (Reviewed before quoting)
CREATE SEQUENCE IF NOT EXISTS public.vk_studio_req_seq START WITH 1001 INCREMENT BY 1;

CREATE OR REPLACE FUNCTION public.generate_vk_studio_request_number()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_seq BIGINT;
  v_year TEXT;
BEGIN
  v_seq := nextval('public.vk_studio_req_seq');
  v_year := to_char(timezone('Asia/Kolkata', now()), 'YYYY');
  RETURN 'REQ-' || v_year || '-' || lpad(v_seq::text, 5, '0');
END;
$$;

CREATE TABLE IF NOT EXISTS public.custom_studio_requests (
  id TEXT PRIMARY KEY DEFAULT ('csr_' || substr(md5(random()::text || clock_timestamp()::text), 1, 14)),
  request_number TEXT NOT NULL UNIQUE DEFAULT public.generate_vk_studio_request_number(),
  idempotency_key TEXT DEFAULT NULL,
  request_type TEXT NOT NULL DEFAULT 'piece' CHECK (request_type IN ('piece', 'general')),
  piece_id TEXT DEFAULT NULL,
  piece_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL,
  configured_values JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  reference_photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'quoted', 'archived')),
  user_id UUID DEFAULT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_custom_studio_requests_idempotency
  ON public.custom_studio_requests (idempotency_key)
  WHERE idempotency_key IS NOT NULL AND btrim(idempotency_key) <> '';

CREATE INDEX IF NOT EXISTS idx_custom_studio_requests_status_created
  ON public.custom_studio_requests (status, created_at DESC);

DROP TRIGGER IF EXISTS on_custom_studio_requests_updated ON public.custom_studio_requests;
CREATE TRIGGER on_custom_studio_requests_updated
  BEFORE UPDATE ON public.custom_studio_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.custom_studio_requests ENABLE ROW LEVEL SECURITY;

-- Protect request data: only the owning authenticated user or verified admin can read
DROP POLICY IF EXISTS "Owner or Admin read studio requests" ON public.custom_studio_requests;
CREATE POLICY "Owner or Admin read studio requests" ON public.custom_studio_requests
  FOR SELECT USING (public.is_admin() OR (auth.uid() IS NOT NULL AND user_id = auth.uid()));

DROP POLICY IF EXISTS "Admin update studio requests" ON public.custom_studio_requests;
CREATE POLICY "Admin update studio requests" ON public.custom_studio_requests
  FOR UPDATE USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 3. Admin Token Validation Helper for Studio RPCs
CREATE OR REPLACE FUNCTION public._verify_studio_admin_token(p_token TEXT DEFAULT '')
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_ok BOOLEAN := false;
BEGIN
  IF public.is_admin() THEN
    RETURN true;
  END IF;
  IF p_token IS NOT NULL AND btrim(p_token) <> '' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.admin_auth
      WHERE username = 'owner'
        AND session_token IS NOT NULL
        AND session_token = p_token
        AND (session_expires_at IS NULL OR session_expires_at > v_now)
    ) INTO v_ok;
  END IF;
  RETURN v_ok;
END;
$$;

-- 4. Admin RPCs (Protected by _verify_studio_admin_token)
CREATE OR REPLACE FUNCTION public.admin_get_studio_pieces(p_token TEXT DEFAULT '')
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_rows JSONB;
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.';
  END IF;
  SELECT COALESCE(jsonb_agg(to_jsonb(p.*) ORDER BY p.sort_order ASC, p.created_at DESC), '[]'::jsonb)
  INTO v_rows
  FROM public.custom_studio_pieces p;
  RETURN v_rows;
END;
$$;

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
    id, title, category, short_description, photos, status, spec_fields, sort_order
  ) VALUES (
    v_id,
    btrim(COALESCE(p_piece->>'title', 'Untitled Piece')),
    btrim(COALESCE(NULLIF(p_piece->>'category', ''), 'Varmala Frames')),
    COALESCE(p_piece->>'shortDescription', p_piece->>'short_description', ''),
    COALESCE(p_piece->'photos', '[]'::jsonb),
    CASE WHEN (p_piece->>'status') = 'published' THEN 'published' ELSE 'draft' END,
    COALESCE(p_piece->'specFields', p_piece->'spec_fields', '[]'::jsonb),
    COALESCE((p_piece->>'sortOrder')::int, (p_piece->>'sort_order')::int, 0)
  )
  ON CONFLICT (id) DO UPDATE SET
    title = EXCLUDED.title,
    category = EXCLUDED.category,
    short_description = EXCLUDED.short_description,
    photos = EXCLUDED.photos,
    status = EXCLUDED.status,
    spec_fields = EXCLUDED.spec_fields,
    sort_order = EXCLUDED.sort_order,
    updated_at = timezone('utc'::text, now())
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_get_studio_requests(p_token TEXT DEFAULT '')
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_rows JSONB;
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.';
  END IF;
  SELECT COALESCE(jsonb_agg(to_jsonb(r.*) ORDER BY r.created_at DESC), '[]'::jsonb)
  INTO v_rows
  FROM public.custom_studio_requests r;
  RETURN v_rows;
END;
$$;
