# Travail autonome hebdomadaire sur Gallifrey

Une session Claude Code démarre chaque vendredi vers 23h (heure de Paris) et fait avancer ce projet seule.
Ce fichier est sa feuille de route : elle le lit en premier et le tient à jour.

## Règles (à respecter à chaque session)

1. Travailler sur une branche `claude/hebdo-…` (jamais de commit direct sur `main`, jamais de push forcé). Quand les 4 suites de tests réussissent,
   fusionner soi-même la pull request (autorisé par l'utilisateur le 05/12/2026), puis créer une nouvelle branche `claude/hebdo-<mmjjhhmm>` depuis `main` à jour.
   Pour reprendre : la branche de travail est celle de la PR ouverte la plus récente, sinon une nouvelle depuis `main`.
   Après chaque fusion, publier le même `index.html` sur l'artefact claude.ai (le site GitHub Pages et l'artefact restent identiques).
2. Le site reste un seul fichier `index.html`, sans étape de build (seuls `sw.js`, `manifest.webmanifest` et `icons/` (dont `apercu.png`, image de partage) l'accompagnent pour l'installation hors ligne ; `index.html` fonctionne sans eux). Les données de démonstration restent fictives.
3. Avant chaque commit : `node tests/smoke.js` (« Aucune erreur JS »), `node tests/unit.js`, `node tests/parcours.js` et `node tests/accessibilite.js` doivent tout réussir.
   Une fois par conteneur : `cd tests && npm install` (copies locales des bibliothèques du CDN, bloqué dans le bac à sable).
4. Un commit par tâche, message en français qui dit ce qui change pour l'utilisateur du site.
5. Ne rien supprimer de visible (fonction, texte, section) sans le noter dans « Questions pour l'utilisateur » au lieu de le faire.
6. Traiter les tâches dans l'ordre du backlog, cocher celles finies, en ajouter quand une revue en fait apparaître.
   Quand le backlog est vide, faire une revue complète du site (bugs, cohérence des calculs, textes, ergonomie) et le remplir.
7. Continuer tant qu'il reste du travail utile ; s'arrêter proprement (commit + push) avant de couper une tâche en deux.
8. En fin de session : ajouter une entrée au journal ci-dessous, pousser, fusionner si tout est vert, sinon mettre à jour la description de la PR brouillon.

## Backlog

