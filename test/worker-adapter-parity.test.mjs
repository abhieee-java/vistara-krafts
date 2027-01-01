import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import worker from '../worker/index.js';
import { CONFIG, setRuntimeEnv, clearRuntimeEnv } from '../server/config.js';
import { razorpayService } from '../server/razorpay-service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function createMockAssets(files = {}) {
  const defaultFiles = {
    '/index.html': { body: '<!doctype html><html><body>Storefront SPA</body></html>', type: 'text/html; charset=utf-8' },
    '/about.html': { body: '<!doctype html><html><body>About Vistara Krafts</body></html>', type: 'text/html; charset=utf-8' },
    '/privacy.html': { body: '<!doctype html><html><body>Privacy</body></html>', type: 'text/html; charset=utf-8' },
    '/terms.html': { body: '<!doctype html><html><body>Terms</body></html>', type: 'text/html; charset=utf-8' },
    '/editorial-policy.html': { body: '<!doctype html><html><body>Editorial</body></html>', type: 'text/html; charset=utf-8' },
    '/404.html': { body: '<!doctype html><html><body>Error 404</body></html>', type: 'text/html; charset=utf-8' },
    '/sw.js': { body: 'self.addEventListener("install", () => {});', type: 'application/javascript; charset=utf-8' },
    '/app.js': { body: 'console.log("app");', type: 'application/javascript; charset=utf-8' },
    '/assets/index-abc123.js': { body: 'console.log("bundle");', type: 'application/javascript; charset=utf-8' },
    '/vistara-krafts-logo.jpg': { body: 'JPEG_BYTES', type: 'image/jpeg' },
    '/robots.txt': { body: 'User-agent: *\nAllow: /\n', type: 'text/plain; charset=utf-8' },
    ...files
  };

  return {
    async fetch(reqOrUrl) {
      const url = typeof reqOrUrl === 'string' ? new URL(reqOrUrl) : new URL(reqOrUrl.url);
      const entry = defaultFiles[url.pathname];
      if (!entry) {
        return new Response('Not Found', { status: 404 });
      }
      return new Response(reqOrUrl.method === 'HEAD' ? null : entry.body, {
        status: 200,
        headers: { 'Content-Type': entry.type }
      });
    }
  };
}

