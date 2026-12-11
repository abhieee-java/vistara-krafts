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
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Token');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const method = (req.method || 'GET').toUpperCase();
    const token = getAdminToken(req);

    if (method === 'GET') {
      const mine = req.query?.mine === '1' || req.query?.mine === 'true';
      if (mine) {
        const auth = req.headers['authorization'] || req.headers['Authorization'] || '';
        const jwt = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
        const requests = await CustomStudioService.listCustomerRequests(jwt);
        return res.status(200).json({ success: true, requests });
      }
      const requests = await CustomStudioService.listRequests(token);
      return res.status(200).json({ success: true, requests });
    }

    if (method === 'POST') {
      const body = parseBody(req);
      const auth = req.headers['authorization'] || req.headers['Authorization'] || '';
      const jwt = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
      const result = await CustomStudioService.submitRequest(body, jwt);
      return res.status(200).json({ success: true, ...result });
    }

    if (method === 'PATCH') {
      const body = parseBody(req);
      const updated = await CustomStudioService.updateRequestStatus(
        body.id,
        { status: body.status, quotedPrice: body.quotedPrice, quoteNote: body.quoteNote },
        token
      );
      return res.status(200).json({ success: true, request: updated });
    }

    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  } catch (err) {
    const code = err?.statusCode || 400;
    return res.status(code).json({ success: false, error: err?.message || 'Studio request error' });
  }
}
