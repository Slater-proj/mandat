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

### Suite de la 0.2
- [ ] 0.3a **Apprentissage continu utile**. *Critère : bat le réseau figé sur 8 graines, au-delà de l'incertitude.*
- [ ] 0.3b **Grands équipements** (école, université, prison, port, bases) au même niveau de détail que la caserne ou la clinique.
- [ ] 0.3c **Routes en diagonale et ronds-points**.

## Phase 2 : profondeur de la ville
- [ ] 2.1 **Son** : ambiance par zoom et par heure, météo, notifications ; coupable. *Critère : aucun son avant un geste du joueur.*
- [ ] 2.2 **Lignes de bus et tramway** tracées par le joueur. *Critère : une ligne bien placée réduit le trafic mesuré d'au moins 20 %.*
- [ ] 2.3 **Déchets, cimetière, chauffage d'hiver**. *Critère : négliger les déchets fait baisser l'humeur du quartier.*
- [ ] 2.4 **Quartiers nommés** avec statistiques et ordonnances locales. *Critère : un couvre-feu limité à un quartier n'agit que là.*
- [ ] 2.5 **Emprunts et obligations**. *Critère : un prêt mal remboursé conduit à la tutelle.*
- [ ] 2.6 **Terrain et architecture** : plages, quais, ponts dessinés, trois styles régionaux.

## Phase 3 : vie des habitants
- [ ] 3.1 **Ambitions de vie** (fonder une famille, s'enrichir, gouverner, partir). *Critère : visibles dans la fiche, elles modifient les choix.*
- [ ] 3.2 **Carrières** : promotions, grèves par secteur, création d'usines.
- [ ] 3.3 **Rumeurs** qui circulent d'ami en ami et se déforment. *Critère : une rumeur traverse la ville sans intervention globale.*
- [ ] 3.4 **Arbres généalogiques** et dynasties consultables, archives des morts.
- [ ] 3.5 **Associations et cultes** avec porte-parole, demandes et consignes de vote.

## Phase 4 : pouvoir
- [ ] 4.1 **Conseil municipal** : partis, votes, coalitions. *Critère : une ordonnance impopulaire peut être rejetée.*
- [ ] 4.2 **Enquêtes** : journalistes et juges PNJ qui suivent des pistes concrètes.
- [ ] 4.3 **Guerre des familles** entre mafias de villes différentes, racket cartographié.
- [ ] 4.4 **Diplomatie** : traités, vente d'électricité, fusion de communes, procès de frontière.
- [ ] 4.5 **Vingt crises de plus**, dont certaines en chaîne sur plusieurs années.

## Phase 5 : voix
- [x] 5.1 **Interface LLM facultative**, désactivée par défaut, budget plafonné, jamais dans la boucle de simulation. *Critère : jeu identique sans clé.*
- [x] 5.2 **Parler à un habitant** : il répond selon ses souvenirs et ses opinions réels.
- [ ] 5.3 **Journal local** rédigé chaque mois à partir des événements.
- [ ] 5.4 **Débat électoral** en direct, jugé par les électeurs simulés.

## Phase 6 : ouverture
- [ ] 6.1 **HTTPS et invitations** par lien. *Critère : guide testé de bout en bout sur un Debian neuf.*
- [ ] 6.2 **Plusieurs maires humains** : fondation de nouvelles villes, échanges, messagerie.
- [ ] 6.3 **Notifications** facultatives : crise, élection proche.
- [ ] 6.4 **Simulation dans un thread séparé** et 10 000 habitants. *Critère : tick moyen sous 4 ms.*
- [ ] 6.5 **Traduction** : textes extraits, anglais.
