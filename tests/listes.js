// Listes de bâtiments fictives, pour tester l'import de la liste d'une collectivité ou d'un gestionnaire telle quelle.
// Les lignes sont inventées ; les titres de colonnes et la façon de remplir les cases viennent de listes publiques de data.gouv.fr :
// Soissons : /datasets/cartographie-batiments-municipaux-soissons ; Suresnes : /datasets/accessibilite-du-patrimoine-communal ;
// Boulogne-Billancourt : /datasets/batiments-et-equipements-municipaux ; Chassieu : /datasets/batiments-municipaux-de-la-commune-de-chassieu ;
// Seine-Maritime : /datasets/patrimoine-bati-cd76-bd-dec2025. La dernière imite l'export d'un logiciel de gestion.
// t : texte d'un fichier CSV (enc : son encodage) ; A : lignes d'une feuille Excel.
const L = {};
L.soissons = { ext: 'csv', enc: 'latin1', t: `NOM DU BATIMENT;TYPE;NUMERO;ADRESSE;UTILISATION;geolocalisation
HOTEL DE VILLE;ADMINISTRATIF;1;PLACE DES ESSAIS;ACCUEIL DU PUBLIC;49.38411, 3.32867
ECOLE DU TEST;SCOLAIRE;12;RUE DES TILLEULS;ECOLE MATERNELLE;49.38100, 3.32100
IMMEUBLE;LOGEMENT;13 et 15;RUE DE L'EXEMPLE;LOGEMENTS;49.38000, 3.32000
IMMEUBLE;LOGEMENT;1bis;RUE DU MODELE;LOGEMENTS;49.38010, 3.32010
IMMEUBLE;LOGEMENT;;BLD DE LA DEMO,20;;49.38020, 3.32020
TENNIS COUVERTS;SPORTIF;;AVENUE DU STADE;;49.37000, 3.31000
CHAPELLE SAINT-ESSAI;CULTE;4;RUE HAUTE;;49.37100, 3.31100
;TECHNIQUE;30;ROUTE DE SOISSONS;ATELIERS MUNICIPAUX;49.37200, 3.31200
` };
L.suresnes = { ext: 'csv', enc: 'utf8', t: `Geo Point,Geo Shape,Nom du site,Adresse,Accessibilité,Type d'ERP,Catégorie d'ERP,Code postal
"48.8698, 2.2201","{""coordinates"": [2.2201, 48.8698], ""type"": ""Point""}",Groupe scolaire Essai,3 rue du Test,Accessible,R,3,92150
"48.8700, 2.2210","{""coordinates"": [2.2210, 48.8700], ""type"": ""Point""}",Gymnase du Test,5 avenue de l'Exemple,Non accessible,X,4,92150
"48.8710, 2.2220","{""coordinates"": [2.2220, 48.8710], ""type"": ""Point""}",Espace Démo,8 place du Modèle,Accessible,L,5,92150
"48.8720, 2.2230","{""coordinates"": [2.2230, 48.8720], ""type"": ""Point""}",Cimetière des Essais,1 rue Haute,Accessible,IOP,,92150
` };
L.boulogne = { ext: 'xlsx', A: [['NOMBAT', 'THEME', 'BÂTIMENTS', 'STATUT_', 'MISE_A_JR', 'GESTIONNAI', 'SUJET', 'NUM_POSTAL', 'NOMRUE', 'ADRESSE', 'OBSERVATIONS', 'TYPE_ETAB', 'HORAIRES', 'LIEN_EXT', 'COMMUNE', 'CP', 'ID_BAT', 'CODGEO'],
  ['Crèche des Essais', 'Petite enfance', 'Crèche', 'Municipal', '2024', 'Ville', '', 26, 'rue du Test', '26 rue du Test', 'Travaux en 2023', 'Crèche collective', '7h30-18h30', '', 'BOULOGNE-BILLANCOURT', 92100, 'B001', 92012],
  ['Médiathèque Démo', 'Culture', 'Bibliothèque', 'Municipal', '2024', 'Ville', '', 8, 'avenue du Modèle', '', '', '', '', '', 'BOULOGNE-BILLANCOURT', 92100, 'B002', 92012],
  ['Halle Exemple', 'Commerce', 'Marché', 'Municipal', '2024', 'Ville', '', '', 'place Haute', 'place Haute', '', '', '', '', 'BOULOGNE-BILLANCOURT', 92100, 'B003', 92012]] };
