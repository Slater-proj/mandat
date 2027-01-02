# Feuille de route

Chaque étape tient dans une session Claude (`/etape 2.1`). Une étape est finie quand son critère est vérifié par un test ou une simulation.

## Phase 1 : socle jouable (livré, v0.1)
- [x] Monde aléatoire, 4 villes, relief, eau, forêts, terrassement
- [x] Habitants autonomes : besoins, famille, emploi, relations, souvenirs, opinions
- [x] Construction, réseaux, budget, impôts, ordonnances, programmes scolaires
- [x] Élections, promesses vérifiées, campagne, pétition, bras droit, bilan d'absence
- [x] Gangs, rixes, mafia, corruption, scandales, prison ; dix crises à choix
- [x] Météo, incendies, marchés régionaux, achat de terres
- [x] Interface ordinateur et mobile, Docker, console d'administration, tests, CI

## Version 0.2 (livrée)
- [x] Réseau de neurones par ville, entraîné puis apprenant en continu
- [x] Règlement d'urbanisme et bâtiments procéduraux
- [x] Recherche, annales, mines, port, aéroport, fusion
- [x] Guerres, défense antiaérienne, murs, mines, abris, sous-sol
- [x] Vie d'ancien maire, implantation, accéléré jusqu'à la campagne
- [x] Conversation avec un habitant, modèle local facultatif
- [x] Rendu : lumière, matières, terrassement, habitants articulés, animaux, bateaux, avions

## Version 0.3 (livrée)
- [x] Habitants : origine, projet de vie, caractère, échelle du crime, dépendances, ermites, chasseurs, métiers propres à chaque bâtiment
- [x] Nature : neuf essences, saisons, repousse, friches, six espèces animales
- [x] Catastrophes : feux qui se propagent, bombardiers d'eau, crues, séismes, effondrements, accidents, canicules
- [x] Matières premières, stocks, déchets ; fonctionnement, budget et fermeture de chaque bâtiment
- [x] Bureau du maire : dossiers, permis, projets, pots-de-vin, surfacturation
- [x] Marché immobilier, classes sociales, inégalités, logements sociaux
- [x] Accords entre villes : énergie, eau, déchets, denrées, science, police, jumelage, embargo
- [x] Rôles : maire, habitant (huit métiers), observateur, dieu ; maison à acheter, agrandir et meubler
- [x] Administration des joueurs, options du monde, discussion entre joueurs
- [x] Code en anglais, formateur, contrôle de style, CI en cinq volets

## Version 0.4 (livrée)
- [x] Feu piloté par la chaleur, le vent et l'humidité ; bêtes en fuite, évacuations, repousse
- [x] Onze ciels, prévisions, fêtes de saison, réactions des habitants
- [x] Air, bruit, rivière, gaz ; sept équipements et trois ordonnances
- [x] Trains, autoroutes, ferries, cargos, avions : lignes, horaires sans collision, recettes, panneau Transports
- [x] Lancement sous Windows sans Docker, dossier portable, contrôle en CI

## Version 0.5 (livrée)
- [x] Édition des voies : poser, élargir, convertir, retirer route, autoroute et rail, avec devis avant de valider
- [x] Réseaux séparés : câbles, canalisations et gaz se posent et se retirent seuls, vue du sous-sol, pylônes hors des routes
- [x] Terrain au pinceau : monter, creuser, niveler, adoucir, colline, montagne, lac ; annuler et rétablir
- [x] Faune : neuf espèces, chaque bête a un âge, des réserves et des gènes ; pâturage, hibernation, épidémies, routes
- [x] Migrations animales : oies, cigognes, saumons, chevreuils ; un barrage fermé ou une rivière sale les arrête
- [x] Habitants : grossesses, démographie, départs motivés, vagues venues de loin
- [x] Niveaux de vol pour les avions, trains et avions indépendants
- [x] Serveur mesuré et borné : 1 Go de mémoire, aucune carte graphique

## Version 0.6 (livrée)
- [x] Rumeurs, conseil municipal, débat en texte libre, gazette
- [x] Modèle de langage embarqué, appris au démarrage en une demi-seconde, sans carte graphique ni service extérieur
- [x] Ambiance sonore synthétisée
- [x] Rendu : nuit au clair de lune, horizon brumeux à la place du bord de carte, prairies nuancées, toits de tours variés

