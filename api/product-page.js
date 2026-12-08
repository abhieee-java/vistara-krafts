import { CONFIG } from '../server/config.js';
import { OrderService } from '../server/order-service.js';

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const PRODUCT_ALIAS_MAP = {
  'potry-sienna-pitcher': 'vk-cat-acc-stnd',
  'potry-sienna-01': 'vk-cat-acc-stnd',
  'vk-epx-301': 'vk-cat-res-301',
  'ram-keep-001': 'vk-cat-res-201',
  'ram-keep-002': 'vk-cat-res-301',
  'ram-keep-003': 'vk-cat-pig-foil',
  'ram-keep-004': 'vk-cat-mld-agat',
  'vk-mld-geo': 'vk-cat-mld-agat',
  'vk-mld-agt-sng': 'vk-cat-mld-agat',
  'agate-coaster-mould': 'vk-cat-mld-agat',
  'agate-coaster-mold': 'vk-cat-mld-agat',
  'agate-geode-coaster-mould': 'vk-cat-mld-agat',
  'fluted-edge-agate-geode-coaster-silicone-mold': 'vk-cat-mld-agat',
  'vk-uv-hard': 'vk-cat-res-uvcs',
  'vk-epx-201': 'vk-cat-res-201',
  'vk-res-003': 'vk-cat-res-201',
  'vk-dom-101': 'vk-cat-res-201',
  'vk-pig-cham': 'vk-cat-pig-foil'
};

function slugifyProductName(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/mould/g, 'mold')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default async function handler(req, res) {
  const rawId = String(req.query?.id || '').trim();
  let decodedId = rawId;
  try { decodedId = decodeURIComponent(rawId); } catch (_e) {}
  const normId = decodedId.toLowerCase();
  const normSlug = slugifyProductName(decodedId);
  const id = PRODUCT_ALIAS_MAP[decodedId] || PRODUCT_ALIAS_MAP[normId] || PRODUCT_ALIAS_MAP[normSlug] || decodedId;

  if (!id) {
    res.status(404).setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send('<!doctype html><html><head><title>Product Not Found | Vistāra Krafts</title><meta name="robots" content="noindex"></head><body><h1>Product Not Found</h1><p><a href="https://www.vistarakrafts.com/">Return to Vistāra Krafts</a></p></body></html>');
  }

  let product = null;
  try {
    const cols = 'id,sku,name,subtitle,description,brand,category,price,compare_at_price,in_stock,stock,image,gallery';
    const prodRes = await OrderService.supabaseRequest(
      `products?id=eq.${encodeURIComponent(id)}&select=${cols}`
    );
    if (prodRes && Array.isArray(prodRes.data) && prodRes.data.length > 0) {
      product = prodRes.data[0];
    } else {
      const listRes = await OrderService.supabaseRequest(
        `products?is_active=eq.true&select=${cols}`
      );
      if (listRes && Array.isArray(listRes.data)) {
        const tokens = normSlug.split('-').filter(Boolean);
        product = listRes.data.find(item =>
          String(item.id || '').toLowerCase() === normId ||
          String(item.sku || '').toLowerCase() === normId ||
          slugifyProductName(item.name) === normSlug ||
          (tokens.length >= 2 && tokens.every(tok => slugifyProductName(item.name).includes(tok)))
        ) || null;
      }
    }
  } catch (_e) {}

  if (!product) {
    res.status(404).setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send('<!doctype html><html><head><title>Product Not Found | Vistāra Krafts</title><meta name="robots" content="noindex"></head><body><h1>Product Not Found</h1><p><a href="https://www.vistarakrafts.com/">Return to Vistāra Krafts</a></p></body></html>');
  }

  const canonicalUrl = `https://www.vistarakrafts.com/product/${encodeURIComponent(product.id)}`;
  const spaUrl = `https://www.vistarakrafts.com/#/product/${encodeURIComponent(product.id)}`;
  const title = `${product.name} | Vistāra Krafts`;
  const description = String(product.subtitle || product.description || `${product.name} — Handcrafted epoxy resin art & supplies by Vistāra Krafts, Guwahati.`).slice(0, 160);
  const price = Number(product.price || 0);
  const inStock = Boolean(product.in_stock !== false && Number(product.stock ?? 1) > 0);
  const rawImg = product.image || (Array.isArray(product.gallery) && product.gallery[0]) || 'https://www.vistarakrafts.com/vistara-krafts-logo.jpg';
  const imageUrl = String(rawImg).startsWith('http')
    ? rawImg
    : `https://www.vistarakrafts.com/${String(rawImg).replace(/^\.?\//, '')}`;

  // Accurate Product + Offer structured data (never fabricate aggregateRating or reviews)
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description,
    image: [imageUrl],
    sku: product.sku || product.id,
    brand: {
      '@type': 'Brand',
      name: product.brand || 'Vistāra Krafts'
    },
    url: canonicalUrl,
    offers: {
      '@type': 'Offer',
      url: canonicalUrl,
      priceCurrency: 'INR',
      price: price.toFixed(2),
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@type': 'Organization',
        name: 'Vistāra Krafts'
      }
    }
  };

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
  return res.status(200).send(`<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escHtml(title)}</title>
  <meta name="description" content="${escHtml(description)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${escHtml(canonicalUrl)}">
  <meta property="og:type" content="product">
  <meta property="og:title" content="${escHtml(title)}">
  <meta property="og:description" content="${escHtml(description)}">
  <meta property="og:image" content="${escHtml(imageUrl)}">
  <meta property="og:url" content="${escHtml(canonicalUrl)}">
  <meta property="product:price:amount" content="${price.toFixed(2)}">
  <meta property="product:price:currency" content="INR">
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;background:#FAF8F5;color:#081D32;margin:0;padding:24px;">
  <main style="max-width:720px;margin:0 auto;background:#FFFFFF;border:1px solid #E4E0D8;border-radius:16px;padding:24px;">
    <p style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#9E3322;font-weight:700;margin:0 0 8px;">Vistāra Krafts • ${escHtml(product.category || 'Resin Craft')}</p>
    <h1 style="font-size:24px;line-height:1.25;margin:0 0 12px;">${escHtml(product.name)}</h1>
    <img src="${escHtml(imageUrl)}" alt="${escHtml(product.name)}" style="max-width:100%;height:auto;max-height:360px;border-radius:12px;object-fit:cover;border:1px solid #E4E0D8;margin-bottom:16px;">
    <p style="font-size:20px;font-weight:700;margin:0 0 8px;">₹${price.toLocaleString('en-IN')} <span style="font-size:13px;font-weight:600;color:${inStock ? '#266B4E' : '#9E3322'};">(${inStock ? 'In Stock' : 'Out of Stock'})</span></p>
    <p style="font-size:15px;line-height:1.6;color:#374151;margin:0 0 20px;">${escHtml(product.description || description)}</p>
    <a href="${escHtml(spaUrl)}" style="display:inline-block;background:#081D32;color:#FFFFFF;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;font-size:14px;">View Variants &amp; Order in Storefront</a>
  </main>
  <script>
    try {
      var ua = navigator.userAgent || '';
      if (!/bot|crawl|spider|slurp|whatsapp|facebookexternalhit|twitterbot|linkedinbot|pinterest|bingpreview/i.test(ua)) {
        window.location.replace(${JSON.stringify(spaUrl)});
      }
    } catch (_e) {}
  </script>
</body>
</html>`);
}
