import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STOREFRONT_ROOT = path.join(__dirname, '..');

test('Announcement Bar Three-State Initial Rendering & Realtime Sync Suite', async (t) => {
  const indexHtml = fs.readFileSync(path.join(STOREFRONT_ROOT, 'index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(STOREFRONT_ROOT, 'app.js'), 'utf8');
  const storeBridgeJs = fs.readFileSync(path.join(STOREFRONT_ROOT, 'store-bridge.js'), 'utf8');

  await t.test('1. Initial HTML starts strictly hidden with unknown state (zero flash on disabled/slow load)', () => {
    assert.ok(indexHtml.includes('id="top-announcement-bar" data-announcement-state="unknown"'), 'Header aside must declare data-announcement-state="unknown"');
    assert.ok(indexHtml.includes('style="display: none;" class="hidden'), 'Header aside must start hidden before JS/server sync');
    const headlines = [...indexHtml.matchAll(/<span[^>]*class="js-announcement-headline[^"]*"[^>]*>(.*?)<\/span>/g)];
    assert.equal(headlines.length, 4);
    assert.ok(headlines.every(([, text]) => text === ''));
    assert.ok(!indexHtml.includes('24h Wedding Varmala Pickup • Free Delivery Over ₹999'));
  });

  await t.test('2. Storefront navigation & settings guard require strictly enabled state', () => {
    assert.match(appJs, /function syncAdaptiveNavigation\(\)[\s\S]*?Store\.applyAnnouncementBar\(\);/);
  });

  await t.test('3. Immediate deduped server sync & Supabase Realtime announcement_bar listener', () => {
    assert.ok(storeBridgeJs.includes('global.__VK_SETTINGS_SYNC_PROMISE'), 'Must deduplicate concurrent syncSettingsFromSupabase calls');
    assert.ok(storeBridgeJs.includes("record.key === 'announcement_bar'"), 'Realtime channel must listen to announcement_bar changes directly');
  });

  await t.test('4. Runtime behavioral verification: unknown -> disabled / enabled / connection failure', async () => {
    global.__VK_TEST_ENV__ = true;
    global.__VK_DISABLE_SUPABASE_AUTO_SYNC__ = true;
    global.window = { location: { hash: '#/home' } };

    const classSet = new Set(['hidden']);
    const attrs = { 'data-announcement-state': 'unknown' };
    const barEl = {
      style: { display: 'none' },
      classList: {
        add(c) { classSet.add(c); },
        remove(c) { classSet.delete(c); },
        contains(c) { return classSet.has(c); }
      },
      setAttribute(k, v) { attrs[k] = v; },
      getAttribute(k) { return attrs[k]; }
    };
    const headlineEls = [{ textContent: '' }, { textContent: '' }];
    global.document = {
      getElementById: (id) => (id === 'top-announcement-bar' ? barEl : null),
      querySelectorAll: () => headlineEls
    };

    const storage = new Map();
    // Seed stale cached localStorage claiming announcementBarActive: true
    storage.set('ram_vk_settings_v2', JSON.stringify({ announcementBarActive: true, announcementBarText: 'Stale Cached Banner' }));
    global.localStorage = {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    };

    await import(`../store-bridge.js?v=${Date.now()}`);
    const Store = global.Store;

    // Initial state must be 'unknown' and hidden despite stale cache
    assert.strictEqual(Store.getAnnouncementState(), 'unknown');
    assert.strictEqual(barEl.style.display, 'none');
    assert.ok(barEl.classList.contains('hidden'));

    // Connection failure -> stays unknown & hidden
    global.fetch = async () => { throw new Error('Network offline'); };
    await Store.syncSettingsFromSupabase();
    assert.strictEqual(Store.getAnnouncementState(), 'unknown');
    assert.strictEqual(barEl.style.display, 'none');

    // Disabled in Supabase -> state 'disabled' & hidden
    global.fetch = async (url) => {
      if (String(url).includes('/settings')) {
        return {
          ok: true,
          json: async () => [{ key: 'announcement_bar', value: { enabled: false, text: 'Disabled Text' }, updated_at: new Date().toISOString() }]
        };
      }
      return { ok: true, json: async () => [] };
    };
    await Store.syncSettingsFromSupabase();
    assert.strictEqual(Store.getAnnouncementState(), 'disabled');
    assert.strictEqual(barEl.style.display, 'none');
    assert.ok(barEl.classList.contains('hidden'));

    // Enabled in Supabase -> state 'enabled' & visible with synced text
    global.fetch = async (url) => {
      if (String(url).includes('/settings')) {
        return {
          ok: true,
          json: async () => [{ key: 'announcement_bar', value: { enabled: true, text: 'Vistāra Krafts • Live Announcement' }, updated_at: new Date().toISOString() }]
        };
      }
      return { ok: true, json: async () => [] };
    };
    await Store.syncSettingsFromSupabase();
    assert.strictEqual(Store.getAnnouncementState(), 'enabled');
    assert.strictEqual(barEl.style.display, '');
    assert.ok(!barEl.classList.contains('hidden'));
    assert.ok(headlineEls.every(el => el.textContent === 'Vistāra Krafts • Live Announcement'));

    window.location.hash = '#/catalog';
    Store.applyAnnouncementBar();
    assert.strictEqual(barEl.style.display, 'none');
    window.location.hash = '';
    window.location.pathname = '/product/shared-item';
    Store.applyAnnouncementBar();
    assert.strictEqual(barEl.style.display, 'none');
    window.location.pathname = '/';
    Store.applyAnnouncementBar();
    assert.strictEqual(barEl.style.display, '');

    const legacyRow = {
      description: JSON.stringify({ announcementBarActive: true, announcementBarText: 'Legacy fallback' })
    };
    for (const value of [undefined, { enabled: true }, { enabled: true, text: '' },
      { enabled: true, text: '  	 ' }, { enabled: 'true', text: 'Unconfirmed' }]) {
      global.fetch = async (url) => ({
        ok: true,
        json: async () => String(url).includes('/settings')
          ? (value === undefined ? [] : [{ key: 'announcement_bar', value }])
          : [legacyRow]
      });
      await Store.syncSettingsFromSupabase();
      assert.strictEqual(Store.getAnnouncementState(), 'disabled');
      assert.strictEqual(barEl.style.display, 'none');
      assert.ok(headlineEls.every(el => el.textContent === ''));
    }

    global.fetch = async (url) => ({
      ok: String(url).includes('/categories'),
      json: async () => [legacyRow]
    });
    await Store.syncSettingsFromSupabase();
    assert.strictEqual(Store.getAnnouncementState(), 'unknown');
    assert.strictEqual(barEl.style.display, 'none');
  });
});
