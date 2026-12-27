-- =========================================================================
-- Step 1: Pin search_path on all SECURITY DEFINER functions & revoke dangerous test/purge RPCs
-- Date: 2026-12-27
-- =========================================================================

ALTER FUNCTION public.check_and_record_welcome_email(p_user_id uuid, p_email text, p_resend_id text) SET search_path = public, pg_temp;
ALTER FUNCTION public.check_user_not_blocked_on_order() SET search_path = public, pg_temp;
ALTER FUNCTION public.cleanup_test_patrons() SET search_path = public, pg_temp;
ALTER FUNCTION public.create_email_verification_code(p_email text, p_code text, p_ip_address text) SET search_path = public, pg_temp;
ALTER FUNCTION public.create_email_verification_code(p_email text, p_code text) SET search_path = public, pg_temp;
ALTER FUNCTION public.deduct_product_stock_atomic(p_product_id text, p_qty integer, p_order_number text, p_sku text) SET search_path = public, pg_temp;
ALTER FUNCTION public.get_admin_orders(p_token text) SET search_path = public, pg_temp;
ALTER FUNCTION public.get_customer_directory(p_token text) SET search_path = public, pg_temp;
ALTER FUNCTION public.get_customer_directory() SET search_path = public, pg_temp;
ALTER FUNCTION public.get_my_orders() SET search_path = public, pg_temp;
ALTER FUNCTION public.get_payments_by_order(p_order_id text) SET search_path = public, pg_temp;
ALTER FUNCTION public.handle_profile_welcome_email() SET search_path = public, pg_temp;
ALTER FUNCTION public.import_catalog_batch(p_products jsonb) SET search_path = public, pg_temp;
ALTER FUNCTION public.purge_mock_and_test_data() SET search_path = public, pg_temp;
ALTER FUNCTION public.purge_test_accounts() SET search_path = public, pg_temp;
ALTER FUNCTION public.send_welcome_email_resend(p_user_id uuid, p_email text, p_name text) SET search_path = public, pg_temp;
ALTER FUNCTION public.toggle_customer_block_status(p_customer_id uuid, p_blocked boolean, p_reason text, p_token text) SET search_path = public, pg_temp;
ALTER FUNCTION public.toggle_customer_block_status(p_user_id uuid, p_blocked boolean, p_reason text) SET search_path = public, pg_temp;
ALTER FUNCTION public.verify_admin_login(p_password text, p_client_info jsonb) SET search_path = public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.cleanup_test_patrons() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.create_test_suspended_user(p_email text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.import_catalog_batch(p_products jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.import_catalog_batch(p_products jsonb, p_token text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.purge_mock_and_test_data() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.purge_mock_and_test_data(p_token text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.purge_test_accounts() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.toggle_customer_block_status(p_user_id uuid, p_blocked boolean, p_reason text) FROM PUBLIC, anon, authenticated;
