# Gallifrey Droning Diagnostic

Outil numérique du projet Gallifrey Droning Diagnostic (Olympiades climat et innovation, CESI Arras, groupe 5).

Site : https://aureliensense-ctrl.github.io/Gallifrey/

Démonstration (jury, QR code) : https://aureliensense-ctrl.github.io/Gallifrey/?demo ouvre une visite guidée en 8 étapes, environ 3 minutes : parc vu du drone, classement, pondération, fiche du bâtiment le plus prioritaire, maquette 3D, notes, travaux simulés, plan pluriannuel. Le bouton « Visite guidée en 3 minutes » en haut de la page la lance aussi.
QR code de cette adresse, à imprimer sur un poster ou une diapositive : `icons/qr-demo.png` (656 × 656 pixels) ou `icons/qr-demo.svg` (vectoriel).

Outil de diagnostic du bâti par drone (LiDAR, caméra thermique, sondes) : indice de priorité P = α × état physique + β × performance & confort + γ × enjeux, maquette 3D, préconisations de travaux chiffrées, contexte du site (Géorisques, ADEME), plans à jour, rapports PDF et export IFC.

Le site tient dans un seul fichier, `index.html`. Les données de démonstration sont fictives. Les données saisies restent dans le navigateur de chaque visiteur.

Sur le terrain, le site s'installe comme une application (menu du navigateur → « Installer » ou « Ajouter à l'écran d'accueil ») : après une première visite avec réseau, il fonctionne sans connexion, maquette 3D et rapports PDF compris (`sw.js`, `manifest.webmanifest`, `icons/`). Seules les bases publiques (Géorisques, ADEME, IGN) demandent le réseau.

## Ce que fait le site

