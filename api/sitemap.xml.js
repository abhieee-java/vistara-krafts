import { OrderService } from '../server/order-service.js';
import { CustomStudioService } from '../server/custom-studio-service.js';

function escXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toAbsoluteImgUrl(rawImg) {
  const s = String(rawImg || '').trim();
  if (!s) return '';
  const prefix = '/storage/v1/object/public/';
  if (s.includes(prefix)) {
    return `https://www.vistarakrafts.com/cdn-assets/${s.slice(s.indexOf(prefix) + prefix.length).replace(/^\/+/, '')}`;
  }
  if (/^https?:\/\//i.test(s)) return s;
  return `https://www.vistarakrafts.com/${s.replace(/^\.?\//, '')}`;
}

export default async function handler(_req, res) {
  const today = new Date().toISOString().slice(0, 10);
  const seen = new Set();

  const staticPages = [
    { loc: 'https://www.vistarakrafts.com/', changefreq: 'daily', priority: '1.0' },
    { loc: 'https://www.vistarakrafts.com/catalog', changefreq: 'daily', priority: '0.95' },
    { loc: 'https://www.vistarakrafts.com/custom-studio', changefreq: 'weekly', priority: '0.9' },
    { loc: 'https://www.vistarakrafts.com/category/casting', changefreq: 'weekly', priority: '0.85' },
    { loc: 'https://www.vistarakrafts.com/category/molds', changefreq: 'weekly', priority: '0.85' },
    { loc: 'https://www.vistarakrafts.com/category/keepsakes', changefreq: 'weekly', priority: '0.85' },
    { loc: 'https://www.vistarakrafts.com/category/pigments', changefreq: 'weekly', priority: '0.85' },
    { loc: 'https://www.vistarakrafts.com/category/accessories', changefreq: 'weekly', priority: '0.8' },
    { loc: 'https://www.vistarakrafts.com/about', changefreq: 'weekly', priority: '0.8' },
    { loc: 'https://www.vistarakrafts.com/editorial-policy', changefreq: 'monthly', priority: '0.7' },
    { loc: 'https://www.vistarakrafts.com/privacy', changefreq: 'monthly', priority: '0.6' },
    { loc: 'https://www.vistarakrafts.com/terms', changefreq: 'monthly', priority: '0.6' }
  ];

  let products = [];
  try {
    const prodRes = await OrderService.supabaseRequest('products?is_active=eq.true&select=id,name,image,updated_at&order=id.asc');
    if (prodRes && Array.isArray(prodRes.data)) {
      products = prodRes.data;
    }
  } catch (_e) {}

  let customPieces = [];
  try {
    const pieces = await CustomStudioService.listPieces({ includeDrafts: false });
    if (Array.isArray(pieces)) {
      customPieces = pieces.filter(p => p && p.status === 'published' && p.id);
    }
  } catch (_e) {}

  const entries = [];
  const pushUrl = (loc, changefreq, priority, lastmod, imgLoc, imgTitle) => {
    if (!loc || loc.includes('#') || seen.has(loc)) return;
    seen.add(loc);
    entries.push(
      `  <url>\n    <loc>${escXml(loc)}</loc>${lastmod ? `\n    <lastmod>${escXml(lastmod)}</lastmod>` : ''}\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>${imgLoc ? `\n    <image:image>\n      <image:loc>${escXml(imgLoc)}</image:loc>\n      <image:title>${escXml(imgTitle || '')}</image:title>\n    </image:image>` : ''}\n  </url>`
    );
  };

  for (const p of staticPages) {
    pushUrl(p.loc, p.changefreq, p.priority, '', '', '');
  }

  for (const p of products) {
    const loc = `https://www.vistarakrafts.com/product/${encodeURIComponent(p.id)}`;
    const lastmod = p.updated_at ? String(p.updated_at).slice(0, 10) : today;
    pushUrl(loc, 'weekly', '0.9', lastmod, toAbsoluteImgUrl(p.image), p.name);
  }

  for (const cp of customPieces) {
    const loc = `https://www.vistarakrafts.com/product/${encodeURIComponent(cp.id)}`;
    const lastmod = cp.updatedAt ? String(cp.updatedAt).slice(0, 10) : today;
    const firstPhoto = Array.isArray(cp.photos) && cp.photos.length > 0 ? cp.photos[0] : '';
    pushUrl(loc, 'weekly', '0.88', lastmod, toAbsoluteImgUrl(firstPhoto), cp.title);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${entries.join('\n')}\n</urlset>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(xml);
}
