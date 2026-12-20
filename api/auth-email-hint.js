import { CONFIG } from '../server/config.js';
import {
  extractClientIp,
  evaluateRateLimit,
  commitRateLimitEntry,
  buildSupabaseServiceHeaders
} from './send-verification-otp.js';

const IP_WINDOW_MS = 15 * 60 * 1000;
const MAX_IP_LOOKUPS = 20;
const MAX_PAGES = 10;
const PER_PAGE = 100;
const lookupIpHistory = new Map();

export function _resetAuthEmailHintHistory() {
  lookupIpHistory.clear();
}

export function classifyUserAuthMethod(user) {
  if (!user) return 'not_found';
  const identities = Array.isArray(user.identities) ? user.identities : [];
  const metaProviders = Array.isArray(user.app_metadata?.providers) ? user.app_metadata.providers : [];
  const providers = new Set(
    [
      ...metaProviders,
      user.app_metadata?.provider,
      ...identities.map((id) => id && id.provider)
    ]
      .filter(Boolean)
      .map((p) => String(p).toLowerCase())
  );

  if (providers.has('email')) return 'password';
  if (providers.has('google')) return 'google_only';
  return 'unknown';
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Forwarded-For');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, status: 'unknown', error: 'Method Not Allowed.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch (_e) {
      body = {};
    }
  }
  body = body || {};

  const email = String(body.email || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ success: false, status: 'unknown', error: 'Enter a valid email.' });
  }

  const clientIp = extractClientIp(req);
  const ipCheck = evaluateRateLimit(clientIp, lookupIpHistory, MAX_IP_LOOKUPS, IP_WINDOW_MS);
  if (!ipCheck.allowed) {
    res.setHeader('Retry-After', String(ipCheck.retryAfter));
    return res.status(429).json({
      success: false,
      status: 'unknown',
      rateLimited: true,
      error: 'Too many attempts. Please wait a minute.',
      retryAfter: ipCheck.retryAfter
    });
  }

  if (!CONFIG.SUPABASE_SERVICE_ROLE_KEY || !CONFIG.SUPABASE_URL) {
    return res.status(200).json({ success: true, status: 'unknown' });
  }

  commitRateLimitEntry(clientIp, lookupIpHistory, IP_WINDOW_MS);

  try {
    const headers = buildSupabaseServiceHeaders(CONFIG.SUPABASE_SERVICE_ROLE_KEY);
    let matchedUser = null;
    let scannedAll = false;

    for (let page = 1; page <= MAX_PAGES; page++) {
      const listRes = await fetch(
        `${CONFIG.SUPABASE_URL}/auth/v1/admin/users?page=${page}&per_page=${PER_PAGE}`,
        { method: 'GET', headers }
      );
      if (!listRes.ok) {
        return res.status(200).json({ success: true, status: 'unknown' });
      }
      const payload = await listRes.json().catch(() => ({}));
      const users = Array.isArray(payload?.users) ? payload.users : (Array.isArray(payload) ? payload : []);
      matchedUser = users.find((u) => String(u?.email || '').trim().toLowerCase() === email) || null;
      if (matchedUser) break;
      if (users.length < PER_PAGE) {
        scannedAll = true;
        break;
      }
    }

    if (matchedUser) {
      return res.status(200).json({ success: true, status: classifyUserAuthMethod(matchedUser) });
    }
    return res.status(200).json({ success: true, status: scannedAll ? 'not_found' : 'unknown' });
  } catch (_err) {
    return res.status(200).json({ success: true, status: 'unknown' });
  }
}
