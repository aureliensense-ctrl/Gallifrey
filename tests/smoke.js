// Test de fumée : charge index.html (bureau + mobile), clique chaque onglet, relève les erreurs JS.
// Usage : node tests/smoke.js   (lancer d'abord `npm install` dans tests/ pour la 3D, le PDF et Excel)
const { chromium, open, libsInstalled } = require('./lib');
(async () => {
  if (!libsInstalled()) console.log('attention : bibliothèques absentes (npm install dans tests/), 3D/PDF/Excel non testés');
  const browser = await chromium.launch();
  const all = [];
  for (const vp of [{ width: 1366, height: 900 }, { width: 390, height: 844 }]) {
    const { ctx, page, errors } = await open(browser, { viewport: vp });
    const n = await page.$$eval('nav button, nav a', e => e.length);
    let clicked = 0;
    for (let i = 0; i < n; i++) {
      const el = (await page.$$('nav button, nav a'))[i];
      try { if (el && await el.isVisible()) { await el.click({ timeout: 1500 }); clicked++; await page.waitForTimeout(300); } } catch (e) {}
    }
    const has3D = await page.evaluate(() => typeof THREE !== 'undefined');
    console.log(`viewport ${vp.width}px : ${clicked}/${n} onglets cliqués, three.js ${has3D ? 'chargé' : 'absent'}`);
    all.push(...errors.map(e => `[${vp.width}] ${e}`));
    await ctx.close();
  }
  await browser.close();
  console.log(all.length ? all.join('\n') : 'Aucune erreur JS');
  process.exit(all.length ? 1 : 0);
})();
