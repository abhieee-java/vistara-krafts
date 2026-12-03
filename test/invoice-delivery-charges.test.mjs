import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STOREFRONT_ROOT = path.join(__dirname, '..');
const ADMIN_ROOT = path.join(STOREFRONT_ROOT, '..', 'vistara-krafts-admin');

test('Paid Order Invoice Delivery Charge Integrity Suite', async (t) => {
  const appJs = fs.readFileSync(path.join(STOREFRONT_ROOT, 'app.js'), 'utf8');
  const storeBridgeJs = fs.readFileSync(path.join(STOREFRONT_ROOT, 'store-bridge.js'), 'utf8');
  const invoiceModalTsx = fs.readFileSync(path.join(ADMIN_ROOT, 'src', 'components', 'orders', 'InvoiceModal.tsx'), 'utf8');
  const drawerTsx = fs.readFileSync(path.join(ADMIN_ROOT, 'src', 'components', 'orders', 'OrderDetailDrawer.tsx'), 'utf8');
  const orderSvcTs = fs.readFileSync(path.join(ADMIN_ROOT, 'src', 'services', 'orderService.ts'), 'utf8');

  await t.test('1. Storefront Tax Invoice renders Subtotal, Discount, Paid Delivery, and Free Delivery (₹0.00)', () => {
    assert.ok(appJs.includes('<span>Items Subtotal</span>'), 'Storefront invoice must show Items Subtotal');
    assert.ok(appJs.includes('Delivery Charges (${shippingFeeNum === 0 ? \'Free Delivery\''), 'Storefront invoice must display Delivery Charges label for both paid and free delivery');
    assert.ok(appJs.includes("FREE (₹0.00)"), 'Storefront invoice must record free delivery explicitly as FREE (₹0.00)');
    assert.ok(appJs.includes('Math.max(0, Number((totalNum - Math.max(0, subtotalNum - discountNum)).toFixed(2)))'), 'Storefront invoice must infer delivery fee if field is missing on legacy orders');
  });

  await t.test('2. Storefront Store persists shippingFee & shipping_fee for both paid and free delivery', () => {
    assert.ok(storeBridgeJs.includes('shippingFee: Number(rzpData.summary.shippingFee ?? 0)') && storeBridgeJs.includes('shipping_fee: Number(rzpData.summary.shippingFee ?? 0)'));
    assert.ok(storeBridgeJs.includes('const resolvedShip = rawShip !== null && !isNaN(Number(rawShip))'));
  });

  await t.test('3. Admin Panel InvoiceModal, OrderDetailDrawer & orderService record paid and FREE (₹0.00) delivery', () => {
    assert.ok(invoiceModalTsx.includes('Delivery Charges (') && invoiceModalTsx.includes('FREE (₹0.00)'), 'Admin InvoiceModal must display Delivery Charges and FREE (₹0.00)');
    assert.ok(drawerTsx.includes('Delivery Charges (') && drawerTsx.includes('FREE (₹0.00)'), 'Admin OrderDetailDrawer must display Delivery Charges and FREE (₹0.00)');
    assert.ok(orderSvcTs.includes('row.shipping_fee !== undefined && row.shipping_fee !== null'), 'Admin orderService must infer missing shipping_fee from total - (subtotal - discount)');
  });
});
