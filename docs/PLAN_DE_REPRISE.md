# Plan de reprise

Établi le 29 décembre 2026 sur la version 1.9, après lecture du code, essais dans Chrome avec une carte graphique et simulations longues. Ce plan passe avant `FEUILLE_DE_ROUTE.md` : **aucune fonction nouvelle tant que les phases 0 à 3 ne sont pas finies.**

## Verdict

On garde le projet, on ne réécrit pas. Le problème n'est pas le moteur, c'est l'absence de règles communes : chaque modèle a ses propres cotes, chaque système ses propres unités et sa propre horloge. Le jeu a grandi en largeur (environ 199 000 lignes) sans socle partagé.

## Ce qui a été vérifié, et comment

| Contrôle | Résultat |
|---|---|
| Lint, types, construction | passent |
| Tests | 1 315 réussis sur 1 319 ; les 4 échecs viennent d'un chemin Windows. Trois fichiers dépassent leur délai quand la machine est chargée, et passent une fois relancés seuls |
| Trois simulations de 24 ans (graines 7, 42, 99) | aucune ville morte, mais équilibre défaillant |
| Carte, conduite, marche, pelleteuse, fantassin, char | essayés et photographiés dans Chrome |
| Docker | construction, démarrage, santé, arrêt propre et coupure brutale essayés dans une WSL Debian : tout passe, 59 Mo de mémoire pour un monde neuf. Refait avec le code corrigé : tout passe aussi, 42 Mo |
| Téléphone, multijoueur, son | **non testés** |

Les défauts de carrosserie, de voisinage, de chantier et d'interface ont été vus à l'écran, ceux d'équilibre mesurés. Les autres viennent de la lecture du code : chacun sera reproduit avant d'être corrigé.

## Ce qui fonctionne et qu'on garde

- **Le monde tourne sans joueur** : sauvegarde toutes les 5 minutes, 14 copies quotidiennes, rattrapage après un arrêt.
- **La simulation** est déterministe, séparée de l'affichage et bien testée.
- **La carte vue du ciel** en qualité Ultra : lumière, végétation, monuments.
- **La physique des engins** : corps rigides, moteur, terre qui se conserve, démolition bloc par bloc, balles avec traînée et ricochet.
- **Les corps scannés** (Microsoft Rocketbox, licence MIT) et leurs 36 mouvements capturés.
- **L'infanterie à la première personne** : arme, viseur, escouade, minicarte.

## Ce qui ne fonctionne pas

Gravité : A bloque le reste, B se voit tout de suite, C gêne.

### Socle
| | Défaut | Où |
|---|---|---|
| A | ✅ Le dossier d'origine n'est pas un dépôt git : le travail se fait dans un clone, branche `reprise` | racine |
| A | ✅ Une erreur dans un tick arrête le serveur, et `mandat.bat` ne le relance pas | `game.ts` (`loop`) |
| A | ✅ Tests inutilisables depuis VSCode sous Windows : `d:` minuscule charge Vitest deux fois | `scripts/test.mjs` |
| B | ✅ Le rattrapage se fait avant l'ouverture du port : site injoignable pendant ce temps | `index.ts` |
| C | ✅ Sauvegarde sans `fsync` : risque après une coupure de courant | `store.ts` |
| B | ✅ Un tick coûte 3,5 à 4,5 ms en moyenne à 2 000 habitants (cible : 2 ms à 3 000), avec des pointes de 50 à 110 ms. La première mesure (6,8 ms) était faussée par l'outil qui lançait le script **→ à 3 200 habitants : 4 ms en moyenne, p99 à 20 ms, pire tick à 30 ms au lieu de 110. La cible de 2 ms n'est pas atteinte, et le profil est plat : il ne reste aucun gaspillage isolé à retirer. Sans effet en jeu : à ×16, un tick dispose de 625 ms (39 ms au réglage le plus extrême)** | `sim/` |
| C | ✅ `npm run langue` et `real.test.ts` échouent sous Windows (chemins) | `tools/lang/extract.mjs`, `real.test.ts` |

### Bâtiments et assemblage
| | Défaut | Où |
|---|---|---|
| A | ✅ Aucune table de cotes : étage de 2,45 à 4,3 m, porte d'atelier de 1,57 m pour un habitant de 1,76 m **→ une seule table, `measures.ts` : étage, porte, voiture, garage, ligne des façades, partagée par tous les dessinateurs ; un test la vérifie** | `build.ts`, `models.ts`, `civic.ts`, `millwork.ts` |
| B | ✅ Voitures mal assemblées : barres de toit et hayon écartés de la caisse, pièces posées à des cotes fixes **→ barres de toit posées sur la courbe du toit, le reste de la voiture suit déjà la caisse** **→ Habitacle recalé sur les courbes de la tôle pour les 10 modèles (test : aucun point ne sort), phares à deux optiques lisibles sur toutes les couleurs** | `fleet.ts`, `bodywork.ts` |
| B | ✅ Annexes et vérandas posées sans regarder le bâtiment : dedans, ou détachées de plus d'un mètre **→ `adjoin.ts` lit le plan du bâtiment et cherche un mur et un terrain libres : une aile s'appuie sur le mur, une parcelle pleine monte d'un étage, la véranda part du mur du fond** | `upgrades.ts` |
| B | ✅ Façades mitoyennes désalignées : profondeurs et retraits tirés au hasard **→ même ligne et même profondeur dès que deux immeubles se touchent, pas de fenêtre dans le mur commun, toits qui se suivent** | `build.ts` |
| B | ✅ Garage de 3,6 m pour une voiture de 4,2 m ; porte qui coupe une fenêtre ; balcon sans porte **→ garage de 3 × 5,3 m contre la maison, la voiture tient devant ; la porte prend la place d'une fenêtre ; portes-fenêtres derrière les balcons** | `build.ts` |
| B | ✅ Voisinages absurdes : chalet au pied d'une tour, trois tours identiques, gratte-ciel à 602 habitants **→ une tour attend 900 habitants et des immeubles autour d'elle ; ses étages croissent avec la ville ; deux tours identiques au plus. Le maire qui peint une limite d'étages garde le dernier mot** | choix des modèles |
| B | ✅ Socles aveugles très hauts : un palier de terrain vaut 4,8 m, et une grande parcelle en accepte jusqu'à 6 **→ la parcelle se cale sur sa rue, le reste est tenu par des murs de soutènement ; vérifié en images sur les six terrains les plus pentus** | `relief.ts`, `catalog.ts`, `grade.ts` |
| C | ✅ Stade de 56 m avec un terrain de 25 × 14 m ; un vrai fait 105 × 68 m **→ stade de 8 × 8 cases, terrain de 90 × 63 m, 11 joueurs par équipe ; les stades déjà construits restent** | `stadium.ts` |

