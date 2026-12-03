import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STOREFRONT_ROOT = path.join(__dirname, '..');

test('Coupon Code Validation & Inline UI Feedback Suite', async (t) => {
  const appJs = fs.readFileSync(path.join(STOREFRONT_ROOT, 'app.js'), 'utf8');
  const storeBridgeJs = fs.readFileSync(path.join(STOREFRONT_ROOT, 'store-bridge.js'), 'utf8');

  await t.test('1. Disabled, deleted, expired & unknown coupons all return "Invalid coupon code."', () => {
    assert.ok(!storeBridgeJs.includes('is currently disabled'), 'Must not expose disabled status to user');
    assert.ok(!storeBridgeJs.includes('has been deleted'), 'Must not expose deleted status to user');
    assert.ok(storeBridgeJs.includes("reason: 'invalid', message: 'Invalid coupon code.'"));
  });

  await t.test('2. Cart coupon UI renders inline alert/status feedback and clears on edit', () => {
    assert.ok(appJs.includes('oninput="window.clearCouponInlineError()"'));
    assert.ok(appJs.includes('id="cart-coupon-inline-error"'));
    assert.ok(appJs.includes("input.setAttribute('aria-invalid', 'true')"));
    assert.ok(!appJs.includes('Add more items to reach eligibility threshold.'), 'Must not show misleading eligibility toast on invalid codes');
  });

  await t.test('3. Runtime behavioral test: unknown, disabled, min_order & valid coupons', async () => {
    global.__VK_TEST_ENV__ = true;
    global.__VK_DISABLE_SUPABASE_AUTO_SYNC__ = true;
    const storage = new Map();
    global.localStorage = {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    };
    global.window = { location: { hash: '#/cart' } };
    global.document = {
      getElementById: () => null,
      querySelectorAll: () => []
    };

    // Seed a disabled coupon in dynamic cache
    storage.set('ram_vk_dynamic_coupons_v2', JSON.stringify({
      SECRET50: { code: 'SECRET50', type: 'flat', value: 50, minOrder: 0, isActive: false },
      SAVE100: { code: 'SAVE100', type: 'flat', value: 100, minOrder: 500, isActive: true }
    }));

    await import(`../store-bridge.js?v=coupon_${Date.now()}`);
    const Store = global.Store;

    Store.clearCart();
    Store.addToCart('vk-cat-res-201', 0, 1); // ₹599

    const emptyRes = Store.applyCoupon('   ');
    assert.strictEqual(emptyRes.valid, false);
    assert.strictEqual(emptyRes.reason, 'empty');

    const unknownRes = Store.applyCoupon('NOPE999');
    assert.strictEqual(unknownRes.valid, false);
    assert.strictEqual(unknownRes.reason, 'invalid');
    assert.strictEqual(unknownRes.message, 'Invalid coupon code.');

    const disabledRes = Store.applyCoupon('SECRET50');
    assert.strictEqual(disabledRes.valid, false);
    assert.strictEqual(disabledRes.reason, 'invalid');
    assert.strictEqual(disabledRes.message, 'Invalid coupon code.');

    const validRes = Store.applyCoupon('SAVE100');
    assert.strictEqual(validRes.valid, true);
    assert.strictEqual(Store.getCartSummary().couponDiscount, 100);
  });
});
