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
- [ ] Accessibilité : contrastes, libellés des champs, `aria-*`, navigation au clavier, focus visible, textes alternatifs.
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
- [ ] Garde-corps (NF P 01-012) visibles au drone : il faudrait un type de désordre « garde-corps » (hauteur < 1 m, absence) dans le relevé ; à proposer à l'utilisateur.
- [x] Visite guidée « Démo jury » en 8 étapes (bouton en haut de page, ou `?demo` dans l'adresse pour un QR code), décrite dans le README.

## Questions pour l'utilisateur

- Mission, scénario de vol : pour un dossier de plusieurs bâtiments, le site affiche « STS-02 : vol hors vue, drone de classe C6, à moins de 30 m au-dessus de la zone ». Le STS-02 n'est permis qu'en zone faiblement peuplée (hauteur max. 120 m, comme le STS-01) ; dans un quartier habité, c'est le STS-01 (vol en vue, drone C5) qui s'applique. Le texte vient-il du rapport ? Faut-il le corriger (ex. « STS-01, plusieurs vols en vue ; STS-02 seulement hors zone peuplée ») ? Rien n'a été changé en attendant.

- Garde-corps (NF P 01-012) : faut-il un type de désordre « garde-corps » (hauteur inférieure à 1 m, absence, corrosion) repérable au drone, avec son seuil d'alerte et un travail associé ? Rien n'a été ajouté en attendant.

## Journal

- 05/12/2026 (4h10, suite de la séance planifiée, PR 19 à 45, toutes fusionnées) : rapport de synthèse avec signets et propriétés du PDF ; README et QR code de la visite ; maquette 3D sans facettes ; exports Excel (largeurs, filtres) ; IFC : jeux de propriétés renommés, adresse postale du site, validé par IfcOpenShell. Robustesse : message si WebGL est absent (PDF produits sans vue 3D), dimensions bornées à la restauration, à la saisie et à l'import Excel (une sauvegarde à 1e9 niveaux faisait planter l'onglet), nom par défaut. Dates : jour en heure locale (la veille entre minuit et 1 h auparavant), mois sans débordement (31 août + 6 mois), formats JJ.MM.AAAA et JJ-MM-AA, dates impossibles refusées ; tests en fuseau Europe/Paris. Nombres à la française : « 5 200 » n'est plus lu 5 (fiche, import Excel, sondes, indice ICONE). Nouveautés : lien direct vers une fiche (#b=…) et bouton « Copier le lien », recherche dans le classement, date de version dans le pied de page, carnet d'information du logement (CCH L. 126-35-2), limites de l'estimation DPE (facteur électricité modifié en 2026), captures et raccourci dans le manifeste. Grands dossiers (150 bâtiments) : classement 10 fois plus rapide, synthèse PDF avec progression, contexte 3D limité à 40 voisins ; pas de fuite mémoire GPU. 71 tests unitaires, 47 étapes de parcours, axe-core sans erreur.

- 05/12/2026 (4h10, séance planifiée) : revue du site faute de backlog. Accessibilité : zone `<main>`, ordre des titres, en-têtes de colonnes d'actions, focus conservé après re-rendu, Entrée/Espace sur un bâtiment, onglets ARIA ; audit étendu à WCAG 2.2 et aux bonnes pratiques. Impression Ctrl+P. Budget lisible. Calcul de l'indice détaillé (plancher d'alerte expliqué, aussi dans le PDF). Accords « niveaux », « désordres repérés ». Aperçu de partage (Open Graph). PPPT des copropriétés. Synthèse PDF : classement sur la première page. Bâtiment sans relevé signalé. Méthode : résolution au sol (GSD) et fissuromètre pour les fissures fines. PR 12 à 18.

- 05/12/2026 (nuit, avec l'utilisateur) : PR n°1 et n°2 fusionnées, artefact mis à jour ; fusion autonome autorisée. Plan pluriannuel dans le rapport de synthèse PDF, budget conservé. Revue mobile 390 px : notes « seuil dépassé », désordres repliés, prix et effet de chaque travail, effets en français, NF EN 16798-1 au lieu d'EN 15251. Chiffrage : humidité au mètre linéaire de pied de mur (180 €/ml), VMC 25 €/m², tableau des prix unitaires visible dans « Comment ça marche ». Menu et onglets : fondu quand ils débordent. Sécurité : audit de l'échappement (rien à corriger), lien de contexte limité à https, sauvegardes abîmées chargées sans plantage. Hors ligne : messages qui expliquent la cause, contrôle ajouté au test de fumée. Relecture : accords « 1 bâtiment / 2 bâtiments » au lieu de « bâtiment(s) », ponctuation, « infiltrations supprimées » ; question STS-02 posée ci-dessus. Rapport client : coût par travail. Performance : bibliothèques à la demande. Application installable hors ligne. Maquette 3D allégée (fenêtres en instances).

- 05/12/2026 (nuit, avec l'utilisateur) : normes utiles ajoutées (ICONE, amiante, plomb, qualité de l'air, thermographie). 36 tests, 45 étapes de parcours.

- 04/12/2026 (soir, session avec l'utilisateur) : tests unitaires (30) et parcours débutant (44 étapes, bureau + téléphone) ; bibliothèques du CDN servies en local pour les tests ; résumé de simulation collant sur téléphone ; décret tertiaire (fiche, PDF, compteur du parc) ; plan pluriannuel de travaux avec budget annuel, tranches et export Excel. La session autonome du 04/12 n'a rien pu pousser (dépôt absent des sources) : les tâches planifiées tournent désormais dans la session principale.

- 04/12/2026 : mise en place (branche `claude/hebdo`, test de fumée `tests/smoke.js`, ce fichier). Test de fumée : aucune erreur JS sur bureau et mobile.
