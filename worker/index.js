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
  ['/api/verify-email-otp', verifyEmailOtpHandler]
]);

const DEFAULT_SUPABASE_URL = 'https://niamxrskqhjvzwxomxrx.supabase.co';

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(self)',
  'Content-Security-Policy':
    "default-src 'self' https: data: blob: 'unsafe-inline' 'unsafe-eval'; img-src 'self' https: data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://checkout.razorpay.com https://cdn.jsdelivr.net https://www.clarity.ms https://*.clarity.ms https://www.googletagmanager.com https://*.google-analytics.com https://connect.facebook.net https://www.ascii-magic.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; connect-src 'self' https: wss: https://*.clarity.ms https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://www.facebook.com; frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com; object-src 'none'; base-uri 'self';"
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

  if (options.isApi && !headers.has('Cache-Control')) {
    headers.set('Cache-Control', 'no-store');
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

async function handleStorageProxy(request, url, env, prefix) {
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

  const supabaseUrl = String(env?.SUPABASE_URL || env?.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/$/, '');
  const targetUrl = `${supabaseUrl}/storage/v1/object/public/${cleanBucket}/${cleanPath}${url.search}`;

  const upstreamHeaders = new Headers({ 'User-Agent': 'VistaraKrafts-Cloudflare-Proxy/1.0' });
  const rangeHeader = request.headers.get('range');
  if (rangeHeader) upstreamHeaders.set('Range', rangeHeader);
  const ifNoneMatch = request.headers.get('if-none-match');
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
  if (upstreamResponse.ok && !outHeaders.has('Cache-Control')) {
    outHeaders.set('Cache-Control', 'public, max-age=31536000, immutable');
  }

  return new Response(method === 'HEAD' ? null : upstreamResponse.body, {
    status: upstreamResponse.status,
    headers: outHeaders
  });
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
      const handler = API_ROUTES.get(pathname);
      if (!handler) {
        const res404 = new Response(JSON.stringify({ success: false, error: 'Endpoint not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json; charset=utf-8' }
        });
        return applySecurityAndCacheHeaders(res404, pathname, url, env, { applyCacheRules: false, isApi: true });
      }
      const apiRes = await invokeNodeHandler(handler, request, env, ctx);
      return applySecurityAndCacheHeaders(apiRes, pathname, url, env, { applyCacheRules: false, isApi: true });
    }

    // 3. Dynamic product SEO route & dynamic sitemap.xml
    const productMatch = pathname.match(/^\/product\/([^/]+)\/?$/);
    if (productMatch) {
      let decodedId = productMatch[1];
      try {
        decodedId = decodeURIComponent(productMatch[1]);
      } catch (_e) {}
      const productRes = await invokeNodeHandler(productPageHandler, request, env, ctx, {
        params: { id: decodedId }
      });
      return applySecurityAndCacheHeaders(productRes, pathname, url, env, { applyCacheRules: false });
    }

    if (pathname === '/sitemap.xml') {
      const sitemapRes = await invokeNodeHandler(sitemapHandler, request, env, ctx);
      return applySecurityAndCacheHeaders(sitemapRes, pathname, url, env, { applyCacheRules: false });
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
      const proxyRes = await handleStorageProxy(request, url, env, '/cdn-assets/');
      return applySecurityAndCacheHeaders(proxyRes, pathname, url, env, { applyCacheRules: false });
    }
    if (pathname.startsWith('/storage/')) {
      const proxyRes = await handleStorageProxy(request, url, env, '/storage/');
      return applySecurityAndCacheHeaders(proxyRes, pathname, url, env, { applyCacheRules: false });
    }

    // 6. Auth & SPA entry rewrites (/verify, /confirm, /auth/*)
    if (
      pathname === '/' ||
      pathname === '/verify' ||
      pathname === '/confirm' ||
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
