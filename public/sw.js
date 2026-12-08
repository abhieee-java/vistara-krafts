/* Vistara Krafts — Lazy Bounded On-View Product Image Cache Service Worker */
const IMAGE_CACHE = 'vk-product-images-v1';
const MAX_IMAGE_CACHE_ENTRIES = 120;
const FORCE_RELOAD_URLS = new Set();

async function trimImageCache(cache) {
  try {
    const keys = await cache.keys();
    if (keys.length <= MAX_IMAGE_CACHE_ENTRIES) return;
    const excess = keys.length - MAX_IMAGE_CACHE_ENTRIES;
    for (let i = 0; i < excess; i++) {
      await cache.delete(keys[i]);
    }
  } catch (_e) {}
}

function isProductOrStoreImageRequest(request, url) {
  if (request.method !== 'GET') return false;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;

  const isImgDest = request.destination === 'image';
  const path = url.pathname || '';
  const isStoragePath =
    path.startsWith('/cdn-assets/') ||
    path.startsWith('/storage/') ||
    url.hostname.endsWith('.supabase.co') && path.includes('/storage/v1/object/') ||
    url.hostname.includes('res.cloudinary.com');
  const hasImgExt = /\.(?:avif|webp|png|jpe?g|gif|svg)(?:$|\?)/i.test(url.href);

  return isImgDest || isStoragePath || hasImgExt;
}

function expandUrlVariants(rawUrl) {
  const variants = new Set();
  if (!rawUrl || typeof rawUrl !== 'string') return variants;
  const trimmed = rawUrl.trim();
  if (!trimmed) return variants;

  try {
    const parsed = new URL(trimmed, self.location.origin);
    variants.add(parsed.href);
    variants.add(parsed.origin + parsed.pathname);

    // Map between Supabase public storage URLs and local /cdn-assets or /storage rewrites
    const supaPrefix = '/storage/v1/object/public/';
    if (parsed.hostname.endsWith('.supabase.co') && parsed.pathname.includes(supaPrefix)) {
      const rest = parsed.pathname.split(supaPrefix)[1];
      if (rest) {
        variants.add(self.location.origin + '/cdn-assets/' + rest);
        variants.add(self.location.origin + '/storage/' + rest);
      }
    } else if (parsed.origin === self.location.origin) {
      if (parsed.pathname.startsWith('/cdn-assets/')) {
        const rest = parsed.pathname.slice('/cdn-assets/'.length);
        variants.add(self.location.origin + '/storage/' + rest);
      } else if (parsed.pathname.startsWith('/storage/')) {
        const rest = parsed.pathname.slice('/storage/'.length);
        variants.add(self.location.origin + '/cdn-assets/' + rest);
      }
    }
  } catch (_e) {
    variants.add(trimmed);
  }
  return variants;
}

self.addEventListener('install', (event) => {
  // Zero install-time catalogue download; activate immediately
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  let url;
  try {
    url = new URL(request.url);
  } catch (_e) {
    return;
  }

  if (!isProductOrStoreImageRequest(request, url)) return;

  event.respondWith((async () => {
    const cache = await caches.open(IMAGE_CACHE);
    const cached = await cache.match(request, { ignoreSearch: false });
    if (cached && !FORCE_RELOAD_URLS.has(url.href)) {
      return cached;
    }

    const shouldReload = FORCE_RELOAD_URLS.has(url.href);
    const fetchOpts = shouldReload ? { cache: 'reload' } : { cache: 'no-cache' };

    try {
      const response = await fetch(request, fetchOpts);
      if (response && (response.ok || response.type === 'opaque')) {
        FORCE_RELOAD_URLS.delete(url.href);
        try {
          await cache.put(request, response.clone());
          event.waitUntil(trimImageCache(cache));
        } catch (_quotaErr) {
          // Ignore quota errors gracefully without breaking image display
        }
      }
      return response;
    } catch (networkErr) {
      if (cached) return cached;
      throw networkErr;
    }
  })());
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'RESET_PRODUCT_IMAGE_CACHE') {
    event.waitUntil((async () => {
      FORCE_RELOAD_URLS.clear();
      await caches.delete(IMAGE_CACHE);
    })());
    return;
  }

  if (data.type === 'INVALIDATE_PRODUCT_IMAGES') {
    const changes = Array.isArray(data.changes) ? data.changes : [];
    if (changes.length === 0) return;

    event.waitUntil((async () => {
      const cache = await caches.open(IMAGE_CACHE);
      await Promise.all(changes.map(async (entry) => {
        const rawUrl = typeof entry === 'string' ? entry : entry && entry.image_url;
        const changeType = typeof entry === 'object' && entry ? entry.change_type : 'deleted';
        const variants = expandUrlVariants(rawUrl);
        for (const v of variants) {
          if (changeType === 'replaced') {
            FORCE_RELOAD_URLS.add(v);
          }
          await cache.delete(v, { ignoreSearch: true });
        }
      }));
    })());
  }
});