## Version 0.7 (livrée)
- [x] Campagne en sept chapitres, défis à médailles, ambitions qui débloquent des monuments
- [x] Bâtiments bien plus variés, terrains vides habillés, portraits dessinés pour chaque habitant
- [x] Animations : grande roue, phare la nuit, jets d'eau, drapeaux au vent, cerfs-volants, tracteurs, inaugurations
- [x] Relecture : sauvegarde illisible reprise depuis une copie, mises à jour de la carte mal lues, argent créé par une livraison manquée
- [x] Géométrie testée : chaque modèle tient sur sa parcelle

## Version 0.8 (livrée)
- [x] Âges de la ville, du hameau à la mégalopole ; époques de la région ; villes qui naissent, s'absorbent, tombent et renaissent
- [x] Guerre jouable en temps réel : unités, ordres, bases, défenses, expérience, ruines
- [x] Régimes, de la démocratie libérale à la dictature, dissidence, révolutions et putschs
- [x] Savoirs : métiers de la ville et talents du maire qui débloquent bâtiments, unités et bonus
- [x] Arme atomique, retombées, hiver nucléaire, riposte automatique
- [x] Course spatiale : fusée à deux étages, booster rattrapé par sa tour, vaisseau qui se pose debout
- [x] Jumeau numérique : essayer une loi ou un impôt sur des copies de la ville avant de décider
- [x] Tailles réalistes des grands équipements, emplacements surlignés pendant la pose
- [x] Destructions par morceaux, poussière, ruines reprises par la végétation ; buissons, herbes hautes, roseaux
- [x] Opinions durables : des convictions que seule la vie change, sinon toute la ville finissait par penser pareil
- [x] Image Docker publiée, volume externe, proxy inverse, export et import du monde depuis le jeu

## Version 0.9 (livrée)
- [x] Général qui imagine : il joue chaque plan sur une table avant de choisir, et montre ses estimations au maire
- [x] Emprunts : note de crédit, banque, emprunt citoyen, ville amie, mafia ; défauts de paiement et leurs suites
- [x] Lignes de bus et de tramway tracées arrêt par arrêt, avec leurs vrais voyageurs
- [x] Quartiers dessinés au pinceau, neuf règles locales, avis de leurs habitants
- [x] Cap politique de chaque maire, et conseil par un modèle de langage facultatif, chez soi ou en ligne

## Version 1.0 (livrée)
- [x] Gisements tirés au sort à la création du monde : charbon, fer, cuivre, or, cobalt, uranium, pétrole, gaz, à terre et en mer ; prospection
- [x] Mines, puits, plateformes ; aciérie, raffinerie, usine de composants, usine automobile ; bourse de commerce
- [x] Marché mondial à prix mouvants, conjoncture, consignes de vente, achats immédiats, contrats avec l'étranger, droits de douane, concessions privées
- [x] Marché de l'armement, avec ses suites diplomatiques
- [x] Puissances hors de la carte : commerce, ultimatums, blocus et missiles auxquels on échappe
- [x] Ouragan, tornade, déluge, grand froid, canicule : annoncés, rares, avec des mesures à prendre
- [x] Vraie géographie : chaînes plissées, volcans, vieux massifs, fossés à grand lac, îles, deltas ; mer, sources et rivières nommées
- [x] Phénomènes dessinés en volume : trombe, ouragan, foudre, brume de vallée, glace, sol détrempé
- [x] Le sol garde les traces de la guerre : trous d'obus, cratère atomique
- [x] Quatre campagnes en actes, bac à sable, puis des horizons sans fin
- [x] Sol bétonné et biodiversité ; une ville peut couvrir toute la carte et en payer le prix. *Critère : `industry.test.ts`, « une ville de béton ».*

## Version 1.1 (livrée) : prendre les commandes
Un mode en plus ; la carte et la stratégie restent le cœur du jeu, et la vue du dessus ne change pas.
- [x] Cinq engins de chantier (tractopelle, bouteur, pelleteuse, camion-benne, compacteur) ; le relief modelé devient celui de la carte. *Critère : `ground.test.ts` et `drive.test.ts`, pas un gramme de terre créé ni perdu.*
- [x] Terre cohésive en couches, parois qui cèdent par pans, sillons de godet, traces de chenilles, eau qui ravine
- [x] Rochers solides ; arbres qui basculent, buissons pliés, écrasés ou déracinés
- [x] Vivre la vie d'un habitant : conduire, marcher, voir par ses yeux
- [x] Mener en personne un fantassin, un char, un hélicoptère
- [x] Corps scannés et mouvements capturés, pied d'appui verrouillé au sol, matières photographiées
- [x] Avertissement et rendu allégé quand la machine du joueur n'a pas de carte graphique

