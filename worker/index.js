import createOrderHandler from '../api/create-order.js';
import verifyPaymentHandler from '../api/verify-payment.js';
import paymentFailedHandler from '../api/payment-failed.js';
import razorpayWebhookHandler from '../api/razorpay-webhook.js';
import downloadHandler from '../api/download.js';
import productPageHandler from '../api/product-page.js';
import sitemapHandler from '../api/sitemap.xml.js';
import submitReviewHandler from '../api/submit-review.js';
import sendWelcomeEmailHandler from '../api/send-welcome-email.js';
import sendVerificationOtpHandler from '../api/send-verification-otp.js';
import verifyEmailOtpHandler from '../api/verify-email-otp.js';
import requestPasswordResetHandler from '../api/request-password-reset.js';
import registerUserHandler from '../api/register-user.js';
import authEmailHintHandler from '../api/auth-email-hint.js';
import customStudioPiecesHandler from '../api/custom-studio-pieces.js';
import customStudioRequestsHandler from '../api/custom-studio-requests.js';
import customStudioUploadHandler from '../api/custom-studio-upload.js';
import customOrderUploadHandler from '../api/custom-order-upload.js';
import customOrderFileHandler from '../api/custom-order-file.js';
import { invokeNodeHandler, syncWorkerEnv } from './node-adapter.js';

globalThis.__CF_WORKER__ = true;

const API_ROUTES = new Map([
  ['/api/create-order', createOrderHandler],
  ['/api/verify-payment', verifyPaymentHandler],
  ['/api/payment-failed', paymentFailedHandler],
  ['/api/razorpay-webhook', razorpayWebhookHandler],
  ['/api/download', downloadHandler],
  ['/api/product-page', productPageHandler],
  ['/api/sitemap.xml', sitemapHandler],
  ['/api/submit-review', submitReviewHandler],
  ['/api/send-welcome-email', sendWelcomeEmailHandler],
  ['/api/send-verification-otp', sendVerificationOtpHandler],
  ['/api/verify-email-otp', verifyEmailOtpHandler],
  ['/api/request-password-reset', requestPasswordResetHandler],
  ['/api/register-user', registerUserHandler],
  ['/api/auth-email-hint', authEmailHintHandler],
  ['/api/custom-studio/pieces', customStudioPiecesHandler],
  ['/api/custom-studio/requests', customStudioRequestsHandler],
  ['/api/custom-studio/upload', customStudioUploadHandler],
  ['/api/custom-order-upload', customOrderUploadHandler],
  ['/api/custom-order-file', customOrderFileHandler]
]);

const DEFAULT_SUPABASE_URL = 'https://niamxrskqhjvzwxomxrx.supabase.co';
const PUBLIC_CACHEABLE_APIS = new Set(['/api/download', '/api/product-page', '/api/sitemap.xml']);
const REVIEW_MAX_BODY_BYTES = 4 * 1024 * 1024; // 4 MB cap for photo review uploads
const EDGE_RATE_BUCKETS = new Map();
const RATE_LIMIT_CLEANUP_THRESHOLD = 500;

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(self)',
  'Content-Security-Policy':
    "default-src 'self' https: data: blob: 'unsafe-inline' 'unsafe-eval'; img-src 'self' https: data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://checkout.razorpay.com https://cdn.jsdelivr.net https://static.cloudflareinsights.com https://www.clarity.ms https://*.clarity.ms https://www.googletagmanager.com https://*.google-analytics.com https://connect.facebook.net https://www.ascii-magic.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; connect-src 'self' https: wss: https://*.clarity.ms https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://www.facebook.com; frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com; object-src 'none'; base-uri 'self';"
};

const IMMUTABLE_EXT_RE = /\.(woff2|woff|ttf|svg|jpg|jpeg|png|webp|avif|ico)$/i;
const REVALIDATE_EXT_RE = /\.(css|js|html)$/i;

function isStagingOrPreview(url, env) {
  if (String(env?.NOINDEX_STAGING || '').toLowerCase() === 'true') return true;
  const host = url.hostname.toLowerCase();
  return host.endsWith('.workers.dev') || host.startsWith('staging.');
}

