-- =========================================================================
-- Batch 2 (Part A): Token-checked SECURITY DEFINER RPCs for inventory_logs, custom_mockups, dpdp_grievances
-- Date: 2026-12-27
-- =========================================================================

-- 1. INVENTORY LOGS
CREATE OR REPLACE FUNCTION public.admin_list_inventory_logs(p_limit integer DEFAULT 100, p_token text DEFAULT '')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_limit integer := GREATEST(1, LEAST(500, COALESCE(p_limit, 100)));
  v_rows jsonb;
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.' USING ERRCODE = '42501';
  END IF;
  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_rows
  FROM (
    SELECT id, product_id, sku, change, previous_stock, new_stock, reason, notes, created_by, created_at
    FROM public.inventory_logs
    ORDER BY created_at DESC
    LIMIT v_limit
  ) t;
  RETURN v_rows;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_add_inventory_log(p_entry jsonb, p_token text DEFAULT '')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_reason text := upper(btrim(COALESCE(p_entry->>'reason', 'MANUAL_ADJUSTMENT')));
  v_row public.inventory_logs%ROWTYPE;
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.' USING ERRCODE = '42501';
  END IF;
  IF v_reason NOT IN ('RESTOCK', 'SALE', 'DAMAGE', 'AUDIT', 'RETURN', 'MANUAL_ADJUSTMENT') THEN
    v_reason := 'MANUAL_ADJUSTMENT';
  END IF;
  INSERT INTO public.inventory_logs (product_id, sku, change, previous_stock, new_stock, reason, notes, created_by)
  VALUES (
    btrim(COALESCE(p_entry->>'product_id', '')),
    COALESCE(p_entry->>'sku', ''),
    COALESCE(NULLIF(p_entry->>'change', '')::integer, 0),
    COALESCE(NULLIF(p_entry->>'previous_stock', '')::integer, 0),
    COALESCE(NULLIF(p_entry->>'new_stock', '')::integer, 0),
    v_reason,
    left(COALESCE(p_entry->>'notes', ''), 500),
    left(COALESCE(p_entry->>'created_by', 'Store Owner'), 120)
  )
  RETURNING * INTO v_row;
  RETURN to_jsonb(v_row);
END;
$function$;