### Animations
| | Défaut | Où |
|---|---|---|
| B | ✅ Pattes des animaux sur une horloge globale, sans lien avec la vitesse : elles glissent **→ la patte avance de la distance parcourue : glissement mesuré sous 2 %** | `view.ts`, `menagerie.ts` |
| B | ✅ Piétons à 2,8 m/s (petite course) avec une animation de marche accélérée **→ 1,5 m/s** | `journeys.ts`, `crowd.ts` |
| B | ✅ Trajet porte-voiture toujours en 2,6 s, quelle que soit la distance ; aucune montée à bord **→ durée selon la distance, contournement de la voiture, puis la personne s'assoit ; filmé dans Chrome** | `journeys.ts` |
| B | ✅ De près, plusieurs gestes disparaissent (lanceurs, musiciens, grimpeurs) **→ une seule table de poses pour la foule et les corps proches (`attitudes.ts`), avec un passage progressif : un lancer est un vrai geste** | `cast.ts` |
| B | ✅ Roues qui ne tournent pas sur la carte **→ les roues tournent de la distance parcourue** | `fleet.ts` |
| C | ✅ Blessés inclinés à 57° au lieu d'être couchés **→ allongés sur le dos** | `view.ts` (`rescuers`) |
| C | ✅ Pas d'animation pour démarrer, s'arrêter, pivoter, monter un escalier, ouvrir une porte **→ prises de mouvement réelles pour partir, s'arrêter et pivoter, suivies à la distance et à l'angle ; bras sur la porte ; en pente et sur les marches, chaque pied se pose à sa hauteur** | `tools/pack/moves.txt` |

### Physique et unités
| | Défaut | Où |
|---|---|---|
| A | ✅ **La guerre suit l'horloge réelle, la ville l'horloge du jeu** : environ 1 échange par seconde, donc de 144 à 7 200 par jour de jeu selon la vitesse. L'équilibrage simulé ne décrit pas les vraies guerres **→ 10 échanges par tranche de dix minutes de jeu, quelle que soit la vitesse ; un jour de campagne en compte 144 ; le serveur les étale pour que l'image reste fluide (`war.ts`, `battle.ts`)** | `game.ts` (`skirmish`) |
| A | ✅ Un fantassin mené par le joueur porte à 6 cases contre 1,8 pour la même unité dirigée par le jeu **→ qui peut toucher de loin peut être touché d'aussi loin, et les dégâts baissent avec la distance ; le temps revient à ×1 quand un joueur dirige une unité** | `army.ts` (`LEAD`, `UNITS`) |
| B | ✅ Un logement consomme 1 « MW » par habitant : environ mille fois trop **→ tout est en kW : 1 kW par habitant, commerces et ateliers compris** | `city.ts`, `catalog.ts` |
| B | ✅ Le solaire produit autant la nuit que le jour **→ rien la nuit, le plein à midi ; avec la recherche « stockage », des batteries tiennent jour et nuit** | `city.ts` |
| B | ✅ On traverse les piétons en voiture ; le véhicule percuté ne bouge pas **→ un piéton percuté est renversé et blessé selon le carré de la vitesse, une voiture touchée est poussée et y reste ; secours, témoins et police suivent (`street.ts`, `deeds.ts`)** | `view.ts` (`near`), `car.ts` |
| B | ✅ Réseaux sans capacité, pertes, stockage ni pointe du soir : un simple total par zone reliée **→ 6 % de pertes en ligne, demande qui varie selon l’heure, batteries, et un réseau trop chargé tombe en panne plus souvent** | `grid.ts`, `city.ts` |
| C | ✅ Deux gravités : 9,81 pour les engins, 33,6 m/s² pour les ruines vues de la carte **→ 9,81 m/s² partout, ruines comprises** | `crumble.ts` |

### Habitants et équilibre
| | Défaut | Où |
|---|---|---|
| A | ✅ Les habitants ne réagissent presque pas à ce qui se passe à côté d'eux (accident, tir, bagarre) : ils attendent leur prochaine décision **→ témoins : ils fuient, aident, reconnaissent l'auteur et appellent la police (`witness.ts`)** | `mind.ts`, `engine.ts` |
| A | ✅ Leurs souvenirs n'influencent aucune décision, seulement l'humeur et les dialogues **→ chaque souvenir garde son lieu : on évite l'endroit d'une agression, on revient là où l'on a été heureux, on conduit moins après un accident** | `mind.ts` |
| ✅ | (corrigé) La population bute sur le plafond de 3 000 dès l'an 8 dans les trois simulations : c'est lui qui règle le jeu, pas l'économie | `city.ts` (`limit`) |
| B | ✅ Salaires, retraites et allocations créés à partir de rien, puis corrigés par des plafonds et des effacements **→ l'argent circule : les salaires sortent des ventes, les bénéfices de la caisse des entreprises, les aides du budget (`till.ts`)** | `city.ts` |
| B | ✅ Inégalités qui montent sans fin (Gini de 0,40 à 0,68) et jusqu'à 36 % de logements vides **→ mesuré sur 3 graines et 7 ans : Gini de 0,39 à 0,49, stable, et 1 à 9 % de logements vides (24 % dans une ville qui meurt)** | mesuré |
| B | ✅ Maires réélus à 99 % après 1 promesse tenue sur 3 ; la cible est 40 à 80 % **→ la popularité ne grimpe plus sans fin (elle montait à 80 points), le bilan des promesses est publié avant le vote et pèse dans les voix, chaque mandat use ; mesuré sur 3 graines et 8 ans : 17 réélus, 17 battus** | `politics.ts` |

### Jeu au sol
| | Défaut | Où |
|---|---|---|
| A | ✅ À pied, on ne peut que marcher et conduire : ni parler, ni entrer, ni acheter, ni voler, ni police. Le serveur ignore ce que fait le joueur **→ parler, acheter, porter secours, faire les poches, cambrioler, frapper, entrer : l'argent change vraiment de main, la police peut arrêter le joueur** | `pilot.ts`, `hands.ts` |
| B | ✅ La barre des engins recouvre le bouton « Terminer le chantier » en 1600 px **→ elle se place entre le tableau et le bouton, et passe à la ligne si besoin** | `ui/pilot.tsx` |
| B | ✅ La pelleteuse et ses chenilles traversent troncs et branches **→ la flèche plie, casse ou déracine les troncs qu'elle touche ; un arbre qui tombe reste posé sur l'engin (`plants.ts`)** | `yard.ts`, `site.ts` |

### Graphismes
| | Défaut | Où |
|---|---|---|
| B | ✅ Le niveau Faible n'est pas plus rapide que le Moyen vu de loin : 5,2 millions de triangles, environ 30 images/s **→ vu de loin, Faible fait maintenant 51 images/s contre 40 en Moyen. Le frein était le processeur : listes vides préparées pour rien (509 sur 1 505), tampons renvoyés à l'identique, manœuvres et virages recalculés pour des voitures à l'arrêt. De 5 à 20 % de temps par image en moins, mesuré dans la même partie** | `view.ts` |
| B | ✅ En Ultra, les couleurs et le relief ne sont plus ceux des deux autres niveaux **→ un seul étalonnage pour les trois niveaux** | `view.ts`, `real.ts` |
| C | ✅ `view.ts` : 6 337 lignes qui mélangent rendu, terrain, outils, foule et météo **→ découpé en 11 fichiers par thème (terrain, bâtiments, forêts, pose, gestes, habitants, météo…) ; `view.ts` garde la vue et sa boucle, 2 100 lignes au lieu de 6 800** | `view.ts` |

