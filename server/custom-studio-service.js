import crypto from 'node:crypto';
import { CONFIG } from './config.js';

const STUDIO_PIECES_SETTINGS_KEY = 'custom_studio_pieces_v1';
const STUDIO_REQUEST_PREFIX = '[STUDIO_REQUEST_V1]';

let settingsWriteChain = Promise.resolve();
function withSettingsLock(fn) {
  const next = settingsWriteChain.then(fn, fn);
  settingsWriteChain = next.catch(() => {});
  return next;
}

function getAuthKey() {
  return CONFIG.SUPABASE_SERVICE_ROLE_KEY || CONFIG.SUPABASE_ANON_KEY;
}

function isMissingTableError(errText) {
  const s = String(errText || '');
  return s.includes('42P01') || s.includes('PGRST205') || s.includes('Could not find the table');
}

function sanitizeText(val, max = 300) {
  return String(val || '').replace(/<[^>]*>?/gm, '').trim().slice(0, max);
}

function sanitizePhotoList(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((u) => String(u || '').trim())
    .filter((u) => /^https?:\/\//i.test(u) || u.startsWith('/'))
    .slice(0, 8);
}

function normalizeSpecFields(rawFields) {
  if (!Array.isArray(rawFields)) return [];
  return rawFields
    .slice(0, 12)
    .map((f, idx) => {
      const label = sanitizeText(f?.label, 80);
      if (!label) return null;
      const type = ['text', 'textarea', 'select', 'photo', 'date'].includes(String(f?.type || '').toLowerCase())
        ? String(f.type).toLowerCase()
        : 'text';
      const id = sanitizeText(f?.id || `field_${idx + 1}`, 48).replace(/[^a-zA-Z0-9_-]/g, '_') || `field_${idx + 1}`;
      const options = type === 'select' && Array.isArray(f?.options)
        ? f.options.map((o) => sanitizeText(o, 60)).filter(Boolean).slice(0, 20)
        : [];
      return {
        id,
        label,
        type,
        required: Boolean(f?.required),
        placeholder: sanitizeText(f?.placeholder || '', 100),
        options
      };
    })
    .filter(Boolean);
}

export function normalizeStudioPiece(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const basePrice = Math.max(0, Number(raw.basePrice ?? raw.base_price ?? 0) || 0);
  const rawRegular = raw.regularPrice ?? raw.regular_price;
  const parsedRegular = rawRegular !== null && rawRegular !== undefined && String(rawRegular).trim() !== ''
    ? Math.max(0, Number(rawRegular) || 0)
    : 0;
  const regularPrice = parsedRegular > 0 ? parsedRegular : null;
  const badge = sanitizeText(raw.badge ?? '', 40);
  const priceLabel = sanitizeText(raw.priceLabel ?? raw.price_label ?? '', 60);
  const enableBulkDiscount = Boolean(raw.enableBulkDiscount ?? raw.enable_bulk_discount ?? false);
  return {
    id: sanitizeText(raw.id || '', 64),
    title: sanitizeText(raw.title || '', 120),
    category: sanitizeText(raw.category || 'Varmala Frames', 60) || 'Varmala Frames',
    shortDescription: sanitizeText(raw.shortDescription ?? raw.short_description ?? '', 300),
    photos: sanitizePhotoList(raw.photos),
    status: raw.status === 'published' ? 'published' : 'draft',
    basePrice,
    regularPrice,
    badge,
    priceLabel,
    enableBulkDiscount,
    specFields: normalizeSpecFields(raw.specFields ?? raw.spec_fields),
    sortOrder: Number(raw.sortOrder ?? raw.sort_order ?? 0) || 0,
    createdAt: raw.createdAt || raw.created_at || new Date().toISOString(),
    updatedAt: raw.updatedAt || raw.updated_at || new Date().toISOString()
  };
}

export class CustomStudioService {
  static async supaRest(endpoint, method = 'GET', body = null, customHeaders = {}) {
    const key = getAuthKey();
    const res = await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/${endpoint}`, {
      method,
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: method === 'POST' || method === 'PATCH' ? 'return=representation' : 'return=minimal',
        ...customHeaders
      },
      body: body !== null ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    if (!res.ok) {
      return { error: text || `HTTP ${res.status}`, status: res.status };
    }
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (_e) { data = text; }
    return { data, status: res.status };
  }

  static async verifyAdminToken(token) {
    const clean = String(token || '').trim();
    if (!clean) return false;
    // Check via get_admin_orders or admin_get_account_deletion_requests RPC (authoritative admin_auth session check)
    try {
      const key = getAuthKey();
      const res = await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/rpc/get_admin_orders`, {
        method: 'POST',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ p_token: clean })
      });
      if (res.ok) return true;
      const errBody = await res.text();
      // Only accept if not Access Denied
      if (errBody && errBody.includes('Access Denied')) return false;
    } catch (_e) {}
    return false;
  }

  static async listPieces({ includeDrafts = false, adminToken = '' } = {}) {
    if (includeDrafts) {
      const isAdmin = await this.verifyAdminToken(adminToken);
      if (!isAdmin) {
        const err = new Error('Administrator authorization required to view drafts.');
        err.statusCode = 401;
        throw err;
      }
    }

    // Try dedicated table first
    const tableRes = await this.supaRest(
      includeDrafts
        ? 'custom_studio_pieces?select=*&order=sort_order.asc,created_at.desc'
        : 'custom_studio_pieces?select=*&status=eq.published&order=sort_order.asc,created_at.desc'
    );
    if (!tableRes.error && Array.isArray(tableRes.data)) {
      return tableRes.data.map(normalizeStudioPiece).filter(Boolean);
    }

    // Fallback to settings store when SQL migration table has not been applied yet
    if (!tableRes.error || isMissingTableError(tableRes.error)) {
      const settingsRes = await this.supaRest(`settings?key=eq.${STUDIO_PIECES_SETTINGS_KEY}&select=value`);
      if (settingsRes.error) {
        throw new Error(`Unable to fetch studio pieces: ${settingsRes.error}`);
      }
      const row = Array.isArray(settingsRes.data) ? settingsRes.data[0] : null;
      const list = (row && row.value && Array.isArray(row.value.pieces))
        ? row.value.pieces.map(normalizeStudioPiece).filter(Boolean)
        : [];
      return includeDrafts ? list : list.filter((p) => p.status === 'published');
    }

    throw new Error(`Unable to fetch studio pieces: ${tableRes.error}`);
  }

  static async upsertPiece(payload = {}, adminToken = '') {
    const isAdmin = await this.verifyAdminToken(adminToken);
    if (!isAdmin) {
      const err = new Error('Administrator authorization required.');
      err.statusCode = 401;
      throw err;
    }

    const title = sanitizeText(payload.title, 120);
    if (!title || title.length < 2) {
      throw new Error('Studio piece title is required (minimum 2 characters).');
    }

    const nextStatus = payload.status === 'published' ? 'published' : 'draft';
    const nextPrice = Math.max(0, Number(payload.basePrice ?? payload.base_price ?? 0) || 0);
    if (nextStatus === 'published' && nextPrice <= 0) {
      throw new Error('A valid price greater than ₹0 is required before publishing.');
    }

    const id = sanitizeText(payload.id, 64) || `csp_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const nowIso = new Date().toISOString();
    const normalized = normalizeStudioPiece({
      id,
      title,
      category: payload.category,
      shortDescription: payload.shortDescription ?? payload.short_description,
      photos: payload.photos,
      status: nextStatus,
      basePrice: nextPrice,
      regularPrice: payload.regularPrice ?? payload.regular_price ?? null,
      badge: sanitizeText(payload.badge ?? '', 40),
      priceLabel: sanitizeText(payload.priceLabel ?? payload.price_label ?? '', 60),
      enableBulkDiscount: Boolean(payload.enableBulkDiscount ?? payload.enable_bulk_discount ?? false),
      specFields: payload.specFields ?? payload.spec_fields,
      sortOrder: payload.sortOrder ?? payload.sort_order ?? 0,
      createdAt: payload.createdAt || nowIso,
      updatedAt: nowIso
    });

    // Try RPC first
    const key = getAuthKey();
    const rpcRes = await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/rpc/admin_upsert_studio_piece`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_piece: {
          id: normalized.id,
          title: normalized.title,
          category: normalized.category,
          shortDescription: normalized.shortDescription,
          photos: normalized.photos,
          status: normalized.status,
          basePrice: normalized.basePrice,
          regularPrice: normalized.regularPrice,
          badge: normalized.badge,
          priceLabel: normalized.priceLabel,
          enableBulkDiscount: normalized.enableBulkDiscount,
          specFields: normalized.specFields,
          sortOrder: normalized.sortOrder
        },
        p_token: adminToken
      })
    });
    if (rpcRes.ok) {
      const rpcData = await rpcRes.json();
      return normalizeStudioPiece(rpcData);
    }

    const rpcErrText = await rpcRes.text();
    if (!isMissingTableError(rpcErrText) && !rpcErrText.includes('admin_upsert_studio_piece') && !rpcErrText.includes('PGRST202')) {
      throw new Error(`Failed to save studio piece: ${rpcErrText}`);
    }

    // Seamless settings fallback when migration has not been run yet
    return withSettingsLock(async () => {
      const current = await this.listPieces({ includeDrafts: true, adminToken });
      const existingIdx = current.findIndex((p) => p.id === normalized.id);
      if (existingIdx >= 0) {
        normalized.createdAt = current[existingIdx].createdAt || normalized.createdAt;
        current[existingIdx] = normalized;
      } else {
        current.unshift(normalized);
      }

      const upsertRes = await this.supaRest('settings', 'POST', {
        key: STUDIO_PIECES_SETTINGS_KEY,
        value: { pieces: current, updated_at: nowIso },
        description: 'Vistāra Krafts Custom Studio v1 pieces catalog'
      }, { Prefer: 'resolution=merge-duplicates,return=representation' });

      if (upsertRes.error) {
        throw new Error(`Failed to persist studio piece: ${upsertRes.error}`);
      }
      return normalized;
    });
  }

  static async deletePiece(pieceId, adminToken = '') {
    const isAdmin = await this.verifyAdminToken(adminToken);
    if (!isAdmin) {
      const err = new Error('Administrator authorization required.');
      err.statusCode = 401;
      throw err;
    }
    const cleanId = sanitizeText(pieceId, 64);
    if (!cleanId) throw new Error('Piece id is required.');

    const delRes = await this.supaRest(`custom_studio_pieces?id=eq.${encodeURIComponent(cleanId)}`, 'DELETE');
    if (!delRes.error) return { deleted: true, id: cleanId };

    return withSettingsLock(async () => {
      const current = await this.listPieces({ includeDrafts: true, adminToken });
      const filtered = current.filter((p) => p.id !== cleanId);
      const nowIso = new Date().toISOString();
      const saveRes = await this.supaRest('settings', 'POST', {
        key: STUDIO_PIECES_SETTINGS_KEY,
        value: { pieces: filtered, updated_at: nowIso },
        description: 'Vistāra Krafts Custom Studio v1 pieces catalog'
      }, { Prefer: 'resolution=merge-duplicates,return=representation' });
      if (saveRes.error) throw new Error(`Failed to delete studio piece: ${saveRes.error}`);
      return { deleted: true, id: cleanId };
    });
  }

  static async verifySupabaseUserJwt(jwt) {
    const token = String(jwt || '').trim();
    if (!token) return null;
    try {
      const res = await fetch(`${CONFIG.SUPABASE_URL}/auth/v1/user`, {
        method: 'GET',
        headers: {
          apikey: CONFIG.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`
        }
      });
      if (!res.ok) return null;
      const user = await res.json();
      if (!user || !user.id) return null;
      return { id: String(user.id), email: String(user.email || '').toLowerCase() };
    } catch (_e) {
      return null;
    }
  }

  static async submitRequest(payload = {}, userJwt = '') {
    const requestType = payload.requestType === 'general' ? 'general' : 'piece';
    const customerName = sanitizeText(payload.customerName || payload.name, 80);
    const rawPhoneInput = String(payload.phone ?? '').trim();
    const phone = rawPhoneInput.replace(/^\+91\s?/, '');
    const customerEmail = sanitizeText(payload.customerEmail || payload.email || '', 120).toLowerCase();
    const shippingAddress = sanitizeText(payload.shippingAddress || payload.address || '', 220);
    const pincode = String(payload.pincode || '').replace(/\D/g, '').slice(0, 6);
    const notes = sanitizeText(payload.notes || payload.details || '', 1000);
    const idempotencyKey = sanitizeText(payload.idempotencyKey || '', 80) || null;
    const referencePhotos = sanitizePhotoList(payload.referencePhotos);

    if (!customerName || customerName.length < 2) {
      throw new Error('Please enter your name (minimum 2 characters).');
    }
    if (!/^[0-9]{10}$/.test(phone)) {
      throw new Error('Please enter a valid 10-digit Indian mobile number (digits only).');
    }
    if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    if (pincode && !/^[1-9][0-9]{5}$/.test(pincode)) {
      throw new Error('Please enter a valid 6-digit Indian PIN code.');
    }

    let pieceSnapshot = {};
    const configuredValues = {};

    if (requestType === 'piece') {
      const pieceId = sanitizeText(payload.pieceId, 64);
      if (!pieceId) {
        throw new Error('Please select a published studio piece to request.');
      }
      const publishedPieces = await this.listPieces({ includeDrafts: false });
      const piece = publishedPieces.find((p) => p.id === pieceId);
      if (!piece) {
        throw new Error('Selected studio piece is unavailable or not published.');
      }

      const submittedFields = (payload.configuredValues && typeof payload.configuredValues === 'object')
        ? payload.configuredValues
        : {};

      for (const field of piece.specFields) {
        const rawVal = submittedFields[field.id] ?? submittedFields[field.label] ?? '';
        const cleanVal = sanitizeText(rawVal, 300);
        if (field.required && !cleanVal) {
          throw new Error(`Please provide "${field.label}".`);
        }
        if (cleanVal) {
          configuredValues[field.label] = cleanVal;
        }
      }

      pieceSnapshot = {
        id: piece.id,
        title: piece.title,
        category: piece.category,
        shortDescription: piece.shortDescription,
        photo: piece.photos[0] || '',
        basePrice: Number(piece.basePrice || 0),
        priceLabel: piece.priceLabel || 'Quote on review',
        specFields: piece.specFields
      };
    } else {
      if (!notes || notes.length < 5) {
        throw new Error('Please describe what custom keepsake you have in mind.');
      }
      pieceSnapshot = {
        id: 'general',
        title: 'General Custom Studio Enquiry',
        category: sanitizeText(payload.category || 'General Enquiry', 60),
        shortDescription: 'Bespoke studio commission enquiry',
        photo: '',
        basePrice: 0,
        priceLabel: 'Quote on review',
        specFields: []
      };
    }

    const authUser = userJwt ? await this.verifySupabaseUserJwt(userJwt) : null;
    const requestId = `csr_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
    const requestNumber = `REQ-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const nowIso = new Date().toISOString();
    const snapWithMeta = {
      ...pieceSnapshot,
      _customerMeta: {
        shippingAddress,
        pincode
      }
    };

    const record = {
      id: requestId,
      request_number: requestNumber,
      idempotency_key: idempotencyKey,
      request_type: requestType,
      piece_id: requestType === 'piece' ? pieceSnapshot.id : null,
      piece_snapshot: snapWithMeta,
      customer_name: customerName,
      customer_email: customerEmail || (authUser ? authUser.email : ''),
      phone,
      shipping_address: shippingAddress,
      pincode,
      configured_values: configuredValues,
      notes,
      reference_photos: referencePhotos,
      status: 'new',
      user_id: authUser ? authUser.id : null,
      created_at: nowIso,
      updated_at: nowIso
    };

    // 1. Check idempotency in dedicated table first
    if (idempotencyKey) {
      const existingTable = await this.supaRest(`custom_studio_requests?idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&select=*`);
      if (!existingTable.error && Array.isArray(existingTable.data) && existingTable.data.length > 0) {
        return { request: this.normalizeRequest(existingTable.data[0]), idempotentReuse: true };
      }
    }

    let insertRes = await this.supaRest('custom_studio_requests', 'POST', record);
    if (insertRes.error && (String(insertRes.error).includes('PGRST204') || String(insertRes.error).includes('42703'))) {
      const v1Record = { ...record };
      delete v1Record.shipping_address;
      delete v1Record.pincode;
      insertRes = await this.supaRest('custom_studio_requests', 'POST', v1Record);
    }
    if (!insertRes.error && Array.isArray(insertRes.data) && insertRes.data[0]) {
      return { request: this.normalizeRequest(insertRes.data[0]), idempotentReuse: false };
    }

    // Fallback to existing custom_mockups table when custom_studio_requests table is not yet created
    if (insertRes.error && !isMissingTableError(insertRes.error)) {
      throw new Error(`Unable to submit studio request: ${insertRes.error}`);
    }

    if (idempotencyKey) {
      const existingMockup = await this.supaRest(
        `custom_mockups?notes=like.*${encodeURIComponent(idempotencyKey)}*&select=*`
      );
      if (!existingMockup.error && Array.isArray(existingMockup.data) && existingMockup.data.length > 0) {
        return { request: this.normalizeRequest(existingMockup.data[0]), idempotentReuse: true };
      }
    }

    const encodedPayload = {
      id: requestId,
      requestNumber,
      idempotencyKey,
      requestType,
      pieceSnapshot,
      configuredValues,
      notes,
      status: 'new',
      createdAt: nowIso
    };

    const mockupRow = {
      customer_name: customerName,
      email: customerEmail || 'enquiry@vistarakrafts.com',
      phone,
      preservation_type: pieceSnapshot.title,
      mould_shape: pieceSnapshot.category,
      dimensions: Object.entries(configuredValues).map(([k, v]) => `${k}: ${v}`).join(' | ').slice(0, 200) || 'Custom Specifications',
      notes: `${STUDIO_REQUEST_PREFIX}${JSON.stringify(encodedPayload)}`,
      status: 'submitted',
      photos: referencePhotos
    };

    const mockupInsert = await this.supaRest('custom_mockups', 'POST', mockupRow);
    if (mockupInsert.error) {
      throw new Error(`Unable to submit studio request: ${mockupInsert.error}`);
    }
    const inserted = Array.isArray(mockupInsert.data) ? mockupInsert.data[0] : mockupRow;
    return { request: this.normalizeRequest(inserted), idempotentReuse: false };
  }

  static normalizeRequest(row) {
    if (!row || typeof row !== 'object') return null;
    if (typeof row.notes === 'string' && row.notes.startsWith(STUDIO_REQUEST_PREFIX)) {
      try {
        const parsed = JSON.parse(row.notes.slice(STUDIO_REQUEST_PREFIX.length));
        return {
          id: parsed.id || row.id,
          requestNumber: parsed.requestNumber || `REQ-${String(row.id || '').slice(0, 8).toUpperCase()}`,
          dbRowId: row.id,
          requestType: parsed.requestType || 'piece',
          pieceSnapshot: parsed.pieceSnapshot || {},
          configuredValues: parsed.configuredValues || {},
          customerName: row.customer_name || '',
          customerEmail: row.email || '',
          phone: row.phone || '',
          notes: parsed.notes || '',
          referencePhotos: sanitizePhotoList(row.photos),
          status: parsed.status || (row.status === 'submitted' ? 'new' : row.status) || 'new',
          createdAt: row.created_at || parsed.createdAt || new Date().toISOString()
        };
      } catch (_e) {}
    }

    const rawSnap = row.piece_snapshot || row.pieceSnapshot || {};
    const custMeta = rawSnap && typeof rawSnap === 'object' ? (rawSnap._customerMeta || {}) : {};
    const quoteMeta = rawSnap && typeof rawSnap === 'object' ? (rawSnap._quoteMeta || {}) : {};
    const rawQuotedPrice = row.quoted_price ?? row.quotedPrice ?? quoteMeta.quotedPrice ?? null;
    const quotedPriceNum = (rawQuotedPrice !== null && rawQuotedPrice !== undefined && rawQuotedPrice !== '')
      ? Math.max(0, Number(rawQuotedPrice) || 0)
      : null;

    return {
      id: row.id,
      requestNumber: row.request_number || row.requestNumber || String(row.id || ''),
      dbRowId: row.id,
      requestType: row.request_type || row.requestType || 'piece',
      pieceId: row.piece_id || row.pieceId || rawSnap.id || null,
      pieceSnapshot: rawSnap,
      configuredValues: row.configured_values || row.configuredValues || {},
      customerName: row.customer_name || row.customerName || '',
      customerEmail: row.customer_email || row.customerEmail || '',
      phone: row.phone || '',
      shippingAddress: row.shipping_address ?? row.shippingAddress ?? custMeta.shippingAddress ?? '',
      pincode: row.pincode ?? custMeta.pincode ?? '',
      notes: row.notes || '',
      referencePhotos: sanitizePhotoList(row.reference_photos ?? row.photos),
      quotedPrice: quotedPriceNum,
      quoteNote: row.quote_note ?? row.quoteNote ?? quoteMeta.quoteNote ?? '',
      quotedAt: row.quoted_at || row.quotedAt || quoteMeta.quotedAt || null,
      orderId: row.order_id || row.orderId || quoteMeta.orderId || null,
      orderNumber: row.order_number || row.orderNumber || quoteMeta.orderNumber || null,
      status: quoteMeta.statusOverride || row.status || 'new',
      userId: row.user_id || row.userId || null,
      createdAt: row.created_at || row.createdAt || new Date().toISOString()
    };
  }

  static async listCustomerRequests(userJwt = '') {
    const authUser = await this.verifySupabaseUserJwt(userJwt);
    if (!authUser) {
      const err = new Error('Please sign in to view your Studio enquiries.');
      err.statusCode = 401;
      throw err;
    }
    const tableRes = await this.supaRest(
      `custom_studio_requests?or=(user_id.eq.${encodeURIComponent(authUser.id)}${authUser.email ? `,customer_email.eq.${encodeURIComponent(authUser.email)}` : ''})&select=*&order=created_at.desc`
    );
    if (!tableRes.error && Array.isArray(tableRes.data)) {
      return tableRes.data.map((r) => this.normalizeRequest(r)).filter(Boolean);
    }
    return [];
  }

  static async getRequestById(requestId) {
    const cleanId = sanitizeText(requestId, 64);
    if (!cleanId) return null;
    const tableRes = await this.supaRest(
      `custom_studio_requests?or=(id.eq.${encodeURIComponent(cleanId)},request_number.eq.${encodeURIComponent(cleanId)})&select=*`
    );
    if (!tableRes.error && Array.isArray(tableRes.data) && tableRes.data[0]) {
      return this.normalizeRequest(tableRes.data[0]);
    }
    return null;
  }

  static async markRequestBooked(requestId, orderId, orderNumber) {
    const cleanId = sanitizeText(requestId, 64);
    if (!cleanId) return null;
    const res = await this.supaRest(
      `custom_studio_requests?id=eq.${encodeURIComponent(cleanId)}`,
      'PATCH',
      { status: 'booked', order_id: orderId, order_number: orderNumber }
    );
    if (res.error && (String(res.error).includes('PGRST204') || String(res.error).includes('42703') || String(res.error).includes('23514'))) {
      const cur = await this.supaRest(`custom_studio_requests?id=eq.${encodeURIComponent(cleanId)}&select=*`);
      const row = Array.isArray(cur.data) ? cur.data[0] : null;
      if (row) {
        const snap = (row.piece_snapshot && typeof row.piece_snapshot === 'object') ? { ...row.piece_snapshot } : {};
        snap._quoteMeta = { ...(snap._quoteMeta || {}), statusOverride: 'booked', orderId, orderNumber };
        await this.supaRest(
          `custom_studio_requests?id=eq.${encodeURIComponent(cleanId)}`,
          'PATCH',
          { status: 'quoted', piece_snapshot: snap }
        );
      }
    }
    return { id: cleanId, status: 'booked', orderId, orderNumber };
  }

  static async listRequests(adminToken = '') {
    const isAdmin = await this.verifyAdminToken(adminToken);
    if (!isAdmin) {
      const err = new Error('Administrator authorization required to view enquiries.');
      err.statusCode = 401;
      throw err;
    }

    const tableRes = await this.supaRest('custom_studio_requests?select=*&order=created_at.desc');
    if (!tableRes.error && Array.isArray(tableRes.data)) {
      return tableRes.data.map((r) => this.normalizeRequest(r)).filter(Boolean);
    }

    const mockupsRes = await this.supaRest(
      `custom_mockups?notes=like.${encodeURIComponent(STUDIO_REQUEST_PREFIX)}*&select=*&order=created_at.desc`
    );
    if (mockupsRes.error) {
      throw new Error(`Unable to fetch studio enquiries: ${mockupsRes.error}`);
    }
    return (Array.isArray(mockupsRes.data) ? mockupsRes.data : [])
      .map((r) => this.normalizeRequest(r))
      .filter(Boolean);
  }

  static async updateRequestStatus(requestId, statusOrUpdates, adminToken = '') {
    const isAdmin = await this.verifyAdminToken(adminToken);
    if (!isAdmin) {
      const err = new Error('Administrator authorization required.');
      err.statusCode = 401;
      throw err;
    }
    const updates = (statusOrUpdates && typeof statusOrUpdates === 'object')
      ? statusOrUpdates
      : { status: statusOrUpdates };

    const cleanStatus = ['new', 'reviewed', 'quoted', 'booked', 'archived'].includes(updates.status)
      ? updates.status
      : (updates.quotedPrice !== undefined && Number(updates.quotedPrice) > 0 ? 'quoted' : 'reviewed');
    const hasQuotePrice = updates.quotedPrice !== undefined && updates.quotedPrice !== null && updates.quotedPrice !== '';
    const cleanQuotedPrice = hasQuotePrice ? Math.max(0, Number(updates.quotedPrice) || 0) : undefined;
    const cleanQuoteNote = updates.quoteNote !== undefined ? sanitizeText(updates.quoteNote, 500) : undefined;

    const patchBody = { status: cleanStatus };
    if (cleanQuotedPrice !== undefined) {
      patchBody.quoted_price = cleanQuotedPrice;
      patchBody.quoted_at = new Date().toISOString();
    }
    if (cleanQuoteNote !== undefined) {
      patchBody.quote_note = cleanQuoteNote;
    }

    let tableRes = await this.supaRest(
      `custom_studio_requests?id=eq.${encodeURIComponent(requestId)}`,
      'PATCH',
      patchBody
    );
    if (tableRes.error && (String(tableRes.error).includes('PGRST204') || String(tableRes.error).includes('42703') || String(tableRes.error).includes('23514'))) {
      const cur = await this.supaRest(`custom_studio_requests?id=eq.${encodeURIComponent(requestId)}&select=*`);
      const row = Array.isArray(cur.data) ? cur.data[0] : null;
      if (row) {
        const snap = (row.piece_snapshot && typeof row.piece_snapshot === 'object') ? { ...row.piece_snapshot } : {};
        snap._quoteMeta = {
          ...(snap._quoteMeta || {}),
          ...(cleanQuotedPrice !== undefined ? { quotedPrice: cleanQuotedPrice, quotedAt: new Date().toISOString() } : {}),
          ...(cleanQuoteNote !== undefined ? { quoteNote: cleanQuoteNote } : {}),
          ...(cleanStatus === 'booked' ? { statusOverride: 'booked' } : {})
        };
        tableRes = await this.supaRest(
          `custom_studio_requests?id=eq.${encodeURIComponent(requestId)}`,
          'PATCH',
          { status: cleanStatus === 'booked' ? 'quoted' : cleanStatus, piece_snapshot: snap }
        );
      }
    }
    if (!tableRes.error && Array.isArray(tableRes.data) && tableRes.data[0]) {
      return this.normalizeRequest(tableRes.data[0]);
    }

    const existingMockup = await this.supaRest(
      `custom_mockups?or=(id.eq.${encodeURIComponent(requestId)},notes.like.*${encodeURIComponent(requestId)}*)&select=*`
    );
    const existingRow = Array.isArray(existingMockup.data) ? existingMockup.data[0] : null;
    if (!existingRow) throw new Error('Studio enquiry not found.');
    let nextNotes = existingRow.notes || '';
    if (typeof nextNotes === 'string' && nextNotes.startsWith(STUDIO_REQUEST_PREFIX)) {
      try {
        const parsed = JSON.parse(nextNotes.slice(STUDIO_REQUEST_PREFIX.length));
        parsed.status = cleanStatus;
        nextNotes = `${STUDIO_REQUEST_PREFIX}${JSON.stringify(parsed)}`;
      } catch (_e) {}
    }
    const mockupRes = await this.supaRest(
      `custom_mockups?id=eq.${encodeURIComponent(existingRow.id)}`,
      'PATCH',
      { notes: nextNotes }
    );
    if (mockupRes.error) throw new Error(`Unable to update studio request: ${mockupRes.error}`);
    return Array.isArray(mockupRes.data) && mockupRes.data[0] ? this.normalizeRequest(mockupRes.data[0]) : { id: requestId, status: cleanStatus };
  }
}
