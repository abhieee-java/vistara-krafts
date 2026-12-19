import test from 'node:test';
import assert from 'node:assert/strict';
import sendOtpHandler, { _resetRateLimitHistory } from '../api/send-verification-otp.js';
import requestPasswordResetHandler, { _resetPasswordResetHistory } from '../api/request-password-reset.js';
import registerUserHandler, { _resetRegisterHistory } from '../api/register-user.js';
import { CONFIG } from '../server/config.js';
import { EmailService } from '../server/email-service.js';

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    headers,
    body: null,
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; },
    end() { return this; }
  };
}

test('1. OTP endpoint blocks duplicate email send until active 15m OTP expires', async () => {
  _resetRateLimitHistory();
  const originalFetch = globalThis.fetch;
  const originalSendOtp = EmailService.sendVerificationOtpEmail;
  const origServiceKey = CONFIG.SUPABASE_SERVICE_ROLE_KEY;
  CONFIG.SUPABASE_SERVICE_ROLE_KEY = '';

  let emailDispatches = 0;
  EmailService.sendVerificationOtpEmail = async () => {
    emailDispatches += 1;
    return { id: 'mock_resend_id_1' };
  };

  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes('is_customer_blocked')) {
      return new Response(JSON.stringify(false), { status: 200 });
    }
    if (u.includes('create_email_verification_code')) {
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }
    return new Response(JSON.stringify([]), { status: 200 });
  };

  try {
    const req1 = {
      method: 'POST',
      headers: { 'cf-connecting-ip': '198.51.100.10' },
      body: { email: 'patron.otp@example.com', name: 'Patron' }
    };
    const res1 = createMockRes();
    await sendOtpHandler(req1, res1);
    assert.equal(res1.statusCode, 200);
    assert.equal(res1.body.success, true);
    assert.equal(res1.body.expiresInSeconds, 900);
    assert.equal(emailDispatches, 1);

    // Immediate or subsequent attempt from a different IP for the same email while active OTP has not expired
    const req2 = {
      method: 'POST',
      headers: { 'cf-connecting-ip': '198.51.100.11' },
      body: { email: 'patron.otp@example.com', name: 'Patron' }
    };
    const res2 = createMockRes();
    await sendOtpHandler(req2, res2);
    assert.equal(res2.statusCode, 429);
    assert.equal(res2.body.success, false);
    assert.equal(res2.body.activeEmailLock, true);
    assert.equal(res2.body.code, 'ACTIVE_OTP_UNEXPIRED');
    assert.ok(res2.body.retryAfter > 800 && res2.body.retryAfter <= 900);
    assert.equal(emailDispatches, 1, 'Second OTP email must NOT be dispatched while active OTP is valid');
  } finally {
    globalThis.fetch = originalFetch;
    EmailService.sendVerificationOtpEmail = originalSendOtp;
    CONFIG.SUPABASE_SERVICE_ROLE_KEY = origServiceKey;
  }
});

