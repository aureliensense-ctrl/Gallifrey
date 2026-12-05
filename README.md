# Gallifrey Droning Diagnostic

Prototype numérique du projet Gallifrey Droning Diagnostic (Olympiades climat et innovation, CESI Arras, groupe 5).

Site : https://aureliensense-ctrl.github.io/Gallifrey/

Démonstration (jury, QR code) : https://aureliensense-ctrl.github.io/Gallifrey/?demo ouvre une visite guidée en 8 étapes, environ 3 minutes : parc vu du drone, classement, pondération, fiche du bâtiment le plus prioritaire, maquette 3D, notes, travaux simulés, plan pluriannuel. Le bouton « Visite guidée en 3 minutes » en haut de la page la lance aussi.

Outil de diagnostic du bâti par drone (LiDAR, caméra thermique, sondes) : indice de priorité P = α × état physique + β × performance & confort + γ × enjeux, maquette 3D, préconisations de travaux chiffrées, contexte du site (Géorisques, ADEME), plans à jour, rapports PDF et export IFC.

Le site tient dans un seul fichier, `index.html`. Les données de démonstration sont fictives. Les données saisies restent dans le navigateur de chaque visiteur.

Sur le terrain, le site s'installe comme une application (menu du navigateur → « Installer » ou « Ajouter à l'écran d'accueil ») : après une première visite avec réseau, il fonctionne sans connexion, maquette 3D et rapports PDF compris (`sw.js`, `manifest.webmanifest`, `icons/`). Seules les bases publiques (Géorisques, ADEME, IGN) demandent le réseau.
