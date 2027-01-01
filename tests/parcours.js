// Parcours d'un visiteur qui découvre le site (bureau puis téléphone) :
// chaque étape fait ce qu'un débutant ferait et vérifie que le site répond de façon visible.
// Usage : node tests/parcours.js [--shots dossier]   (captures d'écran des étapes en option)
const { chromium, open } = require('./lib');
const fs = require('fs');

const shotsDir = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });

async function journey(browser, vp, tag) {
  const { ctx, page, errors } = await open(browser, { viewport: vp });
  const out = [];
  let n = 0;
  const step = async (name, fn) => {
    n++;
    try { const r = await fn(); out.push([name, r === undefined || r === true ? true : r]); }
    catch (e) { out.push([name, 'exception : ' + e.message.split('\n')[0]]); }
    if (shotsDir) await page.screenshot({ path: `${shotsDir}/${tag}_${String(n).padStart(2, '0')}.png` }).catch(() => {});
  };
  const download = async (selector) => {
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click(selector)]);
    const p = await d.path(); const size = fs.statSync(p).size;
    return size > 1000 || `fichier « ${d.suggestedFilename()} » trop petit (${size} o)`;
  };
  const text = sel => page.$eval(sel, e => e.innerText.replace(/\u00a0/g, ' ').trim());
  // menu en onglets : chaque lien affiche sa partie
  const go = async id => { await page.click(`#navlinks a[href="#${id}"]`); await page.waitForTimeout(250); };

  await step('la page affiche un titre et une présentation', async () => (await text('#htitle')).length > 5 && (await text('#htext')).length > 20 || 'titre ou texte vide');
  await step('le classement du parc liste les bâtiments', async () => { const c = await page.$$eval('#rank > li', l => l.length); return c >= 3 || `${c} bâtiment(s)`; });
  await step('cliquer un bâtiment du classement ouvre sa fiche', async () => {
    const li = (await page.$$('#rank > li'))[1]; const nom = (await li.innerText()).split('\n')[1] || (await li.innerText()).split('\n')[0];
    await li.click(); await page.waitForTimeout(500);
    const head = await text('#fhead');
    return head.includes(nom.trim()) || `fiche « ${head.slice(0, 40)} » au lieu de « ${nom} »`;
  });
  await step('le menu en onglets affiche une seule partie à la fois', async () => {
    await go('explain'); const v = await page.evaluate(() => ['parcband', 'explain', 'fiche-band'].map(id => getComputedStyle(document.getElementById(id)).display !== 'none'));
    await go('parcband'); return (!v[0] && v[1] && !v[2]) || JSON.stringify(v);
  });
  await step('cliquer un bâtiment sur le plan ouvre sa fiche', async () => {
    // le plan est redessiné après chaque sélection : on relit les identifiants et on recherche l'élément à chaque essai
    await go('parcband');
    const ids = await page.$$eval('#map [data-id]', l => { const vu = g => { const r = g.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!e && e.closest('[data-id]') === g };
      return [...new Set([...l].sort((a, b) => vu(b) - vu(a)).map(e => e.dataset.id))] }); // ceux dont le centre est visible d'abord
    if (!ids.length) return 'aucun bâtiment cliquable trouvé sur le plan';
    const before = await text('#fhead');
    for (const id of ids) { try { await go('parcband'); await page.locator(`#map [data-id="${id}"]`).first().click({ timeout: 4000 }); await page.waitForTimeout(300); if ((await text('#fhead')) !== before) return true; } catch (e) {} }
    return 'la fiche ne change pas en cliquant le plan';
  });
  await step('bouger un curseur de pondération recalcule la formule affichée', async () => {
    await go('parcband');
    const f0 = await text('#wform');
    await page.$eval('#wp', e => { e.value = String(Math.min(100, +e.value + 20)); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
    await page.waitForTimeout(300);
    return (await text('#wform')) !== f0 || 'formule inchangée';
  });
  await step('un préréglage « Sécurité d\'abord » s\'applique', async () => {
    const f0 = await text('#wform'); await page.click('#presets >> text=Sécurité'); await page.waitForTimeout(300);
    return (await text('#wform')) !== f0 || 'formule inchangée';
  });
  await step('l\'onglet « Travaux et coût » montre des travaux chiffrés', async () => {
    await go('fiche-band'); await page.click('#ftabs >> text=Travaux'); await page.waitForTimeout(400);
    const t = await text('#fbottom'); return /Travaux préconisés/.test(t) && (await page.locator('#fbottom input[type=checkbox]').count()) > 0 || 'aucun travail proposé';
  });
  await step('l\'onglet « Obligations » : échéances datées, liste repliée, un titre s\'ouvre', async () => {
    await page.click('#tb-obl'); await page.waitForTimeout(300); const t = await text('#fobl');
    if (!/Échéances/.test(t) || !/Obligations réglementaires à vérifier \(\d+\)/.test(t)) return 'échéances ou obligations absentes';
    const d = page.locator('#fobl details.inv').first(); if (await d.evaluate(e => e.open)) return 'liste dépliée d\'office';
    await d.locator('summary').click(); const ok = await d.evaluate(e => e.open && e.querySelector('small').getBoundingClientRect().height > 10); await d.locator('summary').click(); await page.click('#tb-trav'); await page.waitForTimeout(200); return ok || 'détail non affiché';
  });
  await step('cocher un travail met à jour le résultat simulé', async () => {
    const before = await text('#fbottom');
    await page.locator('#fbottom input[type=checkbox]').first().check(); await page.waitForTimeout(400);
    const after = await text('#fbottom');
    if (!(after !== before && /€/.test(after))) return 'pas de simulation chiffrée après la case cochée';
    if (vp.width <= 900 && !(await page.locator('.simbar').isVisible())) return 'pas de résumé de simulation visible sur petit écran';
    return true;
  });
  await step('l\'onglet « Historique et suivi » a du contenu', async () => {
    await page.click('#ftabs >> text=Historique'); await page.waitForTimeout(400);
    return (await text('#fhist')).length + (await text('#fsuivi')).length > 30 || 'onglet vide';
  });
  await step('retour à la vue d\'ensemble : la maquette 3D est dessinée', async () => {
    await page.click('#ftabs >> text=Vue d'); await page.waitForTimeout(800);
    const c = await page.$('#v3d canvas'); if (!c) return 'pas de canvas 3D';
    const bb = await c.boundingBox(); return bb.width > 150 && bb.height > 150 || `canvas ${bb.width}×${bb.height}`;
  });
  await step('les boutons de vue 3D (Sud, Dessus…) fonctionnent', async () => { await page.click('#views >> text=Dessus'); await page.click('#views >> text=Sud'); });
  await step('télécharger le rapport PDF client', () => download('#fhead >> text=Rapport PDF'));
  // rapport de synthèse : quelques pages puis une page par bâtiment ; rapport complet : toutes les sections (bureau seulement, plus long)
  const pages = async sel => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 40000 }), page.click(sel)]); return [d.suggestedFilename(), (fs.readFileSync(await d.path(), 'latin1').match(/\/Type\s*\/Page\b/g) || []).length]; };
  await step('télécharger le rapport de synthèse du dossier (une page par bâtiment)', async () => {
    await go('parcband'); const nb = await page.$$eval('#rank > li', l => l.length), [f, n] = await pages('#synthbtn');
    return (/^SYNTHESE_.+_\d{4}_\d{4}\.pdf$/.test(f) && n > nb && n <= nb + 9) || `${f} : ${n} pages pour ${nb} bâtiments`;
  });
  if (vp.width > 900) await step('télécharger le rapport complet du dossier', async () => {
    const nb = await page.$$eval('#rank > li', l => l.length), [f, n] = await pages('#fullbtn'); return (/^RAPPORT_COMPLET_.+\.pdf$/.test(f) && n > nb * 5) || `${f} : ${n} pages`;
  });
  await step('depuis « En bref », aller comparer les scénarios de travaux puis revenir à la vue d’ensemble', async () => {
    await go('fiche-band'); await page.click('#fbref [data-br="scn"]'); await page.waitForTimeout(300); const v = await page.isVisible('#scn'); await page.click('[data-ftab="syn"]'); await page.waitForTimeout(200);
    return (v && await page.isVisible('#fbref .card')) || 'scénarios non affichés';
  });
  await step('exporter la maquette IFC', async () => { await go('fiche-band'); return download('#ifcbtn'); });
  await step('télécharger les plans à jour', () => download('#plansbtn'));
  await step('le plan pluriannuel se recalcule quand on change le budget', async () => {
    await page.click('#nl-ppi'); await page.waitForTimeout(400);
    const t0 = await text('#ppi'); await page.fill('#ppib', '300000'); await page.press('#ppib', 'Tab'); await page.waitForTimeout(400);
    return (await text('#ppi')) !== t0 || 'plan inchangé';
  });
  await step('le budget du plan est conservé après rechargement de la page', async () => {
    await page.reload(); await page.waitForTimeout(800); await page.click('#nl-ppi'); await page.waitForTimeout(300);
    const v = await page.inputValue('#ppib'); return v === '300000' || `budget ${v} au lieu de 300000`;
  });
  await step('exporter le plan pluriannuel en Excel', () => download('#ppix'));
  await step('télécharger la note de décision (PDF, 2 pages)', async () => {
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('#ppid')]), b = fs.readFileSync(await d.path(), 'latin1'), n = (b.match(/\/Type\s*\/Page\b/g) || []).length;
    return (/^NOTE_DECISION_.+_\d{4}_\d{4}\.pdf$/.test(d.suggestedFilename()) && n >= 2 && n <= 3) || `${d.suggestedFilename()}, ${n} page(s)`;
  });
  await step('simuler un scénario depuis le comparateur de la fiche', async () => {
    await page.click('#ppi [data-pb]'); await page.waitForTimeout(500); await page.click('#scn [data-scn="cib"]'); await page.waitForTimeout(400);
    const on = await page.$('#scn li.on[data-k="cib"]'), sim = await page.$('#simres'); await page.click('#nl-ppi'); await page.waitForTimeout(300); return (!!on && !!sim) || 'scénario non simulé';
  });
  await step('ajouter les inspections à son agenda (.ics)', () => download('#icsbtn'));
  await step('depuis le calendrier des inspections, ouvrir la fiche d’un bâtiment', async () => {
    const nom = await text('#insp [data-insp]:visible'); await page.click('#insp [data-insp]:visible'); await page.waitForTimeout(700);
    const h = await text('#fhead'); return (await page.isVisible('#fiche-band') && h.includes(nom.trim())) || `fiche : ${h.slice(0, 60)}`;
  });
  await step('bâtiment en alerte : télécharger l’avis d’alerte sécurité', async () => {
    await go('parcband'); await page.locator('#rank > li', { hasText: 'Pasteur' }).first().click(); await page.waitForTimeout(500);
    const r = await download('#alertpdf'); if (r !== true) return r; await page.click('#tb-suivi'); await page.waitForTimeout(300);
    const t = await text('#fhist'); await page.click('#tb-syn');
    return /Avis d'alerte sécurité édité/.test(t) || 'avis absent de l’historique';
  });
  await step('mode opératoire : la météo du vol donne les créneaux (réponse Open-Meteo simulée), et un message hors ligne', async () => {
    await go('objband'); await page.click('#ot-avant');
    await page.click('[data-meteo]'); await page.waitForTimeout(600);
    if (!/indisponible/.test(await text('#meteo'))) return 'pas de message sans connexion';
    const t0 = new Date(Date.now() - 2 * 864e5), time = [], n = 5 * 24;
    for (let i = 0; i < n; i++) { const d = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate(), i); time.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:00`); }
    const H = { time, temperature_2m: time.map(x => +x.slice(11, 13) < 8 ? 3 : 10), precipitation: time.map(() => 0), wind_speed_10m: time.map(() => 3), wind_gusts_10m: time.map(() => 6) };
    await page.route('**/api.open-meteo.com/**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ hourly: H }) }));
    await page.click('[data-meteo]'); await page.waitForTimeout(600);
    const t = await text('#meteo'); await page.unroute('**/api.open-meteo.com/**');
    return (/8 h–17 h/.test(t) && /0 h–8 h/.test(t)) || 'créneaux absents : ' + t.slice(0, 160);
  });
  await step('mode opératoire : enregistrer un vol dans le registre', async () => {
    await go('objband'); await page.click('#ot-apres'); await page.waitForTimeout(200);
    if (!(await page.$('[data-voladd]'))) return 'pas de formulaire (mode consultation ?)';
    await page.fill('#vp', 'A. Martin'); await page.fill('#vdur', '18'); await page.click('[data-voladd]'); await page.waitForTimeout(300);
    return /1 vol, 18 min/.test(await text('#vols')) || 'vol absent : ' + (await text('#vols')).slice(0, 120);
  });
  await step('télécharger la check-list de terrain du mode opératoire', async () => { await go('objband'); return download('#mopdf'); });
  await step('la section Documents s\'affiche', async () => { await go('docband'); return (await text('#docs')).length > 20 || 'section vide'; });
  await step('la section Méthode explique le calcul', async () => { await go('explain'); return /indice/i.test(await text('#explainw')) || 'pas d\'explication'; });
  await step('« Rejouer le relevé drone » ne plante pas', async () => { await go('parcband'); await page.click('#fly'); await page.waitForTimeout(1500); });
  await step('changer de dossier met à jour le classement', async () => {
    const sel = page.locator('#dosbar select'); if (!await sel.count()) return 'pas de sélecteur de dossier';
    const opts = await sel.locator('option').evaluateAll(o => o.map(x => x.value)); if (opts.length < 2) return true;
    const r0 = await text('#rank'); await sel.selectOption(opts[1]); await page.waitForTimeout(500);
    const r1 = await text('#rank'); await page.locator('#dosbar select').selectOption(opts[0]); await page.waitForTimeout(300);
    return r1 !== r0 || 'classement identique';
  });
  await step('aucun élément ne déborde de l\'écran en largeur', async () => {
    const over = await page.evaluate(() => { const W = document.documentElement.clientWidth; const scroller = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return true; } return false; };
      return [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > W + 2 && getComputedStyle(e).position !== 'fixed' && !scroller(e); }).slice(0, 5).map(e => e.tagName + (e.id ? '#' + e.id : '') + '.' + e.className + ' « ' + e.textContent.trim().slice(0, 25) + ' »'); });
    const sw = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    return (sw <= 2 && over.length === 0) || `défilement horizontal ${sw}px ; ${over.join(', ')}`;
  });
  if (vp.width < 900) await step('téléphone : le classement avant la pondération, les notes et la maquette avant la fiche d\'identité', async () => {
    await go('parcband');
    const p = await page.evaluate(() => [document.getElementById('rank').getBoundingClientRect().top, document.getElementById('wp').getBoundingClientRect().top]);
    if (!(p[0] < p[1])) return 'pondération avant le classement';
    await go('fiche-band'); await page.waitForTimeout(300);
    const f = await page.evaluate(() => { const t = k => document.getElementById(k).getBoundingClientRect().top; return [t('fnot'), t('v3d'), t('fid')]; });
    const sw = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (sw > 2) return 'fiche : défilement horizontal de ' + sw + ' px';
    return (f[0] < f[1] && f[1] < f[2]) || 'ordre ' + f.join(' / ');
  });
  await step('documents : le choix du fichier se fait au clavier et affiche le nom du fichier', async () => {
    await go('docband'); await page.focus('#dcat'); await page.keyboard.press('Shift+Tab');
    if (await page.evaluate(() => document.activeElement.id) !== 'dfile') return 'champ fichier non atteint au clavier';
    await page.setInputFiles('#dfile', { name: 'plan_R1.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
    return (await text('#dfilen')) === 'plan_R1.pdf' || 'nom non affiché';
  });
  if (vp.width > 900) await step('admin : joindre une photo à un désordre, elle figure dans le rapport PDF', async () => {
    await go('parcband'); await page.locator('#rank > li').first().click(); await page.waitForTimeout(400);
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC', 'base64');
    await page.setInputFiles('[data-desph="0"]', { name: 'fissure.png', mimeType: 'image/png', buffer: png }); await page.waitForTimeout(600);
    if (!(await page.$('[data-desphv="0"]'))) return 'photo non jointe';
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('#pdfbtn')]);
    const pdf = fs.readFileSync(await d.path(), 'latin1');
    return (/\/Subtype \/Image/.test(pdf) && pdf.includes('Photos des d')) || 'pas de page photos dans le PDF';
  });
  if (vp.width > 900) await step('admin : les travaux réalisés passent par l’export et l’import Excel', async () => {
    await go('fiche-band'); await page.click('#tb-trav'); await page.waitForTimeout(300);
    await page.click('[data-fait]'); await page.waitForTimeout(300); await page.click('#tb-syn');
    await go('adminpanel');
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#xexp')]);
    await page.setInputFiles('#ximp', await d.path()); await page.waitForTimeout(800);
    const t = await text('#ximpprev'); await page.click('#ximpno');
    return /\d+ travaux réalisés/.test(t) || 'aperçu : ' + t.slice(0, 120);
  });
  await step('un désordre de la liste se voit sur la maquette 3D, puis « Dans la liste » ramène à sa ligne', async () => {
    await go('fiche-band'); await page.click('#tb-syn'); await page.waitForTimeout(300);
    if (vp.width < 900) { const D = page.locator('#fdes details.desd:not([open]) > summary'); if (await D.count()) await D.click(); const R = page.locator('#fdes [data-deso]'); if (await R.count() && await R.first().isVisible()) { await R.first().click(); if (!await page.locator('#fdes tr.op [data-desloc]').isVisible()) return 'la ligne ne s\'ouvre pas'; } }
    await page.locator('#fdes [data-desloc]:visible').first().click(); await page.waitForTimeout(900);
    const lab = page.locator('#dlab'); if (!await lab.isVisible()) return 'pas d\'étiquette sur la maquette'; const t = await lab.innerText(); if (!/de la gauche/.test(t)) return 'étiquette sans position : ' + t;
    const top = await page.evaluate(() => { const a = document.getElementById('dlab').getBoundingClientRect(), b = document.getElementById('ftabs').getBoundingClientRect(); return a.top - b.bottom; }); if (top < 0) return 'étiquette cachée sous les onglets';
    await lab.locator('[data-desback]').click(); await page.waitForTimeout(200); const v = await page.evaluate(() => { const r = document.querySelector('#fdes tr.sel').getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight; }); await page.evaluate(() => document.querySelector('#dlab [data-desx]').click());
    return v || 'la ligne n\'est pas à l\'écran';
  });
  if (vp.width > 900) await step('admin : importer une semaine de sondes CO₂ donne l\'indice ICONE', async () => {
    await go('parcband');
    await page.locator('#rank > li', { hasText: 'Groupe scolaire' }).click(); await page.waitForTimeout(300);
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#sondeex')]);
    await page.setInputFiles('#sondefile', await d.path()); await page.waitForTimeout(800);
    if (!/ICONE : \d/.test(await text('#sondeprev'))) return 'pas d\'indice ICONE dans l\'aperçu';
    await page.click('#sondeok'); await page.waitForTimeout(400);
    return /indice ICONE \(CSTB\)\s+\d \/ 5/.test(await text('#find')) || 'ICONE absent de la fiche';
  });
  await step('visite guidée : le reste de la page est flouté, la bulle ne cache pas la zone expliquée', async () => {
    await go('parcband'); await page.click('#tourbtn'); await page.waitForTimeout(900);
    const r = await page.evaluate(() => { const v = document.getElementById('tourveil'), t = document.getElementById('tour').getBoundingClientRect(), h = document.querySelector('.tourhi').getBoundingClientRect();
      const over = Math.max(0, Math.min(t.right, h.right) - Math.max(t.left, h.left)) * Math.max(0, Math.min(t.bottom, h.bottom) - Math.max(t.top, h.top));
      return { veil: !v.hidden && /polygon/.test(v.style.clipPath) && /blur/.test(getComputedStyle(v).backdropFilter), over: over / (t.width * t.height) }; });
    await page.click('#tourq'); const gone = await page.evaluate(() => document.getElementById('tourveil').hidden);
    return (r.veil && r.over < 0.25 && gone) || JSON.stringify({ ...r, gone });
  });
  await step('lien client : consultation seule, sans mode opératoire ni paramètres', async () => {
    await page.click('#clientbtn'); await page.selectOption('#cpsel', 'Ville de Montvallon'); await page.click('#cpgo'); await page.waitForTimeout(500);
    const u = await page.inputValue('#cpurl'); await page.keyboard.press('Escape');
    await page.goto(u); await page.waitForTimeout(1200);
    const r = await page.evaluate(() => ({ links: [...document.querySelectorAll('#navlinks a')].filter(a => getComputedStyle(a).display !== 'none').map(a => a.getAttribute('href')), rows: document.querySelectorAll('#rank .row').length, cli: document.getElementById('dosbar').textContent }));
    await page.locator('#rank .row').first().click(); await page.waitForTimeout(500);
    const edit = await page.$$eval('#fiche-band input:not([type=checkbox]):not([disabled]), #fiche-band select:not([disabled]), #fiche-band textarea', l => l.length);
    const ok = !r.links.includes('#objband') && !r.links.includes('#adminpanel') && r.rows === 5 && /Ville de Montvallon/.test(r.cli) && edit === 0 && !(await page.$('#clientbtn:visible'));
    return ok || JSON.stringify({ ...r, edit });
  });
  await ctx.close();
  out.push(...errors.map(e => ['erreur JavaScript', e]));
  return out;
}

(async () => {
  let ko = 0, tot = 0;
  // les deux parcours sont indépendants : chacun dans son navigateur, ils tournent en même temps
  const J = await Promise.all([['bureau', { width: 1366, height: 900 }], ['mobile', { width: 360, height: 780 }]].map(async ([tag, vp]) => { const browser = await chromium.launch(), res = await journey(browser, vp, tag); await browser.close(); return [tag, vp, res] }));
  for (const [tag, vp, res] of J) {
    console.log(`— ${tag} (${vp.width}px)`);
    for (const [name, r] of res) { tot++; if (r === true) console.log('  ok   ' + name); else { ko++; console.log('  ÉCHEC ' + name + ' → ' + r); } }
  }
  console.log(`${tot - ko}/${tot} étapes réussies`);
  process.exit(ko ? 1 : 0);
})();