## Version 1.2 (livrée) : un monde naturel, des villes ambitieuses
- [x] Ciel en temps réel, mairie en temps de jeu, tout réglable. *Critère : `sky.test.ts`, deux changements de temps au plus en une heure de jeu.*
- [x] Villes PNJ qui s'étendent, s'arment, cherchent et se disputent la région. *Critère : `war.test.ts`, `progress.test.ts`, 200 jours sur trois graines.*
- [x] Bâtiments qui s'usent, s'agrandissent, se modernisent ; mairie dessinée par le joueur ; recherche sans fin. *Critère : `evolve.test.ts`.*
- [x] Nuisances, quartiers aisés, modestes ou délaissés, plages fréquentées. *Critère : `nuisance.test.ts`, `quarters.test.ts`, `beach.test.ts`.*
- [x] Routes courbes, viaducs et bretelles, voie simple ou double, boucles, gares à niveau, aucune voie sans issue
- [x] Habitants et bêtes qui marchent au bon pas, vont quelque part, montrent leurs émotions ; chasseurs, promeneurs de chien
- [x] Réponses selon la personne, son rôle et son caractère
- [x] Trois niveaux de graphismes
- [x] Quatre tailles de carte, plusieurs parties, observateur sans objectifs dont la ville continue. *Critère : `sizes.test.ts`, `server.test.ts`.*

## Version 1.3 (livrée) : des peuples, des rancunes, une nature qui se perpétue
- [x] Bâtiments, rues et rails posés dans le terrain : talus, soubassements, trottoirs qui se rejoignent
- [x] Villes avec un peuple, une foi, un tempérament et une mémoire ; rivalités de plusieurs années, vassaux, colonies, révoltes. *Critère : `heritage.test.ts`.*
- [x] Habitants aux caractères tranchés, qui changent leurs choix et leurs paroles. *Critère : `humours.test.ts`.*
- [x] Cinq espèces de plus, parades, petits qui suivent, sommeil. *Critère : `species.test.ts`.*
- [x] Huit lieux de loisirs et de vie, dont un cimetière, avec métiers, effets et animations. *Critère : `leisure.test.ts`.*
- [x] Dix modèles de véhicules, phares, ciel qui change en douceur, impacts de pluie. *Critère : `fleet.test.ts`.*
- [x] Menus en six rubriques, recherche, tailles adaptées au doigt
- [x] Mairies en déficit qui économisent vraiment ; plus de rues doublées. *Critère : `finance.test.ts`, `world.test.ts`, neuf graines inédites sur neuf ans.*

## Version 1.4 (livrée) : un monde qui ne s'arrête jamais
- [x] Maires bons, mauvais, avares, véreux : causes et suites réelles. *Critère : `purse.test.ts`.*
- [x] Un colon refonde une ville quand tout est détruit ; terre vierge ; défi « Partir de rien ». *Critère : `pioneers.test.ts`.*
- [x] Trafic issu des trajets réels, stationnement, bouchons, choix de la route et du mode. *Critère : `traffic.test.ts`.*
- [x] Priorités, feux, clignotants, ronds-points, piétons qui attendent, files d'attente. *Critère : `manners.test.ts`.*
- [x] Vieillissement, abandon, reprise, lofts, sauvetage par la mairie. *Critère : `renewal.test.ts`.*
- [x] Une architecture par métier, couleurs par quartier, vraies voitures à l'arrêt. *Critères : `forms.test.ts`, `moods.test.ts`.*
- [x] Chantiers étage par étage ; saisons progressives ; fenêtres qui s'allument une à une
- [x] Virages et trottoirs de largeur constante ; prairies, sous-bois et rivages. *Critère : `bends.test.ts`.*
- [x] Affichage limité à ce qui se voit, travaux découpés, test de la machine. *Critère : `bench.test.ts`.*

## Version 1.5 (livrée) : des vies qui se tiennent
- [x] Chacun rentre avec le véhicule qu'il a pris ; tout-petits accompagnés, main dans la main ; visites chez des gens présents. *Critère : `traffic.test.ts`, `journeys.test.ts`.*
- [x] Thermomètre progressif, enchaînement plausible des ciels. *Critère : `environment.test.ts`.*
- [x] Écoles et soins loin des nuisances ; bêtes qui contournent les bâtiments. *Critère : `wildlife.test.ts`.*
- [x] Bitume, dalles, pluie et neige sur les rues ; places sans feux au milieu ; cascades entières
- [x] Installation en une ligne, diagnostic, HTTPS en une commande. *Critère : essai réel dans la CI.*

## Version 1.6 (livrée) : la ville qu'on dessine vraiment
Issue d'un essai de la version en ligne par le commanditaire. Chaque point est repris de sa liste.

