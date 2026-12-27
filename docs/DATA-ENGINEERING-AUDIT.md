# Vistāra Krafts — Data Engineering & Database Reliability Audit

- **Project:** Supabase `niamxrskqhjvzwxomxrx` (`PostgreSQL 17.11`, DB size **`19 MB`**, `16` active connections)
- **Repos Audited:** `stitch_potry_e_commerce_storefront`, `vistara-krafts-admin`
- **Audit Mode:** **100% READ-ONLY** (`SELECT` only; zero DDL/DML executed, zero PII or secrets printed)
- **Date:** 2026-12-27

---

## 1. Readiness Scorecard (0–100)

| # | Area | Score | Verdict | Key Driver |
| :- | :--- | :-: | :--- | :--- |
| 1 | Live Schema & Migration Drift | **68/100** | Needs cleanup | 2 backup tables in `public`, dual settings mirror (`categories.store_settings_payload` + `settings`), `custom_mockups` legacy fallback |
| 2 | Data Modeling & Historical Integrity | **78/100** | Good foundation | Zero float/text money columns; strong CHECK constraints; **2 `CASCADE` FKs on financial/ledger tables** (`payments`, `inventory_logs`) & naive timestamps on backup tables |
| 3 | Concurrency, Transactions & Financial Safety | **62/100** | High risk | Atomic stock RPC & `processed_webhook_events` exist, **but** `517/659` stale pending orders (`>24h`), `510` total-math mismatches, `641` `user_id IS NULL`, missing `UNIQUE` on `razorpay_payment_id` |
| 4 | Indexes, Query Plans & Scalability | **74/100** | Healthy at 19 MB | Duplicate unique index on `orders(order_number)`, 12 zero-scan non-unique indexes, unbounded `select=*` calls in `store-bridge.js` & `custom-studio-service.js` |
| 5 | **Security, RLS & Least Privilege** | **28/100** | **CRITICAL** | **8 tables have wide-open `USING (true) / WITH CHECK (true)` write/read policies**; **`19` `SECURITY DEFINER` RPCs lack `SET search_path`**; dangerous RPCs grant `EXECUTE` to `anon` |
| 6 | Supabase Storage & Data Lifecycle | **72/100** | Needs hardening | `custom-order-uploads` properly private (`5 MB`); **`product-images` allows `image/svg+xml` (XSS risk)**; empty unused `custom-keepsakes` bucket with no size/MIME limits |
| 7 | DPDP Act 2023 & Governance | **65/100** | Partial | `dpdp_consents` & `dpdp_grievances` tables exist, **but both have public `SELECT USING (true)`**, exposing privacy records if queried directly |
| 8 | Backups, Monitoring & DR | **60/100** | Basic | `pg_cron 1.6.4`, `pg_stat_statements 1.11`, `pg_net 0.20.4` installed; manual snapshot tables (`orders_backup_20261208`, `payments_backup_20261208`) sit unarchived in `public` |

**Overall Readiness: `58 / 100` — NOT production-hardened for scale or adversarial traffic until Phase 1 RLS & RPC fixes are applied.**

---

## 2. Risk Register (Sorted by Severity)

