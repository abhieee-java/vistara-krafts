import { CONFIG } from '../server/config.js';
import { OrderService } from '../server/order-service.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed. Use POST.' });
  }

  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return res.status(401).json({ success: false, code: 'AUTH_REQUIRED', error: 'Please sign in to submit a review.' });
    }

    // 1. Verify authenticated customer identity via Supabase Auth API (never trust client claims)
    const userRes = await fetch(`${CONFIG.SUPABASE_URL}/auth/v1/user`, {
      headers: {
        'apikey': CONFIG.SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${token}`
      }
    });
    if (!userRes.ok) {
      return res.status(401).json({ success: false, code: 'AUTH_REQUIRED', error: 'Your session has expired. Please sign in again.' });
    }
    const authUser = await userRes.json();
    if (!authUser || !authUser.id) {
      return res.status(401).json({ success: false, code: 'AUTH_REQUIRED', error: 'Authentication required.' });
    }

    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (_e) { return res.status(400).json({ success: false, error: 'Malformed JSON payload.' }); }
    }

    const productId = String(body?.productId || '').trim();
    const rawRating = Number(body?.rating);
    const rating = Number.isFinite(rawRating) ? Math.round(rawRating * 2) / 2 : 0;
    const reviewText = String(body?.text || '').trim();
    const allowedTags = new Set(['Product quality', 'Packaging', 'Design', 'Value for money', 'Zero bubbles', 'Easy 2:1 mix']);
    const tags = Array.isArray(body?.tags)
      ? body.tags.map(t => String(t).trim()).filter(t => allowedTags.has(t)).slice(0, 6)
      : [];
    const photos = Array.isArray(body?.photos)
      ? body.photos.filter(p => typeof p === 'string' && (p.startsWith('data:image/') || p.startsWith('https://'))).slice(0, 4)
      : [];

    if (!productId) {
      return res.status(400).json({ success: false, error: 'Invalid product.' });
    }
    if (!Number.isFinite(rating) || rating < 0.5 || rating > 5.0 || Math.round(rating * 2) !== rating * 2) {
      return res.status(400).json({ success: false, error: 'Select your rating from 0.5 to 5 stars.' });
    }
    if (reviewText.length < 3 && tags.length === 0 && photos.length === 0) {
      return res.status(400).json({ success: false, error: 'Please share your experience, pick a highlight, or attach a photo.' });
    }

    // 2. Call SECURITY DEFINER RPC with customer's verified JWT so verified-buyer check & RLS execute authoritatively
    const rpcRes = await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/rpc/submit_verified_product_review`, {
      method: 'POST',
      headers: {
        'apikey': CONFIG.SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        p_product_id: productId,
        p_rating: rating,
        p_tags: tags,
        p_review_text: reviewText.slice(0, 2000),
        p_photos: photos
      })
    });

    const rpcText = await rpcRes.text();
    let rpcData = null;
    try { rpcData = rpcText ? JSON.parse(rpcText) : null; } catch (_e) {}

    if (rpcRes.ok && rpcData && typeof rpcData === 'object') {
      if (rpcData.success && rpcData.review) {
        return res.status(200).json({
          success: true,
          review: {
            ...rpcData.review,
            date: 'Just now'
          }
        });
      }
      if (rpcData.code === 'VERIFIED_PURCHASE_REQUIRED') {
        return res.status(403).json({
          success: false,
          code: 'VERIFIED_PURCHASE_REQUIRED',
          error: rpcData.error || 'Only verified customers who purchased this product can leave a review.'
        });
      }
      if (rpcData.code === 'DUPLICATE_REVIEW') {
        return res.status(409).json({
          success: false,
          code: 'DUPLICATE_REVIEW',
          error: rpcData.error || 'You have already submitted a review for this product.'
        });
      }
      if (rpcData.code === 'AUTH_REQUIRED') {
        return res.status(401).json({
          success: false,
          code: 'AUTH_REQUIRED',
          error: rpcData.error || 'Please sign in to submit a review.'
        });
      }
      if (rpcData.error) {
        return res.status(400).json({
          success: false,
          code: rpcData.code || 'REVIEW_ERROR',
          error: rpcData.error
        });
      }
    }

    // Fallback: service-role direct REST insert (if RPC missing / PGRST202 and service role key is present)
    if (!CONFIG.SUPABASE_SERVICE_ROLE_KEY) {
      console.error('[API submit-review RPC Error]:', rpcRes.status, rpcText);
      throw new Error('Unable to submit your review right now. Please try again shortly.');
    }

    const rawName = authUser.user_metadata?.full_name || authUser.user_metadata?.name || (authUser.email ? authUser.email.split('@')[0] : 'Customer');
    const authorName = String(rawName).replace(/<[^>]*>?/gm, '').trim().slice(0, 60) || 'Customer';

    let verifiedPurchase = false;
    try {
      const emailFilter = authUser.email ? `,customer_email.ilike.${encodeURIComponent(authUser.email)}` : '';
      const ordRes = await OrderService.supabaseRequest(
        `orders?payment_status=eq.paid&order_status=not.in.(cancelled,refunded,payment_failed,pending_payment)&or=(user_id.eq.${encodeURIComponent(authUser.id)}${emailFilter})&select=items`
      );
      if (ordRes && Array.isArray(ordRes.data)) {
        verifiedPurchase = ordRes.data.some(row =>
          Array.isArray(row.items) && row.items.some(it => String(it?.productId || it?.id || it?.product_id || '').trim() === productId)
        );
      }
    } catch (_e) {
      verifiedPurchase = false;
    }

    if (!verifiedPurchase) {
      return res.status(403).json({
        success: false,
        code: 'VERIFIED_PURCHASE_REQUIRED',
        error: 'Only verified customers who purchased this product can leave a review.'
      });
    }

    const dupCheck = await OrderService.supabaseRequest(
      `product_reviews?product_id=eq.${encodeURIComponent(productId)}&user_id=eq.${encodeURIComponent(authUser.id)}&select=id`
    );
    if (dupCheck && Array.isArray(dupCheck.data) && dupCheck.data.length > 0) {
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_REVIEW',
        error: 'You have already submitted a review for this product.'
      });
    }

    const insertRes = await OrderService.supabaseRequest('product_reviews', 'POST', {
      product_id: productId,
      user_id: authUser.id,
      author_name: authorName,
      rating,
      tags,
      review_text: reviewText.slice(0, 2000),
      photos,
      verified_purchase: verifiedPurchase
    });

    if (insertRes && insertRes.error) {
      if (String(insertRes.error).includes('uq_product_reviews_user_product') || String(insertRes.error).includes('duplicate key')) {
        return res.status(409).json({
          success: false,
          code: 'DUPLICATE_REVIEW',
          error: 'You have already submitted a review for this product.'
        });
      }
      console.error('[API submit-review DB Error]:', insertRes.error);
      throw new Error('Unable to save your review right now. Please try again shortly.');
    }

    const savedRow = Array.isArray(insertRes?.data) ? insertRes.data[0] : null;
    return res.status(200).json({
      success: true,
      review: {
        id: savedRow?.id || `rev_${Date.now()}`,
        productId,
        author: authorName,
        rating,
        tags,
        text: reviewText.slice(0, 2000),
        photos,
        verified: verifiedPurchase,
        date: 'Just now',
        createdAt: savedRow?.created_at || new Date().toISOString()
      }
    });
  } catch (err) {
    console.error('[API submit-review Error]:', err.message);
    return res.status(500).json({
      success: false,
      error: err.message || 'Unable to submit review right now.'
    });
  }
}
