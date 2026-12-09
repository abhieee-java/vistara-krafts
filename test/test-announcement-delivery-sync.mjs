import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const ROOT = process.cwd();

async function run() {
  console.log('========================================================================');
  console.log('VISTĀRA KRAFTS — ANNOUNCEMENT BAR DELIVERY PRICE SYNCHRONIZATION TEST');
  console.log('========================================================================\n');

  const storageMap = new Map();
  const mockLocalStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k),
    clear: () => storageMap.clear()
  };

  const elementsById = new Map();
  const elementsByClass = new Map();

  function makeMockElement(id = '', classesList = []) {
    const classes = new Set(classesList);
    const el = {
      id,
      setAttribute() {},
      textContent: '',
      style: {},
      classList: {
        add: (...c) => c.forEach(x => classes.add(x)),
        remove: (...c) => c.forEach(x => classes.delete(x)),
        contains: (c) => classes.has(c)
      }
    };
    if (id) elementsById.set(id, el);
    classesList.forEach(c => {
      if (!elementsByClass.has(c)) elementsByClass.set(c, []);
      elementsByClass.get(c).push(el);
    });
    return el;
  }

  const topBar = makeMockElement('top-announcement-bar');
  const annText = makeMockElement('announcement-text', ['js-announcement-headline']);
  const annDup = makeMockElement('announcement-text-dup', ['js-announcement-headline']);

  const mockDocument = {
    getElementById: (id) => elementsById.get(id) || null,
    querySelectorAll: (selector) => {
      if (selector.includes('.js-announcement-headline') || selector.includes('#announcement-text')) {
        return [annText, annDup];
      }
      return [];
    },
    addEventListener: () => {},
    removeEventListener: () => {}
  };

  const sandbox = {
    window: {},
    document: mockDocument,
    localStorage: mockLocalStorage,
    sessionStorage: mockLocalStorage,
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    URL,
    URLSearchParams,
    Date,
    Math,
    JSON,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Map,
    Set,
    Promise,
    __VK_DISABLE_SUPABASE_AUTO_SYNC__: true
  };
  sandbox.window = sandbox;
  sandbox.global = sandbox;
  vm.createContext(sandbox);

  const bridgeSrc = fs.readFileSync(path.join(ROOT, 'store-bridge.js'), 'utf8');
  vm.runInContext(bridgeSrc, sandbox);

  const Store = sandbox.StorefrontBridge;
  assert(Store, 'StorefrontBridge must be initialized');

  const cases = [
    ['✨ Festive Atelier Drop: Free Pan-India Express Delivery on Orders Over ₹1,999', 2500, '₹2,500'],
    ['✨ Festive Atelier Drop: Free Pan-India Express Delivery on Orders Over ₹1,999', 999, '₹999'],
    ['Vistāra Krafts • Bridal Varmala Pickup • Free Express Shipping > ₹999 • 18% GST ITC', 3500, '₹3,500']
  ];

  for (const [text, threshold, expected] of cases) {
    sandbox.fetch = async (url) => ({
      ok: true,
      json: async () => url.includes('/rest/v1/settings') ? [
        { key: 'shipping', value: { free_shipping_threshold: threshold } },
        { key: 'announcement_bar', value: { text, enabled: true } }
      ] : []
    });

    await Store.syncSettingsFromSupabase();
    assert(annText.textContent.includes(expected), `Announcement must contain ${expected}`);
    assert.equal(annDup.textContent, annText.textContent);
  }
  console.log('All announcement delivery price checks passed.');
  console.log('========================================================================');
}

run().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