- [x] R1 **Outil de route** : départ sur une rue existante, clic après clic, virage réglable pendant la pose (molette, + et -, Maj pour l'angle droit, F pour l'autre côté), aperçu de la vraie courbe. *Critère : `course.test.ts`, `drawing.test.ts`.*
- [x] R2 **Véhicules persistants** : chaque voiture, vélo ou moto appartient à quelqu'un, attend où on l'a laissé et ne disparaît jamais en route ; vélos en libre-service ; les voitures freinent devant les passants. *Critère : `garage.test.ts`, `kerb.test.ts`.*
- [x] R3 **Faux parcs retirés, forêts denses, arbres moins cubiques, qualité automatique juste**. *Critère : `ease.test.ts`, `trees.test.ts`.*
- [x] R4 **Personnages et animaux** : mêmes proportions que les voitures, aucun trou, gestes naturels ; les ouvriers ne marchent que sur ce qui est bâti. *Critère : `dress.test.ts`, `site.test.ts`, `arms.test.ts`.*
- [x] R5 **Zones pleines** : la zone suit le dessin ; parcelles de 1 à 8 cases de côté selon la demande et la richesse ; chemin d'accès obligatoire, abandon sans accès. *Critère : `lots.test.ts`.*
- [x] R6 **Entretien des rues** : usure lente, réparation d'un tronçon ou d'une zone, plan d'entretien avec budget. *Critère : `roadworks.test.ts`.*
- [x] R7 **Code de la route** : feux, stops, priorités, panneaux ; mauvais conducteurs et accidents. *Critère : `signs.test.ts`.*
- [x] R8 **Interventions** : police, pompiers et secours, en automatique ou envoyés par le joueur. *Critère : `calls.test.ts`, `sirens.test.ts`.*
- [x] R9 **Autoroutes larges de deux cases**, croisées par pont ou tunnel, avec échangeur posé d'un clic. Aperçu : jaune au sol, bleu en pont, violet en tunnel. *Critère : `motorway.test.ts`, `bends.test.ts`.*
- [x] R10 **Montagne** : ruisseaux sinueux, sommets enneigés, stations de ski avec téléphérique, piste damée qui contourne la forêt, skieurs, chalets, routes en lacets. *Critère : `ski.test.ts`, `alps.test.ts`.*
- [x] R11 **Neige et canicule** : chasse-neige dans les rues, dameuses la nuit ; piscines, plages et lacs bondés, stations balnéaires. *Critère : `beach.test.ts`, `ski.test.ts`.*
- [x] R12 **Compagnies de transport** : camions, trains, cargos et avions, privés ou municipaux. Chaque camion est un vrai véhicule, avec sa base, sa couleur, sa caisse (bâchée, benne, citerne, grumier, porte-voitures) et sa tournée sauvegardée. *Critère : `haulers.test.ts`.*
- [x] R13 **Sorties de parking** : chaque parking, garage ou dépôt a une entrée qui donne sur la rue, trottoir abaissé, et les voitures passent par là. *Critère : `yards.test.ts`.*
- [x] R14 **Diversité** : trois à cinq modèles par service public, dix-huit essences d'arbres, chiens de toutes tailles, chats, poules et chèvres, habits selon l'âge, les moyens et le métier, quatre camouflages d'armée et la tenue blanche sur la neige, chef, infirmier et mitrailleur dans chaque escouade. *Critère : `forms.test.ts`, `species.test.ts`, `wardrobe.test.ts`.*
- [x] R17 **Lotissements** : les maisons et immeubles bâtis à la suite par un même promoteur ont le même modèle, avec un nom de quartier, dans un tiers des quartiers ; les autres restent variés ; une famille qui bâtit pour elle a une maison unique. *Critère : `estates.test.ts`.*
- [x] R15 **Transports persistants** : chaque bus dort dans son dépôt, en sort pour son service et y rentre ; chaque train attend en gare entre deux trajets ; métro des grandes villes, avec stations à déplacer ou insérer. *Critère : `routes.test.ts`, `transport.test.ts`, `metro.test.ts`.*
- [x] R16 **Première personne** : menu Piloter pour prendre un engin, un habitant ou un soldat ; terre en couches (humus, argile, gravier), croûte gelée en hiver. *Critère : `ground.test.ts`.*

