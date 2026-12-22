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
| IA par utilité, pas de LLM | des dizaines de milliers de décisions par seconde, gratuites et explicables | dialogues écrits par gabarits (voir phase 5) |
| Preact, ws, zod seulement | image Docker légère, surface d'attaque réduite | |

## Cerveau des habitants
Un habitant ne réfléchit qu'à la fin d'une activité, 5 à 8 fois par jour (`mind.ts`) :
1. `complete()` applique les effets : besoins, argent, rencontres, souvenirs.
2. `decide()` note chaque option : `besoin × caractère × heure × météo × politique + imprévu`.
3. La meilleure gagne ; les trois premières sont conservées et affichées dans « Pourquoi ce choix ? ».
4. `go()` calcule le trajet, le moyen de transport et les bouchons, puis fixe l'heure du prochain réveil.

Les **rencontres** propagent les idées (chaque discussion rapproche de 2 % les opinions), créent amitiés, couples et brouilles. Les **enfants** héritent à 55 % du caractère et des idées de leurs parents. Les **souvenirs** s'effacent avec le temps, pèsent sur l'humeur, donc sur le vote.

## Déplacements
Chaque destination possède un champ de distances calculé une fois (parcours en largeur sur les routes) et gardé en cache. Le serveur envoie un trajet entier au départ (`coins, départ, durée`) et le client l'anime : pas de position envoyée à chaque instant.

## Maires PNJ et bras droit
`governor.ts` regarde les mêmes indicateurs que le joueur, puis agit par `apply()`. Priorités : liaison extérieure, réseaux, équipements manquants, nouvel îlot, impôts, ordonnances selon ses convictions, marchés.

## Protocole
`shared/protocol.ts` fait foi. Entrant : `hello, cmd, speed, agent, building, people, layer`. Sortant : `welcome` (instantané complet), puis `tick, map, cities, news` (différences). Débit limité par connexion, 16 Ko maximum par message.

## Sécurité
Mots de passe dérivés par scrypt, blocage après 8 échecs, comptes stockés dans la sauvegarde (la garder privée). La console d'administration est une socket locale, jamais un port. **Il n'y a pas de chiffrement intégré** : sur Internet, placer un proxy HTTPS devant (voir Exploitation).

## Mesures (4 cœurs, sans carte graphique)
Une année de jeu avec environ 3 000 habitants : 2 à 5 s de calcul. Tick moyen : bien moins d'1 ms. Mémoire : 35 à 270 Mo.
Pour aller au-delà : déplacer la simulation dans un `worker_thread`, puis passer les habitants en tableaux typés.
