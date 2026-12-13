import assert from 'node:assert/strict';
import { PriceCalculator } from '../server/price-calculator.js';

// Mock global fetch for Supabase custom_studio_pieces + products + settings
const originalFetch = globalThis.fetch;

const MOCK_PIECES = [
  {
    id: 'csp_no_fields',
    title: 'Plain Custom Frame',
    category: 'Varmala Frames',
    photos: ['https://example.com/a.jpg'],
    status: 'published',
    base_price: 1999,
    price_label: 'Fixed Price',
    spec_fields: []
  },
  {
    id: 'csp_req_photo_name_date',
    title: 'Photo & Date Plaque',
    category: 'Baby Keepsakes',
    photos: ['https://example.com/b.jpg'],
    status: 'published',
    base_price: 2499,
    price_label: 'Fixed Price',
    spec_fields: [
      { id: 'photo', label: 'Photo Upload', type: 'photo', required: true, options: [] },
      { id: 'name', label: 'Baby Name', type: 'text', required: true, options: [] },
      { id: 'date', label: 'Birth Date', type: 'date', required: true, options: [] }
    ]
  }
];

globalThis.fetch = async (url) => {
  const u = String(url);
  if (u.includes('/rest/v1/products?')) {
    return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  if (u.includes('/rest/v1/custom_studio_pieces?')) {
    return new Response(JSON.stringify(MOCK_PIECES), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
};

try {
  // 1. All fields off -> succeeds immediately with empty personalization array and no customDetails
  const resNoFields = await PriceCalculator.calculateAuthoritativeOrder({
    items: [{ productId: 'csp_no_fields', qty: 1, personalization: [] }],
    authenticatedUserId: 'user-123'
  });
  assert.equal(resNoFields.subtotal, 1999);
  assert.equal(resNoFields.items[0].isCustomOrder, true);
  assert.deepEqual(resNoFields.items[0].personalization, []);
  assert.equal(resNoFields.items[0].customDetails, undefined);

  // 2. Missing required photo/name/date -> throws validation error
  await assert.rejects(
    () => PriceCalculator.calculateAuthoritativeOrder({
      items: [{
        productId: 'csp_req_photo_name_date',
        qty: 1,
        personalization: [{ fieldId: 'name', value: 'Aarav' }]
      }],
      authenticatedUserId: 'user-123'
    }),
    /Photo Upload/
  );

  // 3. Wrong upload owner -> throws ownership error
  await assert.rejects(
    () => PriceCalculator.calculateAuthoritativeOrder({
      items: [{
        productId: 'csp_req_photo_name_date',
        qty: 1,
        personalization: [
          { fieldId: 'photo', filePath: 'other-user/co_1.webp' },
          { fieldId: 'name', value: 'Aarav' },
          { fieldId: 'date', value: '2026-10-12' }
        ]
      }],
      authenticatedUserId: 'user-123'
    }),
    /ownership/i
  );

  // 4. Valid owned photo + name + date -> succeeds and snapshots labels & values
  const resValid = await PriceCalculator.calculateAuthoritativeOrder({
    items: [{
      productId: 'csp_req_photo_name_date',
      qty: 1,
      personalization: [
        { fieldId: 'photo', filePath: 'user-123/co_1.webp' },
        { fieldId: 'name', value: 'Aarav' },
        { fieldId: 'date', value: '2026-10-12' }
      ]
    }],
    authenticatedUserId: 'user-123'
  });
  assert.equal(resValid.subtotal, 2499);
  assert.equal(resValid.items[0].personalization.length, 3);
  assert.equal(resValid.items[0].personalization[0].filePath, 'user-123/co_1.webp');
  assert.equal(resValid.items[0].personalization[1].label, 'Baby Name');
  assert.equal(resValid.items[0].personalization[1].value, 'Aarav');
  assert.equal(resValid.items[0].customDetails, undefined);

  console.log('PASS: custom-orders-validation.test.mjs');
} finally {
  globalThis.fetch = originalFetch;
}
