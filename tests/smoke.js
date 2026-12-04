// Test de fumée : charge index.html (bureau + mobile), clique la navigation, relève les erreurs JS.
// Usage : node tests/smoke.js [chemin_html]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const file = path.resolve(process.argv[2] || 'index.html');
  const browser = await chromium.launch();
  const errors = [];
  for (const vp of [{ width: 1366, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport: vp });
    page.on('pageerror', e => errors.push(`[${vp.width}] pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`[${vp.width}] console: ${m.text()}`); });
    await page.goto('file://' + file);
    await page.waitForTimeout(800);
    const tabs = await page.$$('nav button, nav a, [data-tab], [data-view]');
    let clicked = 0;
    for (const t of tabs) {
      try { if (await t.isVisible()) { await t.click({ timeout: 1000 }); clicked++; await page.waitForTimeout(250); } } catch (e) {}
    }
    console.log(`viewport ${vp.width}px : ${clicked}/${tabs.length} éléments de navigation cliqués`);
    await page.close();
  }
  await browser.close();
  const real = errors.filter(e => !/net::ERR|Failed to load resource|ERR_NAME|ERR_TUNNEL/.test(e));
  console.log(real.length ? real.join('\n') : 'Aucune erreur JS');
  process.exit(real.length ? 1 : 0);
})();
