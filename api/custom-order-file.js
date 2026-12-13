import { CONFIG } from '../server/config.js';
import { CustomStudioService } from '../server/custom-studio-service.js';

function getAdminToken(req) {
  const headerToken = req.headers['x-admin-token'] || req.headers['X-Admin-Token'];
  const auth = req.headers['authorization'] || req.headers['Authorization'] || '';
  if (headerToken) return String(headerToken).trim();
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return '';
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Token');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if ((req.method || '').toUpperCase() !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  try {
    const rawPath = String(req.query?.path || '').trim();
    if (!rawPath || !/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+$/.test(rawPath) || rawPath.includes('..')) {
      return res.status(400).json({ success: false, error: 'Invalid file path.' });
    }

    const adminToken = getAdminToken(req);
    const isAdmin = adminToken ? await CustomStudioService.verifyAdminToken(adminToken) : false;

    if (!isAdmin) {
      const auth = req.headers['authorization'] || req.headers['Authorization'] || '';
      const jwt = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
      const user = await CustomStudioService.verifySupabaseUserJwt(jwt);
      if (!user || !user.id) {
        return res.status(401).json({ success: false, error: 'Authentication required to access this file.' });
      }
      const safeUserId = String(user.id).replace(/[^a-zA-Z0-9_-]/g, '');
      if (!rawPath.startsWith(`${safeUserId}/`)) {
        return res.status(403).json({ success: false, error: 'You do not have permission to access this file.' });
      }
    }

    const serviceKey = CONFIG.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceKey) {
      return res.status(500).json({ success: false, error: 'Private storage service key is not configured.' });
    }

    const signRes = await fetch(`${CONFIG.SUPABASE_URL}/storage/v1/object/sign/custom-order-uploads/${rawPath}`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ expiresIn: 3600 })
    });

    const signData = await signRes.json().catch(() => ({}));
    if (!signRes.ok || !signData?.signedURL) {
      return res.status(signRes.status === 404 ? 404 : 502).json({
        success: false,
        error: signData?.message || 'Unable to generate signed file URL.'
      });
    }

    return res.status(200).json({
      success: true,
      url: `${CONFIG.SUPABASE_URL}/storage/v1${signData.signedURL}`
    });
  } catch (err) {
    return res.status(400).json({ success: false, error: err?.message || 'Failed to resolve file URL.' });
  }
}
