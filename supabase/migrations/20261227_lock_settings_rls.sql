-- =========================================================================
-- Migration: Lock down public.settings RLS & add admin_upsert_setting RPC
-- Date: 2026-12-27
-- Reuses existing public._verify_studio_admin_token(p_token) check.
-- =========================================================================

-- 1. Token-checked SECURITY DEFINER RPC for ALL admin writes to public.settings
CREATE OR REPLACE FUNCTION public.admin_upsert_setting(
  p_key text,
  p_value jsonb,
  p_description text DEFAULT NULL,
  p_token text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_key text := lower(btrim(COALESCE(p_key, '')));
  v_row public.settings%ROWTYPE;
BEGIN
  -- Strict admin session token verification (raises 42501 insufficient_privilege on invalid/expired/missing token)
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.'
      USING ERRCODE = '42501';
  END IF;

  -- Strict key format validation
  IF v_key = '' OR v_key !~ '^[a-z0-9_]{2,64}$' THEN
    RAISE EXCEPTION 'Invalid settings key format.'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.settings (key, value, description, updated_at)
  VALUES (v_key, COALESCE(p_value, '{}'::jsonb), COALESCE(p_description, ''), now())
  ON CONFLICT (key) DO UPDATE SET
    value = EXCLUDED.value,
    description = COALESCE(NULLIF(EXCLUDED.description, ''), public.settings.description),
    updated_at = now()
  RETURNING * INTO v_row;

  RETURN jsonb_build_object(
    'key', v_row.key,
    'value', v_row.value,
    'description', v_row.description,
    'updated_at', v_row.updated_at
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_upsert_setting(text, jsonb, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_upsert_setting(text, jsonb, text, text) TO anon, authenticated, service_role;

-- 2. Lock down public.settings table privileges & RLS policies
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.settings FROM anon, authenticated;
GRANT SELECT ON TABLE public.settings TO anon, authenticated;

-- Drop any permissive FOR ALL / write / broad SELECT policies
DROP POLICY IF EXISTS "Admin manage settings" ON public.settings;
DROP POLICY IF EXISTS "Allow manage settings" ON public.settings;
DROP POLICY IF EXISTS "Allow all write on settings" ON public.settings;
DROP POLICY IF EXISTS "Public view settings" ON public.settings;
DROP POLICY IF EXISTS "Allow read settings" ON public.settings;
DROP POLICY IF EXISTS "Allow public read on settings" ON public.settings;
DROP POLICY IF EXISTS "Public read allowlisted settings" ON public.settings;

-- SELECT-only policy restricted to explicitly public storefront setting keys
CREATE POLICY "Public read allowlisted settings"
  ON public.settings
  FOR SELECT
  TO anon, authenticated
  USING (
    key IN (
      'announcement_bar',
      'hero_carousel',
      'store_info',
      'shipping',
      'storefront_sections',
      'store_published_version',
      'custom_studio_pieces_v1'
    )
  );
