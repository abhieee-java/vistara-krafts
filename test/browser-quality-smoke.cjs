// Run against a local Vite server only. External requests are blocked.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const origin = 'http://127.0.0.1:4173';
const server = spawn(process.execPath, [
  'node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '4173', '--strictPort'
], { stdio: 'inherit', env: { ...process.env, NODE_ENV: 'test' } });

async function main() {
  let browser;
  try {
    let ready = false;
    for (let i = 0; i < 100; i++) {
      if (server.exitCode !== null) throw new Error('Vite exited before becoming ready');
      try { if ((await fetch(origin)).ok) { ready = true; break; } } catch {}
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    assert.ok(ready, 'Local server did not start');
    browser = await chromium.launch({ headless: true });
    fs.mkdirSync('qa-results', { recursive: true });
    for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
      const context = await browser.newContext({ viewport, serviceWorkers: 'block', reducedMotion: 'reduce' });
      await context.route('**/*', route => {
        const url = new URL(route.request().url());
        return url.origin === origin ? route.continue() : route.abort();
      });
      const page = await context.newPage();
      try {
        await page.goto(origin + '/#/home', { waitUntil: 'domcontentloaded' });
        await page.locator('#app-view-root').waitFor({ state: 'visible' });
        await page.waitForFunction(() => typeof window.navigateTo === 'function');
        await page.evaluate(() => window.navigateTo('catalog', 'all'));
        await page.waitForFunction(() => location.hash.startsWith('#/catalog'));
        await page.waitForFunction(() => {
          const root = document.querySelector('#app-view-root');
          return root && root.textContent.trim().length > 20 && !root.querySelector('#home-loading-shell');
        });
        const overflow = await page.evaluate(() =>
          document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert.ok(overflow <= 1, 'Horizontal overflow: ' + overflow + 'px');
        await page.evaluate(() => window.navigateTo('cart'));
        await page.waitForFunction(() => location.hash.startsWith('#/cart'));
        await page.waitForFunction(() => /bag|cart/i.test(document.querySelector('#app-view-root')?.textContent || ''));
        console.log('Storefront navigation passed at ' + viewport.width + 'px');
      } catch (error) {
        await page.screenshot({ path: 'qa-results/failure-' + viewport.width + '.png', fullPage: true }).catch(() => {});
        throw error;
      } finally {
        await context.close();
      }
    }
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
