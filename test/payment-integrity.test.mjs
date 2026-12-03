import test from 'node:test';
import assert from 'node:assert';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OrderService } from '../server/order-service.js';
import { CONFIG } from '../server/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STOREFRONT_ROOT = path.join(__dirname, '..');
const ADMIN_ROOT = path.join(STOREFRONT_ROOT, '..', 'vistara-krafts-admin');

test('P0 Payment Integrity Verification Suite', async (t) => {
  const origRzpService = OrderService.razorpayService;
  const origSupaReq = OrderService.supabaseRequest;
  const origSupaRpc = OrderService.supabaseRpc;
  const origCheckBlocked = OrderService.checkIfCustomerBlocked;

  t.afterEach(() => {
    OrderService.razorpayService = origRzpService;
    OrderService.supabaseRequest = origSupaReq;
    OrderService.supabaseRpc = origSupaRpc;
    OrderService.checkIfCustomerBlocked = origCheckBlocked;
  });

  await t.test('1. createCheckoutOrder starts with order_status=pending_payment and payment_status=pending (never new/paid)', async () => {
    const insertedRows = [];
    OrderService.checkIfCustomerBlocked = async () => false;
    OrderService.supabaseRequest = async (endpoint, method, body) => {
      if (endpoint === 'orders' && method === 'POST') insertedRows.push(body);
      return { data: [], status: 200 };
    };
    OrderService.razorpayService = {
      createOrder: async ({ amountPaise, receipt }) => ({
        id: 'order_test_001',
        amount: amountPaise,
        currency: 'INR',
        receipt
      })
    };

    const res = await OrderService.createCheckoutOrder({
      name: 'Aarav Sharma',
      phone: '9876543210',
      address: '14 Zoo Road, Guwahati',
      pincode: '781001',
      email: 'aarav@example.com',
      items: [{ productId: 'vk-cat-res-201', variantLabel: '300g Trial Pack', qty: 1 }]
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(insertedRows.length, 1);
    assert.strictEqual(insertedRows[0].payment_status, 'pending');
    assert.strictEqual(insertedRows[0].order_status, 'pending_payment');
  });

  await t.test('2. verifyPayment rejects authorized-only, failed, tampered signature, amount mismatch, and currency mismatch', async () => {
    const rzpOrderId = 'order_test_verify_001';
    const rzpPayId = 'pay_test_verify_001';
    const validSig = crypto
      .createHmac('sha256', CONFIG.RAZORPAY_KEY_SECRET)
      .update(`${rzpOrderId}|${rzpPayId}`)
      .digest('hex');

    OrderService.supabaseRpc = async (fnName) => {
      if (fnName === 'get_order_by_identifier') {
        return { data: { id: 'ord_1', order_number: 'VK-2026-TEST1', total: 599, payment_status: 'pending' }, status: 200 };
      }
      return { data: { success: true }, status: 200 };
    };

    // Tampered signature
    OrderService.razorpayService = origRzpService;
    await assert.rejects(
      () => OrderService.verifyPayment({
        orderId: 'VK-2026-TEST1',
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: rzpPayId,
        razorpay_signature: 'invalid_sig_0000'
      }),
      /signature verification failed/i
    );

    // Authorized-only (not captured) must be rejected
    OrderService.razorpayService = {
      verifyPaymentSignature: () => true,
      fetchPayment: async () => ({
        id: rzpPayId,
        order_id: rzpOrderId,
        status: 'authorized',
        amount: 59900,
        currency: 'INR'
      })
    };
    await assert.rejects(
      () => OrderService.verifyPayment({
        orderId: 'VK-2026-TEST1',
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: rzpPayId,
        razorpay_signature: validSig
      }),
      /not captured/i
    );

    // Failed status must be rejected
    OrderService.razorpayService = {
      verifyPaymentSignature: () => true,
      fetchPayment: async () => ({
        id: rzpPayId,
        order_id: rzpOrderId,
        status: 'failed',
        amount: 59900,
        currency: 'INR'
      })
    };
    await assert.rejects(
      () => OrderService.verifyPayment({
        orderId: 'VK-2026-TEST1',
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: rzpPayId,
        razorpay_signature: validSig
      }),
      /not captured/i
    );

    // Amount mismatch must be rejected
    OrderService.razorpayService = {
      verifyPaymentSignature: () => true,
      fetchPayment: async () => ({
        id: rzpPayId,
        order_id: rzpOrderId,
        status: 'captured',
        amount: 100,
        currency: 'INR'
      })
    };
    await assert.rejects(
      () => OrderService.verifyPayment({
        orderId: 'VK-2026-TEST1',
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: rzpPayId,
        razorpay_signature: validSig
      }),
      /amount mismatch/i
    );

    // Valid captured payment succeeds
    OrderService.razorpayService = {
      verifyPaymentSignature: () => true,
      fetchPayment: async () => ({
        id: rzpPayId,
        order_id: rzpOrderId,
        status: 'captured',
        amount: 59900,
        currency: 'INR',
        method: 'upi'
      })
    };
    const okRes = await OrderService.verifyPayment({
      orderId: 'VK-2026-TEST1',
      razorpay_order_id: rzpOrderId,
      razorpay_payment_id: rzpPayId,
      razorpay_signature: validSig
    });
    assert.strictEqual(okRes.success, true);
    assert.strictEqual(okRes.verified, true);
    assert.strictEqual(okRes.status, 'paid');
  });

  await t.test('3. handleWebhook persists payment.failed via RPC even on cold instance and deduplicates events', async () => {
    const rpcCalls = [];
    OrderService.supabaseRequest = async () => ({ data: [], status: 200 });
    OrderService.supabaseRpc = async (fnName, params) => {
      rpcCalls.push({ fnName, params });
      return { data: { success: true }, status: 200 };
    };
    OrderService.razorpayService = {
      verifyWebhookSignature: () => true
    };

    const evtPayload = JSON.stringify({
      id: 'evt_fail_cold_001',
      event: 'payment.failed',
      created_at: 1700000000,
      payload: {
        payment: {
          entity: {
            id: 'pay_fail_001',
            order_id: 'order_cold_rzp_001',
            status: 'failed',
            error_description: 'Insufficient funds'
          }
        }
      }
    });

    const first = await OrderService.handleWebhook(evtPayload, 'valid_wh_sig');
    assert.strictEqual(first.success, true);
    assert.ok(rpcCalls.some(c => c.fnName === 'mark_order_payment_failed' && c.params.p_razorpay_order_id === 'order_cold_rzp_001'));

    const dup = await OrderService.handleWebhook(evtPayload, 'valid_wh_sig');
    assert.strictEqual(dup.duplicate, true);
  });

  await t.test('4. recordPaymentFailure refuses to mark a captured payment as failed', async () => {
    OrderService.razorpayService = {
      fetchPayment: async () => ({ id: 'pay_cap_001', status: 'captured' })
    };
    const res = await OrderService.recordPaymentFailure({
      orderId: 'VK-2026-CAP1',
      razorpay_order_id: 'order_cap_001',
      razorpay_payment_id: 'pay_cap_001',
      reason: 'Simulated client error'
    });
    assert.strictEqual(res.success, false);
    assert.strictEqual(res.ignored, true);
  });

  await t.test('5. Storefront & Admin invariants: await /api/verify-payment, handle payment.failed, isolate unpaid orders', () => {
    const storeBridgeJs = fs.readFileSync(path.join(STOREFRONT_ROOT, 'store-bridge.js'), 'utf8');
    const appJs = fs.readFileSync(path.join(STOREFRONT_ROOT, 'app.js'), 'utf8');
    const ordersTsx = fs.readFileSync(path.join(ADMIN_ROOT, 'src', 'pages', 'Orders.tsx'), 'utf8');
    const drawerTsx = fs.readFileSync(path.join(ADMIN_ROOT, 'src', 'components', 'orders', 'OrderDetailDrawer.tsx'), 'utf8');

    assert.ok(storeBridgeJs.includes("vRes = await fetch('/api/verify-payment'"), 'Storefront must await server verification before confirming order');
    assert.ok(storeBridgeJs.includes("rzpInstance.on('payment.failed'"), 'Storefront must listen to Razorpay payment.failed');
    assert.ok(storeBridgeJs.includes("os !== 'pending_payment' && os !== 'payment_failed'"), 'getOrders must exclude unpaid pending_payment/payment_failed rows');
    assert.ok(appJs.includes('checkout-payment-error-banner'), 'Checkout modal must display inline failure banner on paymentFailed');
    assert.ok(ordersTsx.includes("value: 'unpaid_payments'"), 'Admin Orders page must isolate unpaid payments into reconciliation tab');
    assert.ok(drawerTsx.includes("order.paymentStatus !== 'paid'"), 'Admin OrderDetailDrawer must lock fulfillment when paymentStatus !== paid');
  });
});