function applySecurityAndCacheHeaders(response, pathname, url, env, options = {}) {
  const headers = new Headers(response.headers);

  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(key)) {
      headers.set(key, value);
    }
  }

  if (options.applyCacheRules !== false) {
    if (pathname === '/sw.js') {
      headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    } else if (pathname.startsWith('/assets/') || IMMUTABLE_EXT_RE.test(pathname)) {
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (pathname === '/' || REVALIDATE_EXT_RE.test(pathname) || options.isHtml) {
      headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
    }
  }

  if (options.isApi) {
    if (options.publicApi) {
      if (!headers.has('Cache-Control')) {
        headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
      }
    } else {
      headers.set('Cache-Control', 'private, no-store, no-cache, must-revalidate, max-age=0');
      headers.set('Pragma', 'no-cache');
      headers.set('Vary', 'Authorization, Cookie');
    }
  }

  if (isStagingOrPreview(url, env)) {
    headers.set('X-Robots-Tag', 'noindex, nofollow');
  }

  return new Response(response.body, {
    status: options.statusOverride ?? response.status,
    statusText: response.statusText,
    headers
  });
}

function getEdgeCache() {
  try {
    return typeof caches !== 'undefined' && caches.default ? caches.default : null;
  } catch (_e) {
    return null;
  }
}

function buildCacheRequest(url) {
  const cleanUrl = new URL(url.toString());
  cleanUrl.searchParams.delete('refresh');
  return new Request(cleanUrl.toString(), { method: 'GET' });
}

function safeWaitUntil(ctx, promise) {
  try {
    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(promise);
    }
  } catch (_e) {}
}