| ID | Area | Severity | Issue | Exact Evidence | Future Failure Mode | Safe Fix | Effort |
| :- | :--- | :-: | :--- | :--- | :--- | :--- | :-: |
| **DE-01** | Security / RLS | **CRITICAL** | Wide-open `FOR ALL USING (true) WITH CHECK (true)` on catalog, coupons, grievances, mockups | Live `pg_policies`: `products` (`Admin write products`), `categories` (`Allow write categories`), `coupons` (`Admin manage coupons`), `dpdp_grievances` (`Admin update DPDP grievances`), `custom_mockups` (`Users manage mockups`) | Any unauthenticated caller with the public `anon` key can set prices to `₹0`, mint 100%-off coupons, wipe categories, or delete grievances | Route writes through token-checked `SECURITY DEFINER` RPCs (mirroring `admin_upsert_setting`), revoke table write privileges from `anon`/`authenticated`, drop permissive policies | L |
| **DE-02** | Security / RLS | **CRITICAL** | Public `SELECT USING (true)` on PII & internal audit tables | Live `pg_policies`: `dpdp_grievances` (`Public and Admin read DPDP grievances`), `dpdp_consents` (`Public read consent`), `inventory_logs` (`Allow read inventory_logs` + `Admin view inventory logs`) | Any anon caller can dump all DPDP grievance tickets, consent logs, and stock audit history | Drop public `SELECT` policies; restrict reads to `auth.uid() = user_id` or admin RPC | M |
| **DE-03** | Security / RPC | **CRITICAL** | Dangerous `SECURITY DEFINER` functions executable by `anon` | Live `pg_proc`: `purge_test_accounts()`, `create_test_suspended_user(text)`, `deduct_product_stock_atomic(...)`, `reconcile_order_payment(...)`, `mark_order_payment_failed(...)`, `get_customer_directory(text)`, `verify_email_code_and_confirm_user(...)` have `anon_exec = true` | Anon caller can drain product stock to `0`, create/suspend arbitrary accounts, or wipe test/matching accounts | `REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated;` on internal/server/test RPCs; move callers to `service_role` or signed admin tokens | M |
| **DE-04** | Security / RPC | **CRITICAL** | `19` `SECURITY DEFINER` functions lack pinned `SET search_path` | Live `pg_proc`: `deduct_product_stock_atomic`, `get_admin_orders`, `get_customer_directory`, `get_my_orders`, `get_payments_by_order`, `verify_admin_login`, `toggle_customer_block_status` (×2), `create_email_verification_code` (×2), `import_catalog_batch`, `purge_mock_and_test_data`, `purge_test_accounts`, etc. | Search-path hijacking / privilege escalation vector | `ALTER FUNCTION ... SET search_path = public, pg_temp;` for all 19 functions | S |
| **DE-05** | Security / RLS | **HIGH** | Unscoped `INSERT WITH CHECK (true)` on `payments` and `profiles` | Live `pg_policies`: `payments` (`System insert payments`), `profiles` (`Public insert profiles on signup`) | Spoofed `payments` rows inserted directly via REST | Revoke `INSERT` on `payments` from `anon`/`authenticated`; require `auth.uid() = id` on `profiles` `INSERT` | S |
| **DE-06** | Integrity / FK | **HIGH** | `ON DELETE CASCADE` on financial & stock audit tables | Live `information_schema`: `payments.order_id -> orders.id (CASCADE)`, `inventory_logs.product_id -> products.id (CASCADE)` | Deleting an order or product silently destroys immutable payment/tax history and stock ledger | Change both FKs to `ON DELETE RESTRICT` | S |
| **DE-07** | Storage / XSS | **HIGH** | `product-images` bucket allows `image/svg+xml` | Live `storage.buckets`: `product-images` is `public=true` and includes `image/svg+xml` in `allowed_mime_types` | Malicious SVG upload serves stored XSS directly from the storage/CDN origin | Remove `image/svg+xml` from `allowed_mime_types` | S |
| **DE-08** | Concurrency / Orders | **HIGH** | Missing `UNIQUE` index on `orders.razorpay_payment_id` | Live `pg_indexes` on `orders`: unique indexes exist on `id`, `order_number` (×2), `razorpay_order_id`, `idempotency_key` — **none on `razorpay_payment_id`** | Two orders could theoretically reference the same captured Razorpay payment ID under a retry race | Add partial unique index on `orders(razorpay_payment_id) WHERE razorpay_payment_id IS NOT NULL AND btrim(razorpay_payment_id) <> ''` | S |
| **DE-09** | Financial / Health | **MEDIUM** | `517` stale pending orders (`>24h`) & `510` total-math mismatches | Live `orders` query: `659` total, `131` paid, `518` pending (`517 > 24h`), `10` failed, `510` with `abs(subtotal - discount + shipping_fee + gst_amount - total) > 1`, `641` with `user_id IS NULL` | Bloats admin order lists, skews analytics, complicates GST reconciliation | Audit legacy/test rows vs GST-inclusive calc formula; schedule `pg_cron` job to mark unpaid orders `>48h` expired/cancelled | M |
| **DE-10** | Indexes | **MEDIUM** | Duplicate `UNIQUE` index on `orders(order_number)` | Live `pg_indexes`: both `orders_order_number_key` and `idx_orders_order_number_unique` exist on `(order_number)` | Wasted write overhead and index bloat on every order insert | Drop redundant `idx_orders_order_number_unique` | S |
| **DE-11** | Schema / Drift | **MEDIUM** | Backup tables sitting in `public` with naive timestamps | `orders_backup_20261208` (`591` rows, `520 kB`, `backed_up_at: timestamp without time zone`), `payments_backup_20261208` (`155` rows, `72 kB`) | Unnecessary schema clutter; naive timestamps risk IST/UTC drift | Move to a private `archive` schema (or export & drop after CTO approval) | S |
| **DE-12** | Dual Source of Truth | **MEDIUM** | Settings mirrored in both `categories.id='store_settings_payload'` and `public.settings` | `store-bridge.js:3116–3117` & `StoreContext.tsx:880–895` write/read both | Conflicting values if one write succeeds and the other fails | Standardize exclusively on `public.settings` via `admin_upsert_setting` | M |
| **DE-13** | Storage | **LOW** | Unused public bucket `custom-keepsakes` with no MIME/size limits | Live `storage.buckets`: `custom-keepsakes` (`public=true`, `file_size_limit=null`, `allowed_mime_types=null`, `obj_count=0`) | Unrestricted upload surface if mistakenly referenced | Restrict MIME/size or remove if superseded by `custom-order-uploads` | S |
| **DE-14** | Query Scalability | **LOW** | Unbounded `select=*` calls | `custom-studio-service.js:150, 614, 620`, `store-bridge.js:3117` | Slows down and balloons memory as tables grow past 5k–10k rows | Select explicit columns + add `limit`/`offset` pagination on admin lists | M |
| **DE-15** | Maintenance | **LOW** | `12` zero-scan non-unique indexes | `pg_stat_user_indexes`: `idx_products_search (72 kB)`, `idx_products_gender`, `idx_products_price`, `idx_coupons_is_active`, etc. have `idx_scan = 0` | Minor write overhead on small tables (monitor as traffic grows before dropping) | Re-check after 30 days of production load; keep FKs/search indexes until verified unused | S |

