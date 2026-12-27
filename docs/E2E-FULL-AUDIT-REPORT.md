# Vistāra Krafts — Full E2E Customer + Admin Audit Report

**Date:** 2026-12-27  
**Viewports Tested:** Mobile `390×844` & Desktop `1440×900` (real Chromium browser subagents)  
**Environments:**
- **Staging:** `https://vistara-krafts-storefront-staging.ad4064773.workers.dev` (latest fix deploy: `49e07f8b-9fb2-4145-b193-3537fd6288a3`)
- **Production:** `https://www.vistarakrafts.com` (`63a37deb-03a2-41d1-abc3-3b258d9457d0`)
- **Admin Panel:** `http://localhost:3001` (`vistara-krafts-admin`, connected to live Supabase)

**Branches Holding Pass 2 Fixes (NOT merged to `main` / NOT deployed to production):**
- `vistara-krafts`: branch `fix/e2e-pass2-audit` (from `fe353ff`)
- `vistara-krafts-admin`: branch `fix/e2e-pass2-audit` (from `596a170`)

---

## 1. Real Issues Found & Resolution Log

| ID | Severity | Area | Root Cause / Steps to Reproduce | Before (Evidence) | After (Fix & Re-Test Evidence) | Status |
| --- | --- | --- | --- | --- | --- | --- |
| **BUG-01** | **HIGH** | Admin Panel (`http://localhost:3001`) | Unauthenticated boot fired background RPCs without a valid admin session token (`productService.purgeArchivedProducts`, `customerService.fetchFromSupabase`, `orderService.fetchFromSupabase`). | `admin_purge_archived_products` HTTP `401` (×2), `get_admin_orders` HTTP `400` (×4), `get_customer_directory` HTTP `400` (×4) on Sign-In screen. | Added `if (!token) return;` guards in all 3 services (`fix/e2e-pass2-audit`). Re-test on Sign-In screen: **`failedCount: 0`**, 0 console errors. | **FIXED** |
| **BUG-02** | **HIGH** | Storefront Wishlist (`app.js`) | `handleWishlistToggle` attempted `client.from('wishlist').insert/delete` even though no `public.wishlist` table exists (wishlist is stored in `profiles.wishlist`). | `POST /rest/v1/wishlist` → **HTTP `404`** on signed-in wishlist toggle. | Removed dead `client.from('wishlist')` calls in `app.js`. Re-test on staging: **`0` requests** to `/rest/v1/wishlist`. | **FIXED** |
| **BUG-04** | **MEDIUM** | Storefront Profile / Wishlist Sync (`app.js` + `store-bridge.js` + `supabase-config.js`) | `upsertProfile({ id, wishlist })` sent `POST /rest/v1/profiles` (INSERT upsert) without required `NOT NULL` columns (`email`, etc.). | `POST /rest/v1/profiles?select=*` → **HTTP `400`** on every wishlist toggle ON/OFF (both `app.js` and `store-bridge.js` `L1176`, `L1220`). | Updated `app.js` wishlist sync to `.update(...).eq('id', uid)` AND fixed root cause in `supabase-config.js` (`upsertProfile` runs `PATCH` `.update` when `email` is omitted). Re-test on staging: **`PATCH` HTTP `204` / `200`**, **`0` `POST` `400`s**, `0` console errors. | **FIXED** |
| **BUG-03** | **MEDIUM** | Production CSP (External Cloudflare Config) | `worker/index.js:60` already includes `https://static.cloudflareinsights.com` in `script-src`, yet production serves a stricter CSP blocking Cloudflare's auto-injected `beacon.min.js`. | Console error on every `www.vistarakrafts.com` route (`staging` has `0` errors). | Needs Cloudflare Dashboard check (Transform Rules / Web Analytics auto-injection) — outside repo source code. | **OPEN (Infra)** |
| **BUG-05** | **LOW** | Storefront SEO (`app.js:4504`) | `/custom-studio` set `<link rel="canonical">` to `${siteUrl}/#/custom-studio`. | Contained `#/` hash in canonical URL. | Changed to `${siteUrl}/custom-studio`. Re-test on staging: canonical is `https://www.vistarakrafts.com/custom-studio`. | **FIXED** |
| **BUG-06** | **LOW** | Storefront Logout UX (`profile-view.js`) | After signing out on `/profile`, the Email input kept the previous text (Street address cleared cleanly). | Minor visual leftover on signed-out `/profile`. | Logged as LOW UX polish (not modified in Pass 2). | **OPEN (LOW)** |
| **BUG-07** | **LOW** | Storefront Link Hrefs (`#brand-logo-link`, 404 page) | `href` attributes still use `#/home` / `/#/catalog` (normalized cleanly on click). | Works seamlessly via History API normalizer. | Logged as LOW cleanup. | **OPEN (LOW)** |

---

## 2. Full Checklist Status Matrix

### Section 1 — Navigation, Clean URLs & Performance (`390×844` + `1440×900`)
- Cold-load `/` (trust bar, copy, zero blank flash, zero horizontal overflow): **PASS**
- Hero carousel dots/arrows: **INFO** (only **1 active slide** configured in `settings`, so prev/next arrows & dots hide; CTA works)
- Eager bundle size (`dist/assets/index-DnsEWnwL.js`): **PASS** (`16.35 KB`; React `client-*.js` `216.64 KB` & Framer Motion `utils-*.js` `179.88 KB` stay lazy)
- Floating mobile bottom nav (`Home → Catalogue → Orders → Bag`, Home works from all clean routes, Orders stays active on `/order/<id>`): **PASS**
- `#brand-logo-link` returns to `/` from `/cart`, `/orders`, `/product/...`: **PASS**
- Cold-load `/catalog`, `/custom-studio`, `/cart`, `/orders`, `/profile` (zero 404s): **PASS**
- Legacy hash links (`/#/catalog`, `/#/cart`) normalize cleanly: **PASS**
- Browser Back/Forward sync (URL + bottom nav pill): **PASS**

