import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..');

test('Scalable Product Image Cache & Catalogue History Restoration Suite', async (t) => {
  const migrationSql = fs.readFileSync(
    path.join(ROOT, 'supabase', 'migrations', '20261201_product_image_changes.sql'),
    'utf8'
  );
  const swJs = fs.readFileSync(path.join(ROOT, 'public', 'sw.js'), 'utf8');
  const storeBridgeJs = fs.readFileSync(path.join(ROOT, 'store-bridge.js'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

  await t.test('1. Supabase Migration: O(changes) change log, active-product guard, same-URL replacement, and long-absence truncation', () => {
    assert.ok(migrationSql.includes('CREATE TABLE IF NOT EXISTS public.product_image_changes'));
    assert.ok(migrationSql.includes('is_product_image_in_use'), 'Must verify no other active product uses deleted image');
    assert.ok(migrationSql.includes('record_product_image_replacement'), 'Must support same-URL replacement invalidation');
    assert.ok(migrationSql.includes('get_product_image_changes'), 'Must expose delta-sync RPC');
    assert.ok(migrationSql.includes("'truncated', true"), 'Must return truncated=true after long absence past retention');
  });

  await t.test('2. Service Worker: Lazy on-view caching, O(k) direct cache.delete, same-URL reload, and O(1) reset', () => {
    assert.ok(swJs.includes("const IMAGE_CACHE = 'vk-product-images-v1'"));
    assert.ok(!swJs.includes('cache.keys('), 'Must NEVER scan all cached keys (O(N))');
    assert.ok(swJs.includes('INVALIDATE_PRODUCT_IMAGES'), 'Must support O(k) delta invalidation');
    assert.ok(swJs.includes('RESET_PRODUCT_IMAGE_CACHE'), 'Must support O(1) cache reset after long absence');
    assert.ok(swJs.includes("cache: 'reload'"), 'Must bypass browser HTTP cache for same-URL replacements');
  });

  await t.test('3. Runtime Verification: Store.syncProductImageCacheDelta() handles first visit, O(k) delta, offline retry, and long-absence reset', async () => {
    const deletedUrls = [];
    let cacheDeletedCount = 0;
    let keysScanned = false;
    const storageMap = new Map();

    global.__VK_DISABLE_SUPABASE_AUTO_SYNC__ = true;
    global.__VK_TEST_ENV__ = true;
    global.localStorage = {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v)),
      removeItem: (k) => storageMap.delete(k)
    };
    global.caches = {
      open: async () => ({
        delete: async (u) => {
          deletedUrls.push(u);
          return true;
        },
        keys: async () => {
          keysScanned = true;
          return [];
        }
      }),
      delete: async () => {
        cacheDeletedCount += 1;
        return true;
      }
    };

    await import('../store-bridge.js');
    const Store = global.ResinStore || globalThis.ResinStore;
    assert.strictEqual(typeof Store.syncProductImageCacheDelta, 'function');

    // 3a. First visit (no cursor) -> initializes cursor with zero deletions
    global.fetch = async () => ({
      ok: true,
      json: async () => ({ latest_id: 10, earliest_id: 1, truncated: false, changes: [] })
    });
    let res = await Store.syncProductImageCacheDelta();
    assert.strictEqual(res.status, 'synced');
    assert.strictEqual(res.lastId, 10);
    assert.strictEqual(deletedUrls.length, 0);
    const cursorRaw = storageMap.get('vk_img_sync_cursor_v1');
    assert.ok(cursorRaw && cursorRaw.length < 120, 'Cursor in localStorage must stay tiny (~50-100 bytes)');

    // 3b. Normal revisit with 2 changes (1 deleted, 1 replaced same-URL) -> O(2) deletes, zero keys() scan
    global.fetch = async (_url, opts) => {
      const body = JSON.parse(opts.body);
      assert.strictEqual(body.p_since_id, 10);
      return {
        ok: true,
        json: async () => ({
          latest_id: 12,
          earliest_id: 1,
          truncated: false,
          changes: [
            { id: 11, image_url: 'https://www.vistarakrafts.com/cdn-assets/prod/old.jpg', change_type: 'deleted' },
            { id: 12, image_url: 'https://www.vistarakrafts.com/cdn-assets/prod/same.jpg', change_type: 'replaced' }
          ]
        })
      };
    };
    res = await Store.syncProductImageCacheDelta();
    assert.strictEqual(res.status, 'synced');
    assert.strictEqual(res.invalidatedCount, 2);
    assert.strictEqual(res.lastId, 12);
    assert.strictEqual(keysScanned, false, 'Must NEVER call cache.keys()');
    assert.ok(deletedUrls.includes('https://www.vistarakrafts.com/cdn-assets/prod/old.jpg'));
    assert.ok(deletedUrls.includes('https://www.vistarakrafts.com/cdn-assets/prod/same.jpg'));

    // 3c. Offline / server failure -> preserves cursor (12) and does not delete cache
    const prevDeletedLen = deletedUrls.length;
    global.fetch = async () => { throw new Error('Network offline'); };
    res = await Store.syncProductImageCacheDelta();
    assert.strictEqual(res.status, 'error');
    assert.strictEqual(JSON.parse(storageMap.get('vk_img_sync_cursor_v1')).lastId, 12);
    assert.strictEqual(deletedUrls.length, prevDeletedLen);

    // 3d. Long absence (truncated: true) -> O(1) caches.delete and advances cursor
    global.fetch = async () => ({
      ok: true,
      json: async () => ({ latest_id: 950, earliest_id: 450, truncated: true, changes: [] })
    });
    res = await Store.syncProductImageCacheDelta();
    assert.strictEqual(res.status, 'reset_truncated');
    assert.strictEqual(cacheDeletedCount, 1);
    assert.strictEqual(JSON.parse(storageMap.get('vk_img_sync_cursor_v1')).lastId, 950);

    // 3e. Filtered UI list never triggers image cache deletion
    assert.ok(!appJs.includes('syncProductImageCacheDelta('), 'UI/catalog rendering must not invoke cache deletion');
    assert.ok(storeBridgeJs.includes("requestIdleCallback") && !storeBridgeJs.includes('setInterval(syncProductImageCacheDelta'));
  });

  await t.test('4. Catalogue History-Entry State & Refresh Scroll Control Invariants', () => {
    assert.ok(!appJs.includes("history.scrollRestoration = 'auto'"), 'Must NEVER override scrollRestoration back to auto');
    assert.ok(appJs.includes("window.history.scrollRestoration = 'manual'"), 'Must keep scrollRestoration manual');
    assert.ok(appJs.includes('function captureCatalogHistoryPlace('), 'Must save place in current catalog history entry');
    assert.ok(appJs.includes('vkCatalogPlace'), 'Must store vkCatalogPlace in history.state');
    assert.ok(appJs.includes('rect.top - place.viewportTop'), 'Must restore tapped product to exact on-screen vertical spot');
    assert.ok(appJs.includes("navEntries[0].type === 'reload'"), 'Must detect refresh and clear saved place');
    assert.ok(appJs.includes('clearCatalogHistoryPlace()'), 'Must clear saved place on reload or fresh catalog nav');
  });
});
