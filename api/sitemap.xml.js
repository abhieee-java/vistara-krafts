import { OrderService } from '../server/order-service.js';

function escXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export default async function handler(_req, res) {
  const staticPages = [
    { loc: 'https://www.vistarakrafts.com/', changefreq: 'daily', priority: '1.0' },
    { loc: 'https://www.vistarakrafts.com/about', changefreq: 'weekly', priority: '0.8' },
    { loc: 'https://www.vistarakrafts.com/editorial-policy', changefreq: 'monthly', priority: '0.7' },
    { loc: 'https://www.vistarakrafts.com/privacy', changefreq: 'monthly', priority: '0.6' },
    { loc: 'https://www.vistarakrafts.com/terms', changefreq: 'monthly', priority: '0.6' }
  ];

  let products = [];
  try {
    const prodRes = await OrderService.supabaseRequest('products?select=id,name,image,updated_at&order=id.asc');
    if (prodRes && Array.isArray(prodRes.data)) {
      products = prodRes.data;
    }
  } catch (_e) {}

  const urlsXml = [
    ...staticPages.map(p => `  <url>\n    <loc>${escXml(p.loc)}</loc>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>`),
    ...products.map(p => {
      const loc = `https://www.vistarakrafts.com/product/${encodeURIComponent(p.id)}`;
      const lastmod = p.updated_at ? String(p.updated_at).slice(0, 10) : new Date().toISOString().slice(0, 10);
      const imgLoc = p.image
        ? (String(p.image).startsWith('http') ? p.image : `https://www.vistarakrafts.com/${String(p.image).replace(/^\.?\//, '')}`)
        : '';
      return `  <url>\n    <loc>${escXml(loc)}</loc>\n    <lastmod>${escXml(lastmod)}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>${imgLoc ? `\n    <image:image>\n      <image:loc>${escXml(imgLoc)}</image:loc>\n      <image:title>${escXml(p.name)}</image:title>\n    </image:image>` : ''}\n  </url>`;
    })
  ].join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urlsXml}\n</urlset>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(xml);
}
