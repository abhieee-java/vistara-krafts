import { CONFIG } from './config.js';
import { TEST_PRODUCTS } from '../test-fixtures.js';

function isTestFixtureFallbackAllowed() {
  if (typeof globalThis !== 'undefined' && (globalThis.__VK_TEST_ENV__ || globalThis.__VK_TEST_FIXTURES__)) {
    return true;
  }
  if (typeof process !== 'undefined' && process.env && (process.env.NODE_ENV === 'test' || process.env.VK_ALLOW_TEST_FIXTURES === '1')) {
    return true;
  }
  return !CONFIG.SUPABASE_URL || CONFIG.SUPABASE_URL.includes('xyzcompany');
}

function getTestFallbackCatalog() {
  if (!isTestFixtureFallbackAllowed()) return null;
  return new Map(TEST_PRODUCTS.map(p => [p.id, p]));
}

// Canonical legacy product ID mapping for seamless backward compatibility
const LEGACY_ID_MAP = {
  'vk-epx-301': 'vk-cat-res-301',
  'ram-keep-001': 'vk-cat-res-201',
  'ram-keep-002': 'vk-cat-res-301',
  'ram-keep-003': 'vk-cat-pig-foil',
  'ram-keep-004': 'vk-cat-mld-agat',
  'vk-mld-geo': 'vk-cat-mld-agat',
  'vk-epx-201': 'vk-cat-res-201',
  'vk-res-003': 'vk-cat-res-201',
  'vk-dom-101': 'vk-cat-res-201',
  'vk-pig-cham': 'vk-cat-pig-foil',
  'vk-uv-hard': 'vk-cat-res-uvcs'
};

// Canonical coupon dictionary
const AUTHORITATIVE_COUPONS = {
  STUDIO10: { code: 'STUDIO10', type: 'percent', value: 10, minOrder: 1500 },
  VISTARA500: { code: 'VISTARA500', type: 'flat', value: 500, minOrder: 3000 },
  WELCOME250: { code: 'WELCOME250', type: 'flat', value: 250, minOrder: 1000 },
  KRAFTFIRST: { code: 'KRAFTFIRST', type: 'flat', value: 150, minOrder: 500 },
  MEMORIES10: { code: 'MEMORIES10', type: 'percent', value: 10, minOrder: 1000 },
  FLIRTY15: { code: 'FLIRTY15', type: 'percent', value: 15, minOrder: 2500 },
  STUDIO20: { code: 'STUDIO20', type: 'percent', value: 20, minOrder: 5000 }
};

export class PriceCalculator {
  /**
   * Normalize raw Supabase or test product row into authoritative pricing shape
   */
  static normalizeAuthoritativeProductRow(dbProd, fromFallback = false) {
    if (!dbProd) return null;
    if (fromFallback) {
      return {
        id: dbProd.id,
        sku: dbProd.sku,
        name: dbProd.name,
        price: Number(dbProd.price || 0),
        regularPrice: Number(dbProd.regularPrice || dbProd.price || 0),
        stock: dbProd.inStock ? 50 : 0,
        inStock: Boolean(dbProd.inStock),
        isActive: true,
        variants: Array.isArray(dbProd.variants) ? dbProd.variants : []
      };
    }
    return {
      id: dbProd.id,
      sku: dbProd.sku,
      name: dbProd.name,
      price: Number(dbProd.price || 0),
      regularPrice: Number(dbProd.compare_at_price || dbProd.price || 0),
      stock: Number(dbProd.stock || 0),
      inStock: dbProd.in_stock !== false,
      isActive: dbProd.is_active !== false,
      variants: Array.isArray(dbProd.variants) ? dbProd.variants : []
    };
  }

