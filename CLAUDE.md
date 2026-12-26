# MANDAT : consignes pour Claude

Simulateur de ville persistant. Le serveur fait vivre 4 villes et jusqu'à 3 000 habitants autonomes ; le joueur est un maire parmi d'autres. Interface et messages en **français** ; code, commentaires et messages de commit en **anglais**.

## Commandes

- `npm run dev` : serveur (8080) + client (5173, rechargement à chaud)
- `npm run lint`, `npm run typecheck` puis `npm test` : à passer avant de conclure (`npm run format` corrige la mise en forme)
- `npm run sim -- --years 6 --every 2 --seed 7 --news` : simulation sans interface, **obligatoire après tout changement d'équilibrage** (essayer 3 graines, `--check` pour un verdict)
- `npm run entrainer -- --years N --seeds N` : réentraîne le réseau de départ, **obligatoire si les entrées ou sorties de `brain.ts` changent**
- `npm run build` puis `npm run e2e -- bureau`, `mobile`, `dieu`, `civique`, `histoire`, `economie`, `mains` ou `solide` : vrai navigateur, captures dans `screenshots/`
- `npm run manoeuvres` : entraîne et mesure le général PNJ, après un changement de `tactics.ts` ou des unités
- `npx tsx packages/server/src/tools/scene.ts <dossier> --war` : ville prête, avec un siège en cours
- `npm run gestes` : souris et tactile
- `npm run langue` : échoue si un texte français n'a pas son texte anglais dans `packages/client/src/lang/en.json`
- `mandat.bat` ou `npm run jouer` : lancement sans Docker (`scripts/start.mjs`)

## Où est quoi

