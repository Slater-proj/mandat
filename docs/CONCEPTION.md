# Conception du jeu

## Promesse
Un simulateur de vie de maire posé sur un city-builder. La ville n'est pas un décor : ses habitants décident, et ils votent.

Trois piliers, à utiliser pour trancher tout débat de conception :
1. **Le monde n'attend pas.** Il avance sans joueur, et l'absence a des conséquences.
2. **Chaque habitant est quelqu'un.** On peut cliquer sur n'importe qui et comprendre pourquoi il agit.
3. **Le pouvoir se perd.** Aucune décision ne plaît à tous ; la facilité illégale se paie plus tard.

## Boucles de jeu
- **Minute** : tracer, zoner, répondre à une crise, suivre quelqu'un.
- **Séance** : équilibrer le budget, faire grandir un quartier, gagner un marché régional.
- **Mandat (2 ans, réglable)** : tenir ses promesses, préparer l'élection.
- **Retour** : lire « Pendant votre absence », réparer, ou reconquérir la mairie.

## Temps
| | Valeur |
|---|---|
| 1 tick | 10 minutes de jeu |
| 1 année | 24 jours (12 mois de 2 jours) |
| Joueur présent, ×1 | au choix : temps réel, **1 s = 1 min** (un jour en 24 min), 1 s = 5 min, 1 s = 16 min |
| Vitesses | ×1 à ×16, qui multiplient ce rythme |
| Serveur seul | 1 jour = 2 h : **un mois réel d'absence = 15 ans, soit 3 à 4 élections** |

Le temps ralentit volontairement sans joueur, sinon un mois d'absence ferait passer des siècles.

**Deux horloges.** La mairie avance au rythme ci-dessus : chantiers, impôts, recherche, naissances, élections. Le ciel suit la vraie vie : jour et nuit à l'heure du serveur, averses de quelques heures, éclaircies de plusieurs jours, saison de trois jours. Accélérer la partie n'accélère que la mairie. Les grandes catastrophes échappent à cette règle, sinon on n'en verrait jamais. Tout se règle dans le groupe « Temps » des options du monde.

## Systèmes
**Construire.** Une route neuve arrive avec câbles, eau et gaz, mais chaque réseau se pose, se coupe et se retire seul, y compris hors des routes. Zones, équipements, terrain au pinceau, annulation, plantations, achat de terres neutres ou à une ville voisine amie ou ruinée. Sans liaison au bord de la carte, personne ne vient.

**Habitants.** Six besoins, six traits de caractère, cinq axes d'opinion, famille, amis et rivaux, métier, argent, voiture, passion, courant spirituel, dix souvenirs marquants. Voir [Architecture](ARCHITECTURE.md#cerveau-des-habitants). Les courants spirituels sont fictifs afin de ne caricaturer aucune religion réelle.

**Économie.** Impôts sur le revenu, foncier et entreprises ; dotation ; marchés régionaux. Les charges croissent plus vite que la population : une grande ville est plus dure à tenir. Dette sous -40 000 € : l'État éponge et humilie.

**Politique.** Confiance = humeur + affinité d'idées + services + impôts + souvenirs - usure du pouvoir. Une campagne dure 10 jours. Le vote combine promesses, vécu personnel, confiance dans le sortant, charisme, amitiés et élan de campagne. Un maire déchu peut lancer une **pétition** : 35 % de signatures provoquent des élections anticipées.

**Bras droit.** Compétence, honnêteté (cachée, révélée par un audit), loyauté, ambition. Il gouverne en l'absence du maire avec les pouvoirs délégués. Négligé et ambitieux, il se présente contre lui.

**Ombre.** La mafia se nourrit de criminalité, de gangs et de compromission. Pacte, détournement, achat de voix : chaque acte ajoute des preuves. À partir de 12 % la presse libre peut ouvrir une enquête ; au-delà de 82 % il vaut destitution.

