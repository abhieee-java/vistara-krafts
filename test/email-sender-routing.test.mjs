import assert from 'node:assert/strict';
import test from 'node:test';
import { CONFIG } from '../server/config.js';
import { EMAIL_DIRECTORY, EmailService } from '../server/email-service.js';
import { OrderService } from '../server/order-service.js';

test('Canonical Email Sender Directory covers all 6 @vistarakrafts.com routes', () => {
  assert.equal(EMAIL_DIRECTORY.welcome, 'Vistāra Krafts <welcome@vistarakrafts.com>');
  assert.equal(EMAIL_DIRECTORY.noreply, 'Vistāra Krafts <noreply@vistarakrafts.com>');
  assert.equal(EMAIL_DIRECTORY.security, 'Vistāra Krafts Security <security@vistarakrafts.com>');
  assert.equal(EMAIL_DIRECTORY.orders, 'Vistāra Krafts Orders <orders@vistarakrafts.com>');
  assert.equal(EMAIL_DIRECTORY.payments, 'Vistāra Krafts Payments <payments@vistarakrafts.com>');
  assert.equal(EMAIL_DIRECTORY.support, 'Vistāra Krafts Support <support@vistarakrafts.com>');

  assert.equal(EmailService.getSenderForPurpose('welcome'), 'Vistāra Krafts <welcome@vistarakrafts.com>');
  assert.equal(EmailService.getSenderForPurpose('noreply'), 'Vistāra Krafts <noreply@vistarakrafts.com>');
  assert.equal(EmailService.getSenderForPurpose('security'), 'Vistāra Krafts Security <security@vistarakrafts.com>');
  assert.equal(EmailService.getSenderForPurpose('otp'), 'Vistāra Krafts Security <security@vistarakrafts.com>');
  assert.equal(EmailService.getSenderForPurpose('orders'), 'Vistāra Krafts Orders <orders@vistarakrafts.com>');
  assert.equal(EmailService.getSenderForPurpose('payments'), 'Vistāra Krafts Payments <payments@vistarakrafts.com>');
  assert.equal(EmailService.getSenderForPurpose('support'), 'Vistāra Krafts Support <support@vistarakrafts.com>');
});

test('EmailService routes OTP (security@), automated notifications (noreply@), orders@, and payments@ accurately', async () => {
  const origFetch = global.fetch;
  const origKey = CONFIG.RESEND_API_KEY;
  CONFIG.RESEND_API_KEY = 're_test_mock_key';

  const sentPayloads = [];
  global.fetch = async (url, init = {}) => {
    if (String(url) === 'https://api.resend.com/emails') {
      sentPayloads.push(JSON.parse(init.body));
      return {
        ok: true,
        json: async () => ({ id: `re_msg_${sentPayloads.length}` })
      };
    }
    throw new Error(`Unexpected fetch: ${url}`);
  };

  try {
    // 1. OTP -> security@vistarakrafts.com
    const otpRes = await EmailService.sendVerificationOtpEmail({
      email: 'customer@example.com',
      name: 'Rhea',
      code: '123456'
    });
    assert.equal(otpRes.success, true);
    assert.equal(otpRes.from, 'Vistāra Krafts Security <security@vistarakrafts.com>');

    // 2. General automated notification -> noreply@vistarakrafts.com
    const autoRes = await EmailService.sendAutomatedNotificationEmail({
      to: 'customer@example.com',
      subject: 'Account Notice',
      html: '<p>Automated update</p>',
      text: 'Automated update'
    });
    assert.equal(autoRes.from, 'Vistāra Krafts <noreply@vistarakrafts.com>');

    // 3. Order Confirmation -> orders@vistarakrafts.com (idempotent per order)
    const sampleOrder = {
      order_number: `VK-TEST-ORD-${Date.now()}`,
      customer_name: 'Rhea',
      customer_email: 'customer@example.com',
      subtotal: 1200,
      discount: 0,
      shipping_fee: 99,
      gst_amount: 198,
      total: 1299,
      items: [{ productName: '2:1 Epoxy Resin', quantity: 1, totalPrice: 1200 }]
    };
    const ordEmail1 = await EmailService.sendOrderConfirmationEmail({ order: sampleOrder });
    assert.equal(ordEmail1.from, 'Vistāra Krafts Orders <orders@vistarakrafts.com>');
    const ordEmail2 = await EmailService.sendOrderConfirmationEmail({ order: sampleOrder });
    assert.equal(ordEmail2.already_sent, true);

    // 4. Verified Payment Confirmation -> payments@vistarakrafts.com (idempotent per paymentId)
    const payId = `pay_test_${Date.now()}`;
    const payEmail1 = await EmailService.sendPaymentConfirmationEmail({
      order: sampleOrder,
      paymentId: payId,
      razorpayOrderId: 'order_rzp_123',
      amount: 1299,
      method: 'upi'
    });
    assert.equal(payEmail1.from, 'Vistāra Krafts Payments <payments@vistarakrafts.com>');
    const payEmail2 = await EmailService.sendPaymentConfirmationEmail({
      order: sampleOrder,
      paymentId: payId,
      razorpayOrderId: 'order_rzp_123',
      amount: 1299,
      method: 'upi'
    });
    assert.equal(payEmail2.already_sent, true);

    assert.equal(sentPayloads.length, 4);
    assert.equal(sentPayloads[0].from, 'Vistāra Krafts Security <security@vistarakrafts.com>');
    assert.equal(sentPayloads[1].from, 'Vistāra Krafts <noreply@vistarakrafts.com>');
    assert.equal(sentPayloads[2].from, 'Vistāra Krafts Orders <orders@vistarakrafts.com>');
    assert.equal(sentPayloads[2].reply_to, 'support@vistarakrafts.com');
    assert.equal(sentPayloads[3].from, 'Vistāra Krafts Payments <payments@vistarakrafts.com>');
    assert.equal(sentPayloads[3].reply_to, 'support@vistarakrafts.com');
  } finally {
    global.fetch = origFetch;
    CONFIG.RESEND_API_KEY = origKey;
  }
});

