import crypto from 'node:crypto';
import { CONFIG } from './config.js';
import { EmailService } from './email-service.js';
import { PriceCalculator } from './price-calculator.js';
import { razorpayService } from './razorpay-service.js';
import { CustomStudioService } from './custom-studio-service.js';

// In-memory persistent storage for server sessions & offline mock compatibility
const inMemoryOrders = new Map();
const inMemoryPayments = new Map();
const processedWebhookEvents = new Set();

export class OrderService {
  /**
   * Helper to execute Supabase query safely
   */
  static async supabaseRequest(endpoint, method = 'GET', body = null, customHeaders = {}) {
    const key = CONFIG.SUPABASE_SERVICE_ROLE_KEY || CONFIG.SUPABASE_ANON_KEY;
    try {
      const headers = {
        'apikey': key,
        'Authorization': `Bearer ${key}`,
        'Content-Type': 'application/json',
        'Prefer': (CONFIG.SUPABASE_SERVICE_ROLE_KEY && method === 'POST')
          ? 'return=representation'
          : 'return=minimal',
        ...customHeaders
      };
      const res = await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/${endpoint}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined
      });
      if (!res.ok) {
        return { error: await res.text(), status: res.status };
      }
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (_e) { data = text; }
      return { data, status: res.status };
    } catch (err) {
      return { error: err.message, status: 500 };
    }
  }

  /**
   * Helper to invoke Supabase RPC stored procedures safely
   */
  static async supabaseRpc(fnName, params = {}) {
    const key = CONFIG.SUPABASE_SERVICE_ROLE_KEY || CONFIG.SUPABASE_ANON_KEY;
    try {
      const res = await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
        method: 'POST',
        headers: {
          'apikey': key,
          'Authorization': `Bearer ${key}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(params)
      });
      if (!res.ok) {
        return { error: await res.text(), status: res.status };
      }
      const data = await res.json();
      return { data, status: res.status };
    } catch (err) {
      return { error: err.message, status: 500 };
    }
  }

  /**
   * Checks whether a customer account has been suspended/blocked by administration.
   */
  static async checkIfCustomerBlocked(email, userId) {
    try {
      if (!email && !userId) return false;
      const key = CONFIG.SUPABASE_SERVICE_ROLE_KEY || CONFIG.SUPABASE_ANON_KEY;
      const rpcRes = await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/rpc/is_customer_blocked`, {
        method: 'POST',
        headers: {
          'apikey': key,
          'Authorization': `Bearer ${key}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          p_email: email ? String(email).trim().toLowerCase() : null,
          p_user_id: userId || null
        })
      });
      if (rpcRes.ok) {
        const isBlocked = await rpcRes.json();
        return Boolean(isBlocked);
      }
      return false;
    } catch (_e) {
      return false;
    }
  }

  /**
   * Step 1: Create an authorized checkout order.
   * Calculates prices server-side, enforces limits, creates Razorpay order, saves pending order.
   */
  static async createCheckoutOrder(payload = {}) {
    const {
      name,
      phone,
      address,
      city = '',
      pincode,
      email = '',
      userId = null,
      items = [],
      couponCode = '',
      giftWrap = true,
      notes = '',
      paymentMethod = 'UPI / Razorpay',
      idempotencyKey = null,
      studioRequestId = null,
      userJwt = ''
    } = payload;

    // 1. Validate customer input and sanitize (OWASP XSS & buffer cap)
    const customerName = String(name || '').replace(/<[^>]*>?/gm, '').slice(0, 60).trim();
    const customerEmail = String(email || '').replace(/<[^>]*>?/gm, '').slice(0, 100).trim().toLowerCase();
    const rawPhoneInput = String(phone ?? '').trim();
    const customerPhone = rawPhoneInput.replace(/^\+91\s?/, '');
    const rawAddress = String(address || '').replace(/<[^>]*>?/gm, '').slice(0, 200).trim();
    const customerCity = String(city || '').replace(/<[^>]*>?/gm, '').slice(0, 80).trim();
    const cleanPin = String(pincode || '').replace(/\D/g, '').slice(0, 6).trim();
    const cleanNotes = String(notes || '').replace(/<[^>]*>?/gm, '').slice(0, 250).trim();

    if (!customerName || customerName.length < 2) {
      throw new Error('Please enter a valid recipient name (minimum 2 characters).');
    }

    if (!/^[0-9]{10}$/.test(customerPhone)) {
      throw new Error('Please enter a valid 10-digit Indian mobile number (digits only).');
    }

    if (!rawAddress || rawAddress.length < 5) {
      throw new Error('Please enter your complete shipping street address.');
    }

    if (!/^[1-9][0-9]{5}$/.test(cleanPin)) {
      throw new Error('Please enter a valid 6-digit Indian delivery PIN code.');
    }

    // 2. Run suspension check, auth verification, and authoritative server price calculation in parallel
    let customStudioReq = null;
    const verifiedAuthPromise = userJwt
      ? CustomStudioService.verifySupabaseUserJwt(userJwt).catch(() => null)
      : Promise.resolve(null);
    const calcPromise = studioRequestId
      ? (async () => {
          const req = await CustomStudioService.getRequestById(studioRequestId);
          if (!req) {
            throw new Error('Custom Studio enquiry record not found.');
          }
          if (req.status === 'booked') {
            throw new Error('This Custom Studio enquiry has already been paid and booked.');
          }
          customStudioReq = req;
          let authPrice = (req.quotedPrice !== null && req.quotedPrice !== undefined && Number(req.quotedPrice) > 0)
            ? Number(req.quotedPrice)
            : 0;
          if (authPrice <= 0 && req.pieceId && req.pieceId !== 'general') {
            const pieces = await CustomStudioService.listPieces({ includeDrafts: false });
            const matched = pieces.find((p) => p.id === req.pieceId);
            if (matched && Number(matched.basePrice) > 0) {
              authPrice = Number(matched.basePrice);
            }
          }
          if (authPrice <= 0 && Number(req.pieceSnapshot?.basePrice) > 0) {
            authPrice = Number(req.pieceSnapshot.basePrice);
          }
          if (authPrice <= 0) {
            throw new Error('This custom enquiry has not been quoted yet. Please wait for our studio team to set the price.');
          }
          const subtotal = Math.round(authPrice);
          const shippingFee = subtotal >= CONFIG.FREE_SHIPPING_THRESHOLD ? 0 : CONFIG.STANDARD_SHIPPING_FEE;
          const total = subtotal + shippingFee;
          return {
            subtotal,
            couponDiscount: 0,
            couponCode: '',
            shippingFee,
            gstAmount: 0,
            total,
            amountPaise: Math.round(total * 100),
            itemsCount: 1,
            couponValidation: null,
            items: [{
              productId: req.pieceId || `studio_${req.id}`,
              id: req.pieceId || `studio_${req.id}`,
              name: req.pieceSnapshot?.title || 'Custom Studio Commission',
              title: req.pieceSnapshot?.title || 'Custom Studio Commission',
              category: 'keepsakes',
              image: (req.referencePhotos && req.referencePhotos[0]) || req.pieceSnapshot?.photo || '',
              quantity: 1,
              unitPrice: subtotal,
              lineTotal: subtotal,
              customDetails: {
                studioRequestId: req.id,
                requestNumber: req.requestNumber,
                configuredValues: req.configuredValues || {},
                notes: req.notes || '',
                referencePhotos: req.referencePhotos || [],
                quoteNote: req.quoteNote || ''
              }
            }]
          };
        })()
      : verifiedAuthPromise.then((authUser) =>
          PriceCalculator.calculateAuthoritativeOrder({
            items,
            couponCode,
            authenticatedUserId: authUser?.id || null
          })
        );

    const [isBlocked, calc, verifiedAuthUser] = await Promise.all([
      (customerEmail || userId) ? this.checkIfCustomerBlocked(customerEmail, userId) : Promise.resolve(false),
      calcPromise,
      verifiedAuthPromise
    ]);

    if (isBlocked) {
      throw new Error('This account has been suspended by administration. If you believe this is a mistake, please email support@vistarakrafts.com.');
    }

    if (calc.total <= 0) {
      throw new Error('Order total must be greater than zero.');
    }

    // Explicitly validate promotional code if supplied by client (reuses single DB lookup from calculateAuthoritativeOrder)
    if (couponCode && typeof couponCode === 'string' && couponCode.trim()) {
      const cleanCoupon = couponCode.trim().toUpperCase();
      const cv = calc.couponValidation;
      const couponObj = cv && cv.provided && cv.code === cleanCoupon
        ? cv.found
        : await PriceCalculator.fetchAuthoritativeCoupon(cleanCoupon);
      if (!couponObj) {
        throw new Error(`Promotional voucher "${cleanCoupon}" is invalid, inactive, or has expired.`);
      }
      if (calc.subtotal < couponObj.minOrder) {
        throw new Error(`Voucher "${couponObj.code}" requires a minimum order amount of ₹${couponObj.minOrder.toLocaleString('en-IN')}.`);
      }
    }

    // 3. Idempotency Reuse Check (prevent duplicate pending orders on retries/double-clicks)
    const buildItemsSig = (list) => (Array.isArray(list) ? list : [])
      .map(i => `${String(i.productId || i.id || '')}:${String(i.variantId || '')}:${Number(i.qty || 1)}`)
      .sort()
      .join('|');
    const calcItemsSig = buildItemsSig(calc.items);
    const cleanIdempotencyKey = idempotencyKey ? String(idempotencyKey).trim().slice(0, 80) : null;
    if (cleanIdempotencyKey) {
      const memExisting = inMemoryOrders.get(`idem:${cleanIdempotencyKey}`);
      if (memExisting && memExisting.payment_status !== 'paid' && Number(memExisting.total) === Number(calc.total) && memExisting.razorpay_order_id && buildItemsSig(memExisting.items) === calcItemsSig) {
        return {
          success: true,
          idempotentReuse: true,
          orderId: memExisting.order_number,
          orderNumber: memExisting.order_number,
          order_number: memExisting.order_number,
          internalId: memExisting.id,
          razorpayOrderId: memExisting.razorpay_order_id,
          amount: calc.amountPaise,
          amountFormatted: `₹${calc.total.toLocaleString('en-IN')}`,
          currency: CONFIG.CURRENCY,
          keyId: CONFIG.RAZORPAY_KEY_ID,
          summary: {
            subtotal: calc.subtotal,
            discount: calc.couponDiscount,
            couponCode: calc.couponCode,
            shippingFee: calc.shippingFee,
            gstAmount: calc.gstAmount,
            total: calc.total,
            itemsCount: calc.itemsCount,
            items: calc.items
          }
        };
      }
      const dbExisting = await this.supabaseRequest(`orders?idempotency_key=eq.${encodeURIComponent(cleanIdempotencyKey)}&select=*`);
      if (dbExisting && Array.isArray(dbExisting.data) && dbExisting.data.length > 0) {
        const existingRow = dbExisting.data[0];
        if (existingRow.payment_status !== 'paid' && Number(existingRow.total) === Number(calc.total) && existingRow.razorpay_order_id && buildItemsSig(existingRow.items) === calcItemsSig) {
          inMemoryOrders.set(existingRow.order_number, existingRow);
          inMemoryOrders.set(existingRow.id, existingRow);
          inMemoryOrders.set(existingRow.razorpay_order_id, existingRow);
          inMemoryOrders.set(`idem:${cleanIdempotencyKey}`, existingRow);
          return {
            success: true,
            idempotentReuse: true,
            orderId: existingRow.order_number,
            orderNumber: existingRow.order_number,
            order_number: existingRow.order_number,
            internalId: existingRow.id,
            razorpayOrderId: existingRow.razorpay_order_id,
            amount: calc.amountPaise,
            amountFormatted: `₹${calc.total.toLocaleString('en-IN')}`,
            currency: CONFIG.CURRENCY,
            keyId: CONFIG.RAZORPAY_KEY_ID,
            summary: {
              subtotal: calc.subtotal,
              discount: calc.couponDiscount,
              couponCode: calc.couponCode,
              shippingFee: calc.shippingFee,
              gstAmount: calc.gstAmount,
              total: calc.total,
              itemsCount: calc.itemsCount,
              items: calc.items
            }
          };
        }
      }
    }

    // 4. Generate Canonical Server-Side Identifiers (CSPRNG, collision-resistant + retry on 23505)
    const year = new Date().getFullYear();
    const genOrderIdentifiers = () => ({
      orderNumber: `VK-${year}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      uniqueId: `ord_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`
    });
    let { orderNumber, uniqueId } = genOrderIdentifiers();

    // 5. Create Order on Razorpay
    const rzpOrder = await (this.razorpayService || razorpayService).createOrder({
      amountPaise: calc.amountPaise,
      receipt: orderNumber,
      notes: {
        orderNumber,
        internalId: uniqueId,
        customerName,
        phone: customerPhone,
        pincode: cleanPin
      }
    });

    // 6. Construct Canonical Order Record (tracking_number kept strictly for courier AWB, never Razorpay ID)
    const isUUID = (str) => typeof str === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(str.trim());
    const nowIso = new Date().toISOString();
    const orderRecord = {
      id: uniqueId,
      order_number: orderNumber,
      idempotency_key: cleanIdempotencyKey,
      user_id: isUUID(userId) ? userId.trim() : null,
      customer_name: customerName,
      customer_email: customerEmail || 'patron@vistarakrafts.com',
      phone: customerPhone,
      address: rawAddress,
      city: customerCity,
      state: '',
      pincode: cleanPin,
      subtotal: calc.subtotal,
      discount: calc.couponDiscount,
      coupon_code: calc.couponCode || '',
      gst_amount: calc.gstAmount,
      shipping_fee: calc.shippingFee,
      total: calc.total,
      payment_method: paymentMethod,
      payment_status: 'pending',
      order_status: 'pending_payment',
      stage_index: 1,
      gift_wrap: Boolean(giftWrap),
      mockup_approved: false,
      items: calc.items,
      courier: null,
      tracking_number: '',
      razorpay_order_id: rzpOrder.id,
      custom_studio_request_id: customStudioReq ? customStudioReq.id : null,
      notes: cleanNotes ? `${cleanNotes} | RZP:${rzpOrder.id}` : `RZP:${rzpOrder.id}`,
      created_at: nowIso,
      updated_at: nowIso
    };

    // Persist to Supabase FIRST (fail-closed: never return checkout success if DB insert fails; retry on unique key 23505)
    let persistedRecord = orderRecord;
    let supaInsert = await this.supabaseRequest('orders', 'POST', orderRecord);
    for (let attempt = 0; attempt < 3 && supaInsert && supaInsert.error; attempt++) {
      const errStr = String(supaInsert.error);
      if (errStr.includes('23505') || errStr.toLowerCase().includes('duplicate key')) {
        const fresh = genOrderIdentifiers();
        orderNumber = fresh.orderNumber;
        uniqueId = fresh.uniqueId;
        orderRecord.id = uniqueId;
        orderRecord.order_number = orderNumber;
        supaInsert = await this.supabaseRequest('orders', 'POST', orderRecord);
        continue;
      }
      // Graceful fallback ONLY if schema migration adding v2 columns is not yet applied
      if (errStr.includes('custom_studio_request_id') || errStr.includes('razorpay_order_id') || errStr.includes('idempotency_key') || errStr.includes('PGRST204') || errStr.includes('42703')) {
        const legacyRecord = { ...orderRecord };
        delete legacyRecord.custom_studio_request_id;
        if (errStr.includes('razorpay_order_id') || errStr.includes('idempotency_key')) {
          delete legacyRecord.razorpay_order_id;
          delete legacyRecord.idempotency_key;
        }
        supaInsert = await this.supabaseRequest('orders', 'POST', legacyRecord);
        continue;
      }
      break;
    }

    if (supaInsert && supaInsert.error) {
      console.error('[OrderService] Critical: Pending order Supabase insert failed:', supaInsert.error);
      throw new Error('Unable to initialize your order in our database. Please try again in a moment.');
    }

    if (supaInsert && Array.isArray(supaInsert.data) && supaInsert.data[0]) {
      persistedRecord = supaInsert.data[0];
    }

    // Save authoritative persisted record to memory cache
    inMemoryOrders.set(persistedRecord.order_number, persistedRecord);
    inMemoryOrders.set(persistedRecord.id, persistedRecord);
    inMemoryOrders.set(rzpOrder.id, persistedRecord);
    if (cleanIdempotencyKey) {
      inMemoryOrders.set(`idem:${cleanIdempotencyKey}`, persistedRecord);
    }

    return {
      success: true,
      orderId: persistedRecord.order_number,
      orderNumber: persistedRecord.order_number,
      order_number: persistedRecord.order_number,
      internalId: persistedRecord.id,
      razorpayOrderId: rzpOrder.id,
      amount: rzpOrder.amount, // in paise
      amountFormatted: `₹${calc.total.toLocaleString('en-IN')}`,
      currency: CONFIG.CURRENCY,
      keyId: CONFIG.RAZORPAY_KEY_ID,
      summary: {
        subtotal: calc.subtotal,
        discount: calc.couponDiscount,
        couponCode: calc.couponCode,
        shippingFee: calc.shippingFee,
        gstAmount: calc.gstAmount,
        total: calc.total,
        itemsCount: calc.itemsCount,
        items: calc.items
      }
    };
  }

  /**
   * Step 2: Verify Razorpay Payment Callback
   * Cryptographically verifies HMAC signature and cross-checks with Razorpay REST API.
   */
  static async verifyPayment(payload = {}) {
    const orderId = payload.orderId;
    const razorpay_order_id = payload.razorpay_order_id || payload.razorpayOrderId;
    const razorpay_payment_id = payload.razorpay_payment_id || payload.razorpayPaymentId;
    const razorpay_signature = payload.razorpay_signature || payload.razorpaySignature;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw new Error('Missing required Razorpay verification parameters (order_id, payment_id, or signature).');
    }

    // 1. Verify HMAC-SHA256 Signature
    const rzpClient = this.razorpayService || razorpayService;
    const isSignatureValid = rzpClient.verifyPaymentSignature({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    });

    if (!isSignatureValid) {
      throw new Error('Payment signature verification failed. Possible payload tampering detected.');
    }

    // 2. Fetch Real Payment from Razorpay Gateway
    let gatewayPayment = null;
    try {
      gatewayPayment = await rzpClient.fetchPayment(razorpay_payment_id);
    } catch (err) {
      throw new Error(`Unable to verify payment with Razorpay: ${err.message}`);
    }

    if (!gatewayPayment) {
      throw new Error('Razorpay payment record not found.');
    }

    // 3. Validate Gateway Payment Attributes
    if (gatewayPayment.order_id !== razorpay_order_id) {
      throw new Error(`Order ID mismatch: Gateway (${gatewayPayment.order_id}) vs Client (${razorpay_order_id})`);
    }

    if (gatewayPayment.status !== 'captured') {
      throw new Error(`Payment is not captured (current status: ${gatewayPayment.status}). Order cannot be confirmed.`);
    }

    if (gatewayPayment.currency !== CONFIG.CURRENCY) {
      throw new Error(`Currency mismatch: Gateway (${gatewayPayment.currency}) vs Expected (${CONFIG.CURRENCY})`);
    }

    // 4. Locate Internal Order (Prefer razorpay_order_id as gateway truth, then orderId)
    let order = inMemoryOrders.get(razorpay_order_id) ||
                inMemoryOrders.get(orderId) ||
                null;

    if (!order) {
      const rpcLookup = await this.supabaseRpc('get_order_by_identifier', {
        p_identifier: razorpay_order_id || orderId
      });
      if (rpcLookup.data) {
        order = rpcLookup.data;
      } else {
        let lookup = await this.supabaseRequest(`orders?or=(razorpay_order_id.eq.${encodeURIComponent(razorpay_order_id)},order_number.eq.${encodeURIComponent(orderId || '')},tracking_number.eq.${encodeURIComponent(razorpay_order_id)})&select=*`);
        if (lookup && lookup.error && String(lookup.error).includes('razorpay_order_id')) {
          lookup = await this.supabaseRequest(`orders?or=(order_number.eq.${encodeURIComponent(orderId || '')},tracking_number.eq.${encodeURIComponent(razorpay_order_id)})&select=*`);
        }
        if (lookup.data && Array.isArray(lookup.data) && lookup.data.length > 0) {
          order = lookup.data[0];
        }
      }
    }

    if (!order) {
      throw new Error(`Associated internal order not found for Razorpay Order "${razorpay_order_id}".`);
    }

    // 5. Authoritative Amount Cross-Check
    const expectedPaise = Math.round(Number(order.total) * 100);
    if (gatewayPayment.amount !== expectedPaise) {
      throw new Error(`Payment amount mismatch! Expected: ${expectedPaise} paise, Paid: ${gatewayPayment.amount} paise.`);
    }

    // 6. ACID Cross-Instance Reconciliation via Supabase Stored Procedure
    const recon = await this.supabaseRpc('reconcile_order_payment', {
      p_order_number: order.order_number,
      p_payment_id: razorpay_payment_id,
      p_razorpay_order_id: razorpay_order_id,
      p_amount: Number(order.total),
      p_signature: razorpay_signature || '',
      p_method: gatewayPayment.method || 'upi'
    });

    if (recon.error) {
      throw new Error(`Database error reconciling payment: ${recon.error}`);
    }

    const reconData = recon.data || {};
    if (reconData.success === false) {
      if (reconData.code === 'OUT_OF_STOCK') {
        return {
          success: false,
          verified: true,
          status: 'out_of_stock',
          error: 'Product went out of stock during payment completion. Automatic refund scheduled.',
          orderId: order.order_number,
          paymentId: razorpay_payment_id
        };
      }
      throw new Error(`Reconciliation failure: ${reconData.error || reconData.code}`);
    }

    // 7. Build canonical verified order snapshot & update in-memory cache
    const dbOrder = (reconData && reconData.order && typeof reconData.order === 'object') ? reconData.order : order;
    const rawTrack = String(dbOrder.tracking_number || '').trim();
    const cleanTracking = /^order_[A-Za-z0-9]+$/.test(rawTrack) ? '' : rawTrack;
    const updatedOrder = {
      ...order,
      ...dbOrder,
      payment_status: 'paid',
      order_status: (dbOrder.order_status && !['pending_payment', 'payment_failed', 'pending'].includes(dbOrder.order_status))
        ? dbOrder.order_status
        : 'processing',
      razorpay_order_id: dbOrder.razorpay_order_id || razorpay_order_id,
      razorpay_payment_id: dbOrder.razorpay_payment_id || razorpay_payment_id,
      tracking_number: cleanTracking,
      notes: `${dbOrder.notes || order.notes || ''}`.includes(razorpay_payment_id)
        ? (dbOrder.notes || order.notes || '')
        : `${dbOrder.notes || order.notes || ''} | PAID:${razorpay_payment_id}`.trim(),
      updated_at: dbOrder.updated_at || new Date().toISOString()
    };
    inMemoryOrders.set(updatedOrder.order_number, updatedOrder);
    inMemoryOrders.set(updatedOrder.id, updatedOrder);
    inMemoryOrders.set(razorpay_order_id, updatedOrder);

    const linkedStudioReqId = updatedOrder.custom_studio_request_id ||
      (Array.isArray(updatedOrder.items) && updatedOrder.items[0]?.customDetails?.studioRequestId) ||
      null;
    if (linkedStudioReqId) {
      try {
        await CustomStudioService.markRequestBooked(linkedStudioReqId, updatedOrder.id, updatedOrder.order_number);
      } catch (_studioBookErr) {}
    }

    if (!reconData.already_paid) {
      try {
        await Promise.allSettled([
          EmailService.sendOrderConfirmationEmail({ order: updatedOrder }),
          EmailService.sendPaymentConfirmationEmail({
            order: updatedOrder,
            paymentId: razorpay_payment_id,
            razorpayOrderId: razorpay_order_id,
            amount: Number(updatedOrder.total),
            method: gatewayPayment.method || 'upi'
          })
        ]);
      } catch (_emailErr) {}
    }

    const canonicalNumber = updatedOrder.order_number;
    return {
      success: true,
      verified: true,
      status: 'paid',
      paymentStatus: 'paid',
      orderStatus: updatedOrder.order_status || 'processing',
      alreadyProcessed: Boolean(reconData.already_paid),
      id: updatedOrder.id,
      internalId: updatedOrder.id,
      orderId: canonicalNumber,
      orderNumber: canonicalNumber,
      order_number: canonicalNumber,
      razorpayOrderId: razorpay_order_id,
      razorpay_order_id: razorpay_order_id,
      paymentId: razorpay_payment_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpay_payment_id: razorpay_payment_id,
      total: Number(updatedOrder.total || 0),
      amount_paid: Number(updatedOrder.total || 0),
      items: updatedOrder.items,
      order: {
        id: updatedOrder.id,
        orderId: canonicalNumber,
        orderNumber: canonicalNumber,
        order_number: canonicalNumber,
        user_id: updatedOrder.user_id || null,
        customerName: updatedOrder.customer_name || '',
        customerEmail: updatedOrder.customer_email || '',
        phone: updatedOrder.phone || '',
        address: updatedOrder.address || '',
        city: updatedOrder.city || '',
        state: updatedOrder.state || '',
        pincode: updatedOrder.pincode || '',
        subtotal: Number(updatedOrder.subtotal || 0),
        discount: Number(updatedOrder.discount || 0),
        couponCode: updatedOrder.coupon_code || '',
        gstAmount: Number(updatedOrder.gst_amount || 0),
        shippingFee: Number(updatedOrder.shipping_fee || 0),
        total: Number(updatedOrder.total || 0),
        paymentMethod: updatedOrder.payment_method || 'UPI / Razorpay',
        paymentStatus: 'paid',
        payment_status: 'paid',
        orderStatus: updatedOrder.order_status || 'processing',
        order_status: updatedOrder.order_status || 'processing',
        stageIndex: Number(updatedOrder.stage_index || 2),
        items: updatedOrder.items || [],
        courier: updatedOrder.courier || '',
        trackingNumber: cleanTracking,
        razorpayOrderId: razorpay_order_id,
        razorpay_order_id: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        razorpay_payment_id: razorpay_payment_id,
        createdAt: updatedOrder.created_at,
        updatedAt: updatedOrder.updated_at
      }
    };
  }

  /**
   * Idempotently deduct stock and record ledger entry in inventory_logs table
   */
  static async recordInventorySale(order) {
    if (!order || !Array.isArray(order.items)) return { success: true };

    const orderNumber = order.order_number || order.orderId;
    if (!orderNumber) return { success: true };

    // Cross-instance idempotency check: check if inventory for this order was already deducted in Supabase
    try {
      const logCheck = await this.supabaseRequest(`inventory_logs?notes=like.*Order%20%23${encodeURIComponent(orderNumber)}*&select=id`);
      if (logCheck.data && Array.isArray(logCheck.data) && logCheck.data.length > 0) {
        return { success: true, alreadyDeducted: true };
      }
    } catch (_e) {}

    for (const item of order.items) {
      const productId = item.productId || item.id;
      const qty = Number(item.qty || item.quantity || 1);
      const sku = item.sku || 'VK-STD';

      if (!productId) continue;

      const rpcRes = await this.supabaseRpc('deduct_product_stock_atomic', {
        p_product_id: productId,
        p_qty: qty,
        p_order_number: orderNumber,
        p_sku: sku
      });

      if (rpcRes.error || (rpcRes.data && rpcRes.data.success === false)) {
        const failure = rpcRes.data || { error: rpcRes.error };
        console.error('[OrderService] Atomic inventory deduction failed:', failure);
        return {
          success: false,
          error: failure.error || 'Inventory deduction failed',
          code: failure.code || 'OUT_OF_STOCK',
          details: failure
        };
      }
    }

    return { success: true, deducted: true };
  }

  /**
   * Step 3: Handle Inbound Razorpay Webhook Event
   * Validates webhook signature, deduplicates event, idempotently reconciles payment.
   */
  static async handleWebhook(rawBody, signature) {
    if (!signature) {
      throw new Error('Missing x-razorpay-signature header.');
    }

    const rzpClient = this.razorpayService || razorpayService;
    const isValid = rzpClient.verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      throw new Error('Invalid Razorpay webhook signature.');
    }

    const event = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody;
    const eventId = event.id || `${event.event}_${event.created_at}`;

    // Deduplicate webhook event in memory and cross-instance in Supabase
    if (processedWebhookEvents.has(eventId)) {
      return { success: true, duplicate: true, message: 'Event already processed.' };
    }
    try {
      const existingEvt = await this.supabaseRequest(`processed_webhook_events?event_id=eq.${encodeURIComponent(eventId)}&select=event_id`);
      if (existingEvt.data && Array.isArray(existingEvt.data) && existingEvt.data.length > 0) {
        processedWebhookEvents.add(eventId);
        return { success: true, duplicate: true, message: 'Event already processed.' };
      }
    } catch (_e) {}

    const eventType = event.event;
    const payload = event.payload || {};

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const paymentEntity = payload.payment ? payload.payment.entity : null;
      if (paymentEntity && paymentEntity.status && paymentEntity.status !== 'captured') {
        return { success: true, ignored: true, reason: `Payment status is ${paymentEntity.status}, not captured.` };
      }
      const rzpOrderId = paymentEntity ? paymentEntity.order_id : (payload.order && payload.order.entity ? payload.order.entity.id : null);

      if (rzpOrderId) {
        let order = inMemoryOrders.get(rzpOrderId);
        if (!order) {
          const rpcLookup = await this.supabaseRpc('get_order_by_identifier', {
            p_identifier: rzpOrderId
          });
          if (rpcLookup.data) {
            order = rpcLookup.data;
          } else {
            let lookup = await this.supabaseRequest(`orders?or=(razorpay_order_id.eq.${encodeURIComponent(rzpOrderId)},tracking_number.eq.${encodeURIComponent(rzpOrderId)})&select=*`);
            if (lookup && lookup.error && String(lookup.error).includes('razorpay_order_id')) {
              lookup = await this.supabaseRequest(`orders?tracking_number=eq.${encodeURIComponent(rzpOrderId)}&select=*`);
            }
            if (lookup.data && Array.isArray(lookup.data) && lookup.data.length > 0) {
              order = lookup.data[0];
            }
          }
        }

        if (order) {
          // Strictly validate payment amount and currency if payment entity is provided
          if (paymentEntity) {
            const expectedPaise = Math.round(Number(order.total) * 100);
            if (paymentEntity.amount !== expectedPaise) {
              throw new Error(`Webhook payment amount mismatch! Expected: ${expectedPaise} paise, Received: ${paymentEntity.amount} paise.`);
            }
            if (paymentEntity.currency && paymentEntity.currency !== CONFIG.CURRENCY) {
              throw new Error(`Webhook currency mismatch! Expected: ${CONFIG.CURRENCY}, Received: ${paymentEntity.currency}.`);
            }
          }

          const paymentId = paymentEntity ? paymentEntity.id : `pay_wh_${rzpOrderId}`;

          // ACID Cross-Instance Reconciliation via Supabase Stored Procedure
          const recon = await this.supabaseRpc('reconcile_order_payment', {
            p_order_number: order.order_number,
            p_payment_id: paymentId,
            p_razorpay_order_id: rzpOrderId,
            p_amount: Number(order.total),
            p_signature: signature || '',
            p_method: (paymentEntity && paymentEntity.method) || 'webhook'
          });

          if (recon.error) {
            throw new Error(`Database write error processing webhook order: ${recon.error}`);
          }

          const reconData = recon.data || {};
          if (reconData.success === false) {
            if (reconData.code === 'OUT_OF_STOCK') {
              processedWebhookEvents.add(eventId);
              await this.supabaseRequest('processed_webhook_events', 'POST', {
                event_id: eventId,
                event_type: eventType,
                razorpay_order_id: rzpOrderId,
                razorpay_payment_id: paymentId
              }, { 'Prefer': 'resolution=ignore-duplicates,return=minimal' }).catch(() => {});

              return {
                success: false,
                verified: true,
                status: 'out_of_stock',
                error: 'Product went out of stock during payment completion. Automatic refund scheduled.',
                orderId: order.order_number,
                paymentId
              };
            }
            throw new Error(`Webhook reconciliation failure: ${reconData.error || reconData.code}`);
          }

          // Update in-memory cache
          order.payment_status = 'paid';
          order.order_status = 'processing';
          order.updated_at = new Date().toISOString();
          inMemoryOrders.set(order.order_number, order);
          inMemoryOrders.set(order.id, order);

          if (!reconData.already_paid) {
            try {
              await Promise.allSettled([
                EmailService.sendOrderConfirmationEmail({ order }),
                EmailService.sendPaymentConfirmationEmail({
                  order,
                  paymentId,
                  razorpayOrderId: rzpOrderId,
                  amount: Number(order.total),
                  method: (paymentEntity && paymentEntity.method) || 'webhook'
                })
              ]);
            } catch (_emailErr) {}
          }

          // Mark event as processed only upon confirmed database success
          processedWebhookEvents.add(eventId);
          await this.supabaseRequest('processed_webhook_events', 'POST', {
            event_id: eventId,
            event_type: eventType,
            razorpay_order_id: rzpOrderId,
            razorpay_payment_id: paymentId
          }, { 'Prefer': 'resolution=ignore-duplicates,return=minimal' }).catch(() => {});

          return { success: true, processed: true, event: eventType, recon: reconData };
        }
      }
    } else if (eventType === 'payment.failed') {
      const paymentEntity = payload.payment ? payload.payment.entity : null;
      const rzpOrderId = paymentEntity ? paymentEntity.order_id : null;
      if (rzpOrderId) {
        const failReason = paymentEntity?.error_description || paymentEntity?.error_reason || 'Payment failed at gateway';
        let order = inMemoryOrders.get(rzpOrderId);
        // Never allow a failed event to overwrite an already paid order!
        if (order && order.payment_status !== 'paid') {
          order.payment_status = 'failed';
          order.order_status = 'payment_failed';
          order.updated_at = new Date().toISOString();
          inMemoryOrders.set(order.order_number, order);
          inMemoryOrders.set(rzpOrderId, order);
        }
        // Always persist failure to Supabase via atomic RPC (works even when inMemoryOrders is cold)
        await this.supabaseRpc('mark_order_payment_failed', {
          p_order_number: order ? order.order_number : null,
          p_razorpay_order_id: rzpOrderId,
          p_payment_id: paymentEntity ? paymentEntity.id : null,
          p_reason: failReason
        });
      }
    }

    processedWebhookEvents.add(eventId);
    await this.supabaseRequest('processed_webhook_events', 'POST', {
      event_id: eventId,
      event_type: eventType
    }, { 'Prefer': 'resolution=ignore-duplicates,return=minimal' }).catch(() => {});
    return { success: true, processed: true, event: eventType };
  }

  /**
   * Record a failed payment attempt reported by checkout SDK after verifying with Razorpay
   * that the payment was NOT actually captured. Never overwrites a paid order.
   */
  static async recordPaymentFailure(payload = {}) {
    const orderId = payload.orderId || null;
    const razorpay_order_id = payload.razorpay_order_id || payload.razorpayOrderId || null;
    const razorpay_payment_id = payload.razorpay_payment_id || payload.razorpayPaymentId || null;
    const reason = String(payload.reason || payload.description || 'Payment failed at gateway').slice(0, 200);

    if (!orderId && !razorpay_order_id) {
      throw new Error('Missing order identifier for payment failure reconciliation.');
    }

    const rzpClient = this.razorpayService || razorpayService;
    if (razorpay_payment_id && typeof rzpClient.fetchPayment === 'function') {
      try {
        const gwPayment = await rzpClient.fetchPayment(razorpay_payment_id);
        if (gwPayment && gwPayment.status === 'captured') {
          return {
            success: false,
            ignored: true,
            reason: 'Gateway reports payment was captured; cannot mark as failed.'
          };
        }
      } catch (_e) {
        // Proceed if Razorpay fetch fails or payment doesn't exist yet
      }
    }

    const cachedOrder = (orderId && inMemoryOrders.get(orderId)) || (razorpay_order_id && inMemoryOrders.get(razorpay_order_id));
    if (cachedOrder && cachedOrder.payment_status !== 'paid') {
      cachedOrder.payment_status = 'failed';
      cachedOrder.order_status = 'payment_failed';
      cachedOrder.updated_at = new Date().toISOString();
      inMemoryOrders.set(cachedOrder.order_number, cachedOrder);
      if (razorpay_order_id) inMemoryOrders.set(razorpay_order_id, cachedOrder);
    }

    const rpcRes = await this.supabaseRpc('mark_order_payment_failed', {
      p_order_number: orderId,
      p_razorpay_order_id: razorpay_order_id,
      p_payment_id: razorpay_payment_id,
      p_reason: reason
    });

    if (rpcRes.error) {
      return { success: false, error: rpcRes.error };
    }

    return {
      success: true,
      status: 'failed',
      orderStatus: 'payment_failed',
      ...(rpcRes.data || {})
    };
  }
}

OrderService.razorpayService = razorpayService;