## Mesures

Mesures refaites le 31 décembre 2026, machine au calme, 1600 × 900, ville de 783 habitants dans une région de 2 000, en images par seconde. Entre parenthèses, la première mesure (29 décembre, autre ville, de 602 habitants) : les deux colonnes ne se comparent qu'en gros. Les écarts de quelques images ne sont pas significatifs.

| Vue | Faible | Moyen | Ultra | Puce Intel UHD 630, Faible |
|---|---|---|---|---|
| Région (zoom 60) | 52 (28) | 40 (36) | 31 (34) | 14 |
| Ville (zoom 24) | 71 (60) | 44 (53) | 31 (38) | 20 |
| Quartier (zoom 9) | 82 (66) | 38 (50) | 24 (31) | 21 |
| Rue (zoom 5) | 76 (60) | 56 (59) | 30 (34) | 15 |

Le niveau Faible a beaucoup gagné. Moyen et Ultra sont un peu en dessous de la première mesure ; la ville n'est pas la même et des détails ont été ajoutés depuis, la part de chacun n'a pas été mesurée. À partie égale, nos optimisations ont retiré de 5 à 24 % du temps de chaque image. Sur la Quadro, le frein est le processeur ; sur la puce Intel, ce sont les 2,5 à 4,2 millions de triangles, plus que la taille de l'image. Autres modes, en Ultra (29 décembre) : à pied 36, chantier 25, fantassin 33.

## Règles du jeu nouveau

1. **Une seule table de mesures** (`shared/measures.ts`) : étage, porte, travée, trottoir, voiture, personne. Aucun modèle n'écrit ses propres cotes.
2. **Des unités réelles partout** : mètre, kilogramme, seconde, kW et kWh, m³ par jour, km/h. Une case vaut 14 m.
3. **Une seule horloge** pour la ville, la guerre et les trajets.
4. **Une seule règle par action**, que ce soit le joueur ou un PNJ qui agit.
5. **Tout ce qui se voit se contrôle** : un défaut corrigé laisse un test ou une capture de référence.
6. **Les niveaux graphiques changent la finesse, jamais la forme ni la couleur.**

## Les phases

### Phase 0 : filet de sécurité (petite)
- Reprendre un vrai dépôt git ; corriger les trois pannes Windows.
- Trouver ce qui coûte cher dans un tick et revenir vers la cible.
- Relance automatique après une erreur, `fsync`, port ouvert pendant le rattrapage.
- ✅ Vérifier l'image Docker en vrai (fait, code corrigé compris).
- *Fini quand* : tous les tests passent depuis VSCode ; un serveur tué en pleine partie repart seul, sous Windows comme sous Docker. **✅**

### Phase 1 : règles communes (moyenne)
- `measures.ts`, unités réelles, horloge unique de la guerre, une seule table d'armes.
- Tests de géométrie : pièce flottante, pièces qui se croisent, porte trop basse, voiture plus longue que son garage.
- Captures de référence des modèles, comparées à chaque changement.
- *Fini quand* : la même guerre donne le même résultat à ×1 et à ×16. **✅** (`war.test.ts`). Les captures de référence sont remplacées par des tests de géométrie sur chaque modèle : une image change à chaque retouche voulue, un défaut de cote non.

### Phase 2 : assemblage et modèles (grande)
- Voitures d'abord, car ce sont elles qu'on voit le plus au sol. Puis façades sur une trame de 3,5 m (4 travées par case), angles, mitoyens, annexes accrochées au mur réel.
- Règles de voisinage : hauteur et style selon le quartier et la population, pas de clone côte à côte.
- Chargement de modèles glTF, avec versions simplifiées pour le loin.
- Trois niveaux graphiques refaits, avec un budget de triangles chacun.
- *Fini quand* : aucun défaut aux tests de géométrie ; 60 images/s en Faible sur une puce intégrée, 60 en Moyen et 30 en Ultra sur la Quadro P1000. **En partie.** Les tests de géométrie passent. Sur la Quadro : Faible de 52 à 82, Moyen de 38 à 56, Ultra de 24 à 31. Sur la puce Intel UHD 630 : de 14 à 21, jouable mais loin des 60 ; il faudrait diviser les triangles par quatre, donc retirer des détails visibles. Le chargement glTF n'a pas été fait : tous les modèles sont dessinés par le code.

### Phase 3 : animations (moyenne)
- Vitesse de marche réelle (1,4 m/s), pattes liées à la distance, roues qui tournent, montée en voiture.
- Mêmes gestes de loin et de près ; mouvements manquants ajoutés depuis Rocketbox.
- *Fini quand* : un test mesure le glissement des pieds et des pattes, sous 2 %. **✅** (`flesh.test.ts`, `haunts.test.ts`)

### Phase 4 : physique (moyenne)
- Moteur Rapier pour les chocs entre véhicules, les piétons, les corps qui tombent et les débris. La physique de la terre et des engins reste la nôtre.
- Électricité en kW avec journée, nuit, pointe, batteries et capacité des lignes ; même logique pour l'eau.
- *Fini quand* : un choc conserve la quantité de mouvement ; une ville solaire sans batterie s'éteint le soir. **✅** (`street.test.ts`, `sun.test.ts`). Rapier n'est pas entré dans le jeu : nos chocs, chutes et débris sont déjà calculés et testés, et un moteur généraliste aurait refait la même chose en plus lourd.

### Phase 5 : habitants (grande)
- Événements locaux (lieu, portée, gravité) qui réveillent les témoins : fuir, aider, appeler, regarder, selon le caractère.
- Souvenirs avec un lieu et une personne, lus au moment de décider : éviter une rue, se venger, remercier.
- Projets sur plusieurs jours : économiser, ouvrir un commerce, préparer un délit, déménager.
- *Fini quand* : devant le même accident, deux caractères opposés agissent différemment, et leur fiche dit pourquoi. **✅** (`witness.test.ts`)

### Phase 6 : équilibre (moyenne)
- Circuit d'argent fermé : chaque euro versé sort d'une caisse. Puis retrait des plafonds un par un.
- Logement et emploi limitent la population avant le plafond technique.
- *Fini quand* : sur trois graines et 50 ans, Gini entre 0,25 et 0,50, moins de 12 % de logements vides, un maire battu sur trois. **◐** Sur 50 ans : un maire battu sur trois ✅ (mesuré avant le crédit immobilier) ; Gini de 0,47 à 0,56 à la cinquantième année, au-dessus de la cible : il monte pendant trente ans puis se stabilise ; 3, 15 et 16 % de logements vides selon la graine, crédit immobilier compris. Le vide vient du plafond de 20 000 habitants : une ville ne grandit plus qu’en vidant sa voisine, et l’une d’elles est restée à moitié vide pendant 25 ans. Essayé puis retiré : reloger les derniers habitants des immeubles presque vides. Sur deux villes reprises au même instant et jouées 8 ans avec et sans, 29 % de vide au lieu de 35 dans l’une, 20 au lieu de 18 dans l’autre, et jusqu’à 53 ruines en rue.