- [x] Tests unitaires du calcul de l'indice P = α·état + β·performance + γ·enjeux et de la règle de sécurité (`tests/unit.js`, accès `window.__G` avec `?test`).
- [x] Mobile (les visiteurs du QR code arrivent sur téléphone) : vérifier chaque vue à 390 px, corriger débordements, tableaux, maquette 3D, menus.
- [x] Accessibilité : contrastes, libellés des champs, `aria-*`, navigation au clavier, focus visible, textes alternatifs.
- [x] Sécurité : vérifier que toute donnée saisie ou importée passe par `esc()` avant insertion HTML ; valider les imports (JSON/CSV) avec messages d'erreur clairs.
- [x] Robustesse hors ligne : comportement si les CDN (jsdelivr, Google Fonts) ou les API (Géorisques, ADEME, BAN, OSM) ne répondent pas ; messages lisibles au lieu d'écrans vides.
- [x] Relecture des textes : orthographe, cohérence des termes, unités, explications de « Comment ça marche ».
- [x] Mobile, suite : barre d'onglets de la fiche et menu coupés à droite sans indication qu'on peut faire défiler (fondu à droite, lien de la section courante ramené dans le menu).
- [x] Vérifier la cohérence des chiffrages (ex. « Traitement de l'humidité » à 147 k€ et VMC à 275 k€ pour la Résidence Pasteur : quantités à revoir) (catalogue des travaux, estimations, comparaison méthode classique) et expliciter les hypothèses.
- [x] Rapport PDF / impression : mise en page, sauts de page, en-têtes, lisibilité en noir et blanc (vérifié ; coût par travail ajouté au rapport client).
- [x] Performance : temps de chargement, poids des scripts (bibliothèques chargées à la demande : page affichée en 0,2 s au lieu de 2,1 s avec 1,5 s de latence par bibliothèque).
- [x] Performance, suite : rendu de la maquette 3D sur téléphone d'entrée de gamme (fenêtres en instances : 822 → 108 appels de dessin ; résolution et ombres allégées sur appareil modeste).
- [x] Mode application installable (PWA, manifest + service worker) pour un usage terrain sans réseau (vérifié : page, 3D et PDF hors ligne après une visite).
- [x] Décret tertiaire : objectifs 2030/2040/2050 par bâtiment (onglet Travaux, rapport PDF), comparaison avec les travaux simulés, compteur dans le parc.
- [x] Plan pluriannuel d'investissement : répartir les travaux du dossier sur 3 à 5 ans selon un budget annuel et l'ordre de priorité (inspiré du Cerema : « le diagnostic alimente la stratégie »), export Excel/PDF.
- [x] Plan pluriannuel : l'ajouter au rapport de synthèse PDF du dossier ; garder le budget saisi dans la sauvegarde du dossier (aujourd'hui il est perdu au rechargement).
- [x] Simulation de la fiche : empêcher de cumuler la rénovation globale avec l'isolation, le chauffage et la VMC qu'elle comprend (le plan pluriannuel le fait déjà, la simulation non).
- [x] Normes : indice de confinement ICONE (CSTB) calculé à l'import des sondes ; investigations réglementaires amiante (NF X 46-020, R. 4412-97), plomb (avant 1949), surveillance de l'air intérieur (décret 2022-1689) ; conditions de thermographie précisées (NF EN ISO 6781).
- [x] Confort intérieur par catégorie (NF EN 16798-1 : CO₂ et température, I à IV).
- [x] Accessibilité du site (RGAA 4.1 / WCAG 2.1 AA) : audit automatique `tests/accessibilite.js` (axe-core) à zéro erreur ; étiquettes des champs, contrastes, lien d'évitement.
- [x] Maquette 3D au clavier (flèches, + / −) et zoom à deux doigts sur téléphone, libellé lu par les lecteurs d'écran ; en-tête sur une ligne à 360 px.
- [x] Revue au clavier seul : focus conservé après chaque re-rendu, Entrée/Espace sur un bâtiment ouvre sa fiche, onglets de la fiche au modèle ARIA (flèches), zone `<main>`, ordre des titres ; audit automatique étendu à WCAG 2.2 et aux bonnes pratiques.
- [ ] Accessibilité, à faire par une personne : test avec un lecteur d'écran (NVDA ou VoiceOver).
- [x] Revue du 05/12 (4h10) : impression, partage, calcul de l'indice expliqué, bâtiment sans relevé, saisie d'un nouveau bâtiment, limite de résolution du drone pour les fissures fines.
- [x] Séisme : zone de sismicité (Géorisques) et vérification parasismique des travaux (arrêté du 22 octobre 2010, NF EN 1998).
- [x] ERP : autorisation de travaux (CCH art. L. 122-3, accessibilité et sécurité incendie), registre de sécurité et Ad'AP signalés dans les investigations et le tableau des normes.
- [x] Garde-corps (NF P 01-012) visibles au drone : type de désordre « garde-corps » ajouté le 06/12.
- [x] Visite guidée « Démo jury » en 8 étapes (bouton en haut de page, ou `?demo` dans l'adresse pour un QR code), décrite dans le README.

### Demandes de l'utilisateur du 06/12 (prioritaires, dans cet ordre)

Ces demandes passent avant le reste du backlog et lèvent la règle 5 pour ce qu'elles nomment (suppression du mode admin séparé, des mentions « prototype », remplacement de l'onglet Mission).

