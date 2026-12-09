import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');
const storeBridgeCode = fs.readFileSync(path.join(ROOT, 'store-bridge.js'), 'utf8');

function createHarness() {
  const storage = new Map();
  const listeners = [];
  const events = [];
  const appliedSettingsCalls = [];
  const headline = { textContent: '' };

  const barEl = {
    id: 'top-announcement-bar',
    attrs: { 'data-announcement-state': 'unknown' },
    style: { display: 'none' },
    classes: new Set(['hidden']),
    classList: {
      add(c) { barEl.classes.add(c); },
      remove(c) { barEl.classes.delete(c); },
      contains(c) { return barEl.classes.has(c); }
    },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] ?? null; },
    querySelector() { return null; }
  };

  const localStorageMock = {
    getItem(k) { return storage.has(k) ? storage.get(k) : null; },
    setItem(k, v) { storage.set(k, String(v)); },
    removeItem(k) { storage.delete(k); }
  };

  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Set,
    Map,
    Promise,
    Error,
    RegExp,
    parseInt,
    parseFloat,
    isNaN,
    setTimeout: () => 0,
    clearTimeout: () => {},
    requestIdleCallback: undefined,
    localStorage: localStorageMock,
    sessionStorage: localStorageMock,
    fetch: async () => ({ ok: true, json: async () => [] }),
    document: {
      getElementById(id) {
        if (id === 'top-announcement-bar') return barEl;
        return null;
      },
      querySelectorAll(selector) { return selector === '.js-announcement-headline' ? [headline] : []; },
      addEventListener() {}
    },
    location: { hash: '#/home', pathname: '/' },
    window: null,
    self: null,
    applyStorefrontSettings(s) {
      appliedSettingsCalls.push(JSON.parse(JSON.stringify(s)));
    },
    VistaraSupabase: {
      isConfigured() { return true; },
      getClient() {
        return {
          channel(name) {
            const chain = {
              name,
              on(type, filter, cb) {
                listeners.push({ type, table: filter?.table, event: filter?.event, cb });
                return chain;
              },
              subscribe() { return chain; }
            };
            return chain;
          },
          from() {
            return {
              select() {
                return Promise.resolve({ data: [], error: null });
              }
            };
          }
        };
      }
    }
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.window.localStorage = localStorageMock;
  sandbox.window.location = sandbox.location;

  vm.createContext(sandbox);
  vm.runInContext(storeBridgeCode, sandbox);

  const Store = sandbox.StorefrontBridge;
  Store.subscribe((ev, data) => events.push({ ev, data }));

  const emitDbChange = (table, payload) => {
    const matches = listeners.filter(l => l.table === table);
    assert.ok(matches.length > 0, `Expected Realtime listener for table "${table}"`);
    matches.forEach(l => l.cb(payload));
  };

  return { sandbox, Store, barEl, headline, events, appliedSettingsCalls, listeners, emitDbChange };
}