### Section 2 — Catalogue, Custom Studio Cards & PDP
- Catalogue grid (`390×844`, `opacity: 1`, aligned rows, search, filter, crisp images): **PASS**
- Custom Studio (`/custom-studio` compact card, `bby photos` ₹900 / ₹1,000 / `10% OFF`, zero empty optional badge): **PASS** (minor note: heading typo `bby photos` is DB data)
- Regular PDP (`390×844` above-fold price/MRP, swipe + dots, warm-ivory fullscreen zoom viewer, variant switch, PIN check, note toggle, desktop hover loupe): **PASS**
- Non-resin PDP (zero `Solvent Safe Sealed`, `ASTM Certificate`, hardcoded resin bundle, TDS/SDS): **PASS**
- Share button clean `/product/<id>` URL + SSR `og:title` (with ₹ price), `og:image`, `twitter:card`: **PASS**
- Unknown `/product/does-not-exist-xyz` returns `HTTP 404` branded page: **PASS**
- `/custom-studio` canonical clean URL: **FIXED** (was `/#/custom-studio`)

### Section 3 — Authentication, Password & Account Security
- Signed-out `/orders`, `/wishlist`, `/profile` empty/guest states + bottom spacing: **PASS**
- Wrong password login error (Google account returned `"This account uses Google sign-in."` HTTP `400`): **PASS**
- Valid login updates menu/avatar/profile immediately without refresh: **PASS**
- Logout clears private state (minor note: Email input retained text): **PASS**
- `/profile` Connected Accounts card (no extra Sign Out in top card): **PASS**
- Reset password inbox link click: **BLOCKED (no email inbox access)**

### Section 4 — Profile, Address & Persistence
- Edit street address (`Santi n` → `Santi n Test`) → Save Details → hard reload → persisted from DB → restored to `Santi n`: **PASS**

### Section 5 — Wishlist, Bag, Totals & Checkout
- Wishlist heart toggle sync + cleanup (`PATCH` `204`/`200`, zero `404`/`400`): **FIXED**
- Same product added from Catalogue + PDP merges into **1 line item (qty 2)**: **PASS**
- `+`/`-` quantity updates tier price, subtotal, shipping strip, Bag badge, total: **PASS**
- Checkout total matches Bag (`₹897`), inline rupee orbit loader renders, `/api/create-order` returns `HTTP 200`: **PASS**
- Razorpay modal mode check: **Test Mode verified** (`rzp_test_*` in `wrangler.jsonc` + visible `Test Mode` badge in modal). Stopped at opened modal without charging.

### Section 6 & 7 — Orders & Order Details (`390×844`)
- `/orders` clean list (8 orders, crisp thumbnails, zero overflow): **PASS**
- `/order/VK-2026-3C5D28E1`: unified **4-step tracker** (`Placed → Packed → Shipped → Delivered`), zero Garland/2D Mockup steps, zero horizontal overflow on action buttons (`max right 287px <= 390px`), `Orders` bottom tab stays active, `Copy ID` & `Tax Invoice` modal work: **PASS**

### Section 8 — Admin Panel (`http://localhost:3001`)
- Unauthenticated boot RPC spam (`401`/`400` ×10): **FIXED** (`0` failed requests on Sign-In screen)
- Authenticated Admin tabs (Orders, Catalogue, Custom Studio, Promotions, Customers, Coupons, Inventory Logs, Grievances) & bidirectional mutation tests: **BLOCKED (Admin Password Sign-In required in browser pane)**

### Section 9 — Console, Network & Security Hygiene
- Broken images (`naturalWidth === 0`): **`0`** across all tested pages
- Horizontal overflow (`390×844` & `1440×900`): **`0px`** across all tested pages
- `/sitemap.xml`: **`HTTP 200`**, valid XML, **`32` URLs**, zero `#/` hashes (staging & prod)
- `anon` RLS probes (`settings`, `products`, `coupons`, `categories` `POST`; `inventory_logs`, `dpdp_grievances`, `custom_mockups` `GET`): **All HTTP `401`**
- Staging vs Production diff: Production has the external Cloudflare Insights CSP error (**BUG-03**); Staging has **`0` console errors**.

---

## 3. Exact Build & Test Outputs (Pass 2)
- **Admin (`vistara-krafts-admin`)**: `npx tsc --noEmit && npm run build` → **PASS** (`0` errors, `dist/assets/index--1zsdDxQ.js` 812.20 kB)
- **Storefront (`vistara-krafts`)**:
  - `node --check app.js` / `node --check supabase-config.js` → **PASS**
  - `npm run test:worker-parity` → **10/10 PASS** (`0` fail)
  - `npm run build` → **PASS** (`dist/assets/index-DnsEWnwL.js` 16.74 kB / gzip 5.98 kB)

## 4. Diff Summary (Ready for CTO Approval)
- **`vistara-krafts-admin` (`fix/e2e-pass2-audit`)**: `3 files changed, 5 insertions(+), 1 deletion(-)` (`customerService.ts`, `orderService.ts`, `productService.ts`)
- **`vistara-krafts` (`fix/e2e-pass2-audit`)**: `app.js` + `supabase-config.js` (removed dead `wishlist` table calls, switched wishlist sync & partial `upsertProfile` calls to `PATCH`, fixed `/custom-studio` canonical URL).
