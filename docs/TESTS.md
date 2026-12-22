# Tests

| Niveau | Commande | Ce qu'il prouve |
|---|---|---|
| Types | `npm run typecheck` | contrat client/serveur respecté |
| Simulation | `npm test` | règles, déterminisme, sauvegarde identique, liens cohérents, autonomie sur 5 ans, élections, toutes les crises |
| Terrassement | `npm test` | routes plates en travers, plateformes, ponts, nature intacte au loin |
| Apprentissage | `npm run entrainer -- --eval 901 --mode vivant` | gain du réseau (comparer à `sans` et `fige`) |
| Équilibrage | `npm run sim -- --years 8 --every 2 --seed 7 --news` | le monde reste vivant et crédible |
| Navigateur | `npm run build && npm run e2e -- bureau` puis `mobile` | fonder, partir, perdre du temps, revenir, arrêter proprement |
| Gestes | `node scripts/gestes.mjs` | souris et tactile au bon endroit (serveur neuf déjà lancé) |

La CI lance types, tests, compilation et démarrage du conteneur à chaque envoi. Les tests de navigateur demandent Playwright et se lancent à la main.

## Cibles d'équilibrage (8 ans, villes PNJ)
| Indicateur | Sain | Alerte |
|---|---|---|
| Population par ville | 300 à 1 300 | moins de 100 |
| Humeur moyenne | 50 à 72 | au-dessus de 80 ou sous 40 |
| Score du vainqueur | 40 à 80 % | toujours au-dessus de 90 % |
| Maires battus | un sur trois environ | jamais |
| Chômage | 2 à 15 % | 0 % ou plus de 25 % |
| Caisse | variable, parfois négative | croissance sans fin |

## Vérification à la main avant une version
1. Nouveau joueur sur téléphone : premiers habitants en moins de cinq minutes, sans lire la documentation.
2. Couper le réseau 10 s : la partie reprend seule.
3. `docker compose kill` puis `start` : perte de 5 minutes au plus.
4. Laisser tourner une nuit : mémoire stable dans `./serveur.sh status`.
