// ----- Alertes officielles en anglais : valeurs connues -----
// Valeurs fixes des services publics (Géorisques, VigiEau, RappelConso) → anglais britannique, écrites à la main et relues
// (docs/relecture-securite-anglais.md). Lues par alertes.js, à l'affichage seulement ; une valeur absente reste en français.
// Les niveaux et les couleurs (Vigilance, Alerte, Crise, vert à rouge) et les phénomènes de Météo-France sont dans langue-en.js.
// La comparaison ignore les accents, les majuscules, les espaces doubles et la ponctuation de fin (alCle).
const ALERTES_EN = {
  // Risques recensés dans la commune (Géorisques, base GASPAR).
  risques: {
    'Inondation': 'Flood', 'Par une crue à débordement lent de cours d\'eau': 'Slow river flooding',
    'Par une crue torrentielle ou à montée rapide de cours d\'eau': 'Flash flood or fast-rising river', 'Par ruissellement et coulée de boue': 'Surface runoff and mudflow',
    'Par lave torrentielle (torrent et talweg)': 'Debris flow (torrent and valley floor)', 'Par remontées de nappes naturelles': 'Rising groundwater', 'Par submersion marine': 'Coastal flooding',
    'Mouvement de terrain': 'Ground movement', 'Affaissements et effondrements liés aux cavités souterraines (hors mines)': 'Subsidence and collapse linked to underground cavities (excluding mines)',
    'Éboulement ou chutes de pierres et de blocs': 'Rockslide or falling rocks and boulders', 'Éboulement, chutes de pierres et de blocs': 'Rockslide, falling rocks and boulders',
    'Glissement de terrain': 'Landslide', 'Avancée dunaire': 'Dune encroachment', 'Recul du trait de côte et de falaises': 'Retreat of the coastline and cliffs',
    'Tassements différentiels': 'Differential settlement of the ground', 'Retrait-gonflement des argiles': 'Shrinking and swelling of clay soils',
    'Séisme': 'Earthquake', 'Avalanche': 'Avalanche', 'Éruption volcanique': 'Volcanic eruption', 'Feu de forêt': 'Wildfire',
    'Phénomène lié à l\'atmosphère': 'Atmospheric hazard', 'Phénomènes météorologiques': 'Weather hazards', 'Cyclone/ouragan (vent)': 'Cyclone or hurricane (wind)',
    'Tempête et grains (vent)': 'Storm and squalls (wind)', 'Foudre': 'Lightning', 'Grêle': 'Hail', 'Neige et pluies verglaçantes': 'Snow and freezing rain', 'Radon': 'Radon',
    'Risque industriel': 'Industrial risk', 'Effet thermique': 'Thermal effect', 'Effet de surpression': 'Blast effect', 'Effet toxique': 'Toxic effect', 'Effet de projection': 'Flying debris',
    'Nucléaire': 'Nuclear', 'Rupture de barrage': 'Dam failure', 'Transport de marchandises dangereuses': 'Transport of dangerous goods', 'Engins de guerre': 'Unexploded ordnance',
    'Risque minier': 'Mining risk', 'Pollution des sols': 'Soil pollution',
  },
  sismique: { 'Tres faible': 'very low', 'Faible': 'low', 'Modérée': 'moderate', 'Moyenne': 'medium', 'Forte': 'high' },
  argiles: { 'Exposition faible': 'Low exposure', 'Exposition moyenne': 'Medium exposure', 'Exposition forte': 'High exposure' },
  mouvements: {
    'Effondrement / Affaissement': 'Collapse or subsidence', 'Glissement': 'Landslide', 'Éboulement': 'Rockslide', 'Coulée': 'Mudflow or debris flow',
    'Érosion de berges': 'Bank erosion', 'Mouvement de terrain': 'Ground movement',
  },
  // Usages de l'eau (VigiEau), relevés dans les arrêtés du 24 décembre 2026.
  usages: {
    'Abreuvement des animaux': 'Watering animals', 'Alimentation des fontaines ornementales': 'Supplying ornamental fountains',
    'Alimentation des fontaines publiques et privées d\'ornement': 'Supplying public and private ornamental fountains', 'Douches de plages et dispositifs analogues': 'Beach showers and similar equipment',
    'Arrosage des plantations d\'arbre de moins de 3 ans': 'Watering trees planted less than 3 years ago', 'Arrosage des centres équestres et carrières équestres': 'Watering riding centres and riding arenas',
    'Arrosage des espaces verts': 'Watering green spaces', 'Arrosage des espaces verts et pelouses': 'Watering green spaces and lawns',
    'Arrosage des espaces verts (pelouse, massifs fleuris, jardin d\'agrément, jardinières, plantes en pot)': 'Watering green spaces (lawn, flower beds, ornamental garden, window boxes, potted plants)',
    'Arrosage des golfs': 'Watering golf courses', 'Arrosage des jardins potagers': 'Watering vegetable gardens', 'Arrosage des potagers': 'Watering vegetable gardens',
    'Arrosage des golfs (Conformément à l\'accord cadre golf et environnement 2019-2024)': 'Watering golf courses (under the 2019-2024 golf and environment framework agreement)',
    'Arrosage des golfs(Conformément à l\'accord cadre golf et environnement 2019-2024': 'Watering golf courses (under the 2019-2024 golf and environment framework agreement)',
    'Arrosage des jardins potagers (y compris les serres non-agricoles)': 'Watering vegetable gardens (including non-agricultural greenhouses)',
    'Arrosage des jardins, pelouses, massifs fleuris, espaces verts publics ou privés': 'Watering gardens, lawns, flower beds and public or private green spaces',
    'Arrosage des massifs fleuris et des plantes en pot': 'Watering flower beds and potted plants', 'Arrosage des pelouses, massifs fleuris': 'Watering lawns and flower beds',
    'Arrosage des terrains de sport (y compris centres équestres, hippodromes, motocross ou autres véhicules)': 'Watering sports grounds (including riding centres, racecourses, motocross or other vehicle tracks)',
    'Arrosage des terrains de sport (y compris les hippodromes)': 'Watering sports grounds (including racecourses)', 'Arrosage des terrains de sport': 'Watering sports grounds',
    'Arrosage des terrains de sport et de loisirs (dont centres équestres, hippodromes, circuits de véhicules terrestres motorisés ou VTT)': 'Watering sports and leisure grounds (including riding centres, racecourses, tracks for motor vehicles or mountain bikes)',
    'Installations de production d\'électricité d\'origine hydraulique': 'Hydroelectric power plants',
    'Lavage de véhicule chez les particuliers': 'Washing vehicles at home', 'Lavage de véhicules chez les particuliers': 'Washing vehicles at home',
    'Lavage de véhicules par des professionnels': 'Washing of vehicles by professionals', 'Lavage de véhicules par des professionnels ou en station de lavage': 'Washing of vehicles by professionals or at a car wash',
    'Lavage de véhicule en station de lavage disposant d\'un système équipé d\'un recyclage de l\'eau (recyclage minimum de 70%)': 'Washing vehicles at a car wash with water recycling (at least 70% recycled)',
    'Lavage de véhicules en station de lavages disposant de lances « haute pression »': 'Washing vehicles at a car wash with high-pressure hoses',
    'Lavage de véhicules en station de lavages disposant de portiques': 'Washing vehicles at an automatic car wash',
    'Lavage de véhicules terrestres et engins nautiques chez les particuliers': 'Washing land vehicles and boats at home', 'Lavage de véhicules terrestres et engins nautiques par les professionnels': 'Washing of land vehicles and boats by professionals',
    'Lavage des embarcations motorisées ou non': 'Washing boats, motorised or not', 'Lavage des façades et toitures': 'Washing façades and roofs',
    'Nettoyage des façades, toitures, trottoirs et autres surfaces imperméabilisées': 'Cleaning façades, roofs, pavements and other sealed surfaces',
    'Nettoyage des voiries, trottoirs et autres surfaces imperméabilisées autres que façades et toitures': 'Cleaning roads, pavements and other sealed surfaces, other than façades and roofs',
    'Nettoyage des voiries, trottoirs, terrasses, façades, toitures et autres surfaces imperméabilisées': 'Cleaning roads, pavements, terraces, façades, roofs and other sealed surfaces',
    'Manœuvres d\'ouvrages hydrauliques': 'Operating hydraulic structures', 'Manoeuvres hydrauliques': 'Operating hydraulic structures',
    'Éclusage ou manœuvre de vannes d\'ouvrages ou installations hydrauliques (moulins, micro-centrales, biefs, plans d\'eau)': 'Operating locks or sluice gates on hydraulic structures (mills, micro power plants, mill races, ponds and lakes)',
    'Prélèvement en canaux': 'Taking water from canals', 'Prélèvement en cours d\'eau': 'Taking water from rivers and streams',
    'Prélèvements destinés au fonctionnement des milieux naturels': 'Taking water for natural habitats', 'Prélèvements destinés aux activités cynégétiques': 'Taking water for hunting activities',
    'Prélèvements directs en cours d\'eau pour des usages domestiques': 'Taking water directly from rivers and streams for household use',
    'Remplissage de citernes, réserves et cuves': 'Filling cisterns, reservoirs and tanks', 'Rejets de station d\'épuration': 'Discharges from sewage treatment works',
    'Remplissage / vidange des plans d\'eau': 'Filling or draining ponds and lakes', 'Remplissage des plans d\'eau': 'Filling ponds and lakes', 'Remplissage et appoints en eau des plans d\'eau': 'Filling and topping up ponds and lakes',
    'Remplissage et vidange de plan d\'eau': 'Filling and draining ponds and lakes', 'Remplissage et vidange des plans d\'eau et canaux d\'agrément': 'Filling and draining ornamental ponds, lakes and canals',
    'Vidange de plans d\'eau': 'Draining ponds and lakes', 'Vidange des plans d\'eau': 'Draining ponds and lakes',
    'Remplissage et vidange de piscines privées (de plus d\'1 m3)': 'Filling and draining private swimming pools (over 1 m³)',
    'Remplissage et vidange de piscines privées et bains à remous (de plus d\'1m3) à usage unifamilial': 'Filling and draining private swimming pools and hot tubs (over 1 m³) used by one family',
    'Remplissage et vidange de piscines publiques ou privées à usage collectif (y compris bains à remous)': 'Filling and draining public or private shared swimming pools (including hot tubs)',
    'Remplissage et vidange des piscines non collectives (≥ 1 m³)': 'Filling and draining swimming pools that are not shared (≥ 1 m³)', 'Remplissage et vidange des piscines à usage collectif': 'Filling and draining shared swimming pools',
    'Remplissage et vidange des piscines à usage individuel': 'Filling and draining swimming pools for individual use',
    'Structures gonflables/tubulaires privées à usage collectif > 1m3 nécessitant 1 vidange quotidienne pour raison sanitaire': 'Private inflatable or tubular pools for shared use > 1 m³ needing 1 daily draining for health reasons',
    'Activités de loisirs (professionnelles et amateurs) en cours d\'eau hors orpaillage': 'Leisure activities (professional and amateur) in rivers and streams, except gold panning',
    'Circulation dans le lit des cours d\'eau': 'Driving or walking in river beds', 'Navigation fluviale': 'River navigation', 'Pratique de la pêche': 'Fishing', 'Travaux en cours d\'eau': 'Works in rivers and streams',
    'Alimentation des fontaines d\'ornement en circuit ouvert (publiques et privées)': 'Supplying ornamental fountains whose water is not recirculated (public and private)',
    'Arrosage des jardins potagers (y compris serres non-agricoles)': 'Watering vegetable gardens (including non-agricultural greenhouses)',
    'Arrosage des pelouses, massifs fleuris, jardins agrément, espaces verts, golfs particuliers': 'Watering lawns, flower beds, ornamental gardens, green spaces and private golf courses',
    'Arrosage des terrains de sport dont aires et centres équestres, hippodromes, circuits motocross et VTT': 'Watering sports grounds, including riding areas and centres, racecourses, motocross and mountain bike tracks',
    'Lavage de véhicules et engins nautiques par les professionnels': 'Washing of vehicles and boats by professionals',
    'Lavage de véhicules et engins nautiques par des professionnels': 'Washing of vehicles and boats by professionals',
    'Lavage de véhicules et engins nautiques privés chez les particuliers': 'Washing private vehicles and boats at home',
    'Manoeuvre de vannes d\'installations hydrauliques': 'Operating sluice gates on hydraulic structures',
    'Manoeuvres des vannes d\'installations hydrauliques': 'Operating sluice gates on hydraulic structures',
    'Manœuvre des vannes sur des ouvrages hydrauliques': 'Operating sluice gates on hydraulic structures',
    'Manoeuvres de vannes sur le réseau hydrographique': 'Operating sluice gates on the river network',
    'Manœuvre des ouvrages hydrauliques': 'Operating hydraulic structures',
    'Manœuvre des ouvrages sur cours d\'eau': 'Operating structures on rivers and streams',
    'Manœuvres des ouvrages sur cours d\'eau': 'Operating structures on rivers and streams',
    'Gestion des ouvrages hydrauliques (hors plans d\'eau)': 'Managing hydraulic structures (except ponds and lakes)',
    'Gestion des ouvrages hydrauliques sur les cours d\'eau et bras secondaires': 'Managing hydraulic structures on rivers, streams and side channels',
    'Nettoyage des façades, toitures, trottoirs, voiries et autres surfaces imperméabilisées': 'Cleaning façades, roofs, pavements, roads and other sealed surfaces',
    'Pratique de la navigation de loisir, y compris le canoë et le kayak*': 'Leisure boating, including canoeing and kayaking',
    'Remplissage de piscines familiales': 'Filling family swimming pools',
    'Remplissage de piscines privées': 'Filling private swimming pools',
    'Remplissage des piscines privées': 'Filling private swimming pools',
    'Remplissage piscines privées et bains à remous (de plus d\'1m3)': 'Filling private swimming pools and hot tubs (over 1 m³)',
    'Remplissage et vidange de piscines privées': 'Filling and draining private swimming pools',
    'Remplissage des piscines accueillant du public': 'Filling swimming pools open to the public',
    'Vidange de piscines': 'Draining swimming pools',
    'Vidange de piscines (y compris accueillant du public)': 'Draining swimming pools (including those open to the public)',
    'Vidange des piscines privées (plus de 1m3)': 'Draining private swimming pools (over 1 m³)',
    'Remplissage, vidange des piscines privées (enterrées et hors sol), y compris < 1 m³': 'Filling and draining private swimming pools (in-ground and above-ground), including < 1 m³',
    'Vidange et remplissage des piscines privées à usage unifamilial (y compris piscines hors-sol ou < 1m3)': 'Draining and filling private swimming pools used by one family (including above-ground pools or < 1 m³)',
    'Vidange totale de plans d\'eau vers le réseau hydrographique': 'Completely draining ponds and lakes into the river network',
    'Alimentation des fontaines, bassins d\'ornement, jeux d\'eau,... en circuit fermé': 'Supplying fountains, ornamental ponds, water features, etc. whose water is recirculated',
    'Alimentation des fontaines, bassins d\'ornement, jeux d\'eau,... en circuit ouvert': 'Supplying fountains, ornamental ponds, water features, etc. whose water is not recirculated',
    'Alimentation des fontaines publiques et privées d\'ornement en circuit ouvert': 'Supplying public and private ornamental fountains whose water is not recirculated',
    'Alimentation des fontaines publiques et privées d\'ornement (Hors fontaines publiques et privées permettant l\'accès à l\'eau potable)': 'Supplying public and private ornamental fountains (except fountains that provide drinking water)',
    'Alimentation des fontaines publiques': 'Supplying public fountains',
    'Alimentation des plans d\'eau, étangs, bassins d\'agrément': 'Supplying lakes, ponds and ornamental ponds',
    'Vidange des plans d\'eau, étangs, bassins d\'agrément': 'Draining lakes, ponds and ornamental ponds',
    'Arrosage des espaces arborés (hors arboriculture)': 'Watering areas with trees (except fruit and tree growing)',
    'Arrosage des jardinières et suspensions': 'Watering window boxes and hanging baskets',
    'Arrosage des pelouses, espaces verts, massifs floraux ou arbustifs, y compris en pot et en cimetière': 'Watering lawns, green spaces, flower or shrub beds, including pots and cemeteries',
    'Arrosage des pelouses, massifs floraux ou arbustifs, y compris en pot et en cimetière': 'Watering lawns, flower or shrub beds, including pots and cemeteries',
    'Arrosage des pistes d\'hippodrome et des carrières de centres équestres': 'Watering racecourse tracks and riding centre arenas',
    'Arrosage des pistes d\'hippodrome et des carrières de centres équestre': 'Watering racecourse tracks and riding centre arenas',
    'Arrosage des fleurs et des massifs fleuris': 'Watering flowers and flower beds',
    'Arrosage espaces arborés, espaces verts, pelouses': 'Watering areas with trees, green spaces and lawns',
    'Arrosage des espaces arborés, pelouses, massifs fleuris, espaces verts': 'Watering areas with trees, lawns, flower beds and green spaces',
    'Arrosage des espaces arborés publics et privés': 'Watering public and private areas with trees',
    'Arrosage des pelouses, jardinières, plates-bandes fleuries et espaces verts publics et privés': 'Watering lawns, window boxes, flower borders and public and private green spaces',
    'Arrosage des pelouses,massifs fleuris et des plantes en pots': 'Watering lawns, flower beds and potted plants',
    'Arrosage des espaces verts publics et privés': 'Watering public and private green spaces',
    'Arrosage des pelouses': 'Watering lawns',
    'Autres usages des particuliers non cités': 'Other uses by private individuals, not listed',
    'Autres usages professionnels non cités': 'Other professional uses, not listed',
    'Irrigation des cultures par techniques économes : micro-aspersion, goutte à goutte': 'Irrigating crops with water-saving methods: micro-sprinklers, drip irrigation',
    'Nettoyage des véhicules (y compris par dispositifs mobiles) en station de lavage autorisée': 'Cleaning vehicles (including with mobile equipment) at an authorised car wash',
    'Nettoyage des véhicules roulants (Y compris par dispositifs mobiles) EN station de lavage': 'Cleaning road vehicles (including with mobile equipment) AT a car wash',
    'Nettoyage véhicules et bateaux (Y compris par dispositifs mobiles) HORS station de lavage': 'Cleaning vehicles and boats (including with mobile equipment) NOT at a car wash',
    'Prélèvements pour l\'alimentation des canaux de navigation': 'Taking water to supply navigation canals',
    'Remplissage ou mise à niveau des plans d\'eau': 'Filling or topping up ponds and lakes',
    'Lavage de véhicules par des professionnels du lavage avec portique': 'Washing of vehicles by professionals at an automatic car wash',
    'Lavage de véhicules par des professionnels (dont stations de lavage)': 'Washing of vehicles by professionals (including car washes)',
    'Lavage des véhicules dans les stations de lavage': 'Washing vehicles at car washes',
    'Lavage des véhicules en station de lavage': 'Washing vehicles at a car wash',
    'Lavage des véhicules chez les particuliers': 'Washing vehicles at home',
    'Lavage des véhicules, engins, bateaux (hors station de lavage)': 'Washing vehicles, machinery and boats (not at a car wash)',
    'Lavage de véhicules et bateaux chez les particuliers': 'Washing vehicles and boats at home',
    'Douches de plage': 'Beach showers',
    'Loisirs nautiques et pêche': 'Water sports and fishing',
    'Travaux': 'Works',
    'Travaux en cours d\'eau et voies d\'eau': 'Works in rivers, streams and waterways',
    'Utilisation des brumisateurs': 'Using misters',
    'Activités nautiques : cas général': 'Water activities: general case',
    'Faucardage (fauchage des végétaux)': 'Cutting water plants',
    'Prélèvements à usage domestique dans le milieu naturel': 'Taking water from the natural environment for household use',
    'Travaux conduisant à dégrader les performances de la collecte ou du traitement des eaux usées': 'Works that reduce the performance of sewage collection or treatment',
  },
  // Consignes VigiEau les plus courantes, phrase entière.
  consignes: {
    'Interdiction': 'Prohibited', 'Interdit': 'Prohibited', 'Interdiction totale': 'Totally prohibited', 'Pas de restriction': 'No restriction', 'Pas de restrictions': 'No restrictions', 'Autorisé': 'Allowed',
    'Interdiction de 8h à 20h': 'Prohibited from 8:00 to 20:00', 'Interdiction de 9h à 20h': 'Prohibited from 9:00 to 20:00', 'Interdiction de 11h à 18h': 'Prohibited from 11:00 to 18:00',
    'En situation de vigilance nous sommes tous incités aux économies volontaires pour tous les usages de l\'eau': 'At the “Caution” level, everyone is encouraged to save water voluntarily, whatever the use',
    'Sensibiliser le grand public et les collectivités aux règles de bon usage d\'économie d\'eau': 'Make the public and local authorities aware of how to use water sparingly',
    'Sensibiliser le grand public aux règles de bon usage d\'économie d\'eau': 'Make the public aware of how to use water sparingly', 'Sensibiliser le monde agricole aux règles de bon usage d\'économie d\'eau': 'Make farmers aware of how to use water sparingly',
    'En raison de la situation hydrologique, il est demandé à tous d\'avoir un usage économe et responsable de l\'eau': 'Because of the state of water resources, everyone is asked to use water sparingly and responsibly',
    'Par anticipation, il est demandé à tous les utilisateurs d\'eau d\'optimiser leurs consommations, qu\'elles soient destinées à un usage privé ou professionnel, et d\'éviter le gaspillage': 'As a precaution, all water users are asked to make the best use of the water they consume, for private or professional use, and to avoid waste',
    'Incitation des particuliers et des professionnels à économiser l\'eau. (Sensibilisation mais pas de restriction)': 'Individuals and professionals are encouraged to save water. (Awareness only, no restriction)',
    'Interdit à titre privé à domicile': 'Prohibited for private individuals at home',
    'L\'alimentation des fontaines publiques et privées en circuit ouvert est interdite': 'Supplying public and private fountains is prohibited if the water is not recirculated',
    'Interdiction totale sauf fontaines en circuit fermé ou impossibilité technique, préalablement signalées au service de police de l\'eau': 'Totally prohibited, except for fountains that recirculate their water or where technically impossible, reported in advance to the water police',
    'Interdiction sauf avec du matériel haute pression et avec un système équipé d\'un système de recyclage de l\'eau': 'Prohibited, except with high-pressure equipment and a water recycling system',
    'Interdit sauf si réalisé par une collectivité ou une entreprise de nettoyage professionnel': 'Prohibited, unless done by a local authority or a professional cleaning company',
    'Interdiction totale sauf impératifs de sécurité ou salubrité préalablement justifiés auprès du service de police de l\'eau': 'Totally prohibited, except for essential safety or public health reasons justified in advance to the water police',
    'Interdiction de remplissage sauf remise à niveau et premier remplissage si le chantier avait débuté avant les premières restrictions': 'Filling prohibited, except for topping up, and for a first filling if the building work began before the first restrictions',
    'Remplissage interdit sauf premier remplissage si le chantier avait débuté avant les premières restrictions, préalablement signalé au service de police de l\'eau': 'Filling prohibited, except for a first filling if the building work began before the first restrictions, reported in advance to the water police',
    'Interdiction sauf autorisation préalable du service de police de l\'eau': 'Prohibited, except with prior authorisation from the water police', 'Vidange interdite sauf autorisation préalable du service de police de l\'eau': 'Draining prohibited, except with prior authorisation from the water police',
    'Interdiction totale sauf pour les véhicules ayant une obligation réglementaire, sanitaire ou technique': 'Totally prohibited, except for vehicles with a regulatory, health or technical requirement',
    'Interdiction totale sauf abreuvement : interdiction de 8h à 20h': 'Totally prohibited, except for watering animals: prohibited from 8:00 to 20:00',
    'Interdiction du premier remplissage': 'First filling prohibited', 'Maintien à niveau interdit': 'Topping up prohibited', 'Remise à niveau autorisée': 'Topping up allowed',
    'Remise à niveau autorisée entre 20h et 8h': 'Topping up allowed between 20:00 and 8:00', 'Remplissage et vidange autorisé': 'Filling and draining allowed',
    'Remplissage et vidange autorisé. Nous sommes tous incités aux économies volontaires pour tous les usages de l\'eau': 'Filling and draining allowed. Everyone is encouraged to save water voluntarily, whatever the use',
    'Obligation d\'affichage des consommations d\'eau par programmes pour les stations professionnelles ouvertes au public': 'Professional car washes open to the public must display the water used by each programme',
  },
  // Motifs de rappel (RappelConso) les plus courants ; ceux qui nomment un germe ou une substance sont composés par MOTIF_DEBUT et MOTIF_AGENT.
  motifs: {
    'Non conformité chimique': 'Does not meet chemical standards', 'Non conformité bactériologique': 'Does not meet bacteriological standards', 'Non-conformité microbiologique': 'Does not meet microbiological standards', 'Une non conformité a été mise en évidence': 'A non-conformity was found', 'Produit non conforme': 'Product does not meet standards',
    'Risques microbiologiques': 'Microbiological risks', 'Risque chimique': 'Chemical risk', 'Risque allergène': 'Allergen risk', 'Suspicion contamination bactériologique': 'Suspected bacterial contamination', 'Suspicion de contamination microbiologique': 'Suspected microbiological contamination', 'Contamination bactériologique': 'Bacterial contamination', 'Contamination croisée': 'Cross-contamination',
    'Moisissures engendrées par un défaut d\'étanchéité d\'emballage provoquant des micro fuites': 'Mould caused by packaging that is not airtight, with micro-leaks', 'Moisissures engendrées par un défaut d\'emballage (micro fuites invisibles)': 'Mould caused by a packaging fault (invisible micro-leaks)',
    'Par application du principe de précaution, nous procédons au rappel de lots de laits infantiles dont la teneur en céréulide pourrait amener à un dépassement du seuil d\'exposition': 'As a precaution, we are recalling batches of infant milk whose cereulide content could lead to the exposure threshold being exceeded',
    'Retrait - rappel préventif suite enquête cas SHU': 'Precautionary withdrawal and recall after an investigation into cases of haemolytic uraemic syndrome (HUS)', 'Retrait': 'Withdrawal', 'Rappel préventif': 'Precautionary recall', 'Allergènes non indiqués présents dans les produits': 'Undeclared allergens present in the products',
    'Ces produits sont susceptibles de contenir un ou plusieurs corps étranger(s) dur(s) de couleur noire': 'These products may contain one or more hard black foreign bodies',
    'Défaut de fabrication, défaut d\'étanchéité (ex: micro fuites, thermoscellage défectueux) ou anomalies de conditionnement': 'Manufacturing defect, loss of airtightness (e.g. micro-leaks, faulty heat-sealing) or packaging faults', 'Défauts de fabrication': 'Manufacturing defects',
    'Non garantie de la stérilisation': 'Sterilisation not guaranteed', 'Absence de garantie de stérilisation': 'Sterilisation not guaranteed', 'Barème stérilisation non homologué': 'Sterilisation schedule not approved', 'Barème de stérilisation non valide': 'Sterilisation schedule not valid', 'Absence de test d\'étanchéité et de test de stabilité': 'No airtightness test and no stability test', 'Problème de stérilisation': 'Sterilisation problem',
    'Défaut de pasteurisation': 'Pasteurisation failure', 'Problème de pasteurisation': 'Pasteurisation problem', 'Produit non pasteurisé': 'Product not pasteurised', 'Défaut de maîtrise des barèmes de pasteurisation': 'Pasteurisation schedules not under control', 'Mauvais goût du lait': 'Milk tastes bad',
    'Validation insuffisante du traitement thermique (stérilisation) au regard de la durée de conservation indiquée': 'Heat treatment (sterilisation) not sufficiently validated for the shelf life shown', 'Validation insuffisante du traitement thermique': 'Heat treatment not sufficiently validated',
    'Le risque de développement de Clostridium botulinum ne peut être écarté': 'The risk of Clostridium botulinum growing cannot be ruled out', 'Rappel effectué par mesure de précaution': 'Recalled as a precaution', 'Par mesure de précaution': 'As a precaution', 'Principe de précaution': 'Precautionary principle', 'Mesure de précaution': 'Precautionary measure',
    'Recommandation de consommation journalière conduisant à un dépassement de la dose de référence aiguë en delta 9 THC': 'Recommended daily intake leading to more than the acute reference dose of delta-9-THC', 'Non conformité des produits dû à un taux de THC trop élevé conduisant à un dépassement de la dose de référence aiguë en delta 9 THC': 'Products do not meet standards: THC level too high, leading to more than the acute reference dose of delta-9-THC',
    'Retrait préventif suite à détection listeria dans un autre lot fabriqué le même jour': 'Precautionary withdrawal after Listeria was detected in another batch made the same day', 'Suspicion de contamination par listeria monocytogenes, associée à des instructions de cuisson jugées insuffisamment explicites pour garantir la maîtrise du risque sanitaire éventuel': 'Suspected contamination with Listeria monocytogenes, with cooking instructions judged not clear enough to keep any health risk under control',
    'Défaut de scellage': 'Sealing defect', 'Défaut de soudure': 'Seal defect', 'Défaut de soudure de l\'emballage': 'Packaging seal defect', 'Défaut d\'étanchéité': 'Not airtight', 'Défaut d\'emballage': 'Packaging fault', 'Mise en évidence d\'un défaut d\'étanchéité (micro-fuites)': 'Loss of airtightness found (micro-leaks)', 'Il existe un risque de perte d\'étanchéité au niveau du couvercle de la boîte': 'The lid of the tin may no longer be airtight', 'Micro-fuites': 'Micro-leaks', 'Produits gonflés': 'Swollen products', 'Produit gonflé': 'Swollen product',
    'Rupture de la chaîne de froid': 'Break in the cold chain', 'Rupture de chaîne du froid': 'Break in the cold chain', 'Rupture de la chaîne du froid pendant le transport': 'Break in the cold chain during transport', 'Rupture de la chaîne du froid durant le transport': 'Break in the cold chain during transport', 'Rupture de la chaîne du froid lors du transport': 'Break in the cold chain during transport', 'Rupture de la chaîne de froid par le transporteur lors du transport vers la plateforme de distribution': 'Break in the cold chain by the carrier during transport to the distribution centre', 'Non respect de la chaîne du froid': 'Cold chain not respected',
    'Erreur DLC': 'Wrong use-by date', 'DLC illisible': 'Use-by date unreadable', 'Absence de DLC': 'No use-by date', 'Erreur étiquetage': 'Labelling error', 'Erreurs d\'étiquetage': 'Labelling errors', 'Défaut d\'étiquetage': 'Labelling fault', 'Anomalie d\'étiquetage': 'Labelling fault', 'Erreur d\'étiquetage de la DLC': 'Wrong use-by date on the label', 'DDM dépassée': 'Best-before date passed', 'DLC dépassée': 'Use-by date passed', 'Absence d\'indication des allergènes': 'Allergens not declared', 'Absence d\'étiquetage': 'No label', 'Absence de la liste d\'ingrédients': 'No ingredients list', 'Défaut d\'emballage et d\'étiquetage': 'Packaging and labelling fault',
    'Suspension agrément sanitaire': 'Health approval suspended', 'Perte de maîtrise': 'Loss of control', 'Rappel demandé suite à une non conformité de production et d\'emballage': 'Recall requested after production and packaging were found not to meet standards', 'Il ne faut pas consommer le produit': 'Do not eat the product', 'Ne pas consommer': 'Do not eat', 'Produit adultéré': 'Adulterated product', 'Produit dangereux': 'Dangerous product', 'Intoxication': 'Poisoning', 'Intoxication alimentaire': 'Food poisoning',
    'Surpression dans les bouteilles': 'Excess pressure in the bottles', 'Défaut de goût': 'Taste defect', 'Erreur de technique de conservation': 'Error in the preserving method', 'Corps étranger dur': 'Hard foreign body', 'Rappel imposé par arrêté préfectoral': 'Recall required by a prefect’s order', 'Risque d\'étouffement': 'Choking hazard', 'Risque d\'explosion': 'Risk of explosion', 'Rappel fournisseur': 'Supplier recall', 'Autre risque': 'Other risk', 'Modifications organoleptiques': 'Changes in taste, smell or appearance', 'Erreur de conditionnement': 'Packing error', 'Problème de conservation': 'Storage problem', 'Problème de qualité': 'Quality problem', 'Dépassement de LMR': 'Above the maximum residue limit', 'Dépassement LMR': 'Above the maximum residue limit', 'Myosite éosinophilique (atteinte inflammatoire musculaire)': 'Eosinophilic myositis (inflammation of the muscle)',
    'Une teneur insuffisante en sel dans le produit ne permet pas sa bonne conservation': 'Not enough salt in the product for it to keep properly', 'Détection d\'une non-conformité lors de nos contrôles internes, susceptible d\'affecter la conservation dans le temps': 'A fault found during our in-house checks may affect how long the product keeps', 'Taux de listeria à DLC supérieur à la réglementation': 'Listeria above the legal limit at the use-by date',
    'Effets indésirables liés à la consommation de compléments alimentaires contenant du garcinia cambogia': 'Adverse effects linked to food supplements containing Garcinia cambogia', 'Suite à la publication le 5 mars 2025 de l\'avis Anses sur les effets indésirables du garcinia cambogia, les autorités françaises ont publié le 15/04/2025 un arrêté interdisant l\'utilisation de cette plante dans les compléments alimentaires': 'After ANSES published its opinion on the adverse effects of Garcinia cambogia on 5 March 2025, the French authorities issued an order on 15/04/2025 prohibiting the use of this plant in food supplements',
    'Rupture de la chaîne du froid': 'Break in the cold chain', 'Suspicion de contamination bactériologique': 'Suspected bacterial contamination', 'Suspicion de contamination bactériologique (listeria)': 'Suspected bacterial contamination (Listeria)',
    'Non conformité microbiologique': 'Does not meet microbiological standards', 'Contamination microbiologique': 'Microbiological contamination', 'Risque microbiologique': 'Microbiological risk', 'Contamination chimique': 'Chemical contamination',
    'Autres contaminants chimiques': 'Other chemical contaminants', 'Défaut de fabrication': 'Manufacturing defect', 'Erreur de DLC': 'Wrong use-by date', 'DLC erronée': 'Wrong use-by date', 'Date limite de consommation erronée': 'Wrong use-by date',
    'Mauvais étiquetage': 'Wrong labelling', 'Erreur d\'étiquetage': 'Labelling error', 'Rappel volontaire': 'Voluntary recall', 'Rappel de précaution': 'Precautionary recall', 'Rappel pour raison sanitaire': 'Recall for health reasons',
    'Substances allergisantes non déclarées': 'Undeclared allergens', 'Détection listeria dans l\'environnement de fabrication': 'Listeria detected in the production environment',
    'Dépassement des limites autorisées de pesticides': 'Pesticides above the permitted limits', 'Défaut de stérilisation': 'Sterilisation failure', 'Perte de maîtrise du process de stérilisation': 'Sterilisation process no longer under control',
    'Fermeture zone de pêche': 'Fishing area closed', 'Teneur en aflatoxine B1 supérieure à la limite réglementaire': 'Aflatoxin B1 above the legal limit',
    'Teneur supérieure à la limite autorisée en oxyde d\'éthylène dans un ingrédient': 'Ethylene oxide above the permitted limit in an ingredient',
  },
  categories: {
    'Additifs alimentaires': 'Food additives', 'Alcool et vin': 'Alcohol and wine', 'Aliments diététiques et nutrition': 'Dietary and nutritional foods', 'Aliments pour animaux d\'élevage': 'Farm animal feed',
    'Aliments pour animaux domestiques': 'Pet food', 'Aliments pour bébés': 'Baby food', 'Autres': 'Other food', 'Beurres d\'origine végétale, graisses margarines et huiles': 'Plant-based butters, fats, margarines and oils',
    'Boissons non alcoolisées': 'Non-alcoholic drinks', 'Cacao, café et thé': 'Cocoa, coffee and tea', 'Céréales et produits de boulangerie': 'Cereals and bakery products', 'Eaux': 'Water',
    'Escargots et grenouilles': 'Snails and frogs', 'Fruits et légumes': 'Fruit and vegetables', 'Herbes et épices': 'Herbs and spices', 'Lait et produits laitiers': 'Milk and dairy products',
    'Miel et gelée royale': 'Honey and royal jelly', 'Noix et graines': 'Nuts and seeds', 'Oeufs et produits à base d\'oeufs': 'Eggs and egg products', 'Plats préparés et snacks': 'Ready meals and snacks',
    'Produits de la pêche et d\'aquaculture': 'Fishery and aquaculture products', 'Produits sucrés': 'Sweet products', 'Soupes, sauces et condiments': 'Soups, sauces and condiments', 'Viandes': 'Meat',
  },
  zones: { 'France entière': 'All of France' },
};
// Motifs de rappel composés : la phrase entière doit être reconnue, morceau par morceau ; sinon le motif est un texte libre.
// Textes comparés sans accent, en minuscules (alCle). Germes, substances, allergènes et corps étrangers :
const MOTIF_AGENT = [
  [/^(?:germes? |bacteries? )?(?:pathogenes? )?l[iy]st[ei]ria(?: monocytog[eè]n[a-z]*| m(?:ono)?\b\.?)$/, 'Listeria monocytogenes'], [/^(?:germes? |bacteries? )?listeria(?: spp)?$/, 'Listeria'], [/^salmonel(?:les?|la|las)(?: spp?)?$/, 'Salmonella'],
  [/^salmonel(?:les?|la) (?:s\. )?(typhimurium|enteritidis|infantis|dublin|derby|newport|montevideo)$/, (m) => `Salmonella ${m[1].charAt(0).toUpperCase()}${m[1].slice(1)}`],
  [/^(?:bacteries? )?(?:escherichia|e\.?) ?coli$/, 'Escherichia coli'],
  [/^(?:(?:bacteries? )?(?:escherichia|e\.?) ?colis?(?: \/)? )?(?:(?:producteurs? de shiga ?toxines|shiga ?toxinogenes?)(?: \(stec\))?|\(?stec\)?)(?: (?:souche |: )?o? ?([\do]\d{1,2})(?: ?:? ?h ?(\d{1,2}))?)?$/, (m) => `Escherichia coli STEC${m[1] ? ` O${m[1].replace(/^[0o]/, '')}${m[2] ? `:H${m[2]}` : ''}` : ''}`],
  [/^e\.? ?coli o ?(\d{2,3})(?: ?: ?h ?(\d{1,2}))?$/, (m) => `Escherichia coli O${m[1]}${m[2] ? `:H${m[2]}` : ''}`],
  [/^staphylocoques?$/, 'staphylococci'], [/^staphylocoques? (?:a )?coagulase positive$/, 'coagulase-positive staphylococci'], [/^staphylococcus aureus$|^staphylocoques? dores?$/, 'Staphylococcus aureus'], [/^enterotoxines? staphylococciques?$/, 'staphylococcal enterotoxin'],
  [/^(clostridium (?:botulinum|perfringens)|bacillus cereus|vibrio (?:vulnificus|parahaemolyticus|cholerae)|cronobacter(?: sakazakii)?|campylobacter|yersinia enterocolitica|legionella)(?: spp)?$/, (m) => m[1].charAt(0).toUpperCase() + m[1].slice(1)],
  [/^norovirus$/, 'norovirus'], [/^(?:virus de l')?hepatite a$/, 'hepatitis A'], [/^moisissures?$/, 'mould'], [/^levures?$/, 'yeast'], [/^cereulide$/, 'cereulide'], [/^bacteries? pathogenes?$/, 'pathogenic bacteria'], [/^trichine$/, 'Trichinella'],
  [/^histamines?$/, 'histamine'], [/^a\.?b\.?v\.?t\.?(?: ?\( ?azote basique volatile? totale? ?\))?$|^azote basique volatile? totale?$/, 'total volatile basic nitrogen (TVBN)'],
  [/^aflatoxines?(?: totales)?$/, 'aflatoxins'], [/^aflatoxines? b1$/, 'aflatoxin B1'], [/^aflatoxines? b1 et (?:aflatoxines? )?totales$/, 'aflatoxin B1 and total aflatoxins'], [/^ochratoxines?(?: a)?$/, 'ochratoxin A'], [/^patuline$/, 'patulin'], [/^mycotoxines?$/, 'mycotoxins'], [/^(?:mycotoxines? )?t-?2 ?(?:toxine)? ?(?:et|\/|-) ?ht-?2(?: toxine)?$/, 'T-2 and HT-2 toxins'],
  [/^(?:mycotoxines? |toxines? )?(?:d')?alternaria$/, 'Alternaria toxins'], [/^deoxynivalenol$/, 'deoxynivalenol'], [/^zearalenone$/, 'zearalenone'], [/^fumonisines?$/, 'fumonisins'],
  [/^alcaloides?(?: de l'| d')ergot(?: de seigle)?$/, 'ergot alkaloids'], [/^alcaloides? tropaniques?$/, 'tropane alkaloids'], [/^alcaloides? pyrrolizidiniques?$/, 'pyrrolizidine alkaloids'], [/^glycoalcaloides?$/, 'glycoalkaloids'], [/^solanine$/, 'solanine'], [/^atropine$/, 'atropine'], [/^(?:graines? de )?datura$/, (m) => /^graine/.test(m[0]) ? 'thorn apple (Datura) seeds' : 'thorn apple (Datura)'],
  [/^(?:graines? d')?ambroisie$/, (m) => /^graine/.test(m[0]) ? 'ragweed seeds' : 'ragweed'], [/^(?:h\.?c\.?n\.? ?\(?)?acide cyanhydrique\)?$|^hcn$/, 'hydrocyanic acid (cyanide)'], [/^toxines? lipophiles?$/, 'lipophilic toxins'], [/^toxines? amnesiantes?$/, 'amnesic shellfish toxins'], [/^toxines? paralysantes?$/, 'paralytic shellfish toxins'], [/^toxines? diarrheiques?$/, 'diarrhetic shellfish toxins'], [/^biotoxines? marines?$/, 'marine biotoxins'], [/^toxines?$/, 'toxins'],
  [/^(?:oxyde d'ethylene|oxyde ethylene)$/, 'ethylene oxide'], [/^(?:produits? |substances? )?(?:pesticides?|phyto-? ?sanitaires?)$/, 'pesticides'], [/^residus? (?:de |d')?(?:produits? |substances? )?(?:pesticides?|phyto-? ?sanitaires?)$/, 'pesticide residues'],
  [/^(?:pesticides? ?[:(]? ?)?(chlorpyri(?:phos|fos)(?:-(?:ethyl|methyl))?|anthraquinone|flonicamide|oxamyl|acetamipride?|chlorate|dimethoate|omethoate|lambda-cyhalothrine|fipronil|nicotine|prosulfocarbe?|glyphosate|carbendazime?|dimethomorphe)\)?$/, (m) => ({ acetamipride: 'acetamiprid', flonicamide: 'flonicamid', 'lambda-cyhalothrine': 'lambda-cyhalothrin', carbendazime: 'carbendazim', prosulfocarbe: 'prosulfocarb', dimethomorphe: 'dimethomorph' }[m[1]] || m[1].replace('phos', 'fos'))],
  [/^plomb$/, 'lead'], [/^cadmium$/, 'cadmium'], [/^mercure$/, 'mercury'], [/^arsenic(?: inorganique)?$/, (m) => m[0] === 'arsenic' ? 'arsenic' : 'inorganic arsenic'], [/^nickel$/, 'nickel'], [/^metaux lourds$/, 'heavy metals'], [/^nitrates$/, 'nitrates'], [/^nitrites$/, 'nitrites'],
  [/^(?:hap|h\.a\.p|hydrocarbures aromatiques polycycliques)(?: \(hap\))?$/, 'polycyclic aromatic hydrocarbons (PAHs)'], [/^(?:residus? d')?(?:huiles? minerales? )?\(?(mosh ?\/ ?moah|moah|mosh)\)?$/, (m) => `mineral oils (${m[1].toUpperCase().replace(/ /g, '')})`], [/^huiles? minerales?$/, 'mineral oils'], [/^acrylamide$/, 'acrylamide'], [/^dioxines?$/, 'dioxins'], [/^dioxines? ?(?:\/|et) ?pcb$/, 'dioxins and PCBs'], [/^bisphenol a$/, 'bisphenol A'], [/^melamine$/, 'melamine'], [/^methanol$/, 'methanol'], [/^glycerol(?: \(e422\))?$/, (m) => /e422/.test(m[0]) ? 'glycerol (E422)' : 'glycerol'], [/^esters? (?:d'acides? gras de )?glycid[a-z]+$/, 'glycidyl esters'], [/^3-?mcpd$/, '3-MCPD'], [/^h\.?m\.?f\.?(?: \(hydroxymethylfurfural\))?$|^hydroxymethylfurfural$/, 'hydroxymethylfurfural (HMF)'],
  [/^(?:thc|(?:delta[- ]?9[- ]?|d9[- ]?)(?:thc|tetrahydrocannabiol|tetrahydrocannabinol)?)(?: \((?:delta[- ]?9[- ]?|d9[- ]?)?(?:thc|tetrahydrocannabinol)\))?$/, (m) => /9/.test(m[0]) ? 'delta-9-THC' : 'THC'], [/^cbd(?: \(cannabidiol\))?$|^cannabidiol$/, 'cannabidiol (CBD)'], [/^cannabinoides?$/, 'cannabinoids'], [/^muscimole?$/, 'muscimol'], [/^melatonine$/, 'melatonin'], [/^cafeine$/, 'caffeine'],
  [/^(sildenafil|sibutramine|tadalafil)$/, (m) => m[1]], [/^(?:extraits? de )?(?:la plante )?garcinia cambogia$/, (m) => /^extrait/.test(m[0]) ? 'Garcinia cambogia extracts' : 'Garcinia cambogia'], [/^sulfites?$/, 'sulphites'], [/^dioxyde de soufre$/, 'sulphur dioxide'], [/^acide sorbique$/, 'sorbic acid'], [/^glutamate$/, 'glutamate'], [/^dioxyde de titane(?: \(?e ?-?171\)?)?$/, (m) => /171/.test(m[0]) ? 'titanium dioxide (E171)' : 'titanium dioxide'], [/^(?:l')?additifs? (?:non autorises?|interdits?)$/, 'unauthorised additives'],
  [/^substances? (?:non autorisees?|interdites?)$/, 'unauthorised substances'], [/^residus? de medicaments? veterinaires?$/, 'veterinary drug residues'], [/^contaminants?$/, 'contaminants'], [/^contaminants? chimiques?$/, 'chemical contaminants'], [/^produits? (?:de nettoyage|nettoyants?)$/, 'a cleaning product'],
  // Corps étrangers.
  [/^corps? etrangers? (?:de type )?(?:morceaux?|fragments?|bris|debris|eclats?) de (plastique|verre|metal|bois)$/, (m) => `foreign bodies (pieces of ${MOTIF_MATIERE[m[1]]})`],
  [/^corps? etrangers?$/, 'foreign bodies'], [/^corps? etrangers?(?: de type| en|,)? ?\(?(metal(?:liques?)?|plastiques?|verre|bois|caoutchouc)\)?$/, (m) => ({ m: 'metal', p: 'plastic', v: 'glass', b: 'wooden', c: 'rubber' }[m[1][0]]) + ' foreign bodies'], [/^corps? etrangers? metalliques? et plastiques?$/, 'metal and plastic foreign bodies'],
  [/^corps? etrangers? \((?:des )?(?:petits )?(?:morceaux?|fragments?|bris|debris|eclats?) de (plastique|verre|metal|bois)( durs?)?\)$/, (m) => `foreign bodies (pieces of ${m[2] ? 'hard ' : ''}${MOTIF_MATIERE[m[1]]})`],
  [/^(?:petits )?(?:morceaux?|fragments?|bris|debris|eclats?|particules?|bouts?) (?:de |d')(plastique|verre|metal|bois|caoutchouc|inox|os|carton)( durs?)?$/, (m) => `pieces of ${m[2] ? 'hard ' : ''}${MOTIF_MATIERE[m[1]]}`], [/^(verre|plastique|metal|bois)$/, (m) => MOTIF_MATIERE[m[1]]], [/^(?:particules?|fragments?|morceaux?|filaments?|eclats?) metalliques?$/, (m) => /^filament/.test(m[0]) ? 'metal wires' : 'metal fragments'], [/^limaille (?:de fer|d'acier)$/, (m) => /fer$/.test(m[0]) ? 'iron filings' : 'steel filings'],
  [/^corps? etrangers? ?\(?(plastiques?|metal(?:liques?)?|verre|bois)( durs?)? ?(et\/ou|et|ou) ?(plastiques?|metal(?:liques?)?|verre|bois)\)?$/, (m) => { const n = x => ({ p: 'plastic', m: 'metal', v: 'glass', b: 'wood' }[x[0]]); return `foreign bodies (${m[2] ? 'hard ' : ''}${n(m[1])} ${{ et: 'and', ou: 'or' }[m[3]] || 'and/or'} ${n(m[4])})`; }],
  [/^cartilages?$/, 'cartilage'], [/^os$/, 'bone'], [/^insectes$/, 'insects'], [/^larves$/, 'larvae'], [/^noyaux?$/, 'fruit stones'],
  // Allergènes.
  [/^substances? allergisantes? non declarees?$/, 'undeclared allergens'],
  [/^(?:substances? allergisantes?|allergenes?)$/, 'allergens'], [/^laits?$/, 'milk'], [/^(?:proteines? de lait|proteines? laitieres?)$/, 'milk protein'], [/^lait de vache$/, 'cow’s milk'], [/^lactose$/, 'lactose'], [/^caseine(?: de lait)?$/, 'casein (milk)'], [/^oeufs?$/, 'egg'], [/^gluten$/, 'gluten'], [/^(?:farine de )?ble(?: \(gluten\))?$/, (m) => `${/^far/.test(m[0]) ? 'wheat flour' : 'wheat'}${/gluten/.test(m[0]) ? ' (gluten)' : ''}`], [/^seigle$/, 'rye'], [/^orge$/, 'barley'], [/^avoine$/, 'oats'], [/^sojas?$/, 'soya'], [/^arachides?$|^cacahuetes?$/, 'peanut'], [/^fruits? a coques?$/, 'tree nuts'], [/^noisettes?$/, 'hazelnut'], [/^amandes?$/, 'almond'], [/^pistaches?$/, 'pistachio'], [/^noix de cajou$|^cajou$/, 'cashew'], [/^noix$/, 'nuts'], [/^noix de pecan$/, 'pecan'], [/^sesames?$/, 'sesame'], [/^moutarde$/, 'mustard'], [/^celeris?$/, 'celery'], [/^lupin$/, 'lupin'], [/^poissons?$/, 'fish'], [/^crustaces?$/, 'crustaceans'], [/^mollusques?$/, 'molluscs'], [/^crevettes?$/, 'shrimp'],
];
const MOTIF_MATIERE = { plastique: 'plastic', verre: 'glass', metal: 'metal', bois: 'wood', caoutchouc: 'rubber', inox: 'stainless steel', os: 'bone', carton: 'cardboard' };
// Précisions à la fin d'un motif, traduites à la suite de ce qu'elles précisent.
const MOTIF_LIMITE = '(?:(?:la |les |aux? |a la |a l\'|l\')?(?:teneurs?|limites?|valeurs?|seuils?|normes?|criteres?|taux|reglementations?)(?: (?:de securite|maximal\\w*|maximums?|reglementaires?|autorise\\w*|applicables?|reglementations?|europeennes?|en vigueur|lmr|\\(lmr\\)|de residus|legales?))*)';
const motifLimite = s => /reglement|legale/.test(s) ? 'legal limit' : /norme/.test(s) ? 'standard' : 'permitted limit';
const MOTIF_FIN = [
  [/ (?:qui )?n'(?:est|etait) pas (?:mentionne|declare|indique|etiquete)e?s?(?: (?:sur|dans) (?:l'|la )?(?:etiquet(?:te|age)|emballage|liste d(?:es |')ingredients))?$/, () => ' not declared on the label'], [/ (?:dans|sur) (?:le |un )?produits? finis?$/, () => ' in the finished product'], [/ (?:detecte|decele|constate)e?s? lors d(?:'une |es |')(?:analyses?|auto-?controles?|controles?)(?: (?:microbiologiques?|internes?))?$/, () => ' found during testing'],
  [/ (?:\(?agent responsable de la (listeriose|salmonellose)\)|\(agent responsable du (botulisme)\))$/, m => ` (causes ${{ listeriose: 'listeriosis', salmonellose: 'salmonellosis', botulisme: 'botulism' }[m[1] || m[2]]})`],
  [/ (?:dans|sur) (?:le|les|ce|ces|nos|notre) produits?$/, m => / (?:les|ces|nos) /.test(m[0]) ? ' in the products' : ' in the product'], [/ (?:dans|sur) (?:le|ce) lot$/, () => ' in this batch'], [/ (?:dans|sur) un lot$/, () => ' in one batch'], [/ (?:dans|sur) un autre lot$/, () => ' in another batch'], [/ sur (?:un )?produits? prets? a manger$/, () => ' in a ready-to-eat product'],
  [/ (?:dans|sur) (?:un|l'un) des ingredients$| dans un (?:des )?ingredients?(?: utilise)?$/, () => ' in an ingredient'], [/ (?:dans|sur) (?:la|une) matiere premiere$/, () => ' in a raw material'], [/ dans l'environnement (?:de fabrication|de production)$/, () => ' in the production environment'], [/ dans l'environnement chez le (fabricant|fournisseur)$/, m => ` in the environment at the ${m[1] === 'fabricant' ? 'manufacturer' : 'supplier'}`], [/ chez (?:le|notre) fournisseur$/, () => ' at the supplier'], [/ chez le fabricant$/, () => ' at the manufacturer'],
  [/ (?:lors|suite a|dans le cadre) d(?:e|'un|'une) (?:auto-?controle|controle interne)(?: microbiologique)?$| en auto-?controle$/, () => ' during an in-house check'], [/ (?:lors|suite a|dans le cadre) (?:d'une |d')analyses? (?:micro|bacterio)?(?:bio)?(?:logiques?)?$| suite a analyses?(?: (?:micro|bacterio)(?:bio)?logiques?)?$/, () => ' during testing'],
  [/,? ?\(?(?:numeration |a un taux |avec un taux |a )?(?:<|inferieure?s? a) ?(\d+) ?ufc ?\/ ?g\)?$/, m => ` (below ${m[1]} CFU/g)`], [/,? ?\(?(?:a un taux |a )?(?:>|superieure?s? a) ?(\d+) ?ufc ?\/ ?g\)?$/, m => ` (above ${m[1]} CFU/g)`], [/ a un taux de ([\d.,]+) ?mg ?\/ ?kg$/, m => ` at ${m[1].replace(',', '.')} mg/kg`], [/ (?:dans|\/) ?(\d+) ?g$/, m => ` in ${m[1]} g`],
  [new RegExp(` (?:(?:a|en|avec|dans) (?:une? |des )?(?:teneurs?|taux|quantites?|niveaux?|concentrations?|seuils?|valeurs?) (?:nettement |tres )?)?(?:superieure?s? (?:a |aux? |a la |a l'|par rapport a )?|depassant |au[ -]dela (?:de |du |des )|au[ -]dessus (?:de |du |des ))${MOTIF_LIMITE}$`), m => ` above the ${motifLimite(m[0])}`],
  [/ superieure?s? a ([\d.,]+) ?mg ?\/ ?kg$/, m => ` above ${m[1].replace(',', '.')} mg/kg`], [/ > ?([\d.,]+) ?mg ?(?:d'azote ?)?\/ ?100 ?g(?: de chair(?: de poisson)?)?$/, m => ` above ${m[1].replace(',', '.')} mg/100 g`], [/ a (?:la )?dlc$/, () => ' at the use-by date'],
  [/ dans (?:la |le |les |l'|du |des |de la |de l'|une? )(\p{L}+(?: \p{L}+)?)$/u, m => MOTIF_ALIMENT[m[1]] ? ` in the ${MOTIF_ALIMENT[m[1]]}` : null],
  [/ hautement pathogene$/, () => ' (highly pathogenic)'], [/ \(substance active medicamenteuse interdite dans les aliments\)$/, () => ' (medicinal substance banned in food)'], [/ (?:a une teneur )?susceptible de presenter un risque pour (?:le consommateur|la sante)$/, () => ' at a level that may be a risk to the consumer'],
  [/(?:,? a une teneur| et recommandations de consommation journaliere)? conduisant a un depassement de la dose (?:de )?reference aigue(?: en (?:delta[- ]?9[- ]?)?thc)?(?: (?:etablie|definie) par l'efsa)?$/, m => `${/recommandations/.test(m[0]) ? ' and recommended daily intake' : ''} leading to more than the acute reference dose${/efsa/.test(m[0]) ? ' set by EFSA' : ''}`],
  [/ (?:a une?|en) (?:teneur|taux|quantite) (?:trop )?(?:elevee?|importante)$/, () => ' at a high level'], [/ non[ -]conformes?$/, () => ' not meeting the standard'], [/ interdits? dans les aliments\)$/, () => ''],
  [/ (?:qui n'est |qui ne sont )?(?:pas |non )(?:mentionne|declare|indique|notifie|signale|etiquete|presente?)e?s? (?:sur|dans) (?:l'|les |la |le )?(?:etiquet(?:te|tes|age|ages)|emballages?|produits?|liste (?:des |d')ingredients(?: du produit)?)$| non etiquetee?s?(?: sur le produit)?$/, m => / liste /.test(m[0]) ? ' not declared in the ingredients list' : ' not declared on the label'], [/ non (?:mentionne|declare|indique|notifie|signale)e?s?$/, () => ' not declared'],
];
const MOTIF_ALIMENT = { saucissons: 'dry sausages', 'saucissons secs': 'dry sausages', 'saucisson sec': 'dry sausage', fromages: 'cheeses', huile: 'oil', noix: 'nuts', pates: 'pasta', bananes: 'bananas', raisins: 'raisins', olives: 'olives', coriandre: 'coriander', menthe: 'mint', persil: 'parsley', basilic: 'basil', haricots: 'beans', piment: 'chilli', piments: 'chillies', gombos: 'okra', grenades: 'pomegranates', mangues: 'mangoes', chanvre: 'hemp', sesame: 'sesame', son: 'bran', farine: 'flour', fraises: 'strawberries', fraise: 'strawberries', epinards: 'spinach', gingembre: 'ginger', curcuma: 'turmeric', cannelle: 'cinnamon', paprika: 'paprika', cumin: 'cumin', poivre: 'pepper', epices: 'spices', riz: 'rice', mais: 'maize', lait: 'milk', fromage: 'cheese', beurre: 'butter', creme: 'cream', viande: 'meat', jambon: 'ham', saucisson: 'dry sausage', saucisses: 'sausages', poulet: 'chicken', thon: 'tuna', saumon: 'salmon', sardines: 'sardines', maquereau: 'mackerel', huitres: 'oysters', moules: 'mussels', concombre: 'cucumber', tomates: 'tomatoes', aubergines: 'aubergines', poivrons: 'peppers', citrons: 'lemons', oranges: 'oranges', pistaches: 'pistachios', noisettes: 'hazelnuts', amandes: 'almonds', cacahuetes: 'peanuts', figues: 'figs', dattes: 'dates', chocolat: 'chocolate', pain: 'bread', miel: 'honey', the: 'tea', quinoa: 'quinoa', sarrasin: 'buckwheat', lentilles: 'lentils' };
const MOTIF_DE = '(?:de la |de l\'|de |d\'une? |d\'|du |des |a la |a l\'|aux? |a |en |par (?:la |le |l\'|les |des |de la |du )?|avec |la |le |les |l\'|une? )?';
const MOTIF_PEUT = '(?:potentiel(?:le)?s?|possibles?|eventuelles?|probables?)';
// Tournures, dans l'ordre d'essai. {x} : germe, substance ou corps étranger, avec ses précisions.
const MOTIF_FORMES = [
  [`(?:suspicion|suspiscion|soupcon) (?:d'une? |de la |de |d')?${MOTIF_PEUT}? ?presence(?: ${MOTIF_PEUT})? ${MOTIF_DE}(.+)|presence (?:suspectee|presumee) ${MOTIF_DE}(.+)`, 'Suspected presence of {x}'],
  [`(?:suspicion|suspiscion|soupcon) (?:d'une? |de |d')?contamination ${MOTIF_DE}(.+)`, 'Suspected contamination with {x}'], [`(?:suspicion|suspiscion|soupcon) ${MOTIF_DE}(.+)`, 'Suspected {x}'],
  [`(?:risques? |possibilite )(?:${MOTIF_PEUT} )?(?:lie a |de |d'une? )?(?:la )?presence ${MOTIF_DE}(.+)|presence ${MOTIF_PEUT} ${MOTIF_DE}(.+)|${MOTIF_PEUT} presence ${MOTIF_DE}(.+)|trace ${MOTIF_PEUT} ${MOTIF_DE}(.+)|possibilite ${MOTIF_DE}(.+)`, 'Possible presence of {x}'],
  [`(?:(?:${MOTIF_PEUT} )?risque (?:${MOTIF_PEUT} )?(?:de |d'une? )?)contamination(?: ${MOTIF_PEUT}| fortuite)? ${MOTIF_DE}(.+)|contamination ${MOTIF_PEUT} ${MOTIF_DE}(.+)|${MOTIF_PEUT} contamination ${MOTIF_DE}(.+)`, 'Possible contamination with {x}'],
  [`contamination(?: microbiologique| bacteriologique)? ${MOTIF_DE}(.+)`, 'Contamination with {x}'], [`risques? (?:lie a |${MOTIF_PEUT} )?${MOTIF_DE}(.+)`, 'Risk of {x}'],
  [`(?:mise en evidence|detection|identification) (?:de |d'une? )(?:la )?(?:presence )?${MOTIF_DE}(.+)|(?:mise en evidence|detection) ${MOTIF_DE}(.+)`, '{x} detected'], [`(?:une |la )?(?:presence|presense|prescence) ${MOTIF_DE}(.+) (?:mis en evidence|detecte)e?s?`, 'Presence of {x} detected'],
  [`(?:une |des |les |l'|suite a (?:une |des )?|un |le )?(?:auto-?controles?|controles?|analyses?|tests?)(?: (?:microbiologiques?|bacteriologiques?|internes?|chimiques?|de controle))? (?:realisee?s? )?(?:ont |a )(?:mis en evidence|revele|montre|detecte|demontre) (?:de |d'|la |une )?(?:presence )?${MOTIF_DE}(.+)`, 'A test showed the presence of {x}'],
  [`(?:suite a (?:la |une )?)?${MOTIF_DE}(.+) (?:detectee?s?|decelee?s?)`, '{x} detected'], [`(?:presence|presense|prescence)s? ${MOTIF_DE}(?:l')?(?:un )?(?:allergenes? ?:? ?\\(?)(?:de |d'|du )?([^()]+)\\)?`, 'Presence of the allergen {x}'], [`(?:une |la )?(?:presence|presense|prescence|precence)s? (?:averee |confirmee |importante |fortuite )?${MOTIF_DE}(.+)`, 'Presence of {x}'],
  [`(?:l')?allergenes? \\(([^()]+)\\) non (?:declare|mentionne|indique|etiquete)e?s?|(?:l')?allergenes? non (?:declare|mentionne|indique|etiquete)e?s? ?[:(] ?([^()]+)\\)?`, 'Undeclared allergen: {x}'], [`(?:l')?allergenes? (?:de |d')?(.+)`, 'Allergen: {x}'],
  [`(?:un |des |leger )?depassements? (?:du |des |de la |de |d')?${MOTIF_LIMITE} ?(?:en |de |d'|des |du |pour (?:les |la |le |l')?|sur (?:un |une |la |le |les )?)(.+)`, m => `{x} above the ${motifLimite(m)}`], [`depassement (?:de |d'|des |du )?(?:lmr|limites? maximales? de residus)(?: \\(lmr\\))? (?:en |de |d'|sur |pour )(.+)`, '{x} above the maximum residue limit'],
  [`(?:une |des |la |le |les )?(?:teneurs?|taux|doses?|niveaux?|quantites?|concentrations?|seuils?)(?: trop)? elevee?s? ${MOTIF_DE}(.+)|(?:une |des |la |le |les )?(?:teneurs?|taux|doses?|niveaux?|quantites?|concentrations?)(?: ${MOTIF_DE})(.+?) (?:trop )?elevee?s?`, m => /\btrop\b/.test(m) ? 'Level of {x} too high' : 'High level of {x}'], [`(?:une |des |la |le |les )?(?:teneurs?|taux|doses?|niveaux?|quantites?|concentrations?|exces|seuils?) ${MOTIF_DE}(.+ (?:superieur|depassant|au[ -]d|> ?\\d|non[ -]conforme).*)`, '{x}'], [`exces ${MOTIF_DE}(.+)`, 'Too much {x}'],
  [`(?:les |le |ce |ces )?produits? (?:est |sont )?(?:contamines?|susceptibles? d'etre contamines?)(?: bacteriologiquement)? ${MOTIF_DE}(.+)`, m => /susceptible/.test(m) ? 'Product possibly contaminated with {x}' : 'Product contaminated with {x}'], ['(.+)', '{x}'],
].map(([r, f]) => [new RegExp(`^(?:${r})$`), f]);
// Phrases entières qui accompagnent un motif.
const MOTIF_AVANT = [[/^(?:par|a titre de) (?:mesures? de )?precautions?[ ,:]+/, 'As a precaution: '], [/^mesure de precaution ?: /, 'As a precaution: '], [/^(?:rappel|retrait)(?: volontaire)? ?: /, 'Recall: '], [/^rappel volontaire (?:suite a |pour |du a )(?:la |une |un )?/, 'Voluntary recall: '],
  [/^(?:retrait|rappel|retrait[ /-]+rappel)(?: (?:du |de )?(?:produits?|lots?))?(?: preventif)? (?:suite (?:a )?|pour |en raison d(?:e |'))(?:la |une |un )?/, 'Product recalled: '], [/^(?:mise en evidence|detection) (?:de |d'un |des )(?=depassement|teneur|taux)/, ''], [/^(?:une |des |les |l'|un |le )?(?:auto-?controles?|controles?|analyses?|tests?)(?: (?:microbiologiques?|internes?|chimiques?|de controle|matieres? premieres?))? (?:ont |a )(?:mis en evidence|revele|montre) (?:une? |des )?(?=depassement|teneur|taux|quantite)/, m => /matiere/.test(m) ? 'Tests on a raw material showed: ' : 'A test showed: '], [/^(?:suite a|en raison de|en raison du|du a|cause) (?:la |une |un |l')?/, ''], [/^en raison d'(?:une? )?/, ''], [/^(?:non[ -]conformites? |contamination |risque )(?:chimique|microbiologique|bacteriologique) ?[:(=-] ?/, m => `${/^non/.test(m) ? 'Does not meet {} standards' : /^conta/.test(m) ? '{} contamination' : '{} risk'}: `.replace('{}', /chimique/.test(m) ? 'chemical' : 'microbiological').replace(/^[a-z]/, c => c.toUpperCase())], [/^analyses? non[ -]conformes? ?[:-]? ?/, 'Test failed: ']];
function motifAgent(k, base = 0) {
  const a = MOTIF_AGENT.map(([r, v]) => { const m = r.exec(k); return m && (typeof v === 'function' ? v(m) : v); }).find(Boolean);
  if (a || base > 4) return a || '';
  if (/ ?,$/.test(k)) return motifAgent(k.replace(/ ?,$/, ''), base + 1);
  for (const [r, v] of MOTIF_FIN) {
    const m = r.exec(k);
    if (!m || !m.index) continue;
    const suite = v(m), x = suite != null && motifAgent(k.slice(0, m.index).trim(), base + 1);
    if (x) return x + (x.includes('§') ? '' : '§') + suite;
  }
  // « mycotoxines (ochratoxine a) » : les deux doivent être connus.
  const par = /^([^()]+?) ?\(([^()]+)\)$/.exec(k);
  if (par) { const x = motifAgent(par[1], base + 1), y = x && motifAgent(par[2], base + 1); if (y) return `${x.replace('§', '')} (${y.replace('§', '')})`; }
  const tr = /^(?:de |des |d')?(?:traces?|residus?) (?:de |d'|du |de l'|de la )(?:l'allergene |allergene )?(.+)$/.exec(k);
  if (tr) { const x = motifAgent(tr[1], base + 1); return x && `${/^(?:de |des |d')?residu/.test(k) ? 'residues' : 'traces'} of ${/allergene /.test(k) ? 'the allergen ' : ''}${x}`; }
  const l = k.match(/^(.+?)(, | et\/ou | et | ou | \/ | \+ |\/)(.+)$/);
  if (!l) return '';
  const x = motifAgent(l[1], base + 1), y = x && motifAgent(l[3].replace(new RegExp(`^${MOTIF_DE}`), ''), base + 1);
  return y && x.replace('§', '') + ({ ' et ': ' and ', ' ou ': ' or ', ' et/ou ': ' and/or ' }[l[2]] || l[2]) + y.replace('§', '');
}
// « {x} detected » se place avant les précisions : « Listeria detected in the product ».
function motifPlace(forme, x) {
  const liste = /(?:,| and ) ?/.test(x), f = liste ? forme.replace(/\ballergen\b/, 'allergens') : forme;
  return f === '{x} detected' && x.includes('§') ? x.replace('§', ' detected') : f.replace('{x}', () => x.replace('§', ''));
}
// Date erronée : « dlc 25/01/26 au lieu du 27/12/25 ».
const MOTIF_DATE = /^(?:(?:erreur|anomalie|defaut)s? (?:d'etiquetage|d'impression|d'indication|de|sur)? ?(?:de |sur |: ?|- ?)?(?:la |l')?)?(dlc|ddm|date limite de consommation|date de durabilite minimale)?(?: \(dlc\))?(?: erronee)?(?: sur l'etiquet(?:te|age))?[ :,.\-–(]*(?:(?:dlc|ddm) )?(?:etiquetee |indiquee |affichee |mentionnee |imprimee |notee )?(?:au |du |le |= ?)?(\d{1,2}[/.]\d{1,2}[/.]\d{2,4})(?: (?:indiquee|etiquetee|affichee))? (?:au lieu|a la place) (?:de |du |d'|de la )?(?:dlc )?(?:au )?(\d{1,2}[/.]\d{1,2}[/.]\d{2,4})\)?$/;
function motifDate(k) {
  const m = MOTIF_DATE.exec(k);
  return m ? `Wrong ${/^(?:ddm|date de d)/.test(m[1] || '') ? 'best-before date' : m[1] ? 'use-by date' : 'date'}: ${m[2]} instead of ${m[3]}` : /^(?:(?:erreur|anomalie|defaut)s? )(?:d'etiquetage |d'impression |d'indication |de |sur )*(?:la )?(?:dlc|date limite de consommation)(?: \(dlc\))?$/.test(k) ? 'Wrong use-by date' : '';
}
function motifCompose(k, prof = 0) {
  k = k.replace(/ (?:est|sont) (?=superieur|trop elev|non[ -]conforme)/, ' ');
  const date = motifDate(k);
  if (date) return date;
  const connu = prof && alIndex.motifs.get(k);
  if (connu) return connu;
  for (const [r, f] of MOTIF_FORMES) {
    const m = r.exec(k), g = m && m.slice(1).find(Boolean), x = g && motifAgent(g.trim());
    if (x) { const s = motifPlace(typeof f === 'function' ? f(m[0]) : f, x); return s.charAt(0).toUpperCase() + s.slice(1); }
  }
  if (prof > 3) return '';
  for (const [r, f] of MOTIF_AVANT) {
    const m = r.exec(k), x = m && motifCompose(k.slice(m[0].length).replace(/\)$/, c => /\($/.test(m[0]) ? '' : c), prof + 1);
    if (x) { const a = typeof f === 'function' ? f(m[0]) : f; return a + (a ? x.replace(/^[A-Z](?=[a-z]+ (?:of|contamination|presence|level)\b)/, c => c.toLowerCase()) : x); }
  }
  const p = k.split(/(\. | [-–] | ?: | ; )/), e = p.map((x, i) => i % 2 ? (/:/.test(x) ? ': ' : '. ') : motifCompose(alCle(x), prof + 1));
  if (p.length < 3 || p.length > 9 || !e.every(Boolean)) return '';
  return e.filter((x, i) => i % 2 ? e[i + 1] !== e[i - 1] : !i || x !== e[i - 2]).join('').replace(/: (?!(?:Listeria|Salmonella|Escherichia|Staphylococcus aureus|Clostridium|Bacillus|Vibrio|Cronobacter|Campylobacter|Yersinia|Legionella|Alternaria|Garcinia|Trichinella)\b)[A-Z](?=[a-z])/g, c => c.toLowerCase());
}