**Presse.** Un journal dès 25 habitants, une radio à 260, une télévision à 620. Chaque titre a un propriétaire (la rédaction, la mairie ou un magnat), une ligne, un public et une crédibilité. Il influence ceux qui le croient, et perd cette crédibilité quand ce qu'il raconte s'éloigne trop de ce que les gens vivent. Le maire peut parler, acheter de la publicité, faire taire, détourner l'attention, racheter ou rendre sa liberté à un titre : chaque geste a un prix, immédiat ou plus tard. Les scandales ne tombent plus du ciel : il faut des preuves, un titre libre et une enquête qui aboutit.

**Syndicats.** Trois, inventés : le Cercle du Comptoir (patrons), Les Bras Croisés (ouvriers, employés), Service d'Abord (agents de la ville). Une revendication naît d'un fait, et y répondre change vraiment la loi, l'impôt ou les salaires. Ce qui plaît à l'un coûte souvent à l'autre. Un jour de grève, les cortèges sont faits d'habitants qui ne sont pas à leur poste : production, ventes et services baissent d'autant. La taille du cortège suit celle de la ville (jusqu'à trois habitants sur dix, 900 au plus).

**Émeutes.** Un cortège ignoré, ou dispersé trop fort, s'échauffe. À l'émeute, deux camps se font face dans une rue : barricades, pierres, voitures brûlées d'un côté ; boucliers, gaz et canon à eau de l'autre. Blessés, arrestations et dégâts sont ceux de vrais habitants et de vrais commerces, et la rue est fermée à la circulation.

**Immeubles occupés.** Un immeuble vide attire ceux qui n'ont plus de toit. Tolérer, signer un bail précaire, reloger ou évacuer : quatre réponses, quatre suites.

**Gangs.** Des jeunes peu scrupuleux et agressifs, surtout sans emploi, dans des rues peu surveillées ; avoir un ami dans la bande triple le risque. Deux bandes suffisent pour une rixe. Leviers : emploi, école, médiateurs, police, prison.

**Nature.** Saisons, onze ciels et leurs prévisions, tempêtes, crues près de l'eau. Un feu dure tant qu'il a du bois sec et du vent ; il chasse les bêtes, tue les plus lentes, et la forêt repousse en quelques années.

**Vie sauvage.** Quatorze espèces naissent à leur saison, grandissent, vieillissent et meurent de faim, de froid, de maladie, d'un prédateur, d'un fusil ou d'une voiture. L'herbe pousse au printemps et s'épuise sous trop de dents. Les bêtes les moins craintives s'approchent des poubelles ; là où l'on chasse, les prudentes l'emportent. Oies l'hiver, cigognes l'été, saumons à l'automne : un barrage fermé, une rivière sale ou un pré bétonné les font disparaître. Une espèce perdue peut revenir si le milieu guérit.

**Démographie.** Neuf mois séparent l'envie d'un enfant de sa naissance. On quitte une ville pour une raison précise, vers celle qui offre ce qui manque. De temps en temps, un événement lointain jette des familles sur les routes.

**Environnement.** Usines, centrales, chauffage, circulation et décharges polluent l'air, et le vent choisit qui respire. Sans épuration, la rivière se salit : moins de poisson, plus de malades. Leviers : gaz, biogaz, barrage, éoliennes, transports, circulation alternée, primes aux chaudières.

**Transports.** Un dépôt ouvre des lignes de bus. Une gare reliée par des rails à une autre ville, ou au bord de la carte, reçoit voyageurs et marchandises. Ports et aéroports suivent la même règle. Tempête, brouillard et guerre arrêtent les lignes concernées. La région paie une part du premier équipement de chaque sorte.

**Urbanisme.** Style, hauteur et verdure sont un choix politique. Chaque bâtiment est dessiné une fois, selon ces règles, sa décennie, sa graine et ses voisins : le changement se voit au fil des chantiers.

**Recherche et mémoire.** Une ville finance des technologies et tire des leçons de ce qu'elle a vécu. Ses annales restent consultables.

**Guerre.** Une guerre a un but, une fatigue et un coût. Unités recrutées dans des bases, volontaires levés, combats sur la carte, cratères, sirènes, abris. Une mairie encerclée quatre jours tombe. On peut toujours demander la paix.