test('2. Password reset endpoint enforces active-expiry lock and handles Supabase 429', async () => {
  _resetPasswordResetHistory();
  const originalFetch = globalThis.fetch;
  const origServiceKey = CONFIG.SUPABASE_SERVICE_ROLE_KEY;
  CONFIG.SUPABASE_SERVICE_ROLE_KEY = '';

  let recoverCalls = 0;
  let mockRecoverStatus = 200;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes('is_customer_blocked')) {
      return new Response(JSON.stringify(false), { status: 200 });
    }
    if (u.includes('/auth/v1/recover')) {
      recoverCalls += 1;
      if (mockRecoverStatus === 429) {
        return new Response(JSON.stringify({ msg: 'For security purposes, you can only request this once every 60 seconds.' }), {
          status: 429,
          headers: { 'retry-after': '60' }
        });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    }
    return new Response(JSON.stringify([]), { status: 200 });
  };

  try {
    // Invalid email rejected
    const badRes = createMockRes();
    await requestPasswordResetHandler({
      method: 'POST',
      headers: { 'cf-connecting-ip': '198.51.100.20' },
      body: { email: 'invalid-email' }
    }, badRes);
    assert.equal(badRes.statusCode, 400);

    // First reset request succeeds
    const res1 = createMockRes();
    await requestPasswordResetHandler({
      method: 'POST',
      headers: { 'cf-connecting-ip': '198.51.100.20' },
      body: { email: 'patron.reset@example.com', redirectTo: 'https://www.vistarakrafts.com/' }
    }, res1);
    assert.equal(res1.statusCode, 200);
    assert.equal(res1.body.success, true);
    assert.equal(res1.body.expiresInSeconds, 3600);
    assert.equal(recoverCalls, 1);

    // Second reset request from different IP for same email is blocked until active link expires
    const res2 = createMockRes();
    await requestPasswordResetHandler({
      method: 'POST',
      headers: { 'cf-connecting-ip': '198.51.100.21' },
      body: { email: 'patron.reset@example.com', redirectTo: 'https://www.vistarakrafts.com/' }
    }, res2);
    assert.equal(res2.statusCode, 429);
    assert.equal(res2.body.activeEmailLock, true);
    assert.equal(res2.body.code, 'ACTIVE_RESET_UNEXPIRED');
    assert.ok(res2.body.retryAfter > 3500 && res2.body.retryAfter <= 3600);
    assert.equal(recoverCalls, 1, 'Second reset email must NOT be triggered while active reset link is valid');

    // Supabase 429 for a different email is surfaced honestly (never faked as 200)
    mockRecoverStatus = 429;
    const res3 = createMockRes();
    await requestPasswordResetHandler({
      method: 'POST',
      headers: { 'cf-connecting-ip': '198.51.100.22' },
      body: { email: 'other.reset@example.com', redirectTo: 'https://www.vistarakrafts.com/' }
    }, res3);
    assert.equal(res3.statusCode, 429);
    assert.equal(res3.body.success, false);
    assert.equal(res3.body.code, 'SUPABASE_RATE_LIMITED');
  } finally {
    globalThis.fetch = originalFetch;
    CONFIG.SUPABASE_SERVICE_ROLE_KEY = origServiceKey;
  }
});

test('3. Branded password reset email uses vistarakrafts.com/reset-password and never exposes supabase.co', async () => {
  _resetPasswordResetHistory();
  const originalFetch = globalThis.fetch;
  const origServiceKey = CONFIG.SUPABASE_SERVICE_ROLE_KEY;
  const origResendKey = CONFIG.RESEND_API_KEY;
  const originalSendReset = EmailService.sendPasswordResetEmail;

  CONFIG.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_test_key';
  CONFIG.RESEND_API_KEY = 're_test_key';

  const sentEmails = [];
  EmailService.sendPasswordResetEmail = async (payload) => {
    sentEmails.push(payload);
    return { success: true, id: 'mock_reset_email_id' };
  };

  let mockUserFound = true;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes('is_customer_blocked')) {
      return new Response(JSON.stringify(false), { status: 200 });
    }
    if (u.includes('/auth/v1/admin/generate_link')) {
      if (!mockUserFound) {
        return new Response(JSON.stringify({ msg: 'User not found' }), { status: 404 });
      }
      return new Response(JSON.stringify({
        hashed_token: 'abc123hashedtoken',
        user_metadata: { full_name: 'Priya Das' }
      }), { status: 200 });
    }
    return new Response(JSON.stringify([]), { status: 200 });
  };

  try {
    // Untrusted redirect origin must be rewritten to vistarakrafts.com/reset-password
    const res1 = createMockRes();
    await requestPasswordResetHandler({
      method: 'POST',
      headers: { 'cf-connecting-ip': '198.51.100.30' },
      body: { email: 'priya@example.com', redirectTo: 'https://evil.example.com/phish' }
    }, res1);

    assert.equal(res1.statusCode, 200);
    assert.equal(res1.body.success, true);
    assert.equal(sentEmails.length, 1);
    assert.equal(sentEmails[0].resetUrl, 'https://www.vistarakrafts.com/reset-password?token_hash=abc123hashedtoken&type=recovery');
    assert.ok(!sentEmails[0].resetUrl.includes('supabase.co'));

    // HTML & plain-text email templates must contain branded URL and zero supabase.co links
    const html = EmailService.buildPasswordResetEmailHtml({ name: 'Priya', resetUrl: sentEmails[0].resetUrl });
    const text = EmailService.buildPasswordResetEmailText({ name: 'Priya', resetUrl: sentEmails[0].resetUrl });
    assert.ok(html.includes('https://www.vistarakrafts.com/reset-password?token_hash=abc123hashedtoken&type=recovery'));
    assert.ok(!html.includes('supabase.co'));
    assert.ok(text.includes('https://www.vistarakrafts.com/reset-password?token_hash=abc123hashedtoken&type=recovery'));
    assert.ok(!text.includes('supabase.co'));

    // Anti-enumeration: unknown email returns generic 200 without sending email
    mockUserFound = false;
    const resUnknown = createMockRes();
    await requestPasswordResetHandler({
      method: 'POST',
      headers: { 'cf-connecting-ip': '198.51.100.31' },
      body: { email: 'nobody@example.com', redirectTo: 'https://www.vistarakrafts.com/reset-password' }
    }, resUnknown);
    assert.equal(resUnknown.statusCode, 200);
    assert.equal(resUnknown.body.success, true);
    assert.equal(sentEmails.length, 1, 'Unknown email must not dispatch a reset email');
  } finally {
    globalThis.fetch = originalFetch;
    CONFIG.SUPABASE_SERVICE_ROLE_KEY = origServiceKey;
    CONFIG.RESEND_API_KEY = origResendKey;
    EmailService.sendPasswordResetEmail = originalSendReset;
  }
});