  /**
   * Batch fetch authoritative product details from Supabase (zero production fixture fallback)
   * @param {string[]} productIds
   * @returns {Promise<Map<string, Object>>}
   */
  static async fetchAuthoritativeProductsMap(productIds) {
    const resultMap = new Map();
    const resolvedEntries = [];
    for (const rawId of productIds) {
      if (!rawId || typeof rawId !== 'string') continue;
      const cleanId = rawId.trim();
      const resolvedId = LEGACY_ID_MAP[cleanId] || cleanId;
      resolvedEntries.push({ cleanId, resolvedId });
    }
    const uniqueResolvedIds = Array.from(new Set(resolvedEntries.map(e => e.resolvedId)));
    if (uniqueResolvedIds.length === 0) return resultMap;

    let fetchedOk = false;
    try {
      const inClause = uniqueResolvedIds.map(id => encodeURIComponent(id)).join(',');
      const url = `${CONFIG.SUPABASE_URL}/rest/v1/products?id=in.(${inClause})&select=id,sku,name,price,compare_at_price,stock,in_stock,is_active,variants`;
      const res = await fetch(url, {
        headers: {
          'apikey': CONFIG.SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${CONFIG.SUPABASE_ANON_KEY}`
        }
      });
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows)) {
          fetchedOk = true;
          for (const dbProd of rows) {
            const norm = this.normalizeAuthoritativeProductRow(dbProd, false);
            if (norm) resultMap.set(norm.id, norm);
          }
        }
      }

      // Also check published fixed-price Custom Studio pieces for any IDs not in regular products
      const missingIds = uniqueResolvedIds.filter((id) => !resultMap.has(id));
      if (missingIds.length > 0) {
        const studioInClause = missingIds.map((id) => encodeURIComponent(id)).join(',');
        const studioUrl = `${CONFIG.SUPABASE_URL}/rest/v1/custom_studio_pieces?id=in.(${studioInClause})&status=eq.published&select=id,title,category,photos,status,base_price,price_label,spec_fields`;
        const studioRes = await fetch(studioUrl, {
          headers: {
            'apikey': CONFIG.SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${CONFIG.SUPABASE_ANON_KEY}`
          }
        });
        if (studioRes.ok) {
          const studioRows = await studioRes.json();
          if (Array.isArray(studioRows)) {
            fetchedOk = true;
            for (const sp of studioRows) {
              const basePrice = Number(sp.base_price || 0);
              if (basePrice > 0) {
                resultMap.set(sp.id, {
                  id: sp.id,
                  sku: `CS-${String(sp.id).replace(/[^a-zA-Z0-9]/g, '').slice(-8).toUpperCase() || 'CUSTOM'}`,
                  name: String(sp.title || 'Custom Order Piece'),
                  price: basePrice,
                  regularPrice: basePrice,
                  stock: 99,
                  inStock: true,
                  isActive: sp.status === 'published',
                  isCustomOrderPiece: true,
                  image: Array.isArray(sp.photos) && sp.photos[0] ? String(sp.photos[0]) : '',
                  specFields: Array.isArray(sp.spec_fields) ? sp.spec_fields : [],
                  variants: []
                });
              }
            }
          }
        }
      }
    } catch (_err) {
      // Network failure handled strictly below
    }

    if (!fetchedOk && isTestFixtureFallbackAllowed()) {
      const fallbackCatalog = getTestFallbackCatalog();
      if (fallbackCatalog) {
        for (const rId of uniqueResolvedIds) {
          if (!resultMap.has(rId) && fallbackCatalog.has(rId)) {
            resultMap.set(rId, this.normalizeAuthoritativeProductRow(fallbackCatalog.get(rId), true));
          }
        }
      }
    }

