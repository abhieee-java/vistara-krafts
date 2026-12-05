# Vistāra Krafts — Storefront Vercel-to-Cloudflare Parity Report (Phase 00–05, 07)

**Status:** STAGING PARITY VERIFIED — AWAITING OWNER CUTOVER APPROVAL (`00.08`, `08.01`)  
**Generated:** 2026-12-06T00:13+05:30

## 1. Frozen Baselines & Deployment Coordinates
| Component | Repository | Branch / `main` SHA | Live / Staging URL | Deployment / Version ID |
|---|---|---|---|---|
| **Storefront (Vercel Baseline)** | `abhieee-java/vistara-krafts` | `main` (`f446067adb21f07d6dc640ec1ed4872210b189c6`) | `https://www.vistarakrafts.com` | Vercel Production (retaining for rollback) |
| **Storefront (Cloudflare Staging)** | `abhieee-java/vistara-krafts` | `migrate/cloudflare-workers` (PR #1) | `https://vistara-krafts-storefront-staging.ad4064773.workers.dev` | `90647aa3-f032-4ab8-8bbc-912506d60cdf` |
| **Admin Portal (Vercel Reference)** | `abhieee-java/vistara-krafts-admin` | `main` (`99cabf29a4977ca5c663064142558002f0bdbcd9`) | `https://admin.vistarakrafts.com` | Vercel Production (unchanged in Phase A) |
| **Cloudflare Account** | Agency Account | `Ad4064773@gmail.com's Account` | — | `495032036742fb516aff5a3f9ee47f62` |

## 2. Minimal Hosting & Runtime Changes (`00.03`)
- `wrangler.jsonc`: Workers + Workers Static Assets (`dist/`), `nodejs_compat` + `nodejs_compat_populate_process_env`, isolated `staging` / `production` environments, observability logs/traces enabled.
- `worker/node-adapter.js`: Shared Web `Request` ↔ Node `(req, res)` adapter preserving `method`, `query`, `headers`, exact `rawBody` for Razorpay webhook HMAC, `Buffer` binary responses, and error semantics.
- `worker/index.js`: 1-to-1 `vercel.json` parity (apex 301 → `www` on prod only, 11 `/api/*` routes, `/product/:id`, `/sitemap.xml`, `/cdn-assets/*` & `/storage/*` Supabase proxy, `/verify` / `/confirm` / `/auth/*` SPA, `cleanUrls`, `/404` → `200`, unknown routes → `404.html` with `404`, CSP/HSTS/Cache headers, and `X-Robots-Tag: noindex, nofollow` + `Disallow: /` on staging).
- `server/config.js` & `server/razorpay-service.js`: Guarded `.env` disk loader for Workers and dynamic per-request `env` getters/setters.
- `test/worker-adapter-parity.test.mjs`: 8/8 passing Worker adapter & routing parity unit tests.
- `.github/workflows/cloudflare-preview.yml`: PR build, secret-leakage scan, contract tests, and Wrangler dry-run/preview upload.

## 3. Side-by-Side Parity Results (`00.04`, `02.04`, `07.01`, `07.04`)

### A. HTTP, Routing, Security Headers & All 11 API Endpoints (33/33 PASS, 0 Mismatches)
| Category | Endpoint / Route | Vercel | Cloudflare Staging | Parity |
|---|---|---|---|---|
| Pages & Clean URLs | `/`, `/about`, `/privacy`, `/terms`, `/editorial-policy` | `200` | `200` | PASS |
| Auth SPA Rewrites | `/verify`, `/confirm`, `/auth/callback` | `200` | `200` | PASS |
| 404 Semantics | `/404` (`200`), `/nonexistent-parity-probe-xyz` (`404`) | `200` / `404` | `200` / `404` | PASS |
| Static & SW | `/sw.js` (`no-store`), `/vistara-krafts-logo.jpg` (`HEAD 200`, `immutable`) | `200` | `200` | PASS |
| SEO Routes | `/sitemap.xml`, `/product/vk-cat-res-301` (`200`), `/product/missing-prod-xyz` (`404`) | `200` / `404` | `200` / `404` | PASS |
| Staging SEO Guard | `/robots.txt` + `X-Robots-Tag: noindex, nofollow` | `Allow: /` (prod) | `Disallow: /` + `noindex` | PASS (Expected staging diff) |
| Payment APIs | `/api/create-order`, `/api/verify-payment`, `/api/payment-failed`, `/api/razorpay-webhook` | `405`/`200`/`400` | `405`/`200`/`400` | PASS |
| Auth & Review APIs | `/api/submit-review`, `/api/send-welcome-email`, `/api/send-verification-otp`, `/api/verify-email-otp` | `401`/`400` | `401`/`400` | PASS |
| Asset & SEO APIs | `/api/download`, `/api/product-page?id=vk-cat-res-301`, `/api/sitemap.xml` | `400`/`200` | `400`/`200` | PASS |

### B. Headless Chromium UI, Responsive & CWV Parity (`03.01`–`03.08`, `07.05`, `09.03`)
| Metric / Check | Vercel (`www.vistarakrafts.com`) | Cloudflare Staging (`*.workers.dev`) | Status |
|---|---|---|---|
| Desktop `1440×900` overflow | `false` (`1430 <= 1440`) | `false` (`1430 <= 1440`) | PASS |
| Tablet `768×1024` overflow | `false` (`758 <= 768`) | `false` (`758 <= 768`) | PASS |
| Mobile `390×844` overflow | `false` (`380 <= 390`) | `false` (`380 <= 390`) | PASS |
| Announcement bar initial state | `disabled` (no flash) | `disabled` (no flash) | PASS |
| Catalog cards / visible images / broken | `20` cards / `23` imgs / `0` broken | `20` cards / `23` imgs / `0` broken | PASS |
| PDP & Add-to-Bag | `cartState: 1` | `cartState: 1` | PASS |
| `pageerror` / `>=500` responses | `0` / `0` | `0` / `0` | PASS |
| FCP (First Contentful Paint) | `2192 ms` | `2024 ms` | PASS |

### C. Payment & Financial Integrity Gate (`04.01`–`04.06`)
- `POST /api/create-order` with tampered `price: 1` for `vk-cat-res-301` (`var-301-1200g`): Server overrode price to `₹1,749` + `₹99` shipping = **`184800` paise (`₹1,848`)** on both Vercel and Cloudflare (`VK-2026-DO8H416` / `order_U8T46Cq0bLqdP2`), `payment_status: 'pending'`.
- `POST /api/create-order` with `qty: -2`: Rejected `400`.
- `POST /api/verify-payment` with forged signature: Rejected `400`; order remained `pending`.
- `POST /api/payment-failed`: Transitioned order to `payment_status: 'failed'`, `order_status: 'payment_failed'` (never `paid`).
- `POST /api/razorpay-webhook`: Valid raw-body HMAC accepted (`200`), duplicate `event_id` deduplicated (`200 { duplicate: true }`), invalid signature rejected (`400`).

### D. Storefront (Cloudflare Staging) ↔ Admin (Vercel / Supabase) Integration (`05.05`, `05.06`, `05.08`)
- `test-admin-ui-session-flow.mjs`: **5/5 PASS** (validates real `get_admin_orders` & `get_customer_directory` RPCs + `Access Denied` on invalid token).
- `test-supabase-rls-audit.mjs`: **11/11 PASS**.
- `test-inbound-emails.mjs`: **5/5 PASS**.
- Bidirectional live sync verified: Admin coupon `TESTCPN_CFPARITY` (`₹200` off) applied on Cloudflare staging checkout (`total` reduced by `₹200`), Cloudflare order immediately visible in Admin `get_admin_orders` RPC with matching total, and after coupon deletion Cloudflare staging immediately rejected `TESTCPN_CFPARITY` (`400`).

### E. Build & Secret-Leakage Audit (`02.05`, `02.06`)
- `npm run build` + `npx wrangler deploy --env staging --dry-run`: `EXIT 0`, 41 static assets, `194.75 KiB` Worker bundle (`41.08 KiB` gzip).
- Zero server secret names or secret values (`RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`) in `dist/` or Worker bundle.
- `node --test test/worker-adapter-parity.test.mjs`: **8/8 PASS**.
- `node test/email-sender-routing.test.mjs`: **3/3 PASS**.
- `node test/payment-integrity.test.mjs`: **7/7 PASS**.
- `node test/payment-security.test.mjs`: **15/15 PASS**.
- `node test/payment-concurrency-recovery.test.mjs`: **4/4 PASS**.

## 4. Remaining Owner Approvals & Post-Cutover Gates
1. **Owner Approval (`00.08`, `02A.07`, `08.01`):** Approve PR #1 merge & Storefront DNS cutover (`vistarakrafts.com` / `www.vistarakrafts.com` keeping `ns1/ns2.vercel-dns.com` per owner preference, and retaining Vercel deployment for instant rollback).
2. **Post-Cutover (`08.02`–`08.04`):** Update Razorpay webhook URL if needed, run live production smoke tests, and monitor 24h stabilization.
3. **Phase B — Admin Migration (`01.02`, `06.01`–`06.05`, `08.06`):** Begin only after explicit owner approval post-storefront cutover.
