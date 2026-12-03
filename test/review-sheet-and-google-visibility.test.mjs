import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import productPageHandler from '../api/product-page.js';
import sitemapHandler from '../api/sitemap.xml.js';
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
});
