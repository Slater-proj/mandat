# MANDAT

**Une ville qui vit, vote et complote, même sans vous.**

![Une ville après quelques années](docs/images/ville.jpg)

Vous fondez une ville : une avenue vers l'extérieur, une éolienne, de l'eau, quelques zones. Les familles arrivent, trouvent un travail, tombent amoureuses, montent un commerce ou rejoignent un gang. Trois villes voisines grandissent en même temps, dirigées par leurs propres maires. Déconnectez-vous : votre bras droit prend le relais. Revenez dans un mois : une quinzaine d'années ont passé, et vous n'êtes peut-être plus maire.

![Une rue et ses habitants](docs/images/rue.jpg)

![La même région en hiver](docs/images/hiver.jpg)

- **Des habitants qui apprennent** : un petit réseau de neurones par ville, entraîné sur le jeu, continue d'apprendre en jouant.
- **Des bâtiments tous différents**, dessinés selon votre règlement d'urbanisme, l'époque et leurs voisins.
- **Quatre façons de jouer** : maire, simple habitant avec un métier et une maison à meubler, observateur, ou mode dieu.
- **Une nature vivante** : neuf essences d'arbres, six espèces animales, quatre saisons, incendies, crues et séismes. La forêt reprend les bâtiments abandonnés.
- **Une vraie économie** : loyers, prix du terrain, classes sociales, matières premières, déchets, accords commerciaux entre villes.
- **Un bureau de maire** : dossiers à trancher, enveloppes à refuser (ou pas), projets financés dans la durée.
- **Des guerres, mais rares** : blindés, aviation, sous-marins, abris. L'intensité se règle, jusqu'à la paix éternelle.
- **Une vie après la défaite** : un métier, une ville où s'implanter, un accéléré jusqu'à la prochaine campagne.

## Démarrer

**Pour jouer (Docker)**

```sh
./serveur.sh start        # ou : docker compose up -d --build
```
Ouvrir `http://localhost:8080`. Depuis un téléphone du même réseau : `http://<adresse-ip-du-serveur>:8080`.

**Pour développer (Node 22 ou plus)**

```sh
npm install
npm run dev               # puis http://localhost:5173
```

## Commandes du serveur

| Commande                                                        | Effet                  |
| --------------------------------------------------------------- | ---------------------- |
| `./serveur.sh start`, `stop`, `restart`, `logs`, `update`       | cycle de vie           |
| `./serveur.sh status`, `players`                                | état du monde, joueurs |
| `./serveur.sh backup`, `backups`, `restore <fichier>`, `export` | sauvegardes            |
| `./serveur.sh ban`, `mute`, `whitelist`, `admin`, `motd`, `log` | gestion des joueurs    |
| `./serveur.sh options`, `option wars 0`                         | réglages du monde      |
| `./serveur.sh skip 24`                                          | avance d'un an         |
| `./serveur.sh event 0 mafia`                                    | déclenche un événement |
| `./serveur.sh help`                                             | toutes les commandes   |

Réglages : copier `.env.example` en `.env`. Détails dans [Exploitation](docs/EXPLOITATION.md).

## Documentation

- [Conception du jeu](docs/CONCEPTION.md) : règles, équilibrage, références
- [Architecture](docs/ARCHITECTURE.md) : choix techniques, cerveau des habitants
- [Feuille de route](docs/FEUILLE_DE_ROUTE.md) : ce qui est fait, ce qui vient
- [Tests](docs/TESTS.md) et [Exploitation](docs/EXPLOITATION.md)

## Continuer avec Claude dans VS Code

Ouvrir le dossier, lancer Claude Code, taper `/etape` pour réaliser la prochaine étape de la feuille de route, ou `/equilibrage` pour analyser l'équilibre. `CLAUDE.md` contient les règles du projet.