## Version 1.7 (livrée) : les merveilles du monde
- [x] M1 **Trente-deux merveilles** : douze gratte-ciel, quatorze monuments anciens, six emblèmes, modélisés un par un, éclairés la nuit. *Critère : `packages/client/test/marvels.test.ts` (chaque face tournée du bon côté, plus de 900 triangles, sur sa parcelle).*
- [x] M2 **Une seule de chaque par carte**, toutes villes confondues, projets compris, même en mode dieu. Démolie, elle redevient libre. *Critère : `packages/server/test/marvels.test.ts`.*
- [x] M3 **Un vrai projet de ville** : de 45 000 à 260 000 €, des maçons expérimentés, quatre à onze jours de chantier sous une grue, une seule à la fois ; puis fête, visiteurs payants venus de la région, sorties du week-end.
- [x] M4 **Course** : un maire voisin riche et sans dettes peut en bâtir une avant vous ; toute la région l'apprend.
- [x] M5 **Matières** : marbre et acier polis, roche nue, dans les trois niveaux de graphismes.

## Version 1.9 (livrée) : une ville qui vit, à la bonne échelle

Demandé après la 1.8. Les lignes non cochées sont faites en partie, ou restent à faire dans la version suivante. Chaque ligne part de ce que le jeu fait déjà, pour l'améliorer plutôt que le doubler.

### D'abord : même niveau partout, rien ne se traverse
- [x] Contrôle automatique dans le vrai jeu : habitants, véhicules, arbres et mobilier ne traversent ni murs, ni toits, ni voitures. *Critère : le contrôle passe sur plusieurs villes, à plusieurs heures.*
- [ ] Modèles trop pauvres repris un par un : enseignes et panneaux vides, abris de jardin, dalles posées sur les tours, haies, climatiseurs, mobilier

### Images
- [ ] Militaires du même dessin que les passants : mêmes corps, mêmes proportions, uniformes et armes soignés, aux fenêtres comme dans la rue
- [ ] Façades plus détaillées de près : encadrements, corniches, balcons, gouttières, volets, vitrines, toits équipés ; mêmes couleurs dans les trois qualités
- [x] Échelle réelle : aéroport, centre spatial et base de lancement agrandis, avions et fusées justes face aux habitants

### Ordre public
- [x] Immeubles vides occupés par des squatteurs : tolérer, reloger ou faire évacuer par la police, avec des suites pour chaque choix
- [x] Manifestations pacifiques ou violentes (vitrines, mobilier urbain, feux de poubelle) : laisser faire, encadrer ou disperser
- [x] Trois syndicats inventés (patrons, employés, agents de la ville), grèves d'habitants absents de leur poste, cortèges à la taille de la ville, émeutes avec barricades et police
- [x] Patrouilles visibles qui arrêtent les hors-la-loi ; quartiers plus ou moins sûrs selon leur vie réelle

### Secours
- [x] Ambulances qui vont chercher les malades chez eux et les blessés sur les accidents et les incendies
- [x] Canadairs : aérodrome spécial avec bassin et hangars, avions qui y restent garés, écopage sur l'eau, largage sur les feux de forêt et de ville
- [x] Parc d'avions persistant : chaque avion a sa place, roule, décolle, revient ; achat, entretien, retraite

### Vie de la ville
- [x] Concerts au stade, fêtes de quartier, mariages dans les lieux de culte
- [ ] Enfants qui jouent dans les parcs et les rues calmes, hors des fêtes
- [ ] Lieux de culte de plusieurs religions, aussi soignés que les merveilles
- [x] Spiritualité et radicalité de la population, nées de la société qu'on bâtit ; dans toutes les croyances comme hors d'elles, jamais liées à une seule
- [x] Tensions entre extrêmes si on les laisse monter ; attentats très rares, évitables, avec secours, deuil et enquête

### Médias
- [ ] Journaux, radios et télévisions : titres inventés, avec un propriétaire, une ligne, un public et une crédibilité ; bâtiments et équipes de tournage visibles
- [x] Presse indépendante, privée ou d'État : acheter un titre, subventionner, censurer, nommer un directeur, ou protéger la liberté de la presse
- [x] Manipulation : campagnes, fausses nouvelles, silence acheté. Chacun croit selon son instruction et ses opinions, et la confiance dans le média s'use quand le mensonge se voit
- [x] Enquêtes et scandales nés de faits réels de la partie (pots-de-vin, chantiers, promesses) : démentir, avouer, étouffer, sacrifier quelqu'un ; suites pour le maire, les élections et les journalistes

### Commerce
- [ ] Zones commerciales : hypermarchés et grandes enseignes inventées (alimentation, mode, high-tech, bricolage, meubles), qui ouvrent plusieurs magasins reconnaissables
- [ ] Produits rares ou de qualité liés à l'import et à l'export
- [ ] Quartiers marqués : affaires, usines, résidences, maisons, beaux quartiers, logements sociaux avec plus de difficultés