test('4. Register endpoint creates unconfirmed user via Admin API (never sends Supabase link email)', async () => {
  _resetRegisterHistory();
  const originalFetch = globalThis.fetch;
  const origServiceKey = CONFIG.SUPABASE_SERVICE_ROLE_KEY;
  CONFIG.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_test_key';

  const calledUrls = [];
  let sentBody = null;
  let mockStatus = 200;

  globalThis.fetch = async (url, opts) => {
    const u = String(url);
    calledUrls.push(u);
    if (u.includes('is_customer_blocked')) {
      return new Response(JSON.stringify(false), { status: 200 });
    }
    if (u.includes('/auth/v1/admin/users')) {
      sentBody = JSON.parse(opts.body);
      if (mockStatus === 422) {
        return new Response(JSON.stringify({ msg: 'User already registered' }), { status: 422 });
      }
      return new Response(JSON.stringify({ id: 'usr_123', email: sentBody.email }), { status: 200 });
    }
    return new Response(JSON.stringify({}), { status: 200 });
  };

  try {
    const res1 = createMockRes();
    await registerUserHandler({
      method: 'POST',
      headers: { 'cf-connecting-ip': '198.51.100.40' },
      body: { email: 'new.user@example.com', password: 'StrongPassword1', name: 'New User', phone: '9876543210' }
    }, res1);
    assert.equal(res1.statusCode, 200);
    assert.equal(res1.body.success, true);
    assert.equal(sentBody.email_confirm, false, 'User must be created unconfirmed for OTP verification');
    assert.ok(calledUrls.some(u => u.includes('/auth/v1/admin/users')));
    assert.ok(!calledUrls.some(u => u.includes('/auth/v1/signup')), 'Must NEVER call /auth/v1/signup');

    // Duplicate email returns 409 EMAIL_EXISTS
    mockStatus = 422;
    const res2 = createMockRes();
    await registerUserHandler({
      method: 'POST',
      headers: { 'cf-connecting-ip': '198.51.100.41' },
      body: { email: 'new.user@example.com', password: 'StrongPassword1', name: 'New User' }
    }, res2);
    assert.equal(res2.statusCode, 409);
    assert.equal(res2.body.code, 'EMAIL_EXISTS');
  } finally {
    globalThis.fetch = originalFetch;
    CONFIG.SUPABASE_SERVICE_ROLE_KEY = origServiceKey;
  }
});