function constantTimeEquals(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function checkEdgeRateLimit(request, pathname) {
  if (pathname === '/api/razorpay-webhook' || PUBLIC_CACHEABLE_APIS.has(pathname)) {
    return { allowed: true };
  }
  const clientIp =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-real-ip') ||
    (request.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  // Skip isolate-level throttling if no client IP header exists (e.g. unit tests)
  if (!clientIp) return { allowed: true };

  let group = 'default';
  let maxRequests = 40;
  const windowMs = 60 * 1000;
  if (pathname === '/api/send-verification-otp' || pathname === '/api/verify-email-otp' || pathname === '/api/request-password-reset' || pathname === '/api/register-user' || pathname === '/api/auth-email-hint') {
    group = 'otp';
    maxRequests = 15;
  } else if (pathname === '/api/create-order' || pathname === '/api/verify-payment' || pathname === '/api/payment-failed') {
    group = 'checkout';
    maxRequests = 25;
  }

  const now = Date.now();
  if (EDGE_RATE_BUCKETS.size > RATE_LIMIT_CLEANUP_THRESHOLD) {
    for (const [k, entry] of EDGE_RATE_BUCKETS.entries()) {
      if (!entry || now - entry.windowStart >= windowMs) {
        EDGE_RATE_BUCKETS.delete(k);
      }
    }
  }

  const key = `${group}:${clientIp}`;
  let entry = EDGE_RATE_BUCKETS.get(key);
  if (!entry || now - entry.windowStart >= windowMs) {
    entry = { count: 1, windowStart: now };
    EDGE_RATE_BUCKETS.set(key, entry);
    return { allowed: true };
  }

  entry.count += 1;
  if (entry.count > maxRequests) {
    const retryAfter = Math.max(1, Math.ceil((entry.windowStart + windowMs - now) / 1000));
    return { allowed: false, retryAfter };
  }
  return { allowed: true };
}

async function handleCachePurge(request, url, env) {
  if (request.method.toUpperCase() !== 'POST') {
    return new Response(JSON.stringify({ success: false, error: 'Method Not Allowed. Use POST.' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }
  const authHeader = request.headers.get('authorization') || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const providedSecret = bearer || request.headers.get('x-vk-purge-secret') || '';
  const validSecrets = [env?.SUPABASE_SERVICE_ROLE_KEY, env?.RAZORPAY_WEBHOOK_SECRET].filter(
    (s) => typeof s === 'string' && s.length > 0
  );
  const isAuthorized = validSecrets.some((sec) => constantTimeEquals(providedSecret, sec));
  if (!isAuthorized) {
    return new Response(JSON.stringify({ success: false, error: 'Unauthorized cache purge request.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }

  let body = {};
  try {
    body = await request.json();
  } catch (_e) {}

  const rawPaths = Array.isArray(body?.paths) && body.paths.length > 0 ? body.paths : ['/sitemap.xml'];
  const edgeCache = getEdgeCache();
  const purged = [];
  if (edgeCache) {
    for (const p of rawPaths.slice(0, 50)) {
      const normalized = String(p || '').startsWith('/') ? String(p) : `/${String(p || '')}`;
      const targetUrl = new URL(normalized, url.origin);
      const deleted = await edgeCache.delete(buildCacheRequest(targetUrl));
      purged.push({ path: normalized, deleted: Boolean(deleted) });
    }
  }
  return new Response(JSON.stringify({ success: true, purged }), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

async function handleStorageProxy(request, url, env, ctx, prefix) {
  const method = request.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    return new Response(JSON.stringify({ success: false, error: 'Method Not Allowed. Use GET or HEAD.' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }

  const rest = url.pathname.slice(prefix.length);
  const slashIdx = rest.indexOf('/');
  if (slashIdx <= 0 || slashIdx === rest.length - 1) {
    return new Response(JSON.stringify({ success: false, error: 'Invalid storage path.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }

  const rawBucket = rest.slice(0, slashIdx);
  const rawObjectPath = rest.slice(slashIdx + 1);
  const cleanBucket = rawBucket.replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanPath = rawObjectPath.replace(/\.\./g, '').replace(/^\/+/, '');
  if (!cleanBucket || !cleanPath) {
    return new Response(JSON.stringify({ success: false, error: 'Invalid storage path.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }

  const rangeHeader = request.headers.get('range');
  const ifNoneMatch = request.headers.get('if-none-match');
  const bypassCache = url.searchParams.get('refresh') === '1';
  const edgeCache = !rangeHeader && !bypassCache ? getEdgeCache() : null;
  const cacheReq = edgeCache ? buildCacheRequest(url) : null;

  if (edgeCache && cacheReq) {
    const cached = await edgeCache.match(cacheReq);
    if (cached) {
      const hitHeaders = new Headers(cached.headers);
      hitHeaders.set('X-VK-Cache', 'HIT');
      if (ifNoneMatch && hitHeaders.get('etag') === ifNoneMatch) {
        return new Response(null, { status: 304, headers: hitHeaders });
      }
      return new Response(method === 'HEAD' ? null : cached.body, {
        status: cached.status,
        headers: hitHeaders
      });
    }
  }

  const supabaseUrl = String(env?.SUPABASE_URL || env?.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/$/, '');
  const targetUrl = `${supabaseUrl}/storage/v1/object/public/${cleanBucket}/${cleanPath}${url.search}`;

  const upstreamHeaders = new Headers({ 'User-Agent': 'VistaraKrafts-Cloudflare-Proxy/1.0' });
  if (rangeHeader) upstreamHeaders.set('Range', rangeHeader);
  if (ifNoneMatch) upstreamHeaders.set('If-None-Match', ifNoneMatch);

  const upstreamResponse = await fetch(targetUrl, {
    method,
    headers: upstreamHeaders
  });

  const outHeaders = new Headers();
  const passthroughHeaders = [
    'content-type',
    'content-length',
    'content-range',
    'accept-ranges',
    'etag',
    'last-modified',
    'cache-control'
  ];
  for (const h of passthroughHeaders) {
    const val = upstreamResponse.headers.get(h);
    if (val) outHeaders.set(h, val);
  }
  outHeaders.set('Access-Control-Allow-Origin', '*');
  if (upstreamResponse.ok) {
    outHeaders.delete('pragma');
    outHeaders.delete('expires');
    outHeaders.set('Cache-Control', 'public, max-age=31536000, immutable');
  }
  outHeaders.set('X-VK-Cache', 'MISS');

  const finalRes = new Response(method === 'HEAD' ? null : upstreamResponse.body, {
    status: upstreamResponse.status,
    headers: outHeaders
  });

  if (edgeCache && cacheReq && method === 'GET' && upstreamResponse.status === 200) {
    safeWaitUntil(ctx, edgeCache.put(cacheReq, finalRes.clone()));
  }

  return finalRes;
}

async function fetchAsset(env, request, targetPathname) {
  const assetUrl = new URL(request.url);
  assetUrl.pathname = targetPathname;
  assetUrl.search = '';
  const req = new Request(assetUrl.toString(), {
    method: request.method === 'HEAD' ? 'HEAD' : 'GET',
    headers: request.headers
  });
  return await env.ASSETS.fetch(req);
}

async function serve404(env, request, url, statusOverride = 404) {
  let notFoundRes = await fetchAsset(env, request, '/404.html');
  if (!notFoundRes.ok) {
    notFoundRes = new Response('<!doctype html><html><head><title>404 Not Found</title></head><body><h1>404 - Page Not Found</h1></body></html>', {
      status: statusOverride,
      headers: { 'Content-Type': 'text/html; charset=utf-8' }
    });
  }
  return applySecurityAndCacheHeaders(notFoundRes, '/404.html', url, env, {
    statusOverride,
    isHtml: true
  });
}

export default {
  async fetch(request, env, ctx) {
    syncWorkerEnv(env);
    const url = new URL(request.url);

    // 1. Canonical apex -> www redirect (matches vercel.json)
    if (url.hostname.toLowerCase() === 'vistarakrafts.com') {
      const target = `https://www.vistarakrafts.com${url.pathname}${url.search}`;
      return new Response('Redirecting...', {
        status: 301,
        headers: {
          Location: target,
          'Cache-Control': 'public, max-age=0, must-revalidate',
          'Strict-Transport-Security': 'max-age=63072000'
        }
      });
    }

    const pathname = url.pathname;

    // 2. API routes
    if (pathname.startsWith('/api/')) {
      if (pathname === '/api/cache-purge') {
        const purgeRes = await handleCachePurge(request, url, env);
        return applySecurityAndCacheHeaders(purgeRes, pathname, url, env, { applyCacheRules: false, isApi: true });
      }

      const rateCheck = checkEdgeRateLimit(request, pathname);
      if (!rateCheck.allowed) {
        const rateRes = new Response(
          JSON.stringify({
            success: false,
            error: `Too many requests. Please retry after ${rateCheck.retryAfter} seconds.`
          }),
          {
            status: 429,
            headers: {
              'Content-Type': 'application/json; charset=utf-8',
              'Retry-After': String(rateCheck.retryAfter)
            }
          }
        );
        return applySecurityAndCacheHeaders(rateRes, pathname, url, env, { applyCacheRules: false, isApi: true });
      }

      const handler = API_ROUTES.get(pathname);
      if (!handler) {
        const res404 = new Response(JSON.stringify({ success: false, error: 'Endpoint not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json; charset=utf-8' }
        });
        return applySecurityAndCacheHeaders(res404, pathname, url, env, { applyCacheRules: false, isApi: true });
      }
      const startedAt = Date.now();
      const maxBodyBytes = (pathname === '/api/submit-review' || pathname === '/api/custom-studio/upload' || pathname === '/api/custom-order-upload') ? REVIEW_MAX_BODY_BYTES : undefined;
      const apiRes = await invokeNodeHandler(handler, request, env, ctx, { maxBodyBytes });
      const durationMs = Date.now() - startedAt;
      if (apiRes.status >= 500 || durationMs > 1500) {
        console.log(JSON.stringify({ level: apiRes.status >= 500 ? 'error' : 'warn', route: pathname, status: apiRes.status, durationMs }));
      }
      return applySecurityAndCacheHeaders(apiRes, pathname, url, env, {
        applyCacheRules: false,
        isApi: true,
        publicApi: PUBLIC_CACHEABLE_APIS.has(pathname)
      });
    }

    // 3. Dynamic product SEO route & dynamic sitemap.xml (with edge cache + ?refresh=1 bypass)
    const productMatch = pathname.match(/^\/product\/([^/]+)\/?$/);
    if (productMatch) {
      const edgeCache = request.method === 'GET' && url.searchParams.get('refresh') !== '1' ? getEdgeCache() : null;
      const cacheReq = edgeCache ? buildCacheRequest(url) : null;
      if (edgeCache && cacheReq) {
        const cached = await edgeCache.match(cacheReq);
        if (cached) {
          const hitHeaders = new Headers(cached.headers);
          hitHeaders.set('X-VK-Cache', 'HIT');
          return new Response(cached.body, { status: cached.status, headers: hitHeaders });
        }
      }

      let decodedId = productMatch[1];
      try {
        decodedId = decodeURIComponent(productMatch[1]);
      } catch (_e) {}
      const productRes = await invokeNodeHandler(productPageHandler, request, env, ctx, {
        params: { id: decodedId }
      });
      const outRes = applySecurityAndCacheHeaders(productRes, pathname, url, env, { applyCacheRules: false });
      if (edgeCache && cacheReq && outRes.status === 200) {
        const toCache = outRes.clone();
        const outHeaders = new Headers(outRes.headers);
        outHeaders.set('X-VK-Cache', 'MISS');
        safeWaitUntil(ctx, edgeCache.put(cacheReq, toCache));
        return new Response(outRes.body, { status: outRes.status, headers: outHeaders });
      }
      return outRes;
    }

    if (pathname === '/sitemap.xml') {
      const edgeCache = request.method === 'GET' && url.searchParams.get('refresh') !== '1' ? getEdgeCache() : null;
      const cacheReq = edgeCache ? buildCacheRequest(url) : null;
      if (edgeCache && cacheReq) {
        const cached = await edgeCache.match(cacheReq);
        if (cached) {
          const hitHeaders = new Headers(cached.headers);
          hitHeaders.set('X-VK-Cache', 'HIT');
          return new Response(cached.body, { status: cached.status, headers: hitHeaders });
        }
      }

      const sitemapRes = await invokeNodeHandler(sitemapHandler, request, env, ctx);
      const outRes = applySecurityAndCacheHeaders(sitemapRes, pathname, url, env, { applyCacheRules: false });
      if (edgeCache && cacheReq && outRes.status === 200) {
        const toCache = outRes.clone();
        const outHeaders = new Headers(outRes.headers);
        outHeaders.set('X-VK-Cache', 'MISS');
        safeWaitUntil(ctx, edgeCache.put(cacheReq, toCache));
        return new Response(outRes.body, { status: outRes.status, headers: outHeaders });
      }
      return outRes;
    }

    // 4. Staging/Preview robots.txt protection
    if (pathname === '/robots.txt' && isStagingOrPreview(url, env)) {
      const stagingRobots = new Response('User-agent: *\nDisallow: /\n', {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store'
        }
      });
      return applySecurityAndCacheHeaders(stagingRobots, pathname, url, env, { applyCacheRules: false });
    }

    // 5. Supabase Public Storage Proxy rewrites
    if (pathname.startsWith('/cdn-assets/')) {
      const proxyRes = await handleStorageProxy(request, url, env, ctx, '/cdn-assets/');
      return applySecurityAndCacheHeaders(proxyRes, pathname, url, env, { applyCacheRules: false });
    }
    if (pathname.startsWith('/storage/')) {
      const proxyRes = await handleStorageProxy(request, url, env, ctx, '/storage/');
      return applySecurityAndCacheHeaders(proxyRes, pathname, url, env, { applyCacheRules: false });
    }

    // 6. Auth & SPA entry rewrites (/verify, /confirm, /reset-password, /auth/*)
    if (
      pathname === '/' ||
      pathname === '/verify' ||
      pathname === '/confirm' ||
      pathname === '/reset-password' ||
      pathname === '/auth' ||
      pathname.startsWith('/auth/')
    ) {
      const indexRes = await fetchAsset(env, request, '/index.html');
      return applySecurityAndCacheHeaders(indexRes, '/', url, env, { isHtml: true });
    }

    // 7. Explicit /404 route (matches Vercel rewrite /404 -> /404.html with 200)
    if (pathname === '/404' || pathname === '/404.html') {
      return await serve404(env, request, url, 200);
    }

    // 8. Static assets & clean URLs (.html)
    if (env.ASSETS) {
      let assetRes = await env.ASSETS.fetch(request);

      // Clean URL resolution (e.g., /about -> /about.html)
      if (assetRes.status === 404 && !pathname.endsWith('/') && !pathname.split('/').pop().includes('.')) {
        const cleanRes = await fetchAsset(env, request, `${pathname}.html`);
        if (cleanRes.ok) {
          return applySecurityAndCacheHeaders(cleanRes, `${pathname}.html`, url, env, { isHtml: true });
        }
      }

      if (assetRes.status !== 404) {
        const isHtml = (assetRes.headers.get('content-type') || '').includes('text/html');
        return applySecurityAndCacheHeaders(assetRes, pathname, url, env, { isHtml });
      }
    }

    // 9. Fallback to 404.html with HTTP 404 status (matches vercel.json)
    return await serve404(env, request, url);
  }
};