### Phase 7 : la vie au sol (grande)
- Le joueur existe sur le serveur : position, argent, réputation.
- Parler, acheter, entrer dans quelques lieux, emprunter ou voler une voiture ; témoins, police, prison.
- *Fini quand* : un vol commis à pied se retrouve dans la mémoire d'un témoin et dans la presse. **✅** (`deeds.test.ts`)

`view.ts` a été découpé à la fin, par un outil et sous le contrôle du compilateur, sans réécrire une ligne de calcul.

## Modélisation 3D : ce que Claude peut faire

| Besoin | Possible | Comment |
|---|---|---|
| Bâtiments, mobilier, véhicules, engins | oui | code, ou Blender piloté par script |
| Assemblage, cotes, versions simplifiées, export | oui | Blender par script, contrôle par rendu |
| Adapter des mouvements capturés à nos corps | oui | `tools/pack` existe déjà |
| Personnages et animaux réalistes sculptés | non | bibliothèques libres ou graphiste |
| Mouvements réalistes créés de zéro | non | capture existante |
| Textures photographiques | non | Poly Haven et ambientCG (CC0), déjà utilisés |

### Ce qu'il manque
1. **Blender**, installé officiellement. L'essai en module Python a été refusé par la protection de ce poste, et n'a pas été contourné.
2. **Des bibliothèques libres** : Quaternius et Kenney (CC0), Poly Haven (CC0). Mixamo est possible, mais demande ton compte Adobe et interdit de redistribuer les fichiers bruts dans un dépôt public.
3. ✅ **Playwright** est déclaré dans le projet : `npm install` suffit pour lancer les parcours navigateur (`npx playwright install chromium` si Chrome n'est pas là).

## Remarques de jeu

Notées le 29 décembre 2026. Chaque cause a été cherchée dans le code, et souvent mesurée. ✅ corrigé, 🟡 en partie, ⬜ à faire.

### Circulation et véhicules
| N° | Remarque | Cause trouvée | État | Phase |
|---|---|---|---|---|
| 1 | Bouchons permanents, tout le monde suit le même trajet | Les conducteurs n’apprenaient les bouchons qu’une fois par jour ; en accéléré, les feux restaient à l’heure réelle. Cause principale trouvée ensuite : une voiture et un vélo coincés l’un contre l’autre ne se séparaient jamais et retenaient jusqu’à 56 véhicules | ✅ couples débloqués, changement de route en chemin (`view/detours.ts`), bouchons relus toutes les 2 h, feux à la vitesse du jeu. On contourne ce qui reste arrêté : panne, équipe au travail, tranchée. Un accident fait venir ambulance, police **et pompiers** ; un agent se tient sur la ligne centrale et fait passer un sens puis l’autre, sans arrêter ceux déjà engagés. Mesuré après 3 min de pointe : attente de plus d’une minute 54 % → 0 % des voitures, à l’arrêt 76 % → 43 %. Pas de demi-tour, sur ta demande | 5 |
| 2 | Trop de voitures | Voiture sortie dès 126 m ; achat par personne, jamais par foyer | ✅ une voiture par foyer sauf couple aisé qui travaille, marche et vélo d’abord : environ 40 % de trajets en voiture en moins ; fourgons d’entreprise et trottinettes électriques | 5 |
| 3 | Véhicules à gyrophare invisibles | Une équipe attendait, invisible, qu’aucune voiture ne passe devant la porte : 335 s perdues sur 1 050 mesurées. La file qui passe ne compte plus, elle s’arrête | ✅ vu à l’écran : le camion sort en une seconde, gyrophare allumé | 2 |
| 4 | Gyrophares prioritaires | Existe aux carrefours, échoue dans un bouchon ; les rondes roulaient sirène allumée | ✅ la sirène sort de la caserne sans attendre un trou, entre les deux files qui se rangent ; les passants pressent le pas ou attendent au bord ; le retour se fait par le pâté de maisons, ou en trois manœuvres dans une impasse. Heure de pointe, ville chargée : 0,47 à 0,55 case/s, pire arrêt 14 à 19 s (0,26 et 70 s au départ). Dans une ville saturée exprès, encore la moitié du temps au pas | 5 |
| 5 | La police règle la circulation si c'est coincé | Une patrouille vient, mais reste sur le trottoir à prendre des notes | ✅ un agent descend de la patrouille, va au milieu du carrefour, bras tendus, et décide quelle rue passe : la file la plus longue d'abord, à la place des feux | 5 |
| 6 | Voir quand un axe est trop petit | Le calque existe, rien ne le signale | ✅ les trois axes les plus saturés sont marqués sur la carte avec leur charge, la fiche de la rue dit quoi faire et propose de l'élargir, le journal prévient une fois tous les 12 jours | 5 |
| 7 | Véhicules qui coupent vers le parking (centre spatial) | L'entrée ne connaît que le portail et les places, pas l'allée dessinée. **Fait** : chaque place a son chemin depuis le portail, autour des murs et des voitures garées (`view/lanes.ts`, vérifié sur toutes les cours) ; les grands parkings (port, centre commercial) ont enfin une allée entre leurs rangées | ✅ | 2 |
| 8 | Accélérations peu naturelles | 0 à 55 km/h en 0,4 s | ✅ freinage étalé dès l’entrée de la rue, accélération qui faiblit avec la vitesse, camions et bus plus lents ; la caisse plonge, se cabre et penche sur ses ressorts (`sway.ts`) | 4 |
| 9 | Roues qui tournent à l'arrêt, voitures garées qui disparaissent | La voiture et le vélo d'une même personne partageaient un seul modèle | ✅ | - |
| 10 | Casques de vélo abandonnés | Le casque restait affiché sans conducteur | ✅ | - |
| 11 | Taille des vélos | Vérifiée : 1,76 m de long, juste pour un habitant de 1,75 m | ✅ rien à changer | - |
| 12 | Voitures toutes ressemblantes | 8 carrosseries, dont 3 font 73 % du parc ; choix au hasard | ✅ citadine, break, monospace, grande berline et ancienne en plus ; aucun modèle au-dessus de 17 % ; choix selon revenu, âge, métier et famille : avec deux enfants, monospace, break ou SUV | 2 |
| 13 | Routes bizarres des villes voisines | Grille fixe trop serrée, voies d'accès tracées sans règle, avenues qui s'arrêtent en pleine rue | ✅ chaque ville a sa trame (îlots de 6 à 9 cases sur 4 ou 5) ; une avenue va jusqu’à la suivante ou au bout de la rue ; la mairie des voisins occupe un îlot entier | 6 |

### Habitants
| N° | Remarque | Cause trouvée | État | Phase |
|---|---|---|---|---|
| 14 | Réponses toutes faites | Environ 25 mots-clés, puis une phrase tirée au sort. Avec un modèle local, la réponse est libre mais rien ne l'active par défaut | ✅ la réaction dépend de ce que vit l’habitant ; pour des réponses libres, une seule commande : `mandat.bat --ia` (ou `./serveur.sh ia` avec Docker). Le jeu trouve ensuite le modèle seul | 5 |
| 15 | Les convaincre, porte-à-porte en campagne | Chaque échange donne +6 de confiance, insultes comprises | ✅ une promesse, un argument vrai ou faux, une insulte n'ont pas le même effet, et l'écran montre la confiance gagnée ou perdue. Une promesse non tenue se retourne contre vous (`persuade.ts`) | 5 |
| 16 | Travail, loisirs, famille, courses, médecin pour tous | Vrai pour la plupart ; dans une ville avec hôpital mais sans cabinet, personne n'était soigné | ✅ tout le monde peut se faire soigner ; un tiers des nouveaux arrivants rejoint de la famille, et on va voir ses parents ou ses enfants le soir et surtout le week-end. Sans emploi : 8 à 15 % selon la ville | 5 |
| 17 | Piétons qui courent toujours | Marche réglée à 2,8 m/s, soit 10 km/h | ✅ 1,5 m/s, et l'allure ne change plus avec la vitesse du jeu | - |
| 18 | Difficile de cliquer sur un habitant | Zone de 16 px visée aux pieds, la voiture voisine prenait le clic | ✅ zone agrandie, priorité aux gens ; nom, âge, métier et activité au survol de la souris | 3 |
| 19 | Partir à cause du bruit, de l'insécurité, de la pollution | Le code existe mais ses seuils ne sont jamais atteints : 3 à 4 départs en 60 jours, tous pour le travail | ✅ seuils abaissés, déménagement d'abord en ville puis ailleurs, maisons vides abandonnées dans les rues invivables ; mesuré : deux fois plus de départs dans une rue bruyante, polluée ou dangereuse | 6 |
| 20 | Exigences trop précoces (stade, bowling) | Le bras droit et les maires PNJ voulaient un stade dès 240 habitants et un bowling dès 340 ; un coup de tête pouvait lancer un zoo dans un village | ✅ stade à partir de 1 200 habitants, zoo 1 500, bowling 800, cinéma 600 ; pas de cortège pour un besoin que la ville n’a pas encore exprimé | 6 |
| 21 | Arriver pour un travail | Vrai en partie : les emplois vacants attirent | ✅ environ trois arrivées sur quatre se font pour un poste précis, nommé dans le journal de l'habitant | 6 |

### Décisions et événements
| N° | Remarque | Cause trouvée | État | Phase |
|---|---|---|---|---|
| 22 | Une usine accueillie doit arriver | Aucune décision de crise ne construit quoi que ce soit | ✅ l'usine a un vrai chantier, puis de vrais emplois ; refusée, elle peut aller chez un voisin. Le campement ouvre aussi un choix « logements d'urgence » | 6 |
| 23 | Décision impopulaire = manifestation | Les cortèges ne viennent que des promesses et de la confiance | ✅ usine, impôts, ordonnance rejetée par plus de 40 % des habitants, police contre une grève : un cortège se forme pour le lendemain, au plus un tous les 12 jours (`aftermath.ts`) | 6 |
| 24 | Corruption = enquête et presse | La chaîne marche, mais 0,08 % de risque par jour pour un pot-de-vin | ✅ le risque grandit avec l'argent caché, et une enveloppe acceptée peut alerter un journal libre tout de suite | 6 |
| 25 | Démolitions proposées réellement faites | Aucun dossier n'en propose | ✅ les promoteurs déposent un dossier de démolition ; signé, les maisons tombent, les familles sont relogées et le chantier s’ouvre | - |
| 26 | Séisme sans dégât | Une maison perdait au plus 85 points sur 100 : elle ne pouvait pas tomber | ✅ essai réel : 13 bâtiments écroulés, 37 victimes, secours appelés | - |
| 27 | Inondation sans dégât, et les autres catastrophes | La crue s'arrêtait exprès à 2 points de vie. Tornade, ouragan et incendie détruisaient déjà | ✅ une maison cède après plusieurs jours sous l’eau, une tempête peut abattre un bâtiment délabré, un déluge emporte voitures et débris | 6 |
| 28 | Secours, curieux, hôpitaux chargés, aide des voisins | Secours pour les feux et accidents seulement | ✅ appels pour les ensevelis, curieux à l’incendie, à l’accident, au sauvetage. Hôpital aux lits comptés, débordé au-delà, et la ville voisine reliée prend des blessés ou envoie une équipe | 5 |
| 29 | Notification en haut de l'écran | Une ligne discrète, cachée dès qu'un panneau est ouvert | ✅ bandeau de 12 secondes, avec « Voir » | - |
| 30 | Notification sur le bâtiment détruit | N'existe pas | ✅ un repère rouge sur chaque ruine de moins de trois jours, avec la cause (crue, tempête, combats…). La cause est sauvegardée | 3 |
| 31 | Élections en ×16 | Rien ne ralentissait : un jour dure 6 à 90 secondes | ✅ retour en ×1 la veille d'un vote, et pour une catastrophe ou une guerre chez soi, avec « Reprendre ×16 » | - |

### Ville, énergie, nature
| N° | Remarque | Cause trouvée | État | Phase |
|---|---|---|---|---|
| 32 | Obligé de commencer par des éoliennes | Charbon, solaire et gaz verrouillés par les savoirs | ✅ charbon, solaire et terminal gazier dès le départ. Reste une centrale à biomasse, à créer | 6 |
| 33 | Quantités et zones d'action des centrales | Calculées, mais la production de chaque centrale n'est jamais envoyée | ✅ la fiche de chaque centrale, pompe ou terminal dit ce qu'elle produit maintenant, ce que son réseau demande et ce qui reste ; le réseau se montre sur la carte ; le chiffre attendu s'affiche avant de poser | 4 |
| 34 | Filtres peu visibles, sans couleurs propres | 9 services partageaient le même vert ; fermer la fenêtre coupait le calque | ✅ 25 calques avec chacun sa couleur, son icône, une échelle et une phrase ; le calque reste allumé fenêtre fermée, avec une petite fiche « il manque… » | - |
| 35 | Éoliennes sans nuisance | Oubliées dans la table des nuisances et du bruit | ✅ bruit selon le vent, gêne à 5 cases. Reste : animaux | - |
| 36 | Barrages sur ruisseaux et cascades | Le barrage exige un bord de lac ou de rivière large | ✅ petite centrale hydraulique : captage en amont, conduite le long de la pente, puissance = débit × hauteur de chute. 160 à 530 sites par carte. Moins de courant en été, sauf si un lac la nourrit | 4 |
| 37 | Villes qui stagnent, espaces vides | Plafond de 3 000 habitants pour toute la région, atteint en 6 à 8 ans : tout s'arrête ; la moindre coupure de courant gèle aussi la ville | ✅ plafond de 20 000 habitants, réglé sur la taille de la carte (voir n° 53) ; une petite pénurie ralentit les chantiers sans tout figer ; les maires paient l’eau et le courant avant le reste ; l’administration ne coûte plus au carré de la population. Reste : les villages et champs vides autour | 6 |
| 38 | Remplacer des maisons par des immeubles, expulsions | Un bâtiment grandit seul, mais ne remplace jamais ses voisins | ✅ outil « Densifier » (Zones), promoteurs sur dossier, maires voisins. Essayé dans un vrai navigateur. Reste : surligner les maisons visées et pas seulement le sol, et le même geste depuis la fiche d’une maison | 6 |
| 39 | Bureaux | Pas de zone : seulement le dernier niveau du commerce | ✅ quatrième zone « Bureaux », trois tailles, métiers de diplômés, demande propre dès 150 habitants ; les maires voisins en tracent aussi | - |
| 40 | Arbre de compétences sans fin | 28 techniques, puis des bonus de quelques % sans rien de neuf à voir | ✅ chaque découverte en architecture invente un matériau de façade (noms, motifs et couleurs sans fin, de plus en plus solides et sobres). Chaque découverte « Au-delà » donne un **prototype** à exposer en ville, jamais deux pareils : cœur à anneaux, fleur de miroirs, tour torsadée, navette sur aimants, dôme, bras de robots. Les maires PNJ en exposent aussi. Le laboratoire montre la liste des matériaux, celui du jour et le suivant | après 7 |
| 41 | L'espace, les trains, les bateaux doivent rapporter | Trains et bateaux rapportent déjà ; dans l'espace, seule la base lunaire | ✅ chaque satellite vend ses services (de 130 à 900 € par jour) ; « Rapporté hier » sur le centre spatial, les gares, les ports et les aéroports | 6 |
| 42 | Végétation qui pousse et meurt | Simulé, mais un arbre vit 278 ans en moyenne | ✅ chaque essence a son âge : un bouleau tient 30 ans, un chêne 110. Un vieil arbre tombe et laisse sa souche, une tempête en couche beaucoup, une canicule tue les jeunes. Vérifié sur 60 ans : la forêt se renouvelle et garde sa surface | 6 |
| 43 | Ballons qui rétrécissent | Pur décor, sans origine | ✅ lancés par la fête foraine seulement, ils quittent la région sans rétrécir | - |
| 44 | Carte plus grande | 120, 160, 208 ou 256 cases au choix à la création. Le plafond d'habitants ne suit pas : elle serait plus vide | ✅ taille « Continent » : 384 cases de côté (29 km²), 12 villes. Simulée quatre ans sur deux graines ; environ 7 000 habitants, 10 ms par pas de temps. Demande un bon serveur et une bonne carte graphique | 6 |

### Image, modèles et téléphone
| N° | Remarque | Cause trouvée | État | Phase |
|---|---|---|---|---|
| 45 | Image floue | Sous 24 images/s, le jeu descendait à 36 % des pixels et n'en revenait presque jamais | ✅ plus jamais sous la résolution de la page | - |
| 46 | Ça rame en ×16 | Pour une seule maison, la page refaisait tout le relief, les routes et les murs ; elle conduisait aussi les voitures hors de vue | ✅ petite ville : 6 → 41 à 46 images/s en ×16 sur la Quadro P1000. Grande ville de 1 700 bâtiments : 22 à 25 en ×16 et 35 en ×1 (18 et 24 avant). Le pire blocage à l’ouverture passe de 15 s à 1,3 s | 2 |
| 47 | Téléphone injouable | « Calques » sortait de l'écran, date et rythme cachés, barre de construction coupée, image à un pixel sur trois | 🟡 tous les boutons à l'écran, date et rythme visibles, bouton « Construire » qui libère la carte, image plus nette. Reste : essai sur un vrai téléphone | 1 |
| 48 | Gares trop petites | Train de 63 m, quai de 28 m. **Fait** : les quais suivent la voie sur toute la longueur du train, des deux côtés et aux deux bouts, avec bancs, abris et lampadaires ; ils s’arrêtent avant un passage à niveau (`view/platforms.ts`) | ✅ | 2 |
| 49 | Aéroport, port spatial, parkings à la bonne taille | Aéroport de 112 m ; stade : 80 places prévues, 4 dessinées | ✅ aéroport régional de 168 m et international de 252 m (112 et 168 avant), avec des avions grandeur nature (25 et 34 m d’envergure). Centre spatial de 168 m : pas de tir écartés, second hall, jardin de fusées. Pistes et pas de tir déneigés. Les terrains déjà construits gardent leur plan. Parkings : voir 59 | 2 |
| 50 | Bâtiments, textures, animaux, plantes au même niveau | Végétaux en boules, toits publics nus, teintes tirées au hasard (chevaux verts ou bordeaux) | ✅ les 126 équipements photographiés sous le même angle ; feuilles et rocher repris (ferme verticale, Bosco, Corcovado), toits équipés, pelages naturels | 1 et 2 |
| 51 | Couches et routes mal calées sous les modèles | La plateforme calculée pour chaque terrain n’était jamais enregistrée ; une voie ferrée comptait pour une rue | ✅ les bâtiments n’étaient jamais à leur bon niveau : chacun se posait sur le coin le plus haut de son terrain, parfois à quatre étages au-dessus de la rue. Ils sont maintenant au niveau de leur rue, avec des murs de soutènement. L’eau au-dessus d’une grande chute contourne les terrains bâtis | 2 |

### Demandes du 30 décembre et détails oubliés dans les tableaux ci-dessus
| N° | Demande | Ce qui existe | État | Phase |
|---|---|---|---|---|
| 52 | Choisir le nombre d'étages en posant une zone (comme Citystate Metropolis) | La densité dépend seulement de la valeur du terrain | ✅ choix « Étages au plus » (2 à 40) avec la zone, avant ou après construction ; l’étiquette dit combien le sol peut porter ; une tour s’agrandit par le haut quand la valeur monte | - |
| 53 | Plafond d'habitants très haut, la région ne cesse jamais de grandir | 5 000 à 160 cases, 8 000 au plus | ✅ 20 000 à 160 cases, 33 800 à 208, 51 200 à 256, 60 000 au plus ; mémoire mesurée à 13 000 habitants (360 Mo). Reste au n° 46 : tenir le ×16 au-delà de 20 000 | 6 |
| 54 | Météorite rare, qui change le relief | Le cratère de la bombe existait, aucune météorite | ✅ environ une fois en 30 ans, vue 4 jours à l’avance : cercle rouge, évacuation, abri, fusée pour la dévier. Cratère définitif avec son lac, routes et maisons englouties, incendies, poussière dans le ciel, gisement de fer. Aussi en mode dieu et par la console (`event 1 meteorite`) | - |
| 55 | Une bonne physique partout | Prises en main et fusées oui ; bâtiments, débris et véhicules de la ville en partie | ✅ onde de choc : arbres et lampadaires couchés vers l’extérieur, voitures soulevées ; suspension. Un grand bâtiment casse en morceaux d’étage (`crumble.ts`). Voitures brûlées par une bombe, épaves dégagées par les équipes, débris emportés par la crue | 4 |
| 56 | Une ville peut mourir (gestion, guerre, catastrophe), la région continue | Chute et renaissance existent (`ages.ts`) | ✅ une ville ruinée se vide, avertit son maire, puis s’éteint (vérifié sur trois graines, en 45 à 50 jours) ; ses murs deviennent des ruines, la région continue de grandir et des colons peuvent la refonder. Une ville seulement brûlée se relève | 6 |
| 57 | Image aussi belle que Citystate Metropolis | Lumière plate, une seule teinte d’herbe, toits vides | ✅ soleil chaud et ombres bleues, prairies nuancées, couleurs moins criardes, toits équipés, aux trois niveaux et sans perte d’images par seconde | 1 et 2 |
| 58 | Démolition à l'explosif, avec animation et curieux | `crumble.ts` anime déjà les effondrements. **Fait** : fiche d’un grand bâtiment → « Démolition à l’explosif ». Annonce la veille, habitants relogés, rue barrée, vrais curieux derrière les barrières, tir à 10 h, poussière et vitres chez les voisins, tir raté une fois sur 25 (`sim/onlookers.ts`) | ✅ | 5 |
| 59 | Parkings des commerces et loisirs à la taille de la clientèle | Nombre de places fixe par modèle | ✅ places comptées sur le dessin de chaque modèle et vérifiées par un test ; parking souterrain avec rampe visible pour les grands lieux (stade 160 places, centre commercial 120, gare 80, cinéma 40). Toutes les places s’atteignent en voiture, contrôlé sur trois villes | 2 |
| 60 | Passer un bâtiment ou une zone à l'étape supérieure à la main, bureaux et commerces compris | « Densifier » pour les maisons | ✅ bouton « Passer à l’étape supérieure » sur la fiche du bâtiment, et outil « Densifier » sur toute une zone, commerces, ateliers et bureaux compris | - |
| 61 | Véhicules d'entreprise selon le métier, trottinettes | Camions seulement | ✅ fourgons d’artisans et de livraison aux couleurs de l’entreprise ; trottinettes électriques conduites debout | 5 |
| 62 | Camions qui livrent les ressources aux centrales | Usines seulement | ✅ le charbon arrive par camion (mine, port, gare ou route), se stocke dans la centrale et brûle ; coupée du monde, elle tient quelques jours puis s’éteint | 5 |
| 63 | Animaux dérangés par les éoliennes | Bruit et gêne pour les habitants | ✅ la faune s’éloigne des éoliennes, les pales tuent des oiseaux les jours de vent ; la fiche dit combien vivent à portée | 6 |
| 64 | Matériaux nouveaux avec les savoirs, régression possible après une guerre | Savoirs et chute d'âge existent | ✅ bois lamellé, verre solaire, façades vivantes, céramique auto-réparante, puis sans fin : visibles sur les murs, avec leur solidité et leur consommation. Une ville en guerre ou coupée du monde, sans atelier, retombe à la pierre ou aux planches et à la tôle : étages limités, réparations rafistolées qui se voient. Sans école debout, elle oublie ses découvertes une à une, sauf l’atome. Tout revient avec la paix, les ateliers et les écoles | 7 |
| 65 | Au retour en ×1, savoir pourquoi le temps a ralenti | Bandeau | ✅ le bandeau dit pourquoi le temps a ralenti, ce qui se joue, et ouvre directement le bon panneau | 3 |
| 66 | Première prison jamais payée, commissariat détruit non rebâti | Un maire voisin payait un cinéma pendant que la ville se vidait | ✅ le premier commissariat et la première prison passent avant les loisirs et sont payés avec l'eau et le courant | - |
| 67 | Pinceau de terrain lent sur un ordinateur lent | Un coup par image dessinée | ✅ calé sur le temps réel | - |
| 68 | Voitures garées à travers une haie ou un mur (trouvé par nos contrôles) | Le chemin vers une place était vérifié pour un point, pas pour une carrosserie qui tourne ; certains murs étaient relevés sur toute la largeur d’une parcelle | ✅ chaque place est essayée sur plan avec la voiture entière, dans les deux sens : 1 à 3 parcelles en défaut sur 700 au lieu de 70. Poteaux et bornes compris, murs fantômes supprimés | 2 |
| 69 | Ronds de pluie d’un mètre cinquante, même sur l’herbe (vu en photo) | Taille fixe, partout | ✅ quelques centimètres, sur la chaussée et l’eau seulement | 2 |
| 70 | Le serveur gèle 30 secondes (trouvé par nos simulations de 50 ans) | Un ruisseau bouché cherchait un nouveau lit : à cause d’un arrondi, le même chemin paraissait sans cesse meilleur que lui-même et la recherche recommençait, 4,2 millions de cases au lieu de 4 163 | ✅ 30,7 s ramenées à 0,2 s sur la même sauvegarde ; un test l’empêche de revenir ; les cartes générées sont identiques sur 12 graines | - |
| 71 | Au bout de dix ans, plus aucun maire n’est réélu et la moitié des habitants sont endettés (trouvé par nos simulations de 50 ans) | Les loyers triplaient sans regarder les salaires ; la rumeur publique n’était pas rapportée à la taille de la ville ; les maires oubliaient leurs promesses | ✅ les loyers s’arrêtent à ce que les gens gagnent, les gros bénéfices se partagent avec les employés, un maire tient sa promesse d’impôts et construit d’abord ce qu’il a promis | 6 |
| 72 | Le serveur gèle jusqu’à 52 secondes dans une grande région (trouvé par nos simulations de 50 ans) | Une ligne de train pour chaque paire de gares : 193 lignes pour 17 gares, à placer toutes dans le même horaire | ✅ un vrai réseau : chaque gare reliée à ses voisines, une ligne directe par paire de villes, une sortie par ville ; 27 lignes, horaire calculé en 0,3 s | - |
| 73 | Une région de trente ans ne finissait jamais de se charger (trouvé par nos essais) | Quatre gigaoctets de dessins et six millions de triangles de murs de soutènement | ✅ dessins faits sur les autres cœurs et compactés (`view/workshop.ts`, `view/snug.ts`) : 17,5 s |
| 74 | Le jeu se figeait 25 s en descendant dans la rue, 7 s à chaque chantier de voirie (trouvé par nos essais) | Les passants de toute la région calculés à chaque image, les rues redessinées en une fois | ✅ seuls ceux qu’on peut voir ; rues refaites par morceaux |
| 75 | La guerre arrêtait le serveur (trouvé par nos essais) | Les batailles imaginées coûtaient 760 ms toutes les 18 s ; le rattrapage au démarrage durait 143 s | ✅ environ 80 ms ; rattrapage de 35 à 45 s, jamais plus de 3 minutes |
| 76 | La carte d’une ville de 20 000 habitants saccadait (8 à 13 images par seconde) (trouvé par nos essais) | Tout le monde était calculé et dessiné à chaque image | ✅ 24 à 30 en Faible, environ 20 en Ultra, sur une Quadro P1000 |
| 77 | Des rues à 948 % de leur capacité (trouvé par nos essais) | La capacité d’une rue ne tenait pas compte de l’étalement des horaires d’une grande ville | ✅ capacité liée à la population ; certaines avenues restent saturées et demandent une vraie décision |
| 78 | Façades léopard, roses ou en camouflage (trouvé par nos essais) | Un mur végétal teinté par la couleur de l’époque, à taches jaunes et bords nets, posé jusque sur les cheminées | ✅ jardins verticaux en rubans, entre des bandes de mur clair ; jamais sur un conduit |
| 79 | Maison ou annexe dans la piscine, gens debout sur l’eau, eau grise comme du béton (trouvé par nos essais) | La piscine n’était qu’un dessin au sol | ✅ un vrai creux : on marche autour, les soldats y pataugent ; eau avec reflets et fond visible |
| 80 | Centrale à charbon, plateforme pétrolière et station d’épuration grossières (trouvé par nos essais) | Modèles anciens | ✅ refaites au niveau des autres |
| 81 | Pieds enfoncés de 8 à 28 cm, troncs de bouleau métalliques (trouvé par nos essais) | Sol lu sans les marches ; matière réservée au métal | ✅ corrigé |
| 82 | Vu de haut, une personne traversait un véhicule garé ou l’angle d’un mur (trouvé par nos essais) | Une optimisation récente la faisait avancer sans regarder | ✅ elle vérifie toujours la place ; parcours `solide` réussi trois fois de suite |
| 83 | Trois chars ou quinze soldats au même endroit dans une caserne (trouvé par nos essais) | La place venait du numéro de l’unité, à huit près | ✅ une place chacun (`berths.test.ts`) |
| 84 | Un hélicoptère posé sur une statue ou dans un immeuble, des sapeurs dans leur camion (trouvé par nos essais) | Rien ne regardait ce qu’il y avait dessous | ✅ il reste en vol au-dessus des toits et des statues ; les sapeurs se tiennent autour du camion |
| 85 | Une décision sans urgence cachait la tornade (trouvé par nos essais) | Toute décision s’ouvrait au milieu de l’écran | ✅ pendant une catastrophe, elle attend sous forme de pastille |
| 86 | À pied, Faible, Moyen et Ultra donnaient la même image (trouvé par nos essais) | Seule la carte graphique était regardée | ✅ le choix du joueur fixe un maximum. ✅ Vitesse : voir la ligne 94 |
| 87 | Presque personne n’était propriétaire (trouvé par nos essais) | Il fallait payer comptant une maison entière | ✅ achat de son appartement, à crédit si l’on travaille ; revente, héritage, indemnité. De 5–8 % à 12–19 % de propriétaires en huit ans |
| 88 | Revoir l’histoire de sa ville (idée) (trouvé par nos essais) | Rien ne le permettait | ✅ film de la ville qui grandit, dans les chroniques |
| 89 | Champs toujours mûrs, été comme hiver (trouvé par nos essais) | Une seule couleur toute l’année | ✅ pousses en hiver, vert au printemps, blé doré en été, chaume en automne |
| 90 | Puits de mine et torche de raffinerie grossiers (trouvé par nos essais) | Modèles anciens | ✅ chevalement en treillis, bâtiment du puits en brique, torche avec son pylône et sa flamme |
| 91 | Les murets de sacs de sable disparaissaient au redémarrage, et les autres joueurs ne les voyaient pas (trouvé par nos essais) | Gardés en mémoire seulement | ✅ sauvegardés, visibles de tous, retirés par la ville vingt jours après la paix |
| 92 | L’alerte disait « demain » pour une catastrophe qui arrivait deux heures plus tard (trouvé par nos essais) | Le délai était arrondi au jour | ✅ « dans les prochaines heures » |
| 93 | Joint d’herbe ou de béton entre deux terrains voisins de services publics (trouvé par nos essais) | Un terrain plus petit que sa parcelle | ✅ les terrains se touchent |
| 94 | À pied en pleine bataille : images qui se figent jusqu’à 3 secondes, et 6 à 9 images par seconde (trouvé par nos essais) | Des programmes de la carte graphique étaient utilisés avant d’être prêts ; rues, ruisseaux et reflets du ciel refaits sans raison ; façades et marches mesurées d’un seul coup | ◐ plus aucun gel de ce genre ; 17 à 23 images par seconde en marchant, au même endroit, pire image sous 0,2 s. Entre 5 et 15 images par seconde pendant les dix premières secondes. L’objectif de 30 n’est pas atteint : le frein est le processeur, pas la carte |
| 95 | Panneaux solaires et gazon sur les conteneurs du port (trouvé par nos essais) | La rénovation écologique équipait tout ce qui est plat | ✅ rien ne se pose plus sur un conteneur |
| 96 | Un immeuble en feu ne montrait ses flammes que derrière lui, et un château d’eau en acier pouvait brûler (trouvé par nos essais) | Flammes posées au milieu du bâtiment | ✅ elles sortent des fenêtres, gagnent de proche en proche puis percent le toit ; l’acier plein d’eau, le béton nu et les terrains de sport ne brûlent plus |
| 97 | Une ville qui perd ses habitants garde jusqu’à la moitié de ses logements vides pendant des décennies (trouvé par nos simulations de 50 ans) | La région est à son plafond d’habitants et rien ne fait rétrécir une ville | ❌ un relogement a été essayé, mesuré puis retiré, faute d’effet net (voir l’étape sur l’équilibre à 50 ans) |
| 98 | Les ruisseaux et les sources clignotent, les phares des voitures aussi | La carte marque les matières transparentes à deux faces comme nouvelles à chaque image ; le jeu les cachait donc une image sur deux, le temps de les préparer : berges, phares, lampes de phare côtier, projecteurs, vitres des salles de sport et des véhicules conduits, peinture fraîche des routes | ✅ 37 objets clignotaient la nuit, plus aucun ; un test l’empêche de revenir |
| 99 | Un soldat changeait de corps à chaque image dans une foule (trouvé en cherchant le point 98) | Le rayon des corps détaillés rétrécissait puis s’élargissait sans arrêt | ✅ le rayon ne bouge plus tant que des places ne se libèrent pas ; testé |
| 100 | À pied, feux stop et clignotants des voitures un peu éloignées qui scintillent (trouvé en cherchant le point 98) | Ces voitures ne sont recalculées qu’une image sur deux ou trois, et leurs lampes n’étaient pas dessinées entre-temps | ✅ les lampes restent allumées ; au même endroit, 0 à 7 extinctions au lieu d’environ 190 |

## Outils : ce qui est décidé

- **Modèles** : par code dans le projet, sans Blender. Les autres logiciels ne servent que pour importer des bibliothèques libres (CC0). Blender sur l'autre PC reste possible par script, mais chaque aller-retour serait manuel : à garder pour ce que le code ne sait pas faire.
- **Docker** : essais dans la WSL Debian, sous le nom `mandat-test`, sans toucher aux autres conteneurs.