### Grands projets
- [ ] Merveilles, arme atomique et grande fusée bien plus longues et chères, par étapes : études, essais, construction
- [x] Espace : essais moteur au sol, petit lanceur, lanceur moyen, puis la grande fusée ; on lance chaque recherche en cliquant sur le site, avec argent et savants engagés
- [x] Vol complet : séparation en altitude, retour du premier étage, puis retour du vaisseau une fois sa mission finie

### Fêtes, sorties et célébrités (demandé le 25 décembre)
- [x] Calendrier de fêtes : Noël, Halloween, nouvel an, et la fête de chaque ville à sa propre date ; annonces, décorations, rassemblements. Dans une ville qui va mal, sifflets, boycott ou débordements
- [x] Horaires de travail visibles selon les métiers : matin, bureau, soir, nuit, week-end ; les rues suivent ce rythme
- [x] Sorties du soir et du week-end : cinéma, bowling, salle d'arcade, laser game, football, gymnase, piscine, stand de tir, centre commercial. Chaque lieu se construit, s'anime et reçoit de vrais habitants
- [x] Pannes nées de l'usure : fuites de gaz et d'eau, coupures de courant, réparées sur place par l'entreprise qui en a la charge, avec des suites si l'on tarde
- [x] Célébrités du cinéma et de la musique, connues dans une ou plusieurs villes : gardes du corps, attroupements, tournées ; tentative d'assassinat très rare, suivie d'une enquête et reprise par la presse

### Montagnes, eau et villages (demandé le 26 décembre)
- [x] Montagnes hautes face aux habitants, avions et ballons plus haut dans le ciel
- [x] Villages fondés par le maire, chalets et toits de chaume à la campagne seulement
- [x] Routes de montagne en lacets, pente limitée comme en vrai ; tunnel au-delà
- [x] Pont de pierre à chaque ruisseau franchi ; un lit bouché déborde, forme un lac, et l'eau trouve un autre chemin
- [x] Bruit et onde de choc des fusées : habitants mécontents trop près du pas de tir, explosions rares
- [x] Vue chantier : rendu et physique de la terre au niveau des meilleurs jeux du genre (*Groundwork*, *Dirt Town*)

### Éditeurs et langue (demandé le 25 décembre)
- [x] Éditeur de routes : clair, tolérant, aperçu du prix et du tracé avant de valider
- [ ] Éditeur de terrain : mêmes gestes, mêmes aperçus, annulation
- [ ] Recherche et développement : un arbre lisible, ce que chaque étape débloque, ce qu'elle coûte et qui y travaille
- [x] Jeu en anglais : tous les textes traduits quand la langue choisie est l'anglais

### Tout se tient (demandé le 2 janvier)
- [x] Mode chantier : engins modelés dans Blender, terre qui se creuse et se porte comme en vrai, une touche par passe complète
- [x] Terrassement : le sol est mis à niveau avant de bâtir, avec son prix dans le devis ; plus de bloc de roche ni de pont étiré
- [x] Chaque bâtiment a sa place : petite hydraulique au bord de sa rivière, port sur l'eau, rien dans un lit de rivière
- [x] Secours : un garage contient ses véhicules, un véhicule sorti manque dans la cour
- [x] Circulation : foules sur la place, feux plus longs, alerte « rue saturée » au bon seuil, files qui se vident seules
- [x] Une seule horloge : en accéléré, trajets, trains, bateaux et hardes suivent la ville
- [x] Bords de la carte : routes et voies continuent avec leur vrai type, trains et voitures arrivent de loin

## Après la 1.7 (proposé)
Issue de la revue de la 1.5, puis de celle des grands jeux de gestion et de stratégie (liste E). Dans chaque liste, le plus utile d'abord.

### Corriger
- [ ] A1 **Mesurer sur de vraies machines** (1.1a) : carte graphique, téléphone, batterie. Tout a été jugé en rendu logiciel.
- [x] A2 **Minuit sans à-coup** : le bilan du jour coûte 130 à 280 ms d'un bloc ; l'étaler sur plusieurs ticks. *Critère : aucun tick au-delà de 40 ms à 4 000 habitants.* Le tick courant est passé de 3,5 à 2 à 2,5 ms en 1.6. *Fait en 1.8 : dix-neuf petites tâches, une par tick après minuit.*
- [x] A3 **Prévenir avant de passer** : un tiers des visites trouvent encore porte close, l'ami étant sorti entre-temps. *Fait en 1.8 : on s'assure que l'ami est là, et il attend ; plus de 93 % des visites aboutissent.*
- [ ] A4 **Garde des tout-petits** : crèche ou voisin quand les parents travaillent ; aujourd'hui ils restent à la maison ou rentrent seuls de l'école.
- [ ] A5 **Anciennes erreurs d'implantation** : des écoles et cliniques déjà bâties près d'une décharge ; les maires doivent les déménager.
- [x] A6 **Voirie des maires PNJ** : quelques impasses et blocs de bitume de deux cases sur deux à nettoyer. *Fait en 1.8 : retirés une fois par semaine, sans jamais couper une porte ni une parcelle.*
- [ ] A7 **Sentiers des terrains vagues** : épouser le relief au lieu d'être posés dessus.