- [x] Scénario de vol : remplacer « STS-02 » pour les dossiers de plusieurs bâtiments par STS-01 en zone habitée (vol en vue, C5), STS-02 seulement hors zone peuplée (C6).
- [x] Désordre « garde-corps » (NF P 01-012) : absent, trop bas (< 1 m), corrodé ; seuil d'alerte, travail associé et prix, repérage drone ; tests.
- [x] Ne plus dire que c'est un prototype nulle part (site, PDF, IFC, README, manifeste) : le présenter comme un outil réel.
- [x] Plus de « mode admin » séparé : la version par défaut est celle des administrateurs (tout reste comme aujourd'hui).
- [x] Mode client : depuis la version par défaut, choisir un client (son parc) et générer un lien d'accès. Le client ne voit que ses bâtiments et leur état ; il ne modifie rien (champs en lecture seule, pas de simulation qui change les données, pas d'import) ; il peut exporter tout ce qui concerne ses bâtiments (PDF, IFC, Excel…) ; pas d'onglet Mission. Lien autonome (données du parc dans le lien ou le fichier, le site n'a pas de serveur) ; préciser dans le site que le lien n'est pas un contrôle d'accès sécurisé. Tests unitaires et parcours.
- [x] Onglet Mission (version par défaut) remplacé par un mode opératoire : vérifications avant / pendant / après le vol (matériel : drone, batteries, capteurs, étalonnage ; personnes : télépilote, observateur, formations et attestations ; autorisations : scénario, déclaration, zones, accord du propriétaire, riverains, assurance ; météo), puis comment faire, et le travail par type de vérification (façade, toiture, thermographie, intérieur, sondes…). Cases à cocher conservées dans la sauvegarde, export PDF.
- [x] Onglets partout comme dans la fiche bâtiment (vue générale, travaux et coûts, historique, analyse des fichiers drone) : un clic sur un onglet remplace le contenu en dessous, au lieu des sections empilées à la verticale ; garder les liens directs (#…), le clavier (ARIA) et l'impression (tout imprimer).
- [x] Démo guidée (?demo) : ne plus alterner toujours droite/gauche, placer la bulle là où elle gêne le moins ; flouter (et assombrir) tout l'arrière-plan sauf la zone expliquée ; respecter « réduire les animations ».
- [x] Le drone vole aussi à l'intérieur : IFC avec éléments intérieurs (IfcSpace par pièce, murs intérieurs, dalles, portes, escaliers, gaines techniques) et désordres intérieurs localisés ; refaire tous les bâtiments d'exemple au plus près d'un relevé réel ; maquette 3D cohérente ; valider avec IfcOpenShell.
- [x] Normes : en chercher d'autres utiles et les vérifier sur les sources officielles avant de les ajouter (pistes : NF EN 13187 thermographie des bâtiments, DTU 40.x couvertures, DTU 43.1 étanchéité, DTU 20.1 maçonnerie, Eurocodes NF EN 1990/1998, ISO 16739 IFC, ISO 19650 BIM, termites et mérule CCH, règlement UE 2019/947 drones, travaux en hauteur R. 4323-58).
- [x] Revue du site avec ces guides (ignorer tout ce qui concerne la visibilité, le référencement et les moteurs de recherche) : francenum.gouv.fr (comment-faire-un-bon-site-internet ; creer-un-site-internet-pour-developper), contentsquare.com/fr-fr/guides/web-design/, blog-fr.orson.io/creation-de-site-internet/avoir-un-site-internet, moselle.cci.fr/les-etapes-de-creation-dun-site-web, bdc.ca/fr/articles-outils/technologie/creer-site-web/7-etapes-pour-creer-un-site-web-gagnant, fr.wix.com/blog/comment-creer-un-site-internet, sortlist.fr/blog/conseils-site-internet/, yassinechabli.substack.com/p/guide-creer-son-site-web-avec-ia, vidéos YouTube cWZbDscX6Pw, fNDpMvKQEmg, iUSA59zx9Sc. En tirer une liste de corrections concrètes (hiérarchie visuelle, appels à l'action, lisibilité, cohérence) et les appliquer.

### Revue du 11/12 (séance planifiée)

- [x] Téléphone : classement du parc avant la pondération ; dans la fiche, notes et maquette 3D avant la fiche d'identité (qui passait en premier, 15 champs à faire défiler).
- [x] Plan de travaux : un dépassement minime du budget de la première année (0,3 %) s'affiche en rouge comme une alerte ; le présenter comme une information (couleur d'avertissement) et dire de combien le budget est dépassé.
- [x] Accueil sur téléphone : les flèches entre les étapes du relevé restent seules en fin de ligne.
- [x] Suivi des fissures : vitesse d'ouverture (mm/an), nombre de fissures évolutives, emplacement des fissures intérieures (niveau, pièce), aussi dans le rapport PDF ; conseil de suivi par jauges.
- [x] Analyse des fissures sur photo : choix « Intérieur » avec niveau et pièce (le drone à cage vole à l'intérieur) ; les fissures sont placées dans la pièce choisie.
- [x] Colonnes « Façade » renommées « Emplacement » (liste des désordres, rapport PDF, plans) : elles contiennent aussi l'intérieur (niveau, pièce). Espace client et visite guidée vérifiés (8 étapes sans erreur).
- [x] Méthode et Paramètres : le déclencheur des garde-corps s'affichait « gc » et manquait dans la liste des indicateurs des travaux (une modification du travail aurait pris un autre indicateur) ; seuils sans décimale inutile (« 1 000 ppm » au lieu de « 1 000,0 ppm ») ; garde-corps et désordres intérieurs dans le tableau des désordres.
- [x] Dernières mentions « prototype » retirées (description de la page et aperçu de partage, texte « Intelligence artificielle », y compris dans les sauvegardes existantes, README) ; image d'aperçu refaite avec les données actuelles ; renvoi vers l'onglet « Société et textes » corrigé.
- [x] Calendrier des inspections du dossier (page Plan de travaux, aussi dans l'espace client) : date et motif du prochain passage par bâtiment, nombre à inspecter sous 3 mois, export .ics (RFC 5545) pour Outlook, Google Agenda ou Calendrier.
- [x] Mode opératoire : « Check-list de terrain (PDF) » à imprimer (bâtiments de la mission, cases avant/pendant/après le vol avec l'état déjà coché, travail par vérification, visa du télépilote, de l'observateur et du responsable).
- [x] Travaux réalisés : bouton « Marquer comme réalisés » sur chaque préconisation (date et coût réel modifiables, ligne dans l'historique) ; ils sortent des préconisations, du plan pluriannuel et des coûts de synthèse ; indice estimé après travaux ; relevé de contrôle 3 mois après ; section dans le rapport PDF ; ils redeviennent des préconisations normales après le relevé suivant si le seuil est encore dépassé.
- [x] Téléphone de 360 px : débordement horizontal de la fiche (carte des mesures) corrigé ; le parcours de test mobile passe de 390 à 360 px et vérifie l'absence de défilement horizontal dans la fiche.
- [x] Thermographie : zones froides d'une image intérieure placées dans la pièce choisie ; conditions de prise de vue (NF EN 13187 : écart d'au moins 10 °C, ni soleil ni pluie) notées dans l'historique.
- [x] Alerte sécurité : avis PDF à remettre au propriétaire (CCH L. 511-1 et L. 511-2, vérifiés sur Légifrance), ligne « Bâtiment dangereux » dans les normes, section dans la synthèse PDF, trace dans l'historique ; alerte « traitée » quand des travaux réalisés couvrent toutes ses causes (contrôle à un mois, bandeau orange dans le rapport).
- [x] Excel : onglet « Travaux_realises » à l'export et à l'import. Calendrier : noms de bâtiments cliquables.
- [x] Suivi : flèche maximale et infiltrations comparées d'un relevé à l'autre ; flèche qui augmente de 5 mm ou plus signalée.
- [x] Mode opératoire : météo du vol sur 3 jours (Open-Meteo, aussi dans l'artefact claude.ai) avec créneaux de vol et de thermographie ; registre des vols (UAS.SPEC.050), repris dans la check-list PDF et les indicateurs, saisie enchaînée.
- [x] Photos des désordres jointes au désordre et reprises dans le rapport PDF ; vignettes dans Documents ; champs fichier accessibles au clavier.
- [x] Impression d'une fiche sans la barre du dossier ni les autres onglets ; liens alignés dans les tableaux empilés sur téléphone ; espaces insécables entre nombres et unités.

### Séance du 18/12 (soir, à la demande de l'utilisateur : améliorer le produit avec des recherches web)

- [x] Émissions de gaz à effet de serre : énergie de chauffage par bâtiment, kgCO₂e/m²/an et t/an, étiquette climat, classe DPE estimée au double seuil, coefficient de l'électricité selon la date (1,9 en 2026, 1,7 dès le 1er janvier 2027), total du parc, CO₂ évité par les travaux simulés (fiche, PDF, Excel). Remplacement du chauffage simulé par une pompe à chaleur.
- [x] Logements loués : échéance de décence énergétique (G depuis 2025, F en 2028, E en 2034) avant et après travaux, fiche et PDF.
- [x] Plan pluriannuel : CO₂ émis après chaque année et tonnes évitées à la fin du plan (écran, Excel, synthèse PDF).
- [x] Décret BACS : puissance de chauffage ou de climatisation, obligation de GTB (plus de 290 kW depuis 2025, 70 à 290 kW en 2030).
- [x] DPE de l'ADEME : étiquette climat et énergie de chauffage reprises du DPE le plus proche.
- [x] Décret BACS : travail « Gestion technique du chauffage (GTB) » au catalogue (25 € HT/m², 15 % d'économie, gain par défaut du guide BACS), temps de retour et dérogation au-delà de 10 ans dans l'indicateur.
- [x] Facture énergétique estimée (€/an) : prix TTC du kWh par énergie dans les paramètres (novembre 2026), fiche, PDF, simulation (économie, temps de retour), parc, plan pluriannuel, économie et retour de chaque travail préconisé.
- [x] Réseaux de chaleur : réseau le plus proche par l'API France Chaleur Urbaine (distance, contenu CO₂, EnR&R, périmètre prioritaire), contenu CO₂ repris pour un bâtiment raccordé, obligation de raccordement signalée.
- [x] Projet de loi logement : adopté en nouvelle lecture à l'Assemblée le 16/12/2026, attendu au Sénat en janvier 2027 ; fiche, PDF et méthode le précisent (calendrier de la loi Climat et résilience toujours applicable).
- [x] Travaux de structure sur un bâtiment tertiaire de plus de 500 m² d'emprise : obligation de toiture solaire ou végétalisée (CCH L. 171-4) rappelée dans les investigations.
- [ ] Aides financières indicatives (CEE, MaPrimeRénov' Copropriété, Fonds chaleur) : toujours en attente. Recherche du 18/12 : montants CEE de la fiche BAT-TH-116 (GTB) non trouvés sur une source officielle, et éligibilité à vérifier pour un bâtiment soumis au décret BACS ; ne rien afficher sans barème officiel.
- [ ] Projet de loi logement : à la promulgation (janvier 2027 au plus tôt), mettre à jour DECENCE (report de 3 ans pour une maison, 5 ans en copropriété, si le propriétaire s'engage à faire des travaux).
- [ ] Prix de l'énergie : les revoir chaque trimestre (tarif bleu au 1er février et au 1er août, prix repère du gaz de la CRE chaque mois) ; prix des réseaux de chaleur (enquête AMORCE) à étudier.
- [ ] France Chaleur Urbaine : l'API n'a pas pu être appelée depuis cette session (accès refusé) ; vérifier sur le site publié qu'une vraie consultation remplit bien le réseau le plus proche.

### Séance du 19/12 (nuit, séance planifiée de 4h10, PR 94)

- [x] DPE des bâtiments tertiaires : échelles énergie et climat selon l'usage (arrêté du 7 décembre 2007), classe par l'énergie seule.
- [x] Investigations : mesurage du radon en zone 3 (établissements sensibles), diagnostic PEMD (rénovation globale > 1 000 m²), régulation par pièce au 1er janvier 2030, pièce rafraîchie et plan bleu en EHPAD, audit énergétique à la vente d'une maison E, F ou G.
- [x] Mention A0 du DPE (bâtiment à émissions nulles) pour les DPE de logements établis à partir du 1er janvier 2027, aujourd'hui et après travaux simulés.
- [x] Contexte du site : DPE tertiaires de l'ADEME (jeu dpe01tertiaire) pour les bâtiments non résidentiels.
- [x] Investigations séparées (techniques / obligations réglementaires) ; obligations réglementaires du dossier (page Plan de travaux et rapport de synthèse).
- [x] Prix du gaz : prix repère de la CRE au 1er janvier 2027 pour l'usage chauffage (0,177 €/kWh) ; électricité vérifiée (0,2001 €/kWh en option base depuis le 1er août 2026, inchangé).
- [ ] ADEME, DPE tertiaires : l'API n'a pas pu être appelée depuis la session (accès refusé ; schéma des champs lu) ; vérifier sur le site publié qu'une mairie ou une école trouve bien ses DPE.
- [ ] Mention A0 : à partir du 1er janvier 2027, vérifier qu'aucune précision n'a été publiée pour le bois et les réseaux de chaleur (aujourd'hui « sous réserve »).
- [ ] Prix repère du gaz de février 2027 (publié vers le 10 janvier) et tarif bleu du 1er février 2027 : mettre à jour les prix par défaut et la migration (prix par défaut inchangé seulement).

### Séance du 19/12 (matin, à la demande de l'utilisateur « continue l'amélioration », PR 95)

- [x] Financements à étudier selon le propriétaire probable (Fonds vert, éco-prêt logement social, MaPrimeRénov' rénovation d'ampleur, éco-PTZ, CEE, Fonds chaleur), conditions vérifiées sur les travaux simulés, sans montant inventé.
- [x] Simulation : pompe à chaleur ×0,4 (COP saisonnier réel de 2,9 mesuré par l'ADEME) et rénovation globale ×0,15 (cohérente avec la classe B fixée) ; classe DPE relevée décalée de l'écart calculé après travaux.
- [x] Obligations : surveillance des légionelles dans l'eau chaude sanitaire (arrêté du 1er février 2010) et registre public d'accessibilité des ERP (arrêté du 19 avril 2017).
- [x] Rénovation globale : objectif « classe A ou B » (rénovation performante, CCH L. 111-1) au lieu de « niveau RE2020 », réservée au neuf.
- [ ] Prix des réseaux de chaleur : aucune source récente trouvée (dernière enquête AMORCE en ligne : 2015 ; le SDES ne publie pas de prix) ; à reprendre si France Chaleur Urbaine expose un prix par réseau.
- [ ] Pompe à chaleur : la simulation applique ×0,4 même si le bâtiment est déjà chauffé par pompe à chaleur ; n'appliquer le gain qu'aux énergies fossiles et à l'électricité directe.

## Questions pour l'utilisateur

- (Répondu le 06/12) STS-02 : corriger le texte (STS-01 en zone habitée, STS-02 seulement hors zone peuplée). Garde-corps : oui, ajouter le type de désordre.

## Journal

- 19/12/2026 (matin, à la demande de l'utilisateur, PR 94 fusionnée à 6h06 à sa demande et artefact mis à jour ; puis PR 95) : financements à étudier selon le propriétaire ; pompe à chaleur et rénovation globale recalées sur des mesures réelles (l'ancienne rénovation globale donnait une étiquette E pour une classe B annoncée) et classe DPE relevée décalée après travaux ; surveillance des légionelles ; registre public d'accessibilité ; « RE2020 » remplacé par « classe A ou B ». Sources : ADEME via Que Choisir (COP saisonnier de 2,9 des PAC air-eau, 2023-2024) https://www.quechoisir.org/actualite-pompe-a-chaleur-l-ademe-a-mesure-les-performances-reelles-n171872/ ; Effinergie, Perf in Mind (besoin de chauffage d'environ 45 kWh/m²/an après rénovation performante) ; arrêté du 1er février 2010 (légionelles) ; ARS PACA (prévention des légionelles en ERP, 2020) ; arrêté du 19 avril 2017 présenté par Actu-Juridique ; CCH L. 111-1 (rénovation performante) ; Kelwatt (tarif bleu du 1er août 2026 : 0,2001 €/kWh, défaut de 0,20 inchangé). 143 tests unitaires, 70 étapes de parcours, aucune erreur JS ni d'accessibilité.

- 19/12/2026 (nuit, séance planifiée de 4h10, PR 94, fusion toujours bloquée par le mode auto : PR laissée ouverte, site non republié) : échelles du DPE tertiaire (bureaux et enseignement, occupation continue, autres usages) ; mesurage du radon et diagnostic PEMD ; mention A0 du DPE 2027 ; DPE tertiaires de l'ADEME dans le contexte du site ; régulation par pièce au 1er janvier 2030 ; EHPAD (pièce rafraîchie, plan bleu) ; investigations séparées et obligations réglementaires du dossier (page et PDF) ; audit énergétique à la vente d'une maison ; prix du gaz de janvier 2027. Sources : arrêté du 7 décembre 2007, annexes 3.3.2 et 4.2.2 (aida.ineris.fr) ; ASNR, fiche radon ERP et FAQ du mesurage du radon (janvier 2026) ; ministère de la Transition écologique, page diagnostic PEMD, et article R. 126-9 du CCH (preventionbtp.fr) ; FFB, Économie Matin et Selectra sur l'arrêté du 11 juin 2026 et son rectificatif du 31 octobre 2026 (mention A0) ; data.gouv.fr et schéma data-fair du jeu ADEME dpe01tertiaire ; service-public.gouv.fr (thermostats, A18805, et audit énergétique, F37110) ; Landot avocats sur le décret n° 2025-1343 ; Cap Retraite et arrêté du 7 juillet 2005 (plan bleu) ; CRE, grille du prix repère du gaz de janvier 2027 ; Selectra, tarif bleu du 1er août 2026 ; Vie publique (projet de loi logement, état au 18/12/2026, inchangé). 135 tests unitaires (dont une consultation des bases publiques avec réponses simulées), 70 étapes de parcours, axe-core sans erreur.

- 18/12/2026 (nuit, séance planifiée de 23h03, PR 94) : facture énergétique et GTB chiffrée, réseau de chaleur le plus proche (France Chaleur Urbaine), état du projet de loi logement, facture du parc et du plan pluriannuel, toiture solaire ou végétalisée (L. 171-4), économie et temps de retour de chaque travail. Sources : guide d'application du décret BACS (ministère de la Transition écologique, janvier 2026) ; Selectra, coût d'une GTB ; CRE (prix repère du gaz, novembre 2026), DGEC (prix du fioul, 23/10/2026), tarif bleu de l'électricité ; API France Chaleur Urbaine (data.gouv.fr et schéma OpenAPI) ; arrêté du 25 avril 2026 sur les contenus CO₂ des réseaux (rt-re-batiment) ; Cerema, « DPE des réseaux de chaleur et de froid » ; décret n° 2022-666 ; LCP (17/12/2026), Vie publique et Sénat sur le projet de loi logement ; Légifrance, CCH art. L. 171-4 en vigueur depuis le 28/05/2026. 117 tests unitaires, 70 étapes de parcours, axe-core sans erreur.

- 18/12/2026 (soir, avec l'utilisateur, PR 94) : améliorations du produit appuyées sur des recherches web. Émissions de CO₂ et étiquette climat, coefficient de l'électricité au 1er janvier 2027, décence énergétique des logements loués, CO₂ du plan pluriannuel, décret BACS, énergie reprise des DPE de l'ADEME ; correctif du test de clic sur le plan repris de la PR 93. Sources : arrêté du 15 septembre 2006 (annexe 4) ; ministère de la Transition écologique, communiqué du 31/08/2026 (arrêté du 19 août 2026) ; loi n° 2021-1104, art. 160 et état de la navette du projet de loi logement (Selectra, 13/12/2026) ; décret n° 2025-1343 du 26 décembre 2025 (CCH art. R. 175-2) ; schéma du jeu dpe03existant (ADEME). 106 tests unitaires, 70 étapes de parcours, axe-core sans erreur.

- 11-12/12/2026 (nuit, séance planifiée, PR 56 à 89, toutes fusionnées) : revue du site faute de backlog, puis les points de la « Revue du 11/12 » ci-dessus : téléphone (ordre de la fiche, 360 px sans débordement), suivi des fissures et de la flèche, analyse photo intérieure et thermographie intérieure, calendrier des inspections (.ics), check-list de terrain PDF, travaux réalisés, avis d'alerte sécurité et alerte traitée, météo et registre des vols, photos des désordres, impression, typographie. Rien de visible supprimé. 90 tests unitaires, 70 étapes de parcours, axe-core sans erreur.

- 06/12/2026 (après-midi, à la demande de l'utilisateur, PR 47 à 54, toutes fusionnées) : scénario STS-01 en zone habitée ; désordre garde-corps (NF P 01-012, alerte sous 1 m, travail au mètre linéaire, 3D, IFC, plans, import) ; plus de mention « prototype » ; menu en onglets (une partie à la fois) ; mode opératoire à la place du pilotage (avant, pendant, après, travail par vérification ; préavis préfectoral de 10 jours ouvrables depuis 2026) ; plus de bouton « Mode admin », version par défaut pour les administrateurs ; espace client par lien (consultation et exports, sans mode opératoire) ; visite guidée avec arrière-plan flouté et bulle placée selon la place ; intérieur des bâtiments (pièces, cloisons, portes, escaliers dans l'IFC validé par IfcOpenShell, la 3D et les plans ; désordres intérieurs) ; normes complémentaires ; mentions sur les données. Guides de création de site lus (francenum, Contentsquare, BDC, Sortlist) : principes déjà appliqués, ajout des mentions ; vidéos YouTube non lisibles d'ici. 78 tests unitaires, 53 étapes de parcours, axe-core sans erreur.

- 05/12/2026 (4h10, suite de la séance planifiée, PR 19 à 45, toutes fusionnées) : rapport de synthèse avec signets et propriétés du PDF ; README et QR code de la visite ; maquette 3D sans facettes ; exports Excel (largeurs, filtres) ; IFC : jeux de propriétés renommés, adresse postale du site, validé par IfcOpenShell. Robustesse : message si WebGL est absent (PDF produits sans vue 3D), dimensions bornées à la restauration, à la saisie et à l'import Excel (une sauvegarde à 1e9 niveaux faisait planter l'onglet), nom par défaut. Dates : jour en heure locale (la veille entre minuit et 1 h auparavant), mois sans débordement (31 août + 6 mois), formats JJ.MM.AAAA et JJ-MM-AA, dates impossibles refusées ; tests en fuseau Europe/Paris. Nombres à la française : « 5 200 » n'est plus lu 5 (fiche, import Excel, sondes, indice ICONE). Nouveautés : lien direct vers une fiche (#b=…) et bouton « Copier le lien », recherche dans le classement, date de version dans le pied de page, carnet d'information du logement (CCH L. 126-35-2), limites de l'estimation DPE (facteur électricité modifié en 2026), captures et raccourci dans le manifeste. Grands dossiers (150 bâtiments) : classement 10 fois plus rapide, synthèse PDF avec progression, contexte 3D limité à 40 voisins ; pas de fuite mémoire GPU. 71 tests unitaires, 47 étapes de parcours, axe-core sans erreur.

- 05/12/2026 (4h10, séance planifiée) : revue du site faute de backlog. Accessibilité : zone `<main>`, ordre des titres, en-têtes de colonnes d'actions, focus conservé après re-rendu, Entrée/Espace sur un bâtiment, onglets ARIA ; audit étendu à WCAG 2.2 et aux bonnes pratiques. Impression Ctrl+P. Budget lisible. Calcul de l'indice détaillé (plancher d'alerte expliqué, aussi dans le PDF). Accords « niveaux », « désordres repérés ». Aperçu de partage (Open Graph). PPPT des copropriétés. Synthèse PDF : classement sur la première page. Bâtiment sans relevé signalé. Méthode : résolution au sol (GSD) et fissuromètre pour les fissures fines. PR 12 à 18.

- 05/12/2026 (nuit, avec l'utilisateur) : PR n°1 et n°2 fusionnées, artefact mis à jour ; fusion autonome autorisée. Plan pluriannuel dans le rapport de synthèse PDF, budget conservé. Revue mobile 390 px : notes « seuil dépassé », désordres repliés, prix et effet de chaque travail, effets en français, NF EN 16798-1 au lieu d'EN 15251. Chiffrage : humidité au mètre linéaire de pied de mur (180 €/ml), VMC 25 €/m², tableau des prix unitaires visible dans « Comment ça marche ». Menu et onglets : fondu quand ils débordent. Sécurité : audit de l'échappement (rien à corriger), lien de contexte limité à https, sauvegardes abîmées chargées sans plantage. Hors ligne : messages qui expliquent la cause, contrôle ajouté au test de fumée. Relecture : accords « 1 bâtiment / 2 bâtiments » au lieu de « bâtiment(s) », ponctuation, « infiltrations supprimées » ; question STS-02 posée ci-dessus. Rapport client : coût par travail. Performance : bibliothèques à la demande. Application installable hors ligne. Maquette 3D allégée (fenêtres en instances).

- 05/12/2026 (nuit, avec l'utilisateur) : normes utiles ajoutées (ICONE, amiante, plomb, qualité de l'air, thermographie). 36 tests, 45 étapes de parcours.

- 04/12/2026 (soir, session avec l'utilisateur) : tests unitaires (30) et parcours débutant (44 étapes, bureau + téléphone) ; bibliothèques du CDN servies en local pour les tests ; résumé de simulation collant sur téléphone ; décret tertiaire (fiche, PDF, compteur du parc) ; plan pluriannuel de travaux avec budget annuel, tranches et export Excel. La session autonome du 04/12 n'a rien pu pousser (dépôt absent des sources) : les tâches planifiées tournent désormais dans la session principale.

- 04/12/2026 : mise en place (branche `claude/hebdo`, test de fumée `tests/smoke.js`, ce fichier). Test de fumée : aucune erreur JS sur bureau et mobile.
