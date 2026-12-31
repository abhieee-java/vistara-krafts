import { CustomStudioService } from '../server/custom-studio-service.js';

function getAdminToken(req) {
  const headerToken = req.headers['x-admin-token'] || req.headers['X-Admin-Token'];
  const auth = req.headers['authorization'] || req.headers['Authorization'] || '';
  if (headerToken) return String(headerToken).trim();
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return '';
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    return JSON.parse(req.body);
  }
  return req.body;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Token');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const method = (req.method || 'GET').toUpperCase();
    const url = new URL(req.url || '/api/custom-studio/pieces', 'http://localhost');
    const token = getAdminToken(req);

    if (method === 'GET') {
      const includeDrafts = url.searchParams.get('includeDrafts') === '1' || url.searchParams.get('includeDrafts') === 'true';
      if (!includeDrafts && !token) {
        res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      } else {
        res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate, max-age=0');
      }
      const pieces = await CustomStudioService.listPieces({ includeDrafts, adminToken: token });
      return res.status(200).json({ success: true, pieces });
    }

    if (method === 'POST' || method === 'PATCH') {
      const body = parseBody(req);
      const piece = await CustomStudioService.upsertPiece(body, token);
      return res.status(200).json({ success: true, piece });
    }

    if (method === 'DELETE') {
      const id = url.searchParams.get('id') || (parseBody(req)?.id);
      const result = await CustomStudioService.deletePiece(id, token);
      return res.status(200).json({ success: true, ...result });
    }

    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  } catch (err) {
    const code = err?.statusCode || 400;
    return res.status(code).json({ success: false, error: err?.message || 'Studio pieces error' });
  }
}