---

## 3. "Things We Missed" Checklist

- [x] **All `public` tables have `relrowsecurity = true`** (`24/24` tables enabled — **0** tables without RLS).
- [ ] **Duplicate permissive policies on `inventory_logs`**: both `Admin write inventory logs` AND `Allow insert inventory_logs` exist; both `Admin view inventory logs` AND `Allow read inventory_logs` exist.
- [ ] **`public.settings` was just locked down** (commit `5a6c637`) — apply that **exact same `admin_upsert_*` + allowlist pattern** to `products`, `categories`, `coupons`, `dpdp_grievances`, `custom_mockups`, and `inventory_logs`.
- [ ] **7 tables have RLS enabled with ZERO policies** (`orders_backup_20261208`, `email_verification_codes`, `admin_auth`, `admin_auth_attempts`, `payments_backup_20261208`, `processed_webhook_events`, `admin_security_config`) — this is **GOOD** (default-deny for `anon`/`authenticated`), just ensure server code accesses them only via `SECURITY DEFINER` RPCs or `service_role`.
- [x] **Zero duplicate `order_number`, `razorpay_order_id`, or `razorpay_payment_id` groups exist today** (`0`, `0`, `0`).
- [x] **Zero orphan `payments` or `product_reviews`** (`0`, `0`).
- [x] **Zero `float` / `double` / `text` money columns** on live production tables (all monetary columns use `numeric`).
- [x] **`pg_cron 1.6.4` is already installed**, but check/schedule automated jobs for expired OTPs, expired admin sessions, and stale `pending_payment` orders (`>48h`).
- [ ] **`product-images` contains `2` files over `512 KB`** (total `8.31 MB` across `96` objects) — audit and compress for faster mobile LCP.
- [ ] **No `UNIQUE` constraint on `orders.razorpay_payment_id`** — add partial unique index.

