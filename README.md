# MANDAT

**Une ville qui vit, vote et complote, même sans vous.**

![Une ville après quelques années](docs/images/ville.png)

Vous fondez une ville : une avenue vers l'extérieur, une éolienne, de l'eau, quelques zones. Les familles arrivent, trouvent un travail, tombent amoureuses, montent un commerce ou rejoignent un gang. Trois villes voisines grandissent en même temps, dirigées par leurs propres maires. Déconnectez-vous : votre bras droit prend le relais. Revenez dans un mois : une quinzaine d'années ont passé, et vous n'êtes peut-être plus maire.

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
| Commande | Effet |
|---|---|
| `./serveur.sh start`, `stop`, `restart`, `logs`, `update` | cycle de vie |
| `./serveur.sh status`, `players` | état du monde, joueurs |
| `./serveur.sh backup`, `backups`, `restore <fichier>`, `export` | sauvegardes |
| `./serveur.sh skip 24` | avance d'un an |
| `./serveur.sh event 0 mafia` | déclenche un événement |
| `./serveur.sh help` | toutes les commandes |

Réglages : copier `.env.example` en `.env`. Détails dans [Exploitation](docs/EXPLOITATION.md).

## Documentation
- [Conception du jeu](docs/CONCEPTION.md) : règles, équilibrage, références
- [Architecture](docs/ARCHITECTURE.md) : choix techniques, cerveau des habitants
- [Feuille de route](docs/FEUILLE_DE_ROUTE.md) : ce qui est fait, ce qui vient
- [Tests](docs/TESTS.md) et [Exploitation](docs/EXPLOITATION.md)

## Continuer avec Claude dans VS Code
Ouvrir le dossier, lancer Claude Code, taper `/etape` pour réaliser la prochaine étape de la feuille de route, ou `/equilibrage` pour analyser l'équilibre. `CLAUDE.md` contient les règles du projet.
