# Architecture

```
navigateur (Three.js + Preact)  <-- WebSocket JSON validé -->  serveur Node (un processus)
                                                               ├─ game.ts   temps réel, joueurs
                                                               ├─ sim/      monde pur, déterministe
                                                               ├─ store.ts  /data/world.json.gz + backups
                                                               └─ admin.ts  socket locale -> CLI
```

## Choix techniques
| Choix | Raison | Coût accepté |
|---|---|---|
| TypeScript partout | types et règles partagés client/serveur | moins rapide que Rust ou Go, suffisant ici |
| Three.js, caméra orthographique | vraie lumière, ombres, relief et rotation ; bâtiments générés par code, donc aucune licence d'image | plus exigeant qu'une 2D sur vieux téléphones |
| Monde en mémoire + fichier compressé | cohérence immédiate, aucune base à administrer | un seul processus par monde ; perte maximale de 5 min en cas de coupure brutale |
| Utilité + petit réseau de neurones | décisions gratuites, explicables, et qui s'améliorent | gain mesuré modeste (voir plus bas) |
| Géométrie procédurale, pas de voxels | façades fines, courbes, matières par shader ; un bâtiment coûte peu de triangles | terrain déformé par cases, pas creusé en 3D |
| Preact, ws, zod seulement | image Docker légère, surface d'attaque réduite | |

## Cerveau des habitants
Un habitant ne réfléchit qu'à la fin d'une activité, 5 à 8 fois par jour (`mind.ts`) :
1. `complete()` applique les effets : besoins, argent, rencontres, souvenirs.
2. `decide()` note chaque option : `besoin × caractère × heure × météo × politique + imprévu`.
3. La meilleure gagne ; les trois premières sont conservées et affichées dans « Pourquoi ce choix ? ».
4. `go()` calcule le trajet, le moyen de transport et les bouchons, puis fixe l'heure du prochain réveil.

Les **rencontres** propagent les idées (chaque discussion rapproche de 2 % les opinions), créent amitiés, couples et brouilles. Les **enfants** héritent à 55 % du caractère et des idées de leurs parents. Les **souvenirs** s'effacent avec le temps, pèsent sur l'humeur, donc sur le vote.

## Apprentissage (`brain.ts`)
Chaque ville possède un réseau 22 → 16 → 14 (606 poids). Entrées : besoins, caractère, âge, heure, météo, argent, sécurité, guerre. Sorties : ce que chaque type d'activité devrait rapporter en bien-être. Cette estimation s'ajoute à la note d'utilité, puis est corrigée par ce qui s'est réellement passé (SARSA). Chacun garde en plus ses habitudes. Les actes de conviction (crime, manifestation) sont peu influencés, sinon ils disparaissent.

`npm run entrainer -- --years N --seeds N` recalcule les poids de départ. Mesure sur 8 graines jamais vues, 4 ans, bien-être sur 100 : sans réseau 91,0 ; réseau figé **+1,31 ± 0,07** ; réseau qui continue d'apprendre **+1,18 ± 0,18**. Le gain est réel mais modeste, et l'apprentissage continu n'a pas encore fait mieux que le réseau figé.

## Rendu
- `view/grade.ts` : terrassement calculé à l'affichage. Route plate en travers et régulière en long, plateforme sous chaque bâtiment, talus sur trois cases, tablier de pont séparé du fond. Le relief simulé, lui, reste en paliers.
- `view/build.ts` : bâtiments fusionnés par îlots de 16 × 16 ; seuls les îlots touchés sont refaits.
- `view/look.ts` : sol, eau, feuillages, puis finition (occlusion ambiante, nuages, lueurs). Le bruit est une texture précalculée.
- `view/surface.ts` : briques, tuiles, bardage et fenêtres dessinés par le shader ; passants animés par le shader.
- Économies : ombres une image sur trois, arbres par secteurs et simplifiés au loin, finition coupée d'office si l'appareil passe sous 24 images par seconde.

## Déplacements
Chaque destination possède un champ de distances calculé une fois (parcours en largeur sur les routes) et gardé en cache. Le serveur envoie un trajet entier au départ (`coins, départ, durée`) et le client l'anime : pas de position envoyée à chaque instant.

## Maires PNJ et bras droit
`governor.ts` regarde les mêmes indicateurs que le joueur, puis agit par `apply()`. Priorités : liaison extérieure, réseaux, équipements manquants, nouvel îlot, impôts, ordonnances selon ses convictions, marchés.

## Monde vivant (0.3)
- `estate.ts` : chaque logement affiche un loyer qui baisse s'il reste vide et monte s'il est plein ; les ménages cherchent le meilleur logement qu'ils peuvent payer. Même en pénurie, les loyers s'arrêtent à ce que les gens gagnent (`strain`).
- `works.ts`, `treaties.ts` : production, stocks et accords. Un accord livre chaque jour ce que le vendeur a réellement en surplus.
- `nature.ts`, `hazards.ts` : graines, friches, hardes, feux par case, crues et séismes.
- `director.ts` : espace les crises après un drame et les rapproche après un long calme. Les guerres suivent la même retenue.
- `files.ts` : dossiers du bureau du maire. `roles.ts`, `house.ts` : vie du joueur sans mandat. `god.ts` : pouvoirs et construction libre.
- `registry.ts` (hors simulation) : exclusions, liste d'invités, journal d'administration.