test('Cloudflare Worker Adapter & vercel.json Parity Suite', async (t) => {
  t.afterEach(() => {
    clearRuntimeEnv();
  });

  await t.test('1. Dynamic runtime env resolution in server/config.js and singleton razorpayService', () => {
    const secret = 'rzp_test_worker_secret_123';
    const webhookSecret = 'rzp_wh_worker_secret_456';
    setRuntimeEnv({
      RAZORPAY_KEY_ID: 'rzp_test_dynamic_id',
      RAZORPAY_KEY_SECRET: secret,
      RAZORPAY_WEBHOOK_SECRET: webhookSecret,
      SITE_URL: 'https://www.vistarakrafts.com'
    });

    assert.strictEqual(CONFIG.RAZORPAY_KEY_ID, 'rzp_test_dynamic_id');
    assert.strictEqual(CONFIG.RAZORPAY_KEY_SECRET, secret);
    assert.strictEqual(CONFIG.RAZORPAY_WEBHOOK_SECRET, webhookSecret);
    assert.strictEqual(razorpayService.keyId, 'rzp_test_dynamic_id');
    assert.strictEqual(razorpayService.keySecret, secret);
    assert.strictEqual(razorpayService.webhookSecret, webhookSecret);

    const payload = JSON.stringify({ event: 'payment.captured', id: 'evt_test_1' });
    const sig = crypto.createHmac('sha256', webhookSecret).update(payload).digest('hex');
    assert.strictEqual(razorpayService.verifyWebhookSignature(payload, sig), true);
    assert.strictEqual(razorpayService.verifyWebhookSignature(payload, '0'.repeat(sig.length)), false);
  });

  await t.test('2. Apex vistarakrafts.com redirects 301 to www, while staging workers.dev does not redirect', async () => {
    const env = { ASSETS: createMockAssets(), NOINDEX_STAGING: 'false' };

    const apexRes = await worker.fetch(new Request('https://vistarakrafts.com/catalog?sort=price'), env, {});
    assert.strictEqual(apexRes.status, 301);
    assert.strictEqual(apexRes.headers.get('location'), 'https://www.vistarakrafts.com/catalog?sort=price');

    const stagingRes = await worker.fetch(new Request('https://vistara-krafts-storefront-staging.example.workers.dev/'), {
      ASSETS: createMockAssets(),
      NOINDEX_STAGING: 'true'
    }, {});
    assert.strictEqual(stagingRes.status, 200);
    assert.strictEqual(stagingRes.headers.get('x-robots-tag'), 'noindex, nofollow');
  });

  await t.test('3. Clean URLs, Auth SPA rewrites, 404.html status, security & cache headers match vercel.json', async () => {
    const env = { ASSETS: createMockAssets(), NOINDEX_STAGING: 'false' };

    const homeRes = await worker.fetch(new Request('https://www.vistarakrafts.com/'), env, {});
    assert.strictEqual(homeRes.status, 200);
    assert.strictEqual(homeRes.headers.get('cache-control'), 'public, max-age=0, must-revalidate');
    assert.strictEqual(homeRes.headers.get('x-content-type-options'), 'nosniff');
    assert.strictEqual(homeRes.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.ok(homeRes.headers.get('content-security-policy')?.includes('https://checkout.razorpay.com'));
    assert.strictEqual(homeRes.headers.get('x-robots-tag'), null);

    const aboutRes = await worker.fetch(new Request('https://www.vistarakrafts.com/about'), env, {});
    assert.strictEqual(aboutRes.status, 200);
    assert.ok((await aboutRes.text()).includes('About Vistara Krafts'));

    const aboutSlashRes = await worker.fetch(new Request('https://www.vistarakrafts.com/about/'), env, {});
    assert.strictEqual(aboutSlashRes.status, 301);
    assert.strictEqual(aboutSlashRes.headers.get('location'), 'https://www.vistarakrafts.com/about');

    // Conditional If-None-Match returning 304 must NEVER fall through to 404
    const env304 = {
      ...env,
      ASSETS: {
        async fetch(req) {
          const u = new URL(req.url);
          if (u.pathname === '/about.html' && req.headers.get('if-none-match') === '"etag-about-1"') {
            return new Response(null, { status: 304, headers: { ETag: '"etag-about-1"' } });
          }
          return env.ASSETS.fetch(req);
        }
      }
    };
    const about304Res = await worker.fetch(
      new Request('https://www.vistarakrafts.com/about', { headers: { 'If-None-Match': '"etag-about-1"' } }),
      env304,
      {}
    );
    assert.strictEqual(about304Res.status, 304);

    const verifyRes = await worker.fetch(new Request('https://www.vistarakrafts.com/auth/callback'), env, {});
    assert.strictEqual(verifyRes.status, 200);
    assert.ok((await verifyRes.text()).includes('Storefront SPA'));

    const swRes = await worker.fetch(new Request('https://www.vistarakrafts.com/sw.js'), env, {});
    assert.strictEqual(swRes.status, 200);
    assert.strictEqual(swRes.headers.get('cache-control'), 'no-cache, no-store, must-revalidate');

    const bundleRes = await worker.fetch(new Request('https://www.vistarakrafts.com/assets/index-abc123.js'), env, {});
    assert.strictEqual(bundleRes.status, 200);
    assert.strictEqual(bundleRes.headers.get('cache-control'), 'public, max-age=31536000, immutable');

    const missingRes = await worker.fetch(new Request('https://www.vistarakrafts.com/nonexistent-page-xyz'), env, {});
    assert.strictEqual(missingRes.status, 404);
    assert.ok((await missingRes.text()).includes('Error 404'));

    const explicit404 = await worker.fetch(new Request('https://www.vistarakrafts.com/404'), env, {});
    assert.strictEqual(explicit404.status, 200);
  });

  await t.test('4. Staging robots.txt blocks crawlers; production robots.txt allows crawlers', async () => {
    const prodRes = await worker.fetch(new Request('https://www.vistarakrafts.com/robots.txt'), {
      ASSETS: createMockAssets(),
      NOINDEX_STAGING: 'false'
    }, {});
    assert.strictEqual(prodRes.status, 200);
    assert.ok((await prodRes.text()).includes('Allow: /'));

    const stagingRes = await worker.fetch(new Request('https://vistara-krafts-storefront-staging.example.workers.dev/robots.txt'), {
      ASSETS: createMockAssets(),
      NOINDEX_STAGING: 'true'
    }, {});
    assert.strictEqual(stagingRes.status, 200);
    assert.strictEqual(stagingRes.headers.get('x-robots-tag'), 'noindex, nofollow');
    assert.ok((await stagingRes.text()).includes('Disallow: /'));
  });

  await t.test('5. API routing, malformed JSON handling, rawBody webhook HMAC preservation & 404 unknown API', async () => {
    const env = {
      ASSETS: createMockAssets(),
      RAZORPAY_KEY_SECRET: 'test_key_sec',
      RAZORPAY_WEBHOOK_SECRET: 'test_wh_sec'
    };

    const unknownApi = await worker.fetch(new Request('https://www.vistarakrafts.com/api/unknown-endpoint'), env, {});
    assert.strictEqual(unknownApi.status, 404);
    const unknownJson = await unknownApi.json();
    assert.strictEqual(unknownJson.success, false);

    const badJsonOrder = await worker.fetch(new Request('https://www.vistarakrafts.com/api/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad json'
    }), env, {});
    assert.strictEqual(badJsonOrder.status, 400);
    const badJsonBody = await badJsonOrder.json();
    assert.strictEqual(badJsonBody.success, false);
    assert.match(badJsonBody.error, /Malformed JSON/i);

    // Webhook raw body preservation with non-normalized whitespace
    const rawWebhookPayload = '{\n  "id": "evt_raw_1",\n  "event": "unknown.noop",\n  "created_at": 1796490000\n}';
    const validSig = crypto.createHmac('sha256', 'test_wh_sec').update(rawWebhookPayload).digest('hex');

    const prevFetch = global.fetch;
    global.fetch = async () => new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
    try {
      const whRes = await worker.fetch(new Request('https://www.vistarakrafts.com/api/razorpay-webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-razorpay-signature': validSig
        },
        body: rawWebhookPayload
      }), env, {});
      assert.strictEqual(whRes.status, 200);
      const whJson = await whRes.json();
      assert.strictEqual(whJson.success, true);
      assert.strictEqual(whJson.event, 'unknown.noop');
    } finally {
      global.fetch = prevFetch;
    }
  });

  await t.test('6. Storage proxy (/cdn-assets/* & /storage/*) and /api/download preserve HEAD, Range, and sanitize traversal', async () => {
    const prevFetch = global.fetch;
    const requestedUrls = [];
    global.fetch = async (targetUrl, init) => {
      requestedUrls.push({ url: String(targetUrl), method: init?.method, range: init?.headers?.get?.('Range') });
      return new Response(init?.method === 'HEAD' ? null : 'IMG_DATA', {
        status: init?.headers?.get?.('Range') ? 206 : 200,
        headers: {
          'Content-Type': 'image/webp',
          'Content-Length': '8',
          'ETag': '"mock-etag"'
        }
      });
    };

    try {
      const env = { ASSETS: createMockAssets(), SUPABASE_URL: 'https://niamxrskqhjvzwxomxrx.supabase.co' };
      const proxyRes = await worker.fetch(new Request('https://www.vistarakrafts.com/cdn-assets/product-images/../folder/pic.webp', {
        method: 'HEAD',
        headers: { Range: 'bytes=0-3' }
      }), env, {});
      assert.strictEqual(proxyRes.status, 206);
      assert.strictEqual(proxyRes.headers.get('content-type'), 'image/webp');
      assert.ok(!requestedUrls[0].url.includes('..'));
      assert.strictEqual(requestedUrls[0].method, 'HEAD');
      assert.strictEqual(requestedUrls[0].range, 'bytes=0-3');

      const dlRes = await worker.fetch(new Request('https://www.vistarakrafts.com/api/download?bucket=product-images&file=pic.webp&download=1'), env, {});
      assert.strictEqual(dlRes.status, 200);
      assert.match(dlRes.headers.get('content-disposition') || '', /attachment; filename="pic\.webp"/);
    } finally {
      global.fetch = prevFetch;
    }
  });

  await t.test('7. server/config.js does not bundle or read .env in Workers mode', () => {
    const configSource = fs.readFileSync(path.join(ROOT, 'server/config.js'), 'utf8');
    assert.ok(configSource.includes('isWorkersRuntime()'));
    assert.ok(configSource.includes('if (isWorkersRuntime()) return;'));
  });

  await t.test('8. Security & Exhaustion Guards: Private no-store, 413 payload cap, and 429 rate limit', async () => {
    const env = {
      ASSETS: createMockAssets(),
      RAZORPAY_WEBHOOK_SECRET: 'test_purge_secret_123'
    };

    const bigBody = JSON.stringify({ pad: 'a'.repeat(140 * 1024) });
    const oversizedRes = await worker.fetch(new Request('https://www.vistarakrafts.com/api/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': String(bigBody.length) },
      body: bigBody
    }), env, {});
    assert.strictEqual(oversizedRes.status, 413);
    assert.match(oversizedRes.headers.get('cache-control') || '', /no-store/);
    assert.match(oversizedRes.headers.get('cache-control') || '', /private/);

    const testIp = '198.51.100.77';
    let lastRateRes = null;
    for (let i = 0; i < 16; i++) {
      lastRateRes = await worker.fetch(new Request('https://www.vistarakrafts.com/api/send-verification-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': testIp },
        body: '{}'
      }), env, {});
    }
    assert.strictEqual(lastRateRes.status, 429);
    assert.ok(Number(lastRateRes.headers.get('retry-after')) >= 1);
    assert.match(lastRateRes.headers.get('cache-control') || '', /no-store/);
  });

  await t.test('9. Edge Cache HIT/MISS, Authorized /api/cache-purge, and Static Asset Worker Bypass', async () => {
    const cacheStore = new Map();
    const prevCaches = globalThis.caches;
    globalThis.caches = {
      default: {
        match: async (req) => {
          const hit = cacheStore.get(typeof req === 'string' ? req : req.url);
          return hit ? hit.clone() : undefined;
        },
        put: async (req, res) => {
          cacheStore.set(typeof req === 'string' ? req : req.url, res.clone());
        },
        delete: async (req) => cacheStore.delete(typeof req === 'string' ? req : req.url)
      }
    };

    const prevFetch = global.fetch;
    let upstreamCount = 0;
    global.fetch = async () => {
      upstreamCount += 1;
      return new Response('WEBP_IMAGE_BYTES', {
        status: 200,
        headers: { 'Content-Type': 'image/webp', 'ETag': '"v1"' }
      });
    };

    try {
      const env = {
        ASSETS: createMockAssets(),
        SUPABASE_URL: 'https://niamxrskqhjvzwxomxrx.supabase.co',
        RAZORPAY_WEBHOOK_SECRET: 'purge_secret_abc'
      };
      const pending = [];
      const ctx = { waitUntil: (p) => pending.push(p) };

      const missRes = await worker.fetch(new Request('https://www.vistarakrafts.com/cdn-assets/product-images/vase.webp'), env, ctx);
      assert.strictEqual(missRes.status, 200);
      assert.strictEqual(missRes.headers.get('x-vk-cache'), 'MISS');
      await Promise.all(pending);

      const hitRes = await worker.fetch(new Request('https://www.vistarakrafts.com/cdn-assets/product-images/vase.webp'), env, ctx);
      assert.strictEqual(hitRes.status, 200);
      assert.strictEqual(hitRes.headers.get('x-vk-cache'), 'HIT');
      assert.strictEqual(upstreamCount, 1);

      const unauthPurge = await worker.fetch(new Request('https://www.vistarakrafts.com/api/cache-purge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paths: ['/cdn-assets/product-images/vase.webp'] })
      }), env, ctx);
      assert.strictEqual(unauthPurge.status, 401);

      const authPurge = await worker.fetch(new Request('https://www.vistarakrafts.com/api/cache-purge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-vk-purge-secret': 'purge_secret_abc' },
        body: JSON.stringify({ paths: ['/cdn-assets/product-images/vase.webp'] })
      }), env, ctx);
      assert.strictEqual(authPurge.status, 200);
      const purgeJson = await authPurge.json();
      assert.strictEqual(purgeJson.purged[0].deleted, true);

      const wranglerCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'wrangler.jsonc'), 'utf8'));
      assert.ok(Array.isArray(wranglerCfg.assets.run_worker_first), 'run_worker_first must be an explicit route array so static assets bypass Worker');
      assert.ok(fs.existsSync(path.join(ROOT, 'public/_headers')), 'public/_headers must exist for edge-served static assets');
    } finally {
      global.fetch = prevFetch;
      globalThis.caches = prevCaches;
    }
  });
});
