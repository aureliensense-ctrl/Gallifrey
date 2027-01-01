// Quartier fictif autour d'un point d'Arras : réponses des services publics utilisés par la recherche d'adresse
// (adresse, bâtiments et lieux de la Géoplateforme de l'IGN, base nationale des bâtiments du CSTB), au format réel,
// pour tester sans réseau. `routes(page, {…})` les sert à la page ; une clé mise à null simule une panne du service.
const LA = 50.2931, LO = 2.7773, M = 20037508.342789244;
const f = LA * Math.PI / 180, w = 1 - .00669438 * Math.sin(f) ** 2, kx = Math.cos(f) / Math.sqrt(w), ky = Math.cos(f) * (1 - .00669438) / w ** 1.5;
const X0 = LO * M / 180, Y0 = Math.log(Math.tan((90 + LA) * Math.PI / 360)) * 6378137;
// mètres autour de l'adresse (x vers l'est, y vers le nord) → coordonnées de la carte, avec l'altitude comme dans la BD TOPO
const pt = (x, y) => [+(X0 + x / kx).toFixed(2), +(Y0 + y / ky).toFixed(2), 62.1];
const poly = (P, a, cx, cy) => { const t = a * Math.PI / 180, R = P.map(([x, y]) => pt(cx + x * Math.cos(t) - y * Math.sin(t), cy + x * Math.sin(t) + y * Math.cos(t))); return [[...R, R[0]]]; };
const rect = (L, l) => [[-L / 2, -l / 2], [L / 2, -l / 2], [L / 2, l / 2], [-L / 2, l / 2]];
const bat = (k, P, a, cx, cy, p) => ({ type: 'Feature', id: 'batiment.' + k, geometry: { type: 'MultiPolygon', coordinates: [poly(P, a, cx, cy)] }, properties: { cleabs: 'BATIMENT' + k, nature: 'Indifférenciée', usage_1: 'Résidentiel', usage_2: null, construction_legere: false, etat_de_l_objet: 'En service', date_d_apparition: '1932-01-01', nombre_d_etages: 2, nombre_de_logements: 1, hauteur: 6.1, materiaux_des_murs: '45', materiaux_de_la_toiture: '10', identifiants_rnb: 'A' + String(k).padStart(11, 'B'), ...p } });
// école en L de 44 × 30 m (ailes de 12 m, 744 m² au sol), façade sur rue au sud-ouest ; préau, gymnase, rangée de maisons, immeuble
const ecole = bat(1, [[-22, -15], [22, -15], [22, -3], [-10, -3], [-10, 15], [-22, 15]], -28, 4, 22, { usage_1: 'Indifférencié', hauteur: 7.9, nombre_de_logements: null, date_d_apparition: '1965-01-01', identifiants_rnb: 'QBAA-G16V-CJWA' });
const preau = bat(2, rect(14, 6), -28, 16, 40, { usage_1: 'Annexe', construction_legere: true, nombre_d_etages: null, hauteur: 3.4, nombre_de_logements: null, identifiants_rnb: null });
const gymnase = bat(3, rect(26, 16), -28, -34, 30, { usage_1: 'Sportif', nombre_d_etages: null, hauteur: 8.2, nombre_de_logements: null });
const maisons = Array.from({ length: 9 }, (_, i) => { const t = -28 * Math.PI / 180, d = -44 + i * 11; return bat(10 + i, rect(8.6, 10.4), -28, -9 + d * Math.cos(t), -36 + d * Math.sin(t), {}); });
const immeuble = bat(40, rect(40, 14), 62, 52, -2, { nombre_d_etages: 5, hauteur: 15.2, nombre_de_logements: 36 }), abri = bat(42, rect(4, 3), -28, -20, 6, { nombre_d_etages: null, hauteur: 2.3 });
const lieu = { type: 'Feature', id: 'zai.1', geometry: { type: 'MultiPolygon', coordinates: [poly(rect(64, 62), -28, 2, 26)] }, properties: { cleabs: 'SURFACTI1', categorie: 'Science et enseignement', nature: 'Enseignement primaire', nature_detaillee: 'Groupe scolaire', toponyme: 'Groupe scolaire Jules Ferry', fictif: false, etat_de_l_objet: 'En service' } };
const FC = features => ({ type: 'FeatureCollection', features });
const adresse = (label, name, type = 'housenumber', score = .94) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [LO, LA] }, properties: { label, score, name, postcode: '62000', city: 'Arras', citycode: '62041', id: type === 'housenumber' ? '62041_1234_00012' : '62041_1234', type } });
const conso = L => L.map((c, i) => ({ millesime: String(2024 - i), conso_tot: c }));
const R = {
  ban: FC([adresse('12 Rue Jules Ferry 62000 Arras', '12 Rue Jules Ferry'), adresse('12 Rue Jules Ferry 62223 Saint-Laurent-Blangy', '12 Rue Jules Ferry', 'housenumber', .7)]),
  bat: FC([ecole, preau, gymnase, ...maisons, immeuble, abri]), lieux: FC([lieu]),
  rnb: [{ batiment_groupe_id: 'bdnb-bg-TEST-0001' }],
  bdnb: [{ batiment_groupe_id: 'bdnb-bg-TEST-0001', annee_construction: 1964, nb_niveau: 2, nb_log: null, usage_principal_bdnb_open: 'Tertiaire', surface_emprise_sol: 890, classe_bilan_dpe: null, date_reception_dpe: null, type_energie_chauffage: null, type_generateur_chauffage: null, type_energie_chauffage_tertiaire: 'gaz', type_generateur_chauffage_tertiaire: 'chaudiere gaz standard', l_denomination_proprietaire: ['COMMUNE D ARRAS'], contrainte_urbanisme_ac1: true, distance_monument_historique: 320, denomination_monument_historique: 'Beffroi' }],
  elec: conso([31200, 32900, 33800, 30100, 26400, 35600, 36100]), gaz: conso([148000, 151300, 163900, 186000, 158200, 192400, 189700]), reseau: []
};
async function routes(page, panne = {}) {
  const T = { ...R, ...panne }, vus = [], J = (r, v) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(v) });
  await page.route(/data\.geopf\.fr|api\.bdnb\.io|georisques|data\.ademe\.fr|france-chaleur/, r => {
    const u = r.request().url(); vus.push(u);
    const v = /geocodage/.test(u) ? T.ban : /BDTOPO_V3:batiment/.test(u) ? T.bat : /zone_d_activite/.test(u) ? T.lieux : /batiment_construction/.test(u) ? T.rnb : /rel_batiment_groupe_adresse/.test(u) ? T.parAdresse : /batiment_groupe_complet/.test(u) ? T.bdnb
      : /dle_elec/.test(u) ? T.elec : /dle_gaz/.test(u) ? T.gaz : /dle_reseaux/.test(u) ? T.reseau : /dpe01tertiaire|dpe03existant/.test(u) ? T.dpe : /eligibility/.test(u) ? T.chaleur : /georisques/.test(u) ? T.georisques : null;
    if (/wms-r/.test(u) && T.photo) return r.fulfill({ contentType: 'image/png', body: T.photo });
    return typeof v === 'function' ? v(r, u) : v ? J(r, v) : r.abort();
  });
  return vus;
}
module.exports = { routes, R, FC, bat, rect, poly, adresse, conso, LA, LO };
