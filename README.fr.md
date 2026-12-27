<div align="center">

# MANDAT

**Une ville qui vit, vote et complote, même sans vous.**

[Jouer en cinq minutes](#jouer-en-cinq-minutes) · [Ce qu'on y trouve](#ce-quon-y-trouve) · [Installer un serveur](#installer-un-serveur) · [English](README.md)

![Une ville après quelques années](docs/images/ville.jpg)

</div>

Vous êtes maire d'une petite ville. Des familles arrivent, trouvent un travail, tombent amoureuses, ouvrent un commerce ou rejoignent un gang. Trois autres villes grandissent à côté, chacune avec son maire. Déconnectez-vous : votre bras droit prend le relais et le temps continue. Revenez dans un mois : une quinzaine d'années ont passé, et vous n'êtes peut-être plus en poste.

MANDAT est un simulateur de ville et de politique persistant. Il tourne sur votre ordinateur ou votre serveur, et se joue dans un navigateur, sur PC ou téléphone, seul ou à plusieurs. **En français et en anglais.**

|                                                                                                                                                                                                                                          |                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Une rue et ses habitants](docs/images/rue.jpg)                                                                                                                                                                                         | ![Une rue le soir, devant le cinéma](docs/images/nuit.jpg)                                                                                      |
| **Chaque passant est quelqu'un.** Il a un logement, un métier, des opinions, et un endroit où aller.                                                                                                                                     | **Une seule horloge pour tout.** Le soleil, le travail, les magasins, le coucher et les saisons la suivent.                                     |
| ![Un trou creusé à la pelleteuse](docs/images/chantier.jpg)                                                                                                                                                                              | ![La ville et ses merveilles](docs/images/merveilles.jpg)                                                                                       |
| **Prenez les commandes.** Douze engins avec leurs vrais leviers, dans une terre qui s'éboule : nivelez, enrobez, roulez et tracez votre propre rue, plantez ses poteaux, puis essayez-la à moto. Ce que vous creusez reste sur la carte. | **Laissez une trace.** Trente-deux merveilles, une seule de chaque par carte, et des voisins qui les veulent aussi.                             |
| ![Un village de montagne](docs/images/village.jpg)                                                                                                                                                                                       | ![Une route qui grimpe en montagne](docs/images/route.jpg)                                                                                      |
| **Prenez de la hauteur.** Des villages dans les collines, des chalets au bord de l'eau, des ruisseaux qui se rejoignent en rivières, de grandes chutes et leur belvédère, des sentiers balisés.                                                                                                     | **Construisez comme en vrai.** Les routes de montagne serpentent pour garder une vraie pente, et passent les ruisseaux sur des ponts de pierre. |

## Jouer en cinq minutes

**Windows, sans Docker**