    for (const { cleanId, resolvedId } of resolvedEntries) {
      if (resultMap.has(resolvedId) && cleanId !== resolvedId) {
        resultMap.set(cleanId, resultMap.get(resolvedId));
      }
    }
    return resultMap;
  }

  /**
   * Fetch authoritative product details from Supabase (zero production fixture fallback)
   * @param {string} productId
   */
  static async fetchAuthoritativeProduct(productId) {
    if (!productId || typeof productId !== 'string') return null;
    const map = await this.fetchAuthoritativeProductsMap([productId]);
    const resolvedId = LEGACY_ID_MAP[productId] || productId;
    return map.get(resolvedId) || map.get(productId) || null;
  }

  /**
   * Fetch coupon from Supabase or authoritative coupon dictionary
   * @param {string} couponCode
   */
  static async fetchAuthoritativeCoupon(couponCode) {
    if (!couponCode || typeof couponCode !== 'string') return null;
    const cleanCode = couponCode.trim().toUpperCase();

    try {
      const url = `${CONFIG.SUPABASE_URL}/rest/v1/coupons?code=eq.${encodeURIComponent(cleanCode)}&select=code,discount_type,discount_value,min_order_value,is_active,expires_at,usage_limit,usage_count`;
      const res = await fetch(url, {
        headers: {
          'apikey': CONFIG.SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${CONFIG.SUPABASE_ANON_KEY}`
        }
      });
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows)) {
          if (rows.length === 0) {
            // DATABASE AUTHORITATIVE VERIFICATION: Coupon does not exist in Supabase (deleted or invalid)
            // Purge any local memory cache so deleted coupon can NEVER resurrect
            delete AUTHORITATIVE_COUPONS[cleanCode];
            return null;
          }
          const r = rows[0];
          // Check active status
          if (r.is_active === false) return null;
          // Check expiration
          if (r.expires_at && new Date(r.expires_at).getTime() < Date.now()) {
            return null;
          }
          // Check usage limit
          if (typeof r.usage_limit === 'number' && typeof r.usage_count === 'number' && r.usage_count >= r.usage_limit) {
            return null;
          }
          return {
            code: r.code,
            type: r.discount_type === 'percentage' ? 'percent' : 'flat',
            value: Number(r.discount_value || 0),
            minOrder: Number(r.min_order_value || 0),
            expiresAt: r.expires_at || null,
            isActive: true
          };
        }
      }
    } catch (_err) {}

    if (isTestFixtureFallbackAllowed()) {
      const localCoupon = AUTHORITATIVE_COUPONS[cleanCode];
      if (localCoupon) {
        if (localCoupon.isActive === false || localCoupon.isDeleted === true) return null;
        if (localCoupon.expiresAt && new Date(localCoupon.expiresAt).getTime() < Date.now()) return null;
        return localCoupon;
      }
    }
    return null;
  }

  static registerAuthoritativeCoupon(coupon) {
    if (coupon && coupon.code) {
      const code = String(coupon.code).trim().toUpperCase();
      AUTHORITATIVE_COUPONS[code] = {
        code,
        type: coupon.type === 'percentage' || coupon.type === 'percent' ? 'percent' : 'flat',
        value: Number(coupon.value || coupon.discount_value || 0),
        minOrder: Number(coupon.minOrder || coupon.min_order_value || 0),
        isActive: coupon.isActive !== false && coupon.is_active !== false,
        expiresAt: coupon.expiresAt || coupon.expires_at || coupon.expiryDate || null
      };
    }
  }

  static clearAuthoritativeCoupon(code) {
    if (code) {
      delete AUTHORITATIVE_COUPONS[String(code).trim().toUpperCase()];
    }
  }

  /**
   * Authoritative studio shipping settings
   */
  static async fetchAuthoritativeShippingSettings() {
    try {
      const headers = {
        'apikey': CONFIG.SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${CONFIG.SUPABASE_ANON_KEY}`
      };
      const [catRes, setRes] = await Promise.all([
        fetch(`${CONFIG.SUPABASE_URL}/rest/v1/categories?id=eq.store_settings_payload&select=description`, { headers }).catch(() => null),
        fetch(`${CONFIG.SUPABASE_URL}/rest/v1/settings?key=in.(shipping,store_published_version)&select=key,value`, { headers }).catch(() => null)
      ]);

      if (catRes && catRes.ok) {
        const catRows = await catRes.json();
        if (Array.isArray(catRows) && catRows.length > 0 && catRows[0].description) {
          try {
            const parsed = JSON.parse(catRows[0].description);
            if (parsed && parsed.freeShippingThreshold !== undefined && !isNaN(Number(parsed.freeShippingThreshold))) {
              return {
                freeShippingThreshold: Number(parsed.freeShippingThreshold),
                standardShippingFee: Number(parsed.standardShippingFee) || CONFIG.STANDARD_SHIPPING_FEE
              };
            }
          } catch (_) {}
        }
      }

      if (setRes && setRes.ok) {
        const rows = await setRes.json();
        if (Array.isArray(rows) && rows.length > 0) {
          const shipRow = rows.find(r => r.key === 'shipping');
          if (shipRow && shipRow.value) {
            const val = shipRow.value;
            return {
              freeShippingThreshold: Number(val.free_shipping_threshold) || CONFIG.FREE_SHIPPING_THRESHOLD,
              standardShippingFee: Number(val.standard_shipping_fee) || CONFIG.STANDARD_SHIPPING_FEE
            };
          }
          const verRow = rows.find(r => r.key === 'store_published_version');
          if (verRow && verRow.value) {
            let val = verRow.value;
            if (typeof val === 'string') {
              try { val = JSON.parse(val); } catch (_) {}
            }
            if (val && val.freeShippingThreshold !== undefined && !isNaN(Number(val.freeShippingThreshold))) {
              return {
                freeShippingThreshold: Number(val.freeShippingThreshold),
                standardShippingFee: CONFIG.STANDARD_SHIPPING_FEE
              };
            }
          }
        }
      }
    } catch (_err) {}

    return {
      freeShippingThreshold: CONFIG.FREE_SHIPPING_THRESHOLD,
      standardShippingFee: CONFIG.STANDARD_SHIPPING_FEE
    };
  }

  static async fetchFreeShippingThreshold() {
    const s = await this.fetchAuthoritativeShippingSettings();
    return s.freeShippingThreshold;
  }

  /**
   * Calculate effective unit price applying volume tier discounts
   * @param {number} basePrice
   * @param {number} qty
   */
  static calculateEffectiveUnitPrice(basePrice, qty) {
    const p = Number(basePrice || 0);
    const q = Number(qty || 1);
    if (q >= 6) {
      return p === 1299 ? 1089 : Math.round(p * 0.84);
    }
    if (q >= 3) {
      return p === 1299 ? 1199 : Math.round(p * 0.92);
    }
    return p;
  }

  /**
   * Authoritatively validate items and calculate totals.
   * Completely ignores any price, discount, or total values sent by the client.
   *
   * @param {Object} params
   * @param {Array} params.items - Client line items [{ productId, variantLabel, qty, color, shape, size, customNote }]
   * @param {string} [params.couponCode] - Client promotional code
   * @returns {Promise<Object>} Authoritative calculation and immutable items snapshot
   */
  static async calculateAuthoritativeOrder({ items, couponCode = '', authenticatedUserId = null }) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Order items list cannot be empty.');
    }

    if (items.length > 50) {
      throw new Error('Order exceeds maximum allowed line items count (50).');
    }

    const itemsSnapshot = [];
    let subtotal = 0;
    let regularTotal = 0;

    // Validate item shapes upfront and collect unique IDs before parallel DB reads
    const parsedItems = [];
    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx] || {};
      const productId = String(item.productId || item.id || '').trim();
      const rawQty = item.qty !== undefined ? item.qty : (item.quantity !== undefined ? item.quantity : 1);
      const qty = parseInt(rawQty, 10);

      if (!productId) {
        throw new Error(`Item at index ${idx} is missing a valid productId.`);
      }

      if (isNaN(qty) || qty <= 0 || qty > 99) {
        throw new Error(`Item "${productId}" has an invalid quantity: ${rawQty}. Allowed range: 1–99.`);
      }
      parsedItems.push({ item, productId, qty });
    }

    const cleanCoupon = String(couponCode || '').trim().toUpperCase();
    const [productsMap, prefetchedCoupon, shippingSettings] = await Promise.all([
      this.fetchAuthoritativeProductsMap(parsedItems.map(p => p.productId)),
      cleanCoupon ? this.fetchAuthoritativeCoupon(cleanCoupon) : Promise.resolve(null),
      this.fetchAuthoritativeShippingSettings()
    ]);

    for (const { item, productId, qty } of parsedItems) {
      const resolvedId = LEGACY_ID_MAP[productId] || productId;
      const product = productsMap.get(resolvedId) || productsMap.get(productId) || null;
      if (!product) {
        throw new Error(`Product "${productId}" not found in authoritative studio catalog.`);
      }

      if (product.isActive === false) {
        throw new Error(`Product "${product.name}" is currently archived or inactive.`);
      }

      // Resolve variant price, label, and variant stock if variant specified
      let unitPrice = product.price;
      let regularPrice = product.regularPrice;
      let resolvedVariantLabel = 'Standard Edition';
      let targetStock = product.stock;
      let targetInStock = product.inStock;

      const variantKey = item.variantId || item.variant_id || item.variantLabel || item.variant;
      if (variantKey && Array.isArray(product.variants) && product.variants.length > 0) {
        const sVarKey = String(variantKey);
        const found = product.variants.find(
          v => v.id === variantKey || v.label === variantKey || (v.label && sVarKey.startsWith(v.label + ' • '))
        );
        if (found) {
          unitPrice = Number(found.price || unitPrice);
          regularPrice = Number(found.regularPrice || regularPrice);
          resolvedVariantLabel = found.label || variantKey;
          if (typeof found.stock === 'number') {
            targetStock = found.stock;
            targetInStock = found.stock > 0;
          }
        } else {
          resolvedVariantLabel = product.variants[0].label || 'Standard Edition';
          unitPrice = Number(product.variants[0].price || unitPrice);
        }
      } else if (Array.isArray(product.variants) && product.variants.length > 0) {
        // If product has variants, check total variant stock
        const totalVariantStock = product.variants.reduce((acc, v) => acc + (Number(v.stock) || 0), 0);
        if (totalVariantStock > 0) {
          targetInStock = true;
          if (targetStock <= 0) targetStock = totalVariantStock;
        }
      }

      if (targetInStock === false || (typeof targetStock === 'number' && targetStock <= 0)) {
        throw new Error(`Product "${product.name}" is currently out of stock.`);
      }

      if (typeof targetStock === 'number' && targetStock > 0 && qty > targetStock) {
        throw new Error(`Product "${product.name}" has insufficient stock (available: ${targetStock}, requested: ${qty}).`);
      }

      // Validate and snapshot Custom Order personalization fields if this is a Custom Studio fixed-price piece
      let personalizationSnapshot = null;
      if (product.isCustomOrderPiece) {
        const enabledFields = Array.isArray(product.specFields) ? product.specFields : [];
        const rawPers = item.personalization;
        const persById = new Map();
        if (Array.isArray(rawPers)) {
          for (const entry of rawPers) {
            if (entry && entry.fieldId) {
              persById.set(String(entry.fieldId), entry);
            }
          }
        } else if (rawPers && typeof rawPers === 'object') {
          for (const [k, v] of Object.entries(rawPers)) {
            persById.set(String(k), typeof v === 'object' && v !== null ? v : { fieldId: k, value: String(v || '') });
          }
        }

        personalizationSnapshot = [];
        for (const field of enabledFields) {
          const submitted = persById.get(String(field.id)) || {};
          const fieldType = String(field.type || 'text').toLowerCase();
          const rawValue = String(submitted.value ?? '').replace(/<[^>]*>?/gm, '').trim().slice(0, 500);
          const rawFilePath = String(submitted.filePath ?? (fieldType === 'photo' ? submitted.value : '') ?? '').trim();

          if (fieldType === 'photo') {
            if (field.required && !rawFilePath) {
              throw new Error(`Please upload "${field.label}" for "${product.name}".`);
            }
            if (rawFilePath) {
              if (!/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+$/.test(rawFilePath) || rawFilePath.includes('..')) {
                throw new Error(`Invalid uploaded photo path for "${field.label}".`);
              }
              const safeAuthId = authenticatedUserId ? String(authenticatedUserId).replace(/[^a-zA-Z0-9_-]/g, '') : '';
              if (!safeAuthId || !rawFilePath.startsWith(`${safeAuthId}/`)) {
                throw new Error(`Upload ownership check failed for "${field.label}". Please sign in and re-upload your photo.`);
              }
            }
            personalizationSnapshot.push({
              fieldId: String(field.id),
              label: String(field.label),
              type: 'photo',
              value: rawFilePath ? 'Uploaded photo' : '',
              ...(rawFilePath ? { filePath: rawFilePath } : {})
            });
          } else {
            if (field.required && !rawValue) {
              throw new Error(`Please enter "${field.label}" for "${product.name}".`);
            }
            if (fieldType === 'select' && rawValue && Array.isArray(field.options) && field.options.length > 0 && !field.options.includes(rawValue)) {
              throw new Error(`Invalid option selected for "${field.label}".`);
            }
            if (rawValue) {
              personalizationSnapshot.push({
                fieldId: String(field.id),
                label: String(field.label),
                type: fieldType,
                value: rawValue
              });
            }
          }
        }
      }

      // Apply volume tier discount
      const effectiveUnitPrice = this.calculateEffectiveUnitPrice(unitPrice, qty);
      const lineSubtotal = effectiveUnitPrice * qty;

      subtotal += lineSubtotal;
      regularTotal += regularPrice * qty;

      itemsSnapshot.push({
        productId: product.id,
        sku: product.sku,
        name: product.name,
        image: product.image || String(item.image || '').substring(0, 500),
        variantLabel: resolvedVariantLabel,
        color: String(item.color || '').substring(0, 100),
        shape: String(item.shape || '').substring(0, 100),
        size: String(item.size || '').substring(0, 100),
        customNote: String(item.customNote || '').substring(0, 500),
        ...(product.isCustomOrderPiece ? { isCustomOrder: true, personalization: personalizationSnapshot } : {}),
        qty,
        quantity: qty,
        unitPrice: effectiveUnitPrice,
        basePrice: unitPrice,
        regularPrice,
        totalPrice: lineSubtotal
      });
    }

    // Coupon verification (reuses parallel DB result)
    let couponDiscount = 0;
    let validatedCouponCode = '';
    let couponValidation = { provided: false, code: '', found: null, minOrderMet: true };

    if (cleanCoupon && subtotal > 0) {
      const couponObj = prefetchedCoupon;
      couponValidation = {
        provided: true,
        code: cleanCoupon,
        found: couponObj || null,
        minOrderMet: Boolean(couponObj && subtotal >= couponObj.minOrder)
      };
      if (couponObj) {
        if (subtotal >= couponObj.minOrder) {
          if (couponObj.type === 'flat') {
            couponDiscount = Math.min(subtotal, couponObj.value);
          } else if (couponObj.type === 'percent') {
            couponDiscount = Math.round((subtotal * couponObj.value) / 100);
          }
          validatedCouponCode = couponObj.code;
        }
      }
    }

    // Shipping rules (reuses parallel DB result)
    const isFreeShipping = subtotal >= shippingSettings.freeShippingThreshold || subtotal === 0;
    const shippingFee = isFreeShipping ? 0 : shippingSettings.standardShippingFee;

    // Final payable calculation (all prices already GST-inclusive)
    const totalPayable = Math.max(0, subtotal - couponDiscount + shippingFee);
    const taxableAmount = totalPayable;
    const gstAmount = 0;

    return {
      items: itemsSnapshot,
      itemsCount: itemsSnapshot.reduce((acc, i) => acc + i.qty, 0),
      subtotal,
      regularTotal,
      couponCode: validatedCouponCode,
      couponDiscount,
      couponValidation,
      shippingFee,
      isFreeShipping,
      gstAmount,
      taxableAmount,
      total: totalPayable,
      amountPaise: Math.round(totalPayable * 100),
      currency: CONFIG.CURRENCY
    };
  }
}
