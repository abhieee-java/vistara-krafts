-- ============================================================================
-- VISTĀRA KRAFTS — AUTOMATED 90-DAY ACCOUNT DELETION & RECOVERY SYSTEM
-- Server-authoritative countdown, pg_cron permanent erasure, retry backoff,
-- Resend email notifications via pg_net, and DPDP Grievance integration.
-- ============================================================================

-- 1. Extend profiles with server-controlled deletion state
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS deletion_status TEXT NOT NULL DEFAULT 'active'
    CHECK (deletion_status IN ('active', 'pending_deletion', 'deleted')),
  ADD COLUMN IF NOT EXISTS scheduled_deletion_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_profiles_deletion_status
  ON public.profiles (deletion_status)
  WHERE deletion_status <> 'active';

-- 2. Account Deletion Requests table (NO ON DELETE CASCADE so anonymized audit remains after erasure)
CREATE TABLE IF NOT EXISTS public.account_deletion_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending_deletion'
    CHECK (status IN ('pending_deletion', 'restored', 'completed', 'failed')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  scheduled_deletion_at TIMESTAMPTZ NOT NULL DEFAULT (timezone('utc'::text, now()) + interval '90 days'),
  restored_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  support_contact_status TEXT NOT NULL DEFAULT 'pending_outreach'
    CHECK (support_contact_status IN ('pending_outreach', 'contacted', 'no_response', 'resolved')),
  support_notes TEXT NOT NULL DEFAULT '',
  grievance_ticket_id TEXT DEFAULT '',
  retry_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  next_retry_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Prevent duplicate active deletion schedules for the same user
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_account_deletion
  ON public.account_deletion_requests (user_id)
  WHERE status = 'pending_deletion' AND user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_account_deletion_due
  ON public.account_deletion_requests (status, scheduled_deletion_at, next_retry_at)
  WHERE status IN ('pending_deletion', 'failed');

ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;

-- Customers can ONLY view their own deletion status; all mutations go through SECURITY DEFINER RPCs
DROP POLICY IF EXISTS "Users can view own deletion requests" ON public.account_deletion_requests;
CREATE POLICY "Users can view own deletion requests"
  ON public.account_deletion_requests
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 3. Non-blocking Resend email helper via pg_net using admin_security_config
CREATE OR REPLACE FUNCTION public.send_lifecycle_email_async(
  p_to TEXT,
  p_subject TEXT,
  p_html TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, net
AS $$
DECLARE
  v_cfg RECORD;
BEGIN
  IF p_to IS NULL OR btrim(p_to) = '' OR p_to LIKE '%@redacted.local' THEN
    RETURN;
  END IF;

  SELECT resend_api_key, from_email INTO v_cfg
  FROM public.admin_security_config
  WHERE id = 1;

  IF NOT FOUND OR v_cfg.resend_api_key IS NULL OR btrim(v_cfg.resend_api_key) = '' THEN
    RETURN;
  END IF;

  PERFORM net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_cfg.resend_api_key,
      'Content-Type', 'application/json'
    ),
    body := jsonb_build_object(
      'from', COALESCE(NULLIF(btrim(v_cfg.from_email), ''), 'Vistāra Krafts <support@vistarakrafts.com>'),
      'to', jsonb_build_array(p_to),
      'subject', p_subject,
      'html', p_html
    )
  );
EXCEPTION WHEN OTHERS THEN
  -- Never block deletion/restoration state transitions on transient email errors
  NULL;
END;
$$;

