import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { OrderService } from '../server/order-service.js';
import { PriceCalculator } from '../server/price-calculator.js';
import { EmailService } from '../server/email-service.js';

function createStatefulMockEnv() {
  const dbOrders = new Map();
  const dbPayments = new Map();
  let rzpSeq = 1;
  let forceInsertFailure = false;

  const origCalc = PriceCalculator.calculateAuthoritativeOrder;
  const origSupaReq = OrderService.supabaseRequest;
  const origSupaRpc = OrderService.supabaseRpc;
  const origBlocked = OrderService.checkIfCustomerBlocked;
  const origRzp = OrderService.razorpayService;
  const origOrderEmail = EmailService.sendOrderConfirmationEmail;
  const origPayEmail = EmailService.sendPaymentConfirmationEmail;

  const emailsSent = [];

  PriceCalculator.calculateAuthoritativeOrder = async ({ items }) => {
    const qty = Array.isArray(items) && items[0] ? Number(items[0].qty || 1) : 1;
    const subtotal = 999 * qty;
    return {
      subtotal,
      couponDiscount: 0,
      couponCode: '',
      gstAmount: 0,
      shippingFee: subtotal >= 999 ? 0 : 99,
      total: subtotal >= 999 ? subtotal : subtotal + 99,
      amountPaise: (subtotal >= 999 ? subtotal : subtotal + 99) * 100,
      itemsCount: qty,
      items: [{ productId: 'vk-cat-res-201', name: 'Test Resin', qty, price: 999, totalPrice: subtotal }],
      couponValidation: null
    };
  };

  OrderService.checkIfCustomerBlocked = async () => false;

  OrderService.razorpayService = {
    createOrder: async ({ amountPaise, receipt }) => ({
      id: `order_mock_${rzpSeq++}_${crypto.randomBytes(2).toString('hex')}`,
      amount: amountPaise,
      receipt
    }),
    verifyPaymentSignature: () => true,
    verifyWebhookSignature: () => true,
    fetchPayment: async (payId) => {
      // Find matching order amount
      for (const o of dbOrders.values()) {
        if (o._lastPayId === payId || o.razorpay_payment_id === payId) {
          return { id: payId, order_id: o.razorpay_order_id, status: 'captured', currency: 'INR', amount: Math.round(o.total * 100), method: 'upi' };
        }
      }
      return { id: payId, order_id: payId.split('__')[0], status: 'captured', currency: 'INR', amount: 99900, method: 'upi' };
    }
  };

  EmailService.sendOrderConfirmationEmail = async ({ order }) => {
    emailsSent.push({ type: 'order', orderNumber: order.order_number });
    return { success: true };
  };
  EmailService.sendPaymentConfirmationEmail = async ({ order, paymentId }) => {
    emailsSent.push({ type: 'payment', orderNumber: order.order_number, paymentId });
    return { success: true };
  };

  OrderService.supabaseRequest = async (endpoint, method = 'GET', body = null) => {
    if (endpoint === 'orders' && method === 'POST') {
      if (forceInsertFailure) {
        return { error: 'simulated RLS/DB insert failure', status: 500 };
      }
      dbOrders.set(body.id, { ...body });
      return { data: [{ ...body }], status: 201 };
    }
    if (endpoint.startsWith('orders?idempotency_key=eq.')) {
      const key = decodeURIComponent(endpoint.split('idempotency_key=eq.')[1].split('&')[0]);
      const found = Array.from(dbOrders.values()).filter(o => o.idempotency_key === key);
      return { data: found, status: 200 };
    }
    if (endpoint.startsWith('orders?')) {
      const m = endpoint.match(/order_number\.eq\.([^,)]+)/);
      const rzp = endpoint.match(/razorpay_order_id\.eq\.([^,)]+)/);
      const found = Array.from(dbOrders.values()).filter(o =>
        (m && o.order_number === decodeURIComponent(m[1])) ||
        (rzp && o.razorpay_order_id === decodeURIComponent(rzp[1]))
      );
      return { data: found, status: 200 };
    }
    if (endpoint.startsWith('processed_webhook_events')) {
      return { data: [], status: 200 };
    }
    return { data: [], status: 200 };
  };

  OrderService.supabaseRpc = async (fnName, params = {}) => {
    if (fnName === 'get_order_by_identifier') {
      const ident = params.p_identifier;
      const found = Array.from(dbOrders.values()).find(o =>
        o.id === ident || o.order_number === ident || o.razorpay_order_id === ident
      );
      return { data: found || null, status: 200 };
    }
    if (fnName === 'reconcile_order_payment') {
      const found = Array.from(dbOrders.values()).find(o =>
        (params.p_razorpay_order_id && o.razorpay_order_id === params.p_razorpay_order_id) ||
        (params.p_order_number && o.order_number === params.p_order_number)
      );
      if (!found) return { data: { success: false, code: 'ORDER_NOT_FOUND' }, status: 200 };
      if (found.payment_status === 'paid') {
        return { data: { success: true, already_paid: true, order: { ...found } }, status: 200 };
      }
      found.payment_status = 'paid';
      found.order_status = 'processing';
      found.razorpay_payment_id = params.p_payment_id;
      dbPayments.set(params.p_payment_id, { payment_id: params.p_payment_id, order_id: found.id, razorpay_order_id: found.razorpay_order_id });
      return { data: { success: true, already_paid: false, order: { ...found } }, status: 200 };
    }
    if (fnName === 'mark_order_payment_failed') {
      const found = Array.from(dbOrders.values()).find(o =>
        o.razorpay_order_id === params.p_razorpay_order_id || o.order_number === params.p_order_number
      );
      if (!found) return { data: { success: false, code: 'ORDER_NOT_FOUND' }, status: 200 };
      if (found.payment_status === 'paid') {
        return { data: { success: true, ignored: true, payment_status: 'paid' }, status: 200 };
      }
      found.payment_status = 'failed';
      found.order_status = 'payment_failed';
      return { data: { success: true, payment_status: 'failed', order_status: 'payment_failed' }, status: 200 };
    }
    return { data: null, status: 200 };
  };

  return {
    dbOrders,
    dbPayments,
    emailsSent,
    setInsertFailure(v) { forceInsertFailure = v; },
    restore() {
      PriceCalculator.calculateAuthoritativeOrder = origCalc;
      OrderService.supabaseRequest = origSupaReq;
      OrderService.supabaseRpc = origSupaRpc;
      OrderService.checkIfCustomerBlocked = origBlocked;
      OrderService.razorpayService = origRzp;
      EmailService.sendOrderConfirmationEmail = origOrderEmail;
      EmailService.sendPaymentConfirmationEmail = origPayEmail;
    }
  };
}

