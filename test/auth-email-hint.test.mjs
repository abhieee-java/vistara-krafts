import test from 'node:test';
import assert from 'node:assert/strict';
import handler, {
  classifyUserAuthMethod,
  _resetAuthEmailHintHistory
} from '../api/auth-email-hint.js';
import { CONFIG } from '../server/config.js';

function createMockRes() {
  const headers = {};
  let statusCode = 200;
  let body = null;
  return {
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    status(code) { statusCode = code; return this; },
    json(data) { body = data; return this; },
    end() { return this; },
    get statusCode() { return statusCode; },
    get body() { return body; },
    get headers() { return headers; }
  };
}

function mockUsersFetch(users) {
  const original = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.ok(String(url).includes('/auth/v1/admin/users'), `Unexpected URL: ${url}`);
    return new Response(JSON.stringify({ users }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  };
  return () => { globalThis.fetch = original; };
}

test('classifyUserAuthMethod identifies google_only, password, linked, and not_found', () => {
  assert.equal(classifyUserAuthMethod(null), 'not_found');
  assert.equal(
    classifyUserAuthMethod({ identities: [{ provider: 'google' }], app_metadata: { provider: 'google', providers: ['google'] } }),
    'google_only'
  );
  assert.equal(
    classifyUserAuthMethod({ identities: [{ provider: 'email' }], app_metadata: { provider: 'email', providers: ['email'] } }),
    'password'
  );
  assert.equal(
    classifyUserAuthMethod({ identities: [{ provider: 'google' }, { provider: 'email' }], app_metadata: { providers: ['google', 'email'] } }),
    'password'
  );
});

test('POST /api/auth-email-hint returns only status with no PII leaked', async () => {
  _resetAuthEmailHintHistory();
  const prevUrl = CONFIG.SUPABASE_URL;
  const prevKey = CONFIG.SUPABASE_SERVICE_ROLE_KEY;
  CONFIG.SUPABASE_URL = 'https://example.supabase.co';
  CONFIG.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';

  const restore = mockUsersFetch([
    {
      id: 'secret-id-1',
      email: 'googleuser@example.com',
      phone: '9999999999',
      user_metadata: { full_name: 'Secret Name' },
      app_metadata: { provider: 'google', providers: ['google'] },
      identities: [{ provider: 'google' }]
    },
    {
      id: 'secret-id-2',
      email: 'emailuser@example.com',
      app_metadata: { provider: 'email', providers: ['email'] },
      identities: [{ provider: 'email' }]
    }
  ]);

  try {
    // Google-only account
    const res1 = createMockRes();
    await handler({ method: 'POST', body: { email: 'GoogleUser@Example.com' }, headers: { 'x-forwarded-for': '10.0.0.1' } }, res1);
    assert.equal(res1.statusCode, 200);
    assert.deepEqual(res1.body, { success: true, status: 'google_only' });
    assert.equal(res1.headers['cache-control'], 'no-store');

    // Password account
    const res2 = createMockRes();
    await handler({ method: 'POST', body: { email: 'emailuser@example.com' }, headers: { 'x-forwarded-for': '10.0.0.2' } }, res2);
    assert.equal(res2.statusCode, 200);
    assert.deepEqual(res2.body, { success: true, status: 'password' });

    // Unknown email
    const res3 = createMockRes();
    await handler({ method: 'POST', body: { email: 'missing@example.com' }, headers: { 'x-forwarded-for': '10.0.0.3' } }, res3);
    assert.equal(res3.statusCode, 200);
    assert.deepEqual(res3.body, { success: true, status: 'not_found' });

    // Invalid email -> 400
    const res4 = createMockRes();
    await handler({ method: 'POST', body: { email: 'not-an-email' }, headers: { 'x-forwarded-for': '10.0.0.4' } }, res4);
    assert.equal(res4.statusCode, 400);
    assert.equal(res4.body.status, 'unknown');
  } finally {
    restore();
    CONFIG.SUPABASE_URL = prevUrl;
    CONFIG.SUPABASE_SERVICE_ROLE_KEY = prevKey;
  }
});

test('POST /api/auth-email-hint enforces per-IP rate limiting', async () => {
  _resetAuthEmailHintHistory();
  const prevUrl = CONFIG.SUPABASE_URL;
  const prevKey = CONFIG.SUPABASE_SERVICE_ROLE_KEY;
  CONFIG.SUPABASE_URL = 'https://example.supabase.co';
  CONFIG.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
  const restore = mockUsersFetch([]);

  try {
    let lastRes = null;
    for (let i = 0; i < 21; i++) {
      lastRes = createMockRes();
      await handler({ method: 'POST', body: { email: 'user@example.com' }, headers: { 'x-forwarded-for': '192.0.2.55' } }, lastRes);
    }
    assert.equal(lastRes.statusCode, 429);
    assert.equal(lastRes.body.rateLimited, true);
  } finally {
    restore();
    CONFIG.SUPABASE_URL = prevUrl;
    CONFIG.SUPABASE_SERVICE_ROLE_KEY = prevKey;
  }
});
