import { CONFIG } from '../server/config.js';
import {
  extractClientIp,
  evaluateRateLimit,
  commitRateLimitEntry,
  buildSupabaseServiceHeaders
} from './send-verification-otp.js';

const IP_WINDOW_MS = 15 * 60 * 1000;
const MAX_IP_REGISTRATIONS = 10;
const registerIpHistory = new Map();

export function _resetRegisterHistory() {
  registerIpHistory.clear();
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Forwarded-For');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: 'Method Not Allowed. Use POST.'
    });
  }

  try {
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
    const password = String(body.password || '');
    const name = String(body.name || '').trim();
    const rawPhone = String(body.phone || '').trim();
    const phone = rawPhone ? rawPhone.replace(/^\+91\s?/, '') : '';

    if (phone && !/^[0-9]{10}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a valid 10-digit Indian mobile number (digits only).'
      });
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        error: 'A valid email address is required.'
      });
    }

    if (!password || password.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 8 characters.'
      });
    }

    // 1. Reject suspended accounts
    try {
      const blockRes = await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/rpc/is_customer_blocked`, {
        method: 'POST',
        headers: {
          'apikey': CONFIG.SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${CONFIG.SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ p_email: email })
      });
      if (blockRes.ok) {
        const isBlocked = await blockRes.json();
        if (isBlocked) {
          return res.status(403).json({
            success: false,
            blocked: true,
            error: 'This account has been suspended by administration. If you believe this is a mistake, please email support@vistarakrafts.com.'
          });
        }
      }
    } catch (_e) {}

    // 2. IP rate limiting
    const clientIp = extractClientIp(req);
    const ipCheck = evaluateRateLimit(clientIp, registerIpHistory, MAX_IP_REGISTRATIONS, IP_WINDOW_MS);
    if (!ipCheck.allowed) {
      res.setHeader('Retry-After', String(ipCheck.retryAfter));
      return res.status(429).json({
        success: false,
        rateLimited: true,
        error: 'Too many attempts. Please wait a minute before trying again.',
        retryAfter: ipCheck.retryAfter
      });
    }

    if (!CONFIG.SUPABASE_SERVICE_ROLE_KEY) {
      return res.status(503).json({
        success: false,
        error: 'Registration service is temporarily unavailable. Please try again shortly.'
      });
    }

    // 3. Create unconfirmed user via Supabase Admin API — NEVER sends Supabase's confirmation link email.
    //    Only our branded 6-digit OTP email (/api/send-verification-otp) will be sent.
    const adminRes = await fetch(`${CONFIG.SUPABASE_URL}/auth/v1/admin/users`, {
      method: 'POST',
      headers: buildSupabaseServiceHeaders(CONFIG.SUPABASE_SERVICE_ROLE_KEY),
      body: JSON.stringify({
        email,
        password,
        email_confirm: false,
        user_metadata: {
          full_name: name,
          phone
        }
      })
    });

    if (!adminRes.ok) {
      const errText = await adminRes.text();
      let errJson = {};
      try { errJson = JSON.parse(errText); } catch (_e) {}
      const rawMsg = String(errJson.msg || errJson.error_description || errJson.message || errText || '').trim();
      const lower = rawMsg.toLowerCase();

      if (adminRes.status === 422 || lower.includes('already been registered') || lower.includes('already registered') || lower.includes('already exists') || lower.includes('email_exists')) {
        return res.status(409).json({
          success: false,
          code: 'EMAIL_EXISTS',
          error: 'An account with this email already exists. Sign in below.'
        });
      }
      if (lower.includes('password') || lower.includes('weak')) {
        return res.status(400).json({
          success: false,
          code: 'WEAK_PASSWORD',
          error: rawMsg || 'Please choose a stronger password.'
        });
      }
      return res.status(adminRes.status >= 400 && adminRes.status < 500 ? adminRes.status : 500).json({
        success: false,
        error: rawMsg || 'Unable to create account right now. Please try again.'
      });
    }

    commitRateLimitEntry(clientIp, registerIpHistory, IP_WINDOW_MS);
    const createdUser = await adminRes.json().catch(() => ({}));
    return res.status(200).json({
      success: true,
      user: {
        id: createdUser.id || '',
        email: createdUser.email || email,
        user_metadata: createdUser.user_metadata || { full_name: name, phone }
      }
    });
  } catch (err) {
    console.error('[Vistāra Register API] Error:', err);
    return res.status(500).json({
      success: false,
      error: err.message || 'Unable to create account right now. Please try again.'
    });
  }
}
