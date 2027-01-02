# Tests

| Niveau | Commande | Ce qu'il prouve |
|---|---|---|
| Style | `npm run lint` | code homogène, aucun avertissement toléré |
| Types | `npm run typecheck` | contrat client/serveur respecté |
| Simulation | `npm test` | règles, déterminisme, sauvegarde identique, liens cohérents, autonomie sur 5 ans, élections, toutes les crises, édition et annulation, réseaux coupés, cycle de vie et migrations des animaux, naissances et départs, rumeurs, conseil, débat, compréhension des phrases, message serveur |
| Son | `npm test` | le mélange suit le lieu, l'heure et le temps, sans saturer |
| Bâtiments | `npm test` | plus de 1 500 bâtiments tiennent sur leur parcelle, sous leur budget de triangles |
| Vieillissement et circulation | `npm test` | usure, reprises et lofts ; trajets, stationnement, files, priorités ; couleurs cohérentes par quartier |
| Vol spatial | `npm test` | booster et vaisseau se déplacent sans saut et se posent où il faut |
| Général PNJ | `npm run manoeuvres` | gain de la tactique apprise sur des cartes inconnues |
| Économie et ciel | `npm test` | gisements, chaînes de production, contrats, ultimatums, cinq catastrophes et leurs mesures, ville qui couvre la carte |
| Temps et parties | `npm test` | ciel en temps réel, reprise à l'identique, plusieurs parties côte à côte, observateur sans mandat |
| Terrassement | `npm test` | routes plates en travers, plateformes, ponts, nature intacte au loin |
| Apprentissage | `npm run entrainer -- --eval 901 --mode vivant` | gain du réseau (comparer à `sans` et `fige`) |
| Équilibrage | `npm run sim -- --years 8 --every 2 --seed 7 --news` | le monde reste vivant et crédible |
| Navigateur | `npm run build && npm run e2e -- bureau`, `mobile`, `dieu`, `civique`, `histoire`, `economie`, `mains`, `solide` | fonder, partir, perdre du temps, revenir, arrêter proprement ; `civique` : conseil, rumeurs, débat et gazette dans une ville préparée par `tools/scene.ts` ; `histoire` : scènes, objectifs, défis, monuments, visite de la merveille d'un voisin ; `solide` : dans les endroits les plus animés d'une ville, personne ne traverse un mur, un véhicule ou un objet, et chaque place de stationnement s'atteint |
| Traduction | `npm run langue` | chaque texte français a son texte anglais |
| Côtes et ports | `npm test` | falaises dans chaque paysage, quais en eau profonde, navires qui ne se croisent pas à quai |
| Santé du monde | `npm run sim -- --years 5 --every 5 --seed 7 --check` | échoue si une ville s'effondre ou s'emballe |
| Gestes | `npm run gestes` | souris et tactile au bon endroit |

À chaque envoi, la CI lance en parallèle : style et types, tests en quatre parts, cinq ans de simulation sur trois graines, neuf parcours dans un vrai navigateur (ordinateur, monde solide, mode dieu, téléphone, vie publique, histoire, économie, prise en main, gestes), l'image Docker (limitée à 1 Go et un cœur) et le lancement sous Windows. Le contrôle `Ready` résume tout : c'est lui qu'il faut exiger avant une fusion. Les captures d'écran sont conservées sept jours. En local, les parcours demandent Playwright. Ils se jouent en français ; les tests du client partent d'un stockage vide.

## Cibles d'équilibrage (8 ans, villes PNJ)
| Indicateur | Sain | Alerte |
|---|---|---|
| Population par ville | 300 à 1 300 | moins de 100 |
| Humeur moyenne | 50 à 72 | au-dessus de 80 ou sous 40 |
| Score du vainqueur | 40 à 80 % | toujours au-dessus de 90 % |
| Maires battus | un sur trois environ | jamais |
| Chômage | 2 à 15 % | 0 % ou plus de 25 % |
| Caisse | variable, parfois négative | croissance sans fin |

## Le général, en chiffres
`npm run manoeuvres -- --exam` : 360 batailles jamais vues à l'entraînement ni au réglage, soixante contre chacune des six doctrines, camps échangés une fois sur deux. De -1 (tout perdu) à 1 (tout gagné).

| Général (1er janvier 2027) | Résultat moyen |
|---|---|
| Intuition et imagination, réentraîné | 0,120 |
| Intuition seule, réentraînée | 0,139 |
| Intuition et imagination, avant ce réentraînement | 0,097 |
| Intuition seule, avant ce réentraînement | 0,069 |
| Toujours l'assaut | 0,113 |
| Toujours le siège | 0,055 |

L'erreur de mesure est d'environ 0,04 : réentraîner a aidé l'intuition, mais le général ne bat plus nettement un assaut permanent. En version 0.9 il en était à 0,228 contre 0,088 ; les règles de la guerre ont beaucoup changé depuis (maisons tenues, sièges, tranchées). Sa table de bataille suit de nouveau la vraie règle du siège (`holds` dans `battle.ts`). Une décision coûte une dizaine de millisecondes, toutes les trois heures de jeu et seulement en guerre.

## Vérification à la main avant une version
1. Nouveau joueur sur téléphone : premiers habitants en moins de cinq minutes, sans lire la documentation.
2. Couper le réseau 10 s : la partie reprend seule.
3. `docker compose kill` puis `start` : perte de 5 minutes au plus.
4. Laisser tourner une nuit : mémoire stable dans `./serveur.sh status`.
