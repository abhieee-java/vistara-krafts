import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CustomStudioService } from '../server/custom-studio-service.js';

function createMockStudioDb() {
  const settingsMap = new Map();
  const mockupsList = [];
  let mockupSeq = 1;

  const origRest = CustomStudioService.supaRest;
  const origVerify = CustomStudioService.verifyAdminToken;
  const origFetch = globalThis.fetch;

  globalThis.fetch = async (url, init) => {
    const u = String(url || '');
    if (u.includes('/rest/v1/rpc/admin_upsert_studio_piece') || u.includes('/rest/v1/rpc/admin_get_studio_')) {
      return new Response(JSON.stringify({ code: 'PGRST202', message: 'mocked not found for fallback test' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    return origFetch(url, init);
  };

  CustomStudioService.verifyAdminToken = async (token) => token === 'valid_admin_token';

  CustomStudioService.supaRest = async (endpoint, method = 'GET', body = null) => {
    // Simulate custom_studio_pieces / custom_studio_requests not yet migrated -> exercises fallback tables!
    if (endpoint.startsWith('custom_studio_pieces') || endpoint.startsWith('custom_studio_requests')) {
      return { error: '42P01: relation does not exist', status: 404 };
    }
    if (endpoint.startsWith('settings?key=eq.custom_studio_pieces_v1')) {
      const val = settingsMap.get('custom_studio_pieces_v1');
      return { data: val ? [{ value: val }] : [], status: 200 };
    }
    if (endpoint === 'settings' && method === 'POST') {
      settingsMap.set(body.key, body.value);
      return { data: [body], status: 201 };
    }
    if (endpoint.startsWith('custom_mockups') && method === 'POST') {
      const row = { ...body, id: `cm_${mockupSeq++}`, created_at: new Date().toISOString() };
      mockupsList.unshift(row);
      return { data: [row], status: 201 };
    }
    if (endpoint.startsWith('custom_mockups?notes=like.')) {
      const needle = decodeURIComponent(endpoint.split('like.')[1].split('&')[0]).replace(/\*/g, '');
      const filtered = mockupsList.filter((m) => String(m.notes || '').includes(needle));
      return { data: filtered, status: 200 };
    }
    if (endpoint.startsWith('custom_mockups') && method === 'PATCH') {
      const rawId = decodeURIComponent(endpoint.split('id.eq.')[1].split(',')[0]);
      const found = mockupsList.find((m) => m.id === rawId || String(m.notes || '').includes(rawId));
      if (found) found.status = body.status;
      return { data: found ? [found] : [], status: 200 };
    }
    return { data: [], status: 200 };
  };

  return {
    mockupsList,
    restore() {
      CustomStudioService.supaRest = origRest;
      CustomStudioService.verifyAdminToken = origVerify;
      globalThis.fetch = origFetch;
    }
  };
}

test('Custom Studio v1 Backend, Permissions, Validation & Idempotency Suite', async (t) => {
  const env = createMockStudioDb();
  t.after(() => env.restore());

  let varmalaPiece;
  let babyPiece;

  await t.test('1. Unauthorized callers cannot write pieces, view drafts, or list enquiries', async () => {
    await assert.rejects(() => CustomStudioService.upsertPiece({ title: 'Hack' }, 'bad_tok'), /authorization required/);
    await assert.rejects(() => CustomStudioService.listPieces({ includeDrafts: true, adminToken: 'bad_tok' }), /authorization required/);
    await assert.rejects(() => CustomStudioService.listRequests('bad_tok'), /authorization required/);
  });

  await t.test('2. Draft pieces stay hidden on storefront until published', async () => {
    varmalaPiece = await CustomStudioService.upsertPiece({
      title: 'Varmala Frame',
      category: 'Varmala Frames',
      shortDescription: 'Bridal garland resin frame',
      photos: ['https://example.com/varmala.webp'],
      status: 'draft',
      specFields: [
        { id: 'size', label: 'Frame Size', type: 'select', required: true, options: ['10x12 inch', '12x16 inch'] },
        { id: 'names', label: 'Couple Names', type: 'text', required: false }
      ]
    }, 'valid_admin_token');

    babyPiece = await CustomStudioService.upsertPiece({
      title: 'Baby Keepsake',
      category: 'Baby Keepsakes',
      shortDescription: 'Umbilical & hospital tag block',
      photos: ['https://example.com/baby.webp'],
      status: 'draft',
      specFields: [
        { id: 'baby_name', label: 'Baby Name', type: 'text', required: true },
        { id: 'dob', label: 'Birth Date', type: 'text', required: false }
      ]
    }, 'valid_admin_token');

    const publicWhileDraft = await CustomStudioService.listPieces({ includeDrafts: false });
    assert.equal(publicWhileDraft.length, 0);

    const adminPieces = await CustomStudioService.listPieces({ includeDrafts: true, adminToken: 'valid_admin_token' });
    assert.equal(adminPieces.length, 2);

    varmalaPiece = await CustomStudioService.upsertPiece({ ...varmalaPiece, status: 'published' }, 'valid_admin_token');
    babyPiece = await CustomStudioService.upsertPiece({ ...babyPiece, status: 'published' }, 'valid_admin_token');

    const publicPublished = await CustomStudioService.listPieces({ includeDrafts: false });
    assert.equal(publicPublished.length, 2);
  });

  await t.test('3. Server validation rejects missing required configured fields and invalid phone', async () => {
    await assert.rejects(
      () => CustomStudioService.submitRequest({
        requestType: 'piece',
        pieceId: varmalaPiece.id,
        customerName: 'Ananya',
        phone: '9876543210',
        configuredValues: { names: 'A & B' } // Missing required Frame Size
      }),
      /Please provide "Frame Size"/
    );
    await assert.rejects(
      () => CustomStudioService.submitRequest({
        requestType: 'piece',
        pieceId: babyPiece.id,
        customerName: 'Ananya',
        phone: '123', // Invalid 10-digit phone
        configuredValues: { baby_name: 'Aarav' }
      }),
      /valid 10-digit/
    );
  });

  await t.test('4. Submitting piece requests + general enquiry, retry idempotency, and snapshot preservation', async () => {
    const r1 = await CustomStudioService.submitRequest({
      requestType: 'piece',
      pieceId: varmalaPiece.id,
      customerName: 'Ananya Das',
      phone: '9876543210',
      configuredValues: { size: '12x16 inch', names: 'Ananya & Rohit' },
      notes: 'Wedding on Dec 20',
      idempotencyKey: 'retry_key_varmala_1'
    });
    // Retry with exact same idempotencyKey must NOT create a duplicate request
    const r1Retry = await CustomStudioService.submitRequest({
      requestType: 'piece',
      pieceId: varmalaPiece.id,
      customerName: 'Ananya Das',
      phone: '9876543210',
      configuredValues: { size: '12x16 inch', names: 'Ananya & Rohit' },
      idempotencyKey: 'retry_key_varmala_1'
    });
    assert.equal(r1.idempotentReuse, false);
    assert.equal(r1Retry.idempotentReuse, true);
    assert.equal(r1.request.requestNumber, r1Retry.request.requestNumber);

    await CustomStudioService.submitRequest({
      requestType: 'piece',
      pieceId: babyPiece.id,
      customerName: 'Priya Kalita',
      phone: '9876501234',
      configuredValues: { baby_name: 'Reyansh', dob: '2026-11-05' },
      idempotencyKey: 'retry_key_baby_1'
    });

    await CustomStudioService.submitRequest({
      requestType: 'general',
      customerName: 'Kiran Bora',
      phone: '9988776655',
      notes: 'Looking for a custom anniversary clock resin art piece.',
      idempotencyKey: 'retry_key_gen_1'
    });

    // Edit Varmala Frame title later -> existing enquiry snapshot must remain unchanged!
    await CustomStudioService.upsertPiece({
      ...varmalaPiece,
      title: 'Renamed Varmala Frame v2',
      specFields: [{ id: 'size', label: 'New Field Name', type: 'text', required: true }]
    }, 'valid_admin_token');

    const adminRequests = await CustomStudioService.listRequests('valid_admin_token');
    assert.equal(adminRequests.length, 3);
    const varmalaReq = adminRequests.find((r) => r.requestNumber === r1.request.requestNumber);
    assert.equal(varmalaReq.pieceSnapshot.title, 'Varmala Frame');
    assert.equal(varmalaReq.configuredValues['Frame Size'], '12x16 inch');
  });

  await t.test('5. Navbar tap/double-tap guard exists in mobile-nav-mount.tsx and app.js', () => {
    const mobileNav = fs.readFileSync('src/mobile-nav-mount.tsx', 'utf8');
    const appJs = fs.readFileSync('app.js', 'utf8');
    assert.ok(mobileNav.includes('isAlreadyOnExactRoute'), 'mobile-nav-mount must guard active route re-taps');
    assert.ok(appJs.includes('isSameExactRoute'), 'navigateTo must not force-reload active exact route');
  });
});