**Traversée du désert.** Un maire battu ou destitué choisit une activité et une ville. Son implantation monte lentement ; il faut 25 sur 100 pour être candidat, 45 pour une pétition, et une destitution rend inéligible un temps. Il peut accélérer jusqu'à la prochaine campagne : le monde est vraiment simulé, pas résumé.

**Rumeurs.** Dix histoires possibles, quatre versions de plus en plus folles. Elles naissent d'un mécontent ou d'un vrai secret, circulent entre amis, collègues et voisins, et pèsent sur la confiance, l'humeur et le vote. Cinq réponses : démentir, publier des preuves (impossible si c'est vrai), chercher la source, en rire, avouer.

**Conseil municipal.** Dès 90 habitants, 7, 11 ou 15 élus. Ils votent les ordonnances et tout impôt au-delà de 10 %. Trois entretiens par jour, un cadeau possible mais compromettant, un passage en force tous les 18 jours qui coûte de la confiance.

**Débat.** Trois questions d'habitants, une réponse libre à chacune. Le jeu montre avant l'envoi ce que les électeurs comprendront. Répondre à côté, se répéter ou contredire son programme se paie.

**Histoire.** « Les cendres de Vauclair » : une lettre sous la porte, un incendie que l'on vous a caché. Sept chapitres, chacun lié à un vrai état de la ville. Les choix donnent des preuves ou de l'argent, et mènent à quatre fins.

**Défis et ambitions.** Un défi impose un départ ou une contrainte et un temps limité, compté seulement quand le joueur est là. Les ambitions se gagnent dans n'importe quelle partie et débloquent les monuments.

**Merveilles.** Trente-deux monuments et gratte-ciel mythiques. Il n'y en a qu'un de chaque sur la carte : dès qu'une ville le bâtit, ou commence à le payer, les autres y renoncent. C'est un rêve, pas un placement : il faut plus de cent jours de visites pour rembourser la plus populaire. Une seule en chantier à la fois. La cinquième d'une même ville attire deux fois moins que la première. Démolie ou détruite, elle redevient à prendre. Les maires PNJ n'en veulent que riches, sans dettes, au-delà de 320 habitants, et une par ville.

**Villes voisines.** Trois maires PNJ avec leurs convictions. Ils appliquent les mêmes règles que le joueur, lui disputent marchés, familles et terres.

**Âges et époques.** Sept âges, du hameau (moins de 100 habitants) à la mégalopole (1 500), qui demandent des habitants et des savoirs. Une ville qui se vide perd son rang. La région traverse des époques : aube, essor, âge d'or, rivalités, guerre, guerre froide, cendres, renaissance, étoiles. La mémoire de la guerre retient les maires ; quand les témoins meurent, elle redevient possible.

**Espace.** Un centre spatial, dix missions, dans l'ordre d'un vrai programme : essais d'un moteur sur son banc, fusée d'essai, petit lanceur, lanceur de 70 m dont le premier étage revient sur ses pieds, puis le géant de 121 m. Sa tour rattrape le premier étage ; le vaisseau, lui, revient quelques jours plus tard. On lance l'étape suivante en cliquant sur le site. L'échec apprend le métier. On peut partager la facture avec un allié. Chaque mission rapporte : alertes météo, commerce, surveillance, minerais.

