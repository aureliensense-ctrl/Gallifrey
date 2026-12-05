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
  // Hors ligne : aucune bibliothèque du CDN ne répond ; le site doit rester utilisable et l'expliquer.
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await ctx.newPage(), err = [];
    page.on('pageerror', e => err.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) err.push('console: ' + m.text()); });
    await page.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
    await page.goto('file://' + require('path').resolve(__dirname, '..', 'index.html')); await page.waitForTimeout(800);
    if (!/connexion/.test(await page.$eval('#v3d', e => e.innerText))) err.push('hors ligne : pas de message à la place de la maquette 3D');
    await page.click('#synthbtn'); await page.waitForTimeout(200);
    if (!/connexion/.test(await page.$eval('#toast', e => e.innerText))) err.push('hors ligne : pas de message pour le PDF');
    if ((await page.$$('#rank > li')).length < 3) err.push('hors ligne : classement vide');
    console.log(`hors ligne : ${err.length ? err.length + ' problème(s)' : 'site utilisable, messages affichés'}`);
    all.push(...err.map(e => '[hors ligne] ' + e)); await ctx.close();
  }
  await browser.close();
  // Sans WebGL (vieux poste, accélération graphique désactivée) : la maquette l'explique, les PDF se font quand même.
  {
    const nogl = await chromium.launch({ args: ['--disable-webgl', '--disable-3d-apis'] });
    const { page, errors } = await open(nogl, { viewport: { width: 1366, height: 900 } }), err = [];
    if (libsInstalled()) {
      if (!/WebGL/.test(await page.$eval('#v3d', e => e.innerText))) err.push('sans WebGL : pas de message à la place de la maquette 3D');
      try { await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('#synthbtn')]); } catch (e) { err.push('sans WebGL : rapport de synthèse non produit'); }
    }
    err.push(...errors.filter(e => !/Error creating WebGL context/.test(e))); // message de three.js lui-même, attendu
    console.log(`sans WebGL : ${err.length ? err.length + ' problème(s)' : 'message affiché, PDF produit'}`);
    all.push(...err.map(e => '[sans WebGL] ' + e)); await nogl.close();
  }
  console.log(all.length ? all.join('\n') : 'Aucune erreur JS');
  process.exit(all.length ? 1 : 0);
})();
