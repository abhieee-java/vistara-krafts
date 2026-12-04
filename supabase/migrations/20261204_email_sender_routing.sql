-- ==============================================================================
-- Vistāra Krafts — Canonical Email Sender Routing Migration
-- 1. Security Alerts -> security@vistarakrafts.com
-- 2. General Automated Lifecycle Notifications -> noreply@vistarakrafts.com
-- ==============================================================================

UPDATE public.admin_security_config
SET from_email = 'Vistāra Security <security@vistarakrafts.com>',
    updated_at = now()
WHERE id = 1;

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

  SELECT resend_api_key INTO v_cfg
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
      'from', 'Vistāra Krafts <noreply@vistarakrafts.com>',
      'reply_to', 'support@vistarakrafts.com',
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
