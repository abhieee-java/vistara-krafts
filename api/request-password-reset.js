import { CONFIG } from '../server/config.js';
import { EmailService } from '../server/email-service.js';
import {
  extractClientIp,
  evaluateRateLimit,
  commitRateLimitEntry,
  formatRemainingDuration,
  buildSupabaseServiceHeaders,
  findActiveUnexpiredLock
} from './send-verification-otp.js';

const ACTIVE_RESET_LOCK_MS = 60 * 60 * 1000; // 60 minutes (matches Supabase recovery link expiry)
const IP_WINDOW_MS = 15 * 60 * 1000;
const MAX_IP_REQUESTS = 5;

const resetIpHistory = new Map();
const activeResetLocks = new Map();

export function _resetPasswordResetHistory() {
  resetIpHistory.clear();
  activeResetLocks.clear();
}

function sanitizeRedirectTo(rawRedirect) {
  const defaultOrigin = String(CONFIG.SITE_URL || 'https://www.vistarakrafts.com')
    .replace(/\/+$/, '')
    .replace(/^https:\/\/vistarakrafts\.com$/i, 'https://www.vistarakrafts.com');
  const defaultUrl = `${defaultOrigin}/reset-password`;
  if (typeof rawRedirect !== 'string' || !rawRedirect.trim()) {
    return defaultUrl;
  }
  try {
    const parsed = new URL(rawRedirect.trim());
    if (parsed.origin === 'https://www.vistarakrafts.com' || parsed.origin === 'https://vistarakrafts.com') {
      return 'https://www.vistarakrafts.com/reset-password';
    }
    if (
      parsed.hostname.endsWith('.workers.dev') ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1'
    ) {
      return `${parsed.origin}/reset-password`;
    }
  } catch (_e) {}
  return defaultUrl;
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

    const email = (body.email || '').trim().toLowerCase();
    const redirectTo = sanitizeRedirectTo(body.redirectTo);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        error: 'A valid email address is required.'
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

    // 2. Network/IP burst protection
    const clientIp = extractClientIp(req);
    const ipCheck = evaluateRateLimit(clientIp, resetIpHistory, MAX_IP_REQUESTS, IP_WINDOW_MS);
    if (!ipCheck.allowed) {
      res.setHeader('Retry-After', String(ipCheck.retryAfter));
      return res.status(429).json({
        success: false,
        rateLimited: true,
        reason: ipCheck.reason,
        error: ipCheck.error,
        retryAfter: ipCheck.retryAfter
      });
    }

    // 3. Strict Active-Email Expiry Lock: Only 1 active reset email until it expires
    const lockKey = `reset:${email}`;
    const activeLock = await findActiveUnexpiredLock(lockKey, activeResetLocks);
    if (activeLock.locked) {
      res.setHeader('Retry-After', String(activeLock.retryAfter));
      res.setHeader('X-RateLimit-Limit', '1');
      res.setHeader('X-RateLimit-Remaining', '0');
      return res.status(429).json({
        success: false,
        rateLimited: true,
        activeEmailLock: true,
        code: 'ACTIVE_RESET_UNEXPIRED',
        error: `A password reset link was already sent to ${email} and is still valid for ${formatRemainingDuration(activeLock.retryAfter)}. Please check your inbox (and spam) or wait until it expires.`,
        retryAfter: activeLock.retryAfter,
        expiresAt: activeLock.expiresAt
      });
    }

    // 4. Generate branded recovery link (vistarakrafts.com/reset-password) via Admin API + Resend when configured
    const canSendBrandedEmail = Boolean(CONFIG.SUPABASE_SERVICE_ROLE_KEY && CONFIG.RESEND_API_KEY);
    let sentViaBrandedEmail = false;

    if (canSendBrandedEmail) {
      const genRes = await fetch(`${CONFIG.SUPABASE_URL}/auth/v1/admin/generate_link`, {
        method: 'POST',
        headers: buildSupabaseServiceHeaders(CONFIG.SUPABASE_SERVICE_ROLE_KEY),
        body: JSON.stringify({
          type: 'recovery',
          email,
          options: {
            redirect_to: redirectTo
          }
        })
      });

      if (!genRes.ok) {
        const errText = await genRes.text();
        let errJson = {};
        try { errJson = JSON.parse(errText); } catch (_e) {}
        const rawMsg = String(errJson.msg || errJson.error_description || errJson.message || errText || '').trim();
        // Anti-enumeration: if account doesn't exist, return generic 200 without revealing it
        if (genRes.status === 404 || /user not found|not found/i.test(rawMsg)) {
          sentViaBrandedEmail = true;
        } else {
          return res.status(genRes.status >= 400 && genRes.status < 500 ? genRes.status : 500).json({
            success: false,
            error: 'Unable to send password reset email right now. Please try again shortly.'
          });
        }
      } else {
        const linkData = await genRes.json().catch(() => ({}));
        const hashedToken = linkData.hashed_token || linkData.properties?.hashed_token || '';
        const recipientName = linkData.user_metadata?.full_name || linkData.user_metadata?.name || '';
        if (hashedToken) {
          const brandedResetUrl = `${redirectTo}?token_hash=${encodeURIComponent(hashedToken)}&type=recovery`;
          await EmailService.sendPasswordResetEmail({
            email,
            name: recipientName,
            resetUrl: brandedResetUrl
          });
          sentViaBrandedEmail = true;
        }
      }
    }

    // Fallback: Supabase native /auth/v1/recover pointing to branded redirect_to
    if (!sentViaBrandedEmail) {
      const recoverRes = await fetch(`${CONFIG.SUPABASE_URL}/auth/v1/recover`, {
        method: 'POST',
        headers: {
          'apikey': CONFIG.SUPABASE_ANON_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email,
          redirect_to: redirectTo
        })
      });

      if (!recoverRes.ok) {
        const errText = await recoverRes.text();
        let errJson = {};
        try { errJson = JSON.parse(errText); } catch (_e) {}
        const rawMsg = String(errJson.msg || errJson.error_description || errJson.message || errText || '').trim();

        if (recoverRes.status === 429 || /rate limit|too many|security purposes|once every/i.test(rawMsg)) {
          const retryHeader = Number(recoverRes.headers.get('retry-after') || 0);
          const retryAfter = retryHeader > 0 ? retryHeader : 60;
          const expMs = Date.now() + retryAfter * 1000;
          activeResetLocks.set(lockKey, expMs);
          res.setHeader('Retry-After', String(retryAfter));
          return res.status(429).json({
            success: false,
            rateLimited: true,
            activeEmailLock: true,
            code: 'SUPABASE_RATE_LIMITED',
            error: `A reset email was recently requested. Please wait ${formatRemainingDuration(retryAfter)} before requesting another link.`,
            retryAfter,
            expiresAt: new Date(expMs).toISOString()
          });
        }

        return res.status(recoverRes.status >= 400 && recoverRes.status < 500 ? recoverRes.status : 500).json({
          success: false,
          error: rawMsg || 'Unable to send password reset email right now. Please try again shortly.'
        });
      }
    }

    // 5. Commit active lock (in-memory + persistent Supabase record)
    commitRateLimitEntry(clientIp, resetIpHistory, IP_WINDOW_MS);
    const expiresAtMs = Date.now() + ACTIVE_RESET_LOCK_MS;
    const expiresAtIso = new Date(expiresAtMs).toISOString();
    activeResetLocks.set(lockKey, expiresAtMs);

    if (CONFIG.SUPABASE_SERVICE_ROLE_KEY) {
      try {
        await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/email_verification_codes`, {
          method: 'POST',
          headers: buildSupabaseServiceHeaders(CONFIG.SUPABASE_SERVICE_ROLE_KEY),
          body: JSON.stringify({
            email: lockKey,
            code: 'PWDRST',
            attempts: 0,
            expires_at: expiresAtIso,
            ip_address: clientIp === 'unknown' ? null : clientIp
          })
        });
      } catch (_persistErr) {}
    }

    res.setHeader('X-RateLimit-Limit', '1');
    res.setHeader('X-RateLimit-Remaining', '0');

    return res.status(200).json({
      success: true,
      message: `If an account exists for ${email}, a password reset link has been sent.`,
      expiresAt: expiresAtIso,
      expiresInSeconds: Math.floor(ACTIVE_RESET_LOCK_MS / 1000)
    });
  } catch (err) {
    console.error('[Vistāra Password Reset API] Error:', err);
    return res.status(500).json({
      success: false,
      error: err.message || 'Failed to process password reset request.'
    });
  }
}