## Environnement et transports (0.4)
- `fire.ts` : chaque case en feu porte une chaleur de 0 à 4. Elle monte avec le combustible, la sécheresse et le vent, retombe avec la pluie et l'eau versée. Une case chaude allume ses voisines, surtout sous le vent, et lance des braises.
- `nature.ts`, `sky.ts` : les prochains ciels sont tirés d'avance, la prévision est donc exacte. `sky.ts` dit ce que le temps change pour les gens : sorties, vitesse, fêtes.
- `air.ts` : chaque source émet dans une grille, le vent la déplace, la pluie la lave. Bruit, rivière et pics de pollution en découlent.
- `transport.ts` : les lignes naissent des équipements et des voies. Tous les trains partagent une période, et chaque ligne reçoit un départ qui la tient à distance des autres (`clash` le vérifie dans les tests). La position d'un véhicule est une fonction pure du temps, calculée à l'identique par le serveur et le client.
- Côté client, `traffic.ts` fait suivre les voitures, respecte les feux et ferme les barrières ; `elements.ts` anime feu et pluie sur la carte graphique.

## Édition et vie sauvage (0.5)
- `edit.ts`, `grid.ts` : trois bits par case disent si un câble, une canalisation ou un tuyau de gaz y passe. `Grid` regroupe les cases reliées ; un bâtiment se sert au réseau de sa rue. Chaque geste d'un joueur est noté avant et après, ce qui permet d'annuler pendant deux jours de jeu.
- Pinceaux : la terre déplacée garde une pente que le sol peut tenir, et le déblai sert au remblai suivant.
- `habitat.ts` : une fois par jour, la carte est résumée en 1 600 blocs (nourriture, couvert, présence humaine, poubelles, pollution, eau, altitude).
- `beasts.ts` : chaque animal porte sept gènes hérités de ses deux parents, avec de petites mutations. Les quatre premiers sont les poids de la décision qui mène la harde ici plutôt que là. Personne ne fixe la direction de l'évolution : ceux qui survivent transmettent.
- `journeys.ts` : les migrateurs partis continuent de vieillir hors de la carte, et ce sont eux qui reviennent. Les saumons suivent la distance à la mer, calculée le long de l'eau.
- `moves.ts` : un départ a toujours une cause (travail, études, logement, pollution, insécurité, guerre, famille, calme) et une ville qui y répond.
- `transport.ts` : chaque vol a son altitude, une par sens. Seuls deux avions à la même hauteur peuvent se gêner ; trains et avions ne se rencontrent jamais.

## Vie publique (0.6)
- `words.ts`, `corpus.ts` : un classifieur de phrases (mots, paires et groupes de trois lettres rangés dans 8 192 cases, puis une couche softmax). Il apprend au démarrage, en une demi-seconde, sur des phrases produites par une grammaire. Il reconnaît un thème, le sens (pour ou contre) et sa propre certitude. Sur 30 phrases écrites après l'apprentissage, il en comprend 25. Ce n'est pas un grand modèle : il classe, il ne rédige pas.
- `rumours.ts` : chaque habitant garde au plus quatre rumeurs, avec sa croyance, la version entendue et la personne qui la lui a dite. Elles ne passent que par de vraies rencontres (`meet`), jamais par un tirage global.
- `council.ts` : sièges à la plus forte moyenne. L'avis d'un élu vient de ses opinions, de son groupe, de sa confiance et de ce qu'on lui a promis.
- `debate.ts` : chaque électeur note la réponse selon ses valeurs, sa situation, la question posée et le programme du candidat.
- `gazette.ts` : phrases composées à partir de faits relevés dans la simulation. Rien n'est inventé.
- `world.ts` tient un agenda (`wake`, `due`) : à chaque tick, seuls les habitants qui ont quelque chose à faire sont visités. Changer `next` sans passer par `wake` retarde la prise en compte au lendemain.
- Côté client, `sound.ts` fabrique tous les sons à partir de bruit filtré et d'oscillateurs, après le premier geste du joueur.

## Histoire et décor (0.7)
- `shared/story.ts` contient tous les textes et les objectifs, `sim/quest.ts` les règles. Ajouter un défi revient à ajouter une entrée. Une partie est rangée dans le joueur (`Player.quest`). Le temps d'un défi s'arrête pendant son absence, et l'histoire attend toujours sa réponse.
- Les rôles de l'histoire sont confiés à de vrais habitants. Si l'un d'eux meurt ou part, un autre reprend son rôle.
- `chalets.ts` : maisons de montagne (pierre en bas, bois en haut, large toit, balcon, tas de bois).
- `millwork.ts` : pièces communes aux ateliers et aux commerces d'une case (portails, toits en dents de scie, cheminées, silos, tas, auvents de toile, entrées d'immeuble). Les noms des enseignes, tous inventés, sont peints une fois dans une feuille par `lettering.ts`, que `facade.ts` lit dans le nuanceur.
- `forms.ts` : chaque parcelle tire une forme selon son numéro, donc le même bâtiment revient identique à chaque visite. `vacant.ts` fait de même pour les terrains vides. Rien n'est envoyé par le réseau.
- `forms.test.ts` construit plus de 1 500 bâtiments sans écran : aucun ne déborde, ne dépasse son budget de triangles ou ne contient de sommet invalide.
- `store.open` : une sauvegarde illisible est mise de côté, puis la copie la plus récente reprend. Sans aucune copie lisible, le serveur s'arrête au lieu de repartir de zéro.

