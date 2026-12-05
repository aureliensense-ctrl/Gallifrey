// Outils communs aux tests : ouvre index.html dans Chromium en servant les bibliothèques
// de cdn.jsdelivr.net depuis tests/node_modules (installées par `npm install` dans tests/),
// et en coupant les autres accès réseau (API publiques, polices) pour des tests reproductibles.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const NM = path.join(__dirname, 'node_modules');

async function routeCdn(page) {
  await page.route('**/*', route => {
    const url = route.request().url();
    if (url.startsWith('file:') || url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
    const m = url.match(/^https:\/\/cdn\.jsdelivr\.net\/npm\/((?:@[^/]+\/)?[^@/]+)@[^/]+\/(.+)$/);
    if (m) {
      const f = path.join(NM, m[1], m[2]);
      if (fs.existsSync(f)) return route.fulfill({ path: f, contentType: 'application/javascript' });
    }
    return route.abort();
  });
}

async function open(browser, opts = {}) {
  const file = path.resolve(opts.file || path.join(__dirname, '..', 'index.html'));
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1366, height: 900 }, acceptDownloads: true, timezoneId: 'Europe/Paris', locale: 'fr-FR' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept().catch(() => {}));
  await routeCdn(page);
  await page.goto('file://' + file + (opts.query || ''));
  await page.waitForTimeout(opts.wait || 800);
  return { ctx, page, errors };
}

const libsInstalled = () => fs.existsSync(path.join(NM, 'three'));

module.exports = { chromium, open, routeCdn, libsInstalled };