L.chassieu = { ext: 'csv', enc: 'utf8', t: `FID;identifiant_entite;nom_sites;numero_voie;rue;adresse;fonction_principale;emprise_au_sol;valeur_surface;nombre_etages;type_occupation;commentaires;annee_construction;type_erp;categorie_erp;complexes_sites;occupation;gid;the_geom
f.1;101;MAIRIE;60;RUE DE LA REPUBLIQUE;60, RUE DE LA REPUBLIQUE;ADMINISTRATION;13X40;1 040;R+1;Permanente;Toiture refaite;1975;W;3;;Commune;1;POINT (5.01 45.74)
f.2;102;GYMNASE ESSAI;2;CHEMIN DU TEST;2, CHEMIN DU TEST;SPORT;44X26;1250,5;RDC+SSOL+R;Permanente;;avant 1949;X;2;Complexe;Commune;2;POINT (5.02 45.74)
f.3;103;ECOLE EXEMPLE;5;RUE DU MODELE;5, RUE DU MODELE;ENSEIGNEMENT;600;900;RDC + 2 étages;Permanente;;années 60;R;4;;Commune;3;POINT (5.03 45.74)
f.4;104;LOCAL DEMO;;RUE HAUTE;RUE HAUTE;STOCKAGE;8X5;40;?;Ponctuelle;;inconnue;;;;Commune;4;POINT (5.04 45.74)
` };
L.cd76 = { ext: 'xlsx', A: [['Patrimoine bâti du département (liste fictive)'], [], ['Fiche_maj', 'Code', 'Nom_court', 'Categorie', 'Position_actuelle', 'Adresse_complete', 'Adresse_2', 'Code_postal', 'Ville', 'Commune_deleguees', 'CodeComm', 'longitude', 'latitude', 'result_status', 'ObjectId', 'GlobalId', 'x', 'y'],
  ['oui', 'C001', 'Collège des Essais', 'Collège', 'Propriété', '4 rue du Test', '', 76000, 'ROUEN', '', 76540, 1.0993, 49.4431, 'ok', 1, 'g1', 561000, 6928000],
  ['oui', 'C002', 'CMS Démo', 'Centre médico-social', 'Location', '12 avenue du Modèle', 'Bâtiment B', 76600, 'LE HAVRE', '', 76351, 0.1079, 49.4944, 'ok', 2, 'g2', 490000, 6937000],
  ['non', 'C003', 'Centre de secours Exemple', 'SDIS', 'Propriété', '1 route de Dieppe', '', 76200, 'DIEPPE', '', 76217, 1.0789, 49.9229, 'ok', 3, 'g3', 562000, 6981000]] };
// liste d'un gestionnaire : titre de présentation, « N° » de ligne, unités, énergies en toutes lettres, total en bas
L.gestion = { ext: 'xlsx', A: [['Liste des immeubles gérés au 1er janvier'], ['N°', 'Immeuble', 'Adresse', 'CP', 'Ville', 'Année de construction', 'Nb étages', 'Surface de plancher (m²)', 'Chauffage', 'Classe DPE', 'Date DPE', 'Consommation (kWh/m²/an)', 'Nb occupants', 'Propriétaire'],
  [1, 'Résidence du Test', '3 rue de la Paix', 1000, 'Bourg-en-Bresse', 1974, 4, 2450, 'Gaz de ville (chaufferie collective)', 'E', new Date(2022, 4, 12), 231, 96, 'SDC Résidence du Test'],
  [2, 'Immeuble de bureaux Exemple', '12 quai du Modèle', 1000, 'Bourg-en-Bresse', '2000', 2, '1 000 m²', 'PAC air/air + électricité', 'C (110)', '03/04/2021', 98, 50, 'SCI Exemple'],
  [3, 'Pavillon Démo', '7 impasse Haute', 1000, 'Bourg-en-Bresse', 'XIXe siècle', 1, 140, 'FOD', 'NC', '', '', 4, ''],
  ['', 'TOTAL', '', '', '', '', '', 3590, '', '', '', '', 150, '']] };
module.exports = L;
