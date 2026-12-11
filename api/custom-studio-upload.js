import crypto from 'node:crypto';
import { CONFIG } from '../server/config.js';

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') return JSON.parse(req.body);
  return req.body;
}

const ALLOWED_MIMES = new Map([
  ['image/webp', 'webp'],
  ['image/jpeg', 'jpg'],
  ['image/jpg', 'jpg'],
  ['image/png', 'png']
]);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if ((req.method || '').toUpperCase() !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  try {
    const body = parseBody(req);
    const dataUrl = String(body.dataUrl || '').trim();
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      return res.status(400).json({ success: false, error: 'Invalid image data format.' });
    }

    const mime = match[1].toLowerCase();
    const ext = ALLOWED_MIMES.get(mime);
    if (!ext) {
      return res.status(400).json({ success: false, error: 'Only WebP, JPEG, or PNG images are supported.' });
    }

    const bytes = Buffer.from(match[2], 'base64');
    if (!bytes.length || bytes.length > 2 * 1024 * 1024) {
      return res.status(413).json({ success: false, error: 'Image must be under 2 MB.' });
    }

    const authKey = CONFIG.SUPABASE_SERVICE_ROLE_KEY || CONFIG.SUPABASE_ANON_KEY;
    const fileName = `studio_ref_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const objectPath = `studio-requests/${fileName}`;

    const upRes = await fetch(`${CONFIG.SUPABASE_URL}/storage/v1/object/product-images/${objectPath}`, {
      method: 'POST',
      headers: {
        apikey: authKey,
        Authorization: `Bearer ${authKey}`,
        'Content-Type': mime,
        'x-upsert': 'true'
      },
      body: bytes
    });

    if (!upRes.ok) {
      const errText = await upRes.text().catch(() => '');
      return res.status(502).json({ success: false, error: `Storage upload failed (${upRes.status}): ${errText.slice(0, 140)}` });
    }

    const publicUrl = `${CONFIG.SUPABASE_URL}/storage/v1/object/public/product-images/${objectPath}`;
    return res.status(200).json({ success: true, url: publicUrl, path: objectPath });
  } catch (err) {
    return res.status(400).json({ success: false, error: err?.message || 'Upload failed' });
  }
}
