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
- `view/view.ts` : briques, tuiles, bardage et fenêtres dessinés par le shader ; passants animés par le shader.
- Économies : ombres une image sur trois, arbres par secteurs et simplifiés au loin, finition coupée d'office si l'appareil passe sous 24 images par seconde.

## Déplacements
Chaque destination possède un champ de distances calculé une fois (parcours en largeur sur les routes) et gardé en cache. Le serveur envoie un trajet entier au départ (`coins, départ, durée`) et le client l'anime : pas de position envoyée à chaque instant.

## Maires PNJ et bras droit
`governor.ts` regarde les mêmes indicateurs que le joueur, puis agit par `apply()`. Priorités : liaison extérieure, réseaux, équipements manquants, nouvel îlot, impôts, ordonnances selon ses convictions, marchés.

## Monde vivant (0.3)
- `estate.ts` : chaque logement affiche un loyer qui baisse s'il reste vide et monte s'il est plein ; les ménages cherchent le meilleur logement qu'ils peuvent payer.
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

## Protocole
`shared/protocol.ts` fait foi. Entrant : `hello, cmd, house, mode, power, option, admin, shout, speed, agent, building, people, layer`. Sortant : `welcome` (instantané complet), puis `tick, map, cities, wild, news, online` (différences). S'y ajoutent `units`, `crowd`, `lapse`, `chat` et les ordres militaires. Débit limité par connexion, 16 Ko maximum par message.

## Sécurité
Mots de passe dérivés par scrypt, blocage après 8 échecs, comptes stockés dans la sauvegarde (la garder privée). La console d'administration est une socket locale, jamais un port. **Il n'y a pas de chiffrement intégré** : sur Internet, placer un proxy HTTPS devant (voir Exploitation).

## Mesures (4 cœurs, sans carte graphique)
Une année de jeu avec environ 3 000 habitants : 2 à 5 s de calcul. Tick moyen : bien moins d'1 ms. Mémoire : 35 à 270 Mo.
Pour aller au-delà : déplacer la simulation dans un `worker_thread`, puis passer les habitants en tableaux typés.