test('Order Identity & Synchronization Suite', async (t) => {
  const env = createStatefulMockEnv();
  t.after(() => env.restore());

  const basePayload = {
    name: 'Aarav Sharma',
    phone: '9876543210',
    address: '12 Zoo Road, Guwahati',
    pincode: '781005',
    email: 'aarav@example.com',
    items: [{ productId: 'vk-cat-res-201', qty: 1 }]
  };

  await t.test('1. Consecutive & concurrent orders generate strictly unique ids and clean tracking_number', async () => {
    const [o1, o2, o3] = await Promise.all([
      OrderService.createCheckoutOrder({ ...basePayload, idempotencyKey: 'k1' }),
      OrderService.createCheckoutOrder({ ...basePayload, idempotencyKey: 'k2' }),
      OrderService.createCheckoutOrder({ ...basePayload, name: 'Meera Das', email: 'meera@example.com', idempotencyKey: 'k3' })
    ]);

    const nums = new Set([o1.orderNumber, o2.orderNumber, o3.orderNumber]);
    const ids = new Set([o1.internalId, o2.internalId, o3.internalId]);
    const rzps = new Set([o1.razorpayOrderId, o2.razorpayOrderId, o3.razorpayOrderId]);

    assert.equal(nums.size, 3);
    assert.equal(ids.size, 3);
    assert.equal(rzps.size, 3);

    for (const dbRow of env.dbOrders.values()) {
      assert.equal(dbRow.tracking_number, '', 'Razorpay order ID must never pollute tracking_number');
      assert.ok(dbRow.razorpay_order_id.startsWith('order_mock_'));
    }
  });

  await t.test('2. Idempotency key reuses pending checkout order instead of creating duplicates', async () => {
    const countBefore = env.dbOrders.size;
    const first = await OrderService.createCheckoutOrder({ ...basePayload, idempotencyKey: 'idem_retry_1' });
    const second = await OrderService.createCheckoutOrder({ ...basePayload, idempotencyKey: 'idem_retry_1' });
    assert.equal(env.dbOrders.size, countBefore + 1);
    assert.equal(first.orderNumber, second.orderNumber);
    assert.equal(first.internalId, second.internalId);
    assert.equal(first.razorpayOrderId, second.razorpayOrderId);
  });

  await t.test('3. Database insert failure fails closed and never returns checkout success', async () => {
    env.setInsertFailure(true);
    await assert.rejects(
      () => OrderService.createCheckoutOrder({ ...basePayload, idempotencyKey: 'fail_db_1' }),
      /Unable to initialize your order/
    );
    env.setInsertFailure(false);
  });

  await t.test('4. verifyPayment + duplicate callback + webhook return canonical IDs and single payment', async () => {
    const created = await OrderService.createCheckoutOrder({ ...basePayload, idempotencyKey: 'verify_flow_1' });
    const payId = `${created.razorpayOrderId}__pay1`;

    const v1 = await OrderService.verifyPayment({
      orderId: created.orderNumber,
      razorpay_order_id: created.razorpayOrderId,
      razorpay_payment_id: payId,
      razorpay_signature: 'sig_ok'
    });
    const v2 = await OrderService.verifyPayment({
      orderId: created.orderNumber,
      razorpay_order_id: created.razorpayOrderId,
      razorpay_payment_id: payId,
      razorpay_signature: 'sig_ok'
    });

    assert.equal(v1.success, true);
    assert.equal(v1.orderId, created.orderNumber);
    assert.equal(v1.orderNumber, created.orderNumber);
    assert.equal(v1.order_number, created.orderNumber);
    assert.equal(v1.internalId, created.internalId);
    assert.equal(v1.order.order_number, created.orderNumber);
    assert.equal(v1.order.trackingNumber, '');
    assert.equal(v1.alreadyProcessed, false);
    assert.equal(v2.alreadyProcessed, true);
    assert.equal(env.dbPayments.size, 1);

    // Failed callback after payment captured must never overwrite paid status
    const failRes = await OrderService.recordPaymentFailure({
      orderId: created.orderNumber,
      razorpay_order_id: created.razorpayOrderId,
      reason: 'Late failure signal'
    });
    assert.equal(failRes.ignored, true);
    assert.equal(env.dbOrders.get(created.internalId).payment_status, 'paid');
  });
});
