// Audit d'accessibilité automatique (axe-core, règles WCAG 2.1 A et AA, base du RGAA 4.1).
// Parcourt l'accueil, l'ajout d'un bâtiment par son adresse, la fiche (3 onglets), le plan de travaux et le mode admin, puis une liste importée
// (aperçu, fiches incomplètes, recherche des adresses en série), sur bureau et téléphone.
// Usage : node tests/accessibilite.js [--detail]
const { chromium, open } = require('./lib');
const Q = require('./quartier');
const LISTES = require('./listes');
const path = require('path');
const AXE = path.join(__dirname, 'node_modules', 'axe-core', 'axe.min.js');
const detail = process.argv.includes('--detail');
(async () => {
  const browser = await chromium.launch();
  const found = new Map();
  // une largeur d'écran par contexte de navigateur, en même temps
  const auditeur = (page, vp) => async label => {
      const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } }));
      for (const v of r.violations) {
        const k = v.id; const e = found.get(k) || { impact: v.impact, help: v.help, nodes: new Set(), where: new Set() };
        v.nodes.forEach(n => e.nodes.add(n.target.join(' '))); e.where.add(`${label} ${vp.width}px`); found.set(k, e);
      }
  };
  const site = async vp => {
    const { ctx, page } = await open(browser, { viewport: vp });
    await page.addScriptTag({ path: AXE });
    const audit = auditeur(page, vp);
    await audit('accueil');
    // fenêtre « Ajouter un bâtiment » : vide, puis avec le plan et les valeurs proposées (services simulés)
    await Q.routes(page); await page.evaluate(() => document.getElementById('addb2').click()); await page.waitForTimeout(150); await audit('fenêtre adresse');
    await page.fill('#adrq', '12 rue jules ferry arras'); await page.keyboard.press('Enter'); await page.waitForTimeout(500); await audit('fenêtre adresse, résultat'); await page.keyboard.press('Escape');
    const go = async id => { await page.click(`#navlinks a[href="#${id}"]`); await page.waitForTimeout(300); };
    for (const id of ['ppiband', 'objband', 'docband', 'explain']) { await go(id); await audit(id); }
    await go('fiche-band');
    for (const tab of ['Travaux', 'Obligations', 'Historique', "Vue d'"]) { await page.click(`#ftabs >> text=${tab}`); await page.waitForTimeout(300); await audit('fiche/' + tab); }
    await go('adminpanel'); await audit('adminpanel');
    await page.click('#clientbtn'); await page.waitForTimeout(200); await page.selectOption('#cpsel', 'Ville de Montvallon'); await page.click('#cpgo'); await page.waitForTimeout(500); await audit('lien client');
    const u = await page.inputValue('#cpurl'); await page.goto('about:blank'); await page.goto(u); await page.waitForTimeout(1200); await page.addScriptTag({ path: AXE }); await audit('espace client');
    await page.locator('#rank .row').first().click(); await page.waitForTimeout(500); await audit('espace client/fiche');
    await ctx.close();
  };
  const liste = async vp => {
    const { ctx, page } = await open(browser, { viewport: vp }); page.setDefaultTimeout(8000);
    await page.addScriptTag({ path: AXE });
    const audit = auditeur(page, vp), go = async id => { await page.click(`#navlinks a[href="#${id}"]`); await page.waitForTimeout(300); };
    const lilas = Q.adresse('4 Rue des Lilas 62000 Arras', '4 Rue des Lilas'); lilas.geometry = { type: 'Point', coordinates: [Q.LO + .000732, Q.LA] }; // l'immeuble à côté de l'école
    await Q.routes(page, { ban: (r, u) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(Q.FC(/Ferry/.test(u) ? [Q.adresse('12 Rue Jules Ferry 62000 Arras', '12 Rue Jules Ferry')] : /Lilas/.test(u) ? [lilas] : [])) }) });
    const lit = async t => { await page.setInputFiles('#ximp', { name: 'liste.csv', mimeType: 'text/csv', buffer: Buffer.from(t) }); await page.waitForSelector('#ximpok'); await page.waitForTimeout(100); };
    await go('adminpanel'); await lit(LISTES.chassieu.t); await audit('aperçu d\'une liste');
    await lit('nom;adresse\nÉcole Jules Ferry;12 rue Jules Ferry\nGroupe scolaire Jules Ferry;14 rue Jules Ferry\nRésidence des Lilas;4 rue des Lilas\nAncien dépôt;chemin inconnu'); await page.fill('#ximpdos', 'Ville d\'essai'); await page.fill('#ximpcom', '62000 Arras'); await page.keyboard.press('Tab'); await page.waitForTimeout(150);
    await page.click('#ximpok'); await page.waitForTimeout(500); await audit('parc incomplet');
    await page.click('#lotb [data-lot]'); await page.waitForTimeout(150); await audit('fenêtre adresses en série');
    await page.click('#lotok'); await page.waitForSelector('#lotr .lotl', { timeout: 15000 }); await page.waitForTimeout(150); await audit('fenêtre adresses en série, résultat');
    await page.click('#lotno'); await page.locator('#rank .row').last().click(); await page.waitForTimeout(400);
    for (const tab of ["Vue d'", 'Travaux', 'Obligations']) { await page.click(`#ftabs >> text=${tab}`); await page.waitForTimeout(250); await audit('fiche incomplète/' + tab); }
    await ctx.close();
  };
  await Promise.all([{ width: 1366, height: 900 }, { width: 390, height: 844 }].flatMap(vp => [site(vp), liste(vp)]));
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