---

## 4. Phased Remediation Plan (**DRAFTED SQL ONLY — NOT EXECUTED**)

### Phase 1 — Immediate Security & Integrity

```sql
-- 1A. Pin search_path on all 19 SECURITY DEFINER functions (run after verifying exact signatures)
ALTER FUNCTION public.deduct_product_stock_atomic(text, integer, text, text) SET search_path = public, pg_temp;
ALTER FUNCTION public.get_admin_orders(text) SET search_path = public, pg_temp;
ALTER FUNCTION public.get_customer_directory(text) SET search_path = public, pg_temp;
ALTER FUNCTION public.get_my_orders() SET search_path = public, pg_temp;
ALTER FUNCTION public.get_payments_by_order(text) SET search_path = public, pg_temp;
ALTER FUNCTION public.verify_admin_login(text, jsonb) SET search_path = public, pg_temp;
ALTER FUNCTION public.toggle_customer_block_status(uuid, boolean, text, text) SET search_path = public, pg_temp;
ALTER FUNCTION public.toggle_customer_block_status(uuid, boolean, text) SET search_path = public, pg_temp;
ALTER FUNCTION public.create_email_verification_code(text, text) SET search_path = public, pg_temp;
ALTER FUNCTION public.create_email_verification_code(text, text, text) SET search_path = public, pg_temp;
ALTER FUNCTION public.check_and_record_welcome_email(uuid, text, text) SET search_path = public, pg_temp;
ALTER FUNCTION public.check_user_not_blocked_on_order() SET search_path = public, pg_temp;
ALTER FUNCTION public.handle_profile_welcome_email() SET search_path = public, pg_temp;
ALTER FUNCTION public.import_catalog_batch(jsonb) SET search_path = public, pg_temp;
ALTER FUNCTION public.send_welcome_email_resend(uuid, text, text) SET search_path = public, pg_temp;
ALTER FUNCTION public.cleanup_test_patrons() SET search_path = public, pg_temp;
ALTER FUNCTION public.purge_mock_and_test_data() SET search_path = public, pg_temp;
ALTER FUNCTION public.purge_test_accounts() SET search_path = public, pg_temp;

-- 1B. Revoke dangerous anon EXECUTE grants on test/internal RPCs
REVOKE EXECUTE ON FUNCTION public.purge_test_accounts() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.create_test_suspended_user(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.deduct_product_stock_atomic(text, integer, text, text) FROM PUBLIC, anon, authenticated;
-- (Also migrate server/order-service.js to service_role before revoking reconcile_order_payment / mark_order_payment_failed)

-- 1C. Lock down PII SELECT policies (after confirming admin reads go through token-checked RPCs)
DROP POLICY IF EXISTS "Public and Admin read DPDP grievances" ON public.dpdp_grievances;
DROP POLICY IF EXISTS "Public read consent" ON public.dpdp_consents;
DROP POLICY IF EXISTS "Allow read inventory_logs" ON public.inventory_logs;
DROP POLICY IF EXISTS "Admin view inventory logs" ON public.inventory_logs;
DROP POLICY IF EXISTS "Allow insert inventory_logs" ON public.inventory_logs;
DROP POLICY IF EXISTS "Admin write inventory logs" ON public.inventory_logs;
DROP POLICY IF EXISTS "System insert payments" ON public.payments;
REVOKE INSERT, UPDATE, DELETE ON public.payments FROM anon, authenticated;

-- 1D. Protect financial & stock ledger history from CASCADE deletes
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_order_id_fkey;
ALTER TABLE public.payments
  ADD CONSTRAINT payments_order_id_fkey
  FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT;

ALTER TABLE public.inventory_logs DROP CONSTRAINT IF EXISTS inventory_logs_product_id_fkey;
ALTER TABLE public.inventory_logs
  ADD CONSTRAINT inventory_logs_product_id_fkey
  FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE RESTRICT;

-- 1E. Enforce unique razorpay_payment_id on orders
CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_razorpay_payment_id_unique
  ON public.orders (razorpay_payment_id)
  WHERE razorpay_payment_id IS NOT NULL AND btrim(razorpay_payment_id) <> '';

-- 1F. Remove SVG from public product-images bucket (stored XSS defense)
UPDATE storage.buckets
SET allowed_mime_types = array_remove(allowed_mime_types, 'image/svg+xml')
WHERE id = 'product-images';
```