**Vivre sous les fusées.** Un tir s'entend de loin. Autour du pas de tir, trois cercles, de plus en plus larges avec la taille de la fusée : le grondement qui réveille (jusqu'à 34 cases pour le géant), l'onde de choc qui fend les vitres aux frais de la ville (15), les débris en cas d'explosion (18). La fiche du site compte les logements de chaque cercle avant le tir. Les voisins perdent confiance, écrivent au maire (double vitrage), puis défilent. Trois réglages : tir ordinaire, périmètre évacué (personne n'est blessé), mur d'eau et talus (un tiers de bruit en moins). Une explosion reste rare, mais elle éventre, brûle, blesse, puis ferme le site le temps de l'enquête. Les tirs partent à 15 h, jamais sous l'orage. Les maires autonomes cherchent un terrain sans voisins.

**Atome.** Une ogive retient l'adversaire. La tirer vide une ville, empoisonne la terre, assombrit le ciel de tous et met son auteur au ban.

**Emprunts.** Une note de crédit de A à E, expliquée ligne par ligne, fixe le taux et le plafond. Quatre prêteurs : la banque, les habitants, une ville amie, la mafia. Une échéance manquée se paie, six de suite ferment les portes des banques.

**Lignes.** Le joueur pose les arrêts, le tracé suit les rues. Un tramway coûte plus cher qu'un bus et transporte trois fois plus. Personne ne monte dans une ligne qui ne relie pas les logements aux emplois.

**Quartiers.** Huit au plus, peints sur la carte, quatre règles chacun parmi neuf. Une règle n'agit que là, et ce sont ses habitants qui la jugent.

**Cap des maires.** Tous les deux ans, chaque maire PNJ choisit une direction selon sa ville et ses convictions, et l'annonce.

**Sous-sol.** Huit richesses cachées, placées au hasard : une ville peut naître sur l'or, une autre sur rien. On prospecte, on creuse à terre, on pose des plateformes en mer. Un gisement s'épuise.

**Industrie.** Fer et charbon font l'acier, le pétrole fait le carburant, le cuivre, l'or et le cobalt font l'électronique, l'acier et l'électronique font les voitures et les armes. Chaque étape rapporte plus que la précédente, pollue, et demande des bras. La mairie exploite elle-même, ou concède à une entreprise et touche un loyer et des taxes.

**Commerce.** Les prix mondiaux bougent chaque jour. Pour chaque ressource : vendre le surplus, garder ou tout vendre. Contrats longs avec l'étranger, échanges entre villes, droits de douane, bourse. Vendre des armes rapporte et se sait.

**Au-delà de la carte.** Quatre puissances achètent, vendent, et parfois exigent. On paie, on négocie ou on refuse ; refuser vaut un blocus et des missiles pendant quelques jours, que défenses, abris et alliés adoucissent.

**La région.** Aucune carte ne ressemble à une autre, mais toutes obéissent aux mêmes lois : la montagne donne les sources et les métaux, la plaine les cultures et le pétrole, la mer le poisson et le commerce. Chaque animal garde son altitude. Les reliefs laissent toujours assez de plat pour quatre villes.

**Bâtiments qui évoluent.** Chaque bâtiment s'use, s'entretient, s'agrandit et se modernise. Un logement ou un commerce monte de lui-même quand le quartier plaît (services, terrain, calme, air propre), et s'abîme sinon. Le maire agrandit, modernise ou répare ses équipements depuis leur fiche. La mairie se dessine : six formes, murs, toit, parvis.

**Recherche sans fin.** Après l'arbre de départ, trois portes s'ouvrent à chaque découverte, dans des domaines tirés au sort. Chaque pas rend un domaine vraiment meilleur et fait avancer l'époque : façades, équipements et véhicules changent d'allure.

**Nuisances.** Déchetterie, prison, aéroport, usines, casernes : chacun a son rayon de gêne, montré avant la pose. Les riverains protestent, le terrain perd sa valeur, les plus aisés partent.

**Quartiers sociaux.** Le prix du terrain trie la ville : villas près de l'eau et des parcs, immeubles modestes près du bruit, cités délaissées là où la police et l'emploi manquent. Tout peut s'inverser.

**Loisirs.** Bibliothèque, piscine, musée, terrains de sport, parc animalier, fête foraine : chacun attire ceux dont c'est la passion, et les familles le week-end. Musée, parc et fête font aussi venir des visiteurs, selon le temps. Une crèche facilite les naissances, un cimetière adoucit le deuil. Un maire PNJ ne les bâtit qu'avec un excédent, et par versements.

**Plages.** Une plage attire du monde s'il fait beau, si l'eau est propre et si rien de gênant ne la borde.

**Conquête.** Les villes PNJ étendent leur territoire, l'achètent ou se le disputent. La jalousie envers une voisine plus riche pèse dans leurs choix.

**Villages.** À partir de 150 habitants, un maire peut fonder un village sur des terres que personne n'occupe, en montagne comme en campagne : une route qui monte en lacets, une rue, un lieu de culte, une fontaine, une boutique, et des chalets qui se remplissent d'année en année. Il en faut 220 de plus pour chaque village suivant. Un village reste un village : pas d'immeuble, pas de marquage au sol. Les toits de chaume n'existent que là et dans les villes naissantes ; ailleurs, on couvre de tuiles ou d'ardoises. Les maires PNJ en fondent aussi, quand ils ont de quoi.

**Colères du ciel.** Environ une tous les deux ans, jamais la première année : ouragan, tornade, déluge, grand froid, canicule. L'alerte laisse un à trois jours pour abriter, consolider, poser des sacs de sable, ouvrir des salles chauffées ou fraîches. Les habitants se souviennent d'un maire prêt, et de l'autre.

**Manières de gérer.** Sept façons de tenir la caisse, lues dans le caractère et les études d'un maire, jamais tirées au sort : prévoyant, avare, audacieux, dépensier, dépassé, véreux, ordinaire. Chacune passe par de vrais mécanismes : le moment où l'on voit un trou, la réserve gardée, l'envie d'emprunter, les cadeaux avant un vote, ce qui s'évapore. Une dette passe au successeur, et l'État finit par mettre la ville sous tutelle.

**Renaissance.** Quand la dernière ville tombe, un colon arrive quelques jours plus tard. Une cabane, une maison, puis des familles une à une ; à soixante habitants, la cabane devient une mairie. Une partie peut commencer sur une terre vierge, et le défi « Partir de rien » en fait un scénario.

**Circulation.** Le trafic n'est que la somme des trajets réels : travail, école, courses, loisirs, visites. Qui prend sa voiture doit la garer. Sans place, on tourne, on perd du temps, et la fois suivante on pense au bus, au vélo ou à la marche. Leviers : parkings au sol et en ouvrage, lignes, voies plus larges, ronds-points, gare. Les maires PNJ lisent le point noir et choisissent.

**Vieillissement.** Tout s'use, plus vite quand c'est vide. Un logement usé perd de la valeur et finit parfois à l'abandon. Une ruine revient à la vie de quatre façons : son propriétaire, un habitant qui l'achète, un atelier transformé en lofts, ou la mairie qui paie (le logement devient alors social). Plus la ruine est ancienne, plus c'est long et cher.

**Couleurs.** Un quartier tire sa gamme parmi celles de son style : pierre blonde, brique jaune, bois rouge, façades de port. Ses bâtiments la partagent, chacun avec sa nuance. Rien n'est uniforme, rien ne jure.

**Béton.** Routes et toits scellent le sol. L'eau monte plus vite, la chaleur reste, rien ne repousse. Une ville peut couvrir la carte entière ; elle n'aura presque plus rien de vivant.

**Campagnes.** L'or noir, l'empire, la ville-monde, les colères du ciel : quatre campagnes en actes, à choisir, ou le bac à sable. Quand tout est fini, un nouvel horizon s'ouvre, puis un autre.

**Impôts.** Le rendement monte jusque vers 20 %, puis la fraude, les départs et la colère le font baisser.

## Interface
Identité : la plaque de rue émaillée (bleu, blanc, jaune de signalisation). Carte plein écran, une barre d'outils, un panneau à la fois. Sur téléphone : panneau en bas, un doigt trace, deux doigts déplacent et zooment. Au-delà de ×4, la lumière se fige pour éviter l'effet stroboscope.

## Références
| Référence | Ce qu'on en retient |
|---|---|
| SimCity 4, Cities: Skylines | zones, demande, couverture des services, calques, bâtiments qui montent avec le terrain et les services, nuisances, bretelles |
| Command & Conquer : Alerte rouge 2 | bases, files de production, unités qui se contrent, généraux |
| Civilization, Stellaris | âges, course à l'espace, dissuasion, recherche répétable quand l'arbre est fini, mais dont chaque pas se voit |
| OpenTTD | voie simple, boucle avec gare, quais au niveau des rails |
| Tropico, Democracy | opinions, factions, élections, corruption |
| Les Sims | besoins et choix par utilité |
| Dwarf Fortress, RimWorld | histoires nées de la simulation, souvenirs |
| [Micropolis](https://github.com/SimHacker/micropolis), [Cytopia](https://github.com/CytopiaTeam/Cytopia), [Citybound](https://github.com/iloseall/citybound) | projets libres à lire ; licences GPL/AGPL, **aucun code repris** |
| [AI Town](https://github.com/a16z-infra/ai-town) (MIT) | mémoire et dialogues par LLM, piste de la phase 5 |

## Journal d'équilibrage
- Reprise : une ville qui adoptait la règle d'or devait garder deux jours de dépenses, 36 000 € à 1 100 habitants, et ne bâtissait plus rien : un seul commissariat pour 2 000 habitants, délinquance à 74. Services et sécurité échappent désormais à la règle, comme l'eau et l'énergie. Délinquance : 29.
- Reprise : un chantier de pompage interdisait la centrale, et une ville montait à 22 éoliennes. Il ne compte plus comme une centrale : 13 au plus sur la même graine.
- Reprise : un maire sans parcelle libre rachète une petite maison pour un service qui manque, au même prix et avec la même colère qu'un joueur.
- Reprise : le plafond passe de 5 000 à 20 000 habitants en taille normale (60 000 au plus). Une région atteint 12 000 à 15 000 habitants vers l'an 15. Les grandes villes mènent plusieurs chantiers de front et agrandissent leur prison quand elle déborde.
- Reprise : une partie relue divergeait de l'originale, parce que les bus étaient retracés selon les bouchons du jour et la plage choisie de nouveau à midi. Les deux sont sauvegardés ; quatre graines rejouées jour après jour ne montrent plus aucun écart.
- Reprise : une canicule pouvait finir en neige dans l'heure. Elle passe désormais par l'orage, la pluie ou le beau temps.
- Reprise : dès l'an 7, la région butait sur 3 000 habitants et une ville ne grandissait plus qu'en vidant sa voisine. Le plafond suit la carte (5 000 en taille normale). Sur la graine 42 à l'an 7, les trois villes passent de 311, 219 et 2 371 habitants à 1 267, 1 399 et 2 212.
- Reprise : il manquait 40 unités d'eau à une ville pendant plus d'un an, donc rien n'ouvrait, et son maire payait un port et une bibliothèque. L'eau et le courant passent avant tout chantier, et une pénurie de moins de 15 % ralentit les chantiers au lieu de les arrêter.
- Reprise : l'administration coûtait au carré de la population, 57 % des dépenses à 2 400 habitants. Au-delà de 900 habitants, chaque nouvel arrivant coûte désormais le même prix.
- Reprise : des villes mûres restaient faites de pavillons. Dès 420 habitants, les promoteurs remplacent de petites maisons par un immeuble, si les familles peuvent être relogées.
- v1.4 : un tiers des grands chantiers finissait remboursé, parce qu'une maison ou une rue prenait leur terrain. Il est désormais réservé jusqu'au bout.
- v1.4 : une nuit sèche pouvait effacer une ville. Des renforts de la région arrivent cinq heures après l'alerte.
- v1.4 : la réserve gardée pour un grand projet bloquait les achats urgents, et des villes se croyaient sans terrain. Les deux caisses sont séparées.
- v1.4 : la plupart des ports ne pouvaient ouvrir aucune ligne, faute de chercher l'eau autour de leur vraie emprise.
- v1.4 : les ruines, presque toutes des ateliers, ne trouvaient jamais preneur. Elles deviennent des lofts, au rythme de 4 % par jour si la ville manque de logements : sur neuf ans, 12 reprises pour 46 abandons.
- v1.2 : les voies des villes PNJ s'arrêtaient au coin de leur gare. Elles longent maintenant tout le quai, la courbe vient après, et une seconde ligne part du même quai. Les anciennes parties se corrigent seules.
- v1.2 : les maires PNJ bâtissaient stade et prison avant l'université. Elle passe devant : de 3 à 5 découvertes ou plus en cinq ans.
- v1.2 : un maire PNJ sans argent coupait le budget de sa police, la mafia prenait la ville (crime à 88 sur 100) et il ne réagissait jamais. Il finance désormais sa police avant d'épargner, puis lance une descente.
- v1.2 : les villes PNJ stagnaient. Armées nulles, recherche nulle, aucune raison de s'étendre. En 200 jours et sur trois graines, les terres revendiquées passent de 900 à environ 2 600 cases.
- v1.1 : le trou d'une pelleteuse devenait un entonnoir lisse, parce que toute paroi fraîche passait pour de la terre remuée. Seule la fine couche de miettes coule désormais, le reste tient puis cède par pans.
- v1.1 : le pied d'appui des marcheurs glissait de 4 à 10 % de leur vitesse. Il est maintenant tenu au sol jusqu'à ce qu'il se lève (1 % au plus en marchant).
- v1.1 : au sol, les collines étaient des pyramides et les soldats semblaient flotter. Le relief est arrondi en prise de main, et la marge des ombres, qui avalait les jambes, est resserrée.
- v1.0 : dans un village sans caserne, un seul feu pouvait raser trente maisons en une nuit. Les voisins font maintenant la chaîne : ils tiennent un ou deux foyers, pas une rue entière. La caserne reste indispensable.
- v1.0 : les maires PNJ connaissaient leurs gisements sans jamais creuser, à cause d'une condition mal imbriquée. Un test vérifie désormais qu'ils ouvrent des mines.
- v1.0 : leurs usines ouvraient avant les centrales, et les éoliennes se multipliaient (jusqu'à 16 par ville). Ils attendent d'avoir du courant.
- v1.0 : un îlot dont le cœur restait vide passait pour de la place libre, et la ville cessait de s'étendre. Sur une graine, elle passe de 59 à 262 habitants au jour 60.
- v0.8 : taxer à 30 % rapportait sept fois plus qu'à 9 % sans presque aucun prix. Au-delà de 12 %, une part n'est plus déclarée, l'humeur baisse et les hauts salaires partent. Sur 40 jours et trois graines, le solde culmine entre 14 et 22 %, et la population grandit le plus entre 8 et 14 %.
- v0.8 : les opinions s'annulaient en trois ans, et tous les maires finissaient centristes. L'autorité va désormais de 13 à 38 selon les villes.
- v0.7 : les maires PNJ plantaient des éoliennes par dizaines faute d'épargner pour mieux. Ils mettent désormais de côté pour les grands équipements.
- v0.6 : le premier conseil approuvait tout. Selon la ville, il accepte désormais 10 à 22 ordonnances sur 23. Une réponse hors sujet en débat donnait 0 % partout : le goût personnel de chaque électeur pèse davantage.
- v0.5 : les chasseurs vidaient la région de ses sangliers. Ils épargnent désormais une espèce tombée sous le tiers de ce que la terre peut nourrir, jusqu'à son retour. Les saumons entraient par des étangs sans issue : chaque banc remonte maintenant vers une vraie frayère.
- v0.4 : une ville pouvait mourir de criminalité sans jamais bâtir de commissariat. Le maire épargnait mal et oubliait le prix du terrain. Il met désormais tout de côté pour un besoin urgent.
- v0.1 : la première version était une utopie (aucun crime, 100 % des voix). Ajouts : usure du pouvoir, sympathies personnelles, chômage de rotation, maladies, charges progressives.
- v0.2 : armées trop dispersées, l'attaquant perdait toujours. Les colonnes avancent au pas du plus lent et visent les canons d'abord. Environ une guerre par décennie.
- v0.1 : aucune rixe sur 15 ans, car toute recrue rejoignait la même bande. Les bandes se multiplient désormais, et la mafia garde une base même sous surveillance.
