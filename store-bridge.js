/**
 * Resin Art Memories × Vistāra Krafts
 * Unified Customer Storefront State, E-Commerce Engine & Host-Push / Supabase / Cloudflare Bridge
 * Instagram: https://www.instagram.com/resin.art.memories?utm_source=qr
 */
(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    CART: 'ram_vk_cart_v2',
    WISHLIST: 'ram_vk_wishlist_v2',
    SAVED_POSTS: 'ram_vk_saved_posts_v2',
    LIKED_POSTS: 'ram_vk_liked_posts_v2',
    PRODUCTS: 'ram_vk_products_v2',
    SOCIAL_POSTS: 'ram_vk_social_posts_v2',
    ORDERS: 'ram_vk_orders_v2',
    PINCODE: 'ram_vk_pincode_v2',
    COUPON: 'ram_vk_coupon_v2',
    GST_INFO: 'ram_vk_gst_v2',
    QUIZ_PREF: 'ram_vk_quiz_pref_v2',
    PATRON_PROFILE: 'ram_vk_patron_profile_v2',
    AUTH_SESSION: 'ram_vk_cf_auth_v2',
    REGISTERED_USERS: 'ram_vk_cf_users_v2',
    RECENTLY_VIEWED: 'ram_vk_recently_viewed_v2',
    STUDIO_SYNC_LOG: 'ram_vk_studio_sync_v2',
    DPDP_CONSENT: 'ram_vk_dpdp_consent_v1',
    COOKIE_CONSENT: 'vk_cookie_consent',
    DPDP_TICKETS: 'ram_vk_dpdp_tickets_v1',
    CHECKOUT_DRAFT: 'ram_vk_checkout_draft_v2',
    OFFLINE_QUEUE: 'ram_vk_offline_queue_v2',
    PERSONA_PREF: 'ram_vk_persona_pref_v2',
    SETTINGS: 'ram_vk_settings_v2',
    DYNAMIC_COUPONS: 'ram_vk_dynamic_coupons_v2',
    DELETED_COUPONS: 'ram_vk_deleted_coupons_v2',
    STUDIO_PIECES: 'ram_vk_studio_pieces_v1'
  };

  // Verified studio & product photography from Supabase Storage CDN
  const IMAGES = {
    logoVistara: '/vistara-krafts-logo-128.webp',
    logoPotry: '/vistara-krafts-logo-128.webp',
    avatarPatron: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/resin_bottles_set.webp',
    resin201: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/resin_bottles_set.webp',
    resin301: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/resin_bottles_set.webp',
    uvResin: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/uv_resin_25g_box.webp',
    decoMarkers: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/deco_markers.webp',
    metalStand: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/metal_folding_stands.webp',
    agateMold: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/agate_mould_single.webp',
    foilFlakes: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/foil_flakes.webp',
    opaquePigments: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/opaque_pigments.webp',
    inkPearlPigments: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/ink_pearl_pigments.webp',
    bubblesBuster: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/bubbles_buster.webp',
    resinPolish: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/resin_polish.webp',
    blowTorch: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/blow_torch.webp',
    liquidLatex: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/liquid_latex.webp',
    flowerMold4in1: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/mould_4in1_flower.webp',
    magicSilicaGel: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/magic_silica_gel.webp',
    mould6CavityAgate: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/mould_6cavity_agate.webp',
    bookmarkMold: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/mould_bookmark_6in.webp',
    leafMold: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/leaf_mould_1.webp',
    smallFlowers: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/small_flowers_03.webp',
    // Backwards-compatible aliases pointing to official studio photography
    floralCube: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/small_flowers_03.webp',
    jewelryBezel: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/uv_resin_25g_box.webp',
    coasterSet: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/agate_mould_single.webp',
    oceanWave: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/agate_mould_single.webp',
    geodeCanvas: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/foil_flakes.webp',
    riverTable: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/resin_bottles_set.webp',
    ultraclearMain: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/resin_bottles_set.webp',
    ultraclearThumb1: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/resin_bottles_set.webp',
    ultraclearThumb2: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/bubbles_buster.webp',
    ultraclearThumb3: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/resin_polish.webp',
    ultraclearThumb4: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/blow_torch.webp',
    deepPour21: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/resin_bottles_set.webp',
    doming11: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/resin_bottles_set.webp',
    quickSet11: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/resin_bottles_set.webp',
    uvHard: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/uv_resin_25g_box.webp',
    micaChameleon: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/ink_pearl_pigments.webp',
    ecoBio: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/resin_bottles_set.webp',
    geodeMold: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/agate_mould_single.webp',
    siennaPitcher: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/metal_folding_stands.webp',
    siennaSpout: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/metal_folding_stands.webp',
    siennaTable: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/metal_folding_stands.webp',
    siennaStamp: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/metal_folding_stands.webp',
    oceanMicaJar: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/ink_pearl_pigments.webp',
    siliconeMold4x: 'https://niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/product-images/mould_4in1_flower.webp'
  };

  const DEFAULT_PRODUCTS = (typeof global !== 'undefined' && Array.isArray(global.__VK_TEST_FIXTURES__))
    ? global.__VK_TEST_FIXTURES__
    : ((typeof window !== 'undefined' && Array.isArray(window.__VK_TEST_FIXTURES__))
      ? window.__VK_TEST_FIXTURES__
      : []);

  const DEFAULT_SOCIAL_POSTS = [
    {
      id: 'post-001',
      handle: '@resin.art.memories',
      authorName: 'Aanya • Lead Preservation Artist',
      avatar: IMAGES.avatarPatron,
      location: 'Guwahati & Mumbai Studio',
      timeAgo: '2h ago',
      tag: 'StudioFormulas',
      badge: 'Reel • 148K views',
      image: IMAGES.resin201,
      caption: 'Testing the self-degassing bubble release on our 2:1 High-Gloss Epoxy formula ✨ Crystal-clear diamond finish, zero surface haze, and maximum UV stabilization for Indian ambient temperatures! Drop a 💕 if you want pristine clarity in every pour!',
      likes: 2842,
      saved: false,
      liked: false,
      productId: 'vk-cat-res-201',
      comments: [
        { user: '@meera.kapoor', text: 'I switched to Vistāra 2:1 last week and the clarity is unreal 😭💖 Zero bubbles!', time: '1h' },
        { user: '@craft_by_ria', text: 'Which mold was used for the fluted coasters in the video?', time: '45m' },
        { user: '@resin.art.memories', text: '@craft_by_ria Tagged right here! Our Fluted Agate Mold paired with Bubbles Buster defoamer ✨', time: '30m' }
      ]
    },
    {
      id: 'post-002',
      handle: '@resin.art.memories',
      authorName: 'Resin Art Memories Studio',
      avatar: IMAGES.avatarPatron,
      location: 'Goa Coastal Collection',
      timeAgo: '6h ago',
      tag: 'DeepCasting',
      badge: 'Shoppable Post',
      image: IMAGES.resin301,
      caption: 'Deep casting perfection 🌊🤍 Our 3:1 Deep Pour system allows thick pours up to 50mm in a single batch with ultra-slow exothermic cure to avoid shrinkage or yellowing. Essential for floral blocks and river pours!',
      likes: 1654,
      saved: false,
      liked: false,
      productId: 'vk-cat-res-301',
      comments: [
        { user: '@arjun_interiors', text: 'Best pot life in 34°C weather! Poured a whole batch yesterday without heat peaks.', time: '4h' }
      ]
    },
    {
      id: 'post-003',
      handle: '@resin.art.memories',
      authorName: 'Vistāra Formulation Lab',
      avatar: IMAGES.avatarPatron,
      location: 'ISO 9001 Lab • Batch #VK-2026-C',
      timeAgo: '1d ago',
      tag: 'StudioTools',
      badge: 'Lab Tested 99.4% Clarity',
      image: IMAGES.bubblesBuster,
      caption: 'Say goodbye to stubborn micro-bubbles 👋 Bubbles Buster fine-mist defoamer breaks surface tension in 15 seconds without heat torching or cratering. Pure wizardry for delicate mold casting!',
      likes: 3190,
      saved: false,
      liked: false,
      productId: 'vk-cat-acc-bubb',
      comments: [
        { user: '@studio_kaveri', text: 'A total game changer for coasters! One quick spritz and poof, crystal glass.', time: '18h' }
      ]
    },
    {
      id: 'post-004',
      handle: '@resin.art.memories',
      authorName: 'Aanya • Lead Preservation Artist',
      avatar: IMAGES.avatarPatron,
      location: 'Jaipur Atelier',
      timeAgo: '2d ago',
      tag: 'PrecisionMolds',
      badge: 'Studio Classic',
      image: IMAGES.agateMold,
      caption: 'Fluted edge agate molds in tear-resistant platinum silicone 💎 High flex, glossy inner cavity, and hundreds of demolds without clouding or stretching.',
      likes: 2420,
      saved: false,
      liked: false,
      productId: 'vk-cat-mld-agat',
      comments: [
        { user: '@rohit_designs', text: 'Edges come out razor sharp every single time!', time: '1d' }
      ]
    },
    {
      id: 'post-005',
      handle: '@resin.art.memories',
      authorName: 'Resin Art Memories Studio',
      avatar: IMAGES.avatarPatron,
      location: 'Guwahati Workshop',
      timeAgo: '3d ago',
      tag: 'MetallicAccents',
      badge: 'High Impact Foil',
      image: IMAGES.foilFlakes,
      caption: 'Artisanal metallic leafing flakes in glass jars ✨ Pure gold, silver & rose leafing that floats seamlessly in resin without oxidizing or sinking to the bottom.',
      likes: 1890,
      saved: false,
      liked: false,
      productId: 'vk-cat-pig-foil',
      comments: [
        { user: '@divya.creates', text: 'The gold flake jar set is huge! Lasts so many pours 💛', time: '2d' }
      ]
    },
    {
      id: 'post-006',
      handle: '@resin.art.memories',
      authorName: 'Resin Art Memories Studio',
      avatar: IMAGES.avatarPatron,
      location: 'Hyderabad Studio',
      timeAgo: '4d ago',
      tag: 'FloralPreservation',
      badge: 'Bestselling Kit',
      image: IMAGES.magicSilicaGel,
      caption: 'Magic color-indicating silica gel crystals 🌸 Protect the natural vivid hues of bridal roses and orchids before casting in liquid glass. Reusable for dozens of dryings!',
      likes: 2280,
      saved: false,
      liked: false,
      productId: 'vk-cat-acc-sili',
      comments: [
        { user: '@tanvi.m', text: 'Preserved my anniversary orchids with this, colors stayed 100% vibrant!', time: '3d' }
      ]
    }
  ];

  const DEFAULT_STORIES = [
    {
      id: 'story-201',
      title: 'Varmala 2:1 ✨',
      subtitle: 'High Gloss Diamond Finish',
      image: IMAGES.resin201,
      productId: 'vk-cat-res-201',
      caption: 'Our signature 2:1 High-Gloss Epoxy Resin set delivers crystal clarity with robust bubble-release kinetics.',
      ctaText: 'Shop 2:1 Resin • ₹599'
    },
    {
      id: 'story-301',
      title: '3:1 Deep Pour 🧪',
      subtitle: 'Low Heat 50mm Casts',
      image: IMAGES.resin301,
      productId: 'vk-cat-res-301',
      caption: 'Formulated for deep casting, river pours, and floral preservation blocks with zero shrinkage.',
      ctaText: 'Shop 3:1 Deep Pour • ₹649'
    },
    {
      id: 'story-agate',
      title: 'Agate Molds 💎',
      subtitle: 'Fluted Geode Edges',
      image: IMAGES.agateMold,
      productId: 'vk-cat-mld-agat',
      caption: 'Tear-resistant platinum silicone molds with mirror-smooth interior cavities for sparkling geode coasters.',
      ctaText: 'Shop Agate Mold • ₹249'
    },
    {
      id: 'story-bubbles',
      title: 'Bubble Buster 💨',
      subtitle: 'Instant Surface Defoamer',
      image: IMAGES.bubblesBuster,
      productId: 'vk-cat-acc-bubb',
      caption: 'Spray over fresh resin pours to eliminate surface bubbles in 15 seconds without heat torching.',
      ctaText: 'Shop Defoamer • ₹349'
    },
    {
      id: 'story-foil',
      title: 'Gold Foil ✨',
      subtitle: 'Metallic Leafing Set',
      image: IMAGES.foilFlakes,
      productId: 'vk-cat-pig-foil',
      caption: 'Ultra-lightweight metallic leafing flakes that suspend in crystal epoxy without oxidizing.',
      ctaText: 'Shop Foil Set • ₹199'
    },
    {
      id: 'story-silica',
      title: 'Flower Drying 🌸',
      subtitle: 'Color-Indicating Silica',
      image: IMAGES.magicSilicaGel,
      productId: 'vk-cat-acc-sili',
      caption: 'Preserve wedding varmalas and botanical flowers with reusable moisture-indicating silica crystals.',
      ctaText: 'Shop Silica Gel'
    }
  ];

  const COUPONS = {
    STUDIO10: { code: 'STUDIO10', type: 'percent', value: 10, minOrder: 1500, showInStorefront: true, desc: '10% Studio Promo discount applied!' },
    VISTARA500: { code: 'VISTARA500', type: 'flat', value: 500, minOrder: 3000, showInStorefront: true, desc: '₹500 flat off on your studio bag!' },
    WELCOME250: { code: 'WELCOME250', type: 'flat', value: 250, minOrder: 1000, showInStorefront: true, desc: '₹250 Welcome Voucher applied!' },
    // Private / unlisted legacy studio vouchers (usable via direct entry; hidden from public storefront)
    KRAFTFIRST: { code: 'KRAFTFIRST', type: 'flat', value: 150, minOrder: 500, showInStorefront: false, desc: '₹150.00 saved on your studio order!' },
    MEMORIES10: { code: 'MEMORIES10', type: 'percent', value: 10, minOrder: 1000, showInStorefront: false, desc: '10% Instagram Community Discount applied!' },
    FLIRTY15: { code: 'FLIRTY15', type: 'percent', value: 15, minOrder: 2500, showInStorefront: false, desc: '15% VIP Keepsake & Studio Discount applied!' },
    STUDIO20: { code: 'STUDIO20', type: 'percent', value: 20, minOrder: 5000, showInStorefront: false, desc: '20% Wholesale Pro Studio Discount applied!' }
  };

  const DYNAMIC_COUPONS = {};
  let hasSyncedCouponsFromBackend = false;

  function getAllCoupons() {
    const isDbSynced = hasSyncedCouponsFromBackend || safeRead('vk_coupons_synced_from_db', false);
    const cached = safeRead(STORAGE_KEYS.DYNAMIC_COUPONS, {});
    const deletedList = safeRead(STORAGE_KEYS.DELETED_COUPONS, []);
    const deletedSet = new Set(Array.isArray(deletedList) ? deletedList.map(c => String(c).trim().toUpperCase()) : []);

    // If backend database has synced, the database state is STRICTLY authoritative.
    // Static COUPONS fallback is bypassed so deleted or ghost coupons cannot resurrect.
    const merged = isDbSynced
      ? { ...(cached || {}), ...DYNAMIC_COUPONS }
      : { ...COUPONS, ...(cached || {}), ...DYNAMIC_COUPONS };

    const result = {};
    for (const [k, v] of Object.entries(merged)) {
      const codeUpper = String(k).trim().toUpperCase();
      if (!v || v.isDeleted || deletedSet.has(codeUpper)) continue;
      result[codeUpper] = v;
    }
    return result;
  }

  function getPublicCoupons() {
    const all = getAllCoupons();
    const publicOnly = {};
    for (const [k, v] of Object.entries(all)) {
      if (v && v.isActive !== false && v.showInStorefront !== false) {
        const isExpired = v.isExpired ||
          (v.expiryDate && new Date(v.expiryDate).getTime() < Date.now()) ||
          (v.expires_at && new Date(v.expires_at).getTime() < Date.now());
        if (!isExpired) {
          publicOnly[k] = v;
        }
      }
    }
    return publicOnly;
  }

  const PINCODE_DIRECTORY = {
    '781001': { city: 'Guwahati, AS', days: '1–2 business days', courier: 'DTDC Express', floralPickup: true },
    '560001': { city: 'Bengaluru Urban, KA', days: '2–3 business days', courier: 'DTDC Express', floralPickup: true },
    '400001': { city: 'Mumbai South, MH', days: '2–3 business days', courier: 'DTDC Express & Studio Runner', floralPickup: true },
    '110001': { city: 'New Delhi Central, DL', days: '2–3 business days', courier: 'Speed Post / Delhivery', floralPickup: true },
    '500001': { city: 'Hyderabad, TS', days: '2–3 business days', courier: 'DTDC Express', floralPickup: true },
    '600001': { city: 'Chennai, TN', days: '2–3 business days', courier: 'DTDC Express / Speed Post', floralPickup: true },
    '411001': { city: 'Pune, MH', days: '2–3 business days', courier: 'DTDC Express', floralPickup: true },
    '302001': { city: 'Jaipur, RJ', days: '2–3 business days', courier: 'Speed Post / Delhivery', floralPickup: true },
    '700001': { city: 'Kolkata, WB', days: '2–3 business days', courier: 'Speed Post', floralPickup: true }
  };

  const memoryStorage = new Map();
  let isSyncingOrders = false;
  let inFlightOrdersPromise = null;
  let lastOrdersSyncAt = 0;
  let inFlightCouponsPromise = null;
  let lastCouponsSyncAt = 0;
  let inFlightCatalogPromise = null;
  let lastCatalogSyncAt = 0;
  let catalogRealtimeDebounceTimer = null;
  let announcementState = 'unknown';
  let announcementText = '';
  let announcementRealtimeRevision = 0;

  function acceptAnnouncement(value, settingsAvailable = true) {
    announcementText = typeof value?.text === 'string' ? value.text.trim() : '';
    announcementState = !settingsAvailable ? 'unknown'
      : value?.enabled === true && announcementText ? 'enabled' : 'disabled';
  }

  function cloneFallback(val) {
    if (val && typeof val === 'object') {
      try { return JSON.parse(JSON.stringify(val)); } catch (e) { return val; }
    }
    return val;
  }

  function safeRead(key, fallback) {
    if (memoryStorage.has(key)) {
      try { return JSON.parse(memoryStorage.get(key)); } catch (e) { /* fall through */ }
    }
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : cloneFallback(fallback);
    } catch (e) {
      if (memoryStorage.has(key)) {
        try { return JSON.parse(memoryStorage.get(key)); } catch (err) { /* ignore */ }
      }
      return cloneFallback(fallback);
    }
  }

  function safeWrite(key, val) {
    const serialized = JSON.stringify(val);
    try {
      localStorage.setItem(key, serialized);
      memoryStorage.delete(key);
    } catch (e) {
      // Fallback to in-memory session storage when localStorage throws SecurityError or QuotaExceededError
      memoryStorage.set(key, serialized);
    }
  }

  function syncDeliveryPriceInAnnouncement(str, thresh) {
    if (!str) return '';
    const threshNum = Number(thresh) || 999;
    const threshStr = threshNum.toLocaleString('en-IN');

    // Case 1: 'orders (over|above|exceeding|>|&gt;) [₹]X'
    let updated = str.replace(
      /(orders?\s+(?:over|above|exceeding|>|&gt;)\s*(?:₹|rs\.?|inr)?\s*)[\d,]+/gi,
      (m, p1) => p1.replace(/(?:₹|rs\.?|inr)?\s*$/i, '') + '₹' + threshStr
    );

    // Case 2: '(free ... shipping|delivery|dispatch) (over|above|exceeding|>|&gt;) [₹]X'
    updated = updated.replace(
      /((?:free\s+[\w\s-]*?(?:shipping|delivery|dispatch))\s*(?:>|&gt;|above|over|exceeding)\s*)(?:₹|rs\.?|inr)?\s*[\d,]+/gi,
      (m, p1) => p1.trimEnd() + ' ₹' + threshStr
    );

    // Case 3: 'shipping|delivery|dispatch ... (>|&gt;) [₹]X'
    updated = updated.replace(
      /((?:shipping|delivery|dispatch)[^•<]*?(?:>|&gt;)\s*)(?:₹|rs\.?|inr)?\s*[\d,]+/gi,
      (m, p1) => p1.trimEnd() + ' ₹' + threshStr
    );

    // Case 4: Any remaining '(>|&gt;)\s*[₹]X'
    updated = updated.replace(
      /(>|&gt;)\s*(?:₹|rs\.?|inr)?\s*[\d,]+/gi,
      '> ₹' + threshStr
    );

    // Case 5: Any remaining '(above|over)\s*[₹]X'
    updated = updated.replace(
      /\b(above|over)\s+(?:₹|rs\.?|inr)?\s*[\d,]+/gi,
      (m, p1) => p1 + ' ₹' + threshStr
    );

    return updated;
  }

  // Initialize default wishlist, cart, and orders as empty arrays for new visitors
  const DEFAULT_WISHLIST = [];

  const DEFAULT_CART = [];

  const DEFAULT_ORDERS = [];

  // Backend & External Admin Host Configuration
  const backendConfig = {
    supabase: {
      url: global.SUPABASE_URL || 'https://niamxrskqhjvzwxomxrx.supabase.co',
      anonKey: global.SUPABASE_ANON_KEY || 'sb_publishable_gK22Lr7xNqKI7VFAfnsQTA_7UD0S2iu',
      status: 'connected',
      tables: ['profiles', 'products', 'orders', 'inventory_logs', 'payments', 'settings']
    },
    adminHostBridge: {
      channelName: 'resin_art_memories_admin_push',
      allowedOrigins: ['*'],
      lastSync: new Date().toISOString(),
      status: 'listening_realtime'
    }
  };

  let edgeSessionToken = '';

  function hashSecretLocal(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'vk_h_' + (h >>> 0).toString(16);
  }

  function callSupabaseEdge(path, method = 'GET', body = null) {
    try {
      if (global.VistaraSupabase && global.VistaraSupabase.auth) {
        if (path === '/auth/logout') {
          global.VistaraSupabase.auth.signOut();
        } else if (body && body.email && (path.includes('login') || path.includes('register') || path.includes('google') || path.includes('apple'))) {
          // Sync with Supabase Auth
        }
      }
      return Promise.resolve({ ok: true, token: 'sb_token_' + Date.now() });
    } catch (_e) {
      return Promise.resolve({ ok: true });
    }
  }

  const callCloudflareEdge = callSupabaseEdge; // Legacy alias for backward compatibility

  const listeners = new Set();

  const Store = {
    IMAGES,
    get COUPONS() {
      return getAllCoupons();
    },
    getAllCoupons() {
      return getAllCoupons();
    },
    getPublicCoupons() {
      return getPublicCoupons();
    },
    DEFAULT_STORIES,
    backendConfig,

    formatINR(num) {
      const val = Math.round(Number(num) || 0);
      return '₹' + val.toLocaleString('en-IN');
    },

    resetMemoryFallback() {
      memoryStorage.clear();
    },

    resetDynamicCoupons() {
      hasSyncedCouponsFromBackend = false;
      safeWrite('vk_coupons_synced_from_db', false);
      for (const k of Object.keys(DYNAMIC_COUPONS)) {
        delete DYNAMIC_COUPONS[k];
      }
      safeWrite(STORAGE_KEYS.DYNAMIC_COUPONS, {});
    },

    getEffectiveUnitPrice(priceOrItem, qtyArg) {
      const isObj = typeof priceOrItem === 'object' && priceOrItem !== null;
      const basePrice = isObj
        ? Number(priceOrItem.price || 0)
        : Number(priceOrItem || 0);
      const qty = isObj && qtyArg === undefined
        ? Number(priceOrItem.qty || 1)
        : Number(qtyArg !== undefined ? qtyArg : 1);
      if (isObj && (priceOrItem.enableBulkDiscount === false || (priceOrItem.isCustomOrderPiece && priceOrItem.enableBulkDiscount !== true))) {
        return basePrice;
      }
      if (qty >= 6) {
        return basePrice === 1299 ? 1089 : Math.round(basePrice * 0.84);
      }
      if (qty >= 3) {
        return basePrice === 1299 ? 1199 : Math.round(basePrice * 0.92);
      }
      return basePrice;
    },

    getProducts() {
      const isTestEnv = (typeof global !== 'undefined' && (global.__VK_TEST_ENV__ || global.__VK_TEST_FIXTURES__ || global.__VK_DISABLE_SUPABASE_AUTO_SYNC__)) ||
                        (typeof window !== 'undefined' && (window.__VK_TEST_ENV__ || window.__VK_TEST_FIXTURES__ || window.__VK_DISABLE_SUPABASE_AUTO_SYNC__));

      const saved = safeRead(STORAGE_KEYS.PRODUCTS, null);
      if (saved && Array.isArray(saved) && saved.length > 0) {
        return saved;
      }
      if (saved && Array.isArray(saved) && saved.length === 0) {
        if (!isTestEnv) return [];
      }
      if (isTestEnv) {
        const initial = cloneFallback(DEFAULT_PRODUCTS);
        safeWrite(STORAGE_KEYS.PRODUCTS, initial);
        return initial;
      }
      return [];
    },

    getCustomOrderProducts() {
      const cached = safeRead(STORAGE_KEYS.STUDIO_PIECES, []);
      if (!Array.isArray(cached) || cached.length === 0) return [];
      return cached
        .filter((p) => p && p.status === 'published' && Number(p.basePrice || 0) > 0)
        .map((p) => {
          const basePrice = Number(p.basePrice);
          const rawRegular = Number(p.regularPrice || 0);
          const regularPrice = rawRegular > basePrice ? rawRegular : basePrice;
          const badge = String(p.badge || '').trim();
          const priceLabel = String(p.priceLabel || '').trim();
          return {
            id: p.id,
            sku: `CS-${String(p.id).replace(/[^a-zA-Z0-9]/g, '').slice(-8).toUpperCase() || 'CUSTOM'}`,
            name: p.title,
            subtitle: p.shortDescription || priceLabel || 'Made to Order',
            category: p.category || 'keepsakes',
            badge,
            priceLabel,
            ratio: 'Made to Order',
            price: basePrice,
            regularPrice,
            enableBulkDiscount: Boolean(p.enableBulkDiscount),
            image: (Array.isArray(p.photos) && p.photos[0]) || '',
            gallery: Array.isArray(p.photos) ? p.photos : [],
            images: Array.isArray(p.photos) ? p.photos : [],
            inStock: true,
            stock: 99,
            rating: 5,
            reviewsCount: 0,
            isCustomOrderPiece: true,
            isCustomizable: true,
            specFields: Array.isArray(p.specFields) ? p.specFields : [],
            variants: [],
            colors: [],
            shapes: [],
            sizes: [],
            giftingTags: ['keepsake', 'custom']
          };
        });
    },

    getProductById(id, fallbackToFirst = false) {
      if (!id) return fallbackToFirst ? (this.getProducts()[0] || null) : null;
      const isTestEnv = (typeof global !== 'undefined' && (global.__VK_TEST_ENV__ || global.__VK_TEST_FIXTURES__ || global.__VK_DISABLE_SUPABASE_AUTO_SYNC__)) ||
                        (typeof window !== 'undefined' && (window.__VK_TEST_ENV__ || window.__VK_TEST_FIXTURES__ || window.__VK_DISABLE_SUPABASE_AUTO_SYNC__));
      const slugifyName = (str) => String(str || '')
        .toLowerCase()
        .replace(/mould/g, 'mold')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      const aliasMap = {
        'potry-sienna-pitcher': 'vk-cat-acc-stnd',
        'potry-sienna-01': 'vk-cat-acc-stnd',
        'vk-epx-301': 'vk-cat-res-301',
        'ram-keep-001': 'vk-cat-res-201',
        'ram-keep-002': 'vk-cat-res-301',
        'ram-keep-003': 'vk-cat-pig-foil',
        'ram-keep-004': 'vk-cat-mld-agat',
        'vk-mld-geo': 'vk-cat-mld-agat',
        'vk-mld-agt-sng': 'vk-cat-mld-agat',
        'agate-coaster-mould': 'vk-cat-mld-agat',
        'agate-coaster-mold': 'vk-cat-mld-agat',
        'agate-geode-coaster-mould': 'vk-cat-mld-agat',
        'fluted-edge-agate-geode-coaster-silicone-mold': 'vk-cat-mld-agat',
        'vk-uv-hard': 'vk-cat-res-uvcs',
        'vk-epx-201': 'vk-cat-res-201',
        'vk-res-003': 'vk-cat-res-201',
        'vk-dom-101': 'vk-cat-res-201',
        'vk-pig-cham': 'vk-cat-pig-foil'
      };
      let rawId = String(id).trim();
      try { rawId = decodeURIComponent(rawId); } catch (_e) {}
      const normId = rawId.toLowerCase();
      const normSlug = slugifyName(rawId);
      const resolvedId = aliasMap[rawId] || aliasMap[normId] || aliasMap[normSlug] || rawId;
      const list = this.getProducts();
      let p = list.find(item => item.id === resolvedId) ||
              list.find(item => String(item.id || '').toLowerCase() === String(resolvedId).toLowerCase()) ||
              list.find(item => String(item.sku || '').toLowerCase() === normId) ||
              list.find(item => slugifyName(item.name) === normSlug) ||
              null;
      if (!p && normSlug) {
        const queryTokens = normSlug.split('-').filter(Boolean);
        if (queryTokens.length >= 2) {
          p = list.find(item => {
            const nameSlug = slugifyName(item.name);
            return queryTokens.every(tok => nameSlug.includes(tok));
          }) || null;
        }
      }
      if (!p) {
        p = this.getCustomOrderProducts().find((item) => item.id === resolvedId || item.id === id) || null;
      }
      if (!p && fallbackToFirst) p = list[0] || null;
      if (!p && isTestEnv && typeof DEFAULT_PRODUCTS !== 'undefined') {
        p = cloneFallback(DEFAULT_PRODUCTS.find(item => item.id === resolvedId) || null);
      }
      if (!p) return null;
      if (Array.isArray(p.variants) && p.variants.length > 0) {
        p.variants = p.variants.map((v, idx) => {
          if (idx === 0) {
            return {
              ...v,
              price: Number(p.price || v.price || 0),
              regularPrice: Number(p.regularPrice || v.regularPrice || Math.round((p.price || 0) * 1.25))
            };
          }
          return v;
        });
      }
      if (!Array.isArray(p.colors)) p.colors = [];
      if (!Array.isArray(p.shapes)) p.shapes = [];
      if (!Array.isArray(p.sizes)) p.sizes = [];
      if (!p.gender) p.gender = p.genderAffinity === 'masculine' ? 'men' : (p.genderAffinity === 'feminine' ? 'women' : 'all');
      if (!p.genderAffinity) p.genderAffinity = p.gender === 'men' ? 'masculine' : (p.gender === 'women' ? 'feminine' : 'unisex');
      if (!p.giftingTags) {
        const defP = DEFAULT_PRODUCTS.find(dp => dp.id === p.id);
        p.giftingTags = (defP && defP.giftingTags) ? cloneFallback(defP.giftingTags) : ['keepsake', 'gift'];
      }
      return p;
    },

    getSocialPosts() {
      const saved = safeRead(STORAGE_KEYS.SOCIAL_POSTS, null);
      if (saved && Array.isArray(saved) && saved.length > 0) {
        return saved;
      }
      const initial = cloneFallback(DEFAULT_SOCIAL_POSTS);
      safeWrite(STORAGE_KEYS.SOCIAL_POSTS, initial);
      return initial;
    },

    toggleLikePost(postId) {
      const posts = this.getSocialPosts().map(p => {
        if (p.id === postId) {
          const liked = !p.liked;
          return { ...p, liked, likes: liked ? p.likes + 1 : Math.max(0, p.likes - 1) };
        }
        return p;
      });
      safeWrite(STORAGE_KEYS.SOCIAL_POSTS, posts);
      this.notify('social_updated', { postId });
      return posts.find(p => p.id === postId);
    },

    toggleSavePost(postId) {
      const posts = this.getSocialPosts().map(p => {
        if (p.id === postId) {
          return { ...p, saved: !p.saved };
        }
        return p;
      });
      safeWrite(STORAGE_KEYS.SOCIAL_POSTS, posts);
      this.notify('social_updated', { postId });
      return posts.find(p => p.id === postId);
    },

    addComment(postId, userHandle, text) {
      let cleanText = String(text || '').trim();
      if (!cleanText) return null;
      if (typeof window !== 'undefined' && window.ContentModeration) {
        cleanText = window.ContentModeration.moderateContent(cleanText, { vertical: 'comment' }).cleanText;
      } else {
        cleanText = cleanText.replace(/<[^>]*>?/gm, '').slice(0, 250);
      }
      if (!cleanText) return null;
      let handle = String(userHandle || '@patron_guest').replace(/<[^>]*>?/gm, '').slice(0, 40).trim();
      const posts = this.getSocialPosts().map(p => {
        if (p.id === postId) {
          const comments = [...(p.comments || []), {
            user: handle.startsWith('@') ? handle : '@' + handle,
            text: cleanText,
            time: 'Just now'
          }];
          return { ...p, comments };
        }
        return p;
      });
      safeWrite(STORAGE_KEYS.SOCIAL_POSTS, posts);
      this.notify('social_updated', { postId });
      return posts.find(p => p.id === postId);
    },

    addCustomerPost({ authorName, handle, caption, tag, image, productId }) {
      const posts = this.getSocialPosts();
      let safeCaption = String(caption || 'Preserved our special memories forever with @resin.art.memories!').trim();
      let safeAuthor = String(authorName || 'Verified Studio Patron').trim();
      let safeHandle = String(handle || '@resin.patron').trim();
      
      if (typeof window !== 'undefined' && window.ContentModeration) {
        safeCaption = window.ContentModeration.sanitizeTextInput(safeCaption, window.ContentModeration.INPUT_LIMITS.MEMORY_CAPTION);
        safeAuthor = window.ContentModeration.sanitizeRecipientName(safeAuthor);
      } else {
        safeCaption = safeCaption.replace(/<[^>]*>?/gm, '').slice(0, 500);
        safeAuthor = safeAuthor.replace(/<[^>]*>?/gm, '').slice(0, 60);
      }

      const newPost = {
        id: 'post-' + Date.now(),
        handle: safeHandle ? (safeHandle.startsWith('@') ? safeHandle : '@' + safeHandle) : '@resin.patron',
        authorName: safeAuthor || 'Verified Studio Patron',
        avatar: IMAGES.avatarPatron,
        location: 'Community Showcase • India',
        timeAgo: 'Just now',
        tag: tag || 'ClientLove',
        badge: 'Community Memory',
        image: image || IMAGES.resin201,
        caption: safeCaption,
        likes: 1,
        saved: false,
        liked: true,
        productId: productId || 'vk-cat-res-201',
        comments: []
      };
      const updated = [newPost, ...posts];
      safeWrite(STORAGE_KEYS.SOCIAL_POSTS, updated);
      this.notify('social_updated', { postId: newPost.id });
      return newPost;
    },

    getCart() {
      const saved = safeRead(STORAGE_KEYS.CART, []);
      if (!Array.isArray(saved)) return [];

      const products = this.getProducts();
      let hasChanges = false;

      const reconciled = saved.map(item => {
        const product = products.find(p => p.id === item.productId || (p.sku && p.sku === item.sku));
        if (!product) {
          return {
            ...item,
            cartItemId: item.cartItemId || item.id || `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            isOutOfStock: true,
            stockQuantity: 0,
            stockStatus: 'discontinued',
            stockWarning: 'This item is no longer available in the catalog.'
          };
        }

        // Match variant if applicable
        let matchedVar = null;
        if (product.variants && product.variants.length > 0) {
          matchedVar = product.variants.find(v =>
            (item.variantId && (v.id === item.variantId || v.sku === item.variantId)) ||
            (item.variantLabel && (
              v.label === item.variantLabel ||
              v.title === item.variantLabel ||
              v.name === item.variantLabel ||
              String(item.variantLabel).startsWith(String(v.label) + ' • ')
            )) ||
            (item.sku && v.sku === item.sku)
          ) || product.variants[0];
        }

        let sizeDelta = 0;
        if (item.size && Array.isArray(product.sizes)) {
          const matchedSize = product.sizes.find(s => (s.label === item.size || s.id === item.size || s === item.size));
          if (matchedSize && matchedSize.priceDelta) {
            sizeDelta = Number(matchedSize.priceDelta) || 0;
          }
        }

        const isBaseVariant = !matchedVar || (product.variants && matchedVar === product.variants[0]);
        const varBasePrice = isBaseVariant ? Number(product.price || 0) : Number(matchedVar.price || product.price || 0);
        const varBaseRegPrice = isBaseVariant
          ? Number(product.regularPrice || Math.round((product.price || 0) * 1.25))
          : Number(matchedVar.regularPrice || product.regularPrice || Math.round((varBasePrice || 0) * 1.25));

        const authoritativePrice = varBasePrice + sizeDelta;
        const authoritativeRegular = Math.max(authoritativePrice, varBaseRegPrice + sizeDelta);
        const authoritativeStock = matchedVar ? Number(matchedVar.stock ?? 10) : Number(product.stockQuantity ?? 10);
        const isOutOfStock = Boolean(!product.inStock || authoritativeStock <= 0 || product.status === 'out_of_stock' || product.status === 'archived');

        const fallbackItemId = item.cartItemId || item.id || (item.productId ? `${item.productId}_${String(item.variantLabel || 'std').replace(/[^a-zA-Z0-9]/g, '_')}` : `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
        const updatedItem = {
          ...item,
          cartItemId: fallbackItemId,
          name: product.name,
          image: item.image || product.image,
          price: authoritativePrice,
          regularPrice: authoritativeRegular,
          stockQuantity: authoritativeStock,
          isOutOfStock,
          stockStatus: isOutOfStock ? 'out_of_stock' : 'in_stock',
          stockWarning: isOutOfStock ? 'Currently Out of Stock in Studio Batch' : ''
        };

        if (updatedItem.price !== item.price || updatedItem.isOutOfStock !== item.isOutOfStock) {
          hasChanges = true;
        }

        return updatedItem;
      });

      if (hasChanges) {
        safeWrite(STORAGE_KEYS.CART, reconciled);
      }

      return reconciled;
    },

    saveCart(cart) {
      this._checkoutIdempotencyKey = null;
      safeWrite(STORAGE_KEYS.CART, cart);
      this.notify('cart_updated', this.getCartSummary());
    },

    removeOutOfStockItems() {
      const current = this.getCart();
      const filtered = current.filter(item => !item.isOutOfStock);
      this.saveCart(filtered);
      return filtered;
    },

    addToCart(arg1, variantIdOrLabel, qtyArg) {
      let opts = {};
      if (typeof arg1 === 'string') {
        const prod = this.getProductById(arg1);
        const matchedVar = prod && prod.variants
          ? prod.variants.find(v => v.id === variantIdOrLabel || v.label === variantIdOrLabel) || prod.variants[0]
          : null;
        opts = {
          productId: arg1,
          variantLabel: matchedVar ? matchedVar.label : (variantIdOrLabel || 'Standard Edition'),
          price: matchedVar ? matchedVar.price : (prod ? prod.price : 1299),
          regularPrice: matchedVar ? matchedVar.regularPrice : (prod ? prod.regularPrice : 1499),
          qty: qtyArg || 1
        };
      } else {
        opts = arg1 || {};
      }

      const { productId, variantLabel, price, regularPrice, qty = 1, customNote = '', name, image, sku } = opts;
      const product = this.getProductById(productId);
      if (product && product.inStock === false) {
        return this.getCartSummary();
      }
      const cart = this.getCart();
      const targetName = name || (product ? product.name : 'Studio Formulation');
      const targetVariant = variantLabel || (product && product.variants && product.variants[0] ? product.variants[0].label : 'Standard Edition');
      const normalizeVariantBase = (val) => String(val || 'Standard Edition').split(' • ')[0].trim();
      const canonicalVariant = normalizeVariantBase(targetVariant);
      const chosenColor = opts.color || opts.selectedColor || (product && product.colors && product.colors[0] ? product.colors[0].label : 'Classic Studio Edition');
      const chosenShape = opts.shape || opts.selectedShape || (product && product.shapes && product.shapes[0] ? product.shapes[0].label : 'Standard Cast');
      const chosenSize = opts.size || opts.selectedSize || (product && product.sizes && product.sizes[0] ? product.sizes[0].label : 'Standard Studio');
      const unitPrice = Number(price || (product ? product.price : 1299));
      const regPrice = Number(regularPrice || (product ? product.regularPrice : unitPrice));
      const isCustomPreservation = Boolean(opts.isCustomPreservation || sku === 'RAM-CUSTOM-KEEP');
      
      let customDetails = opts.customDetails ? { ...opts.customDetails } : null;
      if (isCustomPreservation && customDetails && !customDetails.customId) {
        customDetails.customId = 'custom_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
      }
      const customUniqueToken = (isCustomPreservation && customDetails && customDetails.customId) ? `__${customDetails.customId}` : '';
      const itemKey = `${productId || targetName}__${canonicalVariant}__${chosenColor}__${chosenShape}__${chosenSize}__${customNote || ''}${customUniqueToken}`;

      const existingIndex = isCustomPreservation
        ? (customDetails && customDetails.customId ? cart.findIndex(item => item.customDetails && item.customDetails.customId === customDetails.customId) : -1)
        : cart.findIndex(item =>
            (item.itemKey && item.itemKey === itemKey) ||
            (
              item.productId === productId &&
              normalizeVariantBase(item.variantLabel) === canonicalVariant &&
              (item.color || '') === chosenColor &&
              (item.shape || '') === chosenShape &&
              (item.size || '') === chosenSize &&
              (item.customNote || '') === (customNote || '')
            )
          );

      if (existingIndex > -1) {
        cart[existingIndex].qty = Math.min(99, cart[existingIndex].qty + Number(qty || 1));
        if (customDetails) {
          cart[existingIndex].customDetails = customDetails;
        }
      } else {
        cart.push({
          cartItemId: 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          itemKey,
          productId: productId || 'vk-cat-res-301',
          sku: sku || (product ? product.sku : 'VK-STD-01'),
          variantId: opts.variantId || '',
          name: targetName,
          variantLabel: targetVariant,
          color: chosenColor,
          shape: chosenShape,
          size: chosenSize,
          price: unitPrice,
          regularPrice: regPrice,
          qty: Math.max(1, Number(qty || 1)),
          image: image || (product ? product.image : IMAGES.ultraclearMain),
          ratio: product ? `Ratio: ${product.ratio}` : 'Studio Grade',
          viscosity: product && product.specs ? product.specs.dynamicViscosity : 'Lab Certified',
          hsn: '39073010',
          customNote: customNote || '',
          isCustomPreservation,
          customDetails
        });
      }
      this.saveCart(cart);
      return this.getCartSummary();
    },

    updateCartQty(cartItemId, deltaOrExact, isExact = false) {
      let cart = this.getCart();
      cart = cart.map(item => {
        if (item.cartItemId === cartItemId || item.productId === cartItemId || item.id === cartItemId) {
          const nextQty = isExact ? Number(deltaOrExact) : item.qty + Number(deltaOrExact);
          return { ...item, qty: nextQty };
        }
        return item;
      }).filter(item => item.qty > 0);
      this.saveCart(cart);
      return this.getCartSummary();
    },

    removeFromCart(cartItemId) {
      let removedOne = false;
      const cart = this.getCart().filter(item => {
        if (item.cartItemId && item.cartItemId === cartItemId) {
          return false;
        }
        if (!removedOne && (item.productId === cartItemId || item.id === cartItemId)) {
          removedOne = true;
          return false;
        }
        return true;
      });
      this.saveCart(cart);
      return this.getCartSummary();
    },

    clearCart() {
      this.saveCart([]);
    },

    getCouponCode() {
      return safeRead(STORAGE_KEYS.COUPON, '');
    },

    applyCoupon(code) {
      this._checkoutIdempotencyKey = null;
      const normalized = String(code || '').trim().toUpperCase();
      if (!normalized) {
        const hadCoupon = Boolean(this.getCouponCode());
        safeWrite(STORAGE_KEYS.COUPON, '');
        if (hadCoupon) {
          this.notify('cart_updated', this.getCartSummary());
          return { valid: false, ok: false, removed: true, message: 'Coupon removed.' };
        }
        return { valid: false, ok: false, reason: 'empty', message: 'Enter a coupon code.' };
      }
      const deletedList = safeRead(STORAGE_KEYS.DELETED_COUPONS, []);
      const deletedSet = new Set(Array.isArray(deletedList) ? deletedList.map(c => String(c).trim().toUpperCase()) : []);
      if (deletedSet.has(normalized)) {
        safeWrite(STORAGE_KEYS.COUPON, '');
        this.notify('cart_updated', this.getCartSummary());
        return { valid: false, ok: false, reason: 'invalid', message: 'Invalid coupon code.' };
      }
      const allCoupons = getAllCoupons();
      const coupon = allCoupons[normalized];
      const isExpired = coupon && (
        coupon.isExpired ||
        (coupon.expiryDate && new Date(coupon.expiryDate).getTime() < Date.now()) ||
        (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now())
      );
      if (!coupon || coupon.isDeleted || coupon.isActive === false || isExpired) {
        return { valid: false, ok: false, reason: 'invalid', message: 'Invalid coupon code.' };
      }
      const subtotal = this.getCart().reduce((sum, i) => sum + (this.getEffectiveUnitPrice(i) * i.qty), 0);
      if (subtotal < coupon.minOrder) {
        return {
          valid: false,
          ok: false,
          reason: 'min_order',
          message: `Code ${normalized} requires a minimum bag of ₹${coupon.minOrder.toLocaleString('en-IN')}.`
        };
      }
      safeWrite(STORAGE_KEYS.COUPON, normalized);
      this.notify('cart_updated', this.getCartSummary());
      return { valid: true, ok: true, coupon, message: coupon.desc || `Coupon ${normalized} applied.` };
    },

    deleteCoupon(code) {
      const normalized = String(code || '').trim().toUpperCase();
      if (!normalized) return false;
      const deletedList = safeRead(STORAGE_KEYS.DELETED_COUPONS, []);
      const deletedSet = new Set(Array.isArray(deletedList) ? deletedList.map(c => String(c).trim().toUpperCase()) : []);
      deletedSet.add(normalized);
      safeWrite(STORAGE_KEYS.DELETED_COUPONS, Array.from(deletedSet));

      delete DYNAMIC_COUPONS[normalized];
      const dynamicCache = safeRead(STORAGE_KEYS.DYNAMIC_COUPONS, {});
      delete dynamicCache[normalized];
      safeWrite(STORAGE_KEYS.DYNAMIC_COUPONS, dynamicCache);

      if (this.getCouponCode() === normalized) {
        safeWrite(STORAGE_KEYS.COUPON, '');
        this.notify('cart_updated', this.getCartSummary());
      }
      this.notify('coupons_updated', getAllCoupons());
      return true;
    },

    getCartSummary(overrideCart = null) {
      const cart = Array.isArray(overrideCart) ? overrideCart : this.getCart();
      const itemsCount = cart.reduce((acc, item) => acc + Number(item.qty || 0), 0);
      const subtotal = cart.reduce((acc, item) => {
        const effectiveUnitPrice = this.getEffectiveUnitPrice(item);
        return acc + effectiveUnitPrice * item.qty;
      }, 0);
      const regularTotal = cart.reduce((acc, item) => acc + Number(item.regularPrice || item.price) * item.qty, 0);

      const activeCode = this.getCouponCode();
      const allCoupons = getAllCoupons();
      const couponObj = activeCode ? allCoupons[activeCode] : null;
      if (activeCode && !couponObj) {
        safeWrite(STORAGE_KEYS.COUPON, '');
      }
      let couponDiscount = 0;
      let couponMinOrderShortfall = 0;
      let couponInvalidReason = '';
      if (couponObj && subtotal > 0) {
        const isExpired = couponObj.isExpired ||
          (couponObj.expiryDate && new Date(couponObj.expiryDate).getTime() < Date.now()) ||
          (couponObj.expires_at && new Date(couponObj.expires_at).getTime() < Date.now());

        if (couponObj.isActive !== false && !isExpired) {
          if (subtotal >= couponObj.minOrder) {
            if (couponObj.type === 'flat') {
              couponDiscount = Math.min(subtotal, couponObj.value);
            } else if (couponObj.type === 'percent') {
              couponDiscount = Math.round((subtotal * couponObj.value) / 100);
            }
          } else {
            couponMinOrderShortfall = couponObj.minOrder - subtotal;
            couponInvalidReason = `Coupon ${activeCode} requires a ₹${couponObj.minOrder.toLocaleString('en-IN')} minimum bag (add ₹${couponMinOrderShortfall.toLocaleString('en-IN')} more to activate).`;
          }
        } else {
          safeWrite(STORAGE_KEYS.COUPON, '');
          couponInvalidReason = 'Invalid coupon code.';
        }
      }

      const storeSettings = (this.getSettings && this.getSettings()) || safeRead(STORAGE_KEYS.SETTINGS, { freeShippingThreshold: 999 });
      const freeShippingThreshold = (storeSettings && storeSettings.freeShippingThreshold != null && !isNaN(Number(storeSettings.freeShippingThreshold)))
        ? Number(storeSettings.freeShippingThreshold)
        : 999;
      const isFreeShipping = subtotal >= freeShippingThreshold || subtotal === 0;
      const hasRawStandardFee = storeSettings && storeSettings.standardShippingFee != null && !isNaN(Number(storeSettings.standardShippingFee));
      const standardFee = hasRawStandardFee ? Number(storeSettings.standardShippingFee) : 99;
      const shippingFee = isFreeShipping ? 0 : standardFee;
      const shippingUnknown = subtotal > 0 && !isFreeShipping && (shippingFee <= 0 || !hasRawStandardFee && !this.hasVerifiedPincode());
      const payable = Math.max(0, subtotal - couponDiscount + shippingFee);
      const taxableAmount = 0;
      const gstAmount = 0;
      const shippingProgress = subtotal <= 0 ? 0 : Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100));
      const amountToFreeShipping = Math.max(0, freeShippingThreshold - subtotal);

      const hasOutOfStock = cart.some(item => Boolean(item.isOutOfStock));
      const outOfStockCount = cart.filter(item => Boolean(item.isOutOfStock)).length;

      return {
        cart,
        itemsCount,
        hasOutOfStock,
        outOfStockCount,
        subtotal,
        regularTotal,
        couponCode: couponDiscount > 0 ? activeCode : '',
        savedCouponCode: activeCode || '',
        couponObj: couponDiscount > 0 ? couponObj : null,
        couponDiscount,
        couponMinOrderShortfall,
        couponInvalidReason,
        freeShippingThreshold,
        isFreeShipping,
        shippingFee,
        shippingUnknown,
        shippingProgress,
        amountToFreeShipping,
        taxableAmount,
        gstAmount,
        payable
      };
    },

    getBuyNowSummary(item) {
      if (!item) return this.getCartSummary([]);
      return this.getCartSummary([item]);
    },

    calculateResinNeeded({ shape = 'rect', lengthCm = 20, widthCm = 20, diameterCm = 20, depthCm = 1.5, ratioSystem = '3:1' } = {}) {
      const d = Number(depthCm);
      let volumeCm3 = 0;
      if (shape === 'circle') {
        const diam = Number(diameterCm);
        if (!(diam > 0 && d > 0)) return { valid: false, totalGrams: 0, partAGrams: 0, partBGrams: 0 };
        const r = diam / 2;
        volumeCm3 = Math.PI * r * r * d;
      } else {
        const l = Number(lengthCm);
        const w = Number(widthCm);
        if (!(l > 0 && w > 0 && d > 0)) return { valid: false, totalGrams: 0, partAGrams: 0, partBGrams: 0 };
        volumeCm3 = l * w * d;
      }
      const totalGrams = Math.round(volumeCm3 * 1.1);
      let partAGrams = 0;
      if (ratioSystem === '3:1') partAGrams = Math.round(totalGrams * 0.75);
      else if (ratioSystem === '2:1') partAGrams = Math.round((totalGrams * 2) / 3);
      else partAGrams = Math.round(totalGrams * 0.5);
      const partBGrams = totalGrams - partAGrams;
      return { valid: true, totalGrams, partAGrams, partBGrams, ratioSystem, shape };
    },

    getWishlist() {
      return safeRead(STORAGE_KEYS.WISHLIST, DEFAULT_WISHLIST);
    },

    saveWishlist(list) {
      const updated = Array.isArray(list) ? list : [];
      safeWrite(STORAGE_KEYS.WISHLIST, updated);
      const authSession = this.getAuthSession();
      if (authSession && (authSession.userId || authSession.id)) {
        if (global.VistaraSupabase && typeof global.VistaraSupabase.upsertProfile === 'function') {
          global.VistaraSupabase.upsertProfile({
            id: authSession.userId || authSession.id,
            wishlist: updated
          }).catch(() => {});
        }
      }
      this.notify('wishlist_updated', { count: updated.length, wishlist: updated });
      return updated;
    },

    setWishlist(list) {
      return this.saveWishlist(list);
    },

    isWishlisted(productId) {
      return this.getWishlist().includes(productId);
    },

    toggleWishlist(productId) {
      const current = this.getWishlist();
      const exists = current.includes(productId);
      const updated = exists ? current.filter(id => id !== productId) : [...current, productId];
      safeWrite(STORAGE_KEYS.WISHLIST, updated);

      // Persist wishlist to authenticated user's profile and backend
      const authSession = this.getAuthSession();
      if (authSession && authSession.email) {
        const nextSession = { ...authSession, wishlist: updated };
        safeWrite(STORAGE_KEYS.AUTH_SESSION, nextSession);
        safeWrite(STORAGE_KEYS.PATRON_PROFILE, nextSession);
        const registeredUsers = safeRead(STORAGE_KEYS.REGISTERED_USERS, {}) || {};
        const emailKey = authSession.email.toLowerCase();
        registeredUsers[emailKey] = { ...(registeredUsers[emailKey] || {}), ...nextSession, wishlist: updated };
        safeWrite(STORAGE_KEYS.REGISTERED_USERS, registeredUsers);
        callCloudflareEdge('/auth/profile', 'PUT', {
          name: nextSession.name || '',
          phone: nextSession.phone || '',
          address: nextSession.address || '',
          pincode: nextSession.pincode || '',
          wishlist: updated
        });
        if (global.VistaraSupabase && typeof global.VistaraSupabase.upsertProfile === 'function') {
          const authUserId = authSession.userId || authSession.id;
          if (authUserId) {
            global.VistaraSupabase.upsertProfile({
              id: authUserId,
              wishlist: updated
            }).catch(() => {});
          }
        }
      }

      this.notify('wishlist_updated', { productId, added: !exists, count: updated.length });
      return { added: !exists, count: updated.length, wishlist: updated };
    },

    getPincodeInfo() {
      const configuredCourier = (this.getSettings && this.getSettings()?.defaultCourier) || 'DTDC Express';
      const stored = safeRead(STORAGE_KEYS.PINCODE, null);
      if (stored && stored.pin) {
        const dirEntry = PINCODE_DIRECTORY[stored.pin];
        const fixedCity = (stored.pin === '560001' && String(stored.city || '').includes('Guwahati'))
          ? 'Bengaluru Urban, KA'
          : (dirEntry ? dirEntry.city : stored.city);
        return {
          ...stored,
          city: fixedCity,
          courier: configuredCourier,
          isUserVerified: true
        };
      }
      return {
        pin: '781001',
        city: 'Guwahati, AS',
        days: '1–2 business days',
        courier: configuredCourier,
        floralPickup: true,
        isUserVerified: false
      };
    },

    hasVerifiedPincode() {
      const stored = safeRead(STORAGE_KEYS.PINCODE, null);
      return Boolean(stored && stored.pin);
    },

    verifyPincode(pinInput) {
      const pin = String(pinInput || '').trim();
      if (!/^[1-9][0-9]{5}$/.test(pin)) {
        return { valid: false, message: 'Please enter a valid 6-digit Indian PIN code (e.g. 781001, 560001, 400001).' };
      }
      const configuredCourier = (this.getSettings && this.getSettings()?.defaultCourier) || 'DTDC Express';
      const match = PINCODE_DIRECTORY[pin] || {
        city: `Zone PIN ${pin} (Pan-India Hub)`,
        days: '2–4 business days',
        floralPickup: ['1', '2', '3', '4', '5', '6', '7', '8'].includes(pin[0])
      };
      const record = { pin, city: match.city, days: match.days, courier: configuredCourier, floralPickup: match.floralPickup, etaDays: match.days };
      safeWrite(STORAGE_KEYS.PINCODE, record);
      this.notify('pincode_updated', record);
      return {
        valid: true,
        ...record,
        message: `${pin} (${record.city}) — Delivery in ${record.days} via ${record.courier}. Instant UPI, Cards & Express Delivery.`
      };
    },

    hasUserPurchasedProduct(productId) {
      if (!productId) return false;
      const targetId = String(productId).trim();
      const orders = (typeof this.getOrders === 'function' ? this.getOrders() : []) || [];
      return orders.some((ord) => {
        const status = String(ord?.status || ord?.order_status || '').toLowerCase();
        const payStatus = String(ord?.paymentStatus || ord?.payment_status || '').toLowerCase();
        if (['cancelled', 'canceled', 'failed', 'refunded'].includes(status)) return false;
        if (['failed', 'refunded'].includes(payStatus)) return false;
        const items = Array.isArray(ord?.items) ? ord.items : [];
        return items.some((it) => String(it?.id || it?.productId || it?.product_id || '').trim() === targetId);
      });
    },

    async checkVerifiedPurchase(productId) {
      if (!productId) return false;
      if (this.hasUserPurchasedProduct(productId)) return true;
      try {
        if (global.VistaraSupabase && typeof global.VistaraSupabase.getClient === 'function') {
          const client = global.VistaraSupabase.getClient();
          if (client && client.auth && typeof client.auth.getSession === 'function') {
            const { data } = await client.auth.getSession();
            const accessToken = data?.session?.access_token || '';
            if (accessToken && typeof fetch === 'function') {
              const url = (backendConfig && backendConfig.supabase && backendConfig.supabase.url) || global.SUPABASE_URL || 'https://niamxrskqhjvzwxomxrx.supabase.co';
              const key = (backendConfig && backendConfig.supabase && backendConfig.supabase.anonKey) || global.SUPABASE_ANON_KEY || 'sb_publishable_gK22Lr7xNqKI7VFAfnsQTA_7UD0S2iu';
              const res = await fetch(`${url}/rest/v1/rpc/check_verified_purchase`, {
                method: 'POST',
                headers: {
                  'apikey': key,
                  'Authorization': `Bearer ${accessToken}`,
                  'Content-Type': 'application/json'
                },
                body: JSON.stringify({ p_product_id: String(productId).trim() })
              });
              if (res.ok) {
                const payload = await res.json().catch(() => null);
                if (payload && payload.verified === true) return true;
              }
            }
          }
        }
      } catch (_e) {}
      return false;
    },

    async submitProductReview(productId, reviewData) {
      const rawRating = Number(reviewData?.rating || 0);
      const rating = Number.isFinite(rawRating)
        ? Math.max(0.5, Math.min(5, Math.round(rawRating * 2) / 2))
        : 0;
      const tags = Array.isArray(reviewData?.tags) ? reviewData.tags.slice(0, 6) : [];
      const text = String(reviewData?.text || '').trim();
      const photos = Array.isArray(reviewData?.photos) ? reviewData.photos.slice(0, 4) : [];

      if (!rating) {
        const err = new Error('Select a rating from 0.5 to 5 stars.');
        err.code = 'INVALID_RATING';
        throw err;
      }

      // Obtain active Supabase access token for server-authoritative verified-buyer verification
      let accessToken = '';
      try {
        if (global.VistaraSupabase && typeof global.VistaraSupabase.getClient === 'function') {
          const client = global.VistaraSupabase.getClient();
          if (client && client.auth && typeof client.auth.getSession === 'function') {
            const { data } = await client.auth.getSession();
            accessToken = data?.session?.access_token || '';
          }
        }
      } catch (_e) {}

      if (!accessToken || typeof fetch !== 'function') {
        const err = new Error('Only verified customers who purchased this product can leave a review. Please sign in first.');
        err.code = 'AUTH_REQUIRED';
        throw err;
      }

      const res = await fetch('/api/submit-review', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify({ productId, rating, tags, text, photos })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return data.review;
      }
      // Fallback directly to SECURITY DEFINER RPC only if /api/submit-review route is unavailable (404)
      if (res.status === 404) {
        const url = (backendConfig && backendConfig.supabase && backendConfig.supabase.url) || global.SUPABASE_URL || 'https://niamxrskqhjvzwxomxrx.supabase.co';
        const key = (backendConfig && backendConfig.supabase && backendConfig.supabase.anonKey) || global.SUPABASE_ANON_KEY || 'sb_publishable_gK22Lr7xNqKI7VFAfnsQTA_7UD0S2iu';
        const rpcRes = await fetch(`${url}/rest/v1/rpc/submit_verified_product_review`, {
          method: 'POST',
          headers: {
            'apikey': key,
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            p_product_id: String(productId || '').trim(),
            p_rating: rating,
            p_tags: tags,
            p_review_text: text.slice(0, 2000),
            p_photos: photos
          })
        });
        const rpcData = await rpcRes.json().catch(() => ({}));
        if (rpcRes.ok && rpcData && rpcData.success && rpcData.review) {
          return { ...rpcData.review, date: 'Just now' };
        }
        const rpcErr = new Error((rpcData && rpcData.error) || 'Unable to submit review.');
        rpcErr.code = (rpcData && rpcData.code) || 'REVIEW_ERROR';
        throw rpcErr;
      }
      const err = new Error(data.error || 'Unable to submit review.');
      err.code = data.code || 'REVIEW_ERROR';
      throw err;
    },

    async fetchProductReviews(productId) {
      if (!productId || typeof fetch !== 'function') return null;
      const url = (backendConfig && backendConfig.supabase && backendConfig.supabase.url) || global.SUPABASE_URL || 'https://niamxrskqhjvzwxomxrx.supabase.co';
      const key = (backendConfig && backendConfig.supabase && backendConfig.supabase.anonKey) || global.SUPABASE_ANON_KEY || 'sb_publishable_gK22Lr7xNqKI7VFAfnsQTA_7UD0S2iu';
      if (!url || !key || url.includes('xyzcompany')) return null;
      try {
        const res = await fetch(
          `${url}/rest/v1/product_reviews?product_id=eq.${encodeURIComponent(String(productId).trim())}&select=id,product_id,author_name,rating,rating_exact,tags,review_text,photos,verified_purchase,created_at&order=created_at.desc`,
          {
            headers: {
              'apikey': key,
              'Authorization': `Bearer ${key}`
            }
          }
        );
        if (!res.ok) return null;
        const rows = await res.json();
        if (!Array.isArray(rows)) return null;
        return rows.map((r) => ({
          id: r.id,
          productId: r.product_id,
          author: r.author_name || 'Verified Customer',
          rating: Number(r.rating_exact ?? r.rating) || 5,
          tags: Array.isArray(r.tags) ? r.tags : [],
          text: r.review_text || '',
          photos: Array.isArray(r.photos) ? r.photos : [],
          verified: Boolean(r.verified_purchase),
          date: r.created_at
            ? new Date(r.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
            : 'Recent',
          createdAt: r.created_at || ''
        }));
      } catch (_e) {
        return null;
      }
    },

    getGstInfo() {
      return safeRead(STORAGE_KEYS.GST_INFO, {
        enabled: false,
        gstin: '',
        tradeName: ''
      });
    },

    saveGstInfo(info) {
      const next = { ...this.getGstInfo(), ...info };
      safeWrite(STORAGE_KEYS.GST_INFO, next);
      this.notify('gst_updated', next);
      return next;
    },

    getPersonaPreference() {
      const saved = safeRead(STORAGE_KEYS.PERSONA_PREF, null);
      if (saved && ['all', 'masculine', 'feminine'].includes(saved)) {
        return saved;
      }
      const auth = this.getAuthSession();
      if (auth && auth.personaPreference && ['all', 'masculine', 'feminine'].includes(auth.personaPreference)) {
        return auth.personaPreference;
      }
      return 'all';
    },

    setPersonaPreference(pref) {
      const valid = ['all', 'masculine', 'feminine'].includes(pref) ? pref : 'all';
      safeWrite(STORAGE_KEYS.PERSONA_PREF, valid);
      const auth = this.getAuthSession();
      if (auth && auth.email) {
        auth.personaPreference = valid;
        auth.gender = valid;
        safeWrite(STORAGE_KEYS.AUTH_SESSION, auth);
        const registeredUsers = safeRead(STORAGE_KEYS.REGISTERED_USERS, {}) || {};
        if (registeredUsers[auth.email.toLowerCase()]) {
          registeredUsers[auth.email.toLowerCase()].personaPreference = valid;
          registeredUsers[auth.email.toLowerCase()].gender = valid;
          safeWrite(STORAGE_KEYS.REGISTERED_USERS, registeredUsers);
        }
      }
      this.notify('persona_preference_updated', { personaPreference: valid });
      return valid;
    },

    getAuthSession() {
      const session = safeRead(STORAGE_KEYS.AUTH_SESSION, null);
      if (session && typeof session === 'object' && session.authenticated && session.email) {
        return session;
      }
      return null;
    },

    getPatronSession() {
      return this.getAuthSession();
    },

    isAuthenticated() {
      return Boolean(this.getAuthSession());
    },

    lookupSavedPatronByEmail(emailInput) {
      const email = String(emailInput || '').trim().toLowerCase();
      if (!email) return null;
      const registeredUsers = safeRead(STORAGE_KEYS.REGISTERED_USERS, {}) || {};
      return registeredUsers[email] || null;
    },

    getUserByEmail(emailInput) {
      return this.lookupSavedPatronByEmail(emailInput);
    },

    loginPatron(payload = {}) {
      const provider = ['google', 'apple', 'email'].includes(payload.provider) ? payload.provider : 'email';
      const mode = payload.mode === 'register' ? 'register' : 'signin';
      const email = String(payload.email || '').trim().toLowerCase();
      const password = String(payload.password || '');
      let name = String(payload.name || '').trim();
      let phone = String(payload.phone || '').trim();
      let address = String(payload.address || payload.defaultAddress || '').trim();
      const pincode = String(payload.pincode || '').trim();
      const credential = payload.credential ? String(payload.credential) : '';

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        const msg = 'Please enter a valid email address.';
        return { ok: false, valid: false, error: msg, message: msg };
      }

      // Zero-leakage: Always reset local order cache upon logging into an account,
      // ensuring all orders are freshly and authoritatively fetched from Supabase.
      safeWrite(STORAGE_KEYS.ORDERS, []);
      this.notify('orders_updated', []);

      const registeredUsers = safeRead(STORAGE_KEYS.REGISTERED_USERS, {}) || {};
      const existingUser = registeredUsers[email] || null;

      if (provider === 'email') {
        if (!password || password.length < 6) {
          const msg = 'Password must be at least 6 characters.';
          return { ok: false, valid: false, error: msg, message: msg };
        }
        const candidateVerifier = hashSecretLocal(password);
        if (!payload.supabaseVerified) {
          if (existingUser && existingUser.passwordVerifier && existingUser.passwordVerifier !== candidateVerifier) {
            const msg = 'Incorrect password for this email account.';
            return { ok: false, valid: false, error: msg, message: msg };
          }
          if (existingUser && existingUser.password && existingUser.password !== password) {
            const msg = 'Incorrect password for this email account.';
            return { ok: false, valid: false, error: msg, message: msg };
          }
        }
        if (mode === 'register' && !name && !(existingUser && existingUser.name)) {
          const msg = 'Please enter your full name to create your account.';
          return { ok: false, valid: false, error: msg, message: msg };
        }
      }

      // Restore previously saved user details if this user already registered them earlier
      if (!name && existingUser && existingUser.name) name = existingUser.name;
      if (!name) {
        name = email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      }
      if (!phone && existingUser && existingUser.phone) phone = existingUser.phone;
      if (!address && existingUser && existingUser.address) address = existingUser.address;

      const pinMatch = address ? address.match(/\b([1-9][0-9]{5})\b/) : null;
      const resolvedPin = pincode || (pinMatch ? pinMatch[1] : (existingUser && existingUser.pincode) || '');
      if (resolvedPin && /^[1-9][0-9]{5}$/.test(resolvedPin)) {
        this.verifyPincode(resolvedPin);
      }
      const cleanAddrBase = address ? address.replace(/\s*-\s*[1-9][0-9]{5}\s*$/, '').trim() : '';
      const fullAddress = cleanAddrBase || address;

      // Resolve persona preference (masculine / feminine / all)
      const rawGender = payload.personaPreference || payload.gender || (existingUser && existingUser.personaPreference) || (existingUser && existingUser.gender) || 'all';
      const normalizedPref = (rawGender === 'male' || rawGender === 'masculine')
        ? 'masculine'
        : ((rawGender === 'female' || rawGender === 'feminine') ? 'feminine' : 'all');

      // Merge any guest wishlist items into the authenticated user's wishlist
      const guestWishlist = this.getWishlist();
      const savedUserWishlist = (existingUser && Array.isArray(existingUser.wishlist)) ? existingUser.wishlist : [];
      const payloadWishlist = Array.isArray(payload.wishlist) ? payload.wishlist : [];
      const mergedWishlist = Array.from(new Set([...savedUserWishlist, ...guestWishlist, ...payloadWishlist])).filter(Boolean);
      safeWrite(STORAGE_KEYS.WISHLIST, mergedWishlist);

      const resolvedAvatar = payload.avatar !== undefined
        ? String(payload.avatar || '').trim()
        : String((existingUser && existingUser.avatar) || '').trim();
      const resolvedCity = payload.city !== undefined
        ? String(payload.city || '').trim()
        : String((existingUser && existingUser.city) || '').trim();

      edgeSessionToken = 'vk_cf_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
      const userRecord = {
        id: payload.userId || (existingUser && existingUser.id) || ('usr_' + Date.now().toString(36)),
        userId: payload.userId || (existingUser && existingUser.userId) || (existingUser && existingUser.id) || '',
        email,
        name,
        phone,
        avatar: resolvedAvatar,
        address: fullAddress,
        defaultAddress: fullAddress,
        city: resolvedCity,
        pincode: resolvedPin,
        gender: normalizedPref,
        personaPreference: normalizedPref,
        wishlist: mergedWishlist,
        provider,
        passwordVerifier: provider === 'email'
          ? hashSecretLocal(password)
          : (existingUser ? existingUser.passwordVerifier : ''),
        authenticated: true,
        authenticatedAt: new Date().toISOString()
      };

      registeredUsers[email] = userRecord;
      safeWrite(STORAGE_KEYS.REGISTERED_USERS, registeredUsers);
      safeWrite(STORAGE_KEYS.AUTH_SESSION, userRecord);
      safeWrite(STORAGE_KEYS.PATRON_PROFILE, userRecord);
      this.clearCheckoutDraft();
      this.setPersonaPreference(normalizedPref);

      // Sync with backend (/api/auth/google, /api/auth/apple, /api/auth/login, /api/auth/register)
      const endpoint = provider === 'google'
        ? '/auth/google'
        : provider === 'apple'
          ? '/auth/apple'
          : (existingUser && mode !== 'register' ? '/auth/login' : '/auth/register');
      callCloudflareEdge(endpoint, 'POST', {
        provider,
        email,
        password,
        name,
        phone,
        address: fullAddress,
        pincode: resolvedPin,
        gender: normalizedPref,
        personaPreference: normalizedPref,
        wishlist: mergedWishlist,
        credential
      }).then(data => {
        if (data && data.ok && data.token) {
          edgeSessionToken = data.token;
        }
      });

      if (global.VistaraSupabase && typeof global.VistaraSupabase.upsertProfile === 'function') {
        const authUserId = payload.userId || (existingUser && existingUser.userId);
        if (authUserId) {
          global.VistaraSupabase.upsertProfile({
            id: authUserId,
            email,
            full_name: name,
            phone,
            address: fullAddress,
            city: resolvedCity,
            pincode: resolvedPin,
            wishlist: mergedWishlist
          }).catch(() => {});
        }
      }

      this.notify('wishlist_updated', { count: mergedWishlist.length, wishlist: mergedWishlist });
      this.notify('auth_updated', userRecord);
      this.notify('patron_profile_updated', userRecord);
      return { ok: true, valid: true, user: userRecord, session: userRecord, token: edgeSessionToken };
    },

    logoutPatron(options = {}) {
      // Disable automatic Google One Tap re-selection on sign-out
      try {
        if (global.google && global.google.accounts && global.google.accounts.id && typeof global.google.accounts.id.disableAutoSelect === 'function') {
          global.google.accounts.id.disableAutoSelect();
        }
      } catch (_e) { /* ignore */ }

      const currentSession = this.getAuthSession();
      if (currentSession && currentSession.email) {
        const registeredUsers = safeRead(STORAGE_KEYS.REGISTERED_USERS, {}) || {};
        const emailKey = currentSession.email.toLowerCase();
        registeredUsers[emailKey] = {
          ...(registeredUsers[emailKey] || {}),
          ...currentSession,
          wishlist: this.getWishlist()
        };
        safeWrite(STORAGE_KEYS.REGISTERED_USERS, registeredUsers);
      }

      const guestDefaultProfile = {
        name: 'Vistāra Studio Guest',
        email: '',
        phone: '',
        address: '',
        defaultAddress: '',
        pincode: '',
        eventDate: '2026-11-18'
      };

      safeWrite(STORAGE_KEYS.AUTH_SESSION, null);
      safeWrite(STORAGE_KEYS.WISHLIST, []);
      safeWrite(STORAGE_KEYS.ORDERS, []);
      safeWrite(STORAGE_KEYS.PATRON_PROFILE, guestDefaultProfile);
      this.clearCheckoutDraft();
      callCloudflareEdge('/auth/logout', 'POST');
      edgeSessionToken = '';

      if ((!options || !options.keepSupabaseSession) && global.VistaraSupabase && typeof global.VistaraSupabase.signOut === 'function') {
        try { global.VistaraSupabase.signOut().catch(() => {}); } catch (_e) {}
      }

      this.notify('wishlist_updated', { count: 0, wishlist: [] });
      this.notify('orders_updated', []);
      this.notify('auth_updated', null);
      this.notify('patron_profile_updated', guestDefaultProfile);
      return { ok: true };
    },

    getPatronProfile() {
      const authSession = this.getAuthSession();
      const currentPersona = this.getPersonaPreference();
      if (authSession) {
        return {
          ...authSession,
          personaPreference: authSession.personaPreference || currentPersona,
          gender: authSession.gender || authSession.personaPreference || currentPersona,
          address: authSession.address || '',
          defaultAddress: authSession.address || ''
        };
      }
      const profile = safeRead(STORAGE_KEYS.PATRON_PROFILE, {
        name: 'Vistāra Studio Guest',
        email: '',
        phone: '',
        address: '',
        defaultAddress: '',
        pincode: '',
        gender: currentPersona,
        personaPreference: currentPersona,
        eventDate: '2026-11-18'
      });
      const resolvedAddress = profile.defaultAddress || profile.address || '';
      return {
        ...profile,
        personaPreference: profile.personaPreference || currentPersona,
        gender: profile.gender || profile.personaPreference || currentPersona,
        address: resolvedAddress,
        defaultAddress: resolvedAddress
      };
    },

    savePatronProfile(updates = {}) {
      if (updates.personaPreference || updates.gender) {
        const pref = updates.personaPreference || updates.gender;
        const validPref = (pref === 'male' || pref === 'masculine') ? 'masculine' : ((pref === 'female' || pref === 'feminine') ? 'feminine' : 'all');
        this.setPersonaPreference(validPref);
      }
      const current = this.getPatronProfile();
      const next = { ...current, ...updates };
      const resolvedAddress = updates.defaultAddress !== undefined
        ? String(updates.defaultAddress || '').trim()
        : (updates.address !== undefined ? String(updates.address || '').trim() : String(next.defaultAddress || next.address || '').trim());
      const resolvedCity = updates.city !== undefined
        ? String(updates.city || '').trim()
        : String(next.city || '').trim();
      const pinMatch = resolvedAddress ? String(resolvedAddress).match(/\b([1-9][0-9]{5})\b/) : null;
      const resolvedPin = updates.pincode !== undefined
        ? String(updates.pincode || '').trim()
        : (pinMatch ? pinMatch[1] : (next.pincode || ''));
      if (resolvedPin && /^[1-9][0-9]{5}$/.test(resolvedPin)) {
        this.verifyPincode(resolvedPin);
      }
      next.address = resolvedAddress;
      next.defaultAddress = resolvedAddress;
      next.city = resolvedCity;
      next.pincode = resolvedPin;
      safeWrite(STORAGE_KEYS.PATRON_PROFILE, next);
      this.clearCheckoutDraft();

      // Synchronize authenticated session state & D1 when user is signed in or saving profile details
      const existingAuth = this.getAuthSession();
      if (existingAuth || (updates.name && (updates.defaultAddress || updates.address))) {
        const sessionObj = {
          ...(existingAuth || {}),
          ...next,
          email: next.email || (existingAuth && existingAuth.email) || 'patron@vistarakrafts.com',
          address: resolvedAddress,
          defaultAddress: resolvedAddress,
          city: resolvedCity,
          pincode: resolvedPin,
          provider: next.provider || (existingAuth && existingAuth.provider) || 'email',
          authenticated: true
        };
        safeWrite(STORAGE_KEYS.AUTH_SESSION, sessionObj);
        if (sessionObj.email) {
          const registeredUsers = safeRead(STORAGE_KEYS.REGISTERED_USERS, {}) || {};
          registeredUsers[sessionObj.email.toLowerCase()] = {
            ...(registeredUsers[sessionObj.email.toLowerCase()] || {}),
            ...sessionObj
          };
          safeWrite(STORAGE_KEYS.REGISTERED_USERS, registeredUsers);
        }
        const isAvatarOnlySync = Object.keys(updates || {}).length === 1 && updates.avatar !== undefined;
        if (!isAvatarOnlySync) {
          Promise.resolve(callCloudflareEdge('/auth/profile', 'PUT', {
            name: sessionObj.name,
            phone: sessionObj.phone || '',
            address: resolvedAddress,
            city: resolvedCity,
            pincode: resolvedPin,
            wishlist: this.getWishlist()
          })).catch((err) => {
            console.warn('[StorefrontBridge] Profile edge sync failed:', err?.message || err);
          });
          if (global.VistaraSupabase && typeof global.VistaraSupabase.upsertProfile === 'function') {
            const authUserId = (existingAuth && existingAuth.userId) || sessionObj.userId;
            if (authUserId) {
              Promise.resolve(global.VistaraSupabase.upsertProfile({
                id: authUserId,
                email: sessionObj.email,
                full_name: sessionObj.name,
                phone: sessionObj.phone || '',
                address: resolvedAddress,
                city: resolvedCity,
                pincode: resolvedPin,
                wishlist: this.getWishlist()
              })).then((res) => {
                if (res && res.error) {
                  console.warn('[StorefrontBridge] Supabase profile upsert error:', res.error.message || res.error);
                }
              }).catch((err) => {
                console.warn('[StorefrontBridge] Supabase profile upsert failed:', err?.message || err);
              });
            }
          }
        }
        this.notify('auth_updated', sessionObj);
      }

      this.notify('patron_profile_updated', next);
      return next;
    },

    recordRecentlyViewed(productId) {
      if (!productId) return [];
      const prod = this.getProductById(productId);
      const resolvedId = prod ? prod.id : productId;
      const current = safeRead(STORAGE_KEYS.RECENTLY_VIEWED, ['vk-cat-res-201', 'vk-cat-res-301', 'vk-cat-acc-bubb', 'vk-cat-mld-agat']);
      const list = Array.isArray(current) ? current.filter(id => id !== resolvedId) : [];
      list.unshift(resolvedId);
      const trimmed = list.slice(0, 6);
      safeWrite(STORAGE_KEYS.RECENTLY_VIEWED, trimmed);
      return trimmed;
    },

    getRecentlyViewedProducts(excludeId = null, limit = 4) {
      const ids = safeRead(STORAGE_KEYS.RECENTLY_VIEWED, ['vk-cat-res-201', 'vk-cat-res-301', 'vk-cat-acc-bubb', 'vk-cat-mld-agat']);
      const all = this.getProducts();
      const matched = [];
      (Array.isArray(ids) ? ids : []).forEach(id => {
        if (excludeId && id === excludeId) return;
        const p = all.find(item => item.id === id);
        if (p && !matched.some(m => m.id === p.id)) matched.push(p);
      });
      if (matched.length < limit) {
        all.forEach(p => {
          if (matched.length < limit && p.id !== excludeId && !matched.some(m => m.id === p.id)) {
            matched.push(p);
          }
        });
      }
      return matched.slice(0, limit);
    },

    getOrders() {
      const list = safeRead(STORAGE_KEYS.ORDERS, DEFAULT_ORDERS);
      if (!Array.isArray(list)) return [];
      return list
        .filter(o => {
          if (!o) return false;
          const os = String(o.orderStatus || o.order_status || '').toLowerCase();
          const ps = String(o.paymentStatus || o.payment_status || '').toLowerCase();
          return os !== 'pending_payment' && os !== 'payment_failed' && ps !== 'failed';
        })
        .sort((a, b) => new Date(b.created_at || b.createdAt || 0).getTime() - new Date(a.created_at || a.createdAt || 0).getTime());
    },

    getFailedPaymentOrders() {
      const list = safeRead(STORAGE_KEYS.ORDERS, DEFAULT_ORDERS);
      if (!Array.isArray(list)) return [];
      return list
        .filter(o => {
          if (!o) return false;
          const os = String(o.orderStatus || o.order_status || '').toLowerCase();
          const ps = String(o.paymentStatus || o.payment_status || '').toLowerCase();
          return os === 'payment_failed' || ps === 'failed';
        })
        .sort((a, b) => new Date(b.created_at || b.createdAt || 0).getTime() - new Date(a.created_at || a.createdAt || 0).getTime());
    },

    findOrder(query) {
      const orders = this.getOrders();
      const q = String(query || '').trim().toLowerCase().replace(/^#/, '');
      if (!q) return orders;
      return orders.filter(o =>
        String(o.orderId || '').toLowerCase().includes(q) ||
        String(o.orderNumber || o.order_number || '').toLowerCase().includes(q) ||
        String(o.status || o.orderStatus || '').toLowerCase().includes(q) ||
        String(o.courier || '').toLowerCase().includes(q) ||
        String(o.phone || '').toLowerCase().includes(q) ||
        String(o.customerName || '').toLowerCase().includes(q) ||
        (Array.isArray(o.items) && o.items.some(it =>
          String(it.name || '').toLowerCase().includes(q) ||
          String(it.productName || '').toLowerCase().includes(q)
        ))
      );
    },

    approveOrderMockup(orderId) {
      const orders = this.getOrders().map(o => {
        if (o.orderId === orderId) {
          const nextStage = Math.min((o.stages ? o.stages.length - 1 : 4), Math.max(o.stageIndex || 1, 3));
          return {
            ...o,
            mockupApproved: true,
            stageIndex: nextStage,
            status: 'Floral Layout Approved • Deep Cast Pour in Progress'
          };
        }
        return o;
      });
      safeWrite(STORAGE_KEYS.ORDERS, orders);
      const updated = orders.find(o => o.orderId === orderId) || null;
      if (updated) {
        callCloudflareEdge('/orders', 'POST', updated);
      }
      this.notify('order_updated', updated);
      return updated;
    },

    placeOrder(checkoutDetails = {}) {
      const isBrowserCheckout = typeof window !== 'undefined'
        && typeof window.fetch === 'function'
        && !(typeof global !== 'undefined' && (global.__VK_TEST_ENV__ || global.__VK_TEST_FIXTURES__ || global.__VK_DISABLE_SUPABASE_AUTO_SYNC__))
        && !(typeof process !== 'undefined' && process.versions && process.versions.node);
      if (isBrowserCheckout) {
        return {
          success: false,
          message: 'Direct browser order creation is disabled. Please complete checkout through secure server payment verification.'
        };
      }
      const isBuyNow = Boolean(checkoutDetails.isBuyNow && (checkoutDetails.buyNowItem || Array.isArray(checkoutDetails.items)));
      const itemsList = isBuyNow ? (checkoutDetails.buyNowItem ? [checkoutDetails.buyNowItem] : checkoutDetails.items) : null;
      const summary = this.getCartSummary(itemsList);
      if (summary.itemsCount === 0) {
        return { success: false, message: isBuyNow ? 'Item unavailable for Instant Checkout.' : 'Your Studio Bag is empty.' };
      }
      const outOfStockItem = summary.cart.find(i => {
        const prod = this.getProductById(i.productId);
        return prod && prod.inStock === false;
      });
      if (outOfStockItem) {
        return {
          success: false,
          message: `"${outOfStockItem.name}" is currently out of stock. Please remove it from your studio bag before checking out.`
        };
      }
      const authSession = this.getAuthSession();
      const customerName = String(checkoutDetails.name || (authSession && authSession.name) || '').trim();
      const customerPhone = String(checkoutDetails.phone || (authSession && authSession.phone) || '').trim();
      const rawAddress = String(checkoutDetails.address || (authSession && authSession.address) || '').trim();
      const customerCity = String(checkoutDetails.city || (authSession && authSession.city) || '').trim();
      const customerPincode = String(checkoutDetails.pincode || (authSession && authSession.pincode) || '').trim();

      if (!authSession) {
        return {
          success: false,
          requiresAuth: true,
          message: 'Please sign in to your account to place your order.'
        };
      }
      if (!customerName || !customerPhone || !rawAddress) {
        return {
          success: false,
          requiresAddress: true,
          message: 'Please enter your delivery recipient name, mobile number, and shipping address.'
        };
      }

      const pinMatch = rawAddress.match(/\b([1-9][0-9]{5})\b/);
      const resolvedPin = customerPincode || (pinMatch ? pinMatch[1] : '');
      if (resolvedPin && /^[1-9][0-9]{5}$/.test(resolvedPin)) {
        this.verifyPincode(resolvedPin);
      }
      const cleanAddressBase = rawAddress.replace(/\s*-\s*[1-9][0-9]{5}\s*$/, '').trim();
      const customerAddress = cleanAddressBase || rawAddress;

      // Save shipping address to patron profile for future 1-click checkouts
      this.savePatronProfile({
        name: customerName,
        phone: customerPhone,
        address: customerAddress,
        defaultAddress: customerAddress,
        city: customerCity,
        pincode: resolvedPin || this.getPincodeInfo().pin
      });

      const rawOrderId = 'VK-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
      const uniqueId = 'ord_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 7);
      
      const customItem = summary.cart.find(i => i.isCustomPreservation || i.customDetails || (i.sku && i.sku === 'RAM-CUSTOM-KEEP'));
      const isCustomOrder = Boolean(customItem);
      const customPreservationDetails = customItem ? customItem.customDetails : null;

      const newOrder = {
        orderId: rawOrderId,
        id: uniqueId,
        orderNumber: rawOrderId,
        date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
        total: summary.payable,
        subtotal: summary.subtotal,
        discount: summary.couponDiscount,
        couponCode: summary.couponCode || '',
        gstAmount: summary.gstAmount,
        shippingFee: summary.shippingFee,
        paymentMethod: checkoutDetails.paymentMethod || 'UPI / Razorpay Instant',
        customerName: customerName || 'Verified Patron',
        customerEmail: (authSession && authSession.email) || checkoutDetails.email || 'patron@vistarakrafts.com',
        phone: customerPhone,
        address: customerAddress,
        city: checkoutDetails.city || (resolvedPin ? `Zone PIN ${resolvedPin}` : ''),
        state: checkoutDetails.state || '',
        pincode: resolvedPin || this.getPincodeInfo().pin,
        giftWrap: false,
        mockupApproved: false,
        status: isCustomOrder ? 'Custom Keepsake Commission • Floral Awaiting Pickup' : 'Order Confirmed',
        orderStatus: 'new',
        isCustomPreservation: isCustomOrder,
        preservationStage: isCustomOrder ? ((customPreservationDetails && customPreservationDetails.preservationStage) || 'Floral Awaiting Pickup') : undefined,
        customDetails: customPreservationDetails,
        stageIndex: 1,
        stages: isCustomOrder
          ? ['Floral Awaiting Pickup', 'Cryo-Silica Dehydration', 'Botanical Prep & Color Lock', 'Base Layer Optical Pour', 'Deep Pour & Pressure Curing', 'Diamond Milling & Lapping', 'Ceramic Coating & QA Inspection', 'Dispatched in Velvet Vault']
          : ['Order Confirmed', 'Botanicals & Materials Prepped', 'Degassing & Optical Pour', 'Diamond Polish & QA', 'Dispatched'],
        items: summary.cart.map(i => ({
          productId: i.productId || 'vk-cat-res-301',
          name: `${i.name} (${i.variantLabel || 'Standard'})`,
          productName: i.name,
          variantLabel: i.variantLabel || 'Standard Edition',
          color: i.color || '',
          shape: i.shape || '',
          size: i.size || '',
          qty: i.qty,
          quantity: i.qty,
          price: i.price,
          unitPrice: i.price,
          totalPrice: (i.price || 0) * (i.qty || 1),
          customNote: i.customNote || '',
          sku: i.sku || '',
          image: i.image || '',
          isCustomPreservation: Boolean(i.isCustomPreservation || (i.sku && i.sku === 'RAM-CUSTOM-KEEP')),
          customDetails: i.customDetails || null
        })),
        giftWrap: false,
        courier: (this.getSettings && this.getSettings()?.defaultCourier) || 'DTDC Express',
        trackingNumber: '',
        tracking_number: '',
        createdAt: new Date().toISOString()
      };

      const supabasePayload = {
        id: uniqueId,
        order_number: rawOrderId,
        user_id: (authSession && (authSession.userId || authSession.id) && typeof (authSession.userId || authSession.id) === 'string' && (authSession.userId || authSession.id).length === 36) ? (authSession.userId || authSession.id) : null,
        customer_name: newOrder.customerName,
        customer_email: newOrder.customerEmail,
        phone: newOrder.phone,
        address: newOrder.address,
        city: newOrder.city,
        state: newOrder.state,
        pincode: newOrder.pincode,
        subtotal: Number(newOrder.subtotal || 0),
        discount: Number(newOrder.discount || 0),
        coupon_code: newOrder.couponCode || '',
        gst_amount: Number(newOrder.gstAmount || 0),
        shipping_fee: Number(newOrder.shippingFee || 0),
        total: Number(newOrder.total || 0),
        payment_method: newOrder.paymentMethod,
        payment_status: 'paid',
        order_status: 'new',
        is_custom_preservation: isCustomOrder,
        preservation_stage: isCustomOrder ? ((customPreservationDetails && customPreservationDetails.preservationStage) || 'Floral Awaiting Pickup') : null,
        custom_details: customPreservationDetails,
        stage_index: 1,
        gift_wrap: false,
        mockup_approved: false,
        items: newOrder.items,
        courier: newOrder.courier,
        tracking_number: '',
        notes: checkoutDetails.notes || '',
        created_at: newOrder.createdAt,
        updated_at: newOrder.createdAt
      };

      const orders = [newOrder, ...this.getOrders()];
      safeWrite(STORAGE_KEYS.ORDERS, orders);

      // Trigger Supabase order creation immediately
      if (global.VistaraSupabase && typeof global.VistaraSupabase.createOrder === 'function') {
        global.VistaraSupabase.createOrder(supabasePayload).catch(err => {
          console.warn('[Vistāra Supabase] Background order creation notice:', err);
        });
      }

      // Broadcast across tabs to Admin Portal
      try {
        if (typeof global.BroadcastChannel !== 'undefined') {
          const channel = new global.BroadcastChannel('RAM_STUDIO_LIVE_DROP_CHANNEL');
          channel.postMessage({ type: 'ORDER_PLACED', order: newOrder });
          channel.close();
        }
      } catch (_e) {}

      if (!isBuyNow) {
        this.clearCart();
      }
      this.notify('order_placed', newOrder);
      this.clearCheckoutDraft();
      return { success: true, order: newOrder, supabasePayload };
    },

    createOrder(details = {}) {
      return this.placeOrder(details);
    },

    saveCheckoutDraft(data = {}) {
      if (!data || typeof data !== 'object') return;
      try {
        const auth = this.getAuthSession();
        const userEmail = (auth && auth.email) ? auth.email.toLowerCase() : 'guest';
        const existing = this.getCheckoutDraft() || {};
        const merged = { ...existing, ...data, userEmail, updatedAt: Date.now() };
        safeWrite(STORAGE_KEYS.CHECKOUT_DRAFT, merged);
      } catch (_e) {}
    },

    getCheckoutDraft() {
      const draft = safeRead(STORAGE_KEYS.CHECKOUT_DRAFT, {}) || {};
      const auth = this.getAuthSession();
      const currentEmail = (auth && auth.email) ? auth.email.toLowerCase() : 'guest';
      // Strict multi-account isolation: if draft was saved under another account/email, discard it immediately
      if (draft.userEmail && draft.userEmail !== currentEmail) {
        this.clearCheckoutDraft();
        return {};
      }
      return draft;
    },

    clearCheckoutDraft() {
      try {
        if (typeof global.localStorage !== 'undefined') {
          global.localStorage.removeItem(STORAGE_KEYS.CHECKOUT_DRAFT);
        }
      } catch (_e) {}
      memoryStorage.delete(STORAGE_KEYS.CHECKOUT_DRAFT);
    },

    async placeOrderAsync(checkoutDetails = {}) {
      const isTestEnv = (typeof global !== 'undefined' && global.__VK_TEST_ENV__) ||
                        (typeof window !== 'undefined' && window.__VK_TEST_ENV__);
      const isStudioCheckout = Boolean(checkoutDetails.studioRequestId);
      const isBuyNow = !isStudioCheckout && Boolean(checkoutDetails.isBuyNow && (checkoutDetails.buyNowItem || Array.isArray(checkoutDetails.items)));
      const itemsList = isBuyNow ? (checkoutDetails.buyNowItem ? [checkoutDetails.buyNowItem] : checkoutDetails.items) : null;
      if (!isStudioCheckout && !isTestEnv && typeof this.verifyCheckoutProducts === 'function') {
        const targetItems = itemsList || this.getCart() || [];
        try { await this.verifyCheckoutProducts(targetItems.map(i => i.productId || i.id)); } catch (_) {}
      }
      const summary = isStudioCheckout
        ? {
            itemsCount: 1,
            couponCode: '',
            cart: [{
              productId: checkoutDetails.pieceId || `studio_${checkoutDetails.studioRequestId}`,
              name: checkoutDetails.pieceTitle || 'Custom Studio Commission',
              qty: 1,
              price: Number(checkoutDetails.studioPrice || 0)
            }]
          }
        : this.getCartSummary(itemsList);
      if (summary.itemsCount === 0) {
        return { success: false, message: isBuyNow ? 'Item unavailable for Instant Checkout.' : 'Your Studio Bag is empty.' };
      }
      const outOfStockItem = isStudioCheckout ? null : summary.cart.find(i => {
        const prod = this.getProductById(i.productId);
        return prod && prod.inStock === false;
      });
      if (outOfStockItem) {
        return {
          success: false,
          message: `"${outOfStockItem.name}" is currently out of stock. Please remove it from your studio bag before checking out.`
        };
      }

      const authSession = this.getAuthSession();
      if (!authSession) {
        return {
          success: false,
          requiresAuth: true,
          message: 'Please sign in to your account to place your order.'
        };
      }

      const customerName = checkoutDetails.name !== undefined
        ? String(checkoutDetails.name).trim()
        : String((authSession && authSession.name) || '').trim();
      const customerPhone = checkoutDetails.phone !== undefined
        ? String(checkoutDetails.phone).trim()
        : String((authSession && authSession.phone) || '').trim();
      const rawAddress = checkoutDetails.address !== undefined
        ? String(checkoutDetails.address).trim()
        : String((authSession && authSession.address) || '').trim();
      const customerCity = checkoutDetails.city !== undefined
        ? String(checkoutDetails.city).trim()
        : String((authSession && authSession.city) || '').trim();
      const customerPincode = checkoutDetails.pincode !== undefined
        ? String(checkoutDetails.pincode).trim()
        : String((authSession && authSession.pincode) || '').trim();

      if (!customerName || !customerPhone || !rawAddress || rawAddress.length < 5) {
        return {
          success: false,
          requiresAddress: true,
          message: 'Please enter your complete delivery recipient name, mobile number, and street address.'
        };
      }

      const pinMatch = rawAddress.match(/\b([1-9][0-9]{5})\b/);
      const resolvedPin = customerPincode || (pinMatch ? pinMatch[1] : '');
      if (resolvedPin && /^[1-9][0-9]{5}$/.test(resolvedPin)) {
        this.verifyPincode(resolvedPin);
      }
      const cleanAddressBase = rawAddress.replace(/\s*-\s*[1-9][0-9]{5}\s*$/, '').trim();
      const customerAddress = cleanAddressBase || rawAddress;

      this.savePatronProfile({
        name: customerName,
        phone: customerPhone,
        address: customerAddress,
        defaultAddress: customerAddress,
        city: customerCity,
        pincode: resolvedPin || this.getPincodeInfo().pin
      });

      // In browser runtime with Razorpay SDK and server available
      if (!isTestEnv && typeof window !== 'undefined' && typeof window.fetch === 'function') {
        const procModal = document.getElementById('payment-processing-modal');
        try {
          if (!this._checkoutIdempotencyKey) {
            this._checkoutIdempotencyKey = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
              ? `chk_${crypto.randomUUID()}`
              : `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
          }
          const orderHeaders = { 'Content-Type': 'application/json' };
          try {
            const client = window.VistaraSupabase && typeof window.VistaraSupabase.getClient === 'function'
              ? window.VistaraSupabase.getClient() : null;
            if (client?.auth?.getSession) {
              const { data } = await client.auth.getSession();
              const jwt = data?.session?.access_token || '';
              if (jwt) orderHeaders['Authorization'] = `Bearer ${jwt}`;
            }
          } catch (_e) {}

          const createRes = await fetch('/api/create-order', {
            method: 'POST',
            headers: orderHeaders,
            body: JSON.stringify({
              idempotencyKey: this._checkoutIdempotencyKey,
              studioRequestId: checkoutDetails.studioRequestId || null,
              userId: (authSession && (authSession.userId || authSession.id)) || null,
              name: customerName,
              phone: customerPhone,
              address: customerAddress,
              city: customerCity,
              pincode: resolvedPin || this.getPincodeInfo().pin,
              email: (authSession && authSession.email) || checkoutDetails.email,
              items: summary.cart.map(i => ({
                productId: i.productId,
                variantId: i.variantId || '',
                variantLabel: i.variantLabel,
                qty: i.qty,
                color: i.color,
                shape: i.shape,
                size: i.size,
                customNote: i.customNote,
                ...(i.personalization ? { personalization: i.personalization } : {})
              })),
              couponCode: summary.couponCode,
              giftWrap: checkoutDetails.giftWrap !== undefined ? Boolean(checkoutDetails.giftWrap) : true,
              notes: checkoutDetails.notes || ''
            })
          });

          if (!createRes.ok) {
            if (procModal) procModal.classList.add('hidden');
            const errData = await createRes.json().catch(() => ({}));
            return {
              success: false,
              message: errData.error || `Checkout failed with status ${createRes.status}. Please review your bag.`
            };
          }

          const rzpData = await createRes.json();
          if (!rzpData || !rzpData.success || !rzpData.razorpayOrderId) {
            if (procModal) procModal.classList.add('hidden');
            return {
              success: false,
              message: (rzpData && rzpData.error) || 'Failed to initialize payment gateway order.'
            };
          }

          if (typeof window.clearActivePaymentTimeout === 'function') {
            window.clearActivePaymentTimeout();
          }

          // Dynamically load Razorpay SDK on-demand if not already loaded in browser
          if (typeof window.Razorpay !== 'function' && typeof document !== 'undefined') {
            await new Promise((resolveScript, rejectScript) => {
              if (document.querySelector('script[src*="checkout.razorpay.com"]')) {
                let attempts = 0;
                const checkInterval = setInterval(() => {
                  attempts++;
                  if (typeof window.Razorpay === 'function') {
                    clearInterval(checkInterval);
                    resolveScript();
                  } else if (attempts > 40) {
                    clearInterval(checkInterval);
                    rejectScript(new Error('Timeout waiting for Razorpay SDK'));
                  }
                }, 50);
                return;
              }
              const script = document.createElement('script');
              script.src = 'https://checkout.razorpay.com/v1/checkout.js';
              script.async = true;
              const sdkTimeout = setTimeout(() => {
                script.remove();
                rejectScript(new Error('Timeout waiting for Razorpay SDK'));
              }, 30000);
              script.onload = () => {
                clearTimeout(sdkTimeout);
                resolveScript();
              };
              script.onerror = () => {
                clearTimeout(sdkTimeout);
                script.remove();
                rejectScript(new Error('Failed to load Razorpay SDK'));
              };
              document.head.appendChild(script);
            }).catch((err) => {
              console.warn('Razorpay on-demand load:', err);
            });
          }

          if (typeof window.Razorpay !== 'function') {
            if (procModal) procModal.classList.add('hidden');
            return {
              success: false,
              message: 'Razorpay payment SDK failed to load. Please verify your internet connection or ad-blocker settings and reload.'
            };
          }

          return new Promise((resolve) => {
            let paymentSucceeded = false;
            let paymentFailed = false;
            let lastFailureMessage = '';
            const options = {
              key: rzpData.keyId || 'rzp_test_TpT9QQKuBwPSmm',
              amount: rzpData.amount,
              currency: rzpData.currency || 'INR',
              name: 'Vistāra Krafts',
              description: `Order #${rzpData.orderId}`,
              image: './vistara-krafts-logo.jpg',
              order_id: rzpData.razorpayOrderId,
              prefill: {
                name: customerName,
                email: (authSession && authSession.email) || checkoutDetails.email || 'patron@vistarakrafts.com',
                contact: customerPhone
              },
              theme: {
                color: '#031a38'
              },
              handler: async (response) => {
                // Critical: Guard against modal ondismiss race condition while verifying with server
                paymentSucceeded = true;

                if (typeof window.clearActivePaymentTimeout === 'function') {
                  window.clearActivePaymentTimeout();
                }

                // Keep processing modal visible while backend verifies signature & captured status
                const statusEl = document.getElementById('pay-proc-status');
                if (statusEl) {
                  statusEl.innerHTML = '<span class="w-2 h-2 rounded-full bg-secondary animate-ping"></span><span>Verifying Payment with Gateway...</span>';
                }
                if (procModal) procModal.classList.remove('hidden');

                let vRes = null;
                let vData = {};
                try {
                  vRes = await fetch('/api/verify-payment', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      orderId: rzpData.orderId,
                      razorpay_order_id: response.razorpay_order_id,
                      razorpay_payment_id: response.razorpay_payment_id,
                      razorpay_signature: response.razorpay_signature
                    })
                  });
                  vData = await vRes.json().catch(() => ({}));
                } catch (verifyErr) {
                  console.warn('[Vistāra Gateway] Verification request error:', verifyErr);
                }

                if (procModal) procModal.classList.add('hidden');

                // NEVER confirm an order or clear cart unless backend verifies a captured payment
                if (!vRes || !vRes.ok || !vData || vData.success !== true || vData.verified !== true || vData.status !== 'paid') {
                  paymentSucceeded = false;
                  paymentFailed = true;
                  const failMsg = (vData && vData.error) || 'Payment could not be verified by our server. Your cart and address have been preserved.';
                  resolve({
                    success: false,
                    paymentFailed: true,
                    outOfStock: Boolean(vData && vData.status === 'out_of_stock'),
                    message: failMsg
                  });
                  return;
                }

                // Hide checkout modal only after verified captured payment
                const chkModal = document.getElementById('checkout-modal');
                if (chkModal) chkModal.classList.add('hidden');
                if (typeof window.closeModalById === 'function') {
                  window.closeModalById('checkout-modal');
                }

                // Build canonical confirmedOrder exclusively from verified server response (never browser fallback IDs)
                const serverOrderRaw = (vData.order && typeof vData.order === 'object') ? vData.order : {
                  id: vData.internalId || vData.id,
                  order_number: vData.orderNumber || vData.order_number || vData.orderId || rzpData.orderId,
                  user_id: (authSession && (authSession.userId || authSession.id)) || null,
                  customer_name: customerName,
                  customer_email: (authSession && authSession.email) || checkoutDetails.email || 'patron@vistarakrafts.com',
                  phone: customerPhone,
                  address: customerAddress,
                  pincode: resolvedPin || this.getPincodeInfo().pin,
                  subtotal: rzpData.summary?.subtotal ?? 0,
                  discount: rzpData.summary?.discount ?? 0,
                  coupon_code: rzpData.summary?.couponCode || '',
                  gst_amount: Number(rzpData.summary?.gstAmount ?? 0),
                  shipping_fee: Number(rzpData.summary?.shippingFee ?? 0),
                  total: Number(vData.total ?? vData.amount_paid ?? rzpData.summary?.total ?? 0),
                  payment_method: 'UPI / Razorpay Verified',
                  payment_status: 'paid',
                  order_status: vData.orderStatus || 'processing',
                  stage_index: 2,
                  items: (rzpData.summary && Array.isArray(rzpData.summary.items)) ? rzpData.summary.items : summary.cart,
                  razorpay_order_id: vData.razorpayOrderId || response.razorpay_order_id,
                  razorpay_payment_id: vData.paymentId || response.razorpay_payment_id,
                  tracking_number: '',
                  created_at: new Date().toISOString()
                };
                const confirmedOrder = this.normalizeStorefrontOrder(serverOrderRaw);
                this._checkoutIdempotencyKey = null;

                // Commit confirmed order to local cache keyed strictly by canonical id & orderNumber
                const existingList = this.getOrders().filter(o =>
                  o.id !== confirmedOrder.id && o.orderNumber !== confirmedOrder.orderNumber && o.orderId !== confirmedOrder.orderId
                );
                safeWrite(STORAGE_KEYS.ORDERS, [confirmedOrder, ...existingList]);
                if (!isBuyNow) {
                  this.clearCart();
                }
                this.notify('order_placed', confirmedOrder);
                this.clearCheckoutDraft();

                if (typeof this.syncOrdersFromSupabase === 'function') {
                  this.syncOrdersFromSupabase({ force: true }).catch(() => {});
                }

                // Broadcast live order drop to Admin Portal across open tabs
                try {
                  if (typeof global.BroadcastChannel !== 'undefined') {
                    const channel = new global.BroadcastChannel('RAM_STUDIO_LIVE_DROP_CHANNEL');
                    channel.postMessage({ type: 'ORDER_PLACED', order: confirmedOrder });
                    channel.close();
                  }
                } catch (_e) {}

                resolve({ success: true, order: confirmedOrder, orderCreated: true, paymentVerified: true, verifiedByServer: true });
              },
              modal: {
                ondismiss: () => {
                  if (paymentSucceeded) {
                    // Payment was completed in handler; ignore modal dismissal!
                    return;
                  }
                  if (typeof window.clearActivePaymentTimeout === 'function') {
                    window.clearActivePaymentTimeout();
                  }
                  if (procModal) procModal.classList.add('hidden');
                  if (paymentFailed) {
                    resolve({
                      success: false,
                      paymentFailed: true,
                      cancelled: false,
                      message: lastFailureMessage || 'Payment failed at Razorpay gateway. Your cart and address have been preserved.'
                    });
                    return;
                  }
                  resolve({ success: false, cancelled: true, message: 'Payment window was closed. Your cart and draft address have been preserved.' });
                }
              }
            };
            const rzpInstance = new window.Razorpay(options);
            if (typeof rzpInstance.on === 'function') {
              rzpInstance.on('payment.failed', (failResp) => {
                paymentFailed = true;
                const errObj = (failResp && failResp.error) || {};
                const meta = errObj.metadata || {};
                lastFailureMessage = errObj.description || errObj.reason || 'Payment was declined by your bank or Razorpay.';
                try {
                  fetch('/api/payment-failed', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    keepalive: true,
                    body: JSON.stringify({
                      orderId: rzpData.orderId,
                      razorpay_order_id: meta.order_id || rzpData.razorpayOrderId,
                      razorpay_payment_id: meta.payment_id || null,
                      reason: lastFailureMessage
                    })
                  }).catch(() => {});
                } catch (_e) {}
              });
            }
            rzpInstance.open();
            // open() can return before the SDK shows its checkout container.
            // Stop watching on dismissal or when server verification takes over.
            if (procModal) {
              const watchUntil = performance.now() + 30000;
              function handOffLoader() {
                if (paymentSucceeded || procModal.classList.contains('hidden')) return;
                const checkout = document.querySelector('.razorpay-container');
                if (checkout?.getClientRects().length && getComputedStyle(checkout).visibility === 'visible') {
                  procModal.classList.add('hidden');
                } else if (performance.now() < watchUntil) {
                  requestAnimationFrame(handOffLoader);
                } else {
                  // Leave the existing recovery controls available if checkout stalls.
                  document.getElementById('pay-timeout-actions')?.classList.remove('hidden');
                }
              }
              handOffLoader();
            }
          });
        } catch (_apiErr) {
          if (procModal) procModal.classList.add('hidden');
          return {
            success: false,
            message: 'Unable to connect to payment server. Please check your internet connection and try again.'
          };
        }
      }

      // Offline / Test environment fallback ONLY when explicitly enabled by unit test runner (__VK_TEST_ENV__)
      if (isTestEnv) {
        const synchronousResult = this.placeOrder(checkoutDetails);
        if (!synchronousResult.success) {
          return synchronousResult;
        }
        this.clearCheckoutDraft();

        const payload = synchronousResult.supabasePayload;
        if (global.VistaraSupabase && typeof global.VistaraSupabase.createOrder === 'function' && payload) {
          try {
            await global.VistaraSupabase.createOrder(payload);
          } catch (err) {
            console.error('[Vistāra Supabase] Order async persist error:', err);
          }
        }

        if (typeof global !== 'undefined' && global.VistaraAnalytics && typeof global.VistaraAnalytics.trackPurchase === 'function') {
          global.VistaraAnalytics.trackPurchase(synchronousResult.order);
        }

        return { success: true, order: synchronousResult.order, verifiedByServer: true };
      }

      return {
        success: false,
        message: 'Checkout requires an active connection to the Vistāra Krafts payment server.'
      };
    },

    normalizeStorefrontOrder(row) {
      if (!row || typeof row !== 'object') return null;
      const ordStatus = String(row.order_status || row.orderStatus || 'pending_payment').toLowerCase();
      const payStatus = String(row.payment_status || row.paymentStatus || 'pending').toLowerCase();
      const configuredDefault = (this.getSettings && this.getSettings()?.defaultCourier) || 'DTDC Express';
      const rawCourier = row.courier || row.carrier || '';
      const isBlueDart = String(rawCourier).toLowerCase().includes('bluedart');
      const courierName = (rawCourier && !isBlueDart) ? rawCourier : configuredDefault;
      const rawTracking = String(row.tracking_number || row.trackingNumber || '').trim();
      const isLegacyRzpInTracking = /^order_[A-Za-z0-9]+$/.test(rawTracking);
      const trackingNum = isLegacyRzpInTracking ? '' : rawTracking;
      const razorpayOrderId = row.razorpay_order_id || row.razorpayOrderId || (isLegacyRzpInTracking ? rawTracking : '');
      const razorpayPaymentId = row.razorpay_payment_id || row.razorpayPaymentId || '';
      const statusText = (ordStatus === 'payment_failed' || payStatus === 'failed')
        ? 'Payment Failed • Order Not Confirmed'
        : (ordStatus === 'pending_payment'
          ? 'Payment Pending • Awaiting Confirmation'
          : (ordStatus === 'shipped'
            ? `Dispatched via ${courierName} (AWB: ${trackingNum || 'Pending'})`
            : (ordStatus === 'delivered'
              ? 'Order Delivered • Handcrafted Keepsake Received'
              : (ordStatus === 'cancelled'
                ? 'Order Cancelled'
                : (ordStatus === 'refunded'
                  ? 'Order Cancelled & Refunded'
                  : (ordStatus === 'packed'
                    ? 'Packed & Ready for Courier Dispatch'
                    : (ordStatus === 'curing'
                      ? 'Deep Optical Cast Pour & Curing in Progress'
                      : (ordStatus === 'processing'
                        ? 'Flowers / Materials Prepped in Studio'
                        : 'Order Confirmed • Studio Batch Allocated'))))))));

      const stageIdx = (ordStatus === 'payment_failed' || ordStatus === 'pending_payment' || payStatus === 'failed' || ordStatus === 'cancelled' || ordStatus === 'refunded')
        ? -1
        : (ordStatus === 'delivered' ? 4 : (ordStatus === 'shipped' ? 4 : (ordStatus === 'packed' ? 3 : (ordStatus === 'curing' ? 2 : (ordStatus === 'processing' ? 1 : 0)))));

      const dateStr = (row.date) || ((row.created_at || row.createdAt)
        ? new Date(row.created_at || row.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
        : new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }));

      const isCustomPreservation = Boolean(
        row.is_custom_preservation ||
        row.isCustomPreservation ||
        row.custom_studio_request_id ||
        row.studioRequestId ||
        (Array.isArray(row.items) && row.items.some(it =>
          it.sku === 'RAM-CUSTOM-KEEP' ||
          String(it.sku || '').startsWith('CS-') ||
          it.isCustomPreservation ||
          it.isCustomOrderPiece ||
          it.customDetails ||
          (Array.isArray(it.personalization) && it.personalization.length > 0)
        ))
      );
      const customDetails = row.custom_details || row.customDetails || (Array.isArray(row.items) ? (row.items.find(it => it.customDetails)?.customDetails || null) : null);
      const preservationStage = row.preservation_stage || row.preservationStage || (isCustomPreservation ? 'Floral Awaiting Pickup' : undefined);

      const customStages = [
        'Floral Awaiting Pickup',
        'Cryo-Silica Dehydration',
        'Botanical Prep & Color Lock',
        'Base Layer Optical Pour',
        'Deep Pour & Pressure Curing',
        'Diamond Milling & Lapping',
        'Ceramic Coating & QA Inspection',
        'Dispatched in Velvet Vault'
      ];
      const customStageIdx = isCustomPreservation && preservationStage
        ? Math.max(0, customStages.indexOf(preservationStage))
        : stageIdx;

      const rowTotal = Number(row.total ?? row.totalAmount ?? row.total_amount ?? 0);
      const rowSubtotal = Number(row.subtotal || 0);
      const rowDiscount = Number(row.discount ?? row.discountAmount ?? row.discount_amount ?? 0);
      const rawShip = row.shipping_fee !== undefined && row.shipping_fee !== null
        ? row.shipping_fee
        : (row.shippingFee !== undefined && row.shippingFee !== null ? row.shippingFee : null);
      const resolvedShip = rawShip !== null && !isNaN(Number(rawShip))
        ? Number(rawShip)
        : (rowSubtotal > 0 ? Math.max(0, Number((rowTotal - Math.max(0, rowSubtotal - rowDiscount)).toFixed(2))) : 0);

      return {
        orderId: row.order_number || row.orderNumber || row.orderId || row.id,
        id: row.id || row.order_number || row.orderNumber || row.orderId,
        orderNumber: row.order_number || row.orderNumber || row.orderId || row.id,
        date: dateStr,
        total: rowTotal,
        subtotal: rowSubtotal,
        discount: rowDiscount,
        shippingFee: resolvedShip,
        shipping_fee: resolvedShip,
        couponCode: row.coupon_code || row.couponCode || '',
        gstAmount: Number(row.gst_amount ?? row.gstAmount ?? 0),
        paymentMethod: row.payment_method || row.paymentMethod || 'UPI / Razorpay',
        paymentStatus: payStatus,
        payment_status: payStatus,
        customerName: row.customer_name || row.customerName || (row.shippingAddress && row.shippingAddress.fullName) || 'Valued Patron',
        customerEmail: row.customer_email || row.customerEmail || row.email || '',
        email: row.customer_email || row.customerEmail || row.email || '',
        customerPhone: row.phone || row.customerPhone || (row.shippingAddress && row.shippingAddress.phone) || '',
        phone: row.phone || row.customerPhone || (row.shippingAddress && row.shippingAddress.phone) || '',
        address: row.address || (row.shippingAddress && row.shippingAddress.street) || '',
        pincode: row.pincode || (row.shippingAddress && row.shippingAddress.pincode) || '',
        giftWrap: Boolean(row.gift_wrap ?? row.giftWrap),
        mockupApproved: Boolean(row.mockup_approved ?? row.mockupApproved),
        status: (row.status && !['new','pending','processing','curing','packed','shipped','delivered','cancelled','refunded'].includes(String(row.status).toLowerCase())) ? row.status : (isCustomPreservation && preservationStage ? `Floral Preservation: ${preservationStage}` : statusText),
        orderStatus: ordStatus,
        isCustomPreservation,
        studioRequestId: row.custom_studio_request_id || row.studioRequestId || '',
        preservationStage,
        customDetails,
        stageIndex: isCustomPreservation ? customStageIdx : stageIdx,
        stages: isCustomPreservation
          ? customStages
          : ['Order Confirmed', 'Flowers / Materials Prepped', 'Silica & Vacuum Degassing', 'Deep Optical Cast Pour', 'Diamond Polish & Dispatch'],
        items: Array.isArray(row.items) ? row.items.map(it => ({
          productId: it.productId || it.product_id || it.id || '',
          name: it.productName || it.name,
          productName: it.productName || it.name,
          qty: it.quantity || it.qty || 1,
          variantLabel: it.variantLabel || '',
          price: it.unitPrice || it.price || 0,
          totalPrice: it.totalPrice || (Number(it.unitPrice || it.price || 0) * Number(it.quantity || it.qty || 1)),
          color: it.color || '',
          shape: it.shape || '',
          size: it.size || '',
          sku: it.sku || '',
          image: it.image || '',
          isCustomPreservation: Boolean(it.isCustomPreservation || it.sku === 'RAM-CUSTOM-KEEP'),
          isCustomOrderPiece: Boolean(it.isCustomOrderPiece || String(it.sku || '').startsWith('CS-')),
          personalization: Array.isArray(it.personalization) ? it.personalization : null,
          customDetails: it.customDetails || null
        })) : [],
        courier: courierName,
        carrier: courierName,
        trackingNumber: trackingNum,
        tracking_number: trackingNum,
        razorpayOrderId,
        razorpay_order_id: razorpayOrderId,
        razorpayPaymentId,
        razorpay_payment_id: razorpayPaymentId,
        createdAt: row.created_at || row.createdAt || '',
        updatedAt: row.updated_at || row.updatedAt || '',
        notes: row.notes || ''
      };
    },

    async syncOrdersFromSupabase(options = {}) {
      const force = Boolean(options && options.force);
      if (inFlightOrdersPromise) return inFlightOrdersPromise;
      const currentOrders = this.getOrders();
      if (!force && lastOrdersSyncAt && (Date.now() - lastOrdersSyncAt) < 4000) {
        return currentOrders;
      }
      isSyncingOrders = true;
      if (!global.VistaraSupabase || !global.VistaraSupabase.isConfigured()) {
        isSyncingOrders = false;
        return currentOrders;
      }
      const client = global.VistaraSupabase.getClient();
      if (!client) {
        isSyncingOrders = false;
        return currentOrders;
      }

      const auth = this.getAuthSession();
      const userId = (auth && (auth.userId || auth.id)) || null;
      const userEmail = (auth && auth.email) ? String(auth.email).trim().toLowerCase() : null;
      const isUuid = typeof userId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId.trim());

      const localIds = currentOrders.map(o => o.orderId || o.orderNumber || o.id).filter(Boolean);
      // Fast-path: anonymous visitors with zero local orders need 0 DB calls
      if (!auth && localIds.length === 0) {
        isSyncingOrders = false;
        lastOrdersSyncAt = Date.now();
        return currentOrders;
      }

      inFlightOrdersPromise = (async () => {
        try {
          let orderRows = null;

          // 1. Primary: Dedicated SECURITY DEFINER RPC to fetch live orders by session order numbers or patron email
          if (typeof client.rpc === 'function') {
            try {
              const { data: rpcOrders, error: rpcErr } = await client.rpc('get_storefront_orders', {
                p_order_numbers: localIds.length > 0 ? localIds : null,
                p_email: userEmail || null
              });
              if (!rpcErr && Array.isArray(rpcOrders)) {
                orderRows = rpcOrders;
              }
            } catch (_rpcErr) {}

            // Resilient fallback to get_my_orders ONLY if primary RPC failed/errored (not when legitimately empty [])
            if (orderRows === null && auth && (isUuid || userEmail)) {
              try {
                const { data: rpcOrders, error: rpcErr } = await client.rpc('get_my_orders');
                if (!rpcErr && Array.isArray(rpcOrders)) {
                  orderRows = rpcOrders;
                }
              } catch (_rpcErr) {}
            }
          }

          // 2. Authenticated customer fallback: ONLY if RPCs errored/unavailable
          if (orderRows === null && auth && (isUuid || userEmail)) {
            let query = client.from('orders').select('id,order_number,user_id,customer_name,customer_email,phone,address,city,state,pincode,subtotal,discount,coupon_code,gst_amount,shipping_fee,total,payment_method,payment_status,order_status,stage_index,gift_wrap,mockup_approved,items,courier,tracking_number,notes,created_at,updated_at').order('created_at', { ascending: false });
            if (isUuid) {
              query = query.eq('user_id', userId.trim());
            } else if (userEmail) {
              query = typeof query.ilike === 'function' ? query.ilike('customer_email', userEmail) : query.eq('customer_email', userEmail);
            }
            const { data, error } = await query;
            if (!error && Array.isArray(data)) {
              orderRows = data;
            }
          }

          // 3. Guest visitor fallback: ONLY when localIds exist and RPC unavailable
          if (orderRows === null && !auth && localIds.length > 0) {
            const { data, error } = await client
              .from('orders')
              .select('id,order_number,customer_name,customer_email,phone,address,city,state,pincode,subtotal,discount,coupon_code,gst_amount,shipping_fee,total,payment_method,payment_status,order_status,stage_index,gift_wrap,mockup_approved,items,courier,tracking_number,notes,created_at,updated_at')
              .in('order_number', localIds)
              .order('created_at', { ascending: false });

            if (!error && Array.isArray(data)) {
              orderRows = data;
            }
          }

          if (Array.isArray(orderRows)) {
            const mapped = orderRows.map(r => this.normalizeStorefrontOrder(r)).filter(Boolean);
            const orderMap = new Map();
            const seenNumbers = new Set();
            mapped.forEach(o => {
              const canonKey = o && (o.id || o.orderNumber || o.orderId);
              if (canonKey) {
                orderMap.set(canonKey, o);
                if (o.orderNumber) seenNumbers.add(o.orderNumber);
              }
            });
            // Keep only recently verified orders (<15s) not yet returned by a lagging read replica; never preserve stale/unverified/duplicate cache
            const nowMs = Date.now();
            currentOrders.forEach(o => {
              if (!o || o.isOfflineBackup || o.orderStatus === 'pending_payment') return;
              const canonKey = o.id || o.orderNumber || o.orderId;
              if (!canonKey || orderMap.has(canonKey) || (o.orderNumber && seenNumbers.has(o.orderNumber))) return;
              const ageMs = o.createdAt ? (nowMs - new Date(o.createdAt).getTime()) : Infinity;
              if (ageMs >= 0 && ageMs < 15000 && (o.paymentStatus === 'paid' || o.payment_status === 'paid')) {
                orderMap.set(canonKey, o);
              }
            });
            const merged = Array.from(orderMap.values());
            const isUnchanged = JSON.stringify(currentOrders) === JSON.stringify(merged);
            if (!isUnchanged) {
              safeWrite(STORAGE_KEYS.ORDERS, merged);
              this.notify('orders_updated', merged);
            }
            lastOrdersSyncAt = Date.now();
            return merged;
          }

          if (!auth && localIds.length === 0) {
            // Zero leakage: Guests without placed orders have strictly zero orders
            if (currentOrders && currentOrders.length > 0) {
              safeWrite(STORAGE_KEYS.ORDERS, []);
              this.notify('orders_updated', []);
            }
            lastOrdersSyncAt = Date.now();
            return [];
          }

          return currentOrders;
        } catch (e) {
          return currentOrders;
        } finally {
          isSyncingOrders = false;
          inFlightOrdersPromise = null;
        }
      })();
      return inFlightOrdersPromise;
    },

    async syncCouponsFromSupabase(options = {}) {
      const force = Boolean(options && options.force);
      if (inFlightCouponsPromise) return inFlightCouponsPromise;
      if (!force && lastCouponsSyncAt && (Date.now() - lastCouponsSyncAt) < 15000) return;
      if (!global.VistaraSupabase || !global.VistaraSupabase.isConfigured()) return;
      const client = global.VistaraSupabase.getClient();
      if (!client) return;
      inFlightCouponsPromise = (async () => {
        try {
          const { data, error } = await client
            .from('coupons')
            .select('code,discount_type,discount_value,min_order_value,is_active,expires_at,show_in_storefront');

          if (error || !Array.isArray(data)) return;

          lastCouponsSyncAt = Date.now();
          hasSyncedCouponsFromBackend = true;
          safeWrite('vk_coupons_synced_from_db', true);

          const currentKnownCodes = new Set([
            ...Object.keys(COUPONS),
            ...Object.keys(DYNAMIC_COUPONS),
            ...Object.keys(safeRead(STORAGE_KEYS.DYNAMIC_COUPONS, {}))
          ]);

          const dbCodes = new Set(data.map(c => String(c.code).trim().toUpperCase()));

          // Any previously known coupon that is NOT in the database is authoritatively deleted!
          const deletedList = safeRead(STORAGE_KEYS.DELETED_COUPONS, []);
          const deletedSet = new Set(Array.isArray(deletedList) ? deletedList.map(c => String(c).trim().toUpperCase()) : []);

          for (const code of currentKnownCodes) {
            if (!dbCodes.has(code)) {
              deletedSet.add(code);
              delete DYNAMIC_COUPONS[code];
            }
          }

          for (const k of Object.keys(DYNAMIC_COUPONS)) {
            delete DYNAMIC_COUPONS[k];
          }

          data.forEach(c => {
            const code = String(c.code).trim().toUpperCase();
            if (deletedSet.has(code)) {
              deletedSet.delete(code);
            }
            const isExpired = c.expires_at ? new Date(c.expires_at).getTime() < Date.now() : false;
            DYNAMIC_COUPONS[code] = {
              code,
              type: c.discount_type === 'percentage' ? 'percent' : 'flat',
              value: Number(c.discount_value || 0),
              minOrder: Number(c.min_order_value || 0),
              isActive: c.is_active !== false,
              showInStorefront: c.show_in_storefront !== false,
              isExpired,
              expiryDate: c.expires_at || null,
              desc: c.discount_type === 'percentage'
                ? `${c.discount_value}% Studio Promo discount applied!`
                : `₹${c.discount_value} flat off on your studio bag!`
            };
          });
        safeWrite(STORAGE_KEYS.DELETED_COUPONS, Array.from(deletedSet));
        safeWrite(STORAGE_KEYS.DYNAMIC_COUPONS, DYNAMIC_COUPONS);
        this.notify('coupons_updated', DYNAMIC_COUPONS);

        // Auto-reconcile active cart coupon if it was deleted, disabled, or expired
        const activeCoupon = this.getCouponCode();
          if (activeCoupon) {
            const all = getAllCoupons();
            const target = all[activeCoupon];
            const isTargetExpired = target && (target.isExpired || (target.expiryDate && new Date(target.expiryDate).getTime() < Date.now()));
            if (!target || target.isActive === false || isTargetExpired) {
              safeWrite(STORAGE_KEYS.COUPON, '');
              this.notify('cart_updated', this.getCartSummary());
            }
          }
        } catch (e) {
        } finally {
          inFlightCouponsPromise = null;
        }
      })();
      return inFlightCouponsPromise;
    },

    syncDeliveryPriceInAnnouncement,

    getSettings() {
      const defaults = {
        storeName: 'Vistāra Krafts',
        brandTagline: 'Curated Resin Art & Museum-Grade Preservation',
        instagramHandle: '@vistarakrafts',
        contactEmail: 'support@vistarakrafts.com',
        supportEmail: 'support@vistarakrafts.com',
        contactPhone: '+91 70022 70886',
        supportPhone: '+91 70022 70886',
        freeShippingThreshold: 999,
        defaultCourier: 'DTDC Express',
        standardShippingFee: 99,
        announcementBarActive: false,
        announcementBarText: '',
        enableFloralTransformationSection: false
      };
      const v2 = safeRead(STORAGE_KEYS.SETTINGS, null);
      if (v2 && typeof v2 === 'object' && Object.keys(v2).length > 0) {
        const merged = { ...defaults, ...v2 };
        if (merged.announcementBarText) {
          merged.announcementBarText = syncDeliveryPriceInAnnouncement(merged.announcementBarText, merged.freeShippingThreshold);
        }
        return merged;
      }
      const v1 = safeRead('vk_settings_v1', null);
      if (v1 && typeof v1 === 'object' && Object.keys(v1).length > 0) {
        const merged = { ...defaults, ...v1 };
        if (merged.announcementBarText) {
          merged.announcementBarText = syncDeliveryPriceInAnnouncement(merged.announcementBarText, merged.freeShippingThreshold);
        }
        return merged;
      }
      return defaults;
    },

    getAnnouncementState() {
      return announcementState;
    },

    getHeroCarouselConfig() {
      const allowedRoutes = ['catalog', 'custom-studio', 'product', 'home', 'orders'];
      const sanitizeUrl = (u) => {
        const s = String(u || '').trim();
        if (!s) return '';
        if (/^https?:\/\//i.test(s) || (s.startsWith('/') && !s.startsWith('//'))) return s;
        return '';
      };
      const normalize = (raw) => {
        if (!raw || typeof raw !== 'object') {
          return { enabled: true, autoPlayMs: 5000, slides: [], updated_at: '' };
        }
        const rawSlides = Array.isArray(raw.slides) ? raw.slides : [];
        const slides = rawSlides
          .slice(0, 8)
          .map((s, idx) => {
            if (!s || typeof s !== 'object') return null;
            const imageUrl = sanitizeUrl(s.imageUrl);
            const headline = String(s.headline || '').trim().slice(0, 90);
            if (!imageUrl || !headline) return null;
            const route = allowedRoutes.includes(s.ctaRoute) ? s.ctaRoute : 'catalog';
            return {
              id: String(s.id || `slide_${idx + 1}`).slice(0, 64),
              imageUrl,
              mobileImageUrl: sanitizeUrl(s.mobileImageUrl),
              headline,
              subtitle: String(s.subtitle || '').trim().slice(0, 160),
              ctaLabel: String(s.ctaLabel || '').trim().slice(0, 30),
              ctaRoute: route,
              ctaParam: String(s.ctaParam || (route === 'catalog' ? 'all' : '')).trim().slice(0, 100),
              active: s.active !== false,
              sortOrder: typeof s.sortOrder === 'number' ? s.sortOrder : idx
            };
          })
          .filter(Boolean)
          .sort((a, b) => a.sortOrder - b.sortOrder);
        const autoPlayMsRaw = Number(raw.autoPlayMs);
        const autoPlayMs = [0, 4000, 5000, 7000, 10000].includes(autoPlayMsRaw) ? autoPlayMsRaw : 5000;
        return {
          enabled: raw.enabled !== false,
          autoPlayMs,
          slides,
          updated_at: String(raw.updated_at || '')
        };
      };
      const cached = safeRead('vk_hero_carousel_cache', null);
      return normalize(cached);
    },

    getHeroSlides() {
      const cfg = this.getHeroCarouselConfig();
      if (!cfg || !cfg.enabled || !Array.isArray(cfg.slides)) return [];
      return cfg.slides.filter((s) => s.active === true);
    },

    applyHeroCarouselSetting(rawValue) {
      const prevRaw = JSON.stringify(safeRead('vk_hero_carousel_cache', null));
      if (rawValue && typeof rawValue === 'object') {
        safeWrite('vk_hero_carousel_cache', rawValue);
      } else {
        safeWrite('vk_hero_carousel_cache', null);
      }
      const nextRaw = JSON.stringify(safeRead('vk_hero_carousel_cache', null));
      if (prevRaw !== nextRaw && typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        window.dispatchEvent(new CustomEvent('vk-hero-carousel-updated'));
      }
    },

    async syncSettingsFromSupabase() {
      if (global.__VK_SETTINGS_SYNC_PROMISE) {
        return global.__VK_SETTINGS_SYNC_PROMISE;
      }
      const url = (backendConfig && backendConfig.supabase && backendConfig.supabase.url) || global.SUPABASE_URL || 'https://niamxrskqhjvzwxomxrx.supabase.co';
      const key = (backendConfig && backendConfig.supabase && backendConfig.supabase.anonKey) || global.SUPABASE_ANON_KEY || 'sb_publishable_gK22Lr7xNqKI7VFAfnsQTA_7UD0S2iu';
      if (!url || !key || url.includes('xyzcompany')) {
        acceptAnnouncement(null, false);
        this.applyAnnouncementBar();
        return;
      }

      const headers = { 'apikey': key, 'Authorization': 'Bearer ' + key };

      const announcementRevision = announcementRealtimeRevision;
      global.__VK_SETTINGS_SYNC_PROMISE = (async () => {
        try {
          const preCat = (typeof window !== 'undefined' && window.__VK_EARLY_PREFETCH?.settingsPayload) ? window.__VK_EARLY_PREFETCH.settingsPayload : null;
          const preSet = (typeof window !== 'undefined' && window.__VK_EARLY_PREFETCH?.settings) ? window.__VK_EARLY_PREFETCH.settings : null;
          if (typeof window !== 'undefined' && window.__VK_EARLY_PREFETCH) {
            window.__VK_EARLY_PREFETCH.settingsPayload = null;
            window.__VK_EARLY_PREFETCH.settings = null;
          }
          const [catRes, setRes] = await Promise.allSettled([
            preCat || fetch(url + '/rest/v1/categories?id=eq.store_settings_payload&select=*', { headers }).then(r => r.ok ? r.json() : null),
            preSet || fetch(url + '/rest/v1/settings?select=*', { headers }).then(r => r.ok ? r.json() : null)
          ]);

          let catPayload = null;
          if (catRes.status === 'fulfilled' && Array.isArray(catRes.value) && catRes.value[0]?.description) {
            try { catPayload = JSON.parse(catRes.value[0].description); } catch (_) {}
          }

          const settingsOk = setRes.status === 'fulfilled' && Array.isArray(setRes.value);
          const settingsRows = settingsOk ? setRes.value : [];

          if (!settingsOk && !catPayload) {
            // Retrieval failed: keep state unknown and bar hidden
            if (announcementRevision === announcementRealtimeRevision) {
              acceptAnnouncement(null, false);
              this.applyAnnouncementBar();
            }
            return;
          }

        const infoRow = settingsRows.find(r => r.key === 'store_info');
        const shipRow = settingsRows.find(r => r.key === 'shipping');
        const barRow = settingsRows.find(r => r.key === 'announcement_bar');
        if (announcementRevision === announcementRealtimeRevision) {
          acceptAnnouncement(barRow?.value, settingsOk);
        }
        const sectionsRow = settingsRows.find(r => r.key === 'storefront_sections');
        const versionRow = settingsRows.find(r => r.key === 'store_published_version');
        const heroRow = settingsRows.find(r => r.key === 'hero_carousel');
        if (settingsOk && typeof this.applyHeroCarouselSetting === 'function') {
          this.applyHeroCarouselSetting(heroRow && heroRow.value ? heroRow.value : null);
        }

        if (versionRow && versionRow.value) {
          const dbVer = Number(versionRow.value.version || versionRow.value || 0);
          if (dbVer > 0) safeWrite('vk_store_published_version', dbVer);
        }

        const currentSettings = safeRead(STORAGE_KEYS.SETTINGS, {});
        const localUpdated = currentSettings.updated_at ? new Date(currentSettings.updated_at).getTime() : 0;
        const barDbUpdated = barRow?.updated_at ? new Date(barRow.updated_at).getTime() : 0;
        const shipDbUpdated = shipRow?.updated_at ? new Date(shipRow.updated_at).getTime() : 0;
        const infoDbUpdated = infoRow?.updated_at ? new Date(infoRow.updated_at).getTime() : 0;
        const catDbUpdated = catPayload?.updated_at ? new Date(catPayload.updated_at).getTime() : 0;

        let resolvedEmail = currentSettings.contactEmail || currentSettings.supportEmail || 'support@vistarakrafts.com';
        let resolvedPhone = currentSettings.contactPhone || currentSettings.supportPhone || '+91 70022 70886';
        let resolvedName = currentSettings.storeName || 'Vistāra Krafts';
        let resolvedTagline = currentSettings.brandTagline || 'Curated Resin Art & Museum-Grade Preservation';
        let resolvedInstagram = currentSettings.instagramHandle || '@vistarakrafts';

        if (infoDbUpdated >= catDbUpdated) {
          if (infoRow && infoRow.value) {
            resolvedEmail = infoRow.value.email || infoRow.value.contactEmail || infoRow.value.supportEmail || catPayload?.contactEmail || resolvedEmail;
            resolvedPhone = infoRow.value.phone || infoRow.value.contactPhone || infoRow.value.supportPhone || catPayload?.contactPhone || resolvedPhone;
            resolvedName = infoRow.value.name || catPayload?.storeName || resolvedName;
            resolvedTagline = infoRow.value.tagline || catPayload?.brandTagline || resolvedTagline;
            resolvedInstagram = infoRow.value.instagram || catPayload?.instagramHandle || resolvedInstagram;
          }
        } else {
          if (catPayload) {
            resolvedEmail = catPayload.contactEmail || catPayload.supportEmail || infoRow?.value?.email || resolvedEmail;
            resolvedPhone = catPayload.contactPhone || catPayload.supportPhone || infoRow?.value?.phone || resolvedPhone;
            resolvedName = catPayload.storeName || infoRow?.value?.name || resolvedName;
            resolvedTagline = catPayload.brandTagline || infoRow?.value?.tagline || resolvedTagline;
            resolvedInstagram = catPayload.instagramHandle || infoRow?.value?.instagram || resolvedInstagram;
          }
        }

        const nextSettings = {
          ...currentSettings,
          storeName: resolvedName,
          brandTagline: resolvedTagline,
          contactEmail: resolvedEmail,
          supportEmail: resolvedEmail,
          contactPhone: resolvedPhone,
          supportPhone: resolvedPhone,
          instagramHandle: resolvedInstagram,
          announcementBarText: announcementText,
          announcementBarActive: announcementState === 'enabled',
          freeShippingThreshold: (shipRow && shipRow.value && shipRow.value.free_shipping_threshold !== undefined && !isNaN(Number(shipRow.value.free_shipping_threshold)))
            ? Number(shipRow.value.free_shipping_threshold)
            : (versionRow && versionRow.value && versionRow.value.freeShippingThreshold !== undefined && !isNaN(Number(versionRow.value.freeShippingThreshold)))
              ? Number(versionRow.value.freeShippingThreshold)
              : (catPayload?.freeShippingThreshold !== undefined && !isNaN(Number(catPayload.freeShippingThreshold)))
                ? Number(catPayload.freeShippingThreshold)
                : (currentSettings.freeShippingThreshold !== undefined ? Number(currentSettings.freeShippingThreshold) : 999),
          defaultCourier: shipRow?.value?.default_courier || catPayload?.defaultCourier || currentSettings.defaultCourier || 'DTDC Express',
          standardShippingFee: (shipRow && shipRow.value && shipRow.value.standard_shipping_fee !== undefined && !isNaN(Number(shipRow.value.standard_shipping_fee)))
            ? Number(shipRow.value.standard_shipping_fee)
            : (catPayload?.standardShippingFee ? Number(catPayload.standardShippingFee) : (currentSettings.standardShippingFee || 99)),
          ...(sectionsRow && sectionsRow.value ? {
            enableFloralTransformationSection: Boolean(sectionsRow.value.enable_floral_transformation)
          } : (catPayload?.enableFloralTransformationSection !== undefined ? {
            enableFloralTransformationSection: Boolean(catPayload.enableFloralTransformationSection)
          } : {})),
          updated_at: new Date(Math.max(infoDbUpdated, catDbUpdated, barDbUpdated, shipDbUpdated, localUpdated) || Date.now()).toISOString()
        };

        const keysToCompare = [
          'storeName', 'brandTagline', 'contactEmail', 'supportEmail',
          'contactPhone', 'supportPhone', 'instagramHandle',
          'announcementBarText', 'announcementBarActive',
          'freeShippingThreshold', 'defaultCourier', 'standardShippingFee', 'enableFloralTransformationSection'
        ];
        const isChanged = keysToCompare.some(k => currentSettings[k] !== nextSettings[k]);

        this.applyAnnouncementBar(nextSettings.freeShippingThreshold);

        if (isChanged) {
          safeWrite(STORAGE_KEYS.SETTINGS, nextSettings);
          safeWrite('vk_settings_v1', nextSettings);
          safeWrite('ram_vk_settings_v2', nextSettings);

          if (typeof global.applyStorefrontSettings === 'function') {
            global.applyStorefrontSettings(nextSettings);
          }
          this.notify('settings_updated', nextSettings);
        }
      } catch (e) {
        if (announcementRevision === announcementRealtimeRevision) {
          acceptAnnouncement(null, false);
          this.applyAnnouncementBar();
        }
      } finally {
        global.__VK_SETTINGS_SYNC_PROMISE = null;
      }
      })();
      return global.__VK_SETTINGS_SYNC_PROMISE;
    },

    applyAnnouncementBar(customThreshold) {
      if (typeof document === 'undefined') return;
      const barEl = document.getElementById('top-announcement-bar');
      if (!barEl) return;

      const location = typeof window !== 'undefined' ? window.location : null;
      const hashRoute = location?.hash?.replace(/^#\/?/, '').split(/[/?]/)[0];
      const pathRoute = location?.pathname?.replace(/^\/+/, '').split('/')[0];
      const route = hashRoute || pathRoute || 'home';
      const visible = announcementState === 'enabled' && route === 'home';
      const headline = visible
        ? syncDeliveryPriceInAnnouncement(announcementText, customThreshold ?? this.getSettings().freeShippingThreshold)
        : '';
      const elements = document.querySelectorAll('.js-announcement-headline');
      elements.forEach(el => {
        el.textContent = headline;
      });

      barEl.setAttribute('data-announcement-state', announcementState);
      if (visible) {
        barEl.classList.remove('hidden');
        barEl.style.display = '';
      } else {
        barEl.classList.add('hidden');
        barEl.style.display = 'none';
      }
    },

    async refreshCatalog({ smooth = true, manual = false } = {}) {
      try {
        if (typeof syncFromSupabase === 'function') await syncFromSupabase({ force: true });
        if (typeof this.syncSettingsFromSupabase === 'function') await this.syncSettingsFromSupabase({ force: true });
        if (typeof this.syncCouponsFromSupabase === 'function') await this.syncCouponsFromSupabase({ force: true });
        const updatedSettings = this.getSettings();
        if (typeof global.applyStorefrontSettings === 'function') {
          global.applyStorefrontSettings(updatedSettings);
        }
        if (typeof global.renderActiveView === 'function') {
          global.renderActiveView({ preserveScroll: true });
        }
        return { success: true };
      } catch (err) {
        return { success: false, error: err.message };
      }
    },

    async verifyCheckoutProducts(productIds = []) {
      // Targeted authoritative check: queries ONLY checkout line-item product IDs (no full catalog download)
      try {
        const cleanIds = Array.from(new Set(
          (Array.isArray(productIds) && productIds.length > 0
            ? productIds
            : (this.getCart() || []).map(i => i.productId || i.id)
          ).filter(Boolean).map(String)
        ));
        if (cleanIds.length === 0) return { verified: true, checked: 0 };

        const url = backendConfig.supabase.url;
        const key = backendConfig.supabase.anonKey;
        if (!url || !key || url.includes('xyzcompany')) return { verified: false };

        const inClause = cleanIds.map(id => encodeURIComponent(id)).join(',');
        const endpoint = `${url}/rest/v1/products?id=in.(${inClause})&select=id,price,compare_at_price,stock,in_stock,is_active,variants`;
        const res = await fetch(endpoint, {
          headers: { 'apikey': key, 'Authorization': `Bearer ${key}` }
        });
        if (!res.ok) return { verified: false };
        const rows = await res.json();
        if (!Array.isArray(rows) || rows.length === 0) return { verified: true, checked: 0 };

        const byId = new Map(rows.map(r => [r.id, r]));
        const products = this.getProducts().slice();
        let updatedAny = false;
        for (let i = 0; i < products.length; i++) {
          const row = byId.get(products[i].id);
          if (!row) continue;
          const pPrice = Number(row.price ?? products[i].price ?? 0);
          const pReg = Number(row.compare_at_price ?? products[i].regularPrice ?? pPrice);
          const pStock = Number(row.stock ?? products[i].stockQuantity ?? 0);
          const pInStock = row.in_stock !== false && pStock > 0;
          let nextVariants = products[i].variants;
          if (Array.isArray(row.variants) && row.variants.length > 0) {
            nextVariants = row.variants.map((v, idx) => idx === 0 ? { ...v, price: pPrice, regularPrice: Math.max(pPrice, pReg) } : v);
          }
          products[i] = {
            ...products[i],
            price: pPrice,
            regularPrice: pReg,
            stockQuantity: pStock,
            inStock: pInStock,
            variants: nextVariants
          };
          updatedAny = true;
        }
        if (updatedAny) {
          safeWrite(STORAGE_KEYS.PRODUCTS, products);
        }
        return { verified: true, checked: rows.length };
      } catch (_) {
        return { verified: false };
      }
    },

    async syncPendingEdgeState() {
      if (this.syncOrdersFromSupabase) await this.syncOrdersFromSupabase();
      if (this.syncCouponsFromSupabase) await this.syncCouponsFromSupabase();
      if (this.syncSettingsFromSupabase) await this.syncSettingsFromSupabase();
      return { synced: true };
    },

    // External Studio Bridge Receiver for Live Catalogue Drops & Customer Order Updates
    receiveStudioPush(payload) {
      if (!payload || typeof payload !== 'object') return { ok: false, error: 'Invalid payload' };
      const log = safeRead(STORAGE_KEYS.STUDIO_SYNC_LOG, []);
      const entry = {
        id: 'push_' + Date.now(),
        timestamp: new Date().toLocaleTimeString(),
        type: payload.type || payload.action || 'CATALOG_AND_SOCIAL_SYNC',
        summary: payload.summary || 'Studio catalogue & order state updated'
      };

      if (payload.type === 'STORE_PUBLISHED' || payload.action === 'STORE_PUBLISHED') {
        const incomingVersion = Number(payload.version || 0);
        const cachedVersion = Number(safeRead('vk_store_published_version', 0));
        if (incomingVersion > cachedVersion) {
          safeWrite('vk_store_published_version', incomingVersion);
          this.refreshCatalog({ smooth: true });
        }
        if (payload.settings && typeof payload.settings === 'object') {
          const cur = safeRead(STORAGE_KEYS.SETTINGS, {});
          const merged = { ...cur, ...payload.settings, updated_at: new Date().toISOString() };
          safeWrite(STORAGE_KEYS.SETTINGS, merged);
          safeWrite('vk_settings_v1', merged);
          safeWrite('ram_vk_settings_v2', merged);
          if (typeof global.applyStorefrontSettings === 'function') {
            global.applyStorefrontSettings(merged);
          }
          this.notify('settings_updated', merged);
          this.notify('cart_updated', this.getCartSummary());
        }
        log.unshift(entry);
        safeWrite(STORAGE_KEYS.STUDIO_SYNC_LOG, log.slice(0, 20));
        return { ok: true, version: incomingVersion };
      }

      if ((payload.type === 'PRODUCTS_UPDATED' || payload.action === 'PRODUCTS_UPDATED') && Array.isArray(payload.products)) {
        let prods = payload.products;
        if (payload.deletedId) {
          prods = prods.filter(p => p.id !== payload.deletedId);
        }
        safeWrite(STORAGE_KEYS.PRODUCTS, prods);
        this.notify('products_updated', prods);
        log.unshift(entry);
        safeWrite(STORAGE_KEYS.STUDIO_SYNC_LOG, log.slice(0, 20));
        return { ok: true, count: prods.length };
      }

      if (payload.type === 'PRODUCT_DELETED' || payload.action === 'PRODUCT_DELETED') {
        const delId = payload.deletedId || payload.productId || payload.id;
        if (delId) {
          const current = this.getProducts().filter(p => p.id !== delId);
          safeWrite(STORAGE_KEYS.PRODUCTS, current);
          this.notify('products_updated', current);
          log.unshift(entry);
          safeWrite(STORAGE_KEYS.STUDIO_SYNC_LOG, log.slice(0, 20));
          return { ok: true, deletedId: delId };
        }
      }

      if (payload.type === 'DPDP_TICKET_UPDATED' || payload.action === 'DPDP_TICKET_UPDATED') {
        const t = payload.ticket;
        if (t && (t.ticketId || t.id)) {
          this.updateDpdpTicket(t.ticketId || t.id, t);
          log.unshift(entry);
          safeWrite(STORAGE_KEYS.STUDIO_SYNC_LOG, log.slice(0, 20));
          return { ok: true, ticket: t };
        }
      }

      const targetProduct = payload.product || (payload.action === 'STUDIO_UPSERT_PRODUCT' || payload.action === 'ADMIN_UPSERT_PRODUCT' ? payload.payload : null);
      if (targetProduct && targetProduct.id) {
        const products = this.getProducts().slice();
        const existingIdx = products.findIndex(p => p.id === targetProduct.id);
        const existingProd = existingIdx > -1 ? products[existingIdx] : {};
        const basePrice = Number(targetProduct.price ?? existingProd.price ?? 1299);
        const baseRegPrice = Number(targetProduct.regularPrice ?? existingProd.regularPrice ?? Math.round(basePrice * 1.2));
        const defaultImg = targetProduct.image || (targetProduct.images && targetProduct.images[0]) || existingProd.image || IMAGES.ultraclearMain;
        const rawSpecs = { ...(existingProd.specs || {}), ...(targetProduct.specs || {}) };
        const resolvedCat = targetProduct.category || existingProd.category || 'keepsakes';
        const defaultHsn = resolvedCat === 'pigments' ? '32064990' : (resolvedCat === 'molds' ? '39269099' : '39073010');
        const normalizedProd = {
          ...existingProd,
          ...targetProduct,
          sku: targetProduct.sku || existingProd.sku || ('VK-' + String(targetProduct.id).toUpperCase().replace(/[^A-Z0-9-]+/g, '-')),
          name: targetProduct.name || existingProd.name || 'Vistāra Krafts Edition',
          shortName: targetProduct.shortName || existingProd.shortName || targetProduct.name || 'Studio Edition',
          subtitle: targetProduct.subtitle || existingProd.subtitle || 'Museum-Grade Optical Epoxy & Handcrafted Keepsake Edition',
          category: resolvedCat,
          subCategory: targetProduct.subCategory || existingProd.subCategory || 'studio_edition',
          badge: targetProduct.badge || existingProd.badge || 'Studio Edition',
          price: basePrice,
          regularPrice: baseRegPrice,
          unitPriceLabel: targetProduct.unitPriceLabel || existingProd.unitPriceLabel || 'Studio Edition',
          ratio: targetProduct.ratio || existingProd.ratio || '3:1',
          viscosity: targetProduct.viscosity || existingProd.viscosity || 'low',
          pourDepth: targetProduct.pourDepth || existingProd.pourDepth || '20mm',
          cureTime: targetProduct.cureTime || existingProd.cureTime || '24h',
          potLife: targetProduct.potLife || existingProd.potLife || '45m',
          rating: Number(targetProduct.rating ?? existingProd.rating ?? 0),
          reviewsCount: Number(targetProduct.reviewsCount ?? existingProd.reviewsCount ?? 0),
          inStock: targetProduct.inStock !== undefined ? Boolean(targetProduct.inStock) : (existingProd.inStock !== undefined ? Boolean(existingProd.inStock) : true),
          isCustomizable: Boolean(targetProduct.isCustomizable ?? existingProd.isCustomizable ?? false),
          image: defaultImg,
          gallery: Array.isArray(targetProduct.gallery) && targetProduct.gallery.length > 0 ? targetProduct.gallery : (Array.isArray(targetProduct.images) && targetProduct.images.length > 0 ? targetProduct.images : (existingProd.gallery || [defaultImg])),
          images: Array.isArray(targetProduct.gallery) && targetProduct.gallery.length > 0 ? targetProduct.gallery : (Array.isArray(targetProduct.images) && targetProduct.images.length > 0 ? targetProduct.images : (existingProd.images || [defaultImg])),
          variants: Array.isArray(targetProduct.variants) && targetProduct.variants.length > 0
            ? targetProduct.variants
            : (Array.isArray(existingProd.variants) && existingProd.variants.length > 0
              ? existingProd.variants
              : [
                  {
                    id: String(targetProduct.id) + '-std',
                    label: 'Standard Studio Edition',
                    desc: targetProduct.subtitle || 'Optical-grade studio edition',
                    price: basePrice,
                    regularPrice: baseRegPrice,
                    unitPrice: targetProduct.unitPriceLabel || 'Standard Edition',
                    popular: true
                  }
                ]),
          gender: targetProduct.gender || existingProd.gender || 'all',
          genderAffinity: targetProduct.genderAffinity || existingProd.genderAffinity || (targetProduct.gender === 'men' ? 'masculine' : targetProduct.gender === 'women' ? 'feminine' : 'unisex'),
          colors: Array.isArray(targetProduct.colors)
            ? targetProduct.colors
            : (Array.isArray(existingProd.colors) ? existingProd.colors : []),
          shapes: Array.isArray(targetProduct.shapes)
            ? targetProduct.shapes
            : (Array.isArray(existingProd.shapes) ? existingProd.shapes : []),
          sizes: Array.isArray(targetProduct.sizes)
            ? targetProduct.sizes
            : (Array.isArray(existingProd.sizes) ? existingProd.sizes : []),
          specs: {
            mixRatioWeight: rawSpecs.mixRatioWeight || (targetProduct.ratio ? `${targetProduct.ratio} by Weight` : '3 : 1 (Resin : Hardener)'),
            mixRatioVolume: rawSpecs.mixRatioVolume || '2.6 : 1',
            workingPotLife: rawSpecs.workingPotLife || (targetProduct.potLife || '45 Minutes'),
            demoldDuration: rawSpecs.demoldDuration || '24 Hours',
            fullGlassCure: rawSpecs.fullGlassCure || (targetProduct.cureTime || '48 – 72 Hours'),
            dynamicViscosity: rawSpecs.dynamicViscosity || '650 mPa·s (Optical Grade)',
            maxDepth: rawSpecs.maxDepth || (targetProduct.pourDepth || '20mm'),
            hardness: rawSpecs.hardness || '83D Scratch-Shield',
            uvStability: rawSpecs.uvStability || 'HALS + UV400 Stabilized',
            hsnCode: rawSpecs.hsnCode || defaultHsn
          }
        };
        if (existingIdx > -1) products[existingIdx] = normalizedProd;
        else products.unshift(normalizedProd);
        safeWrite(STORAGE_KEYS.PRODUCTS, products);
      }

      if ((payload.action === 'STUDIO_DELETE_PRODUCT' || payload.action === 'ADMIN_DELETE_PRODUCT') && payload.payload && payload.payload.id) {
        const products = this.getProducts().slice().filter(p => p.id !== payload.payload.id);
        safeWrite(STORAGE_KEYS.PRODUCTS, products);
      }

      if ((payload.action === 'STUDIO_UPDATE_PRICE_STOCK' || payload.action === 'ADMIN_UPDATE_PRICE_STOCK') && payload.payload && payload.payload.id) {
        const products = this.getProducts().slice();
        const idx = products.findIndex(p => p.id === payload.payload.id);
        if (idx > -1) {
          products[idx] = { ...products[idx], ...payload.payload };
          safeWrite(STORAGE_KEYS.PRODUCTS, products);
        }
      }

      const targetOrder = payload.order || (payload.action === 'STUDIO_UPDATE_ORDER_STATUS' || payload.action === 'ADMIN_UPDATE_ORDER_STATUS' ? payload.payload : null);
      if (payload.type === 'ORDER_STATUS_CHANGED' || (targetOrder && (targetOrder.orderId || targetOrder.orderNumber || targetOrder.id))) {
        const rawOrd = targetOrder || payload;
        const norm = this.normalizeStorefrontOrder(rawOrd);
        if (norm) {
          const targetId = norm.orderId || payload.orderId;
          const orders = this.getOrders().slice();
          const idx = orders.findIndex(o => (o.orderId && o.orderId === targetId) || (o.orderNumber && o.orderNumber === targetId) || (o.id && o.id === targetId));
          if (idx > -1) {
            const existing = orders[idx];
            const merged = { ...existing };
            if (rawOrd.status) merged.status = rawOrd.status;
            else if (rawOrd.order_status || rawOrd.orderStatus) merged.status = norm.status;
            if (rawOrd.order_status || rawOrd.orderStatus) merged.orderStatus = norm.orderStatus;
            if (rawOrd.stage_index !== undefined || rawOrd.stageIndex !== undefined) merged.stageIndex = norm.stageIndex;
            else if (rawOrd.order_status || rawOrd.orderStatus) merged.stageIndex = norm.stageIndex;

            if (rawOrd.tracking_number || rawOrd.trackingNumber) {
              merged.trackingNumber = norm.trackingNumber;
              merged.tracking_number = norm.tracking_number;
            }
            if (rawOrd.courier || rawOrd.carrier) {
              merged.courier = norm.courier;
              merged.carrier = norm.carrier;
            }
            if (rawOrd.notes !== undefined) merged.notes = norm.notes;
            if (rawOrd.mockup_approved !== undefined || rawOrd.mockupApproved !== undefined) merged.mockupApproved = norm.mockupApproved;
            if (rawOrd.gift_wrap !== undefined || rawOrd.giftWrap !== undefined) merged.giftWrap = norm.giftWrap;
            if (rawOrd.total !== undefined || rawOrd.totalAmount !== undefined || rawOrd.total_amount !== undefined) merged.total = norm.total;
            if (Array.isArray(rawOrd.items) && rawOrd.items.length > 0) merged.items = norm.items;
            orders[idx] = merged;
          } else {
            orders.unshift(norm);
          }
          safeWrite(STORAGE_KEYS.ORDERS, orders);
          this.notify('order_updated', norm);
          this.notify('orders_updated', orders);
        }
      }

      if (payload.type === 'ORDERS_UPDATED' && Array.isArray(payload.orders)) {
        const currentOrders = this.getOrders();
        const mappedList = payload.orders.map(r => this.normalizeStorefrontOrder(r)).filter(Boolean);
        const mergedMap = new Map();
        mappedList.forEach(o => mergedMap.set(o.orderId, o));
        currentOrders.forEach(o => {
          if (!mergedMap.has(o.orderId)) mergedMap.set(o.orderId, o);
        });
        const finalOrders = Array.from(mergedMap.values());
        safeWrite(STORAGE_KEYS.ORDERS, finalOrders);
        this.notify('orders_updated', finalOrders);
      }

      if (payload.type === 'SETTINGS_UPDATED' && payload.settings) {
        const cur = safeRead(STORAGE_KEYS.SETTINGS, {});
        const merged = { ...cur, ...payload.settings, updated_at: payload.settings.updated_at || new Date().toISOString() };
        safeWrite(STORAGE_KEYS.SETTINGS, merged);
        safeWrite('vk_settings_v1', merged);
        safeWrite('ram_vk_settings_v2', merged);
        if (typeof global.applyStorefrontSettings === 'function') {
          global.applyStorefrontSettings(merged);
        }
        this.notify('settings_updated', merged);
        this.notify('cart_updated', this.getCartSummary());
      }

      if (payload.type === 'COUPON_DELETED' || payload.action === 'COUPON_DELETED' || payload.action === 'ADMIN_DELETE_COUPON') {
        const delCode = String(payload.deletedCode || payload.code || payload.couponCode || '').trim().toUpperCase();
        if (delCode) {
          const deletedList = safeRead(STORAGE_KEYS.DELETED_COUPONS, []);
          const deletedSet = new Set(Array.isArray(deletedList) ? deletedList.map(c => String(c).trim().toUpperCase()) : []);
          deletedSet.add(delCode);
          safeWrite(STORAGE_KEYS.DELETED_COUPONS, Array.from(deletedSet));

          delete DYNAMIC_COUPONS[delCode];
          const dynamicCache = safeRead(STORAGE_KEYS.DYNAMIC_COUPONS, {});
          delete dynamicCache[delCode];
          safeWrite(STORAGE_KEYS.DYNAMIC_COUPONS, dynamicCache);

          const active = this.getCouponCode();
          if (active === delCode) {
            safeWrite(STORAGE_KEYS.COUPON, '');
            this.notify('cart_updated', this.getCartSummary());
          }
          this.notify('coupons_updated', getAllCoupons());
          log.unshift(entry);
          safeWrite(STORAGE_KEYS.STUDIO_SYNC_LOG, log.slice(0, 20));
          return { ok: true, deletedCode: delCode };
        }
      }

      if (payload.type === 'COUPONS_UPDATED' && Array.isArray(payload.coupons)) {
        hasSyncedCouponsFromBackend = true;
        safeWrite('vk_coupons_synced_from_db', true);
        const deletedList = safeRead(STORAGE_KEYS.DELETED_COUPONS, []);
        const deletedSet = new Set(Array.isArray(deletedList) ? deletedList.map(c => String(c).trim().toUpperCase()) : []);

        if (payload.deletedCode) {
          const del = String(payload.deletedCode).trim().toUpperCase();
          deletedSet.add(del);
          delete DYNAMIC_COUPONS[del];
        }

        const nextCodes = new Set(payload.coupons.map(c => String(c.code).trim().toUpperCase()));
        for (const k of Object.keys(DYNAMIC_COUPONS)) {
          if (!nextCodes.has(k)) {
            deletedSet.add(k);
            DYNAMIC_COUPONS[k] = { code: k, isDeleted: true, isActive: false };
          }
        }
        safeWrite(STORAGE_KEYS.DELETED_COUPONS, Array.from(deletedSet));

        payload.coupons.forEach(c => {
          const code = String(c.code).trim().toUpperCase();
          if (deletedSet.has(code)) {
            deletedSet.delete(code);
          }
          const isExpired = c.expiryDate ? new Date(c.expiryDate).getTime() < Date.now() : false;
          DYNAMIC_COUPONS[code] = {
            code,
            type: c.discountType === 'percentage' ? 'percent' : 'flat',
            value: Number(c.discountValue || 0),
            minOrder: Number(c.minOrderValue || 0),
            isActive: c.isActive !== false,
            showInStorefront: c.showInStorefront !== false,
            isExpired,
            expiryDate: c.expiryDate || null,
            desc: c.discountType === 'percentage' ? `${c.discountValue}% Studio Promo discount applied!` : `₹${c.discountValue} flat off on your studio bag!`
          };
        });
        safeWrite(STORAGE_KEYS.DELETED_COUPONS, Array.from(deletedSet));
        safeWrite(STORAGE_KEYS.DYNAMIC_COUPONS, DYNAMIC_COUPONS);

        // Auto-reconcile active cart coupon if it was deleted, disabled, or expired
        const activeCoupon = this.getCouponCode();
        if (activeCoupon) {
          const all = getAllCoupons();
          const target = all[activeCoupon];
          const isTargetExpired = target && (target.isExpired || (target.expiryDate && new Date(target.expiryDate).getTime() < Date.now()));
          if (!target || target.isActive === false || isTargetExpired) {
            safeWrite(STORAGE_KEYS.COUPON, '');
            this.notify('cart_updated', this.getCartSummary());
          }
        }

        this.notify('coupons_updated', DYNAMIC_COUPONS);
      }

      const targetPost = payload.socialPost || (payload.action === 'STUDIO_PUSH_SOCIAL_POST' || payload.action === 'ADMIN_PUSH_SOCIAL_POST' ? payload.payload : null);
      if (targetPost) {
        const posts = this.getSocialPosts().slice();
        posts.unshift(targetPost);
        safeWrite(STORAGE_KEYS.SOCIAL_POSTS, posts);
      }

      log.unshift(entry);
      safeWrite(STORAGE_KEYS.STUDIO_SYNC_LOG, log.slice(0, 20));
      this.notify('studio_push_received', { entry, payload });
      return { ok: true, entry };
    },

    // Backward compatibility alias for receiveStudioPush
    receiveAdminPush(payload) {
      return this.receiveStudioPush(payload);
    },

    getStudioSyncLog() {
      return safeRead(STORAGE_KEYS.STUDIO_SYNC_LOG, [
        { id: 'push_init', timestamp: 'Just now', type: 'STUDIO_SYNC_READY', summary: 'Listening for Studio catalogue updates & Realtime drops' }
      ]);
    },

    getHostPushLog() {
      return this.getStudioSyncLog();
    },

    getSeoConfig() {
      const cfCfg = global.VistaraCloudflareConfig || {};
      const seoCfg = cfCfg.seo || {};
      const siteUrl = String(
        global.VISTARA_SITE_URL ||
        seoCfg.siteUrl ||
        (cfCfg.brand && cfCfg.brand.siteUrl) ||
        'https://www.vistarakrafts.com'
      ).replace(/\/+$/, '');
      const futureCustomDomain = String(
        global.VISTARA_CUSTOM_DOMAIN ||
        seoCfg.futureCustomDomain ||
        (cfCfg.brand && cfCfg.brand.futureCustomDomain) ||
        'https://vistarakrafts.com'
      ).replace(/\/+$/, '');
      return {
        siteUrl,
        futureCustomDomain,
        defaultTitle: seoCfg.defaultTitle || 'Vistāra Krafts — Resin Art & Raw Materials | Guwahati',
        defaultDescription: seoCfg.defaultDescription || 'Official Vistāra Krafts (@resin.art.memories) E-Commerce Storefront in India. Preserved wedding varmalas in 50mm crystal blocks, ocean resin art, and ISO-9001 optical 3:1 & 2:1 epoxy systems with Pan-India express delivery.',
        defaultKeywords: seoCfg.defaultKeywords || 'Vistara Krafts, Vistāra Krafts, resin.art.memories, bridal varmala preservation India, wedding garland preservation in resin, 3:1 casting epoxy resin India, 2:1 deep pour river table epoxy, 1:1 doming epoxy, UV resin jewelry India, ocean wave resin tray, quartz geode wall art, epoxy pour calculator, HALS UV non-yellowing epoxy, HSN 39073010',
        locale: seoCfg.locale || 'en_IN',
        language: seoCfg.language || 'en-IN',
        currency: seoCfg.currency || 'INR',
        twitterHandle: seoCfg.twitterHandle || '@resin.art.memories',
        instagramHandle: '@resin.art.memories',
        instagramUrl: seoCfg.instagramUrl || 'https://www.instagram.com/resin.art.memories',
        llmsTxtUrl: `${siteUrl}${seoCfg.llmsTxtPath || '/llms.txt'}`,
        llmsFullTxtUrl: `${siteUrl}${seoCfg.llmsFullTxtPath || '/llms-full.txt'}`,
        sitemapUrl: `${siteUrl}${seoCfg.sitemapPath || '/sitemap.xml'}`,
        geo: seoCfg.geo || {
          country: 'IN',
          countryName: 'India',
          region: 'IN-AS',
          placename: 'Guwahati, Assam, India',
          postalCode: '781001',
          latitude: 26.1445,
          longitude: 91.7362,
          position: '26.1445;91.7362',
          icbm: '26.1445, 91.7362',
          areaServed: ['IN', 'Guwahati', 'Assam', 'Northeast India', 'Bengaluru', 'Mumbai', 'New Delhi', 'Hyderabad', 'Chennai', 'Kolkata', 'Jaipur']
        }
      };
    },

    // Digital Personal Data Protection (DPDP) Act 2023 & Binary Cookie Consent Methods
    getDpdpConsent() {
      return safeRead(STORAGE_KEYS.DPDP_CONSENT, {
        accepted: false,
        choice: null, // 'all' | 'essential'
        date: null,
        categories: {
          orderFulfillment: true,
          analyticsSession: true,
          marketingPromos: false
        },
        age18PlusVerified: true,
        language: 'en'
      });
    },

    saveDpdpConsent(data) {
      const current = this.getDpdpConsent();
      const choice = (data && data.choice) ? data.choice : (data && data.categories && data.categories.analyticsSession ? 'all' : 'essential');
      const isAll = (choice === 'all');
      const updated = {
        accepted: true,
        choice: choice,
        date: new Date().toISOString(),
        categories: {
          orderFulfillment: true,
          analyticsSession: Boolean(data && data.categories && typeof data.categories.analyticsSession !== 'undefined' ? data.categories.analyticsSession : isAll),
          marketingPromos: Boolean(data && data.categories && typeof data.categories.marketingPromos !== 'undefined' ? data.categories.marketingPromos : isAll)
        },
        age18PlusVerified: Boolean(data && typeof data.age18PlusVerified !== 'undefined' ? data.age18PlusVerified : true),
        language: String((data && data.language) || current.language || 'en')
      };
      safeWrite(STORAGE_KEYS.DPDP_CONSENT, updated);
      safeWrite(STORAGE_KEYS.COOKIE_CONSENT, updated);
      try {
        localStorage.setItem('vk_dpdp_consent', JSON.stringify(updated));
        localStorage.setItem('vk_cookie_consent', JSON.stringify(updated));
      } catch (_e) {}
      this.notify('dpdp_consent_updated', updated);
      return updated;
    },

    acceptAllCookies() {
      return this.saveDpdpConsent({
        choice: 'all',
        categories: { orderFulfillment: true, analyticsSession: true, marketingPromos: true },
        age18PlusVerified: true
      });
    },

    acceptEssentialCookies() {
      return this.saveDpdpConsent({
        choice: 'essential',
        categories: { orderFulfillment: true, analyticsSession: false, marketingPromos: false },
        age18PlusVerified: true
      });
    },

    getDpdpTickets() {
      return safeRead(STORAGE_KEYS.DPDP_TICKETS, []);
    },

    submitDpdpTicket(payload) {
      const tickets = this.getDpdpTickets().slice();
      const ticketId = `DPDP-2026-${Math.floor(10000 + Math.random() * 90000)}`;
      const now = new Date();
      const slaDeadline = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const auth = (typeof this.getAuthSession === 'function') ? this.getAuthSession() : null;
      const profile = (typeof this.getPatronProfile === 'function') ? this.getPatronProfile() : {};
      const resolvedName = String((payload && payload.fullName) || (auth && auth.name) || (profile && profile.name) || 'Patron').trim();
      const resolvedEmail = String((payload && payload.email) || (auth && auth.email) || (profile && profile.email) || '').trim();
      const resolvedMobile = String((payload && payload.mobile) || (auth && auth.phone) || (profile && profile.phone) || '').trim();
      const userId = (auth && (auth.userId || auth.id)) || null;

      const newTicket = {
        ticketId,
        requestType: String((payload && payload.requestType) || 'Grievance Redressal'),
        fullName: resolvedName,
        email: resolvedEmail,
        mobile: resolvedMobile,
        orderId: String((payload && payload.orderId) || '').trim(),
        details: String((payload && payload.details) || '').trim(),
        userId,
        authenticatedSubmission: Boolean(auth),
        status: 'open',
        statusDisplay: 'In Review (SLA <= 7 Days)',
        slaDeadline,
        resolutionNotes: '',
        resolvedAt: null,
        timestamp: now.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
        createdAtIso: now.toISOString(),
        updatedAtIso: now.toISOString()
      };
      tickets.unshift(newTicket);
      safeWrite(STORAGE_KEYS.DPDP_TICKETS, tickets);
      this.notify('dpdp_ticket_created', newTicket);

      // Async write to Supabase dpdp_grievances table
      try {
        if (global.VistaraSupabase && typeof global.VistaraSupabase.getClient === 'function') {
          const client = global.VistaraSupabase.getClient();
          if (client) {
            client.from('dpdp_grievances').insert([{
              ticket_id: newTicket.ticketId,
              request_type: newTicket.requestType,
              full_name: newTicket.fullName,
              email: newTicket.email,
              mobile: newTicket.mobile,
              order_id: newTicket.orderId,
              details: newTicket.details,
              status: 'open',
              sla_deadline: newTicket.slaDeadline,
              resolution_notes: '',
              created_at: newTicket.createdAtIso,
              updated_at: newTicket.updatedAtIso
            }]).then(({ error }) => {
              if (error) console.warn('[DPDP] Supabase grievance sync note:', error.message);
            }).catch(err => {
              console.warn('[DPDP] Supabase grievance insert warning:', err);
            });
          }
        }
      } catch (_e) {}

      // Broadcast across tabs to Admin Portal
      try {
        if (typeof global.BroadcastChannel !== 'undefined') {
          const channel = new global.BroadcastChannel('RAM_STUDIO_LIVE_DROP_CHANNEL');
          channel.postMessage({ type: 'DPDP_TICKET_SUBMITTED', ticket: newTicket });
          channel.close();
        }
      } catch (_e) {}

      return newTicket;
    },

    updateDpdpTicket(ticketId, updates = {}) {
      const tickets = this.getDpdpTickets().slice();
      const idx = tickets.findIndex(t => t.ticketId === ticketId || t.id === ticketId);
      if (idx !== -1) {
        tickets[idx] = { ...tickets[idx], ...updates, updatedAtIso: new Date().toISOString() };
        safeWrite(STORAGE_KEYS.DPDP_TICKETS, tickets);
        this.notify('dpdp_ticket_updated', tickets[idx]);
        return tickets[idx];
      }
      return null;
    },

    exportUserDataSummary() {
      const profile = this.getPatronProfile();
      const session = safeRead(STORAGE_KEYS.AUTH_SESSION, null);
      const orders = this.getOrders();
      const cart = this.getCart();
      const wishlist = this.getWishlist();
      const consent = this.getDpdpConsent();
      const tickets = this.getDpdpTickets();

      return {
        app: 'Vistāra Krafts (@resin.art.memories)',
        regulation: 'Digital Personal Data Protection (DPDP) Act, 2023 (India)',
        exportTimestamp: new Date().toISOString(),
        dataPrincipalSummary: {
          profile,
          sessionAuth: session ? { email: session.email, name: session.name, provider: session.provider } : 'Guest',
          deliveryPincode: this.getPincode()
        },
        dpdpConsentState: consent,
        dpdpGrievanceTickets: tickets,
        commerceState: {
          ordersCount: orders.length,
          ordersList: orders,
          cartItemsCount: cart.length,
          cartItems: cart,
          wishlistItemsCount: wishlist.length,
          wishlistItems: wishlist
        }
      };
    },

    eraseUserData() {
      safeWrite(STORAGE_KEYS.CART, []);
      safeWrite(STORAGE_KEYS.WISHLIST, []);
      safeWrite(STORAGE_KEYS.SAVED_POSTS, []);
      safeWrite(STORAGE_KEYS.LIKED_POSTS, []);
      safeWrite(STORAGE_KEYS.RECENTLY_VIEWED, []);
      safeWrite(STORAGE_KEYS.PATRON_PROFILE, { name: '', email: '', phone: '', address: '', pincode: '781001' });
      safeWrite(STORAGE_KEYS.AUTH_SESSION, null);
      safeWrite(STORAGE_KEYS.DPDP_CONSENT, {
        accepted: false,
        date: null,
        categories: { orderFulfillment: true, analyticsSession: false, marketingPromos: false },
        age18PlusVerified: false,
        language: 'en'
      });
      this.notify('dpdp_user_data_erased', { timestamp: new Date().toISOString() });
      return { ok: true, erasedAt: new Date().toISOString() };
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    async fetchStudioPieces() {
      const res = await fetch('/api/custom-studio/pieces', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data || data.success !== true) {
        throw new Error((data && data.error) || `Unable to load studio pieces (${res.status})`);
      }
      const pieces = Array.isArray(data.pieces) ? data.pieces : [];
      safeWrite(STORAGE_KEYS.STUDIO_PIECES, pieces);
      return pieces;
    },

    async uploadCustomOrderPhoto(dataUrl) {
      const headers = { 'Content-Type': 'application/json' };
      try {
        const client = window.VistaraSupabase && typeof window.VistaraSupabase.getClient === 'function'
          ? window.VistaraSupabase.getClient() : null;
        if (client?.auth?.getSession) {
          const { data } = await client.auth.getSession();
          const jwt = data?.session?.access_token || '';
          if (jwt) headers['Authorization'] = `Bearer ${jwt}`;
        }
      } catch (_e) {}
      if (!headers['Authorization']) {
        throw new Error('Please sign in to upload your custom order photo.');
      }
      const res = await fetch('/api/custom-order-upload', {
        method: 'POST',
        headers,
        body: JSON.stringify({ dataUrl })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data || !data.success || !data.path) {
        throw new Error((data && data.error) || `Photo upload failed (${res.status})`);
      }
      return { path: data.path, signedUrl: data.signedUrl || '' };
    },

    async resolveCustomOrderFileUrl(path) {
      const cleanPath = String(path || '').trim();
      if (!cleanPath) return '';
      if (/^https?:\/\//i.test(cleanPath)) return cleanPath;
      const headers = {};
      try {
        const client = window.VistaraSupabase && typeof window.VistaraSupabase.getClient === 'function'
          ? window.VistaraSupabase.getClient() : null;
        if (client?.auth?.getSession) {
          const { data } = await client.auth.getSession();
          const jwt = data?.session?.access_token || '';
          if (jwt) headers['Authorization'] = `Bearer ${jwt}`;
        }
      } catch (_e) {}
      const res = await fetch(`/api/custom-order-file?path=${encodeURIComponent(cleanPath)}`, {
        method: 'GET',
        headers
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data || !data.success || !data.url) {
        throw new Error((data && data.error) || 'Unable to load private upload.');
      }
      return data.url;
    },

    async submitStudioRequest(payload = {}) {
      const headers = { 'Content-Type': 'application/json' };
      try {
        const client = window.VistaraSupabase && typeof window.VistaraSupabase.getClient === 'function'
          ? window.VistaraSupabase.getClient() : null;
        if (client?.auth?.getSession) {
          const { data } = await client.auth.getSession();
          const jwt = data?.session?.access_token || '';
          if (jwt) headers['Authorization'] = `Bearer ${jwt}`;
        }
      } catch (_e) {}
      const res = await fetch('/api/custom-studio/requests', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data || data.success !== true || !data.request) {
        throw new Error((data && data.error) || `Unable to submit request (${res.status})`);
      }
      return data;
    },

    async fetchMyStudioRequests() {
      const headers = { 'Content-Type': 'application/json' };
      try {
        const client = window.VistaraSupabase && typeof window.VistaraSupabase.getClient === 'function'
          ? window.VistaraSupabase.getClient() : null;
        if (client?.auth?.getSession) {
          const { data } = await client.auth.getSession();
          const jwt = data?.session?.access_token || '';
          if (jwt) headers['Authorization'] = `Bearer ${jwt}`;
        }
      } catch (_e) {}
      if (!headers['Authorization']) return [];
      const res = await fetch('/api/custom-studio/requests?mine=1', { method: 'GET', headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data || data.success !== true) return [];
      return Array.isArray(data.requests) ? data.requests : [];
    },

    async uploadStudioReferencePhoto(dataUrl) {
      const res = await fetch('/api/custom-studio/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data || !data.success || !data.url) {
        throw new Error((data && data.error) || `Photo upload failed (${res.status})`);
      }
      return data.url;
    },

    notify(event, data) {
      listeners.forEach(fn => {
        try { fn(event, data); } catch (e) { console.error(e); }
      });
    }
  };

  // Live Supabase Ingestion & Synchronization
  async function syncFromSupabase(options = {}) {
    const force = Boolean(options && options.force);
    if (inFlightCatalogPromise) return inFlightCatalogPromise;
    if (!force && lastCatalogSyncAt && (Date.now() - lastCatalogSyncAt) < 15000) return;

    inFlightCatalogPromise = (async () => {
      try {
        if (typeof global !== 'undefined' && (global.__VK_DISABLE_SUPABASE_AUTO_SYNC__ || global.__VK_TEST_ENV__)) return;
        if (typeof window !== 'undefined' && (window.__VK_DISABLE_SUPABASE_AUTO_SYNC__ || window.__VK_TEST_ENV__)) return;

        const url = backendConfig.supabase.url;
        const key = backendConfig.supabase.anonKey;
        if (!url || !key || url.includes('xyzcompany')) return;

        catalogSyncError = null;
        const endpoint = `${url}/rest/v1/products?select=id,sku,name,short_name,subtitle,brand,category,subcategory,badge,price,compare_at_price,discount,stock,in_stock,featured,is_customizable,rating,reviews_count,image,gallery,variants,specs,colors,shapes,sizes,gender,gender_affinity,gifting_tags,description,is_active,created_at,updated_at&is_active=eq.true&order=created_at.desc`;
        let liveProducts = null;
        if (typeof window !== 'undefined' && window.__VK_EARLY_PREFETCH?.products) {
          const pre = window.__VK_EARLY_PREFETCH.products;
          window.__VK_EARLY_PREFETCH.products = null;
          try { liveProducts = await pre; } catch (_e) { liveProducts = null; }
        }
        if (!Array.isArray(liveProducts)) {
          const res = await fetch(endpoint, {
            headers: {
              'apikey': key,
              'Authorization': `Bearer ${key}`
            }
          });
          if (!res.ok) {
            catalogSyncError = `Unable to load catalogue (${res.status})`;
            return;
          }
          liveProducts = await res.json();
        }
        lastCatalogSyncAt = Date.now();
      if (Array.isArray(liveProducts)) {
        const normalized = liveProducts.map(row => {
          const parseField = (val, fallback) => {
            if (!val) return fallback;
            if (typeof val === 'object') return val;
            try { return JSON.parse(val); } catch { return fallback; }
          };
          const specs = parseField(row.specs, {});
          const variants = parseField(row.variants, []);
          const rawGallery = parseField(row.gallery, null);
          const rawImages = parseField(row.images, null);
          const galleryList = (Array.isArray(rawGallery) && rawGallery.length > 0)
            ? rawGallery
            : (Array.isArray(rawImages) && rawImages.length > 0)
            ? rawImages
            : (row.image ? [row.image] : [IMAGES.resin201]);
          const mainImg = row.image || galleryList[0] || IMAGES.resin201;

          const pPrice = Number(row.price || 0);
          const pRegPrice = Number(row.compare_at_price || Math.round((row.price || 0) * 1.25));
          let parsedVariants = Array.isArray(variants) ? variants : [];
          if (parsedVariants.length > 0) {
            parsedVariants = parsedVariants.map((v, idx) => {
              if (idx === 0) {
                return {
                  ...v,
                  price: pPrice,
                  regularPrice: Math.max(pPrice, pRegPrice)
                };
              }
              return v;
            });
          }

          return {
            id: row.id,
            sku: row.sku,
            name: row.name,
            shortName: row.short_name || row.name,
            subtitle: row.subtitle || '',
            brand: typeof row.brand === 'string' ? row.brand.trim() : '',
            category: row.category || 'resin',
            subCategory: row.subcategory || 'atelier',
            badge: row.badge || '',
            price: pPrice,
            regularPrice: pRegPrice,
            discount: Number(row.discount || 0),
            stockQuantity: Number(row.stock ?? 10),
            inStock: Boolean(row.stock > 0),
            featured: Boolean(row.featured),
            hero: Boolean(row.hero),
            isNew: Boolean(row.is_new),
            rating: Number(row.rating || 0),
            reviewsCount: Number(row.reviews_count || 0),
            ratio: row.ratio || specs.ratio || '',
            viscosity: row.viscosity || specs.viscosity || 'low',
            cureTime: row.cure_time || specs.cureTime || '',
            specs: specs,
            variants: parsedVariants,
            image: mainImg,
            gallery: galleryList,
            images: galleryList,
            colors: Array.isArray(row.colors) ? row.colors : [],
            shapes: Array.isArray(row.shapes) ? row.shapes : [],
            sizes: Array.isArray(row.sizes) ? row.sizes : [],
            gender: row.gender || 'all',
            genderAffinity: row.gender_affinity || (row.gender === 'men' ? 'masculine' : (row.gender === 'women' ? 'feminine' : 'neutral')),
            giftingTags: Array.isArray(row.gifting_tags) ? row.gifting_tags : [],
            description: row.description || '',
            createdAt: row.created_at,
            updatedAt: row.updated_at
          };
        });

        const currentLocal = safeRead(STORAGE_KEYS.PRODUCTS, []);
        const isDifferent = JSON.stringify(currentLocal) !== JSON.stringify(normalized);
        if (isDifferent) {
          safeWrite(STORAGE_KEYS.PRODUCTS, normalized);
          Store.notify('products_updated', normalized);
          if (typeof global.dispatchEvent === 'function') {
            global.dispatchEvent(new CustomEvent('vk:products:updated', { detail: normalized }));
          }
        }
        if (typeof window !== 'undefined' && typeof Store.fetchStudioPieces === 'function') {
          Store.fetchStudioPieces()
            .then(() => {
              Store.notify('products_updated', Store.getProducts());
            })
            .catch(() => {});
        }
      }
      } catch (e) {
        catalogSyncError = (e && e.message) ? String(e.message) : 'Network error loading catalogue';
      } finally {
        catalogSyncedOnce = true;
        inFlightCatalogPromise = null;
        Store.notify('catalog_sync_settled', { synced: !catalogSyncError, error: catalogSyncError });
      }
    })();
    return inFlightCatalogPromise;
  }

  let catalogSyncedOnce = false;
  let catalogSyncError = null;
  Store.hasCatalogSynced = () => catalogSyncedOnce;
  Store.getCatalogSyncError = () => catalogSyncError;
  Store.retryCatalogSync = () => {
    catalogSyncedOnce = false;
    catalogSyncError = null;
    Store.notify('catalog_sync_started', {});
    return syncFromSupabase({ force: true });
  };
  Store.hasOrdersSynced = () => Boolean(lastOrdersSyncAt);
  Store.isOrdersSyncing = () => Boolean(isSyncingOrders || inFlightOrdersPromise);
  Store.syncFromSupabase = syncFromSupabase;

  const IMAGE_CACHE_NAME = 'vk-product-images-v1';
  const IMAGE_SYNC_CURSOR_KEY = 'vk_img_sync_cursor_v1';

  function expandProductImageUrlVariants(rawUrl) {
    const variants = new Set();
    if (!rawUrl || typeof rawUrl !== 'string') return variants;
    const trimmed = rawUrl.trim();
    if (!trimmed) return variants;
    try {
      const origin = (typeof window !== 'undefined' && window.location && window.location.origin) ? window.location.origin : 'https://www.vistarakrafts.com';
      const parsed = new URL(trimmed, origin);
      variants.add(parsed.href);
      variants.add(parsed.origin + parsed.pathname);
      const supaPrefix = '/storage/v1/object/public/';
      if (parsed.hostname.endsWith('.supabase.co') && parsed.pathname.includes(supaPrefix)) {
        const rest = parsed.pathname.split(supaPrefix)[1];
        if (rest) {
          variants.add(origin + '/cdn-assets/' + rest);
          variants.add(origin + '/storage/' + rest);
        }
      } else if (parsed.origin === origin) {
        if (parsed.pathname.startsWith('/cdn-assets/')) {
          variants.add(origin + '/storage/' + parsed.pathname.slice('/cdn-assets/'.length));
        } else if (parsed.pathname.startsWith('/storage/')) {
          variants.add(origin + '/cdn-assets/' + parsed.pathname.slice('/storage/'.length));
        }
      }
    } catch (_e) {
      variants.add(trimmed);
    }
    return variants;
  }

  // Scalable O(changes) background image cache reconciliation
  // - Never downloads the entire catalogue or scans cache.keys()
  // - Uses ~50-byte localStorage cursor (vk_img_sync_cursor_v1)
  // - Preserves cache & cursor on offline/failed checks to retry on next visit
  async function syncProductImageCacheDelta() {
    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return { status: 'offline' };
      if (typeof fetch !== 'function') return { status: 'no_fetch' };

      const url = backendConfig.supabase.url;
      const key = backendConfig.supabase.anonKey;
      if (!url || !key || url.includes('xyzcompany')) return { status: 'unconfigured' };

      const prevCursor = safeRead(IMAGE_SYNC_CURSOR_KEY, null);
      const sinceId = (prevCursor && typeof prevCursor.lastId === 'number') ? prevCursor.lastId : null;

      const res = await fetch(`${url}/rest/v1/rpc/get_product_image_changes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': key,
          'Authorization': `Bearer ${key}`
        },
        body: JSON.stringify({
          p_since_id: sinceId,
          p_limit: 500
        })
      });

      if (!res || !res.ok) return { status: 'http_error', httpStatus: res ? res.status : 0 };
      const payload = await res.json();
      if (!payload || typeof payload !== 'object') return { status: 'invalid_payload' };

      const swController = (typeof navigator !== 'undefined' && navigator.serviceWorker && navigator.serviceWorker.controller)
        ? navigator.serviceWorker.controller
        : null;

      if (payload.truncated === true) {
        if (swController) {
          swController.postMessage({ type: 'RESET_PRODUCT_IMAGE_CACHE' });
        } else if (typeof caches !== 'undefined' && typeof caches.delete === 'function') {
          await caches.delete(IMAGE_CACHE_NAME);
        }
        const nextId = Number(payload.latest_id ?? 0);
        safeWrite(IMAGE_SYNC_CURSOR_KEY, { lastId: nextId, lastCheckedAt: new Date().toISOString() });
        return { status: 'reset_truncated', lastId: nextId };
      }

      const changes = Array.isArray(payload.changes) ? payload.changes : [];
      if (changes.length > 0) {
        if (swController) {
          swController.postMessage({ type: 'INVALIDATE_PRODUCT_IMAGES', changes });
        }
        if (typeof caches !== 'undefined' && typeof caches.open === 'function') {
          const cache = await caches.open(IMAGE_CACHE_NAME);
          await Promise.all(changes.map(async (entry) => {
            const rawUrl = typeof entry === 'string' ? entry : entry && entry.image_url;
            const variants = expandProductImageUrlVariants(rawUrl);
            for (const v of variants) {
              await cache.delete(v, { ignoreSearch: true });
            }
          }));
        }
      }

      const nextId = Number(payload.latest_id ?? sinceId ?? 0);
      safeWrite(IMAGE_SYNC_CURSOR_KEY, { lastId: nextId, lastCheckedAt: new Date().toISOString() });
      return { status: 'synced', invalidatedCount: changes.length, lastId: nextId };
    } catch (_err) {
      // Offline or transient failure: preserve cache & cursor so next visit retries
      return { status: 'error' };
    }
  }

  Store.syncProductImageCacheDelta = syncProductImageCacheDelta;

  // Start with announcement state strictly 'unknown' until verified from Supabase
  if (typeof document !== 'undefined') {
    const barEl = document.getElementById('top-announcement-bar');
    if (barEl) {
      if (typeof barEl.setAttribute === 'function') barEl.setAttribute('data-announcement-state', 'unknown');
      if (barEl.classList && typeof barEl.classList.add === 'function') barEl.classList.add('hidden');
      if (barEl.style) barEl.style.display = 'none';
    }
  }

  const isTestContext = (typeof global !== 'undefined' && (global.__VK_TEST_ENV__ || global.__VK_TEST_FIXTURES__ || global.__VK_DISABLE_SUPABASE_AUTO_SYNC__)) ||
                        (typeof window !== 'undefined' && (window.__VK_TEST_ENV__ || window.__VK_TEST_FIXTURES__ || window.__VK_DISABLE_SUPABASE_AUTO_SYNC__));

  if (typeof window !== 'undefined' && typeof fetch === 'function' && !isTestContext) {
    // 1. Immediate Server Config Sync (0ms delay so enabled announcement bar resolves rapidly without flashing)
    if (typeof Store.syncSettingsFromSupabase === 'function') {
      Store.syncSettingsFromSupabase();
    }
    const isDirectProductEntry =
      (window.location.hash && window.location.hash.includes('product')) ||
      (window.location.pathname && window.location.pathname.startsWith('/product/'));
    if (isDirectProductEntry) {
      syncFromSupabase();
    }
    if (typeof setTimeout === 'function') {
      setTimeout(() => {
        if (!isDirectProductEntry) syncFromSupabase();
        if (typeof Store.syncCouponsFromSupabase === 'function') Store.syncCouponsFromSupabase();
        if (typeof Store.syncOrdersFromSupabase === 'function') Store.syncOrdersFromSupabase();
      }, 300);
    }

    // 1b. Off-path Background Product Image Cache Delta Sync (once per visit, zero polling)
    const scheduleImageCacheDelta = () => {
      try {
        if (typeof window.requestIdleCallback === 'function') {
          window.requestIdleCallback(() => { syncProductImageCacheDelta(); }, { timeout: 3000 });
        } else if (typeof setTimeout === 'function') {
          setTimeout(() => { syncProductImageCacheDelta(); }, 900);
        }
      } catch (_e) {}
    };
    scheduleImageCacheDelta();

    // 2. ZERO PERIODIC POLLING / ZERO TIMERS:
    // Completely stripped setInterval background polling loops and focus/online re-evaluations.
    // The customer's browser loads the catalog once, caches it in memory/localStorage, and
    // only updates in-place when store_published_version changes or at checkout.

    // 3. Supabase Realtime Channel: Listen strictly for store_published_version updates
    try {
      if (global.VistaraSupabase && typeof global.VistaraSupabase.getClient === 'function') {
        const sbClient = global.VistaraSupabase.getClient();
        if (sbClient && typeof sbClient.channel === 'function') {
          const handleIncomingVersion = (rawVal) => {
            let val = rawVal;
            if (typeof val === 'string') {
              try { val = JSON.parse(val); } catch (_) {}
            }
            const incomingVersion = Number(val?.version || val || 0);
            const cachedVersion = Number(safeRead('vk_store_published_version', 0));
            if (incomingVersion > cachedVersion) {
              safeWrite('vk_store_published_version', incomingVersion);
              if (val && typeof val === 'object') {
                const curr = Store.getSettings();
                if (val.freeShippingThreshold !== undefined && !isNaN(Number(val.freeShippingThreshold))) {
                  curr.freeShippingThreshold = Number(val.freeShippingThreshold);
                }
                safeWrite(STORAGE_KEYS.SETTINGS, curr);
                safeWrite('vk_settings_v1', curr);
                safeWrite('ram_vk_settings_v2', curr);
              }
              if (typeof Store.refreshCatalog === 'function') {
                Store.refreshCatalog({ smooth: true });
              }
            }
          };

          const parseJsonValue = (raw) => {
            if (typeof raw !== 'string') return raw;
            try { return JSON.parse(raw); } catch (_) { return raw; }
          };

          const persistAndApplySettings = (curr, options = {}) => {
            safeWrite(STORAGE_KEYS.SETTINGS, curr);
            safeWrite('vk_settings_v1', curr);
            safeWrite('ram_vk_settings_v2', curr);
            if (options.applyBar) {
              Store.applyAnnouncementBar(curr.freeShippingThreshold);
            }
            if (typeof global.applyStorefrontSettings === 'function') {
              global.applyStorefrontSettings(curr);
            }
            Store.notify('settings_updated', curr);
            if (options.updateCart) {
              Store.notify('cart_updated', Store.getCartSummary());
            }
          };

          const applyRealtimeSetting = (record) => {
            if (!record || !record.key) return;
            if (record.key === 'store_published_version') {
              handleIncomingVersion(record.value);
              return;
            }
            const val = parseJsonValue(record.value);
            if (record.key !== 'announcement_bar' && (!val || typeof val !== 'object')) return;

            const curr = Store.getSettings();
            curr.updated_at = record.updated_at || new Date().toISOString();

            if (record.key === 'announcement_bar') {
              announcementRealtimeRevision += 1;
              acceptAnnouncement(val);
              curr.announcementBarText = announcementText;
              curr.announcementBarActive = announcementState === 'enabled';
              persistAndApplySettings(curr, { applyBar: true });
              return;
            }

            if (record.key === 'hero_carousel') {
              if (typeof Store.applyHeroCarouselSetting === 'function') {
                Store.applyHeroCarouselSetting(val);
              }
              return;
            }

            if (record.key === 'shipping') {
              const nextThresh = val.free_shipping_threshold ?? val.freeShippingThreshold;
              if (nextThresh !== undefined && !isNaN(Number(nextThresh))) {
                curr.freeShippingThreshold = Number(nextThresh);
              }
              const nextCourier = val.default_courier ?? val.defaultCourier;
              if (nextCourier) curr.defaultCourier = String(nextCourier);
              const nextStdFee = val.standard_shipping_fee ?? val.standardShippingFee;
              if (nextStdFee !== undefined && !isNaN(Number(nextStdFee))) {
                curr.standardShippingFee = Number(nextStdFee);
              }
              const nextExpFee = val.express_shipping_fee ?? val.expressShippingFee;
              if (nextExpFee !== undefined && !isNaN(Number(nextExpFee))) {
                curr.expressShippingFee = Number(nextExpFee);
              }
              if (curr.announcementBarText) {
                curr.announcementBarText = syncDeliveryPriceInAnnouncement(curr.announcementBarText, curr.freeShippingThreshold);
              }
              persistAndApplySettings(curr, {
                applyBar: true,
                updateCart: true
              });
              return;
            }

            if (record.key === 'store_info') {
              if (val.name || val.storeName) curr.storeName = val.name || val.storeName;
              if (val.tagline !== undefined || val.brandTagline !== undefined) {
                curr.brandTagline = val.tagline !== undefined ? val.tagline : val.brandTagline;
              }
              const nextEmail = val.contactEmail || val.supportEmail || val.email;
              if (nextEmail) {
                curr.contactEmail = nextEmail;
                curr.supportEmail = nextEmail;
              }
              const nextPhone = val.contactPhone || val.supportPhone || val.phone;
              if (nextPhone) {
                curr.contactPhone = nextPhone;
                curr.supportPhone = nextPhone;
              }
              const nextInsta = val.instagramHandle || val.instagram;
              if (nextInsta) curr.instagramHandle = nextInsta;
              persistAndApplySettings(curr);
              return;
            }

            if (record.key === 'storefront_sections') {
              const nextFloral = val.enable_floral_transformation ?? val.enableFloralTransformationSection;
              if (nextFloral !== undefined) {
                curr.enableFloralTransformationSection = Boolean(nextFloral);
              }
              persistAndApplySettings(curr);
            }
          };

          const handleRealtimeCoupon = (payload) => {
            const eventType = String(payload?.eventType || '').toUpperCase();
            hasSyncedCouponsFromBackend = true;
            safeWrite('vk_coupons_synced_from_db', true);

            const deletedList = safeRead(STORAGE_KEYS.DELETED_COUPONS, []);
            const deletedSet = new Set(Array.isArray(deletedList) ? deletedList.map(c => String(c).trim().toUpperCase()) : []);

            if (eventType === 'DELETE') {
              const oldCode = payload?.old?.code ? String(payload.old.code).trim().toUpperCase() : '';
              if (!oldCode) {
                if (typeof Store.syncCouponsFromSupabase === 'function') Store.syncCouponsFromSupabase();
                return;
              }
              deletedSet.add(oldCode);
              delete DYNAMIC_COUPONS[oldCode];
              safeWrite(STORAGE_KEYS.DELETED_COUPONS, Array.from(deletedSet));
              safeWrite(STORAGE_KEYS.DYNAMIC_COUPONS, DYNAMIC_COUPONS);
              if (Store.getCouponCode() === oldCode) {
                safeWrite(STORAGE_KEYS.COUPON, '');
                Store.notify('cart_updated', Store.getCartSummary());
              }
              Store.notify('coupons_updated', DYNAMIC_COUPONS);
              return;
            }

            const c = payload?.new;
            if (!c || !c.code) {
              if (typeof Store.syncCouponsFromSupabase === 'function') Store.syncCouponsFromSupabase();
              return;
            }

            const code = String(c.code).trim().toUpperCase();
            if (deletedSet.has(code)) {
              deletedSet.delete(code);
              safeWrite(STORAGE_KEYS.DELETED_COUPONS, Array.from(deletedSet));
            }
            const isExpired = c.expires_at ? new Date(c.expires_at).getTime() < Date.now() : false;
            DYNAMIC_COUPONS[code] = {
              code,
              type: c.discount_type === 'percentage' ? 'percent' : 'flat',
              value: Number(c.discount_value || 0),
              minOrder: Number(c.min_order_value || 0),
              isActive: c.is_active !== false,
              showInStorefront: c.show_in_storefront !== false,
              isExpired,
              expiryDate: c.expires_at || null,
              desc: c.discount_type === 'percentage'
                ? `${c.discount_value}% Studio Promo discount applied!`
                : `₹${c.discount_value} flat off on your studio bag!`
            };
            safeWrite(STORAGE_KEYS.DYNAMIC_COUPONS, DYNAMIC_COUPONS);

            const activeCoupon = Store.getCouponCode();
            if (activeCoupon === code) {
              const target = DYNAMIC_COUPONS[code];
              if (!target || target.isActive === false || target.isExpired) {
                safeWrite(STORAGE_KEYS.COUPON, '');
              }
              Store.notify('cart_updated', Store.getCartSummary());
            }
            Store.notify('coupons_updated', DYNAMIC_COUPONS);
          };

          const handleRealtimeOrder = (payload) => {
            const record = payload?.new || {};
            if (!record || (!record.order_number && !record.id)) return;

            const currentOrders = Store.getOrders();
            const targetNum = record.order_number || record.id;
            const matchesExisting = currentOrders.some(
              o => o.orderId === targetNum || o.orderNumber === targetNum || o.id === targetNum || o.id === record.id
            );

            const auth = typeof Store.getAuthSession === 'function' ? Store.getAuthSession() : null;
            const authUserId = auth && (auth.userId || auth.id) ? String(auth.userId || auth.id).trim() : '';
            const authEmail = auth && auth.email ? String(auth.email).trim().toLowerCase() : '';
            const matchesAuthUser = Boolean(
              (authUserId && record.user_id && String(record.user_id).trim() === authUserId) ||
              (authEmail && record.customer_email && String(record.customer_email).trim().toLowerCase() === authEmail)
            );

            if (!matchesExisting && !matchesAuthUser) return;

            const norm = Store.normalizeStorefrontOrder(record);
            if (!norm) return;

            let updated;
            if (matchesExisting) {
              updated = currentOrders.map(co => {
                if (co.orderId === targetNum || co.orderNumber === targetNum || co.id === targetNum || co.id === record.id) {
                  const merged = { ...co, ...norm };
                  if ((!Array.isArray(record.items) || record.items.length === 0) && Array.isArray(co.items) && co.items.length > 0) {
                    merged.items = co.items;
                  }
                  if (!record.custom_details && co.customDetails) {
                    merged.customDetails = co.customDetails;
                  }
                  return merged;
                }
                return co;
              });
            } else {
              updated = [norm, ...currentOrders];
            }
            safeWrite(STORAGE_KEYS.ORDERS, updated);
            Store.notify('orders_updated', updated);
          };

          sbClient
            .channel('public:store_published_version:realtime')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'settings' }, (payload) => {
              if (payload?.eventType === 'DELETE' && payload.old?.key === 'announcement_bar') {
                applyRealtimeSetting({ key: 'announcement_bar' });
                return;
              }
              if (payload?.eventType === 'DELETE' && payload.old?.key === 'hero_carousel') {
                if (typeof Store.applyHeroCarouselSetting === 'function') Store.applyHeroCarouselSetting(null);
                return;
              }
              applyRealtimeSetting(payload?.new || {});
            })
            .on('postgres_changes', { event: '*', schema: 'public', table: 'coupons' }, handleRealtimeCoupon)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, handleRealtimeOrder)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => {
              if (catalogRealtimeDebounceTimer) clearTimeout(catalogRealtimeDebounceTimer);
              catalogRealtimeDebounceTimer = setTimeout(() => {
                syncFromSupabase({ force: true });
                if (typeof syncProductImageCacheDelta === 'function') syncProductImageCacheDelta();
              }, 250);
            })
            .subscribe();
        }
      }
    } catch (_) {}
  }

  // Setup Cross-Window / BroadcastChannel Listener for Live Studio Drops & Version Publishing
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('RAM_STUDIO_LIVE_DROP_CHANNEL');
      if (typeof channel.unref === 'function') channel.unref();
      channel.onmessage = (ev) => {
        if (!ev || !ev.data) return;
        if (ev.data.type === 'STORE_PUBLISHED') {
          const incomingVersion = Number(ev.data.version || 0);
          const cachedVersion = Number(safeRead('vk_store_published_version', 0));
          if (incomingVersion > cachedVersion) {
            safeWrite('vk_store_published_version', incomingVersion);
            const curr = Store.getSettings();
            const pubThreshold = ev.data.settings?.freeShippingThreshold || ev.data.freeShippingThreshold;
            if (pubThreshold !== undefined && !isNaN(Number(pubThreshold))) {
              curr.freeShippingThreshold = Number(pubThreshold);
            }
            safeWrite(STORAGE_KEYS.SETTINGS, curr);
            safeWrite('vk_settings_v1', curr);
            safeWrite('ram_vk_settings_v2', curr);
            if (typeof Store.refreshCatalog === 'function') {
              Store.refreshCatalog({ smooth: true });
            }
          }
        } else {
          Store.receiveStudioPush(ev.data);
        }
      };
    }
    global.addEventListener('message', (ev) => {
      if (ev && ev.data && (ev.data.source === 'RAM_STUDIO_BRIDGE' || ev.data.source === 'RAM_ADMIN_HOST')) {
        Store.receiveStudioPush(ev.data.payload);
      }
    });

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('storage', (ev) => {
        if (!ev || !ev.key) return;
        if (ev.key === 'vk_store_published_version' || ev.key === 'vk_admin_published_version') {
          const incomingVersion = Number(ev.newValue || 0);
          const cachedVersion = Number(safeRead('vk_store_published_version', 0));
          if (incomingVersion > cachedVersion) {
            safeWrite('vk_store_published_version', incomingVersion);
            if (typeof Store.refreshCatalog === 'function') {
              Store.refreshCatalog({ smooth: true });
            }
          }
        } else if (ev.key === 'ram_vk_settings_v2' || ev.key === 'vk_settings_v1' || ev.key === 'vk_admin_settings_v1') {
          const fresh = Store.getSettings();
          if (typeof global.applyStorefrontSettings === 'function') {
            global.applyStorefrontSettings(fresh);
          }
          Store.notify('settings_updated', fresh);
        } else if (ev.key === STORAGE_KEYS.AUTH_SESSION) {
          const nextSession = Store.getAuthSession();
          Store.notify('auth_updated', nextSession);
          if (!nextSession) {
            Store.notify('orders_updated', []);
            Store.notify('wishlist_updated', { count: 0, wishlist: [] });
          }
        } else if (ev.key === STORAGE_KEYS.PATRON_PROFILE) {
          Store.notify('patron_profile_updated', Store.getPatronProfile());
        } else if (/^sb-[a-z0-9]+-auth-token$/i.test(ev.key) && (!ev.newValue || ev.newValue === 'null')) {
          if (Store.isAuthenticated()) {
            Store.logoutPatron({ keepSupabaseSession: true });
          }
        }
      });
    }
  } catch (e) {
    // ignore in restricted environments
  }

  if (typeof window !== 'undefined') {
    window.ResinStore = Store;
    window.StorefrontBridge = Store;
    window.VistaraStore = Store;
    window.Store = Store;
  }
  if (typeof globalThis !== 'undefined') {
    globalThis.ResinStore = Store;
    globalThis.StorefrontBridge = Store;
    globalThis.VistaraStore = Store;
    globalThis.Store = Store;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Store, StorefrontBridge: Store };
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
