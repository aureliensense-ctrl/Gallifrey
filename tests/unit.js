// Tests unitaires des calculs de Gallifrey, exécutés dans la page réelle.
// Usage : node tests/unit.js
const { chromium, open } = require('./lib');
const Q = require('./quartier');
const LISTES = require('./listes');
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
    t('cls : seuils 70 / 50 / 30 sur l\'indice affiché, arrondi', () => cls(70)[0] === 'Urgent' && cls(69.5)[0] === 'Urgent' && cls(69.4)[0] === 'Prioritaire' && cls(49.6)[0] === 'Prioritaire'
      && cls(49.4)[0] === 'À programmer' && cls(30)[0] === 'À programmer' && cls(29.4)[0] === 'Surveillance' && urgG(69.6) && !urgG(69.4));
    t('fisCls : classes NF P 10-202', () => fisCls(0.1) === 'microfissure' && fisCls(1) === 'fissure' && fisCls(2) === 'fissure' && fisCls(2.1) === 'lézarde');
    t('dpeEst : A à G selon la consommation', () => dpeEst(50) === 0 && dpeEst(70) === 0 && dpeEst(71) === 1 && dpeEst(500) === 6);
    // Énergie de chauffage, émissions et double étiquette du DPE
    t('coefficient de l\'électricité : 2,3 en 2025, 1,9 en 2026, 1,7 à partir du 1er janvier 2027', () => coefElec('2025-12-31') === 2.3 && coefElec('2026-01-01') === 1.9 && coefElec('2026-12-31') === 1.9 && coefElec('2027-01-01') === 1.7);
    t('dpeEst : énergie inconnue, consommation seule (comme avant)', () => dpeEst({ con: 240 }) === 3 && dpeEst({ con: 240, en: null }) === 3);
    t('dpeEst : gaz, la plus mauvaise des deux étiquettes (240 kWh → énergie D, climat E)', () => near(gesOf({ con: 240, en: 'gaz' }), 54.48) && dpeEst({ con: 240, en: 'gaz' }) === 4);
    t('DPE tertiaire : échelle selon l\'usage du bâtiment (arrêté du 7 décembre 2007)', () => {
      const c = ['Bureaux', 'Mairie', 'École', 'Crèche', 'Collège', 'EHPAD', 'Gymnase', 'Médiathèque', 'Logement social', 'Maison individuelle'].map(dpeCat).join(',');
      return c === 'bur,bur,bur,bur,bur,cont,aut,aut,hab,hab' || c;
    });
    t('DPE tertiaire : classe donnée par l\'énergie seule, sur l\'échelle de l\'usage (285 kWh gaz : bureaux D, logement E)', () => {
      const r = [dpeEst({ con: 285, en: 'gaz', dc: 'bur' }), dpeEst({ con: 285, en: 'gaz', dc: 'hab' }), dpeEst({ con: 285, en: 'gaz' }), dpeEst({ con: 300, en: 'gaz', dc: 'cont' }), dpeEst({ con: 200, en: 'gaz', dc: 'aut' })];
      return r.join() === '3,4,4,2,3' || r.join();
    });
    t('DPE tertiaire : étiquette climat sur l\'échelle de l\'usage (240 kWh gaz : bureaux D, logement E)', () => {
      const r = [gesCls({ con: 240, en: 'gaz', dc: 'bur' }), gesCls({ con: 240, en: 'gaz', dc: 'hab' }), gesCls({ con: 240, en: null, dc: 'bur' })];
      return r.join() === '3,4,' || r.join();
    });
    t('DPE tertiaire : indicateur « Classe DPE » qui cite l\'échelle utilisée quand le DPE n\'est pas fourni', () => {
      const b0 = S.parc.find(x => x.type === 'Mairie' || x.type === 'Bureaux');
      if (!b0) return 'pas de mairie ni de bureaux dans la démonstration';
      const b = JSON.parse(JSON.stringify(b0)); b.dpe = ''; const s = score(b);
      const row = calcInd(b, s).find(r => r[1] === 'Classe DPE');
      return (row && /échelle des bureaux, administration et enseignement/.test(row[2])) || JSON.stringify(row);
    });
    t('dpeEst : électricité multipliée par 1,9 en 2026 puis 1,7 en 2027 (100 kWh → D puis C)', () => dpeEst({ con: 100, en: 'elec' }, '2026-06-01') === 3 && dpeEst({ con: 100, en: 'elec' }, '2027-01-01') === 2);
    t('émissions : réseau de chaleur sans contenu CO₂ saisi → non calculées ; contenu saisi → utilisé', () => gesOf({ con: 200, en: 'rcu' }) === null && near(gesOf({ con: 200, en: 'rcu', fe: 0.1 }), 20));
    t('énergie lue dans un fichier : libellé ou code, accents ignorés', () => enKey('Gaz naturel') === 'gaz' && enKey('fioul') === 'fioul' && enKey('Électricité') === 'elec' && enKey('pompe a chaleur') === 'pac' && enKey('Réseau de chaleur') === 'rcu' && enKey('vapeur') === null);
    t('simulation : le remplacement du chauffage passe à la pompe à chaleur et divise les émissions d\'un bâtiment au gaz', () => {
      const b = clone(inDos().find(x => x.en === 'gaz')), m = meas(b), m2 = simulate(b, ['t8']);
      return (m2.en === 'pac' && gesOf(m2) < gesOf(m) * 0.25 && epOf(m2, '2027-01-01') < epOf(m, '2027-01-01')) || JSON.stringify([m.en, m2.en, gesOf(m), gesOf(m2)]);
    });
    t('simulation : bâtiment déjà chauffé par pompe à chaleur, le gain du changement d\'énergie n\'est pas compté', () => {
      const b = clone(inDos().find(x => x.en === 'gaz')); b.en = 'pac'; const m = meas(b), a = simulate(b, ['t8']), c = simulate(b, ['t11']);
      const g = clone(b); g.en = 'gaz'; const d = simulate(g, ['t8']);
      return (a.con === m.con && near(c.con, m.con * 0.375) && near(d.con, m.con * 0.4) && c.dpe === 1) || JSON.stringify([m.con, a.con, c.con, d.con]);
    });
    t('simulation : énergie inconnue, le remplacement du chauffage ne change pas d\'énergie', () => { const b = clone(inDos()[0]); delete b.en; const m2 = simulate(b, ['t8']); return m2.en === null && gesOf(m2) === null; });
    t('effet lisible : « en=pac » devient « chauffage → pompe à chaleur »', () => effTxt('con*0.5; en=pac').includes('chauffage → pompe à chaleur'));
    t('ancienne sauvegarde (version 9) : remplacement du chauffage passé à la pompe à chaleur, effet modifié conservé', () => {
      const o = clone(S); o.config.ver = 9; const t8 = o.config.travaux.find(t => t.id === 't8'), t11 = o.config.travaux.find(t => t.id === 't11'); t8.eff = 'con*0.75; temp=20'; t11.eff = 'con*0.4; dpe=1';
      const n = normState(o), a = n.config.travaux.find(t => t.id === 't8'), c = n.config.travaux.find(t => t.id === 't11');
      return (/en=pac/.test(a.eff) && c.eff === 'con*0.4; dpe=1' && n.config.ver === 15) || JSON.stringify([a.eff, c.eff, n.config.ver]);
    });
    t('ancienne sauvegarde (version 11) : pompe à chaleur ×0,4 et rénovation globale ×0,15, effet modifié conservé', () => {
      const o = clone(S); o.config.ver = 11; const t8 = o.config.travaux.find(t => t.id === 't8'), t11 = o.config.travaux.find(t => t.id === 't11'); t8.eff = 'con*0.5; en=pac; temp=20'; t11.eff = 'con*0.5; en=pac; dpe=1';
      const n = normState(o), a = n.config.travaux.find(t => t.id === 't8'), c = n.config.travaux.find(t => t.id === 't11');
      const o2 = clone(S); o2.config.ver = 11; Object.assign(o2.config.travaux.find(t => t.id === 't11'), { eff: 'con*0.45; en=pac; dpe=1', nom: 'Rénovation énergétique globale (objectif niveau RE2020)' }); o2.config.ind.find(i => i.id === 'dpe').lab = 'Classe DPE et écart au niveau RE2020';
      const n2 = normState(o2), c2 = n2.config.travaux.find(t => t.id === 't11');
      if (/RE2020/.test(c2.nom + n2.config.ind.find(i => i.id === 'dpe').lab)) return 'RE2020 encore cité : ' + c2.nom;
      return (a.eff === 'con*0.4; en=pac; temp=20' && c.eff === 'con*0.5; en=pac; dpe=1' && c2.eff === defaultConfig().travaux.find(x => x.id === 't11').eff && /th=5/.test(c2.eff) && n.config.ver === 15) || JSON.stringify([a.eff, c.eff, c2.eff, n.config.ver]);
    });
    t('isolation par l\'extérieur : chiffrée sur les murs (80 % des façades), gain de 20 %, ancienne sauvegarde migrée', () => {
      const b = clone(inDos().find(x => x.en === 'gaz')), L = costLines(b, ['t4'])[0], m = meas(b), m2 = applyEff(m, S.config.travaux.find(t => t.id === 't4').eff);
      const o = clone(S); o.config.ver = 12; Object.assign(o.config.travaux.find(t => t.id === 't4'), { eff: 'th=5; con*0.7', base: 'dep_m2', pu: 170, desc: 'Traitement des parois repérées en déperdition.' });
      const n = normState(o), t4 = n.config.travaux.find(t => t.id === 't4');
      const o2 = clone(S); o2.config.ver = 12; Object.assign(o2.config.travaux.find(t => t.id === 't4'), { base: 'dep_m2', pu: 200 });
      const k = normState(o2).config.travaux.find(t => t.id === 't4');
      return (near(L.q, Math.round(facArea(b) * 0.8 * 10) / 10) && near(m2.con, m.con * 0.8) && t4.eff === 'th=5; con*0.8' && t4.base === 'mur_m2' && /façades repérées/.test(t4.desc) && k.base === 'dep_m2' && k.pu === 200 && n.config.ver === 15)
        || JSON.stringify([L.q, facArea(b), m2.con, t4, k]);
    });
    t('simulation : la rénovation globale donne une consommation cohérente avec la classe A ou B annoncée', () => {
      const bad = S.parc.filter(b => S.config.travaux.some(t => t.id === 't11' && trig(t, meas(b), b))).map(b => simulate(b, ['t11'])).filter(m2 => dpeEst({ ...m2, dpe: null }) > 1 || m2.dpe > 1);
      return bad.length === 0 || JSON.stringify(bad.map(m => [m.con, m.en, m.dpe]));
    });
    t('simulation : classe DPE relevée décalée de l\'écart calculé ; classe fixée jamais plus mauvaise qu\'au départ', () => {
      const b = clone(S.parc.find(x => x.en === 'gaz' && x.type === 'Logement social' && num(x.con) > 300)); b.dpe = 'G'; const m = meas(b), m2 = simulate(b, ['t8']), e = x => dpeEst({ ...x, dpe: null });
      const ok1 = m2.dpe === m.dpe + e(m2) - e(m) && m2.dpe < m.dpe;
      const c = clone(b); c.dpe = 'A'; const m3 = simulate(c, ['t11']);
      const d = clone(b); d.dpe = 'G'; const m4 = simulate(d, ['t11']);
      return (ok1 && m3.dpe === 0 && m4.dpe === 1) || JSON.stringify([m.dpe, m2.dpe, e(m), e(m2), m3.dpe, m4.dpe]);
    });
    t('décence énergétique : G depuis 2025, F en 2028, E en 2034, logements seulement', () => {
      const L = { type: 'Logement social' }, a = decence(L, 6, '2026-12-18'), f = decence(L, 5, '2026-12-18'), f2 = decence(L, 5, '2028-01-01'), e = decence(L, 4, '2026-12-18'), d = decence(L, 3, '2026-12-18');
      return (a.past && /depuis le 1er janvier 2025/.test(a.txt) && !f.past && /à partir du 1er janvier 2028/.test(f.txt) && f2.past && /2034/.test(e.txt) && d.ok && decence({ type: 'École' }, 6) === null && !/gelé/.test(a.txt) && /loyer gelé.*art\. 159/.test(decence({ type: 'Maison individuelle' }, 5, '2026-12-18').txt) && !/gelé/.test(decence({ type: 'Maison individuelle' }, 4, '2026-12-18').txt)) || JSON.stringify([a, f, f2, e, d]);
    });
    t('classe au 1er janvier 2027 signalée pour un bâtiment chauffé à l\'électricité', () => { const m = { con: 100, en: 'elec', dpe: null }; return dpe2027(m) === (today() < '2027-01-01' ? 2 : null) && dpe2027({ con: 100, en: 'gaz', dpe: null }) === null; });
    t('plan pluriannuel : émissions du parc qui baissent année après année', () => {
      const B = inDos(), P = ppiPlan(B, 1e9, 4), E = ppiEffect(B, P), last = E.rows[E.rows.length - 1];
      return (E.e0.nco2 === B.length && E.e0.co2 > 0 && last.co2 < E.e0.co2 && E.rows.every((r, i) => i === 0 || r.co2 <= E.rows[i - 1].co2 + 1e-9)) || JSON.stringify([E.e0.co2, E.rows.map(r => r.co2)]);
    });
    t('décret BACS : plus de 290 kW depuis 2025, 70 à 290 kW en 2030, logements exclus', () => {
      const a = bacs({ type: 'École', pch: 320 }), c = bacs({ type: 'École', pch: 180 }, '2026-12-18'), c2 = bacs({ type: 'École', pch: 180 }, '2030-01-01'), d = bacs({ type: 'Crèche', pch: 45 }), u = bacs({ type: 'Bureaux' });
      return (a.k === 'oui' && /1er janvier 2025/.test(a.txt) && c.k === '2030' && c2.k === 'oui' && d.k === 'non' && u.k === '?' && bacs({ type: 'Logement social', pch: 500 }) === null) || JSON.stringify([a, c, c2, d, u]);
    });
    t('DPE de l\'ADEME : énergie principale de chauffage reconnue (pompe à chaleur par le générateur)', () => enAdeme('Gaz naturel') === 'gaz' && enAdeme('Électricité', 'PAC air/eau') === 'pac' && enAdeme('Électricité', 'Convecteur électrique NFC') === 'elec' && enAdeme('Bois – Granulés (pellets) ou briquettes') === 'bois' && enAdeme('Propane') === 'gpl' && enAdeme('Réseau de Chauffage urbain') === 'rcu' && enAdeme('Fioul domestique') === 'fioul' && enAdeme('Non affecté') === null && enAdeme('') === null);
    // Facture énergétique, temps de retour et gestion technique du chauffage (décret BACS)
    t('facture énergétique : consommation × surface × prix du kWh, pompe à chaleur au prix de l\'électricité, prix inconnu non calculé', () => {
      const P = S.config.prix;
      return (near(factOf({ surf: 1000 }, { con: 200, en: 'gaz' }), 200 * 1000 * P.gaz) && near(factOf({ surf: 100 }, { con: 100, en: 'pac' }), 100 * 100 * P.elec) && factOf({ surf: 100 }, { con: 100, en: 'rcu' }) === null && factOf({ surf: 100 }, { con: 100, en: null }) === null
        && /à saisir dans les paramètres/.test(factTxt({ surf: 100 }, { con: 100, en: 'rcu' })) && /non renseignée/.test(factTxt({ surf: 100 }, { con: 100, en: null })) && /par an/.test(factTxt({ surf: 1000 }, { con: 200, en: 'gaz' }))) || JSON.stringify(P);
    });
    t('GTB (décret BACS) : préconisée au-delà de 70 kW en tertiaire, ni en logement ni sans puissance connue', () => {
      const b = clone(inDos()[0]), t14 = S.config.travaux.find(t => t.id === 't14'), m = meas(b);
      const r = [['École', 320], ['École', 180], ['École', 45], ['École', null], ['Logement social', 500]].map(([ty, p]) => { b.type = ty; b.pch = p; return trig(t14, m, b); });
      return (t14 && t14.pu === 25 && JSON.stringify(r) === JSON.stringify([true, true, false, false, false])) || JSON.stringify([t14, r]);
    });
    t('GTB : temps de retour = coût TTC ÷ 15 % de la facture, signalé dans l\'indicateur BACS', () => {
      const b = clone(inDos()[0]); Object.assign(b, { type: 'École', pch: 320, en: 'gaz', con: 200, surf: 1000, cout: {} });
      const m = meas(b), r = triGTB(b, m), C = S.config, c = 1000 * 25 * (1 + C.aleas / 100) * (1 + C.tva / 100), g = 0.15 * 200 * 1000 * C.prix.gaz;
      const row = calcInd(b, score(b)).find(x => /décret BACS/.test(x[1]));
      return (r && near(r.c, c) && near(r.g, g) && near(r.n, c / g) && /temps de retour estimé d'une GTB/.test(row[2])) || JSON.stringify([r, c, g, row]);
    });
    t('travaux préconisés : économie sur la facture et temps de retour affichés pour les travaux qui réduisent la consommation', () => {
      const b = inDos().find(x => x.nom === 'Groupe scolaire des Tilleuls'); select(b.id, true); ui.tab = 'trav'; drawFiche();
      const t = [...document.querySelectorAll('.tmeta')].map(x => x.textContent), gtb = t.find(x => /consommation −15/.test(x)), fis = t.find(x => /fissures/.test(x));
      return (gtb && /facture −[\d\s]+€\/an, retour en [\d,]+\sans/.test(gtb) && fis && !/facture/.test(fis)) || JSON.stringify(t);
    });
    t('plan pluriannuel : facture du parc qui baisse année après année', () => {
      const B = inDos(), P = ppiPlan(B, 1e9, 4), E = ppiEffect(B, P), last = E.rows[E.rows.length - 1];
      return (E.e0.nfac === B.filter(b => factOf(b, meas(b)) != null).length && E.e0.fac > 0 && last.fac < E.e0.fac) || JSON.stringify([E.e0.fac, E.rows.map(r => r.fac)]);
    });
    t('simulation : le remplacement du chauffage d\'un bâtiment au gaz réduit la facture estimée', () => { const b = clone(inDos().find(x => x.en === 'gaz')), m = meas(b), m2 = simulate(b, ['t8']); return factOf(b, m2) < factOf(b, m) || JSON.stringify([factOf(b, m), factOf(b, m2)]); });
    t('ancienne sauvegarde (version 13) : prix du fioul par défaut d\'octobre (0,195) remplacé par celui de novembre 2026 (0,166), prix modifié conservé', () => {
      const o = clone(S); o.config.ver = 13; o.config.prix.fioul = 0.195; const p = clone(S); p.config.ver = 13; p.config.prix.fioul = 0.21;
      const n = normState(o), q = normState(p);
      return (n.config.prix.fioul === 0.166 && q.config.prix.fioul === 0.21 && n.config.ver === 15 && defaultConfig().prix.fioul === 0.166) || JSON.stringify([n.config.prix.fioul, q.config.prix.fioul]);
    });
    t('ancienne sauvegarde (version 10) : GTB ajoutée au catalogue avant l\'étude géotechnique, prix de l\'énergie par défaut', () => {
      const o = clone(S); o.config.ver = 10; o.config.travaux = o.config.travaux.filter(t => t.id !== 't14'); delete o.config.prix;
      const n = normState(o), T = n.config.travaux, i = T.findIndex(t => t.id === 't14');
      return (i >= 0 && T[i + 1].id === 't12' && T[i].pu === 25 && T[i].base === 'surf' && n.config.prix.gaz > 0 && n.config.ver === 15) || JSON.stringify([i, n.config.prix, n.config.ver]);
    });
    t('prix de l\'énergie partiels dans une sauvegarde : complétés par les valeurs par défaut', () => { const o = clone(S); o.config.prix = { gaz: 0.12 }; const n = normState(o); return (n.config.prix.gaz === 0.12 && n.config.prix.elec > 0) || JSON.stringify(n.config.prix); });
    t('toiture solaire ou végétalisée (CCH L. 171-4) : signalée pour des travaux de structure sur un bâtiment scolaire de plus de 500 m² d\'emprise, pas pour un logement', () => {
      const b = clone(inDos()[0]); Object.assign(b, { type: 'École', L: 40, P: 20 }); b.des = b.des.concat([{ id: 'zz', t: 'fissure', face: 'S', u: .5, v: .5, l: 2, ouv: 3 }]);
      const f = x => investig(x, score(x)).find(i => /Toiture solaire/.test(i[0])), a = f(b), small = f(Object.assign(clone(b), { L: 20, P: 20 })), hab = f(Object.assign(clone(b), { type: 'Logement social' }));
      return (a && /800\sm²/.test(a[1]) && new RegExp(solPart() + '\\s%').test(a[1]) && !small && !hab && solPart('2026-12-18') === 40 && solPart('2027-07-01') === 50 && solPart('2025-01-01') === 30) || JSON.stringify([a, small, hab]);
    });
    // Réseau de chaleur le plus proche (France Chaleur Urbaine)
    t('réseau de chaleur : réponse de France Chaleur Urbaine lue (distance, contenu CO₂, EnR&R, périmètre prioritaire), champs absents tolérés', () => {
      const r = rcuOf({ distance: 59.6, futurNetwork: false, id: '4911C', inPDP: true, isEligible: true, name: 'Réseau de Belle Beille', rateCO2: 0.121, rateENRR: 64.2, isClasse: true }),
        f = rcuOf({ distance: 765, futurNetwork: true, id: '4910C', inPDP: false, isEligible: false, name: 'x', rateCO2: null, rateENRR: null }), v = rcuOf({});
      return (r.dist === 60 && r.co2 === 0.121 && r.enr === 64.2 && r.pdp && r.elig && f.co2 === null && f.futur && v.dist === null && rcuOf(null) === null
        && /Belle Beille \(4911C\), à 60\sm : raccordement envisageable/.test(rcuTxt(r)) && /en construction/.test(rcuTxt(f)) && /aucun réseau/.test(rcuTxt(v))) || JSON.stringify([r, f, v]);
    });
    t('réseau de chaleur : obligation de raccordement dans le périmètre prioritaire, alternative signalée sinon', () => {
      const b = clone(inDos().find(x => x.en === 'gaz')), base = { d: '2026-12-18', nat: [], tech: [], catnat: [], cav: [], err: [], dpe: [] };
      b.site = Object.assign({}, base, { rcu: { nom: 'Réseau X', id: '1', dist: 80, elig: true, pdp: true, co2: 0.1, enr: 60 } }); const a = siteNotes(b).join(' ');
      b.site = Object.assign({}, base, { rcu: { nom: 'Réseau X', id: '1', dist: 80, elig: true, pdp: false, co2: 0.1, enr: 60 } }); const c = siteNotes(b).join(' ');
      b.en = 'rcu'; const d = siteNotes(b).join(' ');
      return (/raccordement est obligatoire/.test(a) && /30\skW/.test(a) && /solution à comparer/.test(c) && !/Réseau X/.test(d)) || JSON.stringify([a, c, d]);
    });
    t('fiche : émissions de gaz à effet de serre dans les indicateurs calculés', () => { const b = inDos().find(x => x.en === 'gaz'), r = calcInd(b, score(b)).find(x => /gaz à effet de serre/.test(x[1])); return (r && /kgCO₂e\/m²\/an, étiquette climat [A-G]/.test(r[2])) || JSON.stringify(r); });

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

    // Plan pluriannuel de travaux
    t('plan : aucune année ne dépasse le budget, sauf travaux de sécurité en année 1', () => {
      const P = ppiPlan(all, 500000, 5);
      const bad = P.Y.map((y, i) => [i, y.tot - y.items.filter(x => i === 0 && x.secu).reduce((a, x) => a + x.c, 0)]).filter(([i, v]) => v > 500000 + 1);
      return bad.length === 0 || 'dépassement : ' + JSON.stringify(bad);
    });
    t('plan : tout le montant est programmé ou reporté, rien ne se perd', () => {
      const P = ppiPlan(all, 500000, 3);
      const prog = P.Y.reduce((a, y) => a + y.tot, 0) + P.hors.reduce((a, x) => a + x.c, 0);
      return near(prog, P.total, 1) || `programmé ${prog} / total ${P.total}`;
    });
    t('plan : avec un budget illimité, tout est en année 1', () => { const P = ppiPlan(all, 1e12, 3); return (P.hors.length === 0 && P.Y[1].items.length === 0) || 'reste des travaux après l\'année 1'; });
    t('plan : les travaux de sécurité d\'un bâtiment en alerte sont en année 1', () => {
      const P = ppiPlan(all, 1, 4); const secu = P.items.filter(x => x.secu);
      return secu.every(x => P.Y[0].items.some(y => y.b === x.b && y.t === x.t)) || 'sécurité hors année 1';
    });
    t('plan : une opération plus chère que le budget est phasée en tranches', () => {
      const P = ppiPlan(all, 1400000, 4); const tr = P.Y.flatMap(y => y.items).filter(x => x.tranche);
      if (!tr.length) return true;
      const fins = tr.filter(x => x.fin).length, groups = new Set(tr.map(x => x.b.id + x.t.id)).size;
      return fins === groups || `${fins} fins pour ${groups} opérations phasées`;
    });
    t('plan : la rénovation globale n\'est pas cumulée avec l\'isolation, le chauffage et la VMC', () => {
      const bad = ppiItems(all).filter(x => x.t.id === 't11').filter(x => ppiItems([x.b]).some(y => ['t4', 't7', 't8'].includes(y.t.id)));
      return bad.length === 0 || 'doublon pour ' + bad.map(x => x.b.nom).join(', ');
    });
    t('plan : l\'indice moyen ne remonte jamais d\'une année à l\'autre', () => {
      const E = ppiEffect(all, ppiPlan(all, 500000, 5)); const g = [E.e0.g, ...E.rows.map(r => r.g)];
      return g.every((v, i) => i === 0 || v <= g[i - 1] + 1e-9) || g.map(Math.round).join(' → ');
    });
    t('plan : des réglages enregistrés invalides sont ignorés, les valides repris', () => {
      localStorage.setItem('gallifrey_ppi', JSON.stringify({ X: { n: 7, an0: 1900, budget: -5 }, Y: { n: 5, an0: 2030, budget: 250000 } }));
      ui.ppi = {}; const x = ppiCfg('X', 1e6), y = ppiCfg('Y', 1e6); localStorage.removeItem('gallifrey_ppi'); ui.ppi = {};
      return (x.n === 4 && x.budget >= 50000 && y.n === 5 && y.an0 === 2030 && y.budget === 250000) || JSON.stringify([x, y]);
    });
    t('simulation : un travail n\'aggrave jamais une mesure, et la consommation s\'arrête à 50 kWh/m²/an', () => {
      const o = applyEff({ co2: 650, th: 2, temp: 21.5, hum: 32, con: 120, en: 'gaz' }, 'co2=800; th=5; temp=20; hum-3; con*0.15'), q = applyEff({ co2: 1400, th: 30, temp: 16, hum: 25, con: 40 }, 'co2=800; th=5; temp=20; hum-3; con*0.5');
      return (o.co2 === 650 && o.th === 2 && o.temp === 21.5 && o.hum === 30 && o.con === 50 && q.co2 === 800 && q.th === 5 && q.temp === 20 && q.hum === 25 && q.con === 40) || JSON.stringify([o, q]);
    });
    t('rénovation globale : isolation, ventilation et chauffage comptés ; jamais moins bonne que les travaux ciblés', () => {
      const bad = S.parc.flatMap(b => { const X = scnCalc(b).X, c = X.find(x => x.k === 'cib'), g = X.find(x => x.k === 'glo'); return c && g && (g.s.G > c.s.G + 1e-6 || g.m.con > c.m.con + 1e-6) ? [[b.nom, c.s.G, g.s.G, c.m.con, g.m.con]] : []; });
      const r = S.parc.find(b => scnSets(b).some(x => x.k === 'glo')), m = simulate(r, ['t11']);
      return (!bad.length && m.th <= 5 && m.co2 <= 800 && m.dpe <= 1) || JSON.stringify([bad, m]);
    });
    t('scénarios : sécurité seule, ciblés sans la rénovation globale, globale sans ce qu\'elle comprend ; ni vide, ni doublon, ni déjà fait', () => {
      const b = clone(S.parc.find(x => recoT(x, meas(x)).some(t => t.id === 't11') && recoT(x, meas(x)).some(t => SCN_MIN.includes(t.ind)))); b.faits = []; const Q = x => Object.fromEntries(scnSets(x).map(x => [x.k, x]));
      const A = Q(b), B = clone(b); B.dpe = 'B'; const C = clone(b); C.faits = [{ id: 'z', tid: 't11', d: today(), c: null }]; const D = clone(b); Object.assign(D, { des: [], con: 60, dpe: 'B', temp: 20, hum: 50, co2: 600, cov: null, pm25: null, pch: null, site: null });
      const ids = new Set(A.cib.ids), E = scnSets(D);
      return (A.min.L.every(t => SCN_MIN.includes(t.ind)) && !ids.has('t11') && A.glo.ids.includes('t11') && !['t4', 't7', 't8'].some(k => A.glo.ids.includes(k)) && A.glo.pre && !A.cib.pre && A.min.ids.every(k => ids.has(k) && A.glo.ids.includes(k))
        && !Q(B).glo && !Q(C).glo && new Set(E.map(x => effIds(x.ids).sort().join())).size === E.length && !E.some(x => !x.ids.length)) || JSON.stringify([A, !!Q(B).glo, !!Q(C).glo, E.map(x => x.ids)]);
    });
    t('scénarios : coût sur 30 ans, tonne de CO₂ évitée, décret tertiaire et location', () => {
      const b = S.parc.find(x => x.type === 'École'), { X, best } = scnCalc(b), o = X[0], c = X.find(x => x.k === 'cib'), L = costLines(b, c.ids), ce = costTot(L.filter(l => ['t4', 't8', 't9', 't11', 't14'].includes(l.t.id) && /con|en\s*=/.test(l.t.eff))).ttc;
      const ab = (ce - 30 * (o.f - c.f)) / (30 * (o.g - c.g)), lo = S.parc.find(x => x.type === 'Logement social' && dpeIdxOf(meas(x)) >= 4), T = lo && scnT(scnCalc(lo).X[0], score(lo)).map(x => x[1]).join('|'), T2 = scnT(c, score(b)).map(x => x[1]).join('|');
      return (o.k === '0' && o.c === 0 && near(o.cg, 30 * factOf(b, meas(b))) && near(c.cg, costTot(L).ttc + 30 * c.f) && near(c.ab, ab) && best === X.reduce((a, x) => x.cg < a.cg ? x : a).k && /Décret tertiaire : 2030/.test(T2) && (!lo || /Nouveau bail interdit en 20(28|34)/.test(T)))
        || JSON.stringify([o.cg, c.cg, c.ab, ab, best, T, T2]);
    });
    t('scénario retenu : suivi par le plan de travaux, gardé à la sauvegarde, valeur inconnue ignorée, colonne Excel', () => {
      const b = clone(S.parc.find(x => scnSets(x).length === 3)), I = x => ppiItems([x]).map(y => y.t.id).sort().join(), sets = scnSets(b), base = I(b), R = {};
      sets.forEach(x => { const c = clone(b); c.scn = x.k; R[x.k] = I(c) === effIds(x.ids).filter(id => costTot(costLines(c, [id])).ttc > 0).sort().join(); });
      const n = normB({ ...clone(b), scn: 'glo' }), n2 = normB({ ...clone(b), scn: 'tout' }), d = clone(b); d.scn = 'glo'; d.dpe = 'A'; d.con = 40;
      return (sets.every(x => R[x.k]) && base === I({ ...clone(b), scn: '' }) && n.scn === 'glo' && n2.scn === '' && (scnSets(d).some(x => x.k === 'glo') || I(d) === I({ ...d, scn: '' })) && BAT_COLS.some(([h, k]) => h === 'scenario_travaux' && k === 'scn') && Object.keys(SCN_X).join() === 'min,cib,glo,hors')
        || JSON.stringify([R, base, n.scn, n2.scn, I(d)]);
    });
    t('comparateur de scénarios : cartes, barres du coût sur 30 ans, bouton « Simuler » qui coche les travaux', () => {
      const b0 = ui.sel, t0 = ui.tab, b = S.parc.find(x => scnSets(x).length === 3 && inDos().includes(x)), sv = ui.sim[b.id]; ui.sim[b.id] = []; select(b.id); ui.tab = 'trav'; drawFiche();
      const n = document.querySelectorAll('#scn .scnl>li').length, br = document.querySelectorAll('#scn .cgb').length, w = [...document.querySelectorAll('#scn .cgb')].every(x => x.dataset.tip && x.getAttribute('aria-label') === x.dataset.tip);
      document.querySelector('[data-scn="cib"]').click(); const ids = ui.sim[b.id].slice().sort().join(), on = document.querySelector('#scn li.on')?.dataset.k, sim = !!document.getElementById('simres'), ck = [...document.querySelectorAll('[data-tv]')].filter(x => x.checked).length;
      ui.sim[b.id] = sv || []; ui.tab = t0; select(b0); drawFiche();
      return (n === 4 && br === 4 && w && ids === scnSets(b).find(x => x.k === 'cib').ids.sort().join() && on === 'cib' && sim && ck === ids.split(',').length) || JSON.stringify([n, br, w, ids, on, sim, ck]);
    });
    t('bâtiment hors du plan (vente, démolition) : aucun travail programmé, gardé à la sauvegarde, signalé dans le calendrier', () => {
      const B = inDos(), b = B.find(x => ppiItems([x]).length), sv = b.scn, a0 = ui.admin, n0 = ppiItems(B).length; b.scn = 'hors';
      const n1 = ppiItems(B).length, nb = normB(clone(b)).scn; ui.admin = true; drawPPI(); const r = [...document.querySelectorAll('#ppi .fr tbody tr')].find(x => x.querySelector(`[data-pb="${b.id}"]`)), sel = r && r.querySelector('select').value, tx = r ? r.textContent : '';
      ui.admin = false; drawPPI(); const cl = $('ppi').textContent, noSel = !document.querySelector('#ppi [data-ps]'); b.scn = sv; ui.admin = a0; drawPPI();
      return (n0 > n1 && nb === 'hors' && sel === 'hors' && /hors du plan/.test(tx) && cl.includes(`Hors du plan : ${b.nom}.`) && noSel) || JSON.stringify([n0, n1, nb, sel, tx, noSel]);
    });
    t('calendrier des travaux : chaque opération du plan une fois par année, famille de travaux, montant dans la bulle, total par année', () => {
      const B = inDos(), cfg = { budget: 700000, n: 4, an0: 2027 }, P = ppiPlan(B, cfg.budget, cfg.n), x = document.createElement('div'); x.innerHTML = friseHTML(B, P, cfg);
      const n = P.Y.reduce((a, y) => a + y.items.length, 0) + P.hors.length, op = [...x.querySelectorAll('.op')], N = s => s.replace(/\u00a0/g, ' ');
      const th = [...x.querySelectorAll('thead th')].slice(1).map(e => e.firstChild.textContent).join(), x2 = document.createElement('div'); x2.innerHTML = friseHTML(B, ppiPlan(B, 1600000, 4), { budget: 1600000, n: 4, an0: 2027 }); const tr = [...x2.querySelectorAll('.op')].find(o => / 2\/\d$/.test(N(o.textContent)));
      const col = P.Y.every((y, i) => [...x.querySelectorAll('tbody tr')].reduce((a, r) => a + r.children[i + 1].querySelectorAll('.op').length, 0) === y.items.length);
      return (P.hors.length > 0 && op.length === n && col && th === '2027,2028,2029,2030,Après' && op.every(o => /k[sea]$/.test(o.className) && /€ TTC/.test(o.dataset.tip)) && !!tr && /tranche 2\/\d sur/.test(tr.dataset.tip) && typT({ ind: 'gc' }) === 's' && typT({ ind: 'inf' }) === 'a' && typT({ ind: 'dep' }) === 'e') || JSON.stringify([n, op.length, col, th, !!tr]);
    });
    t('effet du plan : courbes CO₂, facture et indice, repère national 2030 (56 à 37 Mt, −34 %), tonnes évitées cumulées', () => {
      const B = inDos(), cfg = { budget: 1600000, n: 4, an0: 2027 }, P = ppiPlan(B, cfg.budget, cfg.n), E = ppiEffect(B, P), x = document.createElement('div'), N = s => s.replace(/[\u00a0\u202f]/g, ' '); x.innerHTML = courbesHTML(B, E, cfg);
      const c = [...x.querySelectorAll('.crv>div')], h = c.map(d => d.querySelector('h4').textContent).join(), t0 = N(c[0].textContent), L = E.rows.length, cu = E.rows.slice(0, -1).reduce((a, r) => a + E.e0.co2 - r.co2, 0);
      const dots = c.every(d => d.querySelectorAll('circle').length === L + 1 && d.querySelectorAll('rect[data-tip]').length === L + 1 && d.querySelector('svg').getAttribute('aria-label').includes('2030'));
      const txt = t0.includes(N(`${fmt(E.e0.co2)} → ${fmt(E.rows[L - 1].co2)} t`)) && t0.includes(N(`${fmt(cu)} t évitées d'ici fin 2030`)) && /Repère national 2030 \(−34 %\) atteint après les travaux de 20(27|28|29|30)/.test(t0);
      const y = document.createElement('div'); y.innerHTML = courbesHTML(B, ppiEffect(B, ppiPlan(B, 1, 3)), { budget: 1, n: 3, an0: 2027 });
      return (c.length === 3 && h === "CO₂ émis par an,Facture d'énergie par an,Indice de priorité moyen" && dots && txt && /2026-636/.test(x.textContent) && /non atteint par ce plan/.test(y.textContent)) || JSON.stringify([h, dots, txt, t0]);
    });
    t('plan de travaux : vue par bâtiment ou par année, scénario choisi dans le calendrier, nom du bâtiment vers sa fiche', () => {
      const B = inDos(), b = B.find(x => scnSets(x).some(y => !y.pre)), a0 = ui.admin, sv = [ui.sel, ui.tab, ui.page, b.scn, ui.ppiV]; ui.admin = true; ui.ppiV = ''; drawPPI(); const V = () => [...document.querySelectorAll('#ppi .ppv')].map(x => x.hidden).join();
      const v0 = V(); document.querySelector('#ppi [data-pv="an"]').click(); const v1 = V(), pr = document.querySelector('#ppi [data-pv="an"]').getAttribute('aria-pressed'); document.querySelector('#ppi [data-pv="bat"]').click(); const v2 = V();
      const s0 = document.querySelector(`#ppi [data-ps="${b.id}"]`), k = scnSets(b).find(y => !y.pre).k; s0.value = k; s0.dispatchEvent(new Event('change', { bubbles: true })); const ok = b.scn === k; b.scn = sv[3]; drawPPI();
      document.querySelector(`#ppi [data-pb="${b.id}"]`).click(); const f = ui.sel === b.id && ui.tab === 'trav'; ui.admin = a0; ui.ppiV = sv[4]; ui.tab = sv[1]; select(sv[0]); showPage(sv[2]); changed();
      return (v0 === 'false,true' && v1 === 'true,false' && v2 === v0 && pr === 'true' && ok && f) || JSON.stringify([v0, v1, v2, pr, ok, f]);
    });
    t('obligations et échéances du dossier : un point par bâtiment concerné (ordinateur, 14 bâtiments au plus), sinon les noms repliés', () => {
      const B = inDos(), big = matchMedia('(min-width:901px)').matches, L = oblParc(B), n = L.reduce((a, x) => a + x[1].length, 0), d0 = S.parc.length; drawObl(); drawEch();
      const m = document.querySelectorAll('#obl [data-obl]').length, pts = document.querySelectorAll('#obl .pt').length, e = document.querySelectorAll('#ech [data-ech]').length, ge = echGroups(B).reduce((a, g) => a + g.L.length, 0);
      const t0 = L[0][0], b = L[0][1][0], sv = clone(b.oblOk || {}); b.oblOk = { ...sv, [t0]: '2026-12-01' }; drawObl(); const ok = document.querySelector(`#obl tr[data-t="${CSS.escape(t0)}"] .pt.ok`); const okB = !big || (ok && ok.dataset.obl === b.id && /fait ou sans objet/.test(ok.getAttribute('aria-label'))); b.oblOk = sv;
      const add = Array.from({ length: 15 }, (_, i) => normB({ nom: 'Essai ' + i, type: 'École', dossier: ui.dossier, surf: 900, an: 1970, niv: 2 })); S.parc.push(...add); drawObl(); const big2 = document.querySelectorAll('#obl .pt').length, fold = document.querySelectorAll('#obl tbody details').length; S.parc.length = d0; drawObl();
      return (m === n && e === ge && pts === (big ? n : 0) && okB && big2 === 0 && fold > 0) || JSON.stringify([n, m, pts, ge, e, okB, big2, fold]);
    });
    t('effets des travaux lisibles : « con*0.7 » devient « consommation −30 % »', () => {
      const N = s => s.replace(/\u00a0/g, ' '), a = N(effTxt('th=5; con*0.7')), b = N(effTxt('con*0.45; dpe=1')), c = effTxt('');
      return (a === 'surface en déperdition → 5 % ; consommation −30 %' && b === 'consommation −55 % ; classe DPE B' && c === '') || JSON.stringify([a, b, c]);
    });
    t('chiffrage : humidité au mètre linéaire de pied de mur, ancienne sauvegarde migrée', () => {
      const o = JSON.parse(JSON.stringify(S)); o.config.ver = 7;
      const t6 = o.config.travaux.find(t => t.id === 't6'); Object.assign(t6, { base: 'fac_m2', unite: 'm²', pu: 35 });
      const t7 = o.config.travaux.find(t => t.id === 't7'); t7.pu = 52; // prix modifié par l'utilisateur : conservé
      const n = normState(o), a = n.config.travaux.find(t => t.id === 't6'), v = n.config.travaux.find(t => t.id === 't7');
      return (a.base === 'per_ml' && a.pu === 180 && v.pu === 52 && n.config.ver === 15) || JSON.stringify([a, v.pu, n.config.ver]);
    });
    t('chiffrage : traitement de l\'humidité d\'un immeuble de 48 × 14 m entre 20 et 60 k€ TTC', () => {
      const b = all.find(x => x.nom === 'Résidence Pasteur'), c = costTot(costLines(b, ['t6'])).ttc;
      return (c > 20000 && c < 60000) || Math.round(c) + ' €';
    });
    t('simulation : cocher la rénovation globale avec l\'isolation ne compte pas l\'isolation deux fois', () => {
      const b = all[0];
      const a = simulate(b, ['t11']).con, c = simulate(b, ['t11', 't4', 't8']).con;
      const ca = costTot(costLines(b, ['t11'])).ttc, cc = costTot(costLines(b, ['t11', 't4', 't8'])).ttc;
      return (near(a, c) && near(ca, cc)) || `conso ${a} / ${c}, coût ${ca} / ${cc}`;
    });
    // Normes : ICONE, amiante, plomb, qualité de l'air
    t('ICONE : 0 si toujours sous 1000 ppm, 5 si toujours au-dessus de 1700', () => icone([500, 800, 999]).v === 0 && icone([1800, 2500]).v === 5);
    t('ICONE : formule CSTB 2,5/log10(2)·log10(1+f1+3f2)', () => {
      const r = icone([500, 1200, 1800, 900]); // f1 = 0,25 ; f2 = 0,25
      return (near(r.f1, 0.25) && near(r.f2, 0.25) && near(r.raw, 2.5 / Math.log10(2) * Math.log10(2)) && r.v === 3) || JSON.stringify(r);
    });
    t('ICONE : seules les heures d\'occupation comptent (lun-ven 8h30-17h)', () => {
      const rows = [{ d: '2026-11-16 10:00', c: 1800 }, { d: '2026-11-16 22:00', c: 3000 }, { d: '2026-11-15 10:00', c: 3000 }, { d: '2026-11-17 11:00', c: 600 }, { d: '2026-11-17 12:00', c: 600 }];
      const r = iconeSondes(rows, 'c', 'd');
      return (r.occ && r.n === 3 && near(r.f2, 1 / 3)) || JSON.stringify(r);
    });
    t('investigations : amiante avant 1997 et plomb avant 1949, seulement si des travaux sont préconisés', () => {
      const b = all.find(x => S.config.travaux.some(t => trig(t, score(x).m, x)));
      const c = JSON.parse(JSON.stringify(b)); const lab = an => { c.annee = an; return investig(c, score(c)).map(x => x[0]).join(' | '); };
      return (/amiante/.test(lab(1970)) && /Diagnostic plomb/i.test(lab(1930)) && !/amiante/.test(lab(2005)) && !/Diagnostic plomb/i.test(lab(1970))) || lab(1970);
    });
    t('investigations : surveillance de l\'air intérieur pour les écoles et crèches uniquement', () => {
      const b = JSON.parse(JSON.stringify(all[0]));
      const has = ty => { b.type = ty; return investig(b, score(b)).some(x => /qualité de l'air/.test(x[0])); };
      return (has('École') && has('Crèche') && !has('Mairie') && !has('Logement social')) || 'mauvais périmètre';
    });
    t('NF EN 16798-1 : pas de classement de température pour un gymnase', () => cat16798({ co2: 900, temp: 14 }, 'Gymnase') === 0 && cat16798({ co2: 900, temp: 14 }, 'École') === 3);
    t('NF EN 16798-1 : catégories CO₂ (au-dessus de 400 ppm) et température, la pire retenue', () => {
      const c = (co2, temp) => cat16798({ co2, temp });
      return (c(900, 22) === 0 && c(1000, 22) === 1 && c(1600, 22) === 2 && c(1800, 22) === 3 && c(700, 19.5) === 2 && c(700, 26) === 3 && c(null, null) === null) || [c(900, 22), c(1000, 22), c(1600, 22), c(1800, 22), c(700, 19.5), c(700, 26)].join(',');
    });
    t('séisme : zone lue dans Géorisques, vérification parasismique si travaux en zone 2 ou plus', () => {
      const b = JSON.parse(JSON.stringify(all.find(x => x.site && S.config.travaux.some(t => trig(t, score(x).m, x)))));
      const z = lvl => { b.site.nat = [{ k: 'seisme', pres: true, adr: 'Risque Existant - ' + lvl }]; return [zoneSismique(b), investig(b, score(b)).some(x => /parasismique/.test(x[0]))]; };
      const r = [z('très faible'), z('faible'), z('modéré'), z('fort')];
      return JSON.stringify(r) === JSON.stringify([[1, false], [2, true], [3, true], [5, true]]) || JSON.stringify(r);
    });
    t('accords : 1 bâtiment, 2 bâtiments, 0 zone chaude, 3 risques naturels recensés', () => {
      const r = [nb(1, 'bâtiment'), nb(2, 'bâtiment'), nb(0, 'zone chaude'), nb(3, 'risque naturel recensé'), nb(2, 'bâtiment nouveau', 'bâtiments nouveaux')];
      return JSON.stringify(r) === JSON.stringify(['1 bâtiment', '2 bâtiments', '0 zone chaude', '3 risques naturels recensés', '2 bâtiments nouveaux']) || JSON.stringify(r);
    });
    t('effets : « inf=0 » devient « infiltrations supprimées »', () => effTxt('inf=0; hum-3') === 'infiltrations supprimées ; humidité −3 points' || effTxt('inf=0; hum-3'));
    t('maquette 3D légère : moins de 200 objets dessinés pour l\'immeuble de 8 niveaux', () => {
      if (!V.r) return 'maquette 3D non chargée'; ui.sel = all.find(x => x.nom === 'Résidence Pasteur').id; build3D(); let n = 0; V.scene.traverse(o => { if (o.isMesh) n++; });
      return n < 200 || n + ' objets';
    });
    // Sécurité et robustesse
    t('garde-corps : absent ou sous 1 m = alerte sécurité, travail t13 au mètre linéaire', () => {
      const b = all.find(x => x.nom === 'Collège Van Gogh'), s = score(b), L = costLines(b, ['t13'])[0];
      const ok = s.m.gc === 1 && s.alerte && s.G >= 85 && /garde-corps absent/.test(alTxt(s.m)) && S.config.travaux.some(t => t.id === 't13' && trig(t, s.m, b)) && L && L.q === 6;
      const c = clone(b); c.des = c.des.map(d => d.t === 'gardecorps' ? { ...d, h: 1.05 } : d);
      return (ok && meas(c).gc === 0) || JSON.stringify([s.m.gc, s.alerte, s.G, L && L.q]);
    });
    t('garde-corps : ancienne sauvegarde (version 8) reçoit l\'indicateur et le travail', () => {
      const o = JSON.parse(JSON.stringify(S)); o.config.ver = 8; o.config.ind = o.config.ind.filter(i => i.id !== 'gc'); o.config.travaux = o.config.travaux.filter(t => t.id !== 't13');
      const n = normState(o);
      return (n.config.ind.some(i => i.id === 'gc') && n.config.travaux.some(t => t.id === 't13' && t.pu === 320) && n.config.ver === 15) || 'migration absente';
    });
    t('scénario de vol : STS-01 en zone habitée pour un dossier de plusieurs bâtiments', () => {
      drawObj(); const x = document.getElementById('obj').textContent;
      return (/STS-01 en zone habitée/.test(x) && /hors zone peuplée/.test(x)) || x.slice(0, 300);
    });
    t('mode opératoire : avant, pendant, après, travail par vérification ; anciennes cases reprises', () => {
      const tx = k => { ui.otab = k; drawObj(); return document.getElementById('obj').textContent; };
      const a = tx('avant'), p = tx('pendant'), r = tx('apres'), w = tx('travail'), v = tx('valid'); ui.otab = 'avant'; drawObj();
      const ok = /AlphaTango/.test(a) && /cage/.test(p) && /floutés/.test(r) && /NF P 01-012/.test(w) && /Indicateurs de réussite/.test(v) && MCHK.some(([k]) => k === 'cats') && document.querySelectorAll('#otabs [role=tab]').length === 5;
      return ok || [a, p, r, w, v].map(x => x.length).join(',');
    });
    t('lien client : les bâtiments du client seuls, relus à l\'identique', () => {
      const ok = clientsOf().includes('Ville de Montvallon') && typeof packClient === 'function' && typeof unpackClient === 'function' && /^[jz][A-Za-z0-9_-]+$/.test(b64u(new Uint8Array([106, 255, 1])).replace(/^/, 'j'));
      const u = unb64u(b64u(new Uint8Array([0, 250, 7, 63, 62])));
      return (ok && u.length === 5 && u[1] === 250 && u[4] === 62) || 'encodage';
    });
    t('intérieur : pièces, cloisons, portes et escaliers dans l\'IFC, désordres intérieurs localisés', () => {
      const b = all.find(x => x.nom === 'Résidence Pasteur'), x = makeIFC(b).txt, P = interiorPlan(b), di = b.des.find(d => d.face === 'I');
      const n = k => (x.match(new RegExp('=' + k + '\\(', 'g')) || []).length;
      const ok = P.length === 8 && n('IFCSPACE') >= 8 * 3 && /\.PARTITIONING\./.test(x) && n('IFCDOOR') > 8 && n('IFCSTAIR') >= 7 && di && /^Logement 00\d$/.test(pieceAt(b, di.lv, di.u, di.v)) && /Intérieur, RDC, Logement/.test(locTxt(b, di)) && x.includes("'Pi\\X2\\00E8\\X0\\ce'");
      return ok || JSON.stringify([P.length, n('IFCSPACE'), n('IFCDOOR'), n('IFCSTAIR'), di && pieceAt(b, di.lv, di.u, di.v)]);
    });
    t('intérieur : la surface en déperdition des façades ignore l\'intérieur', () => {
      const b = clone(all[0]), m0 = meas(b).th; b.des.push({ id: 'x', t: 'deperdition', face: 'I', lv: 0, u: .5, v: .5, w: 10, h: 10 });
      return meas(b).th === m0 || 'intérieur compté dans les façades';
    });
    t('sauvegarde abîmée : chargée sans erreur, parties invalides remplacées', () => {
      const cas = [{ config: {}, parc: [null, 5, 'x'] }, { config: { travaux: 'x', ind: 5, types: [] }, parc: {} }, { config: null, parc: [{ des: [null, { t: 'inconnu' }], hist: 1, L: 'abc' }] }];
      const r = cas.map(o => { try { const n = normState(o); return n.parc.length + ':' + n.config.travaux.length + ':' + (n.parc[0] ? n.parc[0].des.length + '/' + n.parc[0].L : '-'); } catch (e) { return 'ERREUR ' + e.message; } });
      return JSON.stringify(r) === JSON.stringify(['0:14:-', '0:14:-', '1:14:0/20']) || JSON.stringify(r);
    });
    t('nom de bâtiment piégé : affiché comme du texte, jamais exécuté', () => {
      const b = S.parc[0], old = [b.nom, b.type, b.note, ui.sel]; b.nom = '<img id=pwn1 src=x>'; b.note = '<b id=pwn2>x</b>'; ui.sel = b.id; render();
      const bad = !!document.getElementById('pwn1') || !!document.getElementById('pwn2'), vu = document.getElementById('fhead').textContent.includes('<img id=pwn1');
      [b.nom, b.type, b.note, ui.sel] = old; render(); return (!bad && vu) || (bad ? 'HTML injecté' : 'nom absent de la fiche');
    });
    t('lien de contexte du site : seuls les liens https sont affichés', () => {
      const b = S.parc.find(x => x.site); if (!b) return 'pas de contexte de site';
      const u = b.site.url; b.site.url = 'javascript:alert(1)'; ui.sel = b.id; render();
      const bad = [...document.querySelectorAll('a')].some(a => /^javascript:/i.test(a.getAttribute('href') || '')); b.site.url = u; render(); return !bad || 'lien javascript: présent';
    });
    t('maquette 3D : flèches et + / − au clavier, libellé accessible', () => {
      if (!V.r) return 'maquette non chargée'; const c = V.r.domElement, az = V.o.az, d = V.o.dist;
      c.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); c.dispatchEvent(new KeyboardEvent('keydown', { key: '+', bubbles: true }));
      return (V.o.az > az && V.o.dist < d && c.tabIndex === 0 && /désordre/.test(c.getAttribute('aria-label') || '')) || 'az ' + az + '→' + V.o.az + ', dist ' + d + '→' + V.o.dist + ', label ' + c.getAttribute('aria-label');
    });
    t('ERP avec travaux : autorisation de travaux (CCH L. 122-3) signalée, pas pour un logement', () => {
      const e = S.parc.find(b => ERP.includes(b.type) && investig(b, score(b)).length && S.config.travaux.some(x => trig(x, score(b).m, b)));
      const l = S.parc.find(b => !ERP.includes(b.type));
      if (!e) return 'aucun ERP avec travaux';
      const has = b => investig(b, score(b)).some(x => /L\. 122-3/.test(x[1]));
      return (has(e) && !has(l)) || 'ERP ' + has(e) + ', logement ' + has(l);
    });
    t('visite guidée : 8 étapes, cibles présentes, Échap ferme', () => {
      $('tourbtn').click(); const seen = [];
      for (let i = 0; i < TOUR.length; i++) { const h = document.querySelector('.tourhi'); seen.push(!!h); $('tours').click(); }
      const closed = $('tour').hidden; $('tourbtn').click(); $('tour').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      ui.tab = 'syn'; render();
      return (TOUR.length === 8 && seen.every(Boolean) && closed && $('tour').hidden) || 'cibles ' + seen + ', fermé ' + closed;
    });
    t('clavier : le focus reste sur l\'onglet choisi et sur la case cochée après re-rendu', () => { ui.page = 'fiche-band'; render();
      const tb = document.querySelector('#ftabs [data-ftab="trav"]'); tb.focus(); tb.click();
      const ok1 = document.activeElement && document.activeElement.dataset.ftab === 'trav';
      const cb = document.querySelector('#fbottom input[type=checkbox]'); cb.focus(); cb.click();
      const ok2 = document.activeElement && document.activeElement.id === cb.id; cb.click(); ui.tab = 'syn'; render();
      return (ok1 && ok2) || 'onglet ' + ok1 + ', case ' + ok2;
    });
    t('onglets de la fiche : flèche droite passe à l\'onglet suivant, un seul onglet dans l\'ordre de tabulation', () => {
      ui.page = 'fiche-band'; ui.tab = 'syn'; render(); const b0 = document.querySelector('#ftabs [data-ftab="syn"]'); b0.focus();
      b0.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      const a = document.activeElement, tabbable = document.querySelectorAll('#ftabs [tabindex="0"]').length, pan = $('tp-trav');
      const ok = ui.tab === 'trav' && a.dataset.ftab === 'trav' && tabbable === 1 && pan.getAttribute('aria-labelledby') === 'tb-trav';
      ui.tab = 'syn'; render(); return ok || 'onglet ' + ui.tab + ', focus ' + a.dataset.ftab + ', tabbables ' + tabbable;
    });
    t('fiche : calcul de l\'indice détaillé, plancher d\'alerte expliqué', () => {
      const b = S.parc.find(x => score(x).alerte); if (!b) return 'aucun bâtiment en alerte'; ui.sel = b.id; ui.tab = 'syn'; render();
      const p = [...document.querySelectorAll('#fnot p.small')].find(x => /^Calcul :/.test(x.textContent));
      return (p && /plancher d'urgence/.test(p.textContent)) || 'texte : ' + (p && p.textContent);
    });
    t('textes : aucun pluriel « (s) » ou « (x) » affiché', () => {
      const m = [];
      for (const v of ['syn', 'trav', 'obl', 'suivi']) { ui.tab = v; render(); const r = document.body.innerText.match(/[a-zéè]\((s|x)\)/g); if (r) m.push(v + ' : ' + r.join(', ')); }
      ui.tab = 'syn'; render(); return !m.length || m.join(' ; ');
    });
    t('bâtiment sans relevé drone : signalé, premier relevé à programmer', () => {
      const b = S.parc[0], h = b.hist; b.hist = h.filter(x => x.t !== 'Inspection drone'); ui.sel = b.id; render();
      const ok = nextInsp(b).txt === 'premier relevé drone à programmer' && /Aucun relevé drone enregistré/.test($('fhead').textContent) && /sans relevé drone/.test($('rank').textContent);
      b.hist = h; render(); return ok || 'non signalé';
    });
    t('fissures fines (0,2 à 2 mm) : contrôle au fissuromètre proposé, pas au-delà', () => {
      const f = b => investig(b, score(b)).some(x => /fissuromètre/.test(x[0]));
      const fine = S.parc.find(b => { const m = score(b).m; return m.ouv > 0.2 && m.ouv <= 2 && m.nf; }), large = S.parc.find(b => score(b).m.ouv > 2);
      return (fine && large && f(fine) && !f(large)) || 'fine ' + (fine && f(fine)) + ', large ' + (large && f(large));
    });
    t('PDF : chaque titre de section devient un signet', () => {
      if (!window.jspdf) return true; const K = pdfKit(); K.title('Essai'); const n = K.doc.outline.root.children.length;
      return n === 1 || 'signets : ' + n;
    });
    t('Logement avec travaux énergétiques : carnet d’information du logement', () => {
      const b = S.parc.find(b => /logement|résidence/i.test(b.type) && score(b).m.th >= 1);
      if (!b) return 'pas de logement avec déperdition dans la démo';
      return investig(b, score(b)).some(x => /Carnet d'information/.test(x[0])) || 'carnet absent pour ' + b.nom;
    });
    t('Sauvegarde abîmée : dimensions bornées, nom par défaut', () => {
      const b = normB({ id: 'zz', nom: '', L: 'x', P: -3, niv: 1e9, lat: 'n', lon: null });
      return (b.L === 20 && b.P === 12 && b.niv === 30 && b.nom === 'Bâtiment sans nom' && b.lat > 49 && b.lat < 51) || JSON.stringify([b.L, b.P, b.niv, b.nom, b.lat]);
    });
    t('Import Excel : niveaux absurdes ramenés à 30', () => {
      const b0 = S.parc[0], n0 = b0.niv; IMP = { types: [], upd: [[b0.id, { niv: 1e9 }]], add: [], des: {}, his: [] }; applyImport();
      const v = b0.niv; b0.niv = n0; return v === 30 || 'niv = ' + v;
    });
    t('Hauteur des façades : valeur mesurée, sinon 3,20 m par niveau ; bornes et texte', () => {
      const b = clone(S.parc[0]); b.niv = 3; b.ht = null; const a = [Hgt(b), nivH(b), facArea(b) / (2 * (b.L + b.P))]; b.ht = 10.5; const c = [Hgt(b), nivH(b), facArea(b) / (2 * (b.L + b.P))];
      const n = ['x', 0, -4, 1, 5000, '8,25'].map(ht => normB({ id: 'zz', nom: 'n', niv: 2, ht }).ht);
      return near(a[0], 9.6) && near(a[1], 3.2) && near(a[2], 9.6) && near(c[0], 10.5) && near(c[1], 3.5) && near(c[2], 10.5) && JSON.stringify(n) === '[null,null,null,2,200,8.3]' || JSON.stringify([a, c, n]);
    });
    t('Hauteur des façades : nombre de niveaux invraisemblable signalé, et gardé par le relevé LiDAR s\'il convient', () => {
      const r = [nivAno({ niv: 3, ht: null }), nivAno({ niv: 3, ht: 9.6 }), nivAno({ niv: 1, ht: 8.2 }), nivAno({ niv: 2, ht: 20 }), nivAno({ niv: 4, ht: 8 })], n = [nivMes({ niv: 3 }, 11.5, 4), nivMes({ niv: 1 }, 8.2, 3), nivMes({ niv: 2 }, 20, 6), nivMes({ niv: null }, 9.6, 3)];
      return r.slice(0, 3).join('') === '' && /^10(,0)? m par niveau/.test(r[3]) && /^2(,0)? m par niveau/.test(r[4]) && n.join() === '3,1,6,3' || JSON.stringify([r, n]);
    });
    t('Hauteur des façades : reprise dans l\'IFC, le fichier Excel et la position d\'un désordre', () => {
      const b = clone(S.parc[0]); b.niv = 3; b.ht = 10.5; b.des = []; const x = makeIFC(b).txt, e = [...x.matchAll(/IFCBUILDINGSTOREY\(.*?\.ELEMENT\.,([\d.]+)\)/g)].map(m => +m[1]);
      return e.join() === '0,3.5,7' && near(ifcFrame(b, 'S', .5, 1).p[2], 10.5) && near(posH(b, 'S'), 10.5) && near(ifcFrame(b, 'I', .5, .5, 1).p[2], 6.7) && BAT_COLS.some(c => c[0] === 'hauteur_m' && c[1] === 'ht') && NUMK.includes('ht') || JSON.stringify([e, posH(b, 'S')]);
    });
    t('Maquette et plans : une zone relevée ne dépasse jamais de sa façade', () => {
      const b = { L: 20, P: 10, niv: 1, ht: 4 }, a = dansFac(b, { face: 'S', u: .95, v: .9, w: 6, h: 2 }), c = dansFac(b, { face: 'E', u: .5, v: .5, w: 30, h: 9 }), e = dansFac(b, { face: 'S', u: .5, v: .5, w: 2, h: 1 });
      return near(a.u, .85) && near(a.v, .75) && a.w === 6 && c.w === 10 && c.h === 4 && near(c.v, .5) && e.u === .5 && e.w === 2 || JSON.stringify([a, c, e]);
    });
    t('Exemple de relevé de sondes : heures locales, CO₂ élevé aux heures de bureau', () => {
      const L = sampleSondes(S.parc[0]).split('\n').slice(1).map(l => l.split(';')), h = l => +l[0].slice(11, 13);
      const occ = L.filter(l => h(l) >= 9 && h(l) <= 16 && new Date(l[0].replace(' ', 'T')).getDay() % 6), nuit = L.filter(l => h(l) <= 5);
      const m = a => a.reduce((x, l) => x + +l[3], 0) / a.length;
      return (occ.length && m(occ) > m(nuit)) || 'profil décalé';
    });
    t('Date du jour en heure locale', () => {
      const d = new Date(2026, 0, 15, 0, 30); return isoD(d) === '2026-01-15' || isoD(d);
    });
    t('Lien direct : ouvrir une fiche met #b=<id> dans l’adresse, et l’adresse ouvre la fiche', () => {
      const id = S.parc[2].id; select(id); if (location.hash !== '#b=' + id) return 'hash ' + location.hash;
      const autre = S.parc[4]; history.replaceState(null, '', '#b=' + autre.id); dispatchEvent(new HashChangeEvent('hashchange'));
      return ui.sel === autre.id || 'fiche ' + ui.sel;
    });
    t('Recherche dans le classement : sans accents, rang d’origine conservé', () => {
      const q = $('rankq'); q.value = 'RESIDENCE'; drawRank(); const li = [...$('rank').children].filter(x => x.tagName === 'LI');
      const ok = li.length >= 1 && li.every(x => /résidence/i.test(x.innerText)) && li.some(x => x.querySelector('.num').textContent !== '1' || li.length === 1);
      q.value = ''; drawRank(); return ok || li.map(x => x.innerText.slice(0, 40)).join(' | ');
    });
    t('Ajout de mois sans débordement (31 août + 6 mois = fin février)', () => {
      const d = addMo(new Date(2026, 7, 31, 12), 6); return isoD(d) === '2027-02-28' || isoD(d);
    });
    t('Dates importées : formats français, dates impossibles refusées', () => {
      const c = [['05/12/2026', '2026-12-05'], ['5.12.2026', '2026-12-05'], ['05-12-26', '2026-12-05'], ['31/02/2026', ''], ['2026-03-01', '2026-03-01'], ['46361', '2026-12-05']];
      const ko = c.filter(([a, b]) => toISO(a) !== b); return !ko.length || ko.map(([a]) => a + ' → ' + toISO(a)).join(', ');
    });
    t('Nombres à la française : espaces, milliers, virgule', () => {
      const c = [['5 200', 5200], ['5\u202f200', 5200], ['1.234,5', 1234.5], ['1,234.5', 1234.5], ['12,5', 12.5], ['5 200 m²', 5200], ['abc', 0], [7, 7], [null, 0]];
      const ko = c.filter(([a, b]) => num(a) !== b); return !ko.length || ko.map(([a]) => a + ' → ' + num(a)).join(', ');
    });
    t('Sondes : CO₂ « 1 250 » lu 1 250 ppm, cellule vide ignorée', () => {
      const rows = [{ co2: '1 250' }, { co2: '' }, { co2: '1 800' }, { co2: 'n/a' }], ic = iconeSondes(rows, 'co2', null);
      return (ic && ic.n === 2 && ic.f1 === 0.5 && ic.f2 === 0.5) || JSON.stringify(ic);
    });
    t('IFC : le site porte l’adresse postale', () => {
      const x = makeIFC(S.parc[0]).txt, m = x.match(/IFCSITE\(.*,(#\d+)\);/);
      return (m && new RegExp(m[1].slice(1) + '=IFCPOSTALADDRESS').test(x)) || 'SiteAddress absent';
    });
    t('Travaux réalisés : sortis des préconisations et du plan, contrôle drone à 3 mois, effet estimé, vérifiés au relevé suivant', () => {
      const b = JSON.parse(JSON.stringify(S.parc.find(x => x.id === 'b9'))); normB(b);
      const sc = score(b), r0 = recoT(b, sc.m); if (!r0.length) return 'aucun travail préconisé';
      const t = r0.find(x => !SECU_IND.includes(x.ind)) || r0[0], d = lastDrone(b);
      b.faits = [{ id: 'f1', tid: t.id, d, c: 1000 }];
      if (recoT(b, sc.m).some(x => x.id === t.id)) return 'toujours préconisé';
      if (ppiItems([b]).some(x => x.t.id === t.id)) return 'toujours dans le plan';
      const ni = nextInsp(b, sc), exp = isoD(addMo(new Date(d + 'T12:00:00'), 3));
      if (!sc.alerte && (ni.d !== exp || ni.why !== 'contrôle après travaux')) return 'contrôle : ' + ni.d + ' ' + ni.why;
      b.hist.push({ id: 'x', d: isoD(addMo(new Date(d + 'T12:00:00'), 4)), t: 'Inspection drone', txt: 'contrôle' });
      return (fRel(b).length === 0 && recoT(b, sc.m).some(x => x.id === t.id)) || 'pas remis en préconisation après le relevé suivant';
    });
    t('Calendrier des inspections : trié par date, export .ics valide (CRLF, lignes de 75 octets, caractères échappés)', () => {
      const B = S.parc.filter(b => b.dossier === S.parc[0].dossier), L = inspList(B);
      if (L.some((x, i) => i && x.n.d < L[i - 1].n.d)) return 'ordre';
      const b0 = { ...L[0].b, nom: 'Bât ; A, « test » avec un nom très long pour forcer le repli de la ligne au-delà de soixante-quinze octets' };
      const ics = makeICS([{ ...L[0], b: b0 }].concat(L.slice(1)), 'Dossier, test');
      const lines = ics.split('\r\n'), enc = new TextEncoder();
      if (!ics.endsWith('\r\n') || /[^\r]\n/.test(ics)) return 'fins de ligne';
      if (lines.some(l => enc.encode(l).length > 75)) return 'ligne trop longue';
      const un = ics.replace(/\r\n /g, '');
      if (!/SUMMARY:Inspection drone : Bât \\; A\\, « test »/.test(un)) return 'échappement : ' + un.match(/SUMMARY:.*/)[0];
      return (ics.match(/BEGIN:VEVENT/g).length === B.length && /X-WR-CALNAME:Inspections Dossier\\, test/.test(un)) || 'événements';
    });
    t('Plus de mention « prototype » : texte IA d’une ancienne sauvegarde mis à jour, description de la page', () => {
      const o = normState1({ config: { textes: { ia: 'Le prototype applique une méthode X.' } }, parc: [] });
      return (o.config.textes.ia === "L'outil applique une méthode X." && !/prototype/i.test(document.querySelector('meta[name=description]').content)) || o.config.textes.ia;
    });
    t('Chaque déclencheur de travaux a un libellé (Méthode, Paramètres)', () => {
      const miss = S.config.travaux.filter(x => !MKEYS[x.ind]).map(x => x.nom + ' (' + x.ind + ')');
      return miss.length === 0 || 'sans libellé : ' + miss.join(', ');
    });
    t('Analyse photo à l’intérieur : fissures placées dans la pièce et au niveau choisis', () => {
      const b = S.parc[0], P = interiorPlan(b), k = Math.min(1, P.length - 1), room = P[k].rooms.find(r => r.usage !== 'Circulation').nom;
      const r = fisInt(b, { res: [{ face: 'S', u: .1, v: .2, l: 1, ouv: 1 }, { face: 'S', u: .9, v: .8, l: .5, ouv: .4 }], face: 'S' }, k, room);
      const ok = r.res.every(d => d.face === 'I' && d.lv === k && pieceAt(b, d.lv, d.u, d.v) === room);
      return ok || r.res.map(d => locTxt(b, d)).join(' ; ');
    });
    t('Thermographie intérieure : zones froides seules, placées dans la pièce, remplacement limité à cette pièce', () => {
      const b = JSON.parse(JSON.stringify(S.parc[0])), P = interiorPlan(b), k = Math.min(1, P.length - 1), rooms = P[k].rooms.filter(r => r.usage !== 'Circulation');
      const room = rooms[0].nom, z = (t, u) => ({ id: uid(), t, face: 'S', u, v: .5, w: 2, h: 1 });
      const r = thInt(b, { res: [z('deperdition', .2), z('infiltration', .5), z('infiltration', .8)], face: 'S', nh: 1, nc: 2 }, k, room);
      if (r.res.length !== 2 || r.nh !== 0) return 'zones gardées : ' + r.res.length;
      if (!r.res.every(d => d.face === 'I' && d.t === 'infiltration' && d.lv === k && pieceAt(b, d.lv, d.u, d.v) === room)) return r.res.map(d => locTxt(b, d)).join(' ; ');
      const after = anaAfter(b, 'th', r), n = after.des.filter(d => d.face === 'I' && d.t === 'infiltration' && Math.round(d.lv) === k && pieceAt(b, d.lv, d.u, d.v) === room).length;
      const ext = after.des.filter(d => d.face !== 'I').length === b.des.filter(d => d.face !== 'I').length;
      const r2 = thInt(b, { res: [z('infiltration', .5)], face: 'S' }, k, room), n2 = anaAfter(after, 'th', r2).des.filter(d => d.face === 'I' && d.t === 'infiltration' && Math.round(d.lv) === k && pieceAt(b, d.lv, d.u, d.v) === room).length;
      return (n === 2 && ext && n2 === 1) || `n=${n} ext=${ext} n2=${n2}`;
    });
    t('Thermographie : conditions de prise de vue NF EN 13187 (écart de 10 °C, sans soleil ni pluie)', () => {
      const a = thCond({ ti: 19, te: 5, met: 'non' }), b = thCond({ ti: 19, te: 12, met: 'non' }), c = thCond({ ti: 20, te: 0, met: 'oui' });
      return (a.ok && a.dT === 14 && !b.ok && /indicatif/.test(b.txt) && !c.ok && /soleil ou pluie/.test(c.txt)) || [a.txt, b.txt, c.txt].join(' | ');
    });
    t('Avis d’alerte sécurité : seuls les désordres au-delà des seuils sont listés', () => {
      const b = { des: [{ t: 'fissure', ouv: 6, face: 'S' }, { t: 'fissure', ouv: 1, face: 'S' }, { t: 'deformation', def: 45, face: 'T' }, { t: 'gardecorps', h: .9, w: 3, face: 'S' }, { t: 'gardecorps', h: 1.1, w: 3, face: 'S' }, { t: 'deperdition', w: 2, h: 2, face: 'N' }] };
      const L = alertDes(b); return (L.length === 3 && L.every(d => ALM[d.t])) || L.map(d => d.t).join(',');
    });
    t('Météo du vol : heures de vol de jour par vent faible, thermographie la nuit au sec depuis 36 h', () => {
      const time = [], v = [], g = [], p = [], T = [];
      for (let d = 0; d < 4; d++) for (let h = 0; h < 24; h++) { time.push(`2026-01-0${d + 1}T${String(h).padStart(2, '0')}:00`); v.push(h === 10 ? 9 : 3); g.push(5); p.push(d === 0 && h === 20 ? 1 : 0); T.push(h < 8 ? 4 : 12); }
      const W = meteoWin({ time, wind_speed_10m: v, wind_gusts_10m: g, precipitation: p, temperature_2m: T }, { vent: 8, rafale: 12, tint: 19 }, '2026-01-03T00:00');
      const d3 = W.find(x => x.d === '2026-01-03'), d4 = W.find(x => x.d === '2026-01-04');
      const ok = W.length === 2 && hRng(d3.vol).replace(/\u00a0/g, ' ') === '8 h–10 h, 11 h–17 h' && d3.th.join() === '' + [0, 1, 2, 3, 4, 5, 6, 7].filter(h => h >= 9).join() && hRng(d4.th).replace(/\u00a0/g, ' ') === '0 h–8 h';
      return ok || JSON.stringify([hRng(d3.vol), hRng(d3.th), hRng(d4.th)]);
    });
    t('Registre des vols : sauvegarde abîmée tolérée, total repris dans les indicateurs', () => {
      const D = ui.dossier, mi = S.missions[D] = S.missions[D] || { checks: {} }, old = mi.vols;
      mi.vols = 'abîmé'; const h0 = volsHTML(inDos());
      mi.vols = [{ id: 'v1', d: '2026-12-01', h: '09:00', bat: inDos()[0].id, p: 'A. Martin', dur: 20 }, null, { id: 'v2', d: '2026-12-01', h: '10:00', bat: inDos()[1].id, dur: 25 }];
      const n = volsOf(D).length, r = perfRows(inDos())[0][2]; mi.vols = old;
      return (/Aucun vol/.test(h0) && n === 2 && /registre : 2 vols, 45\smin/.test(r)) || JSON.stringify([n, r]);
    });
    t('Alerte traitée : travaux de mise en sécurité réalisés, contrôle à un mois au lieu d’une inspection immédiate', () => {
      const b = JSON.parse(JSON.stringify(S.parc.find(x => score(x).alerte && score(x).m.gc > 0 && !(score(x).m.ouv >= S.config.alerte.ouv) && !(score(x).m.def >= S.config.alerte.def))));
      if (!b) return 'pas de bâtiment en alerte garde-corps seule';
      const n0 = nextInsp(b); b.faits = [{ id: 'f1', tid: 't13', d: today(), c: 1000 }];
      const cv = alertCov(b, score(b).m), n1 = nextInsp(b);
      return (n0.mo === 0 && cv.ok && n1.mo === 1 && n1.why === 'contrôle après mise en sécurité') || JSON.stringify([n0, cv.ok, n1]);
    });
    t('Radon : mesure tous les 10 ans pour un établissement sensible en zone 3, pas d\'obligation pour des bureaux', () => {
      const b0 = S.parc.find(x => /École|Crèche|EHPAD|Collège/.test(x.type));
      if (!b0) return 'pas d\'établissement sensible dans la démonstration';
      const b = JSON.parse(JSON.stringify(b0)); b.site = b.site || demoSite(b); if (!b.site) return 'pas de contexte du site'; b.site.nat = b.site.nat.map(n => n.k === 'radon' ? { ...n, pres: true, adr: 'Risque Existant - significatif' } : n);
      const it = investig(b, score(b)).find(r => /radon/i.test(r[0]));
      const bur = JSON.parse(JSON.stringify(b)); bur.type = 'Bureaux';
      const it2 = investig(bur, score(bur)).find(r => /radon/i.test(r[0]));
      const nt = siteNotes(b).find(x => /radon/.test(x)), nt2 = siteNotes(bur).find(x => /radon/.test(x));
      const f = JSON.parse(JSON.stringify(b)); f.site.nat = f.site.nat.map(n => n.k === 'radon' ? { ...n, adr: 'Risque Existant - faible' } : n);
      const it3 = investig(f, score(f)).find(r => /radon/i.test(r[0]));
      const vr = verifList(b).find(v => v.id === 'radon'), vr3 = verifList(f).find(v => v.id === 'radon');
      return (it && /10\sans/.test(it[1]) && /300\sBq/.test(it[1]) && !it2 && !it3 && /zone 3/.test(nt) && /D\. 1333-32/.test(nt2) && vr && vr.mo === 120 && !vr3) || JSON.stringify([it, it2, it3, nt, nt2, vr, vr3]);
    });
    t('Diagnostic PEMD : signalé pour une rénovation globale préconisée sur plus de 1 000 m² seulement', () => {
      const b0 = S.parc.find(x => { const s = score(x); return S.config.travaux.some(t => t.id === 't11' && trig(t, s.m, x)); });
      if (!b0) return 'aucun bâtiment avec rénovation globale préconisée';
      const b = JSON.parse(JSON.stringify(b0)); b.surf = 1500; const a = investig(b, score(b)).find(r => /PEMD/.test(r[0]));
      b.surf = 800; const c = investig(b, score(b)).find(r => /PEMD/.test(r[0]));
      return (a && /R\. 126-8/.test(a[1]) && /1\s500\sm²/.test(a[1]) && !c) || JSON.stringify([a, c]);
    });
    t('Mention A0 (DPE 2027) : logement A ou B sans énergie fossile, sous réserve pour le réseau de chaleur, jamais pour le gaz ou un bureau', () => {
      const M = { type: 'Maison individuelle' }, B = { type: 'Bureaux' };
      const r = [a0Of(M, { con: 40, en: 'pac', dpe: null, dc: 'hab' }), a0Of(M, { con: 40, en: 'gaz', dpe: null, dc: 'hab' }), a0Of(M, { con: 60, en: 'rcu', fe: .05, dpe: null, dc: 'hab' }),
        a0Of(B, { con: 40, en: 'pac', dpe: null, dc: 'bur' }), a0Of(M, { con: 200, en: 'elec', dpe: null, dc: 'hab' }), a0Of(M, { con: 200, en: 'elec', dpe: 1, dc: 'hab' })];
      const t1 = a0Txt(M, { con: 60, en: 'rcu', fe: .05, dpe: null, dc: 'hab' });
      return (r.join() === '1,,2,,,1' && /reconnu efficace/.test(t1) && /eau chaude/.test(t1)) || r.join() + ' | ' + t1;
    });
    t('Mention A0 : citée dans l\'indicateur « Classe DPE » d\'un logement chauffé par pompe à chaleur classé B', () => {
      const b0 = S.parc.find(x => /Logement|Maison/.test(x.type));
      if (!b0) return 'pas de logement dans la démonstration';
      const b = JSON.parse(JSON.stringify(b0)); b.dpe = 'B'; b.en = 'pac';
      const row = calcInd(b, score(b)).find(r => r[1] === 'Classe DPE'); b.en = 'gaz';
      const row2 = calcInd(b, score(b)).find(r => r[1] === 'Classe DPE');
      return (/mention A0/.test(row[2]) && !/mention A0/.test(row2[2])) || JSON.stringify([row, row2]);
    });
    t('DPE de l\'ADEME : base du tertiaire pour un bâtiment non résidentiel, base des logements sinon', () => {
      const u1 = dpeURL({ type: 'Mairie' }, 45.1, 5.7), u2 = dpeURL({ type: 'Logement social' }, 45.1, 5.7);
      return (/dpe01tertiaire\/lines\?.*geo_distance=5\.7,45\.1,50/.test(u1) && /conso_kwhep_m2_an/.test(u1) && /secteur_activite/.test(u1) && /dpe03existant/.test(u2) && /conso_5_usages_par_m2_ef/.test(u2)) || [u1, u2].join(' | ');
    });
    t('DPE de l\'ADEME : lecture des DPE tertiaires (énergie primaire, secteur d\'activité, DPE vierges écartés, du plus proche au plus loin)', () => {
      const v = { results: [{ etiquette_dpe: 'I', _geo_distance: 3 }, { etiquette_dpe: 'E', conso_kwhep_m2_an: '400', secteur_activite: 'R : Établissements d’éveil, d’enseignement', etiquette_ges: 'D', emission_ges_kg_co2_m2_an: 40, type_energie_principale_chauffage: 'Fioul domestique', date_etablissement_dpe: '2023-01-05', adresse_ban: '2 rue <b>X</b>', _geo_distance: 30.4 },
        { etiquette_dpe: 'C', conso_kwhep_m2_an: 150, secteur_activite: 'W : Administrations, banques, bureaux', type_energie_principale_chauffage: 'Électricité', _geo_distance: 8 }] };
      const L = dpeAdeme(v, true), R = dpeAdeme({ results: [{ etiquette_dpe: 'F', conso_5_usages_par_m2_ef: 300, type_batiment: 'immeuble', type_energie_principale_chauffage: 'Électricité', type_generateur_chauffage_principal: 'PAC air/eau', _geo_distance: 5 }] }, false);
      const ok = L.length === 2 && L[0].e === 'C' && L[0].ep && L[0].type === 'Administrations, banques, bureaux' && L[0].en === 'elec' && L[1].c === 400 && L[1].ges === 40 && L[1].en === 'fioul' && L[1].dist === 30 && L[1].type === 'Établissements d’éveil, d’enseignement'
        && R.length === 1 && !R[0].ep && R[0].c === 300 && R[0].en === 'pac' && dpeAdeme(null, true).length === 0 && dpeAdeme({ results: 'x' }, false).length === 0;
      return ok || JSON.stringify([L, R]);
    });
    t('Régulation par pièce : rappelée avec l\'échéance de 2030 quand des travaux sur le chauffage sont préconisés', () => {
      const b0 = S.parc.find(x => x.type === 'Maison individuelle') || S.parc[0];
      const b = JSON.parse(JSON.stringify(b0)); b.temp = 16; const a = investig(b, score(b)).find(r => /Régulation automatique/.test(r[0]));
      const c = JSON.parse(JSON.stringify(b0)); c.temp = 20; c.dpe = 'B'; c.en = 'pac'; c.con = 40;
      const tc = S.config.travaux.filter(t => ['t8', 't9', 't11'].includes(t.id) && trig(t, meas(c), c)), d = investig(c, score(c)).find(r => /Régulation automatique/.test(r[0]));
      return (a && /1er janvier 2030/.test(a[1]) && /R\. 241-6/.test(a[1]) && /10\sans/.test(a[1]) && (tc.length ? !!d : !d)) || JSON.stringify([a, tc.map(t => t.id), d]);
    });
    t('Rapport PDF : indicateurs, investigations et notes du site sans caractère hors des polices du PDF', () => {
      const bad = {};
      S.parc.forEach(b0 => { const b = JSON.parse(JSON.stringify(b0)); b.site = b.site || demoSite(b); if (b.site) b.site.nat = b.site.nat.map(n => n.k === 'radon' ? { ...n, adr: 'Risque Existant - significatif' } : n); b.surf = 2000; b.temp = 16;
        const s = score(b), T = [...investig(b, s).flat(), ...siteNotes(b), ...calcInd(b, s).flat()].join(' ');
        for (const c of T) if (/[^\x00-\xff€œŒ’‘“”–—…αβγεµ₂≥≤→±Ø≈\u202f]/.test(c)) bad[c] = (bad[c] || 0) + 1; });
      return Object.keys(bad).length === 0 || JSON.stringify(bad);
    });
    t('EHPAD : pièce rafraîchie et plan bleu rappelés, pas pour une école', () => {
      const e = S.parc.find(x => x.type === 'EHPAD'), c = S.parc.find(x => x.type === 'École');
      if (!e || !c) return 'pas d\'EHPAD ou d\'école dans la démonstration';
      const a = investig(e, score(e)).find(r => /pièce rafraîchie/.test(r[0])), d = investig(c, score(c)).find(r => /pièce rafraîchie/.test(r[0]));
      return (a && /D\. 312-161/.test(a[1]) && !d) || JSON.stringify([a, d]);
    });
    t('Légionelles : surveillance de l\'eau chaude pour un EHPAD ou un gymnase (obligation), quotidienne à l\'hôpital, rien pour une mairie', () => {
      const L = b => investig(b, score(b)).find(r => /légionelles/.test(r[0]));
      const e = S.parc.find(x => x.type === 'EHPAD'), g = S.parc.find(x => x.type === 'Gymnase'), mi = S.parc.find(x => x.type === 'Mairie');
      const h = clone(e); h.type = 'Hôpital'; h.nom = 'Hôpital test';
      const pc = clone(e); pc.con = 400; pc.dpe = 'G';
      const a = L(e), c = L(g), d = L(mi), x = L(h), y = L(pc), reg = invSplit(investig(e, score(e)))[1];
      return (a && c && !d && /une fois par mois/.test(a[1]) && /1\u00a0000\u00a0UFC\/L/.test(a[1]) && /55\u00a0°C/.test(a[1]) && x && /chaque jour/.test(x[1]) && /seuil de détection/.test(x[1])
        && y && /pompe à chaleur atteint mal 55/.test(y[1]) && reg.some(r => /légionelles/.test(r[0]))) || JSON.stringify([a, c && c[0], d, x && x[1].slice(0, 120), y && y[1].slice(-160)]);
    });
    t('Registre public d\'accessibilité et vérifications périodiques rappelés pour chaque ERP (obligations), pas pour un logement', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /Registre public d'accessibilité/.test(r[0]));
      const mi = S.parc.find(x => x.type === 'Mairie'), lo = S.parc.find(x => x.type === 'Logement social'), miss = S.parc.filter(x => ERP.includes(x.type) && !R(x));
      const a = R(mi);
      const V = b => invSplit(investig(b, score(b)))[1].find(r => /Vérifications périodiques/.test(r[0])), v = V(mi);
      return (a && /2017-431/.test(a[1]) && /4e catégorie/.test(a[1]) && !R(lo) && miss.length === 0 && v && /R\. 123-51/.test(v[1]) && /25 juin 1980/.test(v[1]) && !V(lo) && oblKind(v[0]) === 1) || JSON.stringify([a, lo && lo.nom, miss.map(x => x.nom), v]);
    });
    t('Copropriété : DPE collectif (permis avant 2013) et projet de plan pluriannuel (plus de 15 ans) en obligations ; rien pour un immeuble de 2015', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /DPE collectif/.test(r[0]));
      const b = clone(S.parc.find(x => x.type === 'Logement social')); b.type = 'Copropriété'; b.annee = 1975;
      const r = clone(b); r.annee = 2015; const n = clone(b); n.annee = 0; const l = clone(b); l.type = 'Logement social';
      const a = R(b), c = R(r), d = R(n), e = R(l);
      return (a && /L\. 126-31/.test(a[1]) && /14-2/.test(a[1]) && !c && d && /si le permis de construire a été déposé avant le 1er janvier 2013/.test(d[1]) && /14-2/.test(d[1]) && !e) || JSON.stringify([a && a[1], c, d && d[1], e]);
    });
    t('Dossier technique amiante : bâtiment collectif ou ERP antérieur à 1997 (obligation), pas pour une maison ni un bâtiment récent', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /Dossier technique amiante/.test(r[0]));
      const e = clone(S.parc.find(x => x.type === 'École')); e.annee = 1970; const l = clone(S.parc.find(x => x.type === 'Logement social')); l.annee = 1965;
      const r = clone(e); r.annee = 2005; const m = clone(S.parc.find(x => x.type === 'Maison individuelle')); m.annee = 1960;
      const a = R(e), c = R(l);
      return (a && /R\. 1334-29-5/.test(a[1]) && !/parties privatives/.test(a[1]) && c && /parties privatives/.test(c[1]) && !R(r) && !R(m)) || JSON.stringify([a && a[1], c && c[0], R(r), R(m)]);
    });
    t('État des risques : zone exposée au recul du trait de côte (clé reculTraitCote de Géorisques)', () => {
      const p = clone(S.parc.find(x => x.type === 'Logement social' && x.site));
      const z0 = ersZones(p).some(z => /trait de côte/.test(z));
      p.site.nat = [...p.site.nat.filter(n => n.k !== 'reculTraitCote'), { k: 'reculTraitCote', lab: 'Recul du trait de côte', pres: true, adr: 'Risque Existant', com: 'Risque Existant' }];
      const z1 = ersZones(p).some(z => /trait de côte/.test(z));
      p.site.nat = p.site.nat.map(n => n.k === 'reculTraitCote' ? { ...n, adr: 'Risque Inexistant' } : n); const z2 = ersZones(p).some(z => /trait de côte/.test(z));
      return (!z0 && z1 && !z2) || JSON.stringify([z0, z1, z2]);
    });
    t('État des risques : logement ou bureaux en zone sismique, radon 3 ou argiles moyennes à fortes (obligation) ; rien sans consultation Géorisques ni pour une école', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /État des risques/.test(r[0]));
      const p = S.parc.find(x => x.type === 'Logement social' && x.site), e = S.parc.find(x => x.type === 'École' && x.site), o = S.parc.find(x => x.type === 'Bureaux' && x.site);
      const n = clone(p); delete n.site; const a = R(p);
      return (a && /L\. 125-5/.test(a[1]) && /sismicité/.test(a[1]) && /6\u00a0mois/.test(a[1]) && !R(e) && R(o) && !R(n) && ersZones(n) === null) || JSON.stringify([a, !!R(e), !!R(o), !!R(n)]);
    });
    t('Diagnostics de vente ou de location d\'un logement selon son année (plomb avant 1949, amiante avant 1997, installations de plus de 15 ans) ; rien pour une école', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /Diagnostics à fournir/.test(r[0]));
      const m = clone(S.parc.find(x => x.type === 'Maison individuelle')); m.annee = 1935; const r = clone(m); r.annee = 2018; const l = clone(m); l.type = 'Logement social'; l.annee = 1985;
      const a = R(m), c = R(r), d = R(l), e = S.parc.find(x => x.type === 'École');
      return (a && /CREP/.test(a[1]) && /amiante/.test(a[1]) && /électricité et de gaz/.test(a[1]) && /assainissement/.test(a[1]) && c && !/CREP|amiante|électricité/.test(c[1]) && /DPE/.test(c[1])
        && d && !/CREP/.test(d[1]) && /amiante/.test(d[1]) && !/assainissement/.test(d[1]) && !R(e) && oblKind(a[0]) === 2) || JSON.stringify([a && a[1], c && c[1], d && d[1]]);
    });
    t('Entretien périodique du chauffage selon l\'énergie et la puissance (chaudière annuelle, plus de 400 kW, pompe à chaleur) ; rien pour des radiateurs électriques', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /Entretien périodique du chauffage/.test(r[0]));
      const e = clone(S.parc.find(x => x.type === 'École')); e.en = 'gaz'; e.pch = 220;
      const g = clone(e); g.pch = 520; const q = clone(e); q.en = 'pac'; q.pch = 40; const r = clone(q); r.pch = 110; const u = clone(q); u.pch = null;
      const l = clone(S.parc.find(x => x.type === 'Logement social')); l.en = 'fioul'; const el = clone(e); el.en = 'elec';
      const a = R(e), c = R(g), d = R(q), f = R(r), v = R(u), h = R(l);
      return (a && /R\. 224-41-4/.test(a[1]) && /chaque année/.test(a[1]) && /2023-641/.test(a[1]) && !/organisme accrédité/.test(a[1]) && c && /plus de 400\u00a0kW est contrôlée par un organisme accrédité/.test(c[1])
        && d && /une année sur deux/.test(d[1]) && !/2023-641/.test(d[1]) && !/inspection tous les 5/.test(d[1]) && f && /au moins tous les 5\u00a0ans/.test(f[1]) && v && /relever la puissance/.test(v[1])
        && h && /syndicat des copropriétaires/.test(h[1]) && !/relever la puissance/.test(h[1]) && !R(el) && oblKind(a[0]) === 1) || JSON.stringify([a && a[1], c && c[1], d && d[1], f && f[1], v && v[1], h && h[1], !!R(el)]);
    });
    t('Détecteur de fumée pour chaque logement, défibrillateur pour chaque ERP (EHPAD et gymnase quelle que soit la catégorie) ; rien pour des bureaux', () => {
      const F = b => invSplit(investig(b, score(b)))[1].find(r => /Détecteur de fumée/.test(r[0])), D = b => invSplit(investig(b, score(b)))[1].find(r => /Défibrillateur/.test(r[0]));
      const P = k => S.parc.find(x => x.type === k), l = P('Logement social'), m = P('Maison individuelle'), e = P('EHPAD'), g = P('Gymnase'), c = P('Crèche'), o = P('Bureaux');
      const a = F(l), fm = F(m), de = D(e), dg = D(g), dc = D(c);
      return (a && /L\. 142-1/.test(a[1]) && /NF EN 14604/.test(a[1]) && /parties communes/.test(a[1]) && fm && !/parties communes/.test(fm[1]) && !F(e) && !F(o)
        && de && /quelle que soit la catégorie/.test(de[1]) && dg && /quelle que soit la catégorie/.test(dg[1]) && dc && /de la 1re à la 4e catégorie/.test(dc[1]) && /Géo'DAE/.test(dc[1]) && !D(o) && !D(l) && oblKind(de[0]) === 1 && oblKind(a[0]) === 1)
        || JSON.stringify([a, fm && fm[1], de && de[1], dg && dg[1], dc && dc[1], !!D(o)]);
    });
    t('Lieu de travail : vérifications électriques, aération et incendie pour les bâtiments non résidentiels, extincteurs calculés ; rien pour un logement', () => {
      const W = b => invSplit(investig(b, score(b)))[1].find(r => /^Lieu de travail/.test(r[0]));
      const P = k => S.parc.find(x => x.type === k), o = clone(P('Bureaux')), e = P('École'), l = P('Logement social'), m = P('Maison individuelle');
      o.surf = 2100; o.niv = 3; const w = W(o), u = clone(o); u.surf = 300; u.niv = 4; const wu = W(u), we = W(e);
      return (w && /R\. 4226-16/.test(w[1]) && /26 décembre 2011/.test(w[1]) && /8 octobre 1987/.test(w[1]) && /R\. 4227-39/.test(w[1]) && /au moins 11 pour/.test(w[1]) && !/règlement des ERP/.test(w[1])
        && wu && /au moins 4 pour/.test(wu[1]) && we && /règlement des ERP/.test(we[1]) && !W(l) && !W(m) && oblKind(w[0]) === 1)
        || JSON.stringify([w && w[1], wu && wu[1], !!we, !!W(l), !!W(m)]);
    });
    t('Suivi des vérifications périodiques : liste selon le type et le chauffage, prochaine visite calculée, retard signalé, échéances et saisie', () => {
      const P = k => S.parc.find(x => x.type === k), e = clone(P('École')), l = clone(P('Logement social')), m = clone(P('Maison individuelle'));
      e.en = 'gaz'; e.pch = 200; const ids = b => verifList(b).map(v => v.id + ':' + v.mo).join(',');
      const f = clone(e); f.en = 'fioul'; f.pch = 600; const mf = clone(m); mf.en = 'fioul'; const pa = clone(e); pa.en = 'pac'; pa.pch = 120; const lg = clone(l); lg.en = 'elec';
      const r1 = ids(e), r2 = ids(f), r3 = ids(mf), r4 = ids(pa), r5 = ids(lg);
      const d0 = today(), past = isoD(addMo(new Date(d0 + 'T12:00:00'), -14)), rec = isoD(addMo(new Date(d0 + 'T12:00:00'), -1)), nx = isoD(addMo(new Date(rec + 'T12:00:00'), 12));
      e.verif = { elec: past, ext: rec }; const V = verifList(e), h = verifHTML(e), E = echeances([e]);
      const n = normB({ nom: 'x', type: 'Bureaux', verif: { elec: '2026-01-05', ext: 'hier', vent: 3 } });
      const leap = isoD(addMo(new Date('2027-08-31T12:00:00'), 6));
      const b = S.parc.find(x => x.type === 'École'); select(b.id, true); drawFiche(); document.getElementById('tb-obl').click();
      const inp = document.querySelector('#verifc input[data-vf="vent"]'); if (inp) { inp.value = rec; inp.dispatchEvent(new Event('change', { bubbles: true })) }
      const saved = b.verif && b.verif.vent; if (b.verif) delete b.verif.vent;
      const cl = clone(P('École')); cl.verif = {}; ui.admin = false; const hc = verifHTML(cl); cl.verif = { ext: rec }; const hc2 = verifHTML(cl); ui.admin = true;
      const bu = clone(P('Bureaux')); bu.en = 'elec'; const r6 = ids(bu);
      return (r1 === 'elec:12,vent:12,ext:12,exo:6,ppms:6,ecl:12,chau:12,ramo:12,gaz:12,aer:12,qai:48,eau:72' && r2 === 'elec:12,vent:12,ext:12,exo:6,ppms:6,ecl:12,chau:36,ramo:6,aer:12,qai:48,eau:72' && r3 === 'chau:12,ramo:12' && r4 === 'elec:12,vent:12,ext:12,exo:6,ppms:6,ecl:12,pac:60,aer:12,qai:48,eau:72' && r5 === '' && r6 === 'elec:12,vent:12,ext:12,exo:6'
        && V[0].nx < d0 && V[2].nx === nx && /1 en retard/.test(h) && /<details id="verifd" open>/.test(h) && /12 contrôles à suivre · 2 dates saisies/.test(h) && /En retard/.test(h) && E.some(x => x.d === nx && x.t === 'Vérification des extincteurs') && !E.some(x => x.t === 'Vérification des installations électriques')
        && JSON.stringify(n.verif) === '{"elec":"2026-01-05"}' && leap === '2028-02-29' && saved === rec && hc === '' && /non renseignée/.test(hc2) && !/<input/.test(hc2))
        || JSON.stringify([r1, r2, r3, r4, r5, V.map(v => v.nx), E.map(x => x.d + ' ' + x.t), n.verif, leap, saved, !!inp]);
    });
    t('Ascenseur : champ de la fiche, obligation d\'entretien et contrôle technique tous les 5 ans, suivi et colonne Excel', () => {
      const b = clone(S.parc.find(x => x.type === 'Logement social')), R = x => invSplit(investig(x, score(x)))[1].find(r => /^Ascenseur/.test(r[0]));
      const r0 = R(b); b.asc = 'oui'; const r1 = R(b), v = verifList(b).find(x => x.id === 'asc'); const c = clone(b); c.asc = 'non';
      const n = normB({ nom: 'x', asc: 'peut-être' }), n2 = normB({ nom: 'x', asc: 'oui' });
      const s = S.parc.find(x => num(x.niv) >= 2); select(s.id, true); drawFiche(); const sel = document.querySelector('select[data-f="asc"]');
      return (!r0 && r1 && /6\u00a0semaines/.test(r1[1]) && /R\. 134-6 à R\. 134-13/.test(r1[1]) && oblKind(r1[0]) === 1 && v && v.mo === 60 && !R(c) && !verifList(c).some(x => x.id === 'asc')
        && n.asc === '' && n2.asc === 'oui' && !!sel && BAT_COLS.some(x => x[0] === 'ascenseur') && vKey('Contrôle technique de l\'ascenseur') === 'asc')
        || JSON.stringify([!!r0, r1 && r1[1], v, n.asc, n2.asc, !!sel]);
    });
    t('MaPrimeRénov\' rénovation d\'ampleur : logement E, F ou G exigé, guichet par geste fermé ; budget 2027 adopté', () => {
      const m0 = clone(S.parc.find(x => x.type === 'Maison individuelle')), F = (b, sl) => { const s = score(b); return finList(b, s.m, sl ? simulate(b, sl) : null).find(x => /rénovation d'ampleur/.test(x[0])) };
      const T = S.config.travaux.filter(t => trig(t, score(m0).m, m0)).map(t => t.id), r = F(m0, T), c1 = dpeIdxOf(score(m0).m), c2 = dpeIdxOf(simulate(m0, T));
      const ok = c1 >= 4 && c1 - c2 >= 2;
      return (r && /Logement classé E, F ou G/.test(r[1]) && /9 décembre 2026/.test(r[1]) && new RegExp('condition ' + (ok ? 'remplie' : 'non remplie')).test(r[1]) && /30 décembre 2026/.test(FIN_INTRO)) || JSON.stringify([r && r[1], c1, c2, T]);
    });
    t('Retards du dossier : vérifications dépassées et DPE expirés (page Plan de travaux et rapport de synthèse)', () => {
      const b = clone(S.parc.find(x => x.type === 'École')); b.verif = { elec: '2025-01-10', ext: '2026-11-01' }; b.dpe = 'C'; b.dpeD = '2017-03-02';
      const c = clone(b); c.verif = {}; c.dpeD = '2024-02-01'; const X = retards([b, c], '2026-12-26');
      const e = S.parc.find(x => x.type === 'École'), ov = clone(e.verif || {}), od = [e.dpe, e.dpeD]; ui.dossier = e.dossier; const k0 = (drawTodo(), $('todo').textContent);
      e.verif = { elec: '2025-01-10' }; e.dpe = 'C'; e.dpeD = '2017-03-02'; drawTodo(); const k1 = $('todo').textContent; e.verif = ov; e.dpe = od[0]; e.dpeD = od[1]; drawTodo();
      if (/En retard|DPE à refaire/.test(k0) || !/En retardVérification des installations électriques/.test(k1) || !/ExpiréDPE à refaire/.test(k1)) return JSON.stringify([k0, k1]);
      return (X.vr.length === 1 && /^vérification des installations électriques \(.+, prévue le 10\/01\/2026\)$/.test(X.vr[0]) && X.dx.length === 1 && /expiré depuis le 31\/12\/2022/.test(X.dx[0])) || JSON.stringify(X);
    });
    t('À traiter en priorité : dangers d\'abord, puis retards, échéances à 6 mois et gains sans travaux ; rien d\'inutile', () => {
      const L0 = B => todoList(B, '2027-01-01').map(x => [x.lv, x.tg, x.t, x.L.length]);
      const a = clone(S.parc.find(b => b.nom === 'Résidence Pasteur')), c = clone(S.parc.find(b => b.type === 'Bureaux')); [a, c].forEach(b => { b.pch = null; b.pk = null; b.verif = {}; b.cons = [] });
      c.verif = { elec: '2025-06-01', vent: '2025-06-01', ext: '2026-03-10' }; c.temp = 21; const r = L0([c, a]);
      const ok1 = r[0][0] === 0 && r[0][2] === 'Mettre en sécurité' && r[1][0] === 1 && /^2 vérifications périodiques en retard$/.test(r[1][2]) && r.some(x => x[1] === 'Avant le 10/03/2027' && /extincteurs/.test(x[2])) && r[r.length - 1][0] === 3 && /^Chauffer à 19/.test(r[r.length - 1][2]);
      const e = clone(c); e.verif = {}; e.temp = 19; e.surf = 400; e.hist = [{ id: 'h', d: '2026-12-01', t: 'Inspection drone', txt: '' }]; e.des = []; const r2 = L0([e]);
      const g = clone(e); g.hist = []; const r3 = L0([g]);
      return (ok1 && r.every((x, i) => !i || x[0] >= r[i - 1][0]) && !r2.length && r3.length === 1 && r3[0][2] === 'Premier relevé drone') || JSON.stringify([r, r2, r3]);
    });
    // Consommations année par année
    t('Consommations : quantités saisies en kWh, MWh, litres, kilos, tonnes ou stères (arrêté du 10 avril 2020, annexe I)', () => {
      const r = [kwhDe('45 MWh', 'e', 'gaz'), kwhDe('1 234,5', 'g', 'gaz'), kwhDe('3 200 L', 'x', 'fioul'), kwhDe('12 t de granulés', 'x', 'bois'), kwhDe('8 stères', 'x', 'bois'), kwhDe('900 kg', 'x', 'gpl'), kwhDe('30 t plaquettes', 'x', 'bois'), kwhDe('', 'e'), kwhDe('182\u202f000', 'g')];
      const bad = [kwhDe('abc', 'e'), kwhDe('3200 L', 'g', 'gaz'), kwhDe('500 L', 'x', 'gpl'), kwhDe('12 t', 'x', 'gaz'), kwhDe('-5', 'e')].every(x => !isFinite(x));
      return near(r[0], 45000) && near(r[1], 1234.5) && near(r[2], 31904) && near(r[3], 55200) && near(r[4], 13440) && near(r[5], 11394) && near(r[6], 81000) && r[7] === 0 && r[8] === 182000 && bad || JSON.stringify([r, bad]);
    });
    t('Consommations : degrés-jours de 96 départements et de la France, département lu dans le code postal', () => {
      const L = Object.values(DJU), d = a => depDe({ adresse: a }), x = djuDe({ adresse: '12 rue Jules Ferry, 62000 Arras' }, 2010), nb = (L[0].length - 6) / 4;
      return L.length === 97 && L.every(s => s.length === L[0].length && /^(\d\d|2A|2B|FR)\d+$/.test(s) && +s.slice(2, 6) > 800 && +s.slice(2, 6) < 3200) && nb >= 16 && d('3 rue X, 20090 Ajaccio') === '2A' && d('20200 Bastia') === '2B' && d('97400 Saint-Denis') === 'OM' && d('12345 route Y, 05000 Gap') === '05' && d('') === '' && x.n === 2625 && x.m === 2142
        && djuDe({ adresse: '62000 Arras' }, DJU0 + nb) === null && djuDe({ adresse: '97400 Saint-Denis' }, 2015) === null && djuDe({ adresse: '' }, 2018).n === 1835 || JSON.stringify([L.length, nb, x]);
    });
    t('Consommations : climat corrigé selon la formule de l\'arrêté (part du chauffage, gaz en PCI), sinon laissé tel quel', () => {
      const B = (o, c) => consAn({ adresse: '62000 Arras', surf: 1000, type: 'École', en: 'gaz', annee: 1960, ...o, cons: c }), f = 2142 / 2625 - 1;
      const g = B({}, [{ a: 2010, e: 60000, g: 100000, r: 0, x: 0 }])[0], cap = B({}, [{ a: 2010, e: 2000, g: 100000, r: 0, x: 0 }])[0], el = B({ type: 'Bureaux', en: 'elec' }, [{ a: 2010, e: 100000, g: 0, r: 0, x: 0 }])[0], om = B({ adresse: '97400 Saint-Denis' }, [{ a: 2010, e: 60000, g: 100000, r: 0, x: 0 }])[0];
      const inc = B({}, [{ a: 2018, e: 60000, g: 100000, r: 0, x: 0 }, { a: 2019, e: 60000, g: 0, r: 0, x: 0 }, { a: 2020, e: 0, g: 90000, r: 0, x: 0 }]), ehpad = chCoef({ type: 'EHPAD' }), mr = chCoef({ type: 'Maison de retraite' }), r = [g.t, g.tc, cap.tc, el.tc, om.tc, om.t, inc.map(x => x.inc), ehpad, mr];
      return near(g.t, 150000) && near(g.tc, 150000 + 150000 * .000314 * 2625 * f * (90000 / Math.max(90000, 150000 * .000314 * 2625)), .5) && near(cap.tc, 92000 + 92000 * .000314 * 2625 * f, .5) && near(el.tc, 100000 * (1 + .000247 * 2625 * f), .5) && om.tc === null && near(om.t, 150000)
        && inc[0].inc === '' && inc[1].inc === 'chauffage non compté' && inc[2].inc === 'électricité manquante' && inc[1].tc === null && ehpad === .000247 && mr === .000247 || JSON.stringify(r);
    });
    t('Consommations : évolution et dérive à climat égal, année de référence la plus favorable entre 2010 et 2022', () => {
      const C = (L, o) => consBil({ adresse: '62000 Arras', surf: 1000, type: 'Bureaux', en: 'elec', annee: 1990, ...o, cons: L.map(([a, e]) => ({ a, e, g: 0, r: 0, x: 0 })) });
      const a = C([[2010, 160000], [2019, 150000], [2022, 140000], [2023, 141000], [2024, 139000], [2025, 170000]]), b = C([[2018, 100000], [2019, 101000]]), n = C([[2012, 90000], [2014, 80000], [2024, 70000]], { annee: 2013 }), jeune = C([[2023, 50000], [2024, 90000], [2025, 95000]], { annee: 2023 });
      const tx = consTxt({ adresse: '62000 Arras', surf: 1000, type: 'Bureaux', en: 'elec', annee: 1990, cons: [2022, 2023, 2024, 2025].map((a, i) => ({ a, e: [140000, 141000, 139000, 170000][i], g: 0, r: 0, x: 0 })) }).join(' ');
      return a.cor && a.der > 15 && a.p.length === 3 && a.ref[0].a === 2019 && a.ref.every(x => x.a <= 2022) && b.der === null && Math.abs(b.ev) < 3 && n.ref.map(x => x.a).join() === '2014' && jeune.ref.map(x => x.a).join() === '2024' && /2025 dépasse de \d+\s% la moyenne de 2022 à 2024 à climat égal/.test(tx) || JSON.stringify([a.der, a.ref, b.ev, b.der, n.ref, jeune.ref, tx]);
    });
    t('Consommations : tableau vérifié au chargement (années, doublons, saisie gardée devant le relevé public), reprise de la version précédente', () => {
      const y = new Date().getFullYear(), L = consNorm([{ a: 2020, e: '12 000', s: 1 }, { a: 2020, e: 5000 }, { a: 2009, e: 1 }, { a: y, e: 1 }, { a: 2018, e: -4, g: 1e12, r: 7 }, 'x', null, { a: 'abc' }]);
      const b = { adresse: '62000 Arras', surf: 1000, con: 100, nom: 'X', orig: { v: {}, kwh: 50000, dle: { 2023: [20000, 80000, 0], 2022: [21000, 79000, 0] } } }; normB(b);
      return JSON.stringify(L) === JSON.stringify([{ a: 2018, e: 0, g: 0, r: 7, x: 0 }, { a: 2020, e: 5000, g: 0, r: 0, x: 0 }]) && !b.orig.dle && b.cons.length === 2 && b.cons[1].e === 10000 && b.cons[1].g === 40000 && b.cons[1].s === 'SDES' && consNorm('abc').length === 0 || JSON.stringify([L, b.cons]);
    });
    t('Consommations : la consommation et la référence de la fiche suivent leur année (surface ou facture corrigée)', () => {
      const b = { adresse: '62000 Arras', surf: 1000, type: 'Bureaux', en: 'elec', annee: 1990, con: 120, cons: [{ a: 2019, e: 150000, g: 0, r: 0, x: 0 }, { a: 2024, e: 120000, g: 0, r: 0, x: 0 }] }; b.conRef = consBil(b).ref[0].c; const r0 = b.conRef;
      let f = consSuit(b); b.surf = 2000; const m = f(), c1 = b.con, r1 = b.conRef; f = consSuit(b); b.cons[1].e = 130000; f(); const c2 = b.con; b.con = 77; f = consSuit(b); b.surf = 1000; f();
      return r0 > 150 && m && c1 === 60 && Math.abs(r1 - r0 / 2) <= 1 && c2 === 65 && b.con === 77 && Math.abs(b.conRef - r0) <= 1 || JSON.stringify([r0, m, c1, r1, c2, b.con, b.conRef]);
    });
    t('Décret tertiaire : consommation ramenée à un climat moyen, année de référence choisie, à déclarer avant le 30 septembre 2027', () => {
      const b = clone(S.parc.find(x => x.type === 'Collège')), s = score(b), d = dtCalc(b, s.m), x = consAn(b).find(z => z.a === d.an), h = dtHTML(b, s.m), K = b => invSplit(investig(b, score(b)))[1].find(r => r[0] === DT_OBL), E = b => echeances([b], '2027-01-01').find(z => /année de référence/.test(z.t));
      const k = K(b), e = E(b), p = clone(b); p.surf = 900; const q = clone(b); q.oblOk = { [DT_OBL]: '2026-12-01' }; const z = clone(b); z.cons = []; const dz = dtCalc(z, score(z).m), sim = dtCalc(b, s.m, { con: s.m.con / 2 });
      return d.cor && d.an === 2025 && near(d.now, x.cc, .5) && near(d.ref, b.conRef) && near(sim.sim, d.now / 2, .1) && refDe(b).a === consBil(b).ref[0].a && /relevés en 2025, soit/.test(h) && /avant le 30\u00a0septembre\u00a02027/.test(h) && k && /article 3/.test(k[1]) && oblKind(k[0]) === 1 && e && e.d === DT_REF && !K(p) && !E(p) && !E(q) && !dz.cor && dz.now === z.con || JSON.stringify([d, x && x.cc, k, e, dz]);
    });
    t('Consommations : dérive signalée dans « À traiter en priorité », fictif réservé aux bâtiments de démonstration', () => {
      const L = todoList(S.parc.filter(b => ui.scanned.has(b.id)), '2027-01-01').find(x => x.tg === 'Dérive'), b = clone(S.parc.find(x => x.id === 'b8')); b.cons = []; b.adresse = '12 rue Jules Ferry, 62000 Arras'; b.cov = null; b.site = null; demoExtras({ parc: [b] });
      return L && L.L.length === 1 && L.L[0].type === 'Bureaux' && /^\+17/.test(L.x) && !b.cons.length && b.cov === null && !b.site || JSON.stringify([L && [L.t, L.x], b.cons.length, b.cov]);
    });
    t('À traiter en priorité : un clic ouvre la fiche au bon endroit, un groupe ouvre le plan de travaux', () => {
      const e = S.parc.find(x => x.type === 'École'), ov = clone(e.verif || {}); ui.dossier = e.dossier; e.verif = { elec: '2025-01-10' }; drawTodo();
      const b = [...document.querySelectorAll('#todo [data-tb]')].find(x => /installations électriques/.test(x.closest('li').textContent)); b.click();
      const ok1 = ui.sel === e.id && ui.tab === 'obl' && $('verifd').open; e.verif = ov; goTodo({ sec: 'obl' }); const ok2 = ui.page === 'ppiband'; ui.tab = 'syn'; drawFiche(); drawTodo(); showPage('parcband');
      return (ok1 && ok2) || JSON.stringify([ok1, ok2, ui.sel, ui.tab]);
    });
    t('Classement : défauts qui pèsent le plus, cause de l\'alerte en tête, jamais le seul usage du bâtiment', () => {
      const M = n => { const b = S.parc.find(x => x.nom === n); return motifs(b, score(b)) }, p = M('Résidence Pasteur'), v = M('Collège Van Gogh');
      const b = clone(S.parc.find(x => x.type === 'Bureaux')); b.des = []; Object.assign(b, { temp: 20, hum: 50, co2: 600, cov: 50, pm25: 5, con: 60, dpe: 'B', site: null });
      return (/^fissures \(5,6\smm\)$/.test(p[0]) && /^garde-corps/.test(v[0]) && v.length === 2 && !motifs(b, score(b)).length) || JSON.stringify([p, v, motifs(b, score(b))]);
    });
    t('Parking extérieur (loi APER) : ombrières au-delà de 1 500 m², échéances 2027-2028 ou report 2028 pour 10 000 m², champ et colonne Excel', () => {
      const g = clone(S.parc.find(x => x.type === 'Gymnase')), R = b => invSplit(investig(b, score(b)))[1].find(r => /^Ombrières/.test(r[0])), Ed = b => echeances([b], '2026-12-26').filter(x => /Ombrières/.test(x.t)).map(x => x.d).join();
      g.pk = 1400; const r0 = R(g), e0 = Ed(g); g.pk = 4200; const r1 = R(g), e1 = Ed(g); const h = clone(g); h.pk = 12000; const r2 = R(h), e2 = Ed(h);
      const n = normB({ nom: 'x', pk: 'abc' }), s = S.parc.find(x => x.type === 'Gymnase'); select(s.id, true); drawFiche(); const inp = document.querySelector('#fid [data-f="pk"]');
      const m = S.parc.find(x => x.type === 'Maison individuelle'), d0 = ui.dossier; ui.dossier = m.dossier; select(m.id, true); drawFiche(); const inpM = document.querySelector('#fid [data-f="pk"]'); ui.dossier = d0; select(s.id, true); drawFiche();
      return (!r0 && e0 === '' && r1 && /1er juillet 2028/.test(r1[1]) && /1er janvier 2030/.test(r1[1]) && /20\u00a0000/.test(r1[1]) && oblKind(r1[0]) === 0 && e1 === '2027-06-30,2028-07-01'
        && r2 && /depuis le 1er juillet 2026/.test(r2[1]) && /40\u00a0000/.test(r2[1]) && e2 === '2028-01-01' && n.pk === null && !!inp && !inpM && BAT_COLS.some(c => c[0] === 'parking_ext_m2') && NUMK.includes('pk'))
        || JSON.stringify([!!r0, e0, r1 && r1[1].slice(0, 200), e1, r2 && r2[1].slice(0, 200), e2, n.pk, !!inp, !!inpM]);
    });
    t('Bornes de recharge (CCH L. 113-13) : au-delà de 20 places d\'un bâtiment non résidentiel, 1 point puis 1 par tranche de 20 ; champ, normB et colonne Excel', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Bornes de recharge/.test(r[0])), g = clone(S.parc.find(x => x.type === 'Gymnase'));
      g.npl = 20; const r0 = R(g); g.npl = 21; const r1 = R(g); g.npl = 95; const r2 = R(g); const l = clone(S.parc.find(x => x.type === 'Logement social')); l.npl = 80; const rl = R(l);
      const n = normB({ nom: 'x', npl: '12.6' }), z = normB({ nom: 'x', npl: 'abc' }), s = S.parc.find(x => x.type === 'Gymnase'); select(s.id, true); drawFiche(); const inp = document.querySelector('#fid [data-f="npl"]');
      return (!r0 && r1 && /au moins 1 point de recharge/.test(r1[1]) && r2 && /au moins 4 points/.test(r2[1]) && /L\. 113-14/.test(r2[1]) && /2024\/1275[^]*au moins 9 ici/.test(r2[1]) && oblKind(r2[0]) === 0 && !rl && n.npl === 13 && z.npl === null && !!inp
        && BAT_COLS.some(c => c[0] === 'places_parking' && c[1] === 'npl') && NUMK.includes('npl')) || JSON.stringify([!!r0, r1 && r1[1].slice(0, 160), r2 && r2[1].slice(0, 160), !!rl, n.npl, z.npl, !!inp]);
    });
    t('Export Excel du plan : onglets Obligations (une ligne par bâtiment, triées par moment) et Echeances (retards et DPE expirés en tête)', () => {
      const B = clone(S.parc.slice(0, 4)); B[0].verif = { ext: '2024-01-10' }; B[0].type = 'Bureaux'; B[1].dpe = 'E'; B[1].dpeD = '2015-03-01';
      const o = oblRows(B), n = B.reduce((a, b) => a + invSplit(investig(b, score(b)))[1].length, 0), k = o.map(r => OBL_K.indexOf(r.moment)), e = echRows(B, '2026-12-26');
      const sorted = k.every((x, i) => !i || k[i - 1] <= x), d = e.map(r => r.date), late = e.filter(r => /en retard/.test(r.echeance)), dpe = e.find(r => r.echeance === 'DPE à refaire');
      return (o.length === n && n > 0 && sorted && o.every(r => !/\u00a0/.test(r.detail)) && d.every((x, i) => !i || d[i - 1] <= x) && late.length >= 1 && late[0].date <= '2026-12-26' && dpe && dpe.date === '2022-12-31' && e.some(r => r.date > '2026-12-26'))
        || JSON.stringify([o.length, n, sorted, late.length, dpe, d.slice(0, 5)]);
    });
    t('Réseau d\'eau intérieur : évaluation des risques avant le 1er janvier 2029 (arrêté du 30 décembre 2022) pour une école ou un gymnase, pas pour des bureaux ; suivi tous les 6 ans', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Évaluation des risques du réseau d'eau/.test(r[0])), P = k => clone(S.parc.find(x => x.type === k));
      const e = P('École'); e.annee = 1962; e.verif = {}; const r = R(e), E = b => echeances([b], '2026-12-26').filter(x => /réseau d'eau/.test(x.t)).map(x => x.d).join();
      const ee = E(e), v = verifList(e).find(x => x.id === 'eau'), w = clone(e); w.verif = { eau: '2025-03-01' }; const ew = E(w), bu = P('Bureaux'), g = P('Gymnase'); g.occ = 30;
      const rg = R(g);
      return (r && /1er janvier 2029/.test(r[1]) && /R\. 1321-55-1/.test(r[1]) && /depuis 1995/.test(r[1]) && /5\u00a0µg\/L d'ici 2036/.test(r[1]) && oblKind(r[0]) === 1 && ee === '2029-01-01' && v && v.mo === 72 && ew === '2031-03-01' && !R(bu) && rg && /30 personnes/.test(rg[1]))
        || JSON.stringify([r && r[1].slice(0, 120), ee, v, ew, !!R(bu), rg && rg[1].slice(-160)]);
    });
    t('Plomb des parties communes (CSP L. 1334-8) : CREP pour un immeuble d\'habitation collectif d\'avant 1949, pas pour une maison, une école ou un immeuble de 1950', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Constat de risque d'exposition au plomb/.test(r[0])), P = k => clone(S.parc.find(x => x.type === k));
      const l = P('Logement social'); l.annee = 1930; const r = R(l), l2 = clone(l); l2.annee = 1950; const m = P('Maison individuelle'); m.annee = 1930; const e = P('École'); e.annee = 1930;
      return (r && /12 août 2008/.test(r[1]) && /L\. 1334-8/.test(r[1]) && /pas de durée de validité/.test(r[1]) && oblKind(r[0]) === 1 && !R(l2) && !R(m) && !R(e)) || JSON.stringify([r && r[1].slice(0, 120), !!R(l2), !!R(m), !!R(e)]);
    });
    t('Obligation « fait ou sans objet » : case à cocher dans la fiche, compteur, Plan de travaux, Excel et normB', () => {
      const b = S.parc.find(x => x.type === 'École'), d0 = ui.dossier; ui.dossier = b.dossier; select(b.id, true); drawFiche(); document.getElementById('tb-obl').click();
      const reg = invSplit(investig(b, score(b)))[1], t0 = reg[0][0], box = [...document.querySelectorAll('#fobl input[data-ok]')].find(x => x.dataset.ok === t0);
      if (!box) { ui.dossier = d0; return 'pas de case'; }
      box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true })); const v = b.oblOk && b.oblOk[t0], h = oblHTML(b, score(b));
      const row = oblRows([b]).find(r => r.obligation === t0), n = normB({ nom: 'x', oblOk: { a: '2026-01-02', b: 'hier', c: 3 } });
      drawObl(); const tr = [...document.querySelectorAll('#obl tr')].find(r => r.textContent.includes(t0)), txt = tr ? tr.textContent : '';
      const w = clone(S.parc.find(x => x.type === 'École')); w.verif = {}; const E = () => echeances([w], '2026-12-26').some(x => /réseau d'eau/.test(x.t)); const e1 = E(); w.oblOk = { "Évaluation des risques du réseau d'eau intérieur (légionelles, plomb)": '2026-12-01' }; const e2 = E();
      if (!e1 || e2) return 'échéance eau non retirée : ' + [e1, e2];
      delete b.oblOk[t0]; changed(); ui.dossier = d0;
      return (v === today() && h.includes('fait ou sans objet, noté le ' + frDate(today())) && h.includes(`(${reg.length - 1} sur ${reg.length})`) && /fait ou sans objet, noté le/.test(row.statut) && JSON.stringify(n.oblOk) === '{"a":"2026-01-02"}' && /fait/.test(txt))
        || JSON.stringify([v, h.includes('fait ou sans objet'), row && row.statut, n.oblOk, txt.slice(0, 160)]);
    });
    t('Décret tertiaire : attestation OPERAT, modulation avant le 30 septembre 2027 si l\'objectif 2030 n\'est pas atteint, sanctions', () => {
      const b = clone(S.parc.find(x => x.type === 'Collège')), m = score(b).m, c = dtCalc(b, m), h = dtHTML(b, m), E = echeances([b], '2026-12-26').filter(x => /modulation/.test(x.t)).map(x => x.d).join();
      const g = clone(b); g.conRef = m.con * 3; const cg = dtCalc(g, score(g).m), hg = dtHTML(g, score(g).m), Eg = echeances([g], '2026-12-26').some(x => /modulation/.test(x.t));
      return (c && !c.obj[0].ok && /30 septembre 2027/.test(h) && /7\u00a0500\u00a0€/.test(h) && /1er juillet 2026/.test(h) && E === '2027-09-30' && cg.obj[0].ok && !/dossier technique de modulation/.test(hg) && !Eg)
        || JSON.stringify([c && c.obj[0], E, cg && cg.obj[0], Eg]);
    });
    t('Portes automatiques (arrêté du 21 décembre 1993) : champ des lieux de travail, vérification tous les 6 mois, texte, colonne Excel et normB', () => {
      const P = k => clone(S.parc.find(x => x.type === k)), bu = P('Bureaux'), R = b => invSplit(investig(b, score(b)))[1].find(r => /^Lieu de travail/.test(r[0]))[1];
      bu.porte = ''; const t0 = R(bu), v0 = verifList(bu).some(v => v.id === 'porte'); bu.porte = 'oui'; const t1 = R(bu), v1 = verifList(bu).find(v => v.id === 'porte'); bu.porte = 'non'; const t2 = R(bu);
      const l = P('Logement social'); l.porte = 'oui'; const vl = verifList(l).some(v => v.id === 'porte'), n = normB({ nom: 'x', porte: 'peut-être' });
      const s = S.parc.find(x => x.type === 'Bureaux'), d0 = ui.dossier; ui.dossier = s.dossier; select(s.id, true); drawFiche(); const sel = document.querySelector('#fid select[data-f="porte"]'); ui.dossier = d0;
      return (/Équipements et données réglementaires/.test(t0) && !v0 && /livret d'entretien/.test(t1) && v1 && v1.mo === 6 && !/portails automatiques/.test(t2) && !vl && n.porte === '' && !!sel && BAT_COLS.some(c => c[0] === 'portes_auto' && c[1] === 'porte'))
        || JSON.stringify([t0.slice(-200), v0, !!v1, t2.slice(-200), vl, n.porte, !!sel]);
    });
    t('Date de vérification des textes réglementaires (REG_DATE) : au format ISO, pas dans le futur, affichée dans Méthode', () => {
      const ok = /^\d{4}-\d{2}-\d{2}$/.test(REG_DATE) && REG_DATE <= today(), m = document.getElementById('explain'), txt = m ? m.innerHTML : '';
      return (ok && txt.includes('Textes vérifiés au ' + frDate(REG_DATE))) || JSON.stringify([REG_DATE, !!m, ok]);
    });
    t('Méthode : recherche dans les textes pris en compte (sans accents, plusieurs mots, compteur annoncé, liste dépliée à la saisie)', () => {
      const sv = ui.regq; ui.regq = ''; drawExplain(); const q = $('regq'), R = q && [...$('regtab').tBodies[0].rows];
      if (!q) return 'pas de champ de recherche';
      const go = v => { q.value = v; q.dispatchEvent(new Event('input')); return R.filter(r => !r.hidden).map(r => r.cells[0].textContent) };
      $('regd').open = false; const a = go('debroussaillement'), op = $('regd').open, b = go('code forestier feux'), c = go('xyzw'), n = $('regn').textContent, d = go('');
      const ok = op && a.length === 1 && /Feux de forêt/.test(a[0]) && b.length === 1 && c.length === 0 && /Aucun sujet/.test(n) && d.length === R.length && $('regn').textContent === R.length + ' sujets' && $('regn').getAttribute('role') === 'status';
      ui.regq = sv; drawExplain();
      return ok || JSON.stringify([a, b, c.length, n, d.length, R.length]);
    });
    t('Assurance dommages-ouvrage (code des assurances L. 242-1) : obligatoire pour un logement, dispense pour un maître d\'ouvrage public hors habitation', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Assurance dommages-ouvrage/.test(r[0])), has = b => S.config.travaux.some(t => ['t2', 't3', 't4', 't5', 't11'].includes(t.id) && trig(t, meas(b), b));
      const h = S.parc.find(b => has(b) && ['soc', 'copro', 'part'].includes(ownOf(b.type))), p = S.parc.find(b => has(b) && ownOf(b.type) === 'pub'), n = S.parc.find(b => !has(b));
      const rh = h && R(h), rp = p && R(p);
      return (rh && /doit souscrire/.test(rh[1]) && /L\. 243-2/.test(rh[1]) && oblKind(rh[0]) === 0 && rp && /dispensé/.test(rp[1]) && !/doit souscrire/.test(rp[1]) && (!n || !R(n))) || JSON.stringify([!!h, !!rh, !!p, !!rp, n && !!R(n)]);
    });
    t('DPE réel au chauffage électrique : attestation gratuite de nouvelle étiquette (ADEME), pas pour un DPE estimé, au gaz ou d\'avant juillet 2021', () => {
      const m0 = meas(S.parc[0]), b = S.parc[0];
      const e = dpeAtt(b, { ...m0, dpe: 4, en: 'elec' }), p = dpeAtt(b, { ...m0, dpe: 4, en: 'pac' }), g = dpeAtt(b, { ...m0, dpe: 4, en: 'gaz' }), x = dpeAtt(b, { ...m0, dpe: null, en: 'elec' }), o = dpeAtt({ ...b, dpeD: '2020-05-01' }, { ...m0, dpe: 4, en: 'elec' });
      return (/Observatoire DPE-Audit/.test(e) && /1,7/.test(e) && /1er janvier 2027/.test(e) && p && !g && !x && !o) || JSON.stringify([e, !!p, g, x, o]);
    });
    t('Bornes de recharge : norme EN ISO 15118-20 pour les points installés à partir du 1er janvier 2027', () => {
      const b = { ...S.parc.find(x => !HAB_T.test(x.type || '')), npl: 40 }, r = invSplit(investig(b, score(b)))[1].find(x => /^Bornes de recharge/.test(x[0]));
      return (r && /EN ISO 15118-20/.test(r[1]) && /IRVE/.test(r[1])) || JSON.stringify(r);
    });
    t('Désenfumage d\'un ERP : champ, vérification chaque année (DF 10), import Excel', () => {
      const e = clone(S.parc.find(x => x.type === 'École')), bu = clone(S.parc.find(x => x.type === 'Bureaux'));
      const v0 = verifList(e).some(v => v.id === 'dsf'); e.dsf = 'oui'; const v1 = verifList(e).find(v => v.id === 'dsf'); e.dsf = 'non'; const v2 = verifList(e).some(v => v.id === 'dsf');
      bu.dsf = 'oui'; const vb = verifList(bu).some(v => v.id === 'dsf'), n = normB({ nom: 'x', dsf: 'bof' }), n2 = normB({ nom: 'y', dsf: 'oui' });
      return (!v0 && v1 && v1.mo === 12 && /DF 10/.test(v1.ref) && !v2 && !vb && n.dsf === '' && n2.dsf === 'oui' && BAT_COLS.some(([h, k]) => h === 'desenfumage' && k === 'dsf') && vKey('Vérification du désenfumage') === 'dsf') || JSON.stringify([v0, v1, v2, vb, n.dsf, n2.dsf]);
    });
    t('Système de sécurité incendie d\'un ERP : champ, vérification tous les 3 ans en catégorie A ou B (MS 73), normalisation', () => {
      const e = clone(S.parc.find(x => x.type === 'École')), bu = clone(S.parc.find(x => x.type === 'Bureaux'));
      const v0 = verifList(e).some(v => v.id === 'ssi'); e.ssi = 'ab'; const v1 = verifList(e).find(v => v.id === 'ssi'); e.ssi = 'autre'; const v2 = verifList(e).some(v => v.id === 'ssi');
      bu.ssi = 'ab'; const vb = verifList(bu).some(v => v.id === 'ssi'), n = normB({ nom: 'x', ssi: 'peut-être' }), n2 = normB({ nom: 'y', ssi: 'ab' });
      return (!v0 && v1 && v1.mo === 36 && /MS 73/.test(v1.ref) && !v2 && !vb && n.ssi === '' && n2.ssi === 'ab' && BAT_COLS.some(([h, k]) => h === 'securite_incendie' && k === 'ssi') && vKey('Vérification du système de sécurité incendie (catégorie A ou B)') === 'ssi') || JSON.stringify([v0, v1, v2, vb, n.ssi, n2.ssi]);
    });
    t('Éclairage nocturne (arrêté du 27 décembre 2018) : obligation en continu pour un bâtiment non résidentiel, point de check-list du vol de nuit', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Éclairage nocturne/.test(r[0])), mr = S.parc.find(x => x.type === 'Mairie'), lg = S.parc.find(x => HAB_T.test(x.type || '')), r = mr && R(mr);
      return (r && /27 décembre 2018/.test(r[1]) && /1\u00a0heure après/.test(r[1]) && oblKind(r[0]) === 1 && (!lg || !R(lg)) && MOP.some(x => x[3].some(g => g[1].some(([k]) => k === 'nuit')))) || JSON.stringify([!!r, lg && !!R(lg)]);
    });
    t('Vagues de chaleur (circulaire du 27 mai 2026) : investigation technique pour une école, pas pour une mairie', () => {
      const R = b => investig(b, score(b)).find(r => /^Exposition à la chaleur/.test(r[0])), e = S.parc.find(x => x.type === 'École'), mr = S.parc.find(x => x.type === 'Mairie');
      const r = e && R(e);
      return (r && /27 mai 2026/.test(r[1]) && invSplit([r])[0].length === 1 && (!mr || !R(mr))) || JSON.stringify([!!r, mr && !!R(mr)]);
    });
    t('Débroussaillement obligatoire (code forestier L. 131-10) : seulement si Géorisques signale un risque de feux de forêt', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Débroussaillement obligatoire/.test(r[0])), b0 = S.parc[0];
      const site = p => ({ commune: 'Montvallon', nat: [{ k: 'feuForet', lab: 'Feux de forêt', pres: p, adr: '', com: 'Risque Existant' }], tech: [] });
      const y = R({ ...b0, site: site(true) }), n = R({ ...b0, site: site(false) }), z = R({ ...b0, site: null });
      const h = S.parc.find(x => /logement/i.test(x.type || '')), V = p => (invSplit(investig({ ...h, site: site(p) }, score(h)))[1].find(r => /^Diagnostics à fournir/.test(r[0])) || [])[1] || '';
      return (y && /L\. 131-10/.test(y[1]) && /50\u00a0m/.test(y[1]) && /à Montvallon/.test(y[1]) && oblKind(y[0]) === 1 && !n && !z && /attestation de débroussaillement/.test(V(true)) && !/débroussaillement/.test(V(false))) || JSON.stringify([!!y, !!n, !!z, V(true).slice(-200)]);
    });
    t('Frais de chauffage individualisés (CCH L. 174-2) : logement collectif hors électricité, pas maison ni bureaux', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Frais de chauffage individualisés/.test(r[0]));
      const c = S.parc.find(b => /logement social/i.test(b.type || '') && b.en !== 'elec'), m = S.parc.find(b => /maison/i.test(b.type || '')), o = S.parc.find(b => /bureaux/i.test(b.type || ''));
      const r = c && R(c), e = c && R({ ...c, en: 'elec' });
      return (MOP.some(x => x[3].some(g => g[1].some(([k]) => k === 'repart'))) && r && /Depuis le 1er janvier 2027/.test(r[1]) && /R\. 174-1/.test(r[1]) && /1\u00a0500\u00a0€/.test(r[1]) && oblKind(r[0]) === 1 && !e && (!m || !R(m)) && (!o || !R(o))) || JSON.stringify([!!c, !!r, !!e, m && !!R(m), o && !!R(o)]);
    });
    t('Frais de chauffage individualisés : la marque « fait » notée sous l\'ancien titre est gardée', () => {
      const b = normB({ ...clone(S.parc[0]), oblOk: { 'Frais de chauffage individualisés : appareils relevables à distance au 1er janvier 2027': '2026-12-20' } });
      return b.oblOk['Frais de chauffage individualisés : appareils relevables à distance'] === '2026-12-20' || JSON.stringify(b.oblOk);
    });
    t('Accords : aucun pluriel fautif dans les obligations, investigations et financements du parc', () => {
      const X = S.parc.flatMap(b => { const s = score(b); return [...investig(b, s), ...finList(b, s.m, simulate(b, recoT(b, s.m).map(t => t.id)), 120000)].map(r => r[0] + ' ' + r[1]) });
      const bad = X.map(x => (x.match(/[^ ]* ?(travauxs|\blots des\b|\bdess\b|\bauxs\b|\b1 [a-zé]+s préconisés).{0,30}/) || [])[0]).filter(Boolean);
      return !bad.length || JSON.stringify(bad.slice(0, 3));
    });
    t('FCTVA (loi de finances 2027, art. 107) : deux taux pour un bâtiment public, montant d\'après les travaux simulés, rien pour une maison', () => {
      const e = S.parc.find(b => b.type === 'École'), h = S.parc.find(b => b.type === 'Maison individuelle'), F = (b, c) => finList(b, meas(b), c ? meas(b) : null, c).find(x => /^FCTVA/.test(x[0]));
      const a = F(e, 0), c = F(e, 100000);
      return (a && /16,404/.test(a[1]) && /11,404/.test(a[1]) && !/Travaux simulés/.test(a[1]) && /11.400 € à 16.400 €/.test(c[1]) && !F(h, 100000)) || JSON.stringify([a && a[1], c && c[1], !!F(h, 1)]);
    });
    t('Plan pluriannuel : première année proposée = année en cours jusqu\'au 15 avril, la suivante après', () => ppiAn0('2027-01-01') === 2027 && ppiAn0('2027-04-15') === 2027 && ppiAn0('2027-04-16') === 2028 && ppiAn0('2026-12-31') === 2027);
    t('DT-DICT (code de l\'environnement R. 554-21) : avec une reprise en sous-œuvre, un drainage ou une étude géotechnique préconisés, pas sans', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Déclaration de projet de travaux/.test(r[0])), has = b => S.config.travaux.some(t => ['t2', 't6', 't12'].includes(t.id) && trig(t, meas(b), b));
      const w = S.parc.find(has), o = S.parc.find(b => !has(b)), r = w && R(w);
      return (r && /R\. 554-21/.test(r[1]) && /DICT/.test(r[1]) && /R\. 554-27/.test(r[1]) && oblKind(r[0]) === 0 && (!o || !R(o))) || JSON.stringify([!!w, !!r, !!o, o && !!R(o)]);
    });
    t('Déclaration préalable (code de l\'urbanisme R. 421-17) : avec une isolation par l\'extérieur préconisée, pas sans', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Déclaration préalable/.test(r[0])), has = b => S.config.travaux.some(t => ['t4', 't11'].includes(t.id) && trig(t, meas(b), b));
      const w = S.parc.find(has), o = S.parc.find(b => !has(b)), r = w && R(w);
      return (r && /R\. 421-17/.test(r[1]) && /Bâtiments de France/.test(r[1]) && oblKind(r[0]) === 0 && (!o || !R(o))) || JSON.stringify([!!w, !!r, !!o, o && !!R(o)]);
    });
    t('Coordination SPS (code du travail L. 4532-2) : à partir de deux lots de travaux, pas avec un seul ; texte propre à la maison', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Coordination sécurité/.test(r[0])), n = b => S.config.travaux.filter(t => !['t9', 't12'].includes(t.id) && trig(t, meas(b), b)).length;
      const w = S.parc.find(b => n(b) >= 2 && !/maison/i.test(b.type)), o = S.parc.find(b => n(b) < 2), h = S.parc.find(b => n(b) >= 2 && /maison/i.test(b.type));
      const r = w && R(w);
      return (r && /L\. 4532-2/.test(r[1]) && /DIUO/.test(r[1]) && /L\. 4531-2/.test(r[1]) && oblKind(r[0]) === 0 && (!o || !R(o)) && (!h || /L\. 4532-7/.test(R(h)[1]))) || JSON.stringify([!!w, !!r, !!o, o && !!R(o), !!h]);
    });
    t('Espèces protégées (L. 411-1) : obligation avant travaux de façade ou de toiture, absente sans ces travaux ; case de la check-list du vol', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Espèces protégées/.test(r[0]));
      const ids = ['t2', 't3', 't4', 't5', 't11'], w = S.parc.find(b => S.config.travaux.some(t => ids.includes(t.id) && trig(t, meas(b), b))), wo = S.parc.find(b => !S.config.travaux.some(t => ids.includes(t.id) && trig(t, meas(b), b)));
      const r = w && R(w);
      return (r && /L\. 411-1/.test(r[1]) && /29 octobre 2009/.test(r[1]) && oblKind(r[0]) === 0 && (!wo || !R(wo)) && MOP.some(x => x[3].some(g => g[1].some(([k]) => k === 'nids')))) || JSON.stringify([!!w, !!r, !!wo, wo && !!R(wo)]);
    });
    t('Chauffage au-dessus de 19 °C (code de l\'énergie R. 241-26) : rappel et économie estimée ; rien sous 19,5 °C ni pour une crèche', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Température de chauffage/.test(r[0])), P = k => clone(S.parc.find(x => x.type === k));
      const md = P('Médiathèque'); md.temp = 21; const r = R(md); const f = factOf(md, meas(md)); const lo = clone(md); lo.temp = 19.4; const c = P('Crèche'); c.temp = 22;
      return (r && /R\. 241-26/.test(r[1]) && /R\. 241-30/.test(r[1]) && /21,0/.test(r[1]) && (f == null || /de l'ordre de/.test(r[1])) && oblKind(r[0]) === 1 && !R(lo) && !R(c) && sob19(md).t === 21 && (f == null || Math.abs(sob19(md).eco - f * .14) < 1) && !sob19(c) && S.parc.some(b => sob19(b)) && (ui.dossier = S.parc.find(b => sob19(b)).dossier, drawTodo(), /Chauffer à 19/.test($('todo').textContent))) || JSON.stringify([!!r, r && r[1].slice(0, 120), !!R(lo), !!R(c)]);
    });
    t('Obligations faites ou sans objet en bas de leur section : tableau du dossier (partout) et fiche du bâtiment', () => {
      const B = inDos(), L = oblParc(B).filter(x => oblKind(x[0]) === 1), [t, bs] = L[0], sv = bs.map(b => clone(b.oblOk || {}));
      bs.forEach(b => { b.oblOk = Object.assign({}, b.oblOk, { [t]: '2026-12-26' }); }); drawObl();
      const tb = [...document.querySelectorAll('#obl table')].find(x => [...x.querySelectorAll('td.th1 b')].some(e => e.textContent === t)), rows = tb ? [...tb.querySelectorAll('tbody tr')] : [];
      const last = rows.length ? rows[rows.length - 1].querySelector('td.th1 b').textContent : '';
      bs.forEach((b, i) => { b.oblOk = sv[i]; }); drawObl();
      const b0 = bs[0], sv0 = clone(b0.oblOk || {}); b0.oblOk = { [t]: '2026-12-26' }; const box = document.createElement('div'); box.innerHTML = oblHTML(b0, score(b0));
      const grp = [...box.querySelectorAll('ul.tlist')].find(u => [...u.querySelectorAll('summary b')].some(e => e.textContent === t)), its = grp ? [...grp.querySelectorAll('summary b')].map(e => e.textContent) : []; b0.oblOk = sv0;
      return (L.length > 1 && last === t && /Fait ou sans objet partout/.test(rows[rows.length - 1].textContent) && its.length > 1 && its[its.length - 1] === t) || JSON.stringify([L.length, t, last, its]);
    });
    t('Projet de loi logement (nouvelle lecture du 16/12/2026) : dérogations de 3 ans (bailleur) et 5 ans (copropriété) dans Méthode et le rapport', () => {
      const src = [...document.scripts].map(x => x.textContent).join(' '), n = (src.match(/au plus tard le 1er janvier 2033\), 5 ans si c'est la copropriété \(1er janvier 2035\)/g) || []).length;
      return (n === 2 && !/3 ans pour une maison/.test(src)) || String(n);
    });
    t('Diagnostic structurel (CCH L. 126-6-1) : immeuble collectif de plus de 15 ans, pas une maison, un bâtiment public ni un immeuble récent', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Diagnostic structurel/.test(r[0])), P = k => clone(S.parc.find(x => x.type === k));
      const l = P('Logement social'), r = R(l), n = clone(l); n.annee = new Date().getFullYear() - 5;
      return (r && /L\. 126-6-1/.test(r[1]) && /2025-814/.test(r[1]) && oblKind(r[0]) === 1 && !R(n) && !R(P('Maison individuelle')) && !R(P('Mairie'))) || JSON.stringify([!!r, !!R(n), r && oblKind(r[0])]);
    });
    t('Infiltrations : bois à inspecter, déclaration de la mérule et des termites en mairie (CCH L. 126-4, L. 126-5)', () => {
      const b = S.parc.find(x => score(x).m.inf > 0), r = b && investig(b, score(b)).find(x => /^Mesures d'humidité/.test(x[0]));
      return (r && /mérule/.test(r[1]) && /L\. 126-5/.test(r[1])) || JSON.stringify([!!b, r && r[1].slice(0, 80)]);
    });
    t('Paratonnerre ancien : conseil hors obligations, champ proposé avant 1987, check-list du vol, normalisation', () => {
      const b = clone(S.parc.find(x => num(x.annee) < 1987)), R = x => invSplit(investig(x, score(x)));
      b.parat = 'ancien'; const [inv, reg] = R(b), it = inv.find(r => /^Paratonnerre ancien/.test(r[0]));
      const b2 = clone(b); b2.parat = 'recent'; const none = !R(b2)[0].some(r => /^Paratonnerre/.test(r[0]));
      const n = clone(b); n.parat = 'peut-être'; normB(n);
      const ok = it && /11 octobre 1983/.test(it[1]) && /Andra/.test(it[1]) && !reg.some(r => /Paratonnerre/.test(r[0])) && none && n.parat === '' && MOP.some(m => m[3].some(g => g[1].some(([k]) => k === 'parat'))) && BAT_COLS.some(([h, k]) => h === 'paratonnerre' && k === 'parat');
      return ok || JSON.stringify([!!it, none, n.parat]);
    });
    t('Aire de jeux (décret n° 96-1136) : crèche et école concernées, pas le collège ni le gymnase', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Aire de jeux/.test(r[0])), P = k => clone(S.parc.find(x => x.type === k));
      const c = R(P('Crèche')), e = R(P('École'));
      return (c && e && /96-1136/.test(c[1]) && oblKind(c[0]) === 1 && !R(P('Collège')) && !R(P('Gymnase'))) || JSON.stringify([!!c, !!e, c && oblKind(c[0])]);
    });
    t('Piscine (CSP L. 1332-1) : obligation pour un type « Piscine municipale » ou « Centre aquatique », pas pour un gymnase', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Piscine/.test(r[0])), g = clone(S.parc.find(x => x.type === 'Gymnase'));
      const p = clone(g); p.type = 'Piscine municipale'; const c = clone(g); c.type = 'Centre aquatique'; const r = R(p);
      return (r && /L\. 1332-1/.test(r[1]) && /19 décembre 2025/.test(r[1]) && /1er janvier 2027/.test(r[1]) && oblKind(r[0]) === 1 && R(c) && !R(g)) || JSON.stringify([!!r, !!R(c), !!R(g)]);
    });
    t('Équipements sportifs (code du sport R. 322-19 à R. 322-26) : obligation pour un gymnase, pas pour une école ni des bureaux', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Équipements sportifs/.test(r[0])), P = k => clone(S.parc.find(x => x.type === k));
      const g = R(P('Gymnase'));
      return (g && /R\. 322-19/.test(g[1]) && /NF S52-409/.test(g[1]) && oblKind(g[0]) === 1 && !R(P('École')) && !R(P('Bureaux'))) || JSON.stringify([g && g[1].slice(0, 100)]);
    });
    t('Copropriété : fonds de travaux (5 % du budget, 2,5 % du plan pluriannuel), obligation en continu ; pas avant 10 ans ni hors copropriété', () => {
      const c = clone(S.parc.find(x => x.type === 'Logement social')); c.type = 'Copropriété'; c.annee = 1962; const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Fonds de travaux/.test(r[0]));
      const r = R(c), y = clone(c); y.annee = +today().slice(0, 4) - 5; const ry = R(y), l = clone(c); l.type = 'Logement social';
      const tot = ppiItems([c]).reduce((a, x) => a + x.c, 0);
      return (r && /14-2-1/.test(r[1]) && /5\u00a0% du budget prévisionnel/.test(r[1]) && (tot > 0 ? r[1].includes(eurR(tot * 0.025)) : true) && oblKind(r[0]) === 1 && !ry && !R(l)) || JSON.stringify([r && r[1], !!ry, !!R(l)]);
    });
    t('Ravalement ou réfection de toiture : isolation obligatoire (L. 173-1), dispense de façade après 2001, pas pour un gymnase ni sans travaux de façade ou de toiture', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /^Ravalement/.test(r[0])), P = k => S.parc.find(x => x.type === k);
      const e = clone(P('École')), r = R(e), n = clone(e); n.annee = 2005; const rn = R(n), g = clone(e); g.type = 'Gymnase'; const ok = clone(P('Médiathèque'));
      const pa = clone(e); pa.adresse = '12 rue de Rivoli, 75004 Paris'; const rp = R(pa);
      if (!/à vérifier en mairie/.test(r[1]) || !/L\. 126-1 à L\. 126-6/.test(r[1]) || !/la commune fait partie de celles/.test(rp[1])) return JSON.stringify([r[1].slice(-300), rp[1].slice(-300)]);
      return (r && /L\. 173-1/.test(r[1]) && /R\. 173-4 à R\. 173-7/.test(r[1]) && /10\u00a0ans/.test(r[1]) && oblKind(r[0]) === 0 && !/après 2001/.test(r[1]) && rn && /construit après 2001/.test(rn[1]) && !R(g) && !R(ok)) || JSON.stringify([r && r[1], rn && rn[1], !!R(g), !!R(ok)]);
    });
    t('Excel : onglet Verifications (libellé ou code reconnu, dates intégrées à la fiche)', () => {
      const k1 = vKey('Contrôle de la chaufferie par un organisme accrédité'), k2 = vKey('  vérification des EXTINCTEURS '), k3 = vKey('ext'), k4 = vKey('Contrôle des ascenseurs');
      const b = S.parc.find(x => x.type === 'Bureaux'), old = clone(b.verif || {});
      IMP = { types: [], upd: [], add: [], des: {}, his: [], fai: [], ver: [[b.id, 'ext', '2026-09-12'], [b.id, 'exo', '2026-11-30']] }; applyImport();
      const got = JSON.stringify([b.verif.ext, b.verif.exo]); b.verif = old;
      return (k1 === 'chau' && k2 === 'ext' && k3 === 'ext' && k4 === null && VER_H.join() === 'ref_batiment,verification,derniere_visite' && got === '["2026-09-12","2026-11-30"]') || JSON.stringify([k1, k2, k3, k4, got]);
    });
    t('Validité du DPE : 10 ans, DPE de 2013-2017 jusqu\'au 31/12/2022, de 2018 au 30/06/2021 jusqu\'au 31/12/2024 ; échéance, DPE à refaire, saisie de la date', () => {
      const b0 = clone(S.parc.find(x => x.type === 'Mairie')), V = (d, e = 'C') => { const c = clone(b0); c.dpe = e; c.dpeD = d; return dpeVal(c, '2026-12-26') };
      const a = V('2016-06-01'), c = V('2020-01-15'), d = V('2021-07-01'), e = V('2023-04-02'), z = V('2023-04-02', ''), q = V('');
      const f = clone(b0); f.dpe = 'D'; f.dpeD = '2023-04-02'; const E = echeances([f], '2026-12-26').find(x => x.t === 'Fin de validité du DPE'), inv = investig(f, score(f)).find(r => /^Affichage du DPE/.test(r[0]));
      const n = normB({ nom: 'x', type: 'Mairie', dpe: 'C', dpeD: '02/04/2023' }), n2 = normB({ nom: 'x', type: 'Mairie', dpe: 'C', dpeD: '2023-04-02' });
      const b = S.parc.find(x => x.type === 'Mairie'), old = [b.dpe, b.dpeD]; b.dpe = 'D'; b.dpeD = ''; select(b.id, true); drawFiche();
      const inp = document.querySelector('input[data-f="dpeD"]'); let ok1 = null, ok2 = null;
      if (inp) { inp.value = '2022-05-04'; inp.dispatchEvent(new Event('change', { bubbles: true })); ok1 = b.dpeD; inp.value = '2099-01-01'; inp.dispatchEvent(new Event('change', { bubbles: true })); ok2 = b.dpeD }
      b.dpe = old[0]; b.dpeD = old[1];
      return (a.fin === '2022-12-31' && a.exp && c.fin === '2024-12-31' && c.exp && d.fin === '2031-07-01' && !d.exp && e.fin === '2033-04-02' && z === null && q === null
        && E && E.d === '2033-04-02' && /affichage à l'accueil/.test(E.txt) && inv && /valable jusqu'au 02\/04\/2033/.test(inv[1])
        && n.dpeD === '' && n2.dpeD === '2023-04-02' && BAT_COLS.some(c => c[0] === 'date_dpe' && c[1] === 'dpeD') && ok1 === '2022-05-04' && ok2 === '2022-05-04')
        || JSON.stringify([a, c, d, e, z, q, E, inv && inv[1].slice(-200), n.dpeD, n2.dpeD, ok1, ok2, !!inp]);
    });
    t('Chauffage au fioul ou au charbon : chaudière neuve interdite depuis le 1er juillet 2022 (obligation au moment des travaux) ; rien au gaz ni au propane', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /Chaudière au fioul/.test(r[0]));
      const m = S.parc.find(x => x.en === 'fioul'), g = clone(m); g.en = 'gaz'; const p = clone(m); p.en = 'gpl'; const c = clone(m); c.en = 'charbon';
      const a = R(m), d = R(c);
      return (a && /2022-8/.test(a[1]) && /300\u00a0gCO₂e/.test(a[1]) && /entretenue et réparée/.test(a[1]) && d && /au charbon :/.test(d[1]) && !R(g) && !R(p) && oblKind(a[0]) === 0) || JSON.stringify([a, d && d[1], !!R(g), !!R(p)]);
    });
    t('Plan pluriannuel : notes selon les propriétaires du dossier (collectivité, bailleur social ; copropriété seulement s\'il y en a une)', () => {
      drawPPI(); const h = $('ppi') ? $('ppi').innerHTML : '';
      const B = inDos(), c = B.find(x => x.type === 'Résidence Les Peupliers' || x.nom === 'Résidence Les Peupliers'), keep = c && c.type;
      let h2 = ''; if (c) { c.type = 'Copropriété'; drawPPI(); h2 = $('ppi').innerHTML; c.type = keep; drawPPI(); }
      return (!$('ppi') || (/Collectivité : ce plan prépare/.test(h) && /Bailleur social : ce plan/.test(h) && !/PPPT/.test(h) && (!c || /PPPT/.test(h2)))) || JSON.stringify([/Collectivité/.test(h), /Bailleur/.test(h), /PPPT/.test(h), /PPPT/.test(h2)]);
    });
    t('Affichage du DPE : ERP public de plus de 250 m² (classe saisie ou diagnostic à faire) ; rien sous 250 m², pour des bureaux ni un logement', () => {
      const R = b => invSplit(investig(b, score(b)))[1].find(r => /Affichage du DPE/.test(r[0]));
      const m = clone(S.parc.find(x => x.type === 'Mairie')); m.surf = 1200; m.dpe = 'D'; const n = clone(m); n.dpe = ''; const p = clone(m); p.surf = 200;
      const o = clone(S.parc.find(x => x.type === 'Bureaux')); o.surf = 2000; const l = S.parc.find(x => x.type === 'Logement social');
      const a = R(m), c = R(n);
      return (a && /L\. 126-30/.test(a[1]) && /Classe D saisie/.test(a[1]) && c && /faire réaliser le diagnostic/.test(c[1]) && !R(p) && !R(o) && !R(l) && oblKind(a[0]) === 1) || JSON.stringify([a && a[1], c && c[1], !!R(p), !!R(o)]);
    });
    t('Échéances réglementaires du dossier : dates à venir triées (OPERAT, décence, BACS 2030, objectif tertiaire), déjà en vigueur, agenda .ics', () => {
      const B = inDos(), G = echGroups(B), d = G.map(g => g.d), sorted = d.every((x, i) => !i || d[i - 1] <= x);
      const ti = B.find(x => x.nom === 'Groupe scolaire des Tilleuls'), bacs30 = G.find(g => /décret BACS/.test(g.t)), opr = G.find(g => /OPERAT/.test(g.t));
      const past = echeances(B, '2031-01-01').every(x => x.d > '2031-01-01');
      drawEch(); const h = $('ech') ? $('ech').innerHTML : '';
      const ics = icsCal('Test', G.map(g => ({ uid: 'u-' + g.d, d: g.d, sum: g.t, desc: 'x' })));
      return (G.length >= 3 && sorted && d.every(x => x > today()) && bacs30 && bacs30.d === '2030-01-01' && bacs30.L.some(x => x.b === ti) && opr && /-09-30$/.test(opr.d) && past
        && (!$('ech') || (/Échéances réglementaires du dossier/.test(h) && /Déjà en vigueur/.test(h) && /echics/.test(h))) && (ics.match(/BEGIN:VEVENT/g) || []).length === G.length && /DTSTART;VALUE=DATE:20300101/.test(ics))
        || JSON.stringify([G.map(g => [g.d, g.t, g.L.length]), sorted, past]);
    });
    t('Investigations : techniques et obligations réglementaires présentées séparément', () => {
      const b = S.parc.find(x => x.nom === 'Groupe scolaire des Tilleuls') || S.parc[0], L = investig(b, score(b)), [tec, reg] = invSplit(L), h = invHTML(b, score(b)) + oblHTML(b, score(b)) + echHTML(b);
      const ok = tec.length + reg.length === L.length && reg.some(x => /amiante/.test(x[0])) && tec.some(x => /Carottage|fissure/.test(x[0])) && !tec.some(x => /amiante|Autorisation de travaux/.test(x[0]))
        && /Investigations techniques \(\d+\)/.test(h) && /Obligations réglementaires à vérifier \(\d+\)/.test(h) && /Avant ou pendant les travaux/.test(h) && /En continu/.test(h) && (h.match(/<details class="inv"/g) || []).length === L.length && /href="#docband"/.test(h) && DOCCAT.includes('Vérification ou attestation d\'entretien') && DOCCAT.some(c => /dommages-ouvrage/.test(c)) && /<h3>Échéances/.test(h) && /01\/01\/2030/.test(h) && /id="echb"/.test(h);
      return ok || JSON.stringify([tec.map(x => x[0]), reg.map(x => x[0])]);
    });
    t('Obligations du dossier : un bâtiment cité ouvre sa fiche sur l\'onglet Obligations, obligation dépliée et mise en évidence', () => {
      if (!$('obl') || inDos().length < 2) return true;
      const sv = [ui.sel, ui.tab, ui.page]; drawObl(); const tr = document.querySelector('#obl tr[data-t]'), bt = tr && tr.querySelector('[data-obl]');
      if (!bt) return 'aucun bâtiment cité';
      bt.click(); const d = [...document.querySelectorAll('#tp-obl details.inv')].find(x => x.querySelector('summary b').textContent === tr.dataset.t);
      const ok = ui.sel === bt.dataset.obl && ui.tab === 'obl' && d && d.open && d.classList.contains('hl') && document.activeElement === d.querySelector('summary');
      ui.tab = sv[1]; select(sv[0]); showPage(sv[2]);
      return ok || JSON.stringify([ui.sel, bt.dataset.obl, ui.tab, !!d, d && d.open]);
    });
    t('Échéances du dossier : un bâtiment cité ouvre sa fiche sur l\'onglet Obligations, échéance mise en évidence', () => {
      if (!$('ech') || inDos().length < 2) return true;
      const sv = [ui.sel, ui.tab, ui.page]; drawEch(); const tr = document.querySelector('#ech tr[data-t]'), bt = tr && tr.querySelector('[data-ech]');
      if (!bt) return 'aucune échéance';
      bt.click(); const li = [...document.querySelectorAll('#tp-obl li[data-et]')].find(x => x.dataset.et === tr.dataset.t);
      const ok = ui.sel === bt.dataset.ech && ui.tab === 'obl' && li && li.classList.contains('hl') && document.activeElement === li;
      ui.tab = sv[1]; select(sv[0]); showPage(sv[2]);
      return ok || JSON.stringify([ui.sel, bt.dataset.ech, ui.tab, !!li]);
    });
    t('Obligations du dossier : « Marquer fait ou sans objet » pour tous les bâtiments, en deux temps (confirmation)', () => {
      if (!$('obl') || inDos().length < 2) return true;
      const sv = inDos().map(b => [b, JSON.stringify(b.oblOk || {})]); drawObl();
      const bt = document.querySelector('#obl [data-okall]'); if (!bt) return 'pas de bouton';
      const t = bt.closest('tr').dataset.t, n = +bt.dataset.okall, has = b => invSplit(investig(b, score(b)))[1].some(r => r[0] === t);
      bt.click(); const c1 = /Confirmer pour \d+ bâtiments/.test(bt.textContent) && inDos().filter(b => oblOkOf(b)[t]).length === inDos().filter(b => has(b)).length - n;
      bt.click(); const c2 = inDos().filter(has).every(b => oblOkOf(b)[t] === today());
      sv.forEach(([b, j]) => b.oblOk = JSON.parse(j)); drawObl();
      return (c1 && c2) || JSON.stringify([t, n, c1, c2]);
    });
    t('Obligations du dossier : rubriques repliables (fermées sur téléphone, ouvertes sur ordinateur), état gardé au redessin', () => {
      if (!$('obl') || inDos().length < 2) return true;
      const sv = ui.oblSec; drawObl(); const D = () => [...document.querySelectorAll('#obl details.oblsec')], d0 = D(), big = matchMedia('(min-width:901px)').matches;
      const init = d0.length > 0 && d0.every(d => d.open === big && d.querySelector('summary h3'));
      d0[0].open = !d0[0].open; d0[0].dispatchEvent(new Event('toggle')); drawObl(); const kept = D()[0].open === !big && D().slice(1).every(d => d.open === big);
      ui.oblSec = sv; drawObl();
      return (init && kept) || JSON.stringify([d0.length, big, init, kept]);
    });
    t('Obligations réglementaires du dossier : chaque obligation avec ses bâtiments, classées par moment (travaux, en continu, vente) puis la plus fréquente en tête', () => {
      const B = inDos(), L = oblParc(B);
      if (B.length < 2) return 'dossier de démonstration trop petit';
      const tot = B.reduce((a, b) => a + invSplit(investig(b, score(b)))[1].length, 0), n = L.reduce((a, x) => a + x[1].length, 0);
      drawObl(); const h = $('obl') ? $('obl').innerHTML : '';
      const ord = L.every((x, i) => i === 0 || oblKind(L[i - 1][0]) < oblKind(x[0]) || (oblKind(L[i - 1][0]) === oblKind(x[0]) && L[i - 1][1].length >= x[1].length));
      const k = [oblKind("Repérage de l'amiante avant travaux (norme NF X 46-020)"), oblKind('Dossier technique amiante (DTA) à tenir à jour'), oblKind('État des risques à remettre en cas de vente ou de location'), oblKind('Audit énergétique en cas de vente'), oblKind('Registre public d\'accessibilité')].join();
      return (L.length > 0 && n === tot && ord && k === '0,1,2,2,1' && (!$('obl') || /Obligations réglementaires du dossier/.test(h) && /data-obl=/.test(h) && /<h3[^>]*>Avant ou pendant les travaux \(\d+\)<\/h3>/.test(h) && /<h3[^>]*>En continu/.test(h) && (h.match(/<table/g) || []).length === new Set(L.map(x => oblKind(x[0]))).size)) || JSON.stringify([k, L.map(x => [oblKind(x[0]), x[0], x[1].length])]);
    });
    t('Maison classée E, F ou G : audit énergétique obligatoire en cas de vente ; D annoncé pour 2034 ; rien en C', () => {
      const b0 = S.parc.find(x => x.type === 'Maison individuelle'); if (!b0) return 'pas de maison dans la démonstration';
      const f = k => { const b = JSON.parse(JSON.stringify(b0)); b.dpe = k; return investig(b, score(b)).find(r => /Audit énergétique/.test(r[0])) };
      const e = f('E'), d = f('D'), c = f('C');
      return (e && /est obligatoire/.test(e[1]) && /L\. 126-28-1/.test(e[1]) && d && /2034/.test(d[1]) && !c && INV_REG.test(e[0])) || JSON.stringify([e, d, c]);
    });
    t('Prix du gaz : prix repère de la CRE de janvier 2027 par défaut, ancien défaut remplacé, prix saisi conservé', () => {
      const a = normState({ parc: [], config: Object.assign(defaultConfig(), { prix: { gaz: .158, elec: .2 } }) }), b = normState({ parc: [], config: Object.assign(defaultConfig(), { prix: { gaz: .15, elec: .2 } }) });
      const ga = (a.config || a.C || {}).prix, gb = (b.config || b.C || {}).prix;
      return (defaultConfig().prix.gaz === .177 && ga && ga.gaz === .177 && gb && gb.gaz === .15) || JSON.stringify([ga, gb]);
    });
    t('Financements : propriétaire probable selon le type de bâtiment', () => {
      const r = ['École', 'Mairie', 'EHPAD', 'Logement social', 'Maison individuelle', 'Bureaux', 'Copropriété', 'Résidence en copropriété'].map(ownOf).join();
      return r === 'pub,pub,pub,soc,part,ent,copro,copro' || r;
    });
    t('Financements : Coup de pouce chauffage collectif et tertiaire pour un chauffage au gaz ou au fioul remplacé, pas pour une maison ni une pompe à chaleur', () => {
      const C = (b, sel) => finList(b, score(b).m, sel ? simulate(b, sel) : null).find(x => /Coup de pouce/.test(x[0]));
      const e = clone(S.parc.find(x => x.type === 'École' && x.en === 'gaz')), p = clone(e); p.en = 'pac'; const mi = clone(S.parc.find(x => x.type === 'Maison individuelle')); mi.en = 'fioul';
      const a = C(e, ['t8']), c = C(p, ['t8']), d = C(mi, ['t8']);
      return (a && /×|multipliées par 3 à 5/.test(a[1]) && /31 décembre 2027/.test(a[1]) && /condition remplie/.test(a[1]) && !c && !d) || JSON.stringify([a, c, d]);
    });
    t('Copropriété : traitée comme du logement ; MaPrimeRénov\' Copropriété (gain de 35 %) au lieu des aides individuelles', () => {
      const b = clone(S.parc.find(x => x.type === 'Logement social' && num(x.con) > 300)); b.type = 'Copropriété'; const s = score(b), m2 = simulate(b, ['t11']), L = finList(b, s.m, m2), n = L.map(x => x[0]);
      const mp = L.find(x => /MaPrimeRénov' Copropriété/.test(x[0]));
      return (dpeCat(b.type) === 'hab' && !dtSoumis(b) && mp && /35\u00a0%/.test(mp[1]) && /condition remplie/.test(mp[1]) && /taux de 45/.test(mp[1]) && /sortie de passoire/.test(mp[1])
        && !n.some(x => /rénovation d'ampleur|Fonds chaleur|Éco-prêt logement social/.test(x)) && n.some(x => /CEE/.test(x))) || JSON.stringify(L.map(x => [x[0], x[1].slice(-140)]));
    });
    t('Financements : pistes et conditions vérifiées sur les travaux simulés, sans montant d\'aide inventé', () => {
      const e = S.parc.find(x => x.type === 'École'), mi = S.parc.find(x => x.type === 'Maison individuelle'), so = S.parc.find(x => x.type === 'Logement social');
      if (!e || !mi || !so) return 'bâtiments de démonstration manquants';
      const sim = ['t4', 't8', 't11'], fe = finList(e, score(e).m, simulate(e, sim)), fm = finList(mi, score(mi).m, simulate(mi, sim)), f0 = finList(mi, score(mi).m, null), fs = finList(so, score(so).m, simulate(so, sim));
      const T = [...fe, ...fm, ...fs].flat().join(' ');
      const ok = /Fonds vert/.test(fe[0][0]) && /Travaux simulés : \d+\s% d'économies d'énergie, condition (non )?remplie/.test(fe[0][1]) && fe.some(x => /Fonds chaleur/.test(x[0]))
        && /MaPrimeRénov'/.test(fm[0][0]) && /classe [A-G] → [A-G], condition (non )?remplie/.test(fm[0][1]) && !fm.some(x => /Fonds chaleur|Fonds vert/.test(x[0])) && !/Travaux simulés/.test(f0.flat().join(' '))
        && /Éco-prêt logement social/.test(fs[0][0]) && fs.some(x => /CEE/.test(x[0])) && !/[^\x00-\xff€œŒ’‘“”–—…αβγεµ₂≥≤→±Ø≈\u202f]/.test(T);
      return ok || JSON.stringify([fe, fm, fs]);
    });
    t('Financements publics : Édurénov pour une école (condition vérifiée), pas pour une mairie ; ACTEE+ jusqu\'au 31 décembre 2027', () => {
      const e = S.parc.find(x => x.type === 'École'), mr = S.parc.find(x => x.type === 'Mairie'), mi = S.parc.find(x => x.type === 'Maison individuelle');
      if (!e || !mr || !mi) return 'bâtiments de démonstration manquants';
      const fe = finList(e, score(e).m, simulate(e, ['t11'])), fr = finList(mr, score(mr).m, null), fm = finList(mi, score(mi).m, null), ed = fe.find(x => /^Édurénov/.test(x[0])), ac = fr.find(x => /^Programme ACTEE/.test(x[0]));
      return (ed && /condition (non )?remplie/.test(ed[1]) && !fr.some(x => /^Édurénov/.test(x[0])) && ac && /31 décembre 2027/.test(ac[1]) && !fm.some(x => /Édurénov|ACTEE/.test(x[0])) && !/[^\x00-\xff€œŒ’‘“”–—…αβγεµ₂≥≤→±Ø≈\u202f]/.test([...fe, ...fr].flat().join(' '))) || JSON.stringify([fe.map(x => x[0]), fr.map(x => x[0])]);
    });
    t('Financements : carte affichée dans l\'onglet Travaux quand des travaux sont préconisés ou simulés', () => {
      const e = S.parc.find(x => x.type === 'École'); const h = finHTML(e, score(e), []), h2 = finHTML(e, score(e), ['t8']);
      return (/Financements à étudier/.test(h) && /Travaux simulés/.test(h2) && !/Travaux simulés/.test(h)) || 'carte absente ou simulation non prise en compte';
    });
    t('Désordres : position saisie en mètres depuis la gauche de la façade et le sol, bornée, convertie pour la maquette ; toiture et intérieur d\'après le plan', () => {
      const b = S.parc.find(x => x.nom === 'Groupe scolaire des Tilleuls'), sv = clone(b.des), a0 = ui.admin; ui.admin = true; ui.tab = 'syn'; select(b.id, true); drawFiche();
      const set = (i, k, v) => { const e = document.querySelector(`#fdes [data-d="${i}:${k}"]`); if (!e) return; e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); drawFiche(); };
      const o = b.des.findIndex(d => d.face === 'O'), tt = b.des.findIndex(d => d.face === 'T'), n = b.des.findIndex(d => d.face === 'I');
      set(o, 'um', 5.5); set(o, 'vm', 3.2); set(tt, 'vm', 11); set(n, 'um', 15); const r = [b.des[o].u, b.des[o].v, b.des[tt].v, b.des[n].u]; set(o, 'um', 999); const mx = b.des[o].u;
      const shown = +document.querySelector(`#fdes [data-d="${o}:vm"]`).value, tx = posTxt(b, { face: 'N', u: .25, v: .5 }), tt2 = posTxt(b, { face: 'T', u: .5, v: .5 }); b.des = sv; ui.admin = a0; changed(); drawFiche();
      const ok = b.L === 60 && b.P === 22 && b.niv === 2 && r[0] === .25 && r[1] === .5 && r[2] === .5 && r[3] === .25 && mx === 1 && shown === 3.2 && tx === 'à 15,0\u00a0m de la gauche et 3,2\u00a0m du sol' && tt2 === 'à 30,0\u00a0m de la gauche et 11,0\u00a0m du bas du plan';
      return ok || JSON.stringify([b.L, b.P, b.niv, r, mx, shown, tx, tt2]);
    });
    t('Maquette 3D : « Voir en 3D » cadre le désordre et l\'étiquette donne sa position ; une vue choisie revient au bâtiment entier, l\'image du rapport ignore la sélection', () => {
      if (!V.r) return 'maquette non chargée'; const b = S.parc.find(x => x.nom === 'Groupe scolaire des Tilleuls'); ui.tab = 'syn'; select(b.id, true);
      const i = b.des.findIndex(d => d.face === 'E'), d = b.des[i], bt = document.querySelector(`#fdes [data-desloc="${i}"]`); if (!bt) return 'bouton absent';
      const home = homeO(b); document.querySelector('#fdes [data-desloc="0"]').click(); bt.click(); const lab = $('dlab').textContent, ring = !!V.ring && V.ring.parent === V.g, row = document.querySelector('#fdes tr.sel')?.dataset.di; V.anim = 0;
      const p = t3(ifcFrame(b, d.face, d.u, d.v).p); Object.assign(V.o, { tx: p.x, ty: p.y, tz: p.z, dist: 30 }); const o1 = JSON.stringify(V.o), im = snap3D(), same = JSON.stringify(V.o) === o1 && V.ring.visible;
      setView('E'); const back = V.o.tx === 0 && Math.abs(V.o.dist - home.dist) < 1e-6 && V.o.az === Math.PI / 2; document.querySelector('#dlab [data-desx]').click();
      const ok = V.sel === null && $('dlab').hidden && !V.ring && /Zone de déperdition/.test(lab) && /m de la gauche et/.test(lab) && ring && +row === i && same && im.url.length > 1000 && back;
      return ok || JSON.stringify([lab, ring, row, same, back, V.sel === null, $('dlab').hidden]);
    });
    t('Onglet Obligations : compteur des obligations à vérifier, retard signalé en rouge et en tête des échéances, équipements manquants avec lien vers leur saisie', () => {
      const b = S.parc.find(x => x.type === 'École'), sv = [clone(b.verif || {}), clone(b.oblOk || {}), b.asc, ui.ix, ui.admin]; ui.admin = true; ui.dossier = b.dossier; b.verif = {}; b.oblOk = {}; b.asc = ''; select(b.id, true);
      const reg = invSplit(investig(b, score(b)))[1], cnt = () => document.querySelector('#tb-obl .cnt'), n0 = +cnt().textContent, hot0 = cnt().classList.contains('hot'); b.oblOk = { [reg[0][0]]: today() }; b.verif = { elec: '2025-01-10' }; drawFiche();
      const n1 = +cnt().textContent, hot1 = cnt().classList.contains('hot'), li = document.querySelector('#fobl .tlist li').textContent, miss = eqMiss(b); document.querySelector('#fobl [data-goeq]').click();
      const f = document.querySelector('#fid [data-ix="reg"]'), go = ui.tab === 'syn' && f.open && document.activeElement && document.activeElement.dataset.f === 'asc';
      const m = clone(S.parc.find(x => x.type === 'Maison individuelle')), mm = eqMiss(m); [b.verif, b.oblOk, b.asc, ui.ix, ui.admin] = sv; changed(); drawFiche();
      const ok = n0 === reg.length && n1 === reg.length - 1 && !hot0 && hot1 && /^En retard · .*installations électriques/i.test(li) && miss[0] === 'ascenseur' && miss.includes('désenfumage') && go && !mm.includes('désenfumage') && !mm.includes('parking extérieur');
      return ok || JSON.stringify([n0, n1, reg.length, hot0, hot1, li.slice(0, 80), miss, go, mm]);
    });
    t('Listes repliées : « Tout ouvrir » ouvre la carte, un détail ouvert le reste après une saisie', () => {
      const b = S.parc.find(x => x.type === 'École'); ui.dossier = b.dossier; ui.invO = null; ui.tab = 'obl'; select(b.id, true); drawFiche();
      const c = [...document.querySelectorAll('#fobl .card')].find(x => x.querySelector('[data-allinv]')), all = () => [...c.querySelectorAll('details.inv')], f0 = all().filter(d => d.open).length; c.querySelector('[data-allinv]').click(); const f1 = all().every(d => d.open);
      const k = all()[1].querySelector('summary b').textContent; ui.invO = { b: b.id, s: new Set([k]) }; drawFiche(); const op = [...document.querySelectorAll('#fobl details.inv[open]')].map(d => d.querySelector('summary b').textContent); ui.invO = null; ui.tab = 'syn'; drawFiche();
      return (f0 === 0 && f1 && op.length === 1 && op[0] === k) || JSON.stringify([f0, f1, op, k]);
    });
    t('Suivi : vitesse d’ouverture des fissures en mm/an, fissures évolutives comptées, emplacement intérieur', () => {
      const b = S.parc.find(x => x.releves.length && x.des.some(d => d.t === 'fissure' && d.face === 'I'));
      if (!b) return 'pas de bâtiment avec relevé archivé et fissure intérieure';
      drawSuivi(b); const h = $('fsuivi').innerHTML;
      return (/mm\/an/.test(h) && /fissures? évolutives?/.test(h) && /Intérieur, /.test(h)) || 'vitesse, compte ou emplacement absent';
    });
    t('En bref : ce qui presse d\'abord, puis sans travaux, puis les dates dans l\'ordre ; travaux absents pour un bâtiment sans seuil dépassé ou hors du plan', () => {
      const out = [];
      for (const b of S.parc) { const B = bref(b), F = B.faire(9), r = F.map(t => t.lv < 2 ? 0 : t.lv > 2 ? 1 : 2), d = F.filter(t => t.lv === 2).map(t => t.d);
        if (r.some((v, i) => i && v < r[i - 1]) || d.some((v, i) => i && v < d[i - 1]) || B.faire(3).length > 3 || F.some(t => !t.q || !t.t)) out.push([b.nom, F.map(t => t.q + ' ' + t.t)]); }
      const T = S.parc.find(x => x.nom === 'Groupe scolaire des Tilleuls'), sain = S.parc.find(x => !recoT(x, meas(x)).length && !fRel(x).length), sc = T.scn; T.scn = 'hors'; const h = bref(T).x; T.scn = sc;
      return (!out.length && bref(T).x.k === 'cib' && h === null && (!sain || bref(sain).x === null)) || JSON.stringify([out, h && h.k]);
    });
    t('En bref : carte affichée sur la fiche, liens vers les mesures, les scénarios et les obligations', () => {
      const b = S.parc.find(x => x.nom === 'Groupe scolaire des Tilleuls'); ui.dossier = b.dossier; ui.tab = 'syn'; select(b.id, true); drawFiche();
      const q = k => $('fbref').querySelector(`[data-br="${k}"]`), x = $('fbref').textContent, a = /Pourquoi 50 sur 100/.test(x) && /667\s*k€/.test(x) && /À prévoir avant : repérage de l'amiante/.test(x);
      q('scn').click(); const t1 = ui.tab; ui.tab = 'syn'; drawTabs(b, score(b)); q('obl').click(); const t2 = ui.tab; ui.tab = 'syn'; drawTabs(b, score(b)); q('mes').click(); const t3 = ui.tab, f = document.activeElement.textContent;
      return (a && t1 === 'trav' && t2 === 'obl' && t3 === 'syn' && /Mesures relevées/.test(f)) || JSON.stringify([a, t1, t2, t3, f]);
    });
    t('Démarches avant travaux : chaque obligation « avant ou pendant les travaux » des bâtiments de démonstration a un nom court', () => {
      const m = [...new Set(S.parc.flatMap(b => investig(b, score(b)).map(i => i[0])).filter(x => INV_REG.test(x) && oblKind(x) === 0 && !DEM.some(([r]) => r.test(x))))];
      return !m.length || m.join(' ; ');
    });
    t('Désordres : même numéro dans le rapport, sur les plans et sous les photos (façades, toiture, puis intérieur par niveau)', () => {
      const o = 'SNEOTI', ko = S.parc.filter(b => { const L = desN(b); return L.length !== b.des.length || L.some((d, i) => i && (o.indexOf(d.face) < o.indexOf(L[i - 1].face) || (d.face === 'I' && L[i - 1].face === 'I' && Math.round(num(d.lv)) < Math.round(num(L[i - 1].lv))))); });
      return !ko.length || ko.map(b => b.nom).join(', ');
    });
    t('Mesures : valeurs entières sans décimale, comptages en clair ; listes de bâtiments au plus court', () => {
      const v = [valT('co2', 1650), valT('ouv', 2.8), valT('inf', 0), valT('inf', 1), valT('inf', 2), valT('gc', 0), valT('gc', 2)].map(x => x.replace(/\s/g, ' ')), B = ['A', 'B', 'C', 'D', 'E', 'F'].map(nom => ({ nom })), q = [B, B.slice(1), B.slice(0, 2), B.slice(0, 1)].map(L => quiB(L, B));
      const w = JSON.stringify([v, q]);
      return w === JSON.stringify([['1 650', '2,8', 'aucune', '1 zone', '2 zones ou plus', 'aucun', '2'], ['tous les bâtiments', '5, tous sauf A', '2 : A, B', 'A']]) || w;
    });
    t('Grand dossier : listes de bâtiments par numéro du classement dans la synthèse, 12 lignes à l\'écran puis le reste sur demande', () => {
      const B = Array.from({ length: 20 }, (_, i) => ({ nom: 'B' + (i + 1) })), q = quiB(B.filter((_, i) => i < 6 || i === 9 || i === 12 || i === 13), B), sv = JSON.stringify(S.parc), d0 = ui.dossier, s0 = ui.sel;
      try { const P = S.parc.filter(b => b.dossier === inDos()[0].dossier); for (let k = 0; k < 2; k++) for (const b of P) S.parc.push(normB({ ...JSON.parse(JSON.stringify(b)), id: b.id + '_' + k, nom: b.nom + ' ' + (k + 2) })); S.parc.forEach(b => ui.scanned.add(b.id)); render();
        const vis = x => [...x].filter(r => !r.hidden).length, lit = () => [vis(document.querySelector('#ppi table.fr').tBodies[0].rows), vis(document.querySelector('#insp table.ins').tBodies[0].rows), vis($('rank').children)], a = lit(); ['fr', 'ins', 'rank'].forEach(k => document.querySelector(`[data-plus="${k}"]`).click());
        const b = lit(), n = inDos().length; document.querySelector('[data-plus="ins"]').click(); const c = lit();
        return (q === '9 : n° 1 à 6, 10, 13, 14' && a.join() === '12,12,20' && b[1] === n && b[2] === n && b[0] > 20 && c[1] === 12) || JSON.stringify([q, a, b, c, n]); }
      finally { ui.tout = {}; S.parc = JSON.parse(sv); ui.dossier = d0; ui.sel = s0; render(); }
    });
    t('Parc : un bâtiment sans relevé drone n\'est pas compté parmi les bâtiments relevés', () => {
      const sv = JSON.stringify(S.parc), d0 = ui.dossier, s0 = ui.sel, k = () => $('kpi').querySelector('b').textContent; render(); const a = k();
      try { newBuilding(ui.dossier); render(); const n = inDos().length; return (a === `${n - 1}/${n - 1}` && k() === `${n - 1}/${n}` && perfRows(inDos())[3][2].startsWith(`${n - 1}/${n} `)) || JSON.stringify([a, k(), perfRows(inDos())[3][2]]); }
      finally { S.parc = JSON.parse(sv); ui.dossier = d0; ui.sel = s0; render(); }
    });
    return R;
  };
  const results = await page.evaluate(src => window.__G(src), `(${suite.toString()})()`);
  // Rapport de synthèse : une page par bâtiment, quel que soit le nombre d'obligations (image de maquette simulée)
  {
    const r = await page.evaluate(src => window.__G(src), `(async () => { if (!await needLib('pdf')) return 'jsPDF absent'; const c = document.createElement('canvas'); c.width = 160; c.height = 100; const url = c.toDataURL('image/jpeg'), f0 = snapFor; snapFor = () => ({ url, ar: 1.6 });
      try { const ko = S.parc.map(b => { const K = pdfKit(); ficheCourte(K, b, 1); return [b.nom, K.doc.getNumberOfPages()]; }).filter(x => x[1] !== 1); return !ko.length || JSON.stringify(ko); } finally { snapFor = f0; } })()`);
    results.push(['Rapport de synthèse : la fiche de chaque bâtiment tient sur une page', r]);
    // mise en page : textes lus dans le PDF avec leur position
    const r2 = await page.evaluate(src => window.__G(src), `(async () => { const long = 'Groupe scolaire intercommunal Antoine de Saint-Exupéry et restaurant municipal des Tilleuls argentés du quartier nord, bâtiments A, B et C, annexe comprise';
      const K = pdfKit(), d = K.doc, w = K.W - 2 * K.M; d.setFont('helvetica', 'bold'); const y0 = K.y; K.nom(long, 17); const h = K.y - y0, z = d.getFontSize(), c = K.cut(long, 60), lc = d.getTextWidth(c); K.nom('École', 17);
      const page = () => d.getNumberOfPages(); K.y = 268; const p0 = page(); K.tbl(['Obligation', 'Bâtiments'], [[Array(30).fill('mot long').join(' '), 'A'], ['x', 'B']]); const suivi = page() === p0 + 1 && d.internal.pages[p0].every(l => !/Obligation/.test(l));
      const b = S.parc.find(x => !x.des.length) || { ...S.parc[0], des: [], hist: [], releves: [] }, q = pdfKit(), f0 = snapFor; snapFor = () => null; try { writeBuilding(q, { ...b, des: [], hist: [] }, { single: true }); } finally { snapFor = f0; }
      const tx = q.doc.internal.pages.flat().join(' '); return (h > 10 && h < 16 && z < 17 && c.endsWith('…') && lc <= 60 && suivi && /aucun d.sordre saisi/.test(tx) && /Aucune inspection/.test(tx)) || JSON.stringify([h, z, c, lc, suivi, /aucun d.sordre saisi/.test(tx), /Aucune inspection/.test(tx)]); })()`);
    results.push(['Rapports PDF : nom très long sur deux lignes, en-tête de tableau gardé avec sa première ligne, sections vides en une phrase', r2]);
  }
  // Ajout d'un bâtiment : champ « Nom » sélectionné, fiche d'identité en tête sur téléphone
  {
    const r = await page.evaluate(src => window.__G(src), `(async () => { const n0 = S.parc.length; $('addb2').click(); const d = $('adr').open && document.activeElement === $('adrq'); $('adrman').click(); await new Promise(r => setTimeout(r, 150));
      const b = cur(), a = document.activeElement, f = document.querySelector('.fsyn'), h = $('fid').innerHTML;
      const ok = d && !$('adr').open && S.parc.length === n0 + 1 && b.nom === 'Nouveau bâtiment' && a && a.dataset.f === 'nom' && a.selectionEnd - a.selectionStart === b.nom.length && f.classList.contains('fnew') && /Nouveau bâtiment :/.test(h) && ui.tab === 'syn';
      const res = ok || JSON.stringify([S.parc.length - n0, b.nom, a && (a.dataset.f || a.id || a.tagName), f && f.className, ui.tab]);
      S.parc = S.parc.filter(x => x.id !== b.id); ui.sel = S.parc[0].id; changed(); await new Promise(r => setTimeout(r, 60));
      return res === true && !ui.newB && !document.querySelector('.fsyn').classList.contains('fnew') ? true : res; })()`);
    results.push(['Bâtiment ajouté depuis le classement du parc : champ « Nom » sélectionné et fiche d\'identité en tête sur téléphone, jusqu\'au changement de bâtiment', r]);
  }
  // Clavier : saisie d'un champ puis Tab, le re-rendu garde le focus sur le champ suivant (identifiants chpN instables ignorés)
  {
    await page.evaluate(() => window.__G(`ui.tab = 'syn'; select(S.parc[0].id, true); document.querySelector('#fid [data-ix="id"]').open = true;`));
    await page.waitForTimeout(250);
    await page.focus('#fid [data-f="nom"]'); await page.keyboard.press('End'); await page.keyboard.type(' x'); await page.keyboard.press('Tab'); await page.waitForTimeout(300);
    const r = await page.evaluate(() => window.__G(`(() => { const a = document.activeElement, ok = !!a && a.dataset.f === 'adresse' && / x$/.test(cur().nom); cur().nom = cur().nom.replace(/ x$/, ''); changed(); return ok || String(a && (a.dataset.f || a.id || a.tagName)); })()`));
    results.push(['Clavier : après la saisie d\'un champ de la fiche puis Tab, le focus reste sur le champ suivant', r]);
  }
  // Consultation des bases publiques avec des réponses simulées (le réseau est coupé pendant les tests)
  {
    const urls = [], J = o => ({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    await page.route(/georisques\.gouv\.fr|data\.ademe\.fr|france-chaleur-urbaine/, r => {
      const u = r.request().url(); urls.push(u);
      if (/resultats_rapport_risque/.test(u)) return r.fulfill(J({ commune: { libelle: 'Montvallon', codeInsee: '99999' }, adresse: { libelle: '1 place de la Mairie' }, url: '', risquesNaturels: { radon: { libelle: 'Radon', present: true, libelleStatutAdresse: 'Risque Existant - faible' } }, risquesTechnologiques: {} }));
      if (/dpe01tertiaire/.test(u)) return r.fulfill(J({ total: 2, results: [{ etiquette_dpe: 'I', _geo_distance: 5 }, { etiquette_dpe: 'D', conso_kwhep_m2_an: 260, adresse_ban: '1 place de la Mairie 99999 Montvallon', date_etablissement_dpe: '2024-03-12', secteur_activite: 'W : Administrations, banques, bureaux', etiquette_ges: 'C', emission_ges_kg_co2_m2_an: 22, type_energie_principale_chauffage: 'Gaz naturel', _geo_distance: 12 }] }));
      return r.abort();
    });
    const r = await page.evaluate(src => window.__G(src), `(async () => { const b = S.parc.find(x => x.type === 'Mairie'); if (!b) return 'pas de mairie'; b.dpe = ''; b.dpeSrc = ''; await fetchSite(b);
      const x = b.site && b.site.dpe && b.site.dpe[0]; drawSite(b); const h = $('fsite') ? $('fsite').innerHTML : '';
      return (x && x.ep && x.e === 'D' && x.c === 260 && x.type === 'Administrations, banques, bureaux' && x.en === 'gaz' && b.site.dpe.length === 1 && b.dpe === 'D' && /ADEME/.test(b.dpeSrc) && (!$('fsite') || /kWhEP/.test(h))) || JSON.stringify({ s: b.site && b.site.dpe, dpe: b.dpe, err: b.site && b.site.err, e: ui.siteErr[b.id] }) })()`);
    results.push(['Contexte du site : DPE d\'une mairie lus dans la base tertiaire de l\'ADEME (réponses simulées)', r === true && urls.some(u => /dpe01tertiaire/.test(u)) && !urls.some(u => /dpe03existant/.test(u)) ? true : JSON.stringify([r, urls])]);
  }
  // Géorisques fermé (page de maintenance du BRGM servie à la place du JSON) : message clair, fermetures des fêtes connues
  {
    await page.unroute(/georisques\.gouv\.fr|data\.ademe\.fr|france-chaleur-urbaine/);
    await page.route(/georisques\.gouv\.fr/, r => r.fulfill({ status: 200, contentType: 'text/html', headers: { 'access-control-allow-origin': '*' }, body: '<html><h1>Géorisques fait une pause pendant les fêtes de fin d’année</h1><p>Service temporairement indisponible</p></html>' }));
    const r = await page.evaluate(src => window.__G(src), `(async () => { const b = S.parc.find(x => x.type === 'Crèche'); const avant = b.site; await fetchSite(b); const e = ui.siteErr[b.id] || '', c = geoClos();
      const ok = c ? e.includes('Géorisques est fermé du ' + frDate(c[0])) && e.includes('inclus') : e.includes('fermé temporairement');
      return (ok && b.site === avant && !geoClos('2026-12-30') && geoClos('2027-01-02')[1] === '2027-01-04' && !!geoClos('2026-12-24') && !geoClos('2027-01-05')) || JSON.stringify([e, c]); })()`);
    results.push(['Contexte du site : Géorisques fermé (page de maintenance) → message clair avec les dates de fermeture des fêtes, contexte conservé', r]);
  }
  // Recherche d'adresse : calculs (plan, BD TOPO, base nationale des bâtiments), sur un quartier fictif
  {
    await page.evaluate(q => { window.__Q = q; }, { R: Q.R, LA: Q.LA, LO: Q.LO });
    const calc = () => {
      const R = [], t = (name, fn) => { try { const r = fn(); R.push([name, r === true ? true : typeof r === 'string' ? r : JSON.stringify(r)]); } catch (e) { R.push([name, 'exception : ' + e.message]); } };
      const near = (a, b, e) => Math.abs(a - b) < e, clone = o => JSON.parse(JSON.stringify(o)), Q = window.__Q, TY = Object.keys(S.config.types), B = () => topoDe(Q.R.bat, Q.LA, Q.LO).map(batTopo), Z = topoDe(Q.R.lieux, Q.LA, Q.LO), F = Q.R.ban.features[0];
      const E = B().find(x => x.k === 'BATIMENT1'), bd = bdnbVal(Q.R.bdnb[0], [Q.R.elec, Q.R.gaz, Q.R.reseau]);
      t('Adresse : un mètre du plan vaut un mètre au sol (111,23 km par degré de latitude et 71,70 km par degré de longitude à 50°)', () => { const [a, b] = mercK(50), p = merc(50, 2), q = merc(50.001, 2.001), i = mercInv(...p); return near((q[0] - p[0]) * a, 71.697, .01) && near((q[1] - p[1]) * b, 111.229, .01) && near(i[0], 50, 1e-9) && near(i[1], 2, 1e-9) || [(q[0] - p[0]) * a, (q[1] - p[1]) * b, i]; });
      t('Adresse : emprises de la BD TOPO en mètres (altitude ignorée, cour intérieure déduite, coordonnées en degrés acceptées)', () => {
        const c = JSON.parse(JSON.stringify(Q.R.bat)), q = c.features[0].geometry.coordinates[0], m = q[0].map(p => mercInv(p[0], p[1])); c.features[0].geometry.coordinates = [[m.map(p => [p[1], p[0]])]]; const d = topoDe(c, Q.LA, Q.LO).find(x => x.k === 'BATIMENT1');
        const carre = (r) => [[-r, -r], [r, -r], [r, r], [-r, r], [-r, -r]], cour = airePol([carre(10), carre(4)]);
        return near(E.ar, 744, .5) && near(d.ar, 744, .5) && cour === 336 && dansPol(7, 0, [carre(10), carre(4)]) && !dansPol(0, 0, [carre(10), carre(4)]) && distPol(0, 0, [carre(10), carre(4)]) === 4 && E.d > 5 && E.d < 10 || [E.ar, d.ar, cour, E.d]; });
      t('Adresse : plus petit rectangle autour du bâtiment et orientation de ses quatre façades', () => {
        const a = 23 * Math.PI / 180, P = [[-15, -6], [15, -6], [15, 6], [-15, 6], [0, 0], [3, 2]].map(([x, y]) => [5 + x * Math.cos(a) - y * Math.sin(a), 9 + x * Math.sin(a) + y * Math.cos(a)]), r = rectMin(P), C = cotesR(r), long = C.filter(c => near(c.L, 30, 1e-6)).map(c => c.az).sort((x, y) => x - y), court = C.filter(c => near(c.L, 12, 1e-6)).map(c => c.az).sort((x, y) => x - y);
        return near(r.A, 360, 1e-6) && near(r.c[0], 5, 1e-6) && near(r.c[1], 9, 1e-6) && long.join() === '157,337' && court.join() === '67,247' && C.every(c => near(Math.hypot(c.e[0][0] - c.e[1][0], c.e[0][1] - c.e[1][1]), c.L, 1e-6)) && rectMin([[0, 0], [1, 1]]) === null || [r, long, court]; });
      t('Adresse : façade principale côté rue, longue façade la plus au sud quand l\'adresse n\'a pas de numéro', () => {
        const r = rectMin(E.po[0][0]), C = cotesR(r), i = facadeDe(r, E.ar, true), j = facadeDe(r, E.ar, false), barre = rectMin([[20, 4], [80, 4], [80, 16], [20, 16]]), D = cotesR(barre);
        return C[i].az === 208 && near(C[i].L, 44, .05) && near(C[i].P, 30, .05) && C[j].az === 208 && D[facadeDe(barre, 720, true)].az === 180 && D[facadeDe(barre, 200, true)].az === 270 || [C[i], C[j].az, D[facadeDe(barre, 720, true)].az, D[facadeDe(barre, 200, true)].az]; });
      t('Adresse : type du bâtiment d\'après le lieu de la BD TOPO, sinon d\'après l\'usage et le nombre de logements', () => {
        const L = (nature, nature_detaillee, categorie = 'Science et enseignement') => [{ ...Z[0], p: { ...Z[0].p, nature, nature_detaillee, categorie, toponyme: 'X' } }], T = (z, g, b) => lieuDe({ ...E, ...g }, z, TY, b).type;
        const r = [T(Z), T(L('Collège', 'Collège')), T(L('Lycée', 'Lycée')), T(L('Mairie', null, 'Administratif ou militaire')), T(L('Hôtel de ville', null, 'Administratif ou militaire')), T(L('Maison de retraite', 'EHPAD', 'Santé')), T(L('Salle de spectacle ou conférence', 'Médiathèque', 'Culture et loisirs')), T(L('Autre équipement sportif', 'Gymnase', 'Sport')), T([], { us: ['Résidentiel'], log: 36 }), T([], { us: ['Résidentiel'], log: 1 }), T([], { us: ['Sportif'] }), T([], { us: [] }, { us: 'Tertiaire' }), T([], { us: [] }), T([{ ...Z[0], p: { ...Z[0].p, fictif: true } }], { us: [] })];
        return r.join() === 'École,Collège,Collège,Mairie,Mairie,EHPAD,Médiathèque,Gymnase,Logement social,Maison individuelle,Gymnase,Bureaux,,' || r.join(); });
      t('Adresse : nom du propriétaire remis en minuscules, sigles gardés', () => { const r = ['COMMUNE D ARRAS', 'SCI DU 12 RUE DE L EGLISE', 'DEPARTEMENT DU PAS-DE-CALAIS', 'OPH DE LILLE', 'Ville de Lens'].map(propNom).join('|'); return r === "Commune d'Arras|SCI du 12 Rue de l'Eglise|Departement du Pas-de-Calais|OPH de Lille|Ville de Lens" || r; });
      t('Adresse : lecture de la base nationale des bâtiments (champs vides, listes en texte, plusieurs propriétaires, monument)', () => {
        const v = bdnbVal({ annee_construction: 1875, nb_log: 1, nb_niveau: 2, surface_emprise_sol: 97, usage_principal_bdnb_open: 'Résidentiel individuel', type_energie_chauffage: 'fioul', type_generateur_chauffage: 'chaudiere fioul standard', classe_bilan_dpe: 'E', date_reception_dpe: '2023-05-04T00:00:00', l_denomination_proprietaire: '["SCI A","SCI B"]', contrainte_urbanisme_ac1: false }, [[{ millesime: '2024', conso_tot: '2500' }], null, [{ millesime: '2024', conso_tot: 900, type_reseau: 'F' }]]), x = bdnbVal({}, []);
        return v.an === 1875 && v.niv === 2 && v.log === 1 && v.en === 'fioul' && v.dpe === 'E' && v.dpeD === '2023-05-04' && v.prop === '' && v.mh === null && v.dle[2024].join() === '2500,0,0' && x.an === null && x.en === null && x.prop === '' && !Object.keys(x.dle).length && bd.prop === "Commune d'Arras" && bd.en === 'gaz' && bd.mh.d === 320 && bdnbVal({ annee_construction: 3005 }).an === null || [v, x, bd]; });
      t('Adresse : consommation de la dernière année complète (une année sans gaz n\'est pas retenue)', () => { const a = dleAn({ 2024: [300, 0, 0], 2023: [320, 900, 0], 2022: [310, 950, 0] }), b = dleAn({ 2024: [300, 0, 0], 2023: [320, 0, 0] }), c = dleAn({}); return a.an === '2023' && a.t === 320 + 900 * .9 && b.an === '2024' && c === null || [a, b, c]; });
      t('Adresse : valeurs proposées pour une école en L (emprise, façade, surface estimée, chauffage, consommation au prorata)', () => {
        const O = adrCalc(F, [E], Z, null, bd, TY), v = k => O.V[k] && O.V[k].v, k = (31200 + 148000 * .9) * 744 / 890;
        return v('adresse') === '12 Rue Jules Ferry, 62000 Arras' && near(v('L'), 44, .05) && near(v('P'), 30, .05) && v('azim') === 208 && v('niv') === 2 && v('surf') === 1340 && v('annee') === 1964 && v('en') === 'gaz' && near(O.kwh, k, 20) && v('con') === Math.round(k / 1340) && v('client') === "Commune d'Arras" && !v('dpe') && O.type === 'École' && O.nom === 'Groupe scolaire Jules Ferry' && O.N.length === 2 && /744/.test(O.N[0]) && /Beffroi/.test(O.N[1]) && near(distM(v('lat'), v('lon'), Q.LA, Q.LO), 22, 2) || [Object.fromEntries(Object.entries(O.V).map(([a, b]) => [a, b.v])), O.type, O.nom, O.N]; });
      t('Adresse : chauffage au fioul ou consommations partielles, la consommation relevée n\'est pas reprise', () => {
        const a = adrCalc(F, [E], Z, null, { ...bd, en: 'fioul' }, TY), b = adrCalc(F, B().filter(x => /BATIMENT[13]$/.test(x.k)), Z, null, bd, TY), c = adrCalc(F, [E], Z, null, { ...bd, en: null, dle: { 2024: [5000, 0, 0] } }, TY);
        return !a.V.con && a.N.some(n => /Le chauffage \(fioul/.test(n)) && !b.V.con && b.N.some(n => /qu'une partie/.test(n)) && !c.V.con && !c.V.en && c.N.some(n => /peut-être pas/.test(n)) || [a.N, b.N, c.N]; });
      t('Adresse : fiche à compléter, consommation rapportée à la surface déjà saisie tant qu\'elle est gardée', () => { const g = adrCalc(F, [E], Z, null, bd, TY, 'École', { s: 2000, g: true }), r = adrCalc(F, [E], Z, null, bd, TY, 'École', { s: 2000, g: false }); return g.V.con.v === Math.round(g.kwh / 2000) && /2.?000 m² de la fiche/.test(g.V.con.n) && r.V.con.v === Math.round(r.kwh / 1340) || [g.V.con, r.V.con]; });
      t('Adresse : sans base nationale des bâtiments, année et niveaux de la BD TOPO ; grande hauteur, un seul niveau ; adresse seule', () => {
        const a = adrCalc(F, [E], Z, null, null, TY), g = adrCalc(F, B().filter(x => x.k === 'BATIMENT3'), [], null, null, TY), h = adrCalc(F, [{ ...E, niv: null, h: 9.4 }], Z, null, null, TY), s = adrCalc({ ...F, properties: { ...F.properties, type: 'municipality', name: 'Arras' } }, [], [], null, null, TY);
        return a.V.annee.v === 1965 && a.V.niv.v === 2 && !a.V.con && !a.mh && g.V.niv.v === 1 && g.type === 'Gymnase' && h.V.niv.v === 3 && /d'après la hauteur/.test(h.V.niv.n) && Object.keys(s.V).join() === 'adresse,lat,lon' && s.V.adresse.v === '62000 Arras' && s.nom === '' || [a.V, g.V.niv, g.type, h.V.niv, s.V, s.nom]; });
      t('Adresse : origine gardée dans la fiche tant que la valeur n\'est pas modifiée ; toiture à l\'emprise réelle', () => {
        const b = newBuilding('Essai'), O = adrCalc(F, [E], Z, null, bd, TY); adrPose(b, O, Object.keys(O.V)); const a = origTxt(b), t1 = toitA(b), q = BASES.toit_m2[1](b); b.L = 50; b.annee = 1970; const c = origTxt(b), t2 = toitA(b), r = JSON.parse(JSON.stringify(b)); r.orig = 'x'; normB(r); const g = JSON.parse(JSON.stringify(b)); normB(g); S.parc = S.parc.filter(x => x !== b);
        return /année, chauffage \(BDNB, CSTB\)/.test(a) && /surface de plancher \(estimation à vérifier\)/.test(a) && t1 === 744 && q === 744 && !/année/.test(c) && !/emprise/.test(c) && /chauffage/.test(c) && near(t2, 50 * b.P, 1e-9) && r.orig === undefined && g.orig.ar === 744 || [a, t1, q, c, t2, r.orig]; });
      t('Adresse : abords d\'un monument historique, accord de l\'architecte rappelé pour tous les travaux extérieurs, pas seulement l\'isolation', () => {
        const b = clone(S.parc.find(x => trig(S.config.travaux.find(y => y.id === 't5'), meas(x), x) && !trig(S.config.travaux.find(y => y.id === 't11'), meas(x), x))), ob = () => (investig(b, score(b)).find(x => /^Déclaration préalable des travaux/.test(x[0])) || [])[1] || '', a = ob(); b.orig = { v: {}, mh: { n: 'Beffroi', d: 320 } }; const c = ob();
        b.des = b.des.filter(d => d.t !== 'deperdition'); const e = ob();
        return !/Beffroi/.test(a) && /Beffroi, à 320/.test(c) && /sans cet accord, l'autorisation est refusée/.test(c) && /reprise de l'étanchéité/.test(c) && /L\. 621-32/.test(c) && /reprise de l'étanchéité/.test(e) && !/isolation thermique par l'extérieur \(ITE\)/.test(e) || [a, c, e]; });
      return R;
    };
    results.push(...await page.evaluate(src => window.__G(src), `(${calc.toString()})()`));
  }
  // Recherche d'adresse à l'écran : création, correction, mise à jour, pannes (réponses simulées)
  {
    const { page: p, errors: e2, ctx } = await open(browser, { query: '?test' }), G = c => p.evaluate(x => window.__G(x), c), dit = () => p.textContent('#adrs'), vus = await Q.routes(p), pause = n => p.waitForTimeout(n);
    const cherche = async q => { await p.fill('#adrq', q); await p.keyboard.press('Enter'); await pause(250); };
    const n0 = await G(`S.parc.length`), v = [];
    await p.evaluate(() => document.getElementById('addb2').click()); await p.fill('#adrq', '12 rue'); await p.keyboard.press('Escape'); await pause(60); v.push(!(await p.isVisible('#adr'))); // Échap ferme, même avec un texte saisi
    await p.evaluate(() => document.getElementById('addb2').click()); await cherche('12'); v.push(/Saisissez le numéro/.test(await dit()) && !vus.length);
    await cherche('12 rue jules ferry arras');
    v.push(/bon bâtiment/.test(await dit()) && await p.isVisible('#adrok') && await p.inputValue('#adrn') === 'Groupe scolaire Jules Ferry' && await p.inputValue('#adrt') === 'École' && await p.locator('#adrm .bats path').count() === 14 && await p.locator('#adrm .bats path.on').count() === 1);
    v.push(vus[0].startsWith('https://data.geopf.fr/geocodage/search?q=12%20rue%20jules%20ferry%20arras') && vus.some(u => /batiment_construction\?rnb_id=eq\.QBAAG16VCJWA&/.test(u)) && vus.filter(u => /batiment_groupe_complet/.test(u)).length === 1 || JSON.stringify(vus));
    await p.click('#adrok'); await pause(400);
    v.push(await G(`(()=>{const b=cur();return S.parc.length===${n0}+1&&ui.page==='fiche-band'&&b.nom==='Groupe scolaire Jules Ferry'&&b.type==='École'&&b.adresse==='12 Rue Jules Ferry, 62000 Arras'&&b.L===44&&b.P===30&&b.azim===208&&b.surf===1340&&b.annee===1964&&b.en==='gaz'&&b.con===103&&b.orig.ar===744&&b.ht===7.9&&/niveaux, hauteur/.test(origTxt(b))&&b.orig.mh.d===320&&b.dossier===ui.dossier&&/Fiche créée depuis l'adresse/.test(b.hist[0].txt)&&/Repris des bases publiques/.test($('fid').innerText)&&!ui.siteErr[b.id]||JSON.stringify([b,ui.siteErr[b.id]])})()`));
    // un niveau de plus : surface estimée et consommation au m² recalculées ; surface mesurée saisie : la consommation suit
    await p.fill('#fid [data-f="niv"]', '3'); await p.keyboard.press('Tab'); await pause(200); v.push(await G(`cur().surf===2010&&cur().con===Math.round(cur().orig.kwh/2010)||JSON.stringify([cur().surf,cur().con])`));
    await p.fill('#fid [data-f="surf"]', '1500'); await p.keyboard.press('Tab'); await pause(200); v.push(await G(`cur().con===Math.round(cur().orig.kwh/1500)&&!/estimation/.test(origTxt(cur()))||JSON.stringify([cur().con,origTxt(cur())])`));
    await p.fill('#fid [data-f="niv"]', '2'); await p.keyboard.press('Tab'); await pause(200); v.push(await G(`cur().surf===1500||String(cur().surf)`));
    results.push(['Adresse : fiche créée en deux gestes, puis surface et consommation qui suivent les corrections', v.every(x => x === true) ? true : JSON.stringify(v)]); v.length = 0;
    // même fiche complétée : recherche lancée d'office, valeurs identiques signalées, autre bâtiment choisi sur le plan
    await p.evaluate(() => document.querySelector('#fid [data-adrm]').click()); await pause(400);
    v.push(await p.inputValue('#adrq') === '12 Rue Jules Ferry, 62000 Arras' && /Déjà à jour : adresse, position, emprise, façade principale, niveaux, hauteur des façades, construit en, chauffage, consommation, consommations année par année, client/.test(await p.textContent('#adrv')) || await p.textContent('#adrv'));
    v.push(!(await p.isChecked('#adrch-surf')) && await p.isDisabled('#adrok'));
    await p.check('#adrch-surf'); await pause(60); v.push(await p.evaluate(() => document.activeElement.id === 'adrch-surf' && !document.getElementById('adrok').disabled && /kWh\/m²\/an → 103 kWh/.test(document.getElementById('adrv').innerText)) || await p.textContent('#adrv'));
    await p.click('#adrc'); v.push(await p.evaluate(() => /Façade principale/.test(document.getElementById('adrv').innerText) && !/→ Sud-ouest/.test(document.getElementById('adrv').innerText)));
    await p.selectOption('#adrb', 'BATIMENT40'); await pause(250); v.push(/40 × 14 m/.test(await p.textContent('#adrv')) && await p.evaluate(() => document.querySelector('#adrm path.on').dataset.adrb === 'BATIMENT40'));
    await p.keyboard.press('Escape'); await pause(80); v.push(await G(`!$('adr').open&&ui.adr===null&&cur().surf===1500&&cur().L===44`));
    await p.evaluate(() => document.querySelector('#fid [data-adrm]').click()); await pause(400); await p.check('#adrch-surf'); await p.click('#adrok'); await pause(300);
    v.push(await G(`(ui.newB=null,drawFiche(),cur().surf===1340)&&cur().con===103&&/Abords protégés/.test($('fid').innerHTML)&&/7,9 m de haut/.test($('fid').innerHTML)&&/Fiche complétée/.test(cur().hist[cur().hist.length-1].txt)&&S.parc.length===${n0}+1||JSON.stringify([cur().surf,cur().con,cur().hist])`));
    results.push(['Adresse : fiche existante complétée, avec le choix des valeurs, de la façade et du bâtiment', v.every(x => x === true) ? true : JSON.stringify(v)]); v.length = 0;
    await p.evaluate(() => window.__G(`S.parc=S.parc.filter(x=>x.id!==cur().id);ui.sel=S.parc[0].id;changed()`)); await pause(200);
    // pannes : chaque service peut manquer
    const essai = async (panne, q = '12 rue jules ferry arras') => { await p.keyboard.press('Escape'); await p.unroute(/data\.geopf\.fr|api\.bdnb\.io|georisques|data\.ademe\.fr|france-chaleur/); const u = await Q.routes(p, panne); await p.evaluate(() => document.getElementById('addb2').click()); await cherche(q); return u; };
    await essai({ ban: null }); v.push(/à la main/.test(await dit()) && !(await p.isVisible('#adrok')) && await p.isVisible('#adrman') || await dit());
    await essai({ ban: Q.FC([]) }); v.push(/Adresse introuvable/.test(await dit()) || await dit());
    await essai({ bat: null }); v.push(/n'a pas répondu/.test(await dit()) && await p.isVisible('#adrok') || await dit());
    await p.click('#adrok'); await pause(250); v.push(await G(`(()=>{const b=cur(),ok=b.adresse==='12 Rue Jules Ferry, 62000 Arras'&&b.lat===${Q.LA}&&b.L===30&&b.surf===1000&&!b.orig.ar;S.parc=S.parc.filter(x=>x!==b);ui.sel=S.parc[0].id;changed();return ok||JSON.stringify(b)})()`));
    await essai({ rnb: null, parAdresse: null }); v.push(/base nationale des bâtiments n'a pas répondu/.test(await dit()) && /44 × 30 m/.test(await p.textContent('#adrv')) && /1965/.test(await p.textContent('#adrv')) || await dit());
    const u1 = await essai({ rnb: [], parAdresse: [{ batiment_groupe_id: 'bdnb-bg-TEST-0001' }], elec: null }); v.push(u1.some(u => /rel_batiment_groupe_adresse\?cle_interop_adr=eq\.62041_1234_00012/.test(u)) && /1964/.test(await p.textContent('#adrv')) || JSON.stringify(u1));
    await essai({ bat: Q.FC([]) }); v.push(/Aucun bâtiment trouvé/.test(await dit()) && await p.isVisible('#adrz') || await dit()); await p.click('#adrz'); await pause(150); v.push(/moins de 120 m/.test(await dit()) && !(await p.isVisible('#adrz')) || await dit());
    results.push(['Adresse : service en panne, adresse introuvable ou bâtiment absent, la création reste possible et le message dit quoi faire', v.every(x => x === true) ? true : JSON.stringify(v)]); v.length = 0;
    // rue sans numéro : la personne choisit ; bâtiment en plusieurs parties
    await essai({ ban: Q.FC([Q.adresse('Rue Jules Ferry 62000 Arras', 'Rue Jules Ferry', 'street')]) }, 'rue jules ferry arras'); v.push(/Cliquez sur votre bâtiment/.test(await dit()) && await p.locator('#adrm path.on').count() === 0 || await dit());
    await p.locator('#adrm [data-adrb="BATIMENT1"]').click({ position: { x: 51, y: 66 } }); await pause(200); v.push(await p.locator('#adrm path.on').count() === 1 && /744 m²/.test(await p.textContent('#adrv')));
    await p.check('#adrp'); await p.locator('#adrm [data-adrb="BATIMENT3"]').click(); await pause(200); v.push(await p.locator('#adrm path.on').count() === 2 && /1.?160 m² au sol/.test(await p.textContent('#adrv')) && /2 parties choisies/.test(await p.textContent('#adrb')) && /qu'une partie/.test(await p.textContent('#adrv')) || await p.textContent('#adrv'));
    await p.uncheck('#adrp'); v.push(await p.locator('#adrm path.on').count() === 1); await p.click('#adrno'); await pause(60); v.push(await G(`!$('adr').open&&S.parc.length===${n0}`));
    results.push(['Adresse : rue sans numéro et bâtiment en plusieurs parties, choisis sur le plan', v.every(x => x === true) && !e2.length ? true : JSON.stringify([v, e2])]);
    await ctx.close();
  }
  // Contexte du site quand Géorisques ne répond pas : DPE et réseaux de chaleur lus quand même
  {
    const { page: p, errors: e2, ctx } = await open(browser, { query: '?test' }), G = c => p.evaluate(x => window.__G(x), c), v = [];
    const dpe = (adresse_ban, e, d) => ({ etiquette_dpe: e, conso_kwhep_m2_an: 200, adresse_ban, date_etablissement_dpe: '2025-02-03', etiquette_ges: 'C', type_energie_principale_chauffage: 'Gaz naturel', _geo_distance: d });
    await Q.routes(p, { dpe: { total: 2, results: [dpe('3 rue Voisine 62000 Arras', 'F', 18), dpe('12 Rue Jules Ferry 62000 Arras', 'C', 34)] } });
    v.push(await G(`(async()=>{const b=newBuilding('Essai');Object.assign(b,{adresse:'12 rue Jules Ferry, 62000 Arras',type:'École',lat:50.2931,lon:2.7773});vuDef(b,'adresse','type','lat');ui.sel=b.id;await fetchSite(b);const s=b.site;drawSite(b);const h=$('fsite').innerText;
      return s&&s.nat===null&&aleScore(b)===null&&radonZ3(b)===null&&s.dpe.length===2&&b.dpe==='C'&&/Géorisques/.test(s.err[0])&&/pas encore consultés/.test(h)&&score(b).G>=0||JSON.stringify([s,b.dpe,h])})()`));
    v.push(await G(`(async()=>{const b=cur();b.site={d:'2026-11-02',lat:50.2931,lon:2.7773,nat:[{k:'radon',lab:'Radon',pres:true,adr:'Risque Existant - important',com:''}],tech:[],catnat:[{deb:'2024-01-02',lab:'Inondations',jo:''}],cav:[],cavN:0,err:[],commune:'Arras',insee:'62041'};const r0=radonZ3(b);await fetchSite(b);const s=b.site;drawSite(b);const h=$('fsite').innerText;
      return s.nat.length===1&&radonZ3(b)===r0&&s.catnat.length===1&&s.dg==='2026-11-02'&&s.dpe.length===2&&/informations précédentes gardées/.test(s.err[0])&&/risques consultés le 02\\/11\\/2026/.test(h)||JSON.stringify([s,h])})()`));
    v.push(await G(`(async()=>{const b=cur();b.lat=50.31;drawSite(b);const h=$('fsite').innerText;return /1,9 km de la position/.test(h)||h})()`));
    v.push(await G(`(()=>{const L=[{adr:'4 rue des Lilas 62000 Arras',dist:31,e:'B'}];return dpePris({adresse:'2 rue X, 62000 Arras'},L)===null&&dpePris({adresse:'2 rue X, 62000 Arras'},[{...L[0],dist:30}]).e==='B'&&dpePris({adresse:'4 Rue des Lilas, 62000 ARRAS'},L).e==='B'&&dpePris({adresse:''},[])===null})()`));
    results.push(['Contexte du site : Géorisques fermé, DPE de la même adresse et réseaux de chaleur lus, risques déjà connus gardés avec leur date', v.every(x => x === true) && !e2.length ? true : JSON.stringify([v, e2])]);
    await ctx.close();
  }
  // Consommations : saisie à l'écran, lecture seule, puis aller-retour Excel et fichier rempli à la main
  {
    const { page: p, errors: e2, ctx } = await open(browser, { query: '?test' }), G = c => p.evaluate(x => window.__G(x), c), v = [];
    const ouvre = (id, adm) => G(`(()=>{const x=S.parc.find(b=>b.id==='${id}');ui.admin=${adm};ui.dossier=x.dossier;select(x.id,true);ui.tab='suivi';render()})()`), ecrit = async (k, t) => { await p.fill(`[data-cons="${k}"]`, t); await p.keyboard.press('Tab'); await p.waitForTimeout(80); };
    await ouvre('b8', false); v.push(await p.evaluate(() => !document.querySelector('#consc input,#consc [data-consdel],#consc [data-consadd]') && !!document.querySelector('#consc svg') && document.querySelectorAll('#consc table tbody tr').length === 8));
    await ouvre('b11', true); const an = await G('consY()');
    await p.click('[data-consadd]'); await p.waitForTimeout(80); v.push(await p.evaluate(a => document.activeElement.dataset.cons === a + ':e', an));
    await ecrit(an + ':e', '3,2 MWh'); await ecrit(an + ':x', '2 400 L'); v.push(await G(`(()=>{const c=cur().cons[0];return cur().cons.length===1&&c.a===${an}&&c.e===3200&&c.x===23928})()`));
    await ecrit(an + ':e', 'beaucoup'); v.push(await G(`cur().cons[0].e===3200`) && /non compris/.test(await p.$eval('#toast', e => e.textContent)) && (await p.inputValue(`[data-cons="${an}:e"]`)).replace(/\D/g, '') === '3200');
    await p.click('[data-constk]'); await p.waitForTimeout(80); v.push(await G(`cur().con===Math.round(consAn(cur())[0].c)`));
    await ecrit(an + ':x', '30000'); v.push(await G(`cur().con===Math.round(33200/cur().surf)`));
    await p.waitForTimeout(850); await p.click(`[data-consdel="${an}"]`); await p.waitForTimeout(80); v.push(await G(`!cur().cons.length`) && !await p.$('#consc svg'));
    await p.waitForTimeout(850); await p.click('#undobtn'); await p.waitForTimeout(120); v.push(await G(`cur().cons.length===1&&cur().cons[0].x===30000`));
    await G(`(()=>{const x=S.parc.find(b=>b.id==='b8');ui.dossier=x.dossier;select('b8',true);ui.tab='trav';render()})()`); await p.selectOption('[data-consrefs]', '2019'); await p.waitForTimeout(80);
    v.push(await G(`(()=>{const r=consAn(cur()).find(x=>x.a===2019);return cur().conRef===Math.round(r.cc||r.c)&&refDe(cur()).a===2019})()`));
    results.push(['Consommations à l\'écran : ajout d\'une année, unités, refus d\'un texte, valeur de la fiche qui suit, suppression annulable, année de référence, lecture seule', v.every(x => x === true) && !e2.length ? true : JSON.stringify([v, e2])]);
    const w = [], [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.evaluate(() => { window.__G('exportXlsx()'); })]), x64 = require('fs').readFileSync(await d.path()).toString('base64');
    const r = await p.evaluate(async b64 => { window.__f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'export.xlsx'); return window.__G(`(async()=>{const o={},B=id=>S.parc.find(x=>x.id===id),t0=JSON.stringify(S.parc.map(b=>b.cons));
      S.parc.forEach(b=>{b.cons=[]});await readImport(window.__f);o.pv=$('ximpprev').innerText;applyImport();o.rt=JSON.stringify(S.parc.map(b=>b.cons))===t0;
      const k=XLSX.utils.book_new();XLSX.utils.book_append_sheet(k,XLSX.utils.aoa_to_sheet([['ref_batiment','annee','electricite_kWh','gaz_kWh_PCS','reseau_chaleur_kWh','autre_combustible_kWh'],['b1',2025,58000,'700 MWh','',''],['b11',2024,3200,'','','2400 L'],['b11',2023,'','','','abc'],['zz',2024,1,'','',''],['b1',2099,1,'','','']]),'Conso énergie');
      await readImport(new File([XLSX.write(k,{type:'array',bookType:'xlsx'})],'main.xlsx'));o.pv2=$('ximpprev').innerText;const n=B('b1').cons.length;applyImport();o.n=B('b1').cons.length===n;o.g=B('b1').cons.find(x=>x.a===2025).g;o.x=(B('b11').cons.find(x=>x.a===2024)||{}).x;return o})()`); }, x64);
    w.push(r.rt, /36 années de consommation|37 années de consommation/.test(r.pv), r.n, r.g === 700000, r.x === 23928, /« zz » introuvable/.test(r.pv2), /année « 2099 »/.test(r.pv2), /« abc » non compris/.test(r.pv2));
    results.push(['Consommations dans Excel : aller-retour sans perte, unités et erreurs d\'un fichier rempli à la main', w.every(x => x === true) && !e2.length ? true : JSON.stringify([w, r, e2])]);
    await ctx.close();
  }
  // Listes importées telles quelles, valeurs jamais renseignées, fiches complétées en série : trois pages en parallèle
  const suite2 = (nom, v, e) => results.push([nom, v.every(x => x === true) && !e.length ? true : JSON.stringify([v, e])]);
  const listes = async () => {
    const { page: p, errors: e2, ctx } = await open(browser, { query: '?test' }), v = [];
    // à l'écran, à côté du parc d'exemple : dossier et commune saisis, puis clic direct sur le bouton ; le nouveau dossier s'ouvre
    await p.click('#navlinks a[href="#adminpanel"]'); await p.setInputFiles('#ximp', { name: 'batiments_municipaux.csv', mimeType: 'text/csv', buffer: Buffer.from(LISTES.soissons.t, 'latin1') }); await p.waitForSelector('#ximpcom'); v.push(await p.inputValue('#ximpdos') === 'Batiments municipaux' || await p.inputValue('#ximpdos'));
    await p.fill('#ximpdos', 'Ville de Soissons'); await p.keyboard.press('Tab'); v.push(await p.evaluate(() => document.activeElement.id === 'ximpcom' || document.activeElement.id)); await p.keyboard.type('02200 Soissons'); await p.click('#ximpok'); await p.waitForTimeout(250);
    v.push(await p.evaluate(() => window.__G(`ui.dossier==='Ville de Soissons'&&ui.page==='parcband'&&inDos().length===8&&S.parc.length===19&&inDos().every(b=>/, 02200 Soissons$/.test(b.adresse))||JSON.stringify([ui.dossier,ui.page,S.parc.length,S.parc.slice(-1)[0].adresse])`)));
    suite2('Import d\'une liste à l\'écran : dossier et commune saisis, un seul clic suffit, le nouveau dossier s\'ouvre', v, e2); v.length = 0;
    await p.evaluate(L => { window.__L = L; }, LISTES);
    // fiche importée en une ligne : nom|adresse|type|année|surface|niveaux|emprise|chauffage|consommation|DPE|date|occupants|client|latitude|longitude|note, vide si la valeur est inconnue
    await p.evaluate(src => window.__G(src), `(async()=>{await needLib('xlsx');ui.admin=true;
      window.__lire=async(n,x)=>{let d;if(x.t)d=x.enc==='latin1'?Uint8Array.from([...x.t].map(c=>c.charCodeAt(0))):new TextEncoder().encode(x.t);else{const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(x.A),'Feuil1');d=XLSX.write(wb,{type:'array',bookType:'xlsx'})}await readImport(new File([d],n+'.'+x.ext));return $('ximpprev').innerText};
      window.__fic=b=>{const u=k=>estDef(b,k)?'':b[k]??'';return[b.nom,u('adresse'),u('type'),u('annee'),u('surf'),u('niv'),estDef(b,'L')?'':b.L+'x'+b.P,b.en??'',u('con'),b.dpe||'',b.dpeD||'',u('occ'),u('client'),u('lat'),u('lon'),b.note||''].join('|').replace(/\\|+$/,'')}})()`);
    const importe = (n, avant = '') => p.evaluate(src => window.__G(src), `(async()=>{S.parc=[];ui.dossier='';const pv=await window.__lire('${n}',window.__L['${n}']);${avant}applyImport();return{pv,L:S.parc.map(window.__fic),d:[...new Set(S.parc.map(b=>b.dossier))].join()}})()`);
    const attendu = {
      soissons: ['HOTEL DE VILLE|1 PLACE DES ESSAIS|Mairie|||||||||||49.38411|3.32867', 'ECOLE DU TEST|12 RUE DES TILLEULS|École|||||||||||49.381|3.321', "IMMEUBLE (13 et 15 RUE DE L'EXEMPLE)|13 et 15 RUE DE L'EXEMPLE|Logement|||||||||||49.38|3.32", 'IMMEUBLE (1bis RUE DU MODELE)|1bis RUE DU MODELE|Logement|||||||||||49.3801|3.3201',
        'IMMEUBLE (20 BLD DE LA DEMO)|20 BLD DE LA DEMO|Logement|||||||||||49.3802|3.3202', 'TENNIS COUVERTS|AVENUE DU STADE|Gymnase|||||||||||49.37|3.31', 'CHAPELLE SAINT-ESSAI|4 RUE HAUTE|Lieu de culte|||||||||||49.371|3.311', '30 ROUTE DE SOISSONS|30 ROUTE DE SOISSONS|Centre technique|||||||||||49.372|3.312'],
      suresnes: ['Groupe scolaire Essai|3 rue du Test, 92150|École|||||||||||48.8698|2.2201', "Gymnase du Test|5 avenue de l'Exemple, 92150|Gymnase|||||||||||48.87|2.221", 'Espace Démo|8 place du Modèle, 92150|Salle polyvalente|||||||||||48.871|2.222', 'Cimetière des Essais|1 rue Haute, 92150||||||||||||48.872|2.223'],
      boulogne: ['Crèche des Essais|26 rue du Test, 92100 BOULOGNE-BILLANCOURT|Crèche|||||||||||||Travaux en 2023', 'Médiathèque Démo|8 avenue du Modèle, 92100 BOULOGNE-BILLANCOURT|Médiathèque', 'Halle Exemple|place Haute, 92100 BOULOGNE-BILLANCOURT|Commerce'],
      chassieu: ['MAIRIE|60 RUE DE LA REPUBLIQUE|Mairie|1975|1040|2|40x13|||||||||Toiture refaite', 'GYMNASE ESSAI|2 CHEMIN DU TEST|Gymnase|1948|1250.5|1|44x26', 'ECOLE EXEMPLE|5 RUE DU MODELE|École|1960|900|3|34.6x17.3', 'LOCAL DEMO|RUE HAUTE|Centre technique||40||8x5'],
      cd76: ['Collège des Essais|4 rue du Test, 76000 ROUEN|Collège|||||||||||49.4431|1.0993', 'CMS Démo|12 avenue du Modèle, 76600 LE HAVRE|Centre de santé|||||||||||49.4944|0.1079', 'Centre de secours Exemple|1 route de Dieppe, 76200 DIEPPE|Centre de secours|||||||||||49.9229|1.0789'],
      gestion: ['Résidence du Test|3 rue de la Paix, 01000 Bourg-en-Bresse|Logement|1974|2450|5||gaz|231|E|2022-05-12|96|SDC Résidence du Test', 'Immeuble de bureaux Exemple|12 quai du Modèle, 01000 Bourg-en-Bresse|Bureaux|2000|1000|3||pac|98|C|2021-04-03|50|SCI Exemple', 'Pavillon Démo|7 impasse Haute, 01000 Bourg-en-Bresse|Maison individuelle|1850|140|2||fioul||||4']
    }, vu = {};
    for (const n of Object.keys(attendu)) { const r = vu[n] = await importe(n), a = attendu[n]; v.push(r.L.length === a.length && r.L.every((l, i) => l === a[i]) || JSON.stringify([n, r.L.filter((l, i) => l !== a[i])])); }
    suite2('Import : listes de bâtiments de cinq collectivités et d\'un gestionnaire lues telles quelles, cases vides laissées inconnues', v, e2); v.length = 0;
    // aperçu : colonnes reprises ou non, usage inconnu signalé, ligne de total ignorée ; dossier et commune demandés avant l'import
    v.push(/Non reprises : Geo Shape, Accessibilité, Catégorie d'ERP\./.test(vu.suresnes.pv) && /1 bâtiment sans usage reconnu/.test(vu.suresnes.pv) || vu.suresnes.pv, !/Commune/.test(vu.suresnes.pv) && /Commune de ces adresses/.test(vu.soissons.pv), /3 bâtiments nouveaux/.test(vu.gestion.pv), vu.gestion.d === 'Mon parc' || vu.gestion.d);
    const r = await importe('soissons', `const f=(id,t)=>{$(id).value=t;$(id).dispatchEvent(new Event('change',{bubbles:true}))};f('ximpcom','02200 Soissons');f('ximpdos','Ville de Soissons');`);
    v.push(r.d === 'Ville de Soissons' && r.L[0].startsWith('HOTEL DE VILLE|1 PLACE DES ESSAIS, 02200 Soissons|') && r.L[2].startsWith("IMMEUBLE (13 et 15 RUE DE L'EXEMPLE)|") || JSON.stringify(r));
    // même liste importée deux fois : fiches mises à jour, pas doublées, et les valeurs saisies entre-temps restent, commune comprise
    v.push(await p.evaluate(src => window.__G(src), `(async()=>{const b=S.parc[1];b.surf=640;vuDef(b,'surf');ui.dossier=b.dossier;await window.__lire('soissons',window.__L.soissons);$('ximpdos').value=b.dossier;$('ximpdos').dispatchEvent(new Event('change',{bubbles:true}));const pv=$('ximpprev').innerText;applyImport();return/0 bâtiment nouveau, 8 mis à jour/.test(pv)&&S.parc.length===8&&S.parc[1].surf===640&&!estDef(S.parc[1],'surf')&&S.parc[0].adresse==='1 PLACE DES ESSAIS, 02200 Soissons'||JSON.stringify([pv.slice(0,200),S.parc.length,S.parc[0].adresse])})()`));
    suite2('Import d\'une liste : aperçu, dossier et commune demandés, seconde lecture du même fichier sans doublon', v, e2); v.length = 0;
    // export Excel du modèle : les valeurs inconnues sortent vides et restent inconnues au retour
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.evaluate(() => { window.__G('exportXlsx()'); })]), x64 = require('fs').readFileSync(await d.path()).toString('base64');
    v.push(await p.evaluate(async b64 => { window.__f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'export.xlsx'); return window.__G(`(async()=>{const a=S.parc.map(b=>window.__fic(b)),df=S.parc.map(b=>b.def.join());await readImport(window.__f);applyImport();const maj=S.parc.map(b=>window.__fic(b)).join()===a.join()&&S.parc.map(b=>b.def.join()).join('/')===df.join('/');
      S.parc=[];await readImport(window.__f);applyImport();const b=S.parc.map(x=>window.__fic(x));return maj&&b.join()===a.join()&&S.parc.every(x=>estDef(x,'annee')&&estDef(x,'con')&&!estDef(x,'lat'))||JSON.stringify([maj,a.filter((x,i)=>x!==b[i]),b.filter((x,i)=>x!==a[i])])})()`); }, x64));
    suite2('Import et export Excel : position gardée, valeurs inconnues exportées vides et toujours inconnues au retour', v, e2);
    await ctx.close();
  };
  const fiches = async () => {
    const { page: p, errors: e2, ctx } = await open(browser, { query: '?test' }), G = c => p.evaluate(x => window.__G(x), c);
    const calc = () => {
      const R = [], t = (name, fn) => { try { const r = fn(); R.push([name, r === true ? true : typeof r === 'string' ? r : JSON.stringify(r)]); } catch (e) { R.push([name, 'exception : ' + e.message]); } };
      const near = (a, b, e = 1e-6) => Math.abs(a - b) < e, AJ = '2027-01-02';
      t('Valeurs inconnues : aucune fiche de l\'exemple n\'est concernée, toutes gardent leur classe', () => S.parc.every(b => !b.def && !sansRel(b) && clsB(score(b))[0] === cls(score(b).G)[0] && !defTxt(b) && !idMiss(b)) && $('lgev').hidden || S.parc.filter(b => b.def || sansRel(b)).map(b => b.nom));
      const F = [{ t: 'fissure', face: 'S', u: .2, v: .5, l: 3, ouv: 1.2 }, { t: 'infiltration', face: 'T', u: .3, v: .4, w: 2, h: 2 }, { t: 'deperdition', face: 'S', u: .5, v: .5, w: 25, h: 5 }, { t: 'deperdition', face: 'N', u: .5, v: .5, w: 25, h: 5 }];
      ui.admin = true; const mk = (nom, o, des) => { const b = newBuilding('Fiches incomplètes'); b.nom = nom; Object.assign(b, o); vuDef(b, ...Object.keys(o)); dimTyp(b); b.des = (des || []).map(d => ({ id: uid(), ...d })); return normB(b); };
      const vide = mk('Bâtiment sans rien', {}), ssSurf = mk('École sans surface', { type: 'École', annee: 1965, en: 'gaz' }, F), ssCon = mk('École sans consommation', { type: 'École', annee: 1965, surf: 2500, en: 'gaz' }, F), ssType = mk('Salle sans usage', { annee: 1938, surf: 1400, en: 'fioul', con: 210 }, F), imp = mk('École importée', { type: 'École', annee: 1975, surf: 1800, en: 'gaz' }), B = [vide, ssSurf, ssCon, ssType, imp];
      t('Fiche vide : ni indice, ni obligation, ni échéance, ni montant', () => { const s = score(vide), m = s.m, r = [gVu(s), gTx(s), clsB(s)[0], invSplit(investig(vide, s))[1].length, echeances([vide], AJ).length, dtSoumis(vide), bacs(vide), factOf(vide, m), gesT(vide, m), dpeIdxOf(m), a0Of(vide, m)]; return JSON.stringify(r) === JSON.stringify([false, '–', 'À évaluer', 0, 0, false, null, null, null, null, null]) || r; });
      t('Surface inconnue : seuil du décret tertiaire, facture et travaux au m² non calculés, puis calculés dès qu\'elle est saisie', () => {
        const ids = recoT(ssSurf, meas(ssSurf)).map(x => x.id), x = costTot(costLines(ssSurf, ids)), a = [dtSoumis(ssSurf), dtInc(ssSurf), factOf(ssSurf, meas(ssSurf), 1), x.mq, echeances([ssSurf], AJ).some(e => /tertiaire/.test(e.t)), ppiMq(B).includes(ssSurf), idMiss(ssSurf)], c = JSON.parse(JSON.stringify(ssSurf)); c.surf = 1200; vuDef(c, 'surf'); dimTyp(c); const y = costTot(costLines(c, ids));
        return !a[0] && a[1] && a[2] === null && a[3] && !a[4] && a[5] && /surface/.test(a[6]) && dtSoumis(c) && !dtInc(c) && !y.mq && y.ttc > x.ttc && factOf(c, meas(c), 1) > 0 && echeances([c], AJ).some(e => /tertiaire/.test(e.t)) && !ppiMq([c]).length || [a, x, y, c.def]; });
      t('Type inconnu : soumis au décret tertiaire seulement peut-être (au-delà de 1 000 m²), ni étiquette DPE ni 19 °C', () => { const g = mk('Petit', { surf: 400 }), r = [dtSoumis(ssType), dtInc(ssType), dtInc(g), dtInc(mk('Logement', { type: 'Logement social' })), idMiss(ssType)]; S.parc = S.parc.filter(b => B.includes(b) || b.dossier !== 'Fiches incomplètes'); return r.slice(0, 4).join() === 'false,true,false,false' && /type/.test(r[4]) || r; });
      t('Consommation inconnue : indice, décret tertiaire et totaux sans elle, scénarios chiffrés avec la consommation type de l\'usage et sans « le moins cher »', () => {
        const s = score(ssCon), m = s.m, c = scnCalc(ssCon, s), h = hypTxt(ssCon, m), e = ppiEffect(B, ppiPlan(B, 1e5, 3)).e0, a = [m.cd, m.con, s.n.con, dtCalc(ssCon, m), factOf(ssCon, m), dpeIdxOf(m), c.best, e.nmwh], b = JSON.parse(JSON.stringify(ssCon)); b.con = 180; vuDef(b, 'con'); const c2 = scnCalc(b);
        return !!a[0] && a[1] === 97 && a[2] == null && a[3] === null && a[4] === null && a[5] === null && a[6] === null && a[7] === 1 && factOf(ssCon, m, 1) > 0 && c.X.length > 1 && /consommation type \(97.kWh\/m²\/an, médiane des écoles\), deux niveaux et des façades estimées/.test(h) && c2.best !== null && !/consommation type/.test(hypTxt(b, meas(b))) && dtCalc(b, meas(b)) !== null || [a, h, c2.best]; });
      t('Consommation type selon l\'usage (médianes OPERAT 2024, moyennes pour les piscines et les logements)', () => {
        const r = ['Résidence de tourisme', 'EHPAD', 'Logement social', 'Copropriété', 'Crèche', 'Collège', 'École', 'Université', 'Piscine', 'Gymnase', 'Médiathèque', 'Salle polyvalente', 'Centre de santé', 'Mairie', 'Bureaux', 'Restaurant scolaire', 'Hôtel', 'Hôtel de ville', 'Commerce', 'Centre technique', 'Lieu de culte'].map(type => conTyp({ type })).join();
        return r === '137,161,155,155,114,91,97,100,626,100,97,99,91,97,97,97,168,97,101,57,130' && /130.kWh\/m²\/an, moyenne des bâtiments tertiaires/.test(conTypT({ type: 'École', def: ['type'] })) && /moyenne des logements/.test(conTypT({ type: 'Logement' })) || [r, conTypT({ type: 'École', def: ['type'] })]; });
      t('Dimensions inconnues : rectangle deux fois plus long que large d\'après la surface et les niveaux ; celles qui sont saisies ne bougent pas', () => {
        const d = o => { const b = { niv: 2, L: 30, P: 15, ...o }; dimTyp(b); return [b.L, b.P]; }, a = d({ surf: 1800, def: ['L', 'P'] }), b = d({ surf: 1800, L: 50, def: ['P'] }), c = d({ surf: 1800, L: 41, P: 12, def: [] }), e = d({ surf: 1000, def: ['surf', 'L', 'P'] });
        return near(a[0] * a[1], 1000, 15) && near(a[0] / a[1], 2, .02) && b[0] === 50 && b[1] === 20 && c.join() === '41,12' && e.join() === '30,15' || [a, b, c, e]; });
      t('Consommation reprise de la dernière année complète du tableau quand la fiche n\'en a pas', () => { const b = JSON.parse(JSON.stringify(ssCon)), an = consY(); b.cons = consNorm([{ a: an, e: 50000, g: 250000 }, { a: an - 1, e: 52000, g: 260000 }]); const r = consAuto(b); return r === true && b.con === Math.round(consAn(b).find(x => x.a === an).c) && !estDef(b, 'con') && !consAuto(b) || [r, b.con, b.def]; });
      t('Totaux du dossier : nombre de bâtiments pris en compte quand une surface manque', () => /1.400 m² \(surface connue pour 1 bâtiment sur 2\)/.test(sfTot([ssType, ssSurf])) && sfTot([ssSurf, vide]) === 'surfaces à renseigner' && /^3.200 m²$/.test(sfTot([ssType, imp])) || [sfTot([ssType, ssSurf]), sfTot([ssSurf, vide]), sfTot([ssType, imp])]);
      t('« À évaluer » : bâtiment jamais inspecté, sauf relevé, désordre saisi ou usage déjà préoccupant', () => {
        const k = f => { const b = JSON.parse(JSON.stringify(imp)); f(b); return [sansRel(b), clsB(score(b))[0]].join(); }, h = t => b => b.hist.push({ id: uid(), d: '2026-05-04', t, txt: 'x' });
        const r = [k(() => {}), k(h('Étude documentaire')), k(h('Inspection drone')), k(h('Inspection visuelle')), k(b => b.des.push({ id: uid(), t: 'fissure', face: 'S', u: .5, v: .5, l: 1, ouv: .1 })), k(b => { b.con = 600; b.dpe = 'G'; b.occ = 400; vuDef(b, 'con', 'occ'); })];
        return r.slice(0, 5).join('|') === 'true,À évaluer|true,À évaluer|false,Surveillance|false,Surveillance|false,Surveillance' && /^true,(À programmer|Prioritaire)$/.test(r[5]) || r; });
      return R;
    };
    results.push(...await p.evaluate(src => window.__G(src), `(${calc.toString()})()`));
    // à l'écran : champ vidé puis rempli, position en deux temps, travaux réalisés sans montant, tuiles et légende du parc
    const v = [], pause = n => p.waitForTimeout(n), champ = async (k, t) => { await p.fill(`#fid [data-f="${k}"]`, t); await p.keyboard.press('Tab'); await pause(90); };
    await G(`(()=>{const b=S.parc.find(x=>x.nom==='École importée');ui.dossier=b.dossier;ui.ix={id:true,geo:true};changed();select(b.id,true);return 1})()`); await pause(250);
    v.push(await G(`/À évaluer/.test($('fhead').innerText)&&/d'après la fiche/.test($('maqh').textContent)&&!/Surveillance/.test($('fiche-band').innerText)||$('fhead').innerText`));
    await champ('surf', ''); v.push(await G(`estDef(cur(),'surf')&&!dtSoumis(cur())&&document.querySelector('#fid [data-f="surf"]').value===''||JSON.stringify(cur().def)`));
    await champ('surf', '2400'); v.push(await G(`!estDef(cur(),'surf')&&cur().surf===2400&&dtSoumis(cur())&&Math.abs(cur().L*cur().P-2400/.9/2)<20||JSON.stringify([cur().surf,cur().L,cur().P])`));
    await champ('lat', '50.29'); v.push(await G(`estDef(cur(),'lat')&&document.querySelector('#fid [data-f="lat"]').value==='50.29'||document.querySelector('#fid [data-f="lat"]').value`));
    await champ('lon', '2.78'); v.push(await G(`!estDef(cur(),'lat')&&cur().lat===50.29&&cur().lon===2.78||JSON.stringify([cur().lat,cur().lon,cur().def])`));
    await G(`(()=>{const b=S.parc.find(x=>x.nom==='École sans surface');select(b.id,true);ui.tab='trav';drawTabs(b,score(b));return 1})()`); await pause(200); await p.locator('#fbottom [data-fait]:visible').first().click(); await pause(150);
    v.push(await G(`(()=>{const b=cur(),t=b.hist[b.hist.length-1].txt;return b.faits.length===1&&b.faits[0].c===null&&/travaux réalisés\\.$/.test(t)&&document.querySelector('[data-fc]').value===''||JSON.stringify([b.faits,t])})()`));
    await G(`(showPage('parcband'),1)`); await pause(200); v.push(await p.evaluate(() => /6.300 m²\s+surface du parc \(3\/5\)[^]*\(3 à vérifier\)/.test(document.getElementById('kpi').innerText) && !document.getElementById('lgev').hidden && /À évaluer/.test(document.getElementById('rank').innerText) && /–/.test([...document.querySelectorAll('#rank .row')].find(r => /sans rien/.test(r.innerText)).querySelector('.sc').textContent)) || await p.evaluate(() => document.getElementById('kpi').innerText));
    suite2('Fiche incomplète à l\'écran : champ vidé de nouveau inconnu, position en deux temps, travaux réalisés sans montant inventé, totaux du parc', v, e2); v.length = 0;
    // rapport PDF d'un bâtiment jamais inspecté : pas de classe « Surveillance », pas de plan de désordres ; sans aucune obligation, l'annexe de méthode garde sa propre page après les plans
    await G(`(()=>{const b=newBuilding('Fiches incomplètes');b.nom='Une fissure';b.des=[{id:uid(),t:'fissure',face:'S',u:.4,v:.5,l:1,ouv:.3}];return 1})()`);
    const pdf = nom => p.evaluate(src => window.__G(src), `(async()=>{await needLib('pdf');const f0=snapFor,k0=pdfKit,s0=saveFile;let K;snapFor=()=>null;pdfKit=()=>{const k=k0();K=K||k;return k};saveFile=async()=>{};try{await makePDF(S.parc.find(x=>x.nom===${JSON.stringify(nom)}))}finally{snapFor=f0;pdfKit=k0;saveFile=s0}
      return K.doc.internal.pages.slice(1).map(q=>q.filter(l=>/ Tj/.test(l)).map(l=>(l.match(/\\((.*)\\) Tj/)||['',''])[1]))})()`);
    const A = await pdf('École importée'), D = await pdf('Une fissure'), tit = D.map(q => q[0].replace(/\u00a0/g, ' '));
    v.push(A.flat().includes('À évaluer') && !A.flat().includes('Surveillance') && !A.some(q => q[0] === 'Façades et toiture') && A.length <= 8 || JSON.stringify(A.map(q => q[0])), tit.includes('Façades et toiture') && tit.includes('Annexe : méthode') && !tit.some(x => /^Annexe : détail/.test(x)) || JSON.stringify(tit));
    suite2('Rapport PDF d\'un bâtiment jamais inspecté : « À évaluer » et non « Surveillance », annexe sur sa propre page', v, e2);
    await ctx.close();
  };
  const serie = async () => {
    const { page: p, errors: e2, ctx } = await open(browser, { query: '?test' }), G = c => p.evaluate(x => window.__G(x), c), v = [], pause = n => p.waitForTimeout(n), REG = /data\.geopf\.fr|api\.bdnb\.io|georisques|data\.ademe\.fr|france-chaleur/;
    const J = (r, o) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) }), dit = u => decodeURIComponent(u).replace(/\+/g, ' ');
    // quatre adresses connues : l'école, l'immeuble d'à côté, une place où un lieu porte le nom de la fiche, une place sans rien
    const lilas = Q.adresse('4 Rue des Lilas 62000 Arras', '4 Rue des Lilas'); lilas.geometry = { type: 'Point', coordinates: [Q.LO + .000732, Q.LA] }; lilas.properties.id = '62041_9999_00004';
    const ban = (r, u) => { const q = dit(u); return J(r, Q.FC(/Ferry/.test(q) ? [Q.adresse('12 Rue Jules Ferry 62000 Arras', '12 Rue Jules Ferry')] : /Lilas/.test(q) ? [lilas] : /place/.test(q) ? [Q.adresse('Place de la Mairie 62000 Arras', 'Place de la Mairie', 'street')] : [])); }, BG = { batiment_groupe_id: 'bdnb-bg-TEST-0001' };
    const services = { ban, rnb: [{ rnb_id: 'QBAAG16VCJWA', ...BG }], parAdresse: [], elec: Q.R.elec.map(x => ({ ...x, ...BG })), gaz: Q.R.gaz.map(x => ({ ...x, ...BG })) };
    const parc = (com, L = [['École Jules Ferry', '12 rue Jules Ferry'], ['Résidence des Lilas', '4 rue des Lilas'], ['Groupe scolaire Jules Ferry', 'place Victor Hugo'], ['Salle des fêtes', 'place de la Mairie'], ['Ancien dépôt', 'chemin inconnu']]) => G(`(()=>{ui.admin=true;S.parc=[];ui.dossier="Ville d'essai";${JSON.stringify(L)}.forEach(([n,a])=>{const b=newBuilding(ui.dossier);b.nom=n;b.adresse=a+${JSON.stringify(com)};vuDef(b,'adresse')});changed();showPage('parcband');render();return 1})()`);
    const lance = async () => { await p.click('#lotb [data-lot]'); await G('ui.lot.pause=10,1'); }, fini = () => p.waitForFunction(() => window.__G('!!ui.lot&&ui.lot.et==="fin"'), null, { timeout: 15000 }), texte = s => p.locator(s).innerText();
    const vus = await Q.routes(p, services); await parc(', 62000 Arras'); await pause(150);
    v.push(/5 fiches sont incomplètes/.test(await texte('#lotb'))); await lance(); v.push(!(await p.$('#lotcom')) && /Chercher 5 bâtiments/.test(await texte('#lotok'))); await p.click('#lotok'); await fini(); await pause(60);
    v.push(/^1 fiche prête, 2 à vérifier, 2 sans résultat\.$/.test((await texte('#lotr > p')).trim()) || await texte('#lotr > p'));
    v.push(await G(`(()=>{const r=n=>ui.lot.R[S.parc.find(b=>b.nom===n).id],a=r('École Jules Ferry'),b=r('Résidence des Lilas'),c=r('Groupe scolaire Jules Ferry'),d=r('Salle des fêtes'),e=r('Ancien dépôt');
      return a.x.k==='BATIMENT1'&&!a.coch&&/même bâtiment que la fiche « Groupe scolaire Jules Ferry »/.test(a.dt.join())&&b.x.k==='BATIMENT40'&&b.coch&&!b.dt.length&&c.x.k==='BATIMENT1'&&/trouvé par son nom/.test(c.dt.join())&&/à choisir sur le plan/.test(d.pb)&&e.pb==='adresse introuvable'||JSON.stringify([a.dt,b.dt,b.x&&b.x.k,c.dt,d.pb,e.pb])})()`));
    // deux bâtiments différents lus en une seule demande à la base nationale ; l'immeuble, sans correspondance, garde les valeurs de l'IGN
    v.push(vus.filter(u => /batiment_groupe_complet/.test(u)).length === 1 && vus.some(u => /rnb_id=in\.\("QBAAG16VCJWA"/.test(dit(u))) || JSON.stringify(vus.map(dit).filter(u => /bdnb/.test(u))));
    await p.click('#lotok'); await pause(200); v.push(await G(`(()=>{const b=S.parc.find(x=>x.nom==='Résidence des Lilas'),o=S.parc.find(x=>x.nom==='École Jules Ferry');return b.niv===5&&b.L===40&&b.P===14&&/Logement/.test(b.type)&&!estDef(b,'surf')&&/Fiche complétée/.test(b.hist[0].txt)&&b.hist[0].t==='Étude documentaire'&&estDef(o,'surf')&&!o.orig&&$('lot').open||JSON.stringify([b,o.def])})()`));
    // l'autre fiche est validée à la main, puis « Annuler » la remet comme avant
    await p.locator('#lotr input[data-lotc]').first().check(); v.push(/Compléter 1 fiche/.test(await texte('#lotok'))); await pause(850); await p.click('#lotok'); await pause(200);
    v.push(await G(`(()=>{const o=S.parc.find(x=>x.nom==='École Jules Ferry');return o.type==='École'&&o.annee===1964&&o.surf===1340&&o.con===103&&o.en==='gaz'&&o.cons.length===7&&o.client==="Commune d'Arras"&&o.def.join()==='occ,temp,hum,co2'||JSON.stringify(o)})()`));
    await p.click('#lotno'); await pause(60); await p.click('#undobtn'); await pause(150); v.push(await G(`(()=>{const o=S.parc.find(x=>x.nom==='École Jules Ferry');return estDef(o,'surf')&&!o.orig&&!estDef(S.parc.find(x=>x.nom==='Résidence des Lilas'),'niv')&&ui.lot===null||JSON.stringify(o)})()`));
    suite2('Compléter une liste depuis les adresses : fiches prêtes, à vérifier ou sans résultat, validation puis annulation', v, e2); v.length = 0;
    // commune demandée quand la liste n'en a pas ; surface déjà connue très différente : à vérifier
    await p.unroute(REG); const vus2 = await Q.routes(p, services); await parc('', [['École Jules Ferry', '12 rue Jules Ferry'], ['Résidence des Lilas', '4 rue des Lilas']]); await G(`(()=>{const b=S.parc[1];b.surf=300;vuDef(b,'surf');changed();return 1})()`); await pause(150); await lance(); await p.fill('#lotcom', '62000 Arras'); await p.click('#lotok'); await fini(); await pause(60);
    v.push(vus2.filter(u => /geocodage/.test(u)).every(u => /, 62000 Arras/.test(dit(u)))); v.push(await G(`(()=>{const[a,b]=S.parc.map(x=>ui.lot.R[x.id]);return a.coch&&!b.coch&&/surface de la fiche : 300 m², estimée à/.test(b.dt.join().replace(/\\u00a0/g,' '))||JSON.stringify([a.dt,b.dt])})()`));
    await p.click('#lotok'); await pause(200); v.push(await G(`S.parc[0].adresse==='12 Rue Jules Ferry, 62000 Arras'&&S.parc[1].adresse==='4 rue des Lilas'||S.parc.map(b=>b.adresse).join('|')`)); await p.keyboard.press('Escape'); await pause(60);
    // recherche arrêtée par la personne, puis service en panne : ce qui est trouvé reste proposé, le reste est dit
    let libre; const porte = new Promise(r => { libre = r; }); await p.unroute(REG); await Q.routes(p, { ...services, ban: async (r, u) => { await porte; return ban(r, u); } }); await parc(', 62000 Arras'); await pause(150); await lance(); await p.click('#lotok'); await pause(80); await p.click('#lotst'); libre(); await fini(); await pause(60);
    v.push(/1 non cherchée/.test(await texte('#lotr > p')) && !(await p.isVisible('#lotst')) || await texte('#lotr > p')); await p.click('#lotno'); await pause(60);
    await p.unroute(REG); await Q.routes(p, { ban: null }); await parc(', 62000 Arras', Array.from({ length: 9 }, (_, i) => ['Bâtiment ' + i, i + 1 + ' rue Jules Ferry'])); await pause(150); await lance(); await p.click('#lotok'); await fini(); await pause(60);
    v.push(/sans résultat/.test(await texte('#lotr > p')) && /non cherchées/.test(await texte('#lotr > p')) && await p.isDisabled('#lotok') || await texte('#lotr > p')); await p.click('#lotno');
    await p.unroute(REG); await Q.routes(p, { ...services, rnb: null, parAdresse: null, bdnb: null }); await parc(', 62000 Arras'); await pause(150); await lance(); await p.click('#lotok'); await fini(); await pause(60);
    v.push(/La base nationale des bâtiments n'a pas répondu/.test(await texte('#lotr > p')) && /1965/.test(await texte('#lotr')) || await texte('#lotr')); await p.click('#lotno');
    suite2('Compléter une liste : commune demandée, surface incohérente signalée, arrêt à la demande, service en panne', v, e2);
    await ctx.close();
  };
  await Promise.all([listes(), fiches(), serie()]);
  // Partir de zéro : dossiers supprimés un à un, page de départ, annulation, premier import, exemple
  {
    const { page: p, errors: e2, ctx } = await open(browser, { query: '?test' }), G = c => p.evaluate(x => window.__G(x), c), v = [];
    const vider = async () => { await p.click('#navlinks a[href="#adminpanel"]'); for (let i = 0; i < 5 && await p.$('[data-deld]'); i++) { await p.click('[data-deld]'); await p.click('#cyes'); await p.waitForTimeout(150); } };
    await vider();
    v.push(await p.evaluate(() => [...document.querySelectorAll('#navlinks a')].filter(a => a.offsetParent).map(a => a.textContent.trim()).join() === 'Commencer,Paramètres,Méthode' && /Commencer avec vos bâtiments/.test(document.getElementById('fhead').innerText) && !document.getElementById('dosbar').offsetParent && !document.getElementById('v3d').offsetParent));
    await p.click('#undobtn'); await p.waitForTimeout(150); v.push(await G(`S.parc.length>0&&!document.body.classList.contains('vide')`));
    await vider();
    await p.setInputFiles('[data-deb="xl"]', { name: 'liste.csv', mimeType: 'text/csv', buffer: Buffer.from('nom;adresse;type;annee;surface_m2\nÉcole Jules Ferry;1 rue des Écoles, 62000 Arras;École;1968;1450\nMairie;2 place de la Mairie, 62000 Arras;Mairie;1905;620\n') });
    await p.waitForSelector('#ximpok'); await p.click('#ximpok'); await p.waitForTimeout(250);
    v.push(await G(`S.parc.length===2&&ui.page==='parcband'&&$('rank').children.length===2&&!/exemple/.test($('foot').textContent.split('Version')[0])`));
    await vider(); await p.click('[data-deb="demo"]'); await p.waitForTimeout(250); v.push(await G(`S.parc.length>5&&ui.page==='parcband'&&/mesures d'exemple/.test($('foot').textContent)`));
    await vider(); await p.click('[data-deb="un"]'); await p.click('#adrman'); await p.waitForTimeout(250); v.push(await G(`S.parc.length===1&&ui.page==='fiche-band'&&cur().dossier==='Mon parc'&&!document.body.classList.contains('vide')&&!!$('fnom')`));
    results.push(['Parc vide : dossiers supprimés (et remis par « Annuler »), page de départ, premier import, exemple, premier bâtiment', v.every(x => x === true) && !e2.length ? true : JSON.stringify([v, e2])]);
    await ctx.close();
  }
  await browser.close();
  let ko = 0;
  errors.forEach(e => { ko++; console.log('  ÉCHEC erreur JS → ' + e); });
  for (const [name, r] of results) { if (r === true) console.log('  ok   ' + name); else { ko++; console.log('  ÉCHEC ' + name + ' → ' + r); } }
  console.log(`${results.length - ko + errors.length}/${results.length + errors.length} tests réussis`);
  process.exit(ko ? 1 : 0);
})();
