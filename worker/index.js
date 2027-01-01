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

async function fetchAsset(env, request, targetPathname, opts = {}) {
  const assetUrl = new URL(request.url);
  assetUrl.pathname = targetPathname;
  assetUrl.search = '';
  const headers = new Headers(request.headers);
  if (opts.unconditional) {
    headers.delete('if-none-match');
    headers.delete('if-modified-since');
  }
  const req = new Request(assetUrl.toString(), {
    method: request.method === 'HEAD' ? 'HEAD' : 'GET',
    headers
  });
  return await env.ASSETS.fetch(req);
}

async function serve404(env, request, url, statusOverride = 404) {
  let notFoundRes = await fetchAsset(env, request, '/404.html', { unconditional: true });
  if (!notFoundRes.ok && notFoundRes.status !== 304) {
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
      const isPublicStudioPiecesGet =
        pathname === '/api/custom-studio/pieces' &&
        request.method === 'GET' &&
        url.searchParams.get('includeDrafts') !== '1' &&
        url.searchParams.get('includeDrafts') !== 'true' &&
        !request.headers.get('authorization') &&
        !request.headers.get('x-admin-token');

      return applySecurityAndCacheHeaders(apiRes, pathname, url, env, {
        applyCacheRules: false,
        isApi: true,
        publicApi: PUBLIC_CACHEABLE_APIS.has(pathname) || isPublicStudioPiecesGet
      });
    }

    // 3. Dynamic product SEO route & dynamic sitemap.xml (with edge cache + ?refresh=1 bypass)
    const SEO_CATEGORIES = {
      casting: { label: 'Clear Epoxy Resin Kits', desc: 'Shop crystal-clear epoxy resin kits, 3:1 deep pour and 2:1 casting systems from Vistāra Krafts, Guwahati.' },
      'deep-pour': { label: 'Deep Pour Resin', desc: 'Thick-pour, bubble-free clear epoxy resin systems for tables, river art, and deep flower keepsakes.' },
      resin: { label: 'Epoxy Resin', desc: 'Clear casting and coating epoxy resin systems formulated for reliable curing in Indian weather.' },
      'resin-kits': { label: 'Resin Kits', desc: 'Beginner-friendly and studio epoxy resin kits ready to mix and pour at home.' },
      molds: { label: 'Silicone Moulds', desc: 'Reusable silicone moulds for coasters, trays, keychains, jewellery, and home decor.' },
      moulds: { label: 'Silicone Moulds', desc: 'Reusable silicone moulds for coasters, trays, keychains, jewellery, and home decor.' },
      'silicone-moulds': { label: 'Silicone Moulds', desc: 'Reusable silicone moulds for coasters, trays, keychains, jewellery, and home decor.' },
      keepsakes: { label: 'Flower & Memory Keepsakes', desc: 'Handcrafted flower preservation blocks, baby keepsakes, and custom memory pieces made to order.' },
      'baby-keepsakes': { label: 'Baby Keepsakes', desc: 'Custom baby memory frames and keepsake blocks made to order with safe packaging across India.' },
      'flower-keepsakes': { label: 'Flower Keepsakes', desc: 'Preserve wedding and special-occasion flowers inside clear archival keepsake blocks.' },
      pigments: { label: 'Colours, Mica & Gold Foil', desc: 'Alcohol inks, mica powders, shimmer pigments, and metallic foil flakes for craft projects.' },
      colours: { label: 'Colours & Pigments', desc: 'Rich pigments, mica powders, inks, and shimmer additives for custom craft work.' },
      accessories: { label: 'Craft Tools & Accessories', desc: 'Silica drying gel, mixing tools, stands, and finishing supplies for studio and home crafting.' },
      tools: { label: 'Craft Tools & Accessories', desc: 'Silica drying gel, mixing tools, stands, and finishing supplies for studio and home crafting.' },
      gifts: { label: 'Custom Gifts', desc: 'Thoughtful handmade gifts and personalised keepsakes packed safely for delivery across India.' },
      'gift-sets': { label: 'Gift Sets', desc: 'Ready-to-gift keepsakes and craft sets from Vistāra Krafts, Guwahati.' }
    };

    const isCrawlerUa = (uaStr) =>
      /bot|crawl|spider|slurp|whatsapp|instagram|facebookexternalhit|twitterbot|telegrambot|linkedinbot|pinterest|bingpreview|discordbot|slackbot|curl|wget/i.test(String(uaStr || ''));

    const injectSeoHtml = (baseRes, seo) => {
      if (!baseRes || typeof HTMLRewriter === 'undefined') return baseRes;
      const jsonLdStr = seo.jsonLd ? JSON.stringify(seo.jsonLd) : '';
      let rewriter = new HTMLRewriter();
      if (seo.title) {
        rewriter = rewriter.on('title', { element(el) { el.setInnerContent(seo.title); } });
      }
      if (seo.description) {
        rewriter = rewriter.on('meta#meta-description, meta[name="description"]', {
          element(el) { el.setAttribute('content', seo.description); }
        });
      }
      if (seo.removeCanonical) {
        rewriter = rewriter.on('link#link-canonical, link[rel="canonical"]', {
          element(el) { el.remove(); }
        });
      } else if (seo.canonical) {
        rewriter = rewriter.on('link#link-canonical, link[rel="canonical"]', {
          element(el) { el.setAttribute('href', seo.canonical); }
        });
      }
      if (seo.robots) {
        rewriter = rewriter.on('meta[name="robots"]', {
          element(el) { el.setAttribute('content', seo.robots); }
        });
      }
      if (seo.ogType) {
        rewriter = rewriter.on('meta#og-type', { element(el) { el.setAttribute('content', seo.ogType); } });
      }
      if (seo.ogTitle) {
        rewriter = rewriter.on('meta#og-title', { element(el) { el.setAttribute('content', seo.ogTitle); } });
        rewriter = rewriter.on('meta#twitter-title', { element(el) { el.setAttribute('content', seo.ogTitle); } });
      }
      if (seo.ogDescription) {
        rewriter = rewriter.on('meta#og-description', { element(el) { el.setAttribute('content', seo.ogDescription); } });
        rewriter = rewriter.on('meta#twitter-description', { element(el) { el.setAttribute('content', seo.ogDescription); } });
      }
      if (seo.canonical) {
        rewriter = rewriter.on('meta#og-url', { element(el) { el.setAttribute('content', seo.canonical); } });
        rewriter = rewriter.on('meta#twitter-url', { element(el) { el.setAttribute('content', seo.canonical); } });
      }
      if (seo.ogImage) {
        rewriter = rewriter.on('meta#og-image', { element(el) { el.setAttribute('content', seo.ogImage); } });
        rewriter = rewriter.on('meta#twitter-image', { element(el) { el.setAttribute('content', seo.ogImage); } });
      }
      if (jsonLdStr) {
        rewriter = rewriter.on('head', {
          element(el) {
            el.append(`<script type="application/ld+json">${jsonLdStr}</script>`, { html: true });
          }
        });
      }
      return rewriter.transform(baseRes);
    };

    const productMatch = pathname.match(/^\/product\/([^/]+)\/?$/);
    if (productMatch) {
      const ua = request.headers.get('user-agent') || '';
      const accept = request.headers.get('accept') || '';
      const isBot = isCrawlerUa(ua) || !accept.includes('text/html');
      const edgeCache = request.method === 'GET' && isBot && url.searchParams.get('refresh') !== '1' ? getEdgeCache() : null;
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

      // Unknown product -> real HTTP 404 (branded 404.html for browsers, handler 404 for bots)
      if (productRes.status === 404) {
        return isBot
          ? applySecurityAndCacheHeaders(productRes, pathname, url, env, { applyCacheRules: false })
          : await serve404(env, request, url, 404);
      }

      // Human browser -> serve SPA /index.html cleanly on /product/:slug with injected SEO (zero redirect flash!)
      if (!isBot) {
        const html = await productRes.clone().text();
        const pick = (re) => {
          const m = html.match(re);
          return m ? m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'") : '';
        };
        const indexRes = await fetchAsset(env, request, '/index.html', { unconditional: true });
        const injected = injectSeoHtml(indexRes, {
          title: pick(/<title>([^<]+)<\/title>/i),
          description: pick(/<meta name="description" content="([^"]*)"/i),
          canonical: pick(/<link rel="canonical" href="([^"]*)"/i) || `https://www.vistarakrafts.com${pathname}`,
          ogType: 'product',
          ogTitle: pick(/<meta property="og:title" content="([^"]*)"/i),
          ogDescription: pick(/<meta property="og:description" content="([^"]*)"/i),
          ogImage: pick(/<meta property="og:image" content="([^"]*)"/i)
        });
        return applySecurityAndCacheHeaders(injected, pathname, url, env, { isHtml: true });
      }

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

    // 3b. Clean SEO landing routes: /catalog, /category/:slug, /custom-studio
    if (pathname === '/catalog' || pathname === '/catalog/') {
      const canonical = 'https://www.vistarakrafts.com/catalog';
      const title = 'Catalogue — Keepsakes, Custom Gifts & Craft Supplies | Vistāra Krafts';
      const desc = 'Browse handcrafted keepsakes, baby keepsakes, custom gifts, clear epoxy resin kits, silicone moulds, and craft supplies from Guwahati.';
      const indexRes = await fetchAsset(env, request, '/index.html', { unconditional: true });
      const injected = injectSeoHtml(indexRes, {
        title,
        description: desc,
        canonical,
        ogType: 'website',
        ogTitle: title,
        ogDescription: desc,
        ogImage: 'https://www.vistarakrafts.com/vistara-krafts-logo.jpg',
        jsonLd: [
          { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Vistāra Krafts Catalogue', description: desc, url: canonical },
          { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.vistarakrafts.com/' },
            { '@type': 'ListItem', position: 2, name: 'Catalogue', item: canonical }
          ] }
        ]
      });
      return applySecurityAndCacheHeaders(injected, pathname, url, env, { isHtml: true });
    }

    if (pathname === '/custom-studio' || pathname === '/custom-studio/') {
      const canonical = 'https://www.vistarakrafts.com/custom-studio';
      const title = 'Custom Keepsakes & Personalised Gifts | Vistāra Krafts';
      const desc = 'Order personalised flower keepsakes, baby memory frames, and custom photo pieces made to order with safe delivery across India.';
      const indexRes = await fetchAsset(env, request, '/index.html', { unconditional: true });
      const injected = injectSeoHtml(indexRes, {
        title,
        description: desc,
        canonical,
        ogType: 'website',
        ogTitle: title,
        ogDescription: desc,
        ogImage: 'https://www.vistarakrafts.com/vistara-krafts-logo.jpg',
        jsonLd: [
          { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Custom Studio', description: desc, url: canonical },
          { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.vistarakrafts.com/' },
            { '@type': 'ListItem', position: 2, name: 'Custom Studio', item: canonical }
          ] }
        ]
      });
      return applySecurityAndCacheHeaders(injected, pathname, url, env, { isHtml: true });
    }

    const catMatch = pathname.match(/^\/category\/([^/]+)\/?$/);
    if (catMatch) {
      let rawSlug = '';
      try { rawSlug = decodeURIComponent(catMatch[1]).toLowerCase().trim(); } catch (_e) { rawSlug = catMatch[1].toLowerCase().trim(); }
      const catInfo = SEO_CATEGORIES[rawSlug];
      if (!catInfo) {
        return await serve404(env, request, url, 404);
      }
      const canonical = `https://www.vistarakrafts.com/category/${encodeURIComponent(rawSlug)}`;
      const title = `${catInfo.label} | Vistāra Krafts`;
      const indexRes = await fetchAsset(env, request, '/index.html', { unconditional: true });
      const injected = injectSeoHtml(indexRes, {
        title,
        description: catInfo.desc,
        canonical,
        ogType: 'website',
        ogTitle: title,
        ogDescription: catInfo.desc,
        ogImage: 'https://www.vistarakrafts.com/vistara-krafts-logo.jpg',
        jsonLd: [
          { '@context': 'https://schema.org', '@type': 'CollectionPage', name: catInfo.label, description: catInfo.desc, url: canonical },
          { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.vistarakrafts.com/' },
            { '@type': 'ListItem', position: 2, name: 'Catalogue', item: 'https://www.vistarakrafts.com/catalog' },
            { '@type': 'ListItem', position: 3, name: catInfo.label, item: canonical }
          ] }
        ]
      });
      return applySecurityAndCacheHeaders(injected, pathname, url, env, { isHtml: true });
    }

    // 3b. Canonical 301 redirects for duplicate/alias routes
    if (/^\/catalogue(\/|$)/.test(pathname)) {
      const targetPath = pathname.replace(/^\/catalogue/, '/catalog');
      return Response.redirect(`${url.origin}${targetPath}${url.search}`, 301);
    }
    if (/^\/custom\/?$/.test(pathname)) {
      return Response.redirect(`${url.origin}/custom-studio${url.search}`, 301);
    }

    // 3c. Private SPA routes (noindex, nofollow, no homepage canonical)
    if (/^\/(cart|checkout|orders|profile|account|wishlist|payment-failed)(\/|$)|^\/order\/[^/]+\/?$|^\/order-confirmed\/[^/]+\/?$/.test(pathname)) {
      const indexRes = await fetchAsset(env, request, '/index.html', { unconditional: true });
      const injected = injectSeoHtml(indexRes, { robots: 'noindex, nofollow', removeCanonical: true });
      return applySecurityAndCacheHeaders(injected, pathname, url, env, { isHtml: true });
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

      // Clean URL resolution (e.g., /about -> /about.html, /about/ -> 301 /about)
      const trimmedPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
      if (assetRes.status === 404 && trimmedPath && !trimmedPath.split('/').pop().includes('.')) {
        const cleanRes = await fetchAsset(env, request, `${trimmedPath}.html`);
        if (cleanRes.ok || cleanRes.status === 304) {
          if (trimmedPath !== pathname) {
            return Response.redirect(`${url.origin}${trimmedPath}${url.search}`, 301);
          }
          return applySecurityAndCacheHeaders(cleanRes, `${trimmedPath}.html`, url, env, { isHtml: true });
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
