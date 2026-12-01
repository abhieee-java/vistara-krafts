import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..');

test('Site-Wide Inline Form Validation & Auth Error Consistency Suite', async (t) => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

  await t.test('1. Browser Default Validation Popups Disabled: All <form> tags include novalidate', () => {
    const htmlForms = indexHtml.match(/<form\b[^>]*>/gi) || [];
    assert.ok(htmlForms.length >= 6, 'index.html should contain storefront forms');
    for (const tag of htmlForms) {
      assert.ok(/\bnovalidate\b/i.test(tag), `Form in index.html missing novalidate: ${tag.slice(0, 80)}`);
    }

    const jsForms = appJs.match(/<form\b[^>]*>/gi) || [];
    assert.ok(jsForms.length >= 6, 'app.js should contain dynamic forms');
    for (const tag of jsForms) {
      assert.ok(/\bnovalidate\b/i.test(tag), `Form in app.js missing novalidate: ${tag.slice(0, 80)}`);
    }
  });

  await t.test('2. Auth Validation & Generic Credential Error Rules', () => {
    assert.ok(appJs.includes("'Enter a valid email address.'"), 'Invalid email must use exact copy');
    assert.ok(appJs.includes("'Incorrect email or password.'"), 'Wrong login must use generic message');
    assert.ok(
      !appJs.includes("window.showToast('Sign-In Notice'"),
      'Sign-In credential error must be inline only (no toast)'
    );
    assert.ok(
      !appJs.includes("window.showToast('Registration Notice'"),
      'Registration error must be inline only (no toast)'
    );
  });

  await t.test('3. Strong Password Rule Messages on Registration', () => {
    assert.ok(appJs.includes("'Password must be at least 8 characters.'"));
    assert.ok(appJs.includes("'Password must include at least 1 uppercase letter.'"));
    assert.ok(appJs.includes("'Password must include at least 1 lowercase letter.'"));
    assert.ok(appJs.includes("'Password must include at least 1 number.'"));
  });

  await t.test('4. Other Storefront Forms Use Inline Field Errors Instead of Validation Toasts', () => {
    assert.ok(!appJs.includes("window.showToast('Missing Details'"));
    assert.ok(appJs.includes('function setInlineFieldError('));
    assert.ok(appJs.includes('function clearFormInlineErrors('));
    assert.ok(appJs.includes('window.submitFooterNewsletter'));
  });
});
