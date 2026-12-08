import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import productPageHandler from '../api/product-page.js';
import sitemapHandler from '../api/sitemap.xml.js';
import submitReviewHandler from '../api/submit-review.js';
import { OrderService } from '../server/order-service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STOREFRONT_ROOT = path.join(__dirname, '..');

test('Component 2 Review Bottom Sheet & Google Product Visibility Suite', async (t) => {
  const appJs = fs.readFileSync(path.join(STOREFRONT_ROOT, 'app.js'), 'utf8');
  const stylesCss = fs.readFileSync(path.join(STOREFRONT_ROOT, 'styles.css'), 'utf8');
  const storeBridgeJs = fs.readFileSync(path.join(STOREFRONT_ROOT, 'store-bridge.js'), 'utf8');
  const vercelJson = fs.readFileSync(path.join(STOREFRONT_ROOT, 'vercel.json'), 'utf8');
  const migrationSql = fs.readFileSync(
    path.join(STOREFRONT_ROOT, 'supabase', 'migrations', '20261204_product_reviews_system.sql'),
    'utf8'
  );

  await t.test('1. Duplicate inline review form removed; single Write a Review trigger remains', () => {
    assert.ok(!appJs.includes('id="pdp-review-form"'), 'Old inline review form must be removed');
    assert.ok(!appJs.includes('Write a Customer Review'), 'Old inline form heading must be removed');
    assert.ok(appJs.includes('id="pdp-write-review-btn"'), 'Single Write a Review trigger must exist');
    assert.ok(appJs.includes("window.openReviewSheet("), 'Trigger must open Component 2 sheet');
  });

  await t.test('2. Component 2 exact visual tokens, controls & floating bar hiding', () => {
    assert.ok(stylesCss.includes('rgba(231, 229, 224, 0.86)'), 'Backdrop must match #E7E5E0');
    assert.ok(stylesCss.includes('body.vk-review-sheet-open #mobile-bottom-nav'), 'Must hide mobile bottom nav while open');
    assert.ok(stylesCss.includes('body.vk-review-sheet-open #pdp-purchase-dock'), 'Must hide PDP purchase dock while open');
    assert.ok(appJs.includes('w-[36px] h-[4px] rounded-full bg-[#D2D2D2]'), 'Drag handle 36x4 #D2D2D2');
    assert.ok(appJs.includes('Write a review') && appJs.includes('#081D32'), 'Title & Submit navy #081D32');
    assert.ok(appJs.includes('#B18B45') && appJs.includes('#B9B9B9'), 'Stars gold #B18B45 & outline #B9B9B9');
    assert.ok(appJs.includes('#F5EFE2') && appJs.includes('#AB8B4F') && appJs.includes('#DDDDDD'), 'Tag pill & border tokens');
    assert.ok(appJs.includes('Product quality') && appJs.includes('Packaging') && appJs.includes('Design') && appJs.includes('Value for money'));
    assert.ok(appJs.includes('Share your experience...') && appJs.includes('rows="3"'));
    assert.ok(appJs.includes('Add photos') && appJs.includes('Optional'));
  });

  await t.test('3. Server-side verified purchase & duplicate prevention', () => {
    assert.ok(migrationSql.includes('uq_product_reviews_user_product UNIQUE (product_id, user_id)'));
    assert.ok(migrationSql.includes('submit_product_review'));
    assert.ok(storeBridgeJs.includes("fetch('/api/submit-review'"));
  });

  await t.test('4. Google product visibility: crawlable /product/:id, canonical, JSON-LD & clean sitemap', async () => {
    assert.ok(vercelJson.includes('"/product/:id"') && vercelJson.includes('"/api/product-page?id=:id"'));
    assert.ok(vercelJson.includes('"/sitemap.xml"') && vercelJson.includes('"/api/sitemap.xml"'));
    assert.ok(appJs.includes('`${siteUrl}/product/${encodeURIComponent(activeProduct.id)}`'));

    const origSupaReq = OrderService.supabaseRequest;
    OrderService.supabaseRequest = async (endpoint) => {
      if (endpoint.startsWith('products?id=eq.')) {
        return {
          data: [{
            id: 'vk-cat-res-201',
            sku: 'VK-RES-201',
            name: 'Vistāra Krafts 2:1 High-Gloss Epoxy Resin',
            subtitle: 'Crystal clear 2:1 epoxy resin',
            brand: 'Vistāra Krafts',
            category: 'casting',
            price: 599,
            in_stock: true,
            stock: 12,
            image: 'https://www.vistarakrafts.com/resin.jpg'
          }],
          status: 200
        };
      }
      return {
        data: [{ id: 'vk-cat-res-201', name: 'Vistāra Krafts 2:1 High-Gloss Epoxy Resin', image: 'https://www.vistarakrafts.com/resin.jpg', updated_at: '2026-12-04T00:00:00Z' }],
        status: 200
      };
    };

    try {
      let status200 = 0;
      let htmlBody = '';
      const mockRes = {
        headers: {},
        setHeader(k, v) { this.headers[k] = v; },
        status(code) { status200 = code; return this; },
        send(body) { htmlBody = body; return this; }
      };
      await productPageHandler({ query: { id: 'vk-cat-res-201' } }, mockRes);
      assert.strictEqual(status200, 200);
      assert.ok(htmlBody.includes('<link rel="canonical" href="https://www.vistarakrafts.com/product/vk-cat-res-201">'));
      assert.ok(htmlBody.includes('"@type":"Product"') && htmlBody.includes('"@type":"Offer"'));
      assert.ok(!htmlBody.includes('aggregateRating'), 'Must never fabricate ratings');

      let xmlStatus = 0;
      let xmlBody = '';
      const mockXmlRes = {
        setHeader() {},
        status(code) { xmlStatus = code; return this; },
        send(body) { xmlBody = body; return this; }
      };
      await sitemapHandler({}, mockXmlRes);
      assert.strictEqual(xmlStatus, 200);
      assert.ok(xmlBody.includes('https://www.vistarakrafts.com/product/vk-cat-res-201'));
      assert.ok(!xmlBody.includes('/#/product/'), 'Sitemap must not use hash product URLs');
    } finally {
      OrderService.supabaseRequest = origSupaReq;
    }
  });

  await t.test('5. api/submit-review.js uses SECURITY DEFINER RPC with user JWT (avoids 42501 / PGRST205)', async () => {
    const origFetch = global.fetch;
    const mockResFactory = () => {
      const out = { statusCode: 0, body: null };
      const res = {
        setHeader() {},
        status(code) { out.statusCode = code; return res; },
        json(obj) { out.body = obj; return res; },
        end() { return res; }
      };
      return { res, out };
    };

    // A. Unauthenticated request rejected with 401
    {
      const { res, out } = mockResFactory();
      await submitReviewHandler({ method: 'POST', headers: {}, body: {} }, res);
      assert.strictEqual(out.statusCode, 401);
      assert.strictEqual(out.body.code, 'AUTH_REQUIRED');
    }

    // B. Authenticated submit calls /rest/v1/rpc/submit_product_review (never direct anon table POST)
    try {
      let calledRpc = false;
      let rpcAuthHeader = '';
      global.fetch = async (url, init = {}) => {
        const sUrl = String(url);
        if (sUrl.includes('/auth/v1/user')) {
          return {
            ok: true,
            json: async () => ({ id: 'user-uuid-123', email: 'buyer@example.com' })
          };
        }
        if (sUrl.includes('/rest/v1/rpc/submit_verified_product_review') || sUrl.includes('/rest/v1/rpc/submit_product_review')) {
          calledRpc = true;
          rpcAuthHeader = init.headers?.Authorization || '';
          const parsedBody = JSON.parse(init.body || '{}');
          assert.strictEqual(parsedBody.p_rating, 4.5);
          return {
            ok: true,
            status: 200,
            text: async () => JSON.stringify({
              success: true,
              review: {
                id: 'rev-uuid-1',
                productId: 'vk-cat-res-201',
                author: 'buyer',
                rating: 4.5,
                tags: ['Product quality'],
                text: 'Crystal clear finish!',
                photos: [],
                verified: true,
                createdAt: '2026-12-04T00:00:00Z'
              }
            })
          };
        }
        throw new Error(`Unexpected fetch URL: ${sUrl}`);
      };

      const { res, out } = mockResFactory();
      await submitReviewHandler({
        method: 'POST',
        headers: { authorization: 'Bearer test-user-jwt' },
        body: {
          productId: 'vk-cat-res-201',
          rating: 4.5,
          tags: ['Product quality'],
          text: 'Crystal clear finish!',
          photos: []
        }
      }, res);
      assert.strictEqual(calledRpc, true);
      assert.strictEqual(rpcAuthHeader, 'Bearer test-user-jwt');
      assert.strictEqual(out.statusCode, 200);
      assert.strictEqual(out.body.success, true);
      assert.strictEqual(out.body.review.verified, true);
      assert.strictEqual(out.body.review.rating, 4.5);

      // B2. Unverified buyer rejected with 403 VERIFIED_PURCHASE_REQUIRED
      global.fetch = async (url) => {
        const sUrl = String(url);
        if (sUrl.includes('/auth/v1/user')) {
          return { ok: true, json: async () => ({ id: 'user-uuid-999', email: 'nonbuyer@example.com' }) };
        }
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({
            success: false,
            code: 'VERIFIED_PURCHASE_REQUIRED',
            error: 'Only verified customers who purchased this product can leave a review.'
          })
        };
      };
      const nonBuyer = mockResFactory();
      await submitReviewHandler({
        method: 'POST',
        headers: { authorization: 'Bearer test-user-jwt' },
        body: { productId: 'vk-cat-res-201', rating: 5, text: 'Never bought this!' }
      }, nonBuyer.res);
      assert.strictEqual(nonBuyer.out.statusCode, 403);
      assert.strictEqual(nonBuyer.out.body.code, 'VERIFIED_PURCHASE_REQUIRED');

      // C. Duplicate review returns 409
      global.fetch = async (url) => {
        const sUrl = String(url);
        if (sUrl.includes('/auth/v1/user')) {
          return { ok: true, json: async () => ({ id: 'user-uuid-123', email: 'buyer@example.com' }) };
        }
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({
            success: false,
            code: 'DUPLICATE_REVIEW',
            error: 'You have already submitted a review for this product.'
          })
        };
      };
      const dup = mockResFactory();
      await submitReviewHandler({
        method: 'POST',
        headers: { authorization: 'Bearer test-user-jwt' },
        body: { productId: 'vk-cat-res-201', rating: 5, text: 'Crystal clear finish!' }
      }, dup.res);
      assert.strictEqual(dup.out.statusCode, 409);
      assert.strictEqual(dup.out.body.code, 'DUPLICATE_REVIEW');

      // D. Raw PostgREST error is sanitized on 500
      global.fetch = async (url) => {
        const sUrl = String(url);
        if (sUrl.includes('/auth/v1/user')) {
          return { ok: true, json: async () => ({ id: 'user-uuid-123', email: 'buyer@example.com' }) };
        }
        return {
          ok: false,
          status: 404,
          text: async () => JSON.stringify({ code: 'PGRST205', message: 'Could not find table' })
        };
      };
      const fail = mockResFactory();
      await submitReviewHandler({
        method: 'POST',
        headers: { authorization: 'Bearer test-user-jwt' },
        body: { productId: 'vk-cat-res-201', rating: 5, text: 'Crystal clear finish!' }
      }, fail.res);
      assert.strictEqual(fail.out.statusCode, 500);
      assert.ok(!String(fail.out.body.error).includes('PGRST205'));
      assert.ok(!String(fail.out.body.error).includes('42501'));
    } finally {
      global.fetch = origFetch;
    }
  });

  await t.test('6. PhotoReviewForm uses Vistara Krafts palette, TypeScript components/ui structure & verified-buyer UI gate', () => {
    const formTsx = fs.readFileSync(path.join(STOREFRONT_ROOT, 'components', 'ui', 'photo-review-form.tsx'), 'utf8');
    const mountTsx = fs.readFileSync(path.join(STOREFRONT_ROOT, 'src', 'review-sheet-mount.tsx'), 'utf8');
    const indexHtml = fs.readFileSync(path.join(STOREFRONT_ROOT, 'index.html'), 'utf8');

    assert.ok(formTsx.includes('#031a38') && formTsx.includes('#B18B45'), 'Must use Vistara navy & brass gold palette');
    assert.ok(!formTsx.includes('#5a49f0') && !formTsx.includes('#ff6b6b'), 'Must NOT contain foreign neon purple/coral colors');
    assert.ok(formTsx.includes('export function PhotoReviewForm'), 'Must export PhotoReviewForm component');
    assert.ok(formTsx.includes('min-h-11') && formTsx.includes('min-h-12') && formTsx.includes('safe-area-inset-bottom'), 'Must enforce mobile-first touch targets & safe area padding');
    assert.ok(formTsx.includes('rows={2}') && formTsx.includes('placeholder="What did you like?"'), 'Must use 2-line auto-growing textarea with "What did you like?" placeholder');
    assert.ok(formTsx.includes('＋ Add photos') && !formTsx.includes('h-1.5 flex-1 overflow-hidden rounded-full'), 'Must use compact Add photos button and remove character progress bar');
    assert.ok(!mountTsx.includes('Only verified buyers can share feedback & studio finish photos.'), 'Must remove subtitle paragraph from review sheet');
    const mobileNavTsx = fs.readFileSync(path.join(STOREFRONT_ROOT, 'src', 'mobile-nav-mount.tsx'), 'utf8');
    assert.ok(mountTsx.includes('@/components/ui/photo-review-form'), 'Mount script must import @/components/ui/photo-review-form');
    assert.ok(
      indexHtml.includes('./src/review-sheet-mount.tsx') || mobileNavTsx.includes('./review-sheet-mount.tsx'),
      'Storefront must load React review sheet mount on demand'
    );
    assert.ok(appJs.includes('checkVerifiedPurchase') && appJs.includes('pdp-verified-buyer-notice'), 'PDP must enforce verified customer review check');
  });
});