### Phase 2 — Zero-Downtime Speed & Scale
```sql
-- Drop duplicate UNIQUE index on orders(order_number) (keep orders_order_number_key)
DROP INDEX CONCURRENTLY IF EXISTS public.idx_orders_order_number_unique;

-- Archive manual backup tables out of public schema
CREATE SCHEMA IF NOT EXISTS archive;
ALTER TABLE public.orders_backup_20261208 SET SCHEMA archive;
ALTER TABLE public.payments_backup_20261208 SET SCHEMA archive;
```

### Phase 3 — Long-Term Reliability
- Migrate `products`, `categories`, `coupons`, `dpdp_grievances`, and `custom_mockups` admin writes behind `SECURITY DEFINER` RPCs with `_verify_studio_admin_token(p_token)` (identical to `admin_upsert_setting`), then drop their `FOR ALL USING (true)` policies.
- Schedule `pg_cron` retention jobs:
  - Daily OTP cleanup (`delete_expired_otps_older_than_45_days()`).
  - Daily marking of unpaid `pending_payment` orders older than 48h as `cancelled`.
- Enable Supabase PITR / daily backup alerting + webhook failure / 5xx alerting.
- Compress the `2` images `>512 KB` in `product-images`.

---

## 5. Exact Rollback SQL

```sql
-- Rollback 1D (FKs back to CASCADE)
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_order_id_fkey;
ALTER TABLE public.payments
  ADD CONSTRAINT payments_order_id_fkey
  FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

ALTER TABLE public.inventory_logs DROP CONSTRAINT IF EXISTS inventory_logs_product_id_fkey;
ALTER TABLE public.inventory_logs
  ADD CONSTRAINT inventory_logs_product_id_fkey
  FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

-- Rollback 1E
DROP INDEX CONCURRENTLY IF EXISTS public.idx_orders_razorpay_payment_id_unique;

-- Rollback 1F
UPDATE storage.buckets
SET allowed_mime_types = array_append(allowed_mime_types, 'image/svg+xml')
WHERE id = 'product-images' AND NOT ('image/svg+xml' = ANY(allowed_mime_types));

-- Rollback Phase 2
CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_order_number_unique
  ON public.orders (order_number);
ALTER TABLE archive.orders_backup_20261208 SET SCHEMA public;
ALTER TABLE archive.payments_backup_20261208 SET SCHEMA public;
```

---

> **Stopping here as requested.** Zero writes, DDL, or migrations were executed. Review and confirm which Phase 1 items you want executed (and whether `service_role` key is configured in Cloudflare Workers secrets before revoking payment RPC grants from `anon`).