- **Navigation en onglets** : chaque lien du menu (Parc, Plan de travaux, Mode opératoire, Fiche bâtiment, Documents, Paramètres, Méthode) affiche sa partie à la place de la précédente.
- **Parc** : plan du dossier, bâtiments colorés selon leur priorité, classement par indice P, curseurs de pondération et préréglages (sécurité, énergie, usagers, après catastrophe).
- **Fiche bâtiment** : notes de 0 à 100 par mesure, calcul de l'indice détaillé, alerte sécurité (fissure ou flèche au-delà du seuil, garde-corps absent ou sous 1 m ; avis d'alerte sécurité d'une page en PDF, avec les désordres en cause et les mesures conservatoires, à remettre au propriétaire), maquette 3D avec les désordres sur les façades et, en option, l'intérieur (pièces, cloisons, escaliers), contexte du site (Géorisques, ADEME), investigations complémentaires conseillées. Une photo peut être jointe à chaque désordre (rangée dans Documents) ; elle figure dans le rapport PDF, page « Photos des désordres ». Analyse automatique des fichiers du drone : thermographie et photos de fissures, en façade ou dans une pièce choisie (à l'intérieur, seules les zones froides sont retenues : pont thermique ou humidité).
- **Émissions de gaz à effet de serre** : selon l'énergie de chauffage (gaz, fioul, électricité, pompe à chaleur, bois, réseau de chaleur…), émissions en kgCO₂e/m²/an et en tonnes par an, étiquette climat, classe DPE estimée avec le double seuil (énergie primaire et émissions) pour les logements, et sur l'échelle de l'usage pour les bâtiments tertiaires (bureaux et enseignement, occupation continue, sport et culture) et le coefficient de l'électricité en vigueur (1,9 en 2026, 1,7 à partir du 1er janvier 2027), total du parc, CO₂ évité par les travaux simulés.
- **Bâtiments tertiaires** : obligation d'automatisation et de contrôle du chauffage (décret BACS) selon la puissance installée : plus de 290 kW depuis le 1er janvier 2025, de 70 à 290 kW au 1er janvier 2030 ; gestion technique du chauffage (GTB) au catalogue des travaux, avec son temps de retour (dérogation possible au-delà de 10 ans).
- **Facture énergétique** : estimée en euros par an d'après la consommation et le prix TTC du kWh de l'énergie de chauffage (prix par défaut : gaz au prix repère de la CRE de janvier 2027, autres énergies de novembre 2026 ; réglables dans les paramètres) ; économie et temps de retour simple des travaux simulés.
- **Réseaux de chaleur** : réseau le plus proche d'après France Chaleur Urbaine (distance, contenu CO₂ de l'arrêté « DPE », part d'énergies renouvelables et de récupération), contenu CO₂ repris pour un bâtiment raccordé, obligation de raccordement signalée dans le périmètre de développement prioritaire d'un réseau classé.
- **DPE enregistrés à proximité** (ADEME) : base des logements existants, ou base des DPE tertiaires pour une mairie, une école, un EHPAD ou un gymnase (consommation en énergie primaire, secteur d'activité) ; le DPE le plus proche renseigne la classe et l'énergie de chauffage quand elles manquent.
- **Échéances réglementaires du dossier** (page « Plan de travaux ») : dates à venir fixées par un texte (déclaration OPERAT avant le 30 septembre, décence énergétique des logements loués, décret BACS et régulation par pièce au 1er janvier 2030, prochain objectif du décret tertiaire) avec les bâtiments concernés, ce qui est déjà en vigueur, et export dans un agenda (.ics).
- **Obligations réglementaires du dossier** (page « Plan de travaux » et rapport de synthèse) : chaque obligation (amiante avant travaux et dossier technique amiante, plomb, séisme, autorisation de travaux, registre public d'accessibilité, vérifications périodiques, défibrillateur et affichage du DPE en ERP, vérifications du code du travail (électricité, aération, extincteurs, exercices incendie) dans les bâtiments non résidentiels, détecteur de fumée des logements, entretien des chaudières et pompes à chaleur et ramonage, fin des chaudières neuves au fioul ou au charbon, radon, PEMD, régulation par pièce, air intérieur, confort d'été, légionelles dans l'eau chaude, DPE collectif et projet de plan pluriannuel en copropriété, état des risques et diagnostics de vente ou de location d'un logement…) avec les bâtiments concernés ; dans la fiche, les investigations techniques et les obligations réglementaires sont présentées séparément.
- **Financements à étudier** (onglet Travaux et rapport PDF) : selon le propriétaire probable, Fonds vert (au moins 40 % d'économies d'énergie), éco-prêt logement social, MaPrimeRénov' rénovation d'ampleur (gain de deux classes), MaPrimeRénov' Copropriété (gain de 35 %), Coup de pouce chauffage des bâtiments collectifs et tertiaires (chaudière fossile remplacée), éco-PTZ et TVA à 5,5 %, CEE, Fonds chaleur ; conditions vérifiées sur les travaux simulés, sans montant d'aide.
- **Mention A0 du DPE** (bâtiment à émissions nulles, DPE établis à partir du 1er janvier 2027) : signalée comme possible pour un logement classé A ou B sans chauffage aux énergies fossiles, aujourd'hui ou après les travaux simulés.
- **Logements loués** : échéance de décence énergétique selon la classe DPE (G non décent depuis le 1er janvier 2025, F à partir de 2028, E en 2034, loi Climat et résilience ; loyer d'un F ou G gelé en location privée depuis le 24 août 2022), avant et après les travaux simulés, dans la fiche et le rapport PDF ; classe estimée au 1er janvier 2027 signalée pour les bâtiments chauffés à l'électricité.
- **Travaux** : préconisations déclenchées par des seuils, coût TTC estimé, simulation de l'indice après travaux, décret tertiaire ; travaux réalisés enregistrés (date, coût réel), retirés du plan et vérifiés par un relevé de contrôle.
- **Plan pluriannuel** : travaux répartis sur 3 à 10 ans selon un budget annuel, export Excel.
- **Calendrier des inspections** : prochain passage du drone par bâtiment (selon la classe, avancé si des fissures s'ouvrent), export vers un agenda (.ics).
- **Rapports** : rapport PDF client par bâtiment, rapport de synthèse du dossier (avec signets), plans mis à jour, export IFC de la maquette. L'export IFC4 a été vérifié avec IfcOpenShell (validation du schéma sans erreur, géométrie générée pour les murs, dalles, pièces (IfcSpace), cloisons, portes, escaliers et désordres, propriétés des désordres dans un jeu `Gallifrey_Desordre` (préfixe propre au projet, `Pset_` étant réservé aux jeux standard)) : il s'ouvre dans les logiciels BIM. Le site (IfcSite) porte les coordonnées, le nord et l'adresse postale.
- **Mode opératoire** : vérifications avant, pendant et après le vol (autorisations, personnes, matériel, site et météo), registre des vols (UAS.SPEC.050, repris dans la check-list PDF), météo du vol sur 3 jours (Open-Meteo : heures de vol possibles selon le vent, les rafales et la pluie, créneaux de thermographie), relevé extérieur et intérieur au drone à cage, travail à faire par type de vérification, validation et indicateurs. Check-list de terrain imprimable (PDF) avec visas.
- **Espace client** : le bouton « Lien client » crée un lien vers les seuls bâtiments d'un client, en consultation (état, fiches, 3D, plan de travaux, exports PDF, IFC et Excel), sans mode opératoire ni paramètres. Le lien porte une copie compressée des données après `#c=` (cette partie de l'adresse n'est pas envoyée au serveur) : c'est une copie datée, à transmettre comme un document confidentiel.
- **Version par défaut (administrateurs)** : saisie des bâtiments, import des fichiers du drone (thermographie, photos, nuage de points LiDAR) et des sondes, réglage des seuils, des prix et des textes, sauvegarde et restauration, export et import Excel (onglets Batiments, Desordres, Historique, Travaux_realises).

## Références appliquées

Fissures NF P 10-202 (DTU 20.1) ; thermographie NF EN ISO 6781 et NF EN 13187 ; garde-corps NF P 01-012 ; bâtiment dangereux (code de la construction et de l'habitation, art. L. 511-1 et L. 511-2) ; flèches (Eurocodes NF EN 1990) ; couvertures et étanchéité (DTU 40.x, 43.1) ; IFC et BIM (ISO 16739-1, NF EN ISO 19650) ; travail en hauteur (code du travail, art. R. 4323-58) ; lieux de travail (code du travail, art. R. 4226-16, R. 4222-20, R. 4227-29 à R. 4227-39 ; arrêtés du 26 décembre 2011 et du 8 octobre 1987) ; RGPD ; confort intérieur NF EN 16798-1 ; confinement de l'air (indice ICONE, décret n° 2022-1689) ; décret tertiaire (n° 2019-771) ; audit énergétique en cas de vente d'une maison classée E, F ou G (code de la construction et de l'habitation, art. L. 126-28-1) ; confort d'été en EHPAD (code de l'action sociale et des familles, art. D. 312-160 et D. 312-161) ; régulation automatique de la température par pièce au 1er janvier 2030 (code de l'énergie, art. R. 241-6, décret n° 2025-1343) ; radon dans les établissements sensibles (code de la santé publique, art. D. 1333-32 et R. 1333-33) ; diagnostic PEMD avant rénovation significative (code de la construction et de l'habitation, art. R. 126-8 à R. 126-14) ; échelles du DPE des bâtiments tertiaires (arrêté du 7 décembre 2007, annexes 3.3.2 et 4.2.2) ; facteurs d'émission et étiquette climat du DPE (arrêté du 15 septembre 2006, annexe 4 ; coefficient de l'électricité, arrêté du 19 août 2026) ; amiante (NF X 46-020, code du travail art. R. 4412-97) ; plomb (CREP) ; séisme (arrêté du 22 octobre 2010, NF EN 1998) ; ERP (code de la construction et de l'habitation, art. L. 122-3) ; plan pluriannuel de travaux des copropriétés (loi du 10 juillet 1965, art. 14-2) ; carnet d'information du logement (code de la construction et de l'habitation, art. L. 126-35-2) ; entretien et inspection du chauffage (code de l'environnement, art. R. 224-31 à R. 224-45-9 ; ramonage, décret n° 2023-641) ; chaudières neuves au fioul ou au charbon interdites depuis le 1er juillet 2022 (décret n° 2022-8) ; détecteur de fumée (code de la construction et de l'habitation, art. L. 142-1 à L. 142-4) ; défibrillateur en ERP (décret n° 2018-1186) ; vol de drone (scénario STS-01 en zone habitée, STS-02 hors zone peuplée, ZICAD, déclaration au préfet 10 jours ouvrables avant un vol en zone peuplée). Le détail est dans la section « Méthode » du site. L'outil donne un diagnostic de premier niveau : il ne remplace ni les diagnostics réglementaires faits par des opérateurs certifiés, ni l'avis d'un bureau d'études.

## Accessibilité

Navigation complète au clavier (y compris la maquette 3D : flèches pour tourner, + et − pour zoomer), libellés pour les lecteurs d'écran, contrastes vérifiés. Audit automatique axe-core (WCAG 2.1 et 2.2 niveau AA, bonnes pratiques) : aucune erreur. Un test avec un lecteur d'écran (NVDA, VoiceOver) reste à faire par une personne.

## Robustesse

Le site reste utilisable sans connexion (bibliothèques absentes : message à la place de la 3D), sans WebGL (message, rapports PDF produits sans vue 3D) et quand le navigateur refuse l'enregistrement local. Une sauvegarde ou un fichier Excel abîmé est refusé ou corrigé (dimensions bornées, coordonnées recalculées) sans bloquer la page. Les dates sont calculées en heure locale ; les tests tournent dans le fuseau Europe/Paris.

## Fichiers

- `index.html` : tout le site (HTML, CSS, JavaScript), sans étape de build. Bibliothèques chargées à la demande depuis jsDelivr : three.js (3D), jsPDF (rapports), SheetJS (Excel), JSZip (IFC et plans).
- `sw.js`, `manifest.webmanifest`, `icons/` : installation comme application et fonctionnement hors ligne ; `icons/apercu.png` sert d'aperçu quand le lien est partagé.
- `tests/` : tests automatiques (Playwright et Chromium).
- `AUTONOMIE.md` : feuille de route et journal des séances de travail.

## Lancer les tests

```bash
cd tests && npm install
```

```bash
node smoke.js && node unit.js && node parcours.js && node accessibilite.js
```

Les tests demandent Playwright et Chromium (`npm install playwright` puis `npx playwright install chromium` s'ils ne sont pas déjà installés). Ils ouvrent `index.html` sans serveur et servent les bibliothèques depuis `tests/node_modules`, sans réseau.

`smoke.js` vérifie l'absence d'erreur JavaScript (bureau, téléphone, hors ligne), `unit.js` les calculs (indice, seuils, coûts, plan pluriannuel), `parcours.js` le parcours d'un visiteur débutant, `accessibilite.js` l'audit axe-core.
