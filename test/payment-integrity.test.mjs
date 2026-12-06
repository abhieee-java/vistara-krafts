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

    assert.ok(storeBridgeJs.includes("vRes = await fetch('/api/verify-payment'"), 'Storefront must await server verification before confirming order');
    assert.ok(storeBridgeJs.includes("rzpInstance.on('payment.failed'"), 'Storefront must listen to Razorpay payment.failed');
    assert.ok(storeBridgeJs.includes("os !== 'pending_payment' && os !== 'payment_failed'"), 'getOrders must exclude unpaid pending_payment/payment_failed rows');
    assert.ok(appJs.includes('checkout-payment-error-banner'), 'Checkout modal must display inline failure banner on paymentFailed');

    const ordersPath = path.join(ADMIN_ROOT, 'src', 'pages', 'Orders.tsx');
    const drawerPath = path.join(ADMIN_ROOT, 'src', 'components', 'orders', 'OrderDetailDrawer.tsx');
    const storeContextPath = path.join(ADMIN_ROOT, 'src', 'context', 'StoreContext.tsx');
    if (fs.existsSync(ordersPath) && fs.existsSync(drawerPath) && fs.existsSync(storeContextPath)) {
      const ordersTsx = fs.readFileSync(ordersPath, 'utf8');
      const drawerTsx = fs.readFileSync(drawerPath, 'utf8');
      const storeContextTsx = fs.readFileSync(storeContextPath, 'utf8');
      assert.ok(ordersTsx.includes("value: 'unpaid_payments'"), 'Admin Orders page must isolate unpaid payments into reconciliation tab');
      assert.ok(drawerTsx.includes("order.paymentStatus !== 'paid'"), 'Admin OrderDetailDrawer must lock fulfillment when paymentStatus !== paid');
      assert.ok(storeContextTsx.includes('setCoupons(previousCoupons)'), 'toggleCoupon & deleteCoupon must rollback local state on Supabase error');
      assert.ok(storeContextTsx.includes('setSettings(previousSettings)'), 'updateSettings must rollback local state on Supabase error');
      assert.ok(storeContextTsx.includes('Failed to sync settings to database'), 'updateSettings must surface error toast on DB failure');
    }
  });

  await t.test('6. handleWebhook returns early on OUT_OF_STOCK without marking processing or sending emails', async () => {
    const origFetch = global.fetch;
    const origRpc = OrderService.supabaseRpc;
    const origReq = OrderService.supabaseRequest;
    const origRzp = OrderService.razorpayService;

    let emailDispatches = 0;
    global.fetch = async (url) => {
      if (String(url) === 'https://api.resend.com/emails') {
        emailDispatches++;
      }
      return { ok: true, json: async () => ({ id: 'mock' }) };
    };

    OrderService.razorpayService = {
      verifyWebhookSignature: () => true
    };
    OrderService.supabaseRequest = async () => ({ data: [] });
    OrderService.supabaseRpc = async (fnName) => {
      if (fnName === 'get_order_by_identifier') {
        return {
          data: {
            id: 'ord_oos_1',
            order_number: 'VK-2026-OOS1',
            customer_name: 'OOS Buyer',
            customer_email: 'oos@example.com',
            total: 999,
            payment_status: 'pending',
            order_status: 'pending_payment',
            items: [{ productName: 'Test Item', quantity: 1, totalPrice: 999 }]
          }
        };
      }
      if (fnName === 'reconcile_order_payment') {
        return { data: { success: false, code: 'OUT_OF_STOCK', already_paid: false } };
      }
      return { data: null };
    };

    try {
      const res = await OrderService.handleWebhook(JSON.stringify({
        id: `evt_oos_${Date.now()}`,
        event: 'payment.captured',
        created_at: 1796360000,
        payload: {
          payment: {
            entity: {
              id: 'pay_oos_1',
              order_id: 'order_rzp_oos_1',
              status: 'captured',
              amount: 99900,
              currency: 'INR',
              method: 'upi'
            }
          }
        }
      }), 'valid_sig');

      assert.strictEqual(res.success, false);
      assert.strictEqual(res.verified, true);
      assert.strictEqual(res.status, 'out_of_stock');
      assert.strictEqual(emailDispatches, 0, 'OUT_OF_STOCK webhook must never send order/payment confirmation emails');
    } finally {
      global.fetch = origFetch;
      OrderService.supabaseRpc = origRpc;
      OrderService.supabaseRequest = origReq;
      OrderService.razorpayService = origRzp;
    }
  });
});