### Améliorer
- [ ] B1 **Lisibilité** : expliquer chaque chiffre par ses causes, en un clic, dans tous les panneaux.
- [ ] B2 **Équilibre de longue durée** : cinquante ans simulés, avec des écarts de richesse et de taille qui restent intéressants.
- [x] B3 **Loisirs** : les maires PNJ bâtissent peu de stades, cinémas et parcs d'attractions. *Fait en 1.8 : un équipement de plaisir à la fois, à côté des autres chantiers, le plus attendu d'abord.*
- [ ] B4 **Animations de groupe** : marchés, sorties d'école, matchs, cortèges.
- [ ] B5 **Traces dans la neige**, brouillard dans les vallées, inondation visible rue par rue.
- [ ] B6 **Sauvegarde sans pause** : 65 à 120 ms aujourd'hui ; l'écrire depuis un autre fil.
- [ ] B7 **Premier quart d'heure** : le faire essayer à des joueurs et retirer ce qui bloque.

### Ajouter
- [ ] C1 **Dynasties** (3.4) : arbres généalogiques, archives, fortunes et rancunes qui se transmettent.
- [ ] C2 **Enquêtes** (4.2) : journalistes et juges suivent des pistes réelles, jusqu'au maire.
- [ ] C3 **Crises en chaîne** (4.5) : pénurie, puis grève, puis chute d'un gouvernement.
- [ ] C4 **Carrières et grèves** (3.2), **associations et cultes** (3.5).
- [ ] C5 **Descendre de l'engin à pied** (1.1b).
- [ ] C6 **Notifications** (6.3) et **traduction anglaise** (6.5).

### Innover
- [x] D1 **Remonter le temps** : revoir en accéléré l'histoire de sa ville, depuis le premier chemin.
- [ ] D2 **Suivre une vie** : un habitant de la naissance à la mort, raconté comme un feuilleton à partir de faits réels.
- [ ] D3 **Le journal du monde** : au retour du joueur, les trois histoires qui comptent, avec leurs lieux.
- [ ] D4 **Villes échangées** : exporter la sienne et l'installer comme voisine dans la partie d'un ami.

### Idées des grands jeux
Ce que font les références du genre et que MANDAT n'a pas encore. Entre parenthèses, le jeu, puis l'effort.
- [ ] E1 **Plans de quartier** : copier un bout de ville, le garder, le reposer ailleurs, le partager (Factorio, Anno ; moyen).
- [ ] E2 **Brouillard de guerre et renseignement** : on ne voit l'ennemi que par ses troupes, ses radars, ses espions (Age of Empires, StarCraft ; moyen).
- [ ] E3 **Tenir un bâtiment** : une escouade s'installe dans un immeuble, l'ennemi doit l'en déloger (Company of Heroes ; moyen).
- [ ] E4 **Discours et constitution** : promesses prononcées pendant la campagne, puis une règle du jeu modifiée par mandat (Tropico ; moyen).
- [ ] E5 **Matériaux livrés au chantier** : le béton arrive en camion, un chantier mal servi s'arrête ; option de difficulté (Workers & Resources ; grand).
- [ ] E6 **Chaînes de besoins par classe sociale** : chaque milieu réclame ses biens, qui ouvrent le suivant (Anno ; grand).
- [ ] E7 **Merveille par étapes** : fondations, gros œuvre, finitions, chacune avec ses matières (Anno ; petit).
- [ ] E8 **Protéger un bâtiment** : classé, il ne change plus quand le quartier évolue (Cities: Skylines II ; petit).
- [ ] E9 **Pinceau de décor** : arbres, bancs, fleurs, clôtures posés à la main (Cities: Skylines II ; petit).
- [ ] E10 **Ralenti tactique** : donner ses ordres pendant que la bataille ralentit, en partie solo (Company of Heroes 3 ; petit).
- [ ] E11 **Revoir une bataille** : la rejouer vue du ciel, avec les ordres des deux camps (StarCraft II ; moyen).
- [ ] E12 **Marchands ambulants et monopoles** : racheter toute une ressource, fixer son prix (Manor Lords, Offworld Trading Company ; moyen).
- [ ] E13 **Voler une merveille** : la démonter pierre par pierre après une victoire (Tropico 6 ; petit).
- [ ] E14 **Contenu des joueurs** : charger ses propres modèles de bâtiments (Cities: Skylines ; grand).

