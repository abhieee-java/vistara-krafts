import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve('.');

function setupStoreSandbox() {
  const storeBridgeCode = fs.readFileSync(path.join(ROOT, 'store-bridge.js'), 'utf8');
  const supabaseConfigCode = fs.readFileSync(path.join(ROOT, 'supabase-config.js'), 'utf8');

  const storageMock = {};
  const listeners = {};
  const mockLocalStorage = {
    getItem: (k) => (k in storageMock ? storageMock[k] : null),
    setItem: (k, v) => { storageMock[k] = String(v); },
    removeItem: (k) => { delete storageMock[k]; },
    clear: () => { Object.keys(storageMock).forEach(k => delete storageMock[k]); }
  };

  const sandbox = {
    window: {},
    document: {
      addEventListener: () => {},
      removeEventListener: () => {},
      querySelector: () => null,
      querySelectorAll: () => [],
      getElementById: () => null
    },
    addEventListener: (ev, fn) => {
      listeners[ev] = listeners[ev] || [];
      listeners[ev].push(fn);
    },
    dispatchWindowEvent: (ev, payload) => {
      (listeners[ev] || []).forEach(fn => fn(payload));
    },
    localStorage: mockLocalStorage,
    console: { log: () => {}, warn: () => {}, info: () => {}, error: () => {} },
    setTimeout: (fn) => fn(),
    clearTimeout: () => {},
    setInterval: () => {},
    clearInterval: () => {},
    fetch: async () => ({ ok: true, json: async () => ({}) }),
    BroadcastChannel: class {
      postMessage() {}
      close() {}
    },
    __VK_TEST_ENV__: true
  };
  sandbox.window = sandbox;
  sandbox.global = sandbox;
  sandbox.self = sandbox;

  vm.createContext(sandbox);
  vm.runInContext(supabaseConfigCode, sandbox);
  vm.runInContext(storeBridgeCode, sandbox);

  return { sandbox, Store: sandbox.StorefrontBridge, Supabase: sandbox.VistaraSupabase, storageMock };
}

test('1. Cross-tab storage removal of AUTH_SESSION notifies auth_updated and orders_updated', () => {
  const { sandbox, Store, storageMock } = setupStoreSandbox();

  Store.loginPatron({
    provider: 'email',
    mode: 'register',
    email: 'meera.kapoor@example.com',
    password: 'password123',
    name: 'Meera Kapoor'
  });
  assert.strictEqual(Store.isAuthenticated(), true);

  const events = [];
  Store.subscribe((ev, payload) => events.push({ ev, payload }));

  // Simulate another tab signing out and clearing ram_vk_cf_auth_v2
  delete storageMock['ram_vk_cf_auth_v2'];
  sandbox.dispatchWindowEvent('storage', { key: 'ram_vk_cf_auth_v2', newValue: null });

  assert.strictEqual(Store.isAuthenticated(), false);
  assert.ok(events.some(e => e.ev === 'auth_updated' && e.payload === null));
  assert.ok(events.some(e => e.ev === 'orders_updated' && Array.isArray(e.payload) && e.payload.length === 0));
});

test('2. Cross-tab storage removal of Supabase auth token clears local patron session', () => {
  const { sandbox, Store, storageMock } = setupStoreSandbox();

  Store.loginPatron({
    provider: 'email',
    mode: 'register',
    email: 'arjun.nair@example.com',
    password: 'password123',
    name: 'Arjun Nair'
  });
  assert.strictEqual(Store.isAuthenticated(), true);

  storageMock['sb-niamxrskqhjvzwxomxrx-auth-token'] = '{"access_token":"abc"}';
  delete storageMock['sb-niamxrskqhjvzwxomxrx-auth-token'];
  sandbox.dispatchWindowEvent('storage', { key: 'sb-niamxrskqhjvzwxomxrx-auth-token', newValue: null });

  assert.strictEqual(Store.isAuthenticated(), false);
  assert.strictEqual(Store.getAuthSession(), null);
});

test('3. VistaraSupabase.signOut defaults to global scope and supports local scope override', async () => {
  const { Supabase } = setupStoreSandbox();
  const calls = [];
  Supabase.isConfigured = () => true;
  Supabase.getClient = () => ({
    auth: {
      signOut: async (opts) => {
        calls.push(opts);
        return { error: null };
      }
    }
  });

  await Supabase.signOut();
  await Supabase.signOut({ scope: 'local' });

  assert.strictEqual(calls[0].scope, 'global');
  assert.strictEqual(calls[1].scope, 'local');
});

test('4. app.js reconciles SIGNED_OUT, missing getSession(), server getUser() revocation, and reactive UI updates', () => {
  const appCode = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

  assert.ok(appCode.includes("event === 'SIGNED_OUT'"), 'onAuthStateChange must handle SIGNED_OUT');
  assert.ok(appCode.includes("event === 'INITIAL_SESSION' && !session"), 'onAuthStateChange must handle null INITIAL_SESSION');
  assert.ok(appCode.includes('clearStaleSupabaseAuth'), 'app.js must define clearStaleSupabaseAuth');
  assert.ok(appCode.includes('verifySupabaseSessionActive'), 'app.js must verify server session via getUser()');
  assert.ok(appCode.includes("await sb.auth.signOut({ scope: 'global' })"), 'handlePatronLogout must await global signOut');
  assert.ok(appCode.includes("event === 'auth_updated' || event === 'patron_profile_updated'"), 'Store.subscribe must re-render on auth_updated / patron_profile_updated');
  assert.ok(appCode.includes("'visibilitychange'") && appCode.includes("'focus'"), 'app.js must reconcile auth on tab focus/visibility return');
});
