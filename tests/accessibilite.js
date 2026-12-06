// Audit d'accessibilité automatique (axe-core, règles WCAG 2.1 A et AA, base du RGAA 4.1).
// Parcourt l'accueil, la fiche (3 onglets), le plan de travaux et le mode admin, sur bureau et téléphone.
// Usage : node tests/accessibilite.js [--detail]
const { chromium, open } = require('./lib');
const path = require('path');
const AXE = path.join(__dirname, 'node_modules', 'axe-core', 'axe.min.js');
const detail = process.argv.includes('--detail');
(async () => {
  const browser = await chromium.launch();
  const found = new Map();
  for (const vp of [{ width: 1366, height: 900 }, { width: 390, height: 844 }]) {
    const { ctx, page } = await open(browser, { viewport: vp });
    await page.addScriptTag({ path: AXE });
    const audit = async (label) => {
      const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } }));
      for (const v of r.violations) {
        const k = v.id; const e = found.get(k) || { impact: v.impact, help: v.help, nodes: new Set(), where: new Set() };
        v.nodes.forEach(n => e.nodes.add(n.target.join(' '))); e.where.add(`${label} ${vp.width}px`); found.set(k, e);
      }
    };
    await audit('accueil');
    const go = async id => { await page.click(`#navlinks a[href="#${id}"]`); await page.waitForTimeout(300); };
    for (const id of ['ppiband', 'objband', 'docband', 'explain']) { await go(id); await audit(id); }
    await go('fiche-band');
    for (const tab of ['Travaux', 'Historique', "Vue d'"]) { await page.click(`#ftabs >> text=${tab}`); await page.waitForTimeout(300); await audit('fiche/' + tab); }
    await page.click('#admbtn'); await page.waitForTimeout(400); await audit('admin');
    for (const id of ['adminpanel', 'objband', 'docband']) { await go(id); await audit('admin/' + id); }
    await ctx.close();
  }
  await browser.close();
  const order = { critical: 0, serious: 1, moderate: 2, minor: 3 };
  const list = [...found.entries()].sort((a, b) => order[a[1].impact] - order[b[1].impact]);
  for (const [id, e] of list) {
    console.log(`${e.impact.padEnd(9)} ${id} (${e.nodes.size} élément(s)) : ${e.help}`);
    if (detail) [...e.nodes].slice(0, 8).forEach(n => console.log('            ' + n));
  }
  console.log(list.length ? `${list.length} règle(s) non respectée(s)` : 'Aucune erreur d\'accessibilité détectée automatiquement');
  process.exit(list.length ? 1 : 0);
})();
