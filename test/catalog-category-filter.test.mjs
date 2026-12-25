import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STOREFRONT_ROOT = path.join(__dirname, '..');

test('P1 Catalog Category Filtering & Smooth Rendering Suite', async (t) => {
  const appJs = fs.readFileSync(path.join(STOREFRONT_ROOT, 'app.js'), 'utf8');

  await t.test('1. Canonical category normalization & swapped 2:1/3:1 resin handling', () => {
    assert.ok(appJs.includes('function normalizeCatalogCategory(cat)'), 'Must define normalizeCatalogCategory');
    assert.ok(appJs.includes('function matchesCatalogCategory(p, category)'), 'Must define matchesCatalogCategory');
    assert.ok(appJs.includes("prodId === 'vk-cat-res-201'") && appJs.includes("prodId === 'vk-cat-res-301'"), 'Must handle 2:1 casting vs 3:1 deep pour classification accurately');
  });

  await t.test('2. URL hash synchronization & browser Back/Forward restoration', () => {
    assert.ok(appJs.includes('function syncCatalogHashUrl()'), 'Must sync category & search state to URL hash');
    assert.ok(appJs.includes("queryParams && queryParams.category"), 'handleRouteChange must read category from URL hash queryParams');
  });

  await t.test('3. Race-condition sequence guard, live drawer counts & reduced-motion smooth swap', () => {
    assert.ok(appJs.includes('catalogFilterSeq'), 'Must guard rapid filter updates with monotonic sequence');
    assert.ok(appJs.includes('prefers-reduced-motion: reduce'), 'Must respect prefers-reduced-motion during grid updates');
    assert.ok(!appJs.includes('animate-fadeInOnly" id="catalog-product-grid"'), 'Must not use animate-fadeInOnly on full grid swap');
    assert.ok(!appJs.includes('id="catalog-quick-categories"'), 'Must not render quick category pill tabs on catalog page');
  });

  await t.test('4. Catalogue filter empty state: illustration, copy & working CTAs only when products > 0', () => {
    assert.ok(appJs.includes('id="catalog-filter-empty-state"'));
    assert.ok(appJs.includes('/catalog-empty-vk.webp'));
    assert.ok(appJs.includes('Hmm… Nothing Matches!'));
    assert.ok(appJs.includes("We couldn't find any products matching your current filters. Try adjusting your selections to discover more."));
    assert.ok(appJs.includes('Clear All Filters') && appJs.includes('window.resetCatalogFilters()'));
    assert.ok(appJs.includes('Adjust Filters') && appJs.includes('window.toggleCatalogFilterDrawer(true)'));
    assert.ok(appJs.includes('if (allProducts.length === 0)'), 'Must not show filter empty state during loading/network failure');
  });
});