### Serveur
- [ ] S1 **Image Docker publiée** à chaque version : l'installation ne compile plus rien.
- [ ] S2 **Simulation dans son propre fil** (6.4) : l'affichage des joueurs ne dépend plus d'elle.
- [ ] S3 **Essai sur un Debian neuf avec un vrai nom de domaine** (6.1) : seul `localhost` a été vérifié.

### Reste ouvert
- [ ] 1.1a **Mesurer sur de vraies cartes graphiques et de vrais téléphones** : seul un rendu logiciel était disponible.
- [ ] 1.1b **Descendre de l'engin à pied** sur le chantier.
- [x] 0.8a **Général entraîné utile** (0.9). *Critère : bat l'assaut permanent sur des cartes jamais vues (0,228 contre 0,088 en 0.9, sur 360 batailles).*
- [ ] 0.3a **Apprentissage continu utile**. *Critère : bat le réseau figé sur 8 graines, au-delà de l'incertitude.*
- [x] 0.3b **Grands équipements** (école, université, prison, port, bases) au même niveau de détail que la caserne ou la clinique.
- [x] 0.3c **Ronds-points** (1.4).

## Phase 2 : profondeur de la ville
- [x] 2.1 **Son** : ambiance par zoom et par heure, météo ; coupable (les notifications restent muettes). *Critère : aucun son avant un geste du joueur.*
- [x] 2.2 **Lignes de bus et tramway** tracées par le joueur.
- [x] 2.3 **Cimetière** (1.3 ; déchets livrés en 0.3, chauffage d'hiver en 0.4).
- [x] 2.4 **Quartiers nommés** avec statistiques et règles locales. *Critère : une règle limitée à un quartier n'agit que là.*
- [x] 2.5 **Emprunts et obligations**. *Critère : un prêt mal remboursé conduit à l'interdit bancaire.*
- [ ] 2.6 **Terrain et architecture** : quais et trois styles régionaux (plages et viaducs livrés en 1.2).

## Phase 3 : vie des habitants
- [x] 3.1 **Ambitions de vie** (fonder une famille, s'enrichir, gouverner, partir). *Critère : visibles dans la fiche, elles modifient les choix.*
- [ ] 3.2 **Carrières** : promotions, grèves par secteur, création d'usines.
- [x] 3.3 **Rumeurs** qui circulent d'ami en ami et se déforment. *Critère : une rumeur traverse la ville sans intervention globale.*
- [ ] 3.4 **Arbres généalogiques** et dynasties consultables, archives des morts.
- [ ] 3.5 **Associations et cultes** avec porte-parole, demandes et consignes de vote.

## Phase 4 : pouvoir
- [x] 4.1 **Conseil municipal** : groupes, votes, négociation, passage en force (pas encore de coalitions formelles). *Critère : une ordonnance impopulaire peut être rejetée.*
- [ ] 4.2 **Enquêtes** : journalistes et juges PNJ qui suivent des pistes concrètes.
- [ ] 4.3 **Guerre des familles** entre mafias de villes différentes, racket cartographié.
- [ ] 4.4 **Diplomatie, suite** : fusion de communes, procès de frontière (les traités sont livrés en 0.3).
- [ ] 4.5 **Vingt crises de plus**, dont certaines en chaîne sur plusieurs années.

## Phase 5 : voix
- [x] 5.1 **Interface LLM facultative**, désactivée par défaut, budget plafonné, jamais dans la boucle de simulation. *Critère : jeu identique sans clé.*
- [x] 5.2 **Parler à un habitant** : il répond selon ses souvenirs et ses opinions réels.
- [x] 5.3 **Journal local** rédigé quatre fois par an à partir des événements.
- [x] 5.4 **Débat électoral** en direct, jugé par les électeurs simulés.

## Phase 6 : ouverture
- [ ] 6.1 **HTTPS et invitations** par lien. *Critère : guide testé de bout en bout sur un Debian neuf.*
- [ ] 6.2 **Plus de terrains à fonder** : une seule ville est libre au départ, les autres se gagnent aux élections.
- [ ] 6.3 **Notifications** facultatives : crise, élection proche.
- [ ] 6.4 **Simulation dans un thread séparé** et 10 000 habitants. *Critère : tick moyen sous 4 ms.*
- [ ] 6.5 **Traduction** : textes extraits, anglais.