test('OrderService.verifyPayment sends both orders@ and payments@ once when !already_paid', async () => {
  const origFetch = global.fetch;
  const origRzp = OrderService.razorpayService;
  const origRpc = OrderService.supabaseRpc;
  const origReq = OrderService.supabaseRequest;
  const origKey = CONFIG.RESEND_API_KEY;
  CONFIG.RESEND_API_KEY = 're_test_mock_key';

  const senders = [];
  const ordNum = `VK-VERIFY-${Date.now()}`;
  const payId = `pay_verify_${Date.now()}`;

  global.fetch = async (url, init = {}) => {
    if (String(url) === 'https://api.resend.com/emails') {
      senders.push(JSON.parse(init.body).from);
      return { ok: true, json: async () => ({ id: `re_id_${senders.length}` }) };
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  OrderService.razorpayService = {
    verifyPaymentSignature: () => true,
    fetchPayment: async () => ({
      id: payId,
      order_id: 'order_rzp_verify',
      status: 'captured',
      currency: 'INR',
      amount: 159900,
      method: 'upi'
    })
  };

  OrderService.supabaseRpc = async (fnName) => {
    if (fnName === 'get_order_by_identifier') {
      return {
        data: {
          id: 'ord_internal_1',
          order_number: ordNum,
          customer_name: 'Verified Buyer',
          customer_email: 'buyer@example.com',
          subtotal: 1500,
          discount: 0,
          shipping_fee: 99,
          gst_amount: 243.91,
          total: 1599,
          items: [{ productName: 'Bridal Frame', quantity: 1, totalPrice: 1500 }]
        }
      };
    }
    if (fnName === 'reconcile_order_payment') {
      return { data: { success: true, already_paid: false } };
    }
    return { data: null };
  };
  OrderService.supabaseRequest = async () => ({ data: [] });

  try {
    const res = await OrderService.verifyPayment({
      orderId: ordNum,
      razorpay_order_id: 'order_rzp_verify',
      razorpay_payment_id: payId,
      razorpay_signature: 'valid_sig'
    });
    assert.equal(res.success, true);
    assert.ok(senders.includes('Vistāra Krafts Orders <orders@vistarakrafts.com>'));
    assert.ok(senders.includes('Vistāra Krafts Payments <payments@vistarakrafts.com>'));
    assert.equal(senders.length, 2);
  } finally {
    global.fetch = origFetch;
    OrderService.razorpayService = origRzp;
    OrderService.supabaseRpc = origRpc;
    OrderService.supabaseRequest = origReq;
    CONFIG.RESEND_API_KEY = origKey;
  }
});
