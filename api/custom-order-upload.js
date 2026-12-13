import crypto from 'node:crypto';
import { CONFIG } from '../server/config.js';
import { CustomStudioService } from '../server/custom-studio-service.js';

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
    const authHeader = req.headers['authorization'] || req.headers['Authorization'] || '';
    const jwt = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const user = await CustomStudioService.verifySupabaseUserJwt(jwt);
    if (!user || !user.id) {
      return res.status(401).json({
        success: false,
        error: 'Please sign in to upload your custom order photo.'
      });
    }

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
    if (!bytes.length || bytes.length > 5 * 1024 * 1024) {
      return res.status(413).json({ success: false, error: 'Image must be under 5 MB.' });
    }

    const serviceKey = CONFIG.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceKey) {
      return res.status(500).json({ success: false, error: 'Private storage service key is not configured.' });
    }

    const safeUserId = String(user.id).replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = `co_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const objectPath = `${safeUserId}/${fileName}`;

    const upRes = await fetch(`${CONFIG.SUPABASE_URL}/storage/v1/object/custom-order-uploads/${objectPath}`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': mime,
        'x-upsert': 'false'
      },
      body: bytes
    });

    if (!upRes.ok) {
      const errText = await upRes.text().catch(() => '');
      return res.status(502).json({
        success: false,
        error: `Private upload failed (${upRes.status}): ${errText.slice(0, 140)}`
      });
    }

    let signedUrl = '';
    try {
      const signRes = await fetch(`${CONFIG.SUPABASE_URL}/storage/v1/object/sign/custom-order-uploads/${objectPath}`, {
        method: 'POST',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ expiresIn: 3600 })
      });
      if (signRes.ok) {
        const signData = await signRes.json().catch(() => ({}));
        if (signData?.signedURL) {
          signedUrl = `${CONFIG.SUPABASE_URL}/storage/v1${signData.signedURL}`;
        }
      }
    } catch (_e) {}

    return res.status(200).json({
      success: true,
      path: objectPath,
      signedUrl
    });
  } catch (err) {
    return res.status(400).json({ success: false, error: err?.message || 'Upload failed' });
  }
}