1. Installer [Node.js](https://nodejs.org), version LTS (22 ou plus).
2. Sur cette page : bouton vert **Code**, **Download ZIP**, puis extraire le dossier.
3. Double-cliquer sur `mandat.bat`. Le premier lancement prend une minute ou deux, puis le navigateur s'ouvre seul.

**macOS et Linux, sans Docker** (Node.js 22 ou plus)

```sh
git clone https://github.com/Slater-proj/mandat.git && cd mandat
npm run jouer
```

**Tout ordinateur avec Docker** (Docker Desktop sous Windows et macOS, Docker Engine sous Linux)

```sh
git clone https://github.com/Slater-proj/mandat.git && cd mandat
docker compose up -d --build
```

Ou sans rien télécharger d'autre, avec l'image toute prête :

```sh
docker run -d --name mandat --restart unless-stopped -p 8080:8080 -v mandat_monde:/data ghcr.io/slater-proj/mandat:latest
```

Ouvrir ensuite `http://localhost:8080`. Depuis un téléphone du même réseau : `http://<adresse de l'ordinateur>:8080`.

Le premier compte créé devient administrateur. Le jeu prend la langue de votre navigateur ; elle se change dans **Réglages**.

## Ce qu'on y trouve

**Une ville de vraies personnes**

- Jusqu'à 3 000 habitants avec une famille, un métier et ses horaires, des besoins, des souvenirs et des convictions. Ils promènent le chien le soir, font leurs courses avant la fermeture, et sortent le week-end : cinéma, bowling, football, piscine.
- Chaque voiture transporte quelqu'un et doit se garer. Feux, stops, ronds-points, bus, tramways, métro, trains.
- Les bâtiments montent étage par étage, avec leur équipe, leur grue et leurs livraisons. Ils s'usent, se rénovent, se classent, sont squattés, ou repris par la forêt.
- Un laboratoire en cinq branches : 28 découvertes qui changent chacune la ville, puis une recherche sans fin.

**Une politique qui a des conséquences**

- Des élections, un conseil municipal, des débats où l'on répond avec ses propres mots, une charte à modifier. De la démocratie libérale à la dictature, selon ce que vous faites.
- Des syndicats, des grèves, des cortèges et des émeutes, faits de vrais citoyens qui manquent au travail ce jour-là.
- Des journaux, des radios et des télévisions : libres, municipaux, ou aux mains d'un magnat. Une enquête peut vous faire tomber.
- Des maires prévoyants, avares, dépensiers, dépassés ou véreux, dont les dettes passent au suivant.

**Une économie qui se tient**

- Charbon, fer, cuivre, or, pétrole ou uranium placés au hasard. Mines, usines, cours mondiaux, contrats avec l'étranger, douanes, emprunts.
- Les loyers, le prix du terrain et les classes sociales dessinent les quartiers : villas, lotissements, affaires, cités délaissées.
- Un programme spatial, des essais de moteur au sol jusqu'à une fusée géante dont le premier étage revient à sa tour. Les voisins l'entendront, et elle peut exploser.
- Essayez une loi ou un impôt sur des copies de votre ville avant de signer.

**Une région vivante**

- Des sources qui se rejoignent en rivières. Une route les franchit sur un pont de pierre ; comblez leur lit, et l'eau monte, forme un lac et trouve un autre chemin.
- De hautes montagnes et leur limite des neiges, où l'on monte en lacets, avec leurs propres villages. Des forêts qui s'étendent, quatorze espèces animales qui naissent, migrent et meurent.
- Des saisons qui glissent de l'une à l'autre, des orages, des crues, des feux qui sautent les rivières et, très rarement, un ouragan.
- Des voisins qui s'étendent, commercent, gardent rancune pendant des années, et parfois partent en guerre.

**Quatre façons de jouer**

- Maire, simple habitant, observateur ou mode dieu. Dans quatre campagnes, une histoire à quatre fins, ou un bac à sable.
- À tout moment : prendre les leviers d'un engin, voir par les yeux d'un habitant, ou mener un soldat.

<details>
<summary><b>Plus d'images</b></summary>

![Une zone industrielle](docs/images/industrie.jpg)
![Une tornade traverse la ville](docs/images/tornade.jpg)
![Un vieux volcan](docs/images/volcan.jpg)
![La même ville sous la neige](docs/images/hiver.jpg)
![Un port en eau profonde](docs/images/port.jpg)
![Un pont de pierre sur un ruisseau](docs/images/pont.jpg)
![Une grande chute](docs/images/chute.jpg)
![Le belvédère et les sentiers balisés](docs/images/sentier.jpg)
![La gare et son aiguillage](docs/images/gare.jpg)
![Un match au stade](docs/images/stade.jpg)
![Le centre spatial, derrière la ville](docs/images/espace.jpg)
![La fusée géante décolle](docs/images/fusee.jpg)
![Seize des trente-deux merveilles](docs/images/merveilles-planche.jpg)
![Un soldat sous vos ordres](docs/images/combat.jpg)
![Un débat électoral](docs/images/debat.jpg)
![Une région de montagnes, vue de très haut](docs/images/region.jpg)

</details>

## Installer un serveur

Un cœur de processeur et 1 à 2 Go de mémoire suffisent, **sans carte graphique** : le serveur calcule la vie des villes, l'appareil de chaque joueur la dessine.

| Où                          | Comment                                                                                                                                                                                                                                                                           |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Linux** (Debian, Ubuntu…) | `curl -fsSL https://raw.githubusercontent.com/Slater-proj/mandat/main/installer.sh -o installer.sh && sh installer.sh`. Il faut git et [Docker](https://docs.docker.com/engine/install/) ; rien d'autre n'est modifié sur la machine.                                             |
| **NAS avec Docker Compose** | Pas essayé sur chaque marque. Copier le projet dans un dossier partagé, puis `docker compose up -d --build` dans ce dossier, en SSH. Pour garder le monde dans un dossier visible : `DATA_PATH=/chemin/du/dossier` dans `.env` ; ce dossier doit appartenir à l'utilisateur 1000. |
| **Windows ou macOS**        | Docker Desktop, puis `docker compose up -d --build`.                                                                                                                                                                                                                              |
| **Sur Internet, en HTTPS**  | `./serveur.sh https ville.exemple.fr` : le certificat s'obtient et se renouvelle seul. Ne pas exposer directement le port 8080.                                                                                                                                                   |

Réglages : copier `.env.example` en `.env`. Le monde est sauvegardé toutes les cinq minutes, avec une copie par jour gardée deux semaines.

| Commande (Linux et macOS)                                       | Effet           |
| --------------------------------------------------------------- | --------------- |
| `./serveur.sh start`, `stop`, `restart`, `logs`, `update`       | cycle de vie    |
| `./serveur.sh check`, `status`, `players`                       | ce qui se passe |
| `./serveur.sh backup`, `backups`, `restore <fichier>`, `export` | sauvegardes     |
| `./serveur.sh ban`, `mute`, `whitelist`, `admin`                | joueurs         |
| `./serveur.sh options`, `option wars 0`                         | règles du monde |
| `./serveur.sh help`                                             | tout le reste   |

Avec `mandat.bat` ou `npm run jouer`, les mêmes commandes se tapent directement dans la fenêtre, sans `./serveur.sh`.

**Facultatif** : un petit modèle de langage chez vous permet aux habitants de répondre librement et conseille les maires. Rien ne sort de votre machine, et le jeu est complet sans lui ([comment](docs/EXPLOITATION.md#conversations-par-un-modèle-local-facultatif)).

## Sur quel appareil jouer ?

Tout navigateur récent. Le jeu mesure votre appareil et choisit un des trois niveaux de graphismes ; vous pouvez le régler dans **Réglages**. Une puce graphique intégrée suffit en général pour la ville ; la vue à la première personne en demande plus.

## Pour développer

```sh
npm install
npm run dev        # http://localhost:5173
npm test
```

TypeScript partout : une simulation pure et déterministe sur le serveur, Three.js et Preact dans le navigateur. Ni moteur de jeu, ni image de bâtiment, ni fichier son : la ville est dessinée et sonorisée par le code. Les personnages, les ciels et les matières viennent de scans sous licence libre ([crédits](packages/client/public/real/CREDITS.md)).

Documentation : [conception du jeu](docs/CONCEPTION.md), [architecture](docs/ARCHITECTURE.md), [feuille de route](docs/FEUILLE_DE_ROUTE.md), [tests](docs/TESTS.md), [exploitation](docs/EXPLOITATION.md). `CLAUDE.md` contient les règles du code.