-- 2. DPDP GRIEVANCES (Admin read/update + validated customer INSERT-only submit)
CREATE OR REPLACE FUNCTION public.admin_list_dpdp_grievances(p_token text DEFAULT '')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_rows jsonb;
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.' USING ERRCODE = '42501';
  END IF;
  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_rows
  FROM (
    SELECT id, ticket_id, request_type, full_name, email, mobile, order_id, details,
           status, sla_deadline, resolution_notes, resolved_at, created_at, updated_at
    FROM public.dpdp_grievances
    ORDER BY created_at DESC
    LIMIT 500
  ) t;
  RETURN v_rows;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_update_dpdp_grievance(
  p_ticket_id text,
  p_status text,
  p_resolution_notes text DEFAULT '',
  p_token text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_status text := lower(btrim(COALESCE(p_status, 'open')));
  v_row public.dpdp_grievances%ROWTYPE;
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.' USING ERRCODE = '42501';
  END IF;
  IF v_status NOT IN ('open', 'in_progress', 'resolved') THEN
    RAISE EXCEPTION 'Invalid grievance status.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.dpdp_grievances
  SET status = v_status,
      resolution_notes = left(COALESCE(p_resolution_notes, ''), 2000),
      resolved_at = CASE WHEN v_status = 'resolved' THEN now() ELSE NULL END,
      updated_at = now()
  WHERE ticket_id = btrim(COALESCE(p_ticket_id, ''))
  RETURNING * INTO v_row;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Grievance ticket not found.' USING ERRCODE = 'P0002';
  END IF;
  RETURN to_jsonb(v_row);
END;
$function$;

CREATE OR REPLACE FUNCTION public.submit_dpdp_grievance(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_ticket_id text := left(btrim(COALESCE(p_payload->>'ticket_id', '')), 64);
  v_email text := left(lower(btrim(COALESCE(p_payload->>'email', ''))), 160);
  v_details text := left(btrim(COALESCE(p_payload->>'details', '')), 3000);
  v_recent_count integer := 0;
  v_row public.dpdp_grievances%ROWTYPE;
BEGIN
  IF v_ticket_id = '' THEN
    v_ticket_id := 'DPDP-' || substr(md5(random()::text || clock_timestamp()::text), 1, 8);
  END IF;
  IF v_email = '' OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'A valid email address is required.' USING ERRCODE = '22023';
  END IF;
  IF length(v_details) < 5 THEN
    RAISE EXCEPTION 'Please describe your request.' USING ERRCODE = '22023';
  END IF;

  -- Basic abuse protection: max 5 grievances per email per hour
  SELECT count(*)::integer INTO v_recent_count
  FROM public.dpdp_grievances
  WHERE email = v_email AND created_at > now() - interval '1 hour';
  IF v_recent_count >= 5 THEN
    RAISE EXCEPTION 'Too many requests. Please try again later.' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.dpdp_grievances (
    ticket_id, request_type, full_name, email, mobile, order_id, details,
    status, sla_deadline, resolution_notes, created_at, updated_at
  ) VALUES (
    v_ticket_id,
    left(btrim(COALESCE(p_payload->>'request_type', 'Grievance Redressal')), 80),
    left(btrim(COALESCE(p_payload->>'full_name', 'Patron')), 120),
    v_email,
    left(btrim(COALESCE(p_payload->>'mobile', '')), 20),
    left(btrim(COALESCE(p_payload->>'order_id', '')), 64),
    v_details,
    'open',
    COALESCE(NULLIF(p_payload->>'sla_deadline', '')::timestamptz, now() + interval '7 days'),
    '',
    now(),
    now()
  )
  RETURNING * INTO v_row;

  RETURN jsonb_build_object('ticket_id', v_row.ticket_id, 'status', v_row.status, 'created_at', v_row.created_at);
END;
$function$;

-- 3. CUSTOM MOCKUPS (Admin management)
CREATE OR REPLACE FUNCTION public.admin_upsert_custom_mockup(p_mockup jsonb, p_token text DEFAULT '')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_id uuid := NULLIF(p_mockup->>'id', '')::uuid;
  v_status text := lower(btrim(COALESCE(p_mockup->>'status', 'submitted')));
  v_row public.custom_mockups%ROWTYPE;
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.' USING ERRCODE = '42501';
  END IF;
  IF v_status NOT IN ('submitted', 'in_review', 'mockup_generated', 'approved', 'in_production', 'completed', 'rejected') THEN
    v_status := 'submitted';
  END IF;
  IF v_id IS NULL THEN
    INSERT INTO public.custom_mockups (customer_name, email, phone, preservation_type, mould_shape, dimensions, notes, status, photos)
    VALUES (
      left(COALESCE(p_mockup->>'customer_name', ''), 120),
      left(COALESCE(p_mockup->>'email', ''), 160),
      left(COALESCE(p_mockup->>'phone', ''), 30),
      left(COALESCE(p_mockup->>'preservation_type', ''), 80),
      left(COALESCE(p_mockup->>'mould_shape', ''), 80),
      left(COALESCE(p_mockup->>'dimensions', ''), 80),
      left(COALESCE(p_mockup->>'notes', ''), 2000),
      v_status,
      COALESCE(p_mockup->'photos', '[]'::jsonb)
    )
    RETURNING * INTO v_row;
  ELSE
    UPDATE public.custom_mockups
    SET status = v_status,
        notes = COALESCE(p_mockup->>'notes', notes),
        photos = COALESCE(p_mockup->'photos', photos),
        updated_at = now()
    WHERE id = v_id
    RETURNING * INTO v_row;
  END IF;
  RETURN to_jsonb(v_row);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_delete_custom_mockup(p_id uuid, p_token text DEFAULT '')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
BEGIN
  IF NOT public._verify_studio_admin_token(p_token) THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.custom_mockups WHERE id = p_id;
  RETURN jsonb_build_object('deleted', true, 'id', p_id);
END;
$function$;

-- Grants
REVOKE ALL ON FUNCTION public.admin_list_inventory_logs(integer, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_add_inventory_log(jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_list_dpdp_grievances(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_update_dpdp_grievance(text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_dpdp_grievance(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_upsert_custom_mockup(jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_delete_custom_mockup(uuid, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.admin_list_inventory_logs(integer, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_add_inventory_log(jsonb, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_list_dpdp_grievances(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_update_dpdp_grievance(text, text, text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_dpdp_grievance(jsonb) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_upsert_custom_mockup(jsonb, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_delete_custom_mockup(uuid, text) TO anon, authenticated, service_role;
