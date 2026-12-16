import test from 'node:test';
import assert from 'node:assert/strict';
import sendOtpHandler, { _resetRateLimitHistory } from '../api/send-verification-otp.js';
import requestPasswordResetHandler, { _resetPasswordResetHistory } from '../api/request-password-reset.js';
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
