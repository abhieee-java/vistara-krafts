import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve('.');

function setupStoreSandbox() {
  const storeBridgeCode = fs.readFileSync(path.join(ROOT, 'store-bridge.js'), 'utf8');
  const storageMock = {};
  const mockLocalStorage = {
    getItem: (k) => (k in storageMock ? storageMock[k] : null),
    setItem: (k, v) => { storageMock[k] = String(v); },
    removeItem: (k) => { delete storageMock[k]; },
    clear: () => { Object.keys(storageMock).forEach(k => delete storageMock[k]); }
  };

  const upsertCalls = [];
  const fetchCalls = [];

  const sandbox = {
    window: {},
    document: {
      addEventListener: () => {},
      removeEventListener: () => {},
      querySelector: () => null,
      querySelectorAll: () => [],
      getElementById: () => null
    },
    localStorage: mockLocalStorage,
    console: { log: () => {}, warn: () => {}, info: () => {}, error: () => {} },
    setTimeout: (fn) => fn(),
    clearTimeout: () => {},
    setInterval: () => {},
    clearInterval: () => {},
    fetch: async (url, opts) => {
      fetchCalls.push({ url: String(url), opts });
      return { ok: true, json: async () => ({}) };
    },
    BroadcastChannel: class { postMessage() {} close() {} },
    __VK_TEST_ENV__: true
  };
  sandbox.window = sandbox;
  sandbox.global = sandbox;
  sandbox.self = sandbox;
  sandbox.VistaraSupabase = {
    upsertProfile: async (payload) => {
      upsertCalls.push(payload);
      return { data: payload, error: null };
    }
  };

  vm.createContext(sandbox);
  vm.runInContext(storeBridgeCode, sandbox);

  return { Store: sandbox.StorefrontBridge, upsertCalls, fetchCalls };
}

test('1. loginPatron preserves Google avatar URL and city without extra storage', () => {
  const { Store } = setupStoreSandbox();
  const googlePfp = 'https://lh3.googleusercontent.com/a/ACg8ocKtestAvatar123=s96-c';
  Store.loginPatron({
    provider: 'google',
    mode: 'signin',
    email: 'ananya.google@example.com',
    name: 'Ananya Kalita',
    userId: '11111111-1111-4111-8111-111111111111',
    avatar: googlePfp,
    address: 'Zoo Road',
    city: 'Guwahati',
    pincode: '781024',
    supabaseVerified: true
  });

  const session = Store.getAuthSession();
  const profile = Store.getPatronProfile();
  assert.equal(session.avatar, googlePfp);
  assert.equal(profile.avatar, googlePfp);
  assert.equal(session.city, 'Guwahati');
  assert.equal(profile.city, 'Guwahati');
});

test('2. Avatar-only sync makes zero DB/API requests; address/city/pincode changes persist to DB', () => {
  const { Store, upsertCalls, fetchCalls } = setupStoreSandbox();
  Store.loginPatron({
    provider: 'google',
    mode: 'signin',
    email: 'patron.addr@example.com',
    name: 'Rohan Das',
    userId: '22222222-2222-4222-8222-222222222222',
    supabaseVerified: true
  });

  upsertCalls.length = 0;
  fetchCalls.length = 0;

  // Avatar-only update must NOT trigger DB upsert or /auth/profile PUT
  Store.savePatronProfile({ avatar: 'https://lh3.googleusercontent.com/a/new-avatar=s96-c' });
  assert.equal(upsertCalls.length, 0, 'Avatar-only sync must not call upsertProfile');
  assert.equal(fetchCalls.length, 0, 'Avatar-only sync must not call /auth/profile');

  // Address, city, and pincode change MUST persist to Supabase profiles
  Store.savePatronProfile({
    name: 'Rohan Das',
    phone: '+91 98765 43210',
    address: 'House 41, Beltola Tiniali',
    defaultAddress: 'House 41, Beltola Tiniali',
    city: 'Guwahati',
    pincode: '781028'
  });

  assert.equal(upsertCalls.length, 1, 'Address update must call upsertProfile');
  assert.equal(upsertCalls[0].address, 'House 41, Beltola Tiniali, Guwahati');
  assert.equal(upsertCalls[0].pincode, '781028');
});

test('2b. loginPatron never re-appends PIN code to street address across devices', () => {
  const { Store, upsertCalls } = setupStoreSandbox();
  Store.loginPatron({
    provider: 'google',
    mode: 'signin',
    email: 'cross.device@example.com',
    name: 'Meera Borah',
    userId: '33333333-3333-4333-8333-333333333333',
    address: 'House 41, Beltola',
    city: 'Guwahati',
    pincode: '781028',
    supabaseVerified: true
  });

  const session = Store.getAuthSession();
  const profile = Store.getPatronProfile();
  assert.equal(session.address, 'House 41, Beltola');
  assert.equal(profile.defaultAddress, 'House 41, Beltola');
  assert.equal(profile.pincode, '781028');
  assert.equal(upsertCalls.length, 1);
  assert.equal(upsertCalls[0].address, 'House 41, Beltola, Guwahati');
  assert.equal(upsertCalls[0].pincode, '781028');

  // Legacy trailing "- PIN" in address is also stripped cleanly on login
  upsertCalls.length = 0;
  Store.loginPatron({
    provider: 'email',
    mode: 'signin',
    email: 'legacy.pin@example.com',
    password: 'StrongPassword1',
    name: 'Legacy User',
    userId: '44444444-4444-4444-8444-444444444444',
    address: 'Zoo Road Tiniali - 781024',
    city: 'Guwahati',
    pincode: '781024',
    supabaseVerified: true
  });
  assert.equal(Store.getPatronProfile().defaultAddress, 'Zoo Road Tiniali');
  assert.equal(Store.getPatronProfile().pincode, '781024');
  assert.equal(upsertCalls[0].address, 'Zoo Road Tiniali, Guwahati');
});

test('3. app.js renders Google avatar with alphabet fallback and no storage duplication', () => {
  const appCode = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert.ok(appCode.includes('resolveUserAvatarUrl'), 'resolveUserAvatarUrl helper must exist');
  assert.ok(appCode.includes('renderUserAvatarHtml'), 'renderUserAvatarHtml helper must exist');
  assert.ok(appCode.includes('referrerpolicy="no-referrer"'), 'Google avatar img must include no-referrer');
  assert.ok(appCode.includes("onerror=\"this.style.display='none'"), 'Google avatar img must fall back to alphabet initial on error');
});