test('Direct Realtime subscriptions handle settings, coupons, and orders without publish reload', () => {
  const { sandbox, Store, barEl, events, appliedSettingsCalls, listeners, emitDbChange } = createHarness();

  // Verify single channel subscribes directly to settings, coupons, and orders (no disabled tables like categories)
  const tables = listeners.map(l => l.table);
  assert.ok(tables.includes('settings'));
  assert.ok(tables.includes('coupons'));
  assert.ok(tables.includes('orders'));
  assert.equal(tables.includes('categories'), false);

  // 1. Settings -> announcement_bar toggle on/off
  emitDbChange('settings', {
    eventType: 'UPDATE',
    new: {
      key: 'announcement_bar',
      value: { text: 'Live Direct Dispatch Banner', enabled: true },
      updated_at: '2026-12-04T04:00:00Z'
    }
  });
  assert.equal(Store.getAnnouncementState(), 'enabled');
  assert.equal(barEl.style.display, '');
  assert.equal(barEl.classList.contains('hidden'), false);
  assert.equal(Store.getSettings().announcementBarText, 'Live Direct Dispatch Banner');

  emitDbChange('settings', {
    eventType: 'UPDATE',
    new: {
      key: 'announcement_bar',
      value: { text: 'Live Direct Dispatch Banner', enabled: false },
      updated_at: '2026-12-04T04:01:00Z'
    }
  });
  assert.equal(Store.getAnnouncementState(), 'disabled');
  assert.equal(barEl.style.display, 'none');

  // 2. Settings -> shipping threshold, courier & standard fee sync immediately
  emitDbChange('settings', {
    eventType: 'UPDATE',
    new: {
      key: 'shipping',
      value: {
        free_shipping_threshold: 2500,
        default_courier: 'Speed Post Express',
        standard_shipping_fee: 149,
        express_shipping_fee: 349
      },
      updated_at: '2026-12-04T04:02:00Z'
    }
  });
  const shipSettings = Store.getSettings();
  assert.equal(shipSettings.freeShippingThreshold, 2500);
  assert.equal(shipSettings.defaultCourier, 'Speed Post Express');
  assert.equal(shipSettings.standardShippingFee, 149);
  assert.ok(appliedSettingsCalls.length >= 2);
  assert.ok(events.some(e => e.ev === 'cart_updated'));

  // 3. Settings -> store_info contact info syncs immediately
  emitDbChange('settings', {
    eventType: 'UPDATE',
    new: {
      key: 'store_info',
      value: {
        name: 'Vistāra Krafts Guwahati',
        tagline: 'Assam Resin Studio',
        contactEmail: 'care@vistarakrafts.com',
        contactPhone: '+91 98765 43210',
        instagramHandle: '@vistarakrafts.assam'
      },
      updated_at: '2026-12-04T04:03:00Z'
    }
  });
  const infoSettings = Store.getSettings();
  assert.equal(infoSettings.storeName, 'Vistāra Krafts Guwahati');
  assert.equal(infoSettings.contactEmail, 'care@vistarakrafts.com');
  assert.equal(infoSettings.supportEmail, 'care@vistarakrafts.com');
  assert.equal(infoSettings.contactPhone, '+91 98765 43210');
  assert.equal(infoSettings.instagramHandle, '@vistarakrafts.assam');

  // 4. Coupons -> INSERT, apply in cart, then UPDATE to disabled clears active coupon immediately
  Store.addToCart({ id: 'prod-1', name: 'Teak Tray', price: 2000, regularPrice: 2500, stock: 10 }, 1);
  emitDbChange('coupons', {
    eventType: 'INSERT',
    new: {
      code: 'LIVE15',
      discount_type: 'percentage',
      discount_value: 15,
      min_order_value: 1000,
      is_active: true,
      show_in_storefront: true,
      expires_at: '2027-12-31T00:00:00Z'
    }
  });
  const applied = Store.applyCoupon('LIVE15');
  assert.equal(applied.valid, true);
  assert.equal(Store.getCartSummary().couponCode, 'LIVE15');
  assert.equal(Store.getCartSummary().couponDiscount, 300);

  // Admin disables coupon -> active cart coupon must clear immediately & re-applying reports Invalid coupon code.
  emitDbChange('coupons', {
    eventType: 'UPDATE',
    new: {
      code: 'LIVE15',
      discount_type: 'percentage',
      discount_value: 15,
      min_order_value: 1000,
      is_active: false,
      show_in_storefront: false,
      expires_at: '2027-12-31T00:00:00Z'
    }
  });
  assert.equal(Store.getCartSummary().couponCode, '');
  assert.equal(Store.getCartSummary().couponDiscount, 0);
  const reApplyDisabled = Store.applyCoupon('LIVE15');
  assert.equal(reApplyDisabled.valid, false);
  assert.equal(reApplyDisabled.message, 'Invalid coupon code.');

  // 5. Coupons -> DELETE removes coupon cleanly
  emitDbChange('coupons', {
    eventType: 'DELETE',
    old: { code: 'LIVE15' }
  });
  assert.equal(Boolean(Store.getAllCoupons().LIVE15 && !Store.getAllCoupons().LIVE15.isDeleted), false);

  // 6. Orders -> UPDATE status & tracking preserves existing items and isolates unrelated orders
  const seededOrders = [
    {
      id: 'ord-1',
      orderId: 'VK-1001',
      orderNumber: 'VK-1001',
      orderStatus: 'processing',
      paymentStatus: 'paid',
      items: [{ productName: 'Varmala Frame', qty: 1, price: 3200 }]
    }
  ];
  sandbox.localStorage.setItem('ram_vk_orders_v2', JSON.stringify(seededOrders));

  // Update matching order (without items in raw payload) -> items must be preserved, tracking & status updated
  emitDbChange('orders', {
    eventType: 'UPDATE',
    new: {
      id: 'ord-1',
      order_number: 'VK-1001',
      order_status: 'shipped',
      payment_status: 'paid',
      courier: 'DTDC Express',
      tracking_number: 'DTDC99887766',
      subtotal: 3200,
      shipping_fee: 0,
      total: 3200
    }
  });
  const ordersAfter = Store.getOrders();
  assert.equal(ordersAfter.length, 1);
  assert.equal(ordersAfter[0].orderStatus, 'shipped');
  assert.equal(ordersAfter[0].trackingNumber, 'DTDC99887766');
  assert.equal(ordersAfter[0].items.length, 1);
  assert.equal(ordersAfter[0].items[0].productName, 'Varmala Frame');

  // Unrelated customer order must NOT leak into Store.getOrders()
  emitDbChange('orders', {
    eventType: 'UPDATE',
    new: {
      id: 'ord-other',
      order_number: 'VK-9999',
      order_status: 'shipped',
      user_id: '00000000-0000-4000-8000-000000000099',
      customer_email: 'other@example.com'
    }
  });
  assert.equal(Store.getOrders().length, 1);
});


test('Realtime clears a visible announcement and prevents an older settings read from restoring it', async () => {
  const { sandbox, Store, barEl, headline, emitDbChange } = createHarness();
  const announcement = { key: 'announcement_bar', value: { enabled: true, text: 'Live message' } };

  emitDbChange('settings', { eventType: 'UPDATE', new: announcement });
  assert.equal(headline.textContent, 'Live message');
  assert.equal(barEl.style.display, '');

  let resolveSettings;
  sandbox.fetch = async (url) => ({
    ok: true,
    json: () => url.includes('/settings') ? new Promise(resolve => { resolveSettings = resolve; }) : []
  });

  await Store.syncSettingsFromSupabase(); // Finish the initial settings sync from the harness.
  emitDbChange('settings', { eventType: 'UPDATE', new: announcement });
  const pending = Store.syncSettingsFromSupabase();
  await Promise.resolve();
  emitDbChange('settings', {
    eventType: 'UPDATE', new: { key: 'announcement_bar', value: { enabled: true, text: '   ' } }
  });
  resolveSettings([announcement]);
  await pending;

  Store.applyAnnouncementBar();
  assert.equal(headline.textContent, '');
  assert.equal(barEl.style.display, 'none');

  emitDbChange('settings', { eventType: 'UPDATE', new: announcement });
  emitDbChange('settings', { eventType: 'DELETE', old: { key: 'announcement_bar' } });
  assert.equal(headline.textContent, '');
  assert.equal(barEl.style.display, 'none');
});