## Cycles, guerre et espace (0.8)
- `views.ts` : chaque habitant a des convictions (`core`) et une opinion du jour (`op`). Les conversations déplacent la seconde, qui revient chaque nuit vers les premières. Seuls les événements vécus changent une conviction. Avant cela, les opinions convergeaient vers zéro en trois ans et la politique s'éteignait.
- `ages.ts` : âge de chaque ville, époque de la région, mémoire de la guerre (part des adultes qui l'ont connue, qui retient les maires), chute, absorption, sécession, refondation.
- `battle.ts` (unités, tirs, ordres), `war.ts` (guerres, production, buts), `tactics.ts` (général PNJ, poids dans `tactics-weights.ts`, entraînés par `npm run manoeuvres`).
- `atom.ts` : ogives, vol, interception, souffle, retombées portées par le vent. `orbit.ts` : missions, risques, partage des coûts.
- `regime.ts` : l'autorité dérive vers ce que les lois, la police et l'armée font de la ville. `crafts.ts` : savoir-faire et talents.
- `twin.ts` : trois paires de copies du monde, avec et sans la décision, sur douze jours. Rien n'est inventé : c'est la vraie simulation.
- `web.ts` : fichiers, en-têtes de sécurité, téléchargement et import du monde avec un billet valable une minute.
- Client : `estates.ts` (grands équipements), `troops.ts`, `ruins.ts`, `crumble.ts`, `dust.ts` (fumée et poussière), `flora.ts`, `rockets.ts` (missiles), `starship.ts` (centre spatial en activité), `flights.ts` (trajectoires, sans dessin), `launchers.ts` (fusées et tour), `pad.ts` (pas de tir géant : tranche, déflecteur, table), `plume.ts` (flammes des moteurs), `altitude.ts` (le ciel derrière une fusée). Dans `flights.ts`, chaque pose est une fonction du temps : un appareil lent voit moins d'images du même vol, jamais un autre vol. `starship.test.ts` vérifie qu'aucun étage ne saute.
- En pénurie, soins, sécurité et défense gardent le courant avant les logements.

## Ville planifiée et conseil (0.9)
- `finance.ts` : la note de crédit est une somme de sept lignes affichées telles quelles au joueur. Les intérêts courent sur toute la somme. L'argent d'un emprunt citoyen sort vraiment de la poche des habitants (`bond`), et y revient. Une échéance manquée est reportée avec une pénalité ; six de suite font un défaut. L'argent emprunté ne compte pas dans les objectifs.
- `routes.ts` : une ligne est une liste d'arrêts ; son tracé suit les rues à chaque recalcul et s'arrête si l'une est coupée. `w.near` garde un bit par ligne sur chaque case à distance de marche : savoir si un bus relie deux endroits coûte une opération. Les voyageurs sont comptés à la montée, dans la limite des places.
- `quarters.ts` : la couche `quarter` donne le quartier de chaque case, la règle est lue là où l'effet s'applique (`local(w, i, 'calm')`).
- `steward.ts` : les maires PNJ empruntent, découpent et tracent par les mêmes commandes qu'un joueur.
- `vision.ts` : le cap de chaque maire, sept directions pesées selon la ville et ses convictions. Il ne fait qu'incliner la personnalité lue par `governor.ts`.
- `advisor.ts`, **hors de `sim/`** : le conseil par modèle de langage. Le jeu ne l'attend jamais. Il propose, `zod` vérifie, `apply()` exécute. Le raisonnement intégré retient trois directions, le modèle choisit entre elles : laissé libre, un modèle de 3 milliards de paramètres envoyait tous les maires au même endroit.
- `wargame.ts` : la table du général. Positions, portées, blindages et relief simplifiés, onze jours simulés par plan et par hypothèse sur l'ennemi. Aucun hasard, aucune écriture dans le monde. L'ennemi est deviné d'après la place de ses troupes, jamais lu dans ses plans.

## Richesses, puissances et colères du ciel (1.0)
- `minerals.ts` : les gisements naissent avec le monde (`w.veins`). Une ville ne connaît que ceux qu'elle a trouvés : le DTO n'envoie que ceux-là. Chaque puits ou mine tire du gisement sous ses fondations, jusqu'à l'épuiser.
- `geography.ts` : un monde tire un paysage parmi six (chaîne alpine, volcan, vieux massif, fossé, îles, delta). La roche se soulève, l'érosion la creuse, puis chaque source descend jusqu'à la mer en rejoignant les autres. La pluie vient du large : forêt côté mer, versant sec derrière la crête, plus d'arbre au-dessus de `TREELINE`. Quatre sites plats restent réservés aux villes. `terrain.ts` garde les outils communs (bruit, érosion, essences).
- `w.places` : noms de la région et tracé des torrents, envoyés à l'arrivée du joueur, puis seulement si la liste s'allonge.
- `crater.ts` : un obus creuse un trou peu profond et rejette un bourrelet, jamais sous un bâtiment ou une route. La bombe atomique ouvre un cratère de quinze cases, qui se remplit si le fond passe sous le niveau de l'eau.
- `economy.ts` : une seule chaîne par jour, extraire, transformer (`RECIPES`), consommer, puis vendre ou acheter selon la consigne de chaque ressource. Les prix mondiaux reviennent vers leur base, avec des cycles et des chocs ; vendre beaucoup les fait baisser.
- `hamlets.ts` : les villages. Où l'un d'eux peut tenir se calcule dans `shared/src/hamlets.ts`, que le client utilise aussi pour montrer le plan avant de cliquer ; la route, la facture, la fondation et la croissance sont ici.
- `powers.ts` : les puissances de l'extérieur. Elles n'ont pas de territoire, seulement des relations, des commandes et des exigences.
- `wrath.ts` : un seul grand phénomène à la fois, tiré selon la saison. Les dégâts dépendent de la mairie : chaque mesure réduit une perte précise.
- `meteor.ts` : la météorite. Où elle tombe (jamais sous une mairie), qui la dévie, et ce que le choc fait au sol, aux murs, aux forêts et aux trajets en cours. Dessin dans `view/meteor.ts`.
- `aftermath.ts` : les suites d'une décision. `outcry()` prépare un cortège pour le lendemain, `contested()` mesure le rejet d'une ordonnance, `raise()` ouvre un vrai chantier sur un terrain libre trouvé par `landFor()`. Les crises et les commandes passent par là.
- `persuade.ts` : ce qu'une phrase du joueur change chez un habitant. `weigh()` compare la phrase à sa vie et à ses idées, `speak()` applique l'effet, `leaning()` le fait compter dans le vote. Un modèle local peut reformuler la réaction, jamais la décider.
- `moves.ts` : on quitte une rue pour l'air, le bruit ou l'insécurité, d'abord vers un autre logement de la ville (`refuge()`), sinon vers une autre ville. `blight()` abandonne les maisons vides de ces rues.
- `plants.ts` : ce que donne chaque centrale à cet instant. Le réseau et la fiche du bâtiment lisent la même fonction.
- `shared/headrace.ts` : la petite hydraulique. Le serveur y compte les mégawatts, le client y lit le tracé de la conduite (`view/penstock.ts`).
- `narrow.ts` : les axes trop petits pour leurs voitures, regroupés par rue. Lecture seule.
- Rendu du ciel : `view/gale.ts` (trombe calculée pixel par pixel dans un volume, ouragan en nappes superposées, foudre), `view/mist.ts` (brume selon l'altitude), `view/streams.ts` (torrents posés sur la pente). Tout passe par la carte graphique du joueur, le serveur ne donne que la position. La foudre et les secousses se coupent si le système demande moins d'animations.
- `concrete.ts` : part de sol scellé et biodiversité, une fois par jour. `hemmed()` compte les cases bétonnées autour d'un point : une graine n'y prend pas.
- `quest.ts` : les campagnes (`campaigns.ts`) sont des listes d'objectifs mesurés sur la ville réelle. Après la dernière, `horizon()` en fabrique d'autres à partir de l'état du monde.
- `steward.ts` (`industrialist`) : les maires PNJ prospectent, creusent et signent par `apply()`. Ils attendent d'avoir du courant avant d'ouvrir une usine.

## Prendre les commandes (1.1)
Tout se passe chez le joueur ; le serveur ne reçoit qu'un résultat (`earth`, `leave`), qu'il vérifie et applique comme n'importe quelle commande.
- `client/src/drive/` : la physique, sans dessin et donc testable. `body.ts`, `vehicle.ts`, `engine.ts` : corps, roues ou chenilles, moteur ; `specs.ts` : masses et forces de chaque engin ; `tools.ts` : godets, lame, fourche ; `soil.ts` et `bulk.ts` : terre en cinq couches, qui tient dans l'argile et s'éboule dans le sable ou sous la pluie ; `plants.ts` : tiges qui plient, cassent ou s'arrachent selon la force reçue. `controls.ts` est la seule table des commandes : clavier, manette et manches tactiles la lisent, l'aide à l'écran aussi.
- `view/yard.ts` : les engins au travail. `view/site.ts` : le terrain fin autour d'eux, eau, pierres et arbres qui tombent. `view/rigs.ts` : les douze modèles.
- `view/pilot.ts` : le chef d'orchestre du mode (entrées, caméra, tableau de bord). `view/fighter.ts` et `squad.ts` : combat.
- `view/round.ts` : le relief de la carte n'a qu'une hauteur tous les 12 m. Au sol, chaque case courbe est redécoupée et arrondie, en passant par toutes les hauteurs d'origine ; rues et bâtiments gardent leurs arêtes. `yAt()` lit cette même surface : l'herbe, les pieds et les engins la touchent vraiment.
- `view/real.ts` : chaque matière de la carte a un double photographié, échangé à l'entrée et rendu à la sortie. `view/scenery.ts` : herbe, feuilles et rochers autour de l'œil seulement. `view/cast.ts` : corps scannés, mouvements mélangés, mains et pieds placés par cinématique inverse.
- `drive/power.ts` : mesure la machine et choisit entre quatre niveaux. Sans carte graphique, le joueur est prévenu.
- Images et corps (`client/public/real/`, 24 Mo) ne se téléchargent qu'à l'entrée du mode. Provenance et licences : `CREDITS.md` à côté.

## Un monde sans fin (1.4)
- `sim/evolve.ts` use les bâtiments, `sim/renewal.ts` les fait revenir : propriétaire, repreneur, loft, mairie. Le client ne reçoit qu'un stade d'usure de 0 à 4 (`age`), et un message seulement quand il change.
- `sim/parking.ts` : places, recherche, retenue. `sim/steward.ts` (`unclog`) : ce qu'un maire PNJ fait d'un point noir.
- `TripDTO.h` dit ce que porte un marcheur ; le dessin n'invente rien.
- `view/moods.ts` : gamme d'un quartier, calculée depuis sa position, donc sans rien enregistrer. `view/shops.ts` : une architecture par métier. `view/patina.ts` : l'âge, lu sur les triangles déjà dessinés.
- `view/fleet.ts` : une seule source pour les véhicules, qui roulent (`vehicle`) ou stationnent (`still`).
- `view/bends.ts` : rues et trottoirs suivent la même courbe, à largeur constante.
- Sauvegarde v17, avec migration et témoin de la v16.

## Des vies qui se tiennent (1.5)
- **Allers et retours.** `World.rides` dit ce qui attend chacun dehors (voiture, vélo, moto). Parti en bus, on ne rentre pas au volant.
- **Tout-petits.** Sous six ans, on ne sort qu'avec un parent (`family` dans `mind.ts`) ou pour l'école. Le trajet de l'enfant porte `w`, l'identifiant de qui lui tient la main ; le client les fait marcher côte à côte.
- **Visites.** On ne sonne que chez quelqu'un qui est là. Les moins de treize ans sont rentrés à 20 h 30.
- **Thermomètre.** Trois degrés par heure au plus, et l'air change dans les sept heures qui précèdent un nouveau temps.
- **Voisinage.** Les maires PNJ éloignent écoles et soins des nuisances, et les nuisances des logements.

## Une ville qu'on dessine vraiment (1.6)
- **Véhicules.** `garage.ts` dit ce que chacun possède et où cela attend. Le message `rest` n'envoie que ce qui a changé de place ; `view/kerb.ts` attribue à chaque véhicule une place fixe au trottoir, au râtelier ou à la borne.
- **Trajets.** Un trajet porte ses bâtiments de départ et d'arrivée (`f`, `t`) : on marche jusqu'au véhicule, on y monte, on se gare, on finit à pied. `view/steps.ts` fait marcher un passant là où il aurait sauté.
- **Tracé.** `course.ts` calcule virage, rayon et côté, pour l'aperçu comme pour le serveur. `view/routing.ts` accroche la main à la rue voisine (`snap`) et dessine la courbe à venir (`smooth`). Un angle demandé seul reste court ; seuls les escaliers s'ouvrent.
- **Parcelles.** `sim/lots.ts` découpe la zone dessinée en terrains de 1 à 8 cases de côté, selon la demande, la population et le plan d'urbanisme (`Plu.lots`). Sans accès à une rue ou à un chemin, rien ne se bâtit, et ce qui existe finit abandonné.
- **Rues.** `sim/roadworks.ts` use, répare et planifie. `shared/signs.ts` donne la règle de chaque branche d'un carrefour, la même pour les panneaux dessinés, les conducteurs et le risque d'accident.
- **Interventions.** Un appel (`sim/calls.ts`) naît d'un fait : incendie, accident, vol, malaise. Selon le réglage, le service part seul, vous laisse la main d'abord, ou attend votre ordre.
- **Montagne et mer.** `shared/snow.ts` dit où tient la neige, pour le serveur comme pour l'image. `sim/ski.ts` trace la piste ; `sim/beach.ts` compte les baigneurs selon la chaleur.
- **Compagnies.** `sim/haulers.ts` tient les compagnies de transport : contrats entre villes, caisse, flotte. La tournée de chaque camion (`Round`) est sauvegardée avec elle. Leurs numéros sur la carte partent de `LORRY`, au-dessus de tous les habitants. Trains, cargos et avions roulent sur les lignes de `sim/transport.ts`, marquées `firm`.
- **Bus et métro.** `busAt` (`shared/transport.ts`) donne la place d'un bus à partir de l'heure seule : au dépôt, en chemin ou sur sa ligne. Rien à envoyer, rien à sauvegarder. Un métro va en ligne droite de station en station, sans suivre les rues. Entre deux trajets, un train attend à quai (`LineDTO.rest`), dans la gare la moins chargée.
- **Lotissements.** `shared/estates.ts` : les logements d’un même programme partagent leur graine (`g`), donc tout ce que le générateur en tire. La graine dit aussi combien de logements compte le programme.
- **Garde-robe.** `sim/wardrobe.ts` résume chaque habitant en un nombre (âge, moyens, métier), envoyé une fois puis par différences. `view/dress.ts` en tire la même tenue sur la carte et en vue rapprochée. Un corps pas encore chargé est remplacé par un autre, teint aux mêmes couleurs.
- **Terre en couches.** `drive/soil.ts` : humus, argile, gravier, plus une croûte gelée. La couleur suit la terre du godet au tas.
- **Tailles.** Une case fait 14 m. `lifelike` (`view/beasts.ts`) ramène chaque animal à sa vraie taille ; `FOLK` et `CARS` (`view/gaits.ts`) font de même pour les gens et les voitures.
- **Modèles de services.** Le premier est dans `view/models.ts`, les autres dans `view/civic.ts` ; `BuildingDTO.v` choisit.
- **Réseau à deux étages.** `shared/carriage.ts` est la seule source : une autoroute est faite de deux chaussées à sens unique côte à côte (`flow`), un pont ou un tunnel est un second étage (`span`, `over`), numéroté `CELLS + i`. `nextNode` dit où mène chaque case ; tout le monde l'utilise : itinéraires, dessin, voitures, panneaux. `planStreet`, `planMotorway` et `planExit` calculent les travaux, pour l'aperçu comme pour le serveur.
- **Tunnels.** `view/ways.ts` creuse la rampe et écrit dans `uni.pit` où le sol ne se dessine plus.
- **Entrées.** Chaque modèle déclare son accès (`Kit.yard`) : la voiture suit l'allée au lieu de traverser le trottoir.
- **Qualité automatique.** `view/ease.ts` mesure les images des premières secondes, puis monte ou descend.
- **Ouverture.** La ville se construit par tranches de 45 ms derrière un écran de chargement (`arrive` dans `view.ts`). `view/warm.ts` prépare les programmes de la carte graphique en arrière-plan : un objet reste caché tant que le sien n'est pas prêt, et garde l'ancien tant que le nouveau ne l'est pas (`holding`) : Three.js passe sinon au nouveau tout de suite, et l'image attend la carte. La retouche d'image et le reflet du ciel sont préparés dès l'ouverture.
- **Horloge des trajets.** Un trajet, un bus, une tournée avancent à l'heure de la ville, quelle que soit la vitesse choisie. Quand elle passe trop vite pour conduire voiture par voiture, `Traffic.express` les place sur leur chemin d’après l’heure. Bateaux, ballons et hardes en marche suivent `View.roamed`. Seul ce qui bouge sur place (gestes, pas des flâneurs) est plafonné, pour rester lisible.
- **Embouteillages.** Toute la conduite utilise un seul temps (`Traffic.road`) : accélérée, une rue laisse passer autant de voitures par heure. Une foule se tient sur la place de la mairie (`square` dans `manners.ts`), pas sur la chaussée.
- **Flottes de secours.** `fleetOf` (`shared/calls.ts`) dit combien de véhicules possède une caserne, un commissariat ou un hôpital. Un véhicule sorti manque dans la cour ; sans véhicule, pas de départ.
- **Engins.** `tools/rigs` les modèle dans Blender ; `view/garage.ts` et `view/shop.ts` les chargent, `drive/links.ts` donne les axes des vérins.
- **Au-delà de la carte.** `view/outland.ts` prolonge routes, autoroutes et voies avec leur vrai type, et continue le paysage. Trains et véhicules viennent de là et y repartent à pleine vitesse (`Traffic.horizon`, `HORIZON` dans `shared/transport.ts`).
- **Ce qui coûte.** Le nombre de triangles, ombres comprises, plus que celui de pixels. De loin : un arbre sur deux (`grove.ts`), des silhouettes calculées pour les véhicules (`outline.ts`), des formes simples pour les ombres. `thrift.ts` n'envoie que les instances dessinées.

### Merveilles (1.7)
- **Données.** `shared/marvels.ts` est la seule table : nom, taille, prix, attrait, niveau des maçons. `marvelDefs()` la verse dans `BUILDINGS` avec la catégorie `marvel`, `marvelNeeds()` dans `NEEDS`. En ajouter une : une ligne là, un modèle, une icône ; les tests réclament ce qui manque.
- **Règle.** `sim/marvels.ts` : `holderOf` parcourt bâtiments et projets de toutes les villes. Rien de plus n'est sauvegardé.
- **Modèles.** `view/skyline.ts` (tours), `view/antiquity.ts` (anciennes), `view/emblems.ts`, dessinés avec les outils de `view/carve.ts` : contours levés en murs, formes au tour, arcs, treillis, toits courbes, falaises. Tout finit dans un `Kit`, comme les autres bâtiments.
- **Chantier.** `view/rise.ts` coupe le modèle à la hauteur atteinte, en seize étapes au lieu de onze, sous une grue.
- **Matières.** 12 : marbre et acier polis ; 13 : roche nue (`MATS` dans `view/mats.ts`).

## La rue et ce qu'on en dit (1.9)
- **Syndicats et grèves.** `shared/unions.ts` : syndicats, revendications et accords. `sim/unions.ts` les fait naître d'un fait ; `sim/strikes.ts` dit qui est absent (`away`), lu par le travail, les commerces et les services.
- **Cortèges.** `sim/marches.ts` choisit des habitants, leur trace un chemin jusqu'à la mairie et mesure leur colère. `sim/riot.ts` prend la suite quand elle déborde : `stand` cherche un bout de rue droit où les deux camps se voient. `sim/roads.ts` ferme les rues.
- **Dessin.** `view/parade.ts` (cortège), `view/fray.ts` (affrontement), `view/heap.ts` (barricades et projectiles), `view/crew.ts` (équipes de tournage), `view/slogans.ts` (mots des pancartes). Les participants sont ceux de la simulation, leur identifiant compris.
- **Médias.** `sim/media.ts` tient les titres (`City.press`). `swayed` donne leur effet sur la confiance, `fog` sur les rumeurs, `investigate` mène une enquête jusqu'au scandale. L'enquête en cours n'est envoyée qu'au maire concerné.
- **Horaires.** `timetable` (`sim/transport.ts`) relève une fois les positions des trains et des avions, puis cherche les départs sans conflit. Le résultat reste valable tant que les lignes ne changent pas.
- Sauvegarde v22, avec migration (`upgrade22.ts`).

## Un monde qui tient debout (1.9)
### Le temps et les gens
- **Une seule horloge.** `shared/wild.ts` donne le rythme (`pace`) et celui du serveur laissé seul (`alone`) ; le ciel, les fiches et les trajets en découlent. Les batailles comptent leurs échanges dans `w.beat`.
- **Trajets.** Une règle demande `w.onTheWay(id)`, jamais l'état du trajet. `sim/mind.ts` décide, `shared/trades.ts` et `shared/hours.ts` donnent les horaires. Un maire PNJ a son bureau à la mairie (`atDesk`).
- **Fêtes, sorties, célébrités.** `sim/gatherings.ts`, `sim/outings.ts`, `sim/stars.ts`, `sim/creeds.ts` ; leurs dessins : `view/{fair,stalls,premiere,venues,play}.ts`. Une rue fermée pour une fête arrête tout le monde à sa barrière (`Traffic.shut`).
- **Pannes.** L'usure des réseaux (`sim/mains.ts`) finit par une fuite ou une coupure (`sim/faults.ts`), réparée par une équipe (`view/repairs.ts`).

### Dessiner une grande région
- **Sur les autres cœurs.** `view/workshop.ts` demande les bâtiments à un fil d'arrière-plan (`view/maker.ts`), qui les dessine à partir de leur seul nom (`view/make.ts`) et les renvoie sans copie (`view/parcelled.ts`). `view/barepage.ts` tient lieu de page à ce fil.
- **Moins de mémoire.** `view/snug.ts` compacte les dessins avant la carte graphique.
- **Selon la distance.** `view/afar.ts` simplifie les véhicules lointains, `view/share.ts` limite le nombre de passants vus de haut. Qui n'est pas regardé à chaque image vérifie quand même qu'il n'entre dans rien (`coast`, `view/contact.ts`).
- **Lampes.** `view/glints.ts` garde les deux lampes passagères dans la scène : en ajouter une ferait tout recompiler.
- **Film de la ville.** `ui/chronology.ts` calcule l'ordre de construction, `ui/growth.tsx` le montre.

### Rien ne se traverse
- `view/contact.ts` porte la règle : ce qui se dresse dans la rue déclare `userData.hard`, et quiconque est dessiné passe par `feet()`. `view/audit.ts` compte les infractions ; le parcours `solide` échoue s'il en trouve.
- Les largeurs de la rue sont dans `ACROSS` (`view/kerb.ts`). Un véhicule a sa coque dès le premier instant. Les camions ont tous la même longueur, centrés sur leur place, pour laisser passer une moto entre deux (`trim`, `view/fleet.ts`).
- `view/lanes.ts` donne à chaque place d'une cour son chemin depuis le portail, autour de ce qui y est bâti et des voitures garées. Une place où l'on ne peut pas arriver ne sert à personne : le test des cours échoue au-delà de 2 %.
- Les manœuvres de stationnement sont tracées une fois pour toutes dans `view/manoeuvre.ts`. Un trajet part de la rue de sa place et y finit (`rerouted`). Un camion n'entre que dans une cour assez large (`roomy`) ; mal tourné, il fait le tour du pâté de maisons (`roundBlock`).
- Aucune voiture n'est dessinée dans un bâtiment : une allée ou des places en reçoivent de vraies.

### Le sol
- **Niveaux.** Un bâtiment est au niveau de la rue de sa façade (`frontOf`, le même calcul des deux côtés du réseau). `view/grade.ts` rend le sol, le tablier et les plateformes (`pads`) ; `Ways.hold` retient par un mur ce qui dépasse.
- **Terrassement.** `shared/levelling.ts` met un quartier à niveau d'un seul tenant : rues et parcelles ensemble, puis des talus qui rejoignent le terrain en pente douce. Le dessin (`view/grade.ts`) et les règles lisent le même calcul. `groundwork` donne les mètres cubes et le mur de soutènement d'un chantier, `groundBill` leur prix, ajouté à celui du bâtiment et annoncé au survol ; `unfit` refuse ce qu'aucune entreprise ne ferait. `steepAt` est la version rapide, pour les milliers de parcelles que les villes examinent.
- **À sa place.** `shared/siting.ts` : une centrale au fil de l'eau longe une vraie rivière et son débit fait sa puissance ; un phare veut la mer, une ferme la plaine, un observatoire la nuit. Le lit d'une rivière ne se bâtit pas (`riverbed`). Le serveur refuse, le navigateur prévient, les maires PNJ obéissent aux mêmes règles.
- **Hauteurs.** `shared/relief.ts` passe des paliers de la carte à la vraie hauteur (`lift`) : au-dessus des derniers villages, chaque palier compte davantage. `view/lift.ts` ajoute crêtes et ravines, pour l'œil seulement.
- **Routes de montagne.** `climb` (`shared/course.ts`) cherche le chemin le plus doux : il étale chaque palier sur les cases qui précèdent, fait des lacets, et deux branches ne se touchent jamais. `steepest` donne la pente une fois la route construite ; au-delà de `STEEPEST` (30 %), `commands.ts` refuse.
- **Ruisseaux.** `sim/rills.ts` surveille leurs lits. Comblé, construit ou longé par une rue, un lit déborde : l'eau remplit un creux (`pools`), puis descend par `course` (`geography.ts`) ; débouché, il redevient le premier. `view/streams.ts` creuse le lit dans le sol (`uni.pit`) et pose un pont de pierre à chaque rue (`arch`). Sous un quartier remblayé, il passe en conduite (`piped`) au lieu d'ouvrir une gorge entre les maisons.
- **Chutes et sentiers.** `geography.ts` creuse un palier, une paroi et une vasque là où une rivière quitte les hauteurs (une ou deux par région, nouvelles parties seulement) ; les cascades se lisent dans la pente (`shared/falls.ts`). `view/cataract.ts` en dessine l'eau : elle accélère, quitte le bord à sa vitesse, tombe, et glisse sur la roche qui dépasse. `shared/trails.ts` cherche une boucle vers une chute, un sommet, un lac ou un bois ; `sim/trails.ts` compte les marcheurs selon le temps qu'il fait ; `view/rambles.ts` pose le chemin sur le sol, avec ses passerelles et ses balises.
- **Sortir d'un nœud.** `traffic.ts` : celui qui a le tour cherche un passage à côté des autres (`weave`), braque, monte au besoin sur le trottoir ou recule ; il n'en traverse un autre qu'hors de vue, ou après huit secondes sans issue.
- **Ports.** `shared/harbour.ts` choisit le côté du quai : eau profonde devant, terre derrière. Le port se tient juste au-dessus de l'eau et sa rue descend vers lui. `sim/seaways.ts` trace la route des navires et leur donne un créneau : deux navires n'ont jamais le même poste. `view/helm.ts` les fait partir de côté puis tourner dans le bassin ; `view/ships.ts` et `view/harbours.ts` les dessinent.
- **Ponts.** `view/spans.ts` choisit d'après la longueur, puis d'après le lieu : passerelle, arche, treillis, arcs, haubans ou pont suspendu. Le même endroit donne toujours le même pont. `grade.ts` élève un peu le milieu des plus longs.
- **Cols et plateaux.** `geography.ts` (`gentle`) ouvre deux vallées dans chaque chaîne et taille des replats assez grands pour un village, avec ses propres dés.
- **Soutènement.** `view/terraces.ts` : un mur là où le sol s'écarte du plancher d'un bâtiment.
- **Falaises.** `geography.ts` (`cliffs`) les taille avec ses propres dés, dans les nouvelles parties seulement. Les éboulis et les aiguilles à leur pied ne sont que du dessin (`fallen`).
- **Travaux à la main.** Ce que creusent les engins est `w.digs`, seize mesures par case, par-dessus le relief. `drive/frame.ts` : un bâtiment devant un engin est fait de blocs dont la solidité est en kilojoules. Le client mesure le travail (`view/chores.ts`), le serveur le borne (`sim/hands.ts`).
- **Rue faite à la main.** `drive/roadwork.ts` : le cordeau (`Survey`, piquets et hauteurs), l'avancement (`inspect`), la peinture (`Marks`), les poteaux et leurs fils (`wired`, `under`). `drive/roadkit.ts` : trémie, pistolet et tarière. `drive/bike.ts` : la moto (suspension, dérapage, saut, chute). `view/pavers.ts` dessine le tout. Entre deux engins, le joueur est à pied (`climbs` dans `view/pilot.ts`). Le client envoie `s` (cases enrobées et part compactée) et `w` (cases sous les fils) dans `earth` ; `sim/hands.ts` n'accepte qu'une rue qui touche le réseau et la fait payer.
- **Chantiers.** `view/rise.ts` élève un bâtiment étape par étape ; rien n'y pousse avant la dernière. `view/gangers.ts` dit qui fait quoi, `view/gestures.ts` donne les gestes en centimètres, `view/handtools.ts` dessine l'outil avec les mêmes nombres.

### Qui est servi
- `SUPPLY` (`shared/edit.ts`) : pour l'eau, le gaz et le courant, chaque case est alimentée, servie, à court ou pas raccordée ; `supplyLayer` (`sim/city.ts`) les donne au calque. `view/beacons.ts` dessine les réseaux au-dessus des rues, les bâtiments d'un service et ce qu'ils couvrent.
- Construire ou tracer une zone au bord de la ville achète le terrain (`buyable`, option `buy` des commandes) ; l'annulation rend la terre et l'argent.

### Le dessin
- `view/masonry.ts` (murs, fenêtres, corniches), `view/forge.ts` (métal, tubes, pièces tournées), `view/sculpt.ts` (formes lisses), `view/sheds.ts` (industrie) et `view/waterworks.ts` (échelles, garde-corps, bassins) servent à tous les modèles. `view/mats.ts` associe une couleur à sa matière et ne dépend de personne.
- Les matières suivent la surface : une pièce ronde donne son axe à `view/wrap.ts`. Tuiles et ardoises ne vont que sur des pentes.
- Neige et roche des hauteurs sont décidées dans le shader, par l'altitude et la pente, à partir de la même `snowline` que les règles.
- Toute matière éclairée lit les lampadaires par `view/streetlight.ts`. La couleur d'un reflet se règle deux fois dans Three.js (`SUNLIT`, `view/real.ts`).

### Deux langues
Les textes sont écrits en français dans le code et traduits dans `client/src/lang/en.json`. `npm run langue` échoue s'il en manque un ; la CI le lance.

### Pourquoi pas un grand modèle pour chaque habitant ?
Trois mille habitants prennent des dizaines de milliers de décisions par jour de jeu. Un petit réseau répond en microsecondes ; un modèle de langage, en secondes. Le grand modèle est donc placé là où il est bon : une question rare, générale, où les mots comptent. Les calculs répétés (déplacements, batailles) restent à des méthodes rapides et vérifiables.

## Protocole
`shared/protocol.ts` fait foi. Entrant : `hello, cmd, house, mode, power, option, admin, shout, speed, agent, building, people, layer, eco, demo, paper, grasp`. Sortant : `welcome` (instantané complet), puis `tick, map, cities, wild, news, online` (différences). S'y ajoutent `units`, `crowd`, `lapse`, `chat`, `paper`, `grasp` et les ordres militaires. Débit limité par connexion, 16 Ko maximum par message.

## Sécurité
Mots de passe dérivés par scrypt, blocage après 8 échecs, comptes stockés dans la sauvegarde (la garder privée). La console d'administration est une socket locale, jamais un port. Les pages portent une politique de contenu stricte (`web.ts`). Aucun cookie : un site tiers ne peut pas agir au nom d'un joueur. **Il n'y a pas de chiffrement intégré** : sur Internet, placer un proxy HTTPS devant (voir Exploitation).

## Mesures (4 cœurs, sans carte graphique)
| Monde | Tick moyen | Pire tick (passage d'un jour) | Mémoire du serveur |
|---|---|---|---|
| 1 500 habitants | 1,2 ms | | |
| 3 000 habitants | 2 à 2,5 ms | 0,14 s | 180 Mo |
| 13 000 habitants (an 15) | 15 à 18 ms | 0,35 s | 360 Mo |
| 4 800 habitants, 30 joueurs connectés | 5 ms | 0,12 s | 300 Mo |

Avec 30 joueurs au rythme d'un jour par minute, le serveur occupe 15 % d'un cœur et envoie environ 45 Ko/s à chacun. Sauvegarder 3 000 habitants prend 70 ms, puis 1,6 Mo sur le disque.

Le serveur ne dessine rien : il calcule des chiffres et les envoie. L'image est produite par la carte graphique de l'appareil de chaque joueur, dans son navigateur.
Pour aller au-delà : déplacer la simulation dans un `worker_thread`, puis passer les habitants en tableaux typés.
