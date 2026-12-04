// Tests unitaires des calculs de Gallifrey, exécutés dans la page réelle.
// Usage : node tests/unit.js
const { chromium, open } = require('./lib');
(async () => {
  const browser = await chromium.launch();
  const { page, errors } = await open(browser, { query: '?test' });
  // Le code de test est évalué dans la portée du script de la page (window.__G).
  const suite = () => {
    const R = [];
    const t = (name, fn) => { try { const r = fn(); R.push([name, r === true ? true : r]); } catch (e) { R.push([name, 'exception : ' + e.message]); } };
    const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
    const clone = o => JSON.parse(JSON.stringify(o));

    // Fonctions de base
    t('lin : bornes et milieu', () => lin(0, 0, 10) === 0 && lin(5, 0, 10) === 50 && lin(20, 0, 10) === 100 && lin(-3, 0, 10) === 0);
    t('lin : échelle inversée (plus bas = pire)', () => lin(10, 10, 0) === 0 && lin(0, 10, 0) === 100);
    t('lin : seuils égaux', () => lin(5, 5, 5) === 100 && lin(4, 5, 5) === 0);
    t('num : virgule décimale et texte', () => num('2,5') === 2.5 && num('12') === 12 && num('abc') === 0);
    t('esc : neutralise le HTML', () => esc('<img src=x onerror="a">&\'') === '&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;' || 'obtenu : ' + esc('<img src=x onerror="a">&\''));
    t('esc : null et undefined donnent une chaîne vide', () => esc(null) === '' && esc(undefined) === '');

    // Classes de priorité
    t('cls : seuils 70 / 50 / 30', () => cls(70)[0] === 'Urgent' && cls(69.9)[0] === 'Prioritaire' && cls(50)[0] === 'Prioritaire'
      && cls(49.9)[0] === 'À programmer' && cls(30)[0] === 'À programmer' && cls(29.9)[0] === 'Surveillance');
    t('fisCls : classes NF P 10-202', () => fisCls(0.1) === 'microfissure' && fisCls(1) === 'fissure' && fisCls(2) === 'fissure' && fisCls(2.1) === 'lézarde');
    t('dpeEst : A à G selon la consommation', () => dpeEst(50) === 0 && dpeEst(70) === 0 && dpeEst(71) === 1 && dpeEst(500) === 6);

    // Indice global
    const all = inDos();
    t('le dossier de démonstration contient des bâtiments', () => all.length > 0 || 'aucun bâtiment');
    t('indice : G et blocs entre 0 et 100 pour chaque bâtiment', () => {
      const bad = all.filter(b => { const s = score(b); return ![s.G, s.P, s.F, s.E].every(v => isFinite(v) && v >= -1e-9 && v <= 100 + 1e-9); });
      return bad.length === 0 || 'hors bornes : ' + bad.map(b => b.nom).join(', ');
    });
    t('indice : G = moyenne pondérée α·P + β·F + γ·E (hors alerte)', () => {
      const W = S.config.W, tot = W.p + W.f + W.e;
      const bad = all.map(b => score(b)).filter(s => !s.alerte && !near(s.G, (W.p * s.P + W.f * s.F + W.e * s.E) / tot));
      return bad.length === 0 || bad.length + ' écart(s)';
    });
    t('règle de sécurité : une alerte relève G au plancher', () => {
      const b = clone(all[0]); const m = clone(meas(all[0]));
      m.ouv = num(S.config.alerte.ouv) + 1;
      const s = score(b, m);
      return (s.alerte && s.G >= num(S.config.alerte.plancher)) || `alerte=${s.alerte} G=${s.G}`;
    });
    t('règle de sécurité : pas d\'alerte sous les seuils', () => {
      const b = clone(all[0]); const m = clone(meas(all[0]));
      m.ouv = 0; m.def = 0;
      return score(b, m).alerte === false;
    });
    t('indice : dégrader l\'état physique ne baisse jamais G', () => {
      const bad = all.filter(b => { const m = clone(meas(b)); const g0 = score(b, m).G; if (m.def == null) return false; m.def = (m.def || 0) + 20; return score(b, m).G < g0 - 1e-9; });
      return bad.length === 0 || 'non monotone : ' + bad.map(b => b.nom).join(', ');
    });
    t('classement trié par indice décroissant', () => { const r = ranked(); return r.every((x, i) => i === 0 || r[i - 1].s.G >= x.s.G); });

    // Effets des travaux
    t('applyEff : =, *, +, - et plancher à 0', () => {
      const o = applyEff({ a: 10, b: 4, c: 3, d: 1 }, 'a=2; b*0.5; c+1\nd-5');
      return (o.a === 2 && o.b === 2 && o.c === 4 && o.d === 0) || JSON.stringify(o);
    });
    t('applyEff : ignore les clés inconnues et les lignes invalides', () => {
      const o = applyEff({ a: 10 }, 'zz=3; a = ; n\'importe quoi');
      return (o.a === 10 && !('zz' in o)) || JSON.stringify(o);
    });
    t('simulation : appliquer tous les travaux ne fait pas monter G', () => {
      const ids = S.config.travaux.map(x => x.id);
      const bad = all.filter(b => score(b, simulate(b, ids)).G > score(b).G + 1e-9);
      return bad.length === 0 || 'G augmente : ' + bad.map(b => b.nom).join(', ');
    });

    // Décret tertiaire
    t('décret tertiaire : soumis selon usage et surface', () => dtSoumis({ type: 'École', surf: 1000 }) && !dtSoumis({ type: 'École', surf: 999 })
      && !dtSoumis({ type: 'Logement social', surf: 5000 }) && dtSoumis({ type: 'Gymnase', surf: '1 200'.replace(' ', '') }));
    t('décret tertiaire : plafonds −40 / −50 / −60 % de la référence', () => {
      const d = dtCalc({ conRef: 200 }, { con: 150 }, null);
      return (d.refSaisie && near(d.obj[0].c, 120) && near(d.obj[1].c, 100) && near(d.obj[2].c, 80) && !d.obj[0].ok) || JSON.stringify(d.obj);
    });
    t('décret tertiaire : sans référence saisie, la consommation relevée sert de référence', () => {
      const d = dtCalc({}, { con: 300 }, { con: 170 });
      return (!d.refSaisie && d.ref === 300 && d.obj[0].okSim === true && d.obj[1].okSim === false) || JSON.stringify(d);
    });
    t('décret tertiaire : pas de calcul sans consommation', () => dtCalc({}, { con: 0 }, null) === null);
    return R;
  };
  const results = await page.evaluate(src => window.__G(src), `(${suite.toString()})()`);
  await browser.close();
  let ko = 0;
  errors.forEach(e => { ko++; console.log('  ÉCHEC erreur JS → ' + e); });
  for (const [name, r] of results) { if (r === true) console.log('  ok   ' + name); else { ko++; console.log('  ÉCHEC ' + name + ' → ' + r); } }
  console.log(`${results.length - ko + errors.length}/${results.length + errors.length} tests réussis`);
  process.exit(ko ? 1 : 0);
})();