- `packages/shared/src/catalog.ts` : tout le contenu (bâtiments, ordonnances, promesses). `resources.ts`, `society.ts`, `roles.ts`, `wild.ts` : ressources et réglages de bâtiments, accords et maisons, métiers du joueur, nature et options, `edit.ts` : outils d'édition, `civic.ts` : rumeurs, conseil, débat, gazette, `story.ts` : campagne, défis, ambitions (tous les textes), `army.ts` : unités, `regime.ts` : régimes, `crafts.ts` : savoirs et talents, `marvels.ts` : merveilles uniques sur la carte, `saga.ts` : âges, époques, atome, espace, `finance.ts`, `quarter.ts`, `vision.ts` : prêteurs, règles de quartier, caps. `hamlets.ts` : villages (plan et règles). `industry.ts` : sous-sol, usines, puissances, catastrophes, `campaigns.ts` : campagnes. `protocol.ts` : contrat réseau, validé par zod.
- `packages/server/src/sim/` : simulation pure. `engine.ts` (boucle), `mind.ts` (décisions), `people.ts` (création, liens), `city.ts` (journée d'une ville), `politics.ts`, `crime.ts`, `crises.ts`, `governor.ts` (maire PNJ et bras droit), `geography.ts` (paysages, rivières), `crater.ts` (trous d'obus, cratère), `nature.ts` (climat), `sky.ts` (effets du temps, fêtes), `fire.ts` (incendies), `habitat.ts` (ce qu'offre la terre), `beasts.ts` (gènes, naissances, morts), `fauna.ts` (hardes), `journeys.ts` (migrations animales), `moves.ts` (migrations humaines), `edit.ts` (pose, retrait, terrain, annulation), `grid.ts` (réseaux), `air.ts` (pollution, bruit, rivière), `transport.ts` (lignes et horaires), `contracts.ts`, `brain.ts` (réseau de neurones), `battle.ts` (unités et tirs), `war.ts` (guerres et production), `tactics.ts` (général PNJ ; `tactics-weights.ts` est généré), `wargame.ts` (la bataille imaginée avant de décider), `finance.ts` (emprunts), `quarters.ts` (quartiers et règles locales), `routes.ts` (lignes tracées à la main), `vision.ts` (cap des maires), `steward.ts` (ce que les maires PNJ en font), `marvels.ts` (merveilles : qui l'a, visites, inauguration), `minerals.ts` (gisements), `economy.ts` (extraction, usines, marché mondial, contrats), `hamlets.ts` (villages), `powers.ts` (puissances extérieures), `wrath.ts` (grandes catastrophes), `concrete.ts` (sol scellé, biodiversité), `regime.ts`, `crafts.ts`, `views.ts` (convictions et opinions), `ages.ts` (âges, époques, chute et renaissance), `atom.ts`, `orbit.ts`, `thunder.ts` (bruit, onde de choc et débris des fusées), `progress.ts` (recherche, annales), `exile.ts` (ancien maire), `estate.ts` (logement), `works.ts` (production), `treaties.ts`, `hazards.ts` (catastrophes), `director.ts` (rythme), `files.ts` (bureau), `roles.ts`, `house.ts`, `god.ts`, `rumours.ts`, `council.ts`, `debate.ts`, `gazette.ts` (vie publique), `quest.ts` (histoire, défis, ambitions), `unions.ts`, `strikes.ts`, `marches.ts`, `riot.ts`, `squats.ts` (syndicats, grèves, cortèges, émeutes, immeubles occupés), `media.ts` (journaux, radio, télévision, enquêtes), `words.ts` et `corpus.ts` (compréhension des phrases), `commands.ts` (seul point d'entrée des modifications).
- `packages/server/src/` : `game.ts` (temps réel, joueurs), `store.ts` (sauvegardes), `admin.ts` (console), `registry.ts` (exclusions, liste d'invités), `dto.ts` (ce que voit le client), `census.ts` (statistiques à la demande), `talk.ts` (conversations, modèle local facultatif), `web.ts` (fichiers, sécurité, export et import), `advisor.ts` (conseil par modèle de langage, facultatif, hors simulation), `twin.ts` (essai d'une décision sur des copies du monde), `tools/train.ts`, `tools/scene.ts` (ville prête pour les tests navigateur).
- `packages/client/src/drive/` : physique des prises en main, sans dessin (`controls` table des commandes, `specs`, `body`, `vehicle`, `engine`, `tools`, `soil`, `bulk`, `plants`, `car`, `power`).
- `packages/client/src/view/` : Three.js. Prise en main : `pilot.ts` (chef d'orchestre), `yard.ts` et `site.ts` (chantier), `rigs.ts` et `shop.ts` (engins), `saloon.ts`, `cycle.ts` (voiture, deux-roues, bus), `cast.ts` (corps scannés), `real.ts` (matières photographiées), `scenery.ts` (herbe et feuilles), `round.ts` (relief arrondi), `fighter.ts`, `squad.ts`, `arms.ts` (combat). `grade.ts` (terrassement), `build.ts` (bâtiments procéduraux), `forms.ts` (variantes de bâtiments), `chalets.ts` (maisons de montagne), `roadside.ts` (station-service, diner, jardinerie, kiosque, passage), `lettering.ts` (enseignes peintes), `millwork.ts` (pièces des ateliers et des commerces : portails, cheminées, auvents, entrées), `vacant.ts` (terrains vides), `models.ts` et `places.ts` (équipements), `wonders.ts` (monuments), `skyline.ts`, `antiquity.ts` et `emblems.ts` (merveilles, dessinées avec `carve.ts`), `look.ts` (sol, eau, finition), `gale.ts` (trombe, ouragan, foudre), `mist.ts`, `streams.ts`, `life.ts` (animaux, bateaux, armées), `estates.ts` (grands équipements), `troops.ts`, `placing.ts` (surlignage de pose), `ruins.ts` et `crumble.ts` (destructions), `dust.ts` (fumée), `flora.ts` et `grown.ts` (végétation), `rockets.ts` (missiles), `flights.ts`, `launchers.ts`, `starship.ts`, `altitude.ts` (vols spatiaux : trajectoires, modèles, site, ciel), `gale.ts` (ouragan, tornade), `parade.ts`, `fray.ts`, `heap.ts`, `crew.ts`, `slogans.ts` (cortèges, émeutes, barricades, reporters, pancartes), `traffic.ts` (véhicules, trains, tramways, avions), `routing.ts` (aide au tracé d'une ligne), `works.ts` (modèles des réseaux), `elements.ts` (feu et précipitations), `sound.ts` (ambiance sonore). `ui/` : Preact (`lobby`, `desk`, `home`, `world`, `panels`, `sky`, `life`, `power`, `civic`, `quest`, `command` pour l'armée, `regime`, `crafts`, `saga`, `trade` (marché, gisements, contrats), `alert` (catastrophes, ultimatums), `twin`, `face` pour les portraits). `state.ts` : état et réseau.

Les modules de la version 1.9 (horaires, contacts, ports, falaises, chantiers, gestes, matières) sont présentés par thème dans `docs/ARCHITECTURE.md`, « Un monde qui tient debout ». Chaque fichier commence par une phrase qui dit son rôle.

## Règles à ne pas casser

1. `sim/` ne fait aucune entrée/sortie, n'utilise ni `Date` ni `Math.random` : seulement `w.rng`. Un test vérifie le déterminisme.
2. Le client n'applique aucune règle : il envoie une commande, le serveur décide.
3. Maires PNJ et bras droit passent par `apply()` comme le joueur. Aucun privilège caché.
4. Une opinion change par `shift()` (`views.ts`), jamais par affectation de `op`. Liens symétriques : utiliser `setHome`, `setJob`, `removeAgent`, `moveCity`, jamais d'affectation directe. De même, `w.wake(a, tick)` pour changer `next`.
5. Aucun secret d'une ville (caisse noire, preuves) dans le DTO d'un autre joueur : tout va dans `mine`.
6. Changer la forme des données sauvegardées impose une migration dans `deserialize` et d'incrémenter `v`.
7. Coût visé : un tick moyen sous 2 ms pour 3 000 habitants. Pas de parcours de tous les habitants dans une boucle d'habitants.
8. Un modèle de langage ne reçoit que des chiffres (jamais un nom ni une conversation si le service est en ligne), et n'agit que par `apply()`. Le jeu marche pareil sans lui.
9. Projets GPL (Micropolis, OpenTTD, Cytopia) : inspiration seulement, ne jamais copier leur code ni leurs images.

10. Rien ne traverse rien : ce qui se dresse dans la rue déclare `userData.hard`, ce qui marche passe par `feet()`. Le parcours `solide` le vérifie.
11. Un nouveau texte français a sa traduction anglaise.

## Méthode

Suivre `docs/FEUILLE_DE_ROUTE.md`, une étape à la fois : test d'abord, code, simulation sur 3 graines, puis cocher l'étape.