-- 4. Customer RPC: Request Account Deletion (idempotent, server-clock 90-day grace period)
CREATE OR REPLACE FUNCTION public.request_account_deletion()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_sched TIMESTAMPTZ := v_now + interval '90 days';
  v_existing RECORD;
  v_profile RECORD;
  v_auth_user RECORD;
  v_email TEXT;
  v_name TEXT;
  v_phone TEXT;
  v_ticket_id TEXT;
  v_req_id UUID;
  v_admin_email TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to request account deletion.';
  END IF;

  -- Lock any existing active request to prevent duplicates / race conditions
  SELECT * INTO v_existing
  FROM public.account_deletion_requests
  WHERE user_id = v_uid AND status = 'pending_deletion'
  FOR UPDATE;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'success', true,
      'already_scheduled', true,
      'request_id', v_existing.id,
      'ticket_id', v_existing.grievance_ticket_id,
      'status', v_existing.status,
      'requested_at', v_existing.requested_at,
      'scheduled_deletion_at', v_existing.scheduled_deletion_at,
      'server_now', v_now,
      'remaining_days', GREATEST(0, CEIL(EXTRACT(EPOCH FROM (v_existing.scheduled_deletion_at - v_now)) / 86400.0))::INTEGER
    );
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid FOR UPDATE;
  SELECT email, raw_user_meta_data INTO v_auth_user FROM auth.users WHERE id = v_uid;

  v_email := COALESCE(NULLIF(btrim(v_profile.email), ''), v_auth_user.email, '');
  v_name := COALESCE(
    NULLIF(btrim(v_profile.full_name), ''),
    NULLIF(btrim(v_auth_user.raw_user_meta_data->>'full_name'), ''),
    NULLIF(btrim(v_auth_user.raw_user_meta_data->>'name'), ''),
    'Vistāra Krafts Customer'
  );
  v_phone := COALESCE(v_profile.phone, '');

  v_ticket_id := 'DEL-' || upper(substr(md5(v_uid::text || v_now::text), 1, 8));

  INSERT INTO public.account_deletion_requests (
    user_id, email, full_name, phone, status, requested_at, scheduled_deletion_at,
    support_contact_status, grievance_ticket_id
  )
  VALUES (
    v_uid, v_email, v_name, v_phone, 'pending_deletion', v_now, v_sched,
    'pending_outreach', v_ticket_id
  )
  RETURNING id INTO v_req_id;

  -- Update profile state
  IF FOUND AND EXISTS (SELECT 1 FROM public.profiles WHERE id = v_uid) THEN
    UPDATE public.profiles
    SET deletion_status = 'pending_deletion',
        scheduled_deletion_at = v_sched,
        updated_at = v_now
    WHERE id = v_uid;
  END IF;

  -- Create linked ticket in DPDP Grievance Management
  INSERT INTO public.dpdp_grievances (
    ticket_id, request_type, full_name, email, mobile, details, status, sla_deadline
  )
  VALUES (
    v_ticket_id,
    'Account Deletion (90-Day Grace Period)',
    v_name,
    v_email,
    v_phone,
    'Automated 90-day account deletion scheduled for ' || to_char(v_sched AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY HH24:MI IST') || '. Support may reach out; outreach does not pause or alter the countdown.',
    'open',
    v_sched
  )
  ON CONFLICT (ticket_id) DO NOTHING;

  -- Customer confirmation email
  PERFORM public.send_lifecycle_email_async(
    v_email,
    'Your Vistāra Krafts Account Deletion Request (' || v_ticket_id || ')',
    '<div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#1c1b18">'
    || '<h2>Account Deletion Scheduled</h2>'
    || '<p>Hi ' || v_name || ',</p>'
    || '<p>We have received your request to delete your Vistāra Krafts account. Your account is now scheduled for permanent deletion on <strong>'
    || to_char(v_sched AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY') || '</strong> (90 days from today).</p>'
    || '<p><strong>Changed your mind?</strong> You can restore your account any time within the next 90 days simply by signing back in and clicking <em>Restore My Account</em>.</p>'
    || '<p>Our support team may also contact you regarding your request to understand how we can improve.</p>'
    || '<p style="font-size:12px;color:#6e6a61">Reference ID: ' || v_ticket_id || '</p>'
    || '</div>'
  );

  -- Admin notification email
  SELECT alert_recipient INTO v_admin_email FROM public.admin_security_config WHERE id = 1;
  IF v_admin_email IS NOT NULL AND btrim(v_admin_email) <> '' THEN
    PERFORM public.send_lifecycle_email_async(
      v_admin_email,
      '[Vistāra Krafts Admin] New Account Deletion Request — ' || v_name,
      '<div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#1c1b18">'
      || '<h3>New Customer Account Deletion Request</h3>'
      || '<p><strong>Customer:</strong> ' || v_name || ' (' || v_email || ')</p>'
      || '<p><strong>Phone:</strong> ' || COALESCE(NULLIF(v_phone, ''), 'Not provided') || '</p>'
      || '<p><strong>Requested:</strong> ' || to_char(v_now AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY HH24:MI IST') || '</p>'
      || '<p><strong>Scheduled Permanent Deletion:</strong> ' || to_char(v_sched AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY HH24:MI IST') || '</p>'
      || '<p><strong>Ticket ID:</strong> ' || v_ticket_id || '</p>'
      || '<p style="font-size:12px;color:#6e6a61">Note: Support outreach is optional and does not pause or delay the automated 90-day countdown.</p>'
      || '</div>'
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'already_scheduled', false,
    'request_id', v_req_id,
    'ticket_id', v_ticket_id,
    'status', 'pending_deletion',
    'requested_at', v_now,
    'scheduled_deletion_at', v_sched,
    'server_now', v_now,
    'remaining_days', 90
  );
END;
$$;

-- 5. Customer RPC: Get server-authoritative deletion status & remaining days
CREATE OR REPLACE FUNCTION public.get_account_deletion_status()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_req RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('status', 'unauthenticated', 'server_now', v_now);
  END IF;

  SELECT * INTO v_req
  FROM public.account_deletion_requests
  WHERE user_id = v_uid
    AND status = 'pending_deletion'
  ORDER BY requested_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'status', 'active',
      'server_now', v_now,
      'remaining_days', 0
    );
  END IF;

  RETURN jsonb_build_object(
    'request_id', v_req.id,
    'ticket_id', v_req.grievance_ticket_id,
    'status', CASE WHEN v_req.scheduled_deletion_at <= v_now THEN 'expired_pending_cleanup' ELSE 'pending_deletion' END,
    'requested_at', v_req.requested_at,
    'scheduled_deletion_at', v_req.scheduled_deletion_at,
    'server_now', v_now,
    'remaining_days', GREATEST(0, CEIL(EXTRACT(EPOCH FROM (v_req.scheduled_deletion_at - v_now)) / 86400.0))::INTEGER
  );
END;
$$;

-- 6. Customer RPC: Restore account within 90-day recovery window (locked against concurrent deletion)
CREATE OR REPLACE FUNCTION public.restore_deleted_account()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_req RECORD;
  v_admin_email TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to restore account.';
  END IF;

  -- Row-level lock guarantees restoration and permanent deletion cannot run simultaneously
  SELECT * INTO v_req
  FROM public.account_deletion_requests
  WHERE user_id = v_uid AND status = 'pending_deletion'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'No active account deletion request found.');
  END IF;

  IF v_req.scheduled_deletion_at <= v_now THEN
    RETURN jsonb_build_object('success', false, 'expired', true, 'error', 'The 90-day recovery period has expired.');
  END IF;

  UPDATE public.account_deletion_requests
  SET status = 'restored',
      restored_at = v_now,
      updated_at = v_now
  WHERE id = v_req.id;

  UPDATE public.profiles
  SET deletion_status = 'active',
      scheduled_deletion_at = NULL,
      updated_at = v_now
  WHERE id = v_uid;

  IF v_req.grievance_ticket_id IS NOT NULL AND v_req.grievance_ticket_id <> '' THEN
    UPDATE public.dpdp_grievances
    SET status = 'resolved',
        resolution_notes = 'Account restored by customer within the 90-day recovery window.',
        resolved_at = v_now,
        updated_at = v_now
    WHERE ticket_id = v_req.grievance_ticket_id;
  END IF;

  -- Customer restoration confirmation email
  PERFORM public.send_lifecycle_email_async(
    v_req.email,
    'Welcome Back — Your Vistāra Krafts Account Has Been Restored',
    '<div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#1c1b18">'
    || '<h2>Account Restored</h2>'
    || '<p>Hi ' || COALESCE(NULLIF(v_req.full_name, ''), 'there') || ',</p>'
    || '<p>Your Vistāra Krafts account deletion request (<strong>' || v_req.grievance_ticket_id || '</strong>) has been cancelled and your full account access is restored.</p>'
    || '</div>'
  );

  -- Admin cancellation notification email
  SELECT alert_recipient INTO v_admin_email FROM public.admin_security_config WHERE id = 1;
  IF v_admin_email IS NOT NULL AND btrim(v_admin_email) <> '' THEN
    PERFORM public.send_lifecycle_email_async(
      v_admin_email,
      '[Vistāra Krafts Admin] Account Deletion Cancelled & Restored — ' || v_req.full_name,
      '<div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#1c1b18">'
      || '<h3>Customer Restored Account</h3>'
      || '<p><strong>Customer:</strong> ' || v_req.full_name || ' (' || v_req.email || ')</p>'
      || '<p><strong>Ticket ID:</strong> ' || v_req.grievance_ticket_id || '</p>'
      || '<p><strong>Restored At:</strong> ' || to_char(v_now AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY HH24:MI IST') || '</p>'
      || '</div>'
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'status', 'restored',
    'restored_at', v_now
  );
END;
$$;

-- 7. Automated Scheduled Backend Job: Permanently delete expired accounts with retry backoff
CREATE OR REPLACE FUNCTION public.process_expired_account_deletions(
  p_batch_limit INTEGER DEFAULT 50
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_rec RECORD;
  v_processed INTEGER := 0;
  v_succeeded INTEGER := 0;
  v_failed INTEGER := 0;
  v_orig_email TEXT;
  v_orig_name TEXT;
BEGIN
  FOR v_rec IN
    SELECT *
    FROM public.account_deletion_requests
    WHERE status IN ('pending_deletion', 'failed')
      AND scheduled_deletion_at <= v_now
      AND (next_retry_at IS NULL OR next_retry_at <= v_now)
      AND retry_count < 10
    ORDER BY scheduled_deletion_at ASC
    LIMIT GREATEST(1, LEAST(COALESCE(p_batch_limit, 50), 200))
    FOR UPDATE SKIP LOCKED
  LOOP
    v_processed := v_processed + 1;
    BEGIN
      v_orig_email := v_rec.email;
      v_orig_name := v_rec.full_name;

      IF v_rec.user_id IS NOT NULL THEN
        -- Retain orders/financial/GST records required by law while unlinking auth user
        UPDATE public.orders
        SET user_id = NULL
        WHERE user_id = v_rec.user_id;

        DELETE FROM public.custom_mockups WHERE user_id = v_rec.user_id;
        DELETE FROM public.profiles WHERE id = v_rec.user_id;
        DELETE FROM auth.users WHERE id = v_rec.user_id;
      END IF;

      -- Scrub PII from deletion log while retaining statutory completion record
      UPDATE public.account_deletion_requests
      SET status = 'completed',
          completed_at = v_now,
          user_id = NULL,
          email = 'deleted-' || left(v_rec.id::text, 8) || '@redacted.local',
          full_name = 'Deleted User',
          phone = '',
          last_error = NULL,
          next_retry_at = NULL,
          updated_at = v_now
      WHERE id = v_rec.id;

      IF v_rec.grievance_ticket_id IS NOT NULL AND v_rec.grievance_ticket_id <> '' THEN
        UPDATE public.dpdp_grievances
        SET status = 'resolved',
            full_name = 'Deleted User',
            email = 'deleted-' || left(v_rec.id::text, 8) || '@redacted.local',
            mobile = '',
            resolution_notes = 'Permanent account deletion completed automatically after 90-day grace period.',
            resolved_at = v_now,
            updated_at = v_now
        WHERE ticket_id = v_rec.grievance_ticket_id;
      END IF;

      -- Final confirmation email to customer
      PERFORM public.send_lifecycle_email_async(
        v_orig_email,
        'Your Vistāra Krafts Account Has Been Permanently Deleted',
        '<div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#1c1b18">'
        || '<h2>Account Permanently Deleted</h2>'
        || '<p>Hi ' || COALESCE(NULLIF(v_orig_name, ''), 'there') || ',</p>'
        || '<p>Your 90-day recovery period has ended, and your Vistāra Krafts account and personal profile data have been permanently deleted.</p>'
        || '<p style="font-size:12px;color:#6e6a61">Order invoices required for statutory tax and accounting compliance are retained securely without active account access. Reference: ' || COALESCE(v_rec.grievance_ticket_id, '') || '</p>'
        || '</div>'
      );

      v_succeeded := v_succeeded + 1;
    EXCEPTION WHEN OTHERS THEN
      v_failed := v_failed + 1;
      UPDATE public.account_deletion_requests
      SET status = 'failed',
          retry_count = COALESCE(retry_count, 0) + 1,
          last_error = SQLERRM,
          next_retry_at = v_now + (power(2, LEAST(COALESCE(retry_count, 0), 6)) * interval '15 minutes'),
          updated_at = v_now
      WHERE id = v_rec.id;
    END;
  END LOOP;

  RETURN jsonb_build_object(
    'processed', v_processed,
    'succeeded', v_succeeded,
    'failed', v_failed,
    'executed_at', v_now
  );
END;
$$;

-- Schedule automated deletion every 15 minutes via pg_cron (completely independent of admin)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid)
    FROM cron.job
    WHERE jobname = 'vk-process-expired-account-deletions';

    PERFORM cron.schedule(
      'vk-process-expired-account-deletions',
      '*/15 * * * *',
      'SELECT public.process_expired_account_deletions(50);'
    );
  END IF;
END;
$$;

-- 8. Block pending-deletion and deleted accounts from placing orders via create-order
CREATE OR REPLACE FUNCTION public.is_customer_blocked(
  p_email TEXT DEFAULT NULL,
  p_user_id UUID DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_blocked BOOLEAN := false;
BEGIN
  IF p_user_id IS NOT NULL THEN
    SELECT (
      COALESCE(is_blocked, false) = true
      OR COALESCE(status, 'active') = 'blocked'
      OR COALESCE(deletion_status, 'active') <> 'active'
    ) INTO v_blocked
    FROM public.profiles
    WHERE id = p_user_id;
    IF COALESCE(v_blocked, false) THEN RETURN true; END IF;

    IF EXISTS (
      SELECT 1 FROM public.account_deletion_requests
      WHERE user_id = p_user_id AND status = 'pending_deletion'
    ) THEN
      RETURN true;
    END IF;
  END IF;

  IF p_email IS NOT NULL AND btrim(p_email) <> '' THEN
    SELECT (
      COALESCE(is_blocked, false) = true
      OR COALESCE(status, 'active') = 'blocked'
      OR COALESCE(deletion_status, 'active') <> 'active'
    ) INTO v_blocked
    FROM public.profiles
    WHERE lower(email) = lower(btrim(p_email));
    IF COALESCE(v_blocked, false) THEN RETURN true; END IF;

    IF EXISTS (
      SELECT 1 FROM public.account_deletion_requests
      WHERE lower(email) = lower(btrim(p_email)) AND status = 'pending_deletion'
    ) THEN
      RETURN true;
    END IF;
  END IF;

  RETURN false;
END;
$$;

-- 9. Admin RPCs (Observe & support outreach ONLY; never pause/delay/restart countdown)
CREATE OR REPLACE FUNCTION public.admin_get_account_deletion_requests(p_token TEXT DEFAULT '')
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_is_valid BOOLEAN := false;
  v_rows JSONB;
BEGIN
  IF public.is_admin() THEN
    v_is_valid := true;
  ELSIF p_token IS NOT NULL AND btrim(p_token) <> '' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.admin_auth
      WHERE username = 'owner'
        AND session_token IS NOT NULL
        AND session_token = p_token
        AND (session_expires_at IS NULL OR session_expires_at > v_now)
    ) INTO v_is_valid;
  END IF;

  IF NOT v_is_valid THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.';
  END IF;

  SELECT COALESCE(jsonb_agg(row_obj ORDER BY requested_at DESC), '[]'::jsonb)
  INTO v_rows
  FROM (
    SELECT
      r.requested_at,
      jsonb_build_object(
        'id', r.id,
        'user_id', r.user_id,
        'email', r.email,
        'full_name', r.full_name,
        'phone', r.phone,
        'status', r.status,
        'requested_at', r.requested_at,
        'scheduled_deletion_at', r.scheduled_deletion_at,
        'restored_at', r.restored_at,
        'completed_at', r.completed_at,
        'support_contact_status', r.support_contact_status,
        'support_notes', r.support_notes,
        'grievance_ticket_id', r.grievance_ticket_id,
        'retry_count', r.retry_count,
        'last_error', r.last_error,
        'server_now', v_now,
        'remaining_days', CASE
          WHEN r.status = 'pending_deletion' THEN GREATEST(0, CEIL(EXTRACT(EPOCH FROM (r.scheduled_deletion_at - v_now)) / 86400.0))::INTEGER
          ELSE 0
        END
      ) AS row_obj
    FROM public.account_deletion_requests r
  ) sub;

  RETURN v_rows;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_deletion_support_status(
  p_token TEXT,
  p_request_id UUID,
  p_support_contact_status TEXT,
  p_support_notes TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_is_valid BOOLEAN := false;
BEGIN
  IF public.is_admin() THEN
    v_is_valid := true;
  ELSIF p_token IS NOT NULL AND btrim(p_token) <> '' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.admin_auth
      WHERE username = 'owner'
        AND session_token IS NOT NULL
        AND session_token = p_token
        AND (session_expires_at IS NULL OR session_expires_at > v_now)
    ) INTO v_is_valid;
  END IF;

  IF NOT v_is_valid THEN
    RAISE EXCEPTION 'Access Denied: Valid administrator token required.';
  END IF;

  IF p_support_contact_status NOT IN ('pending_outreach', 'contacted', 'no_response', 'resolved') THEN
    RAISE EXCEPTION 'Invalid support_contact_status.';
  END IF;

  -- Strictly update ONLY support outreach fields; NEVER modify requested_at, scheduled_deletion_at, or status
  UPDATE public.account_deletion_requests
  SET support_contact_status = p_support_contact_status,
      support_notes = COALESCE(p_support_notes, ''),
      updated_at = v_now
  WHERE id = p_request_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Deletion request not found.');
  END IF;

  RETURN jsonb_build_object('success', true);
END;
$$;

-- Grants: Customers only get request/status/restore; process_expired_account_deletions is restricted from anon/authenticated
GRANT EXECUTE ON FUNCTION public.request_account_deletion() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_account_deletion_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.restore_deleted_account() TO authenticated;
REVOKE ALL ON FUNCTION public.process_expired_account_deletions(INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.send_lifecycle_email_async(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_account_deletion_requests(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_deletion_support_status(TEXT, UUID, TEXT, TEXT) TO anon, authenticated;
