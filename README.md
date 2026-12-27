<div align="center">

# MANDAT

**A city that lives, votes and plots, even without you.**

[Play in five minutes](#play-in-five-minutes) · [What is inside](#what-is-inside) · [Run a server](#run-a-server) · [Français](README.fr.md)

![A town after a few years](docs/images/ville.jpg)

</div>

You are the mayor of a small town. Families move in, find a job, fall in love, open a shop or join a gang. Three other towns grow next to yours, each with its own mayor. Log out: your deputy takes over and time goes on. Come back in a month: about fifteen years have passed, and you may no longer be in office.

MANDAT is a persistent city and politics simulator. It runs on your own computer or server, and is played in a browser, on a PC or a phone, alone or with friends. **In English and in French.**

|                                                                                                                                                                                                                          |                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| ![A street and its people](docs/images/rue.jpg)                                                                                                                                                                          | ![A street at night, outside the cinema](docs/images/nuit.jpg)                                              |
| **Everyone you see is someone.** Each passer-by has a home, a job, opinions, and somewhere to go.                                                                                                                        | **One clock for everything.** The sun, working hours, shops, bedtime and seasons follow it.                 |
| ![A pit dug with the excavator](docs/images/chantier.jpg)                                                                                                                                                                | ![The town and its wonders](docs/images/merveilles.jpg)                                                     |
| **Take the controls.** Twelve machines with their real levers, in earth that slides: grade, pave, roll and mark a street of your own, plant its poles, then try it on the motocross bike. What you dig stays on the map. | **Leave your mark.** Thirty-two wonders, one of each per map, and neighbours who want them too.             |
| ![A village in the mountains](docs/images/village.jpg)                                                                                                                                                                   | ![A road climbing a mountain](docs/images/route.jpg)                                                        |
| **Go up there.** Villages in the hills, waterside chalets, streams that join into rivers, great falls with their lookout, marked trails.                                                                                                                                | **Build like in life.** Mountain roads wind to stay under a real slope, and cross streams on stone bridges. |

## Play in five minutes

**Windows, without Docker**

1. Install [Node.js](https://nodejs.org), LTS version (22 or later).
2. On this page: green **Code** button, **Download ZIP**, then extract it.
3. Double-click `mandat.bat`. The first start takes a minute or two, then the browser opens by itself.

**macOS and Linux, without Docker** (Node.js 22 or later)

```sh
git clone https://github.com/Slater-proj/mandat.git && cd mandat
npm run jouer
```

**Any computer with Docker** (Docker Desktop on Windows and macOS, Docker Engine on Linux)

```sh
git clone https://github.com/Slater-proj/mandat.git && cd mandat
docker compose up -d --build
```

Or with the ready-made image, and nothing else to download:

```sh
docker run -d --name mandat --restart unless-stopped -p 8080:8080 -v mandat_monde:/data ghcr.io/slater-proj/mandat:latest
```

Then open `http://localhost:8080`. From a phone on the same network: `http://<address of the computer>:8080`.

The first account created becomes the administrator. The game takes the language of your browser; you can change it in **Settings**.

## What is inside

**A town of real people**

- Up to 3,000 inhabitants with a family, a trade and its hours, needs, memories and convictions. They walk the dog in the evening, shop before the shutters come down, and go out at weekends: cinema, bowling, football, swimming pool.
- Every car carries somebody and has to park. Traffic lights, stop signs, roundabouts, buses, trams, metro, trains.
- Buildings go up floor by floor with their crew, their crane and their deliveries. They wear out, are renovated, listed, squatted, or taken back by the forest.
- A laboratory in five branches: 28 discoveries that each change the town, then research without end.

**Politics with consequences**

- Elections, a town council, debates you answer in your own words, a charter to amend. From liberal democracy to dictatorship, depending on what you do.
- Unions, strikes, marches and riots made of actual citizens who are missing from work that day.
- Newspapers, radio and television: free, municipal, or owned by a tycoon. An investigation can bring you down.
- Mayors who are far-sighted, stingy, lavish, overwhelmed or crooked, and whose debts go to whoever comes next.

**An economy that holds together**

- Coal, iron, copper, gold, oil or uranium placed at random. Mines, factories, world prices, foreign contracts, customs, loans.
- Rents, land prices and social classes shape the districts: villas, housing estates, business centres, neglected blocks.
- A space programme, from engine tests on the ground to a giant rocket whose booster comes back to its tower. The neighbours will hear it, and it may explode.
- Try a law or a tax on copies of your town before you sign it.

**A region that is alive**

- Springs that join into rivers. A road crosses them on a stone bridge; fill in their bed, and the water rises, forms a lake and finds another way down.
- High mountains with their snow line, reached by switchbacks, with villages of their own. Forests that spread, fourteen animal species that are born, migrate and die.
- Seasons that slide into one another, storms, floods, fires that jump rivers, and, very rarely, a hurricane.
- Neighbours who expand, trade, bear grudges for years, and sometimes go to war.

**Four ways to play**

- Mayor, ordinary citizen, observer or god mode. In four campaigns, in a story with four endings, or in an open sandbox.
- At any time: take the levers of a machine, see through the eyes of an inhabitant, or lead a soldier.

<details>
<summary><b>More pictures</b></summary>

![An industrial area](docs/images/industrie.jpg)
![A tornado crosses the town](docs/images/tornade.jpg)
![An old volcano](docs/images/volcan.jpg)
![The same town under the snow](docs/images/hiver.jpg)
![A harbour in deep water](docs/images/port.jpg)
![A stone bridge over a stream](docs/images/pont.jpg)
![A great fall](docs/images/chute.jpg)
![The falls lookout and its marked trails](docs/images/sentier.jpg)
![The station and its junction](docs/images/gare.jpg)
![A match at the stadium](docs/images/stade.jpg)
![The space centre, behind the town](docs/images/espace.jpg)
![The giant rocket takes off](docs/images/fusee.jpg)
![Sixteen of the thirty-two wonders](docs/images/merveilles-planche.jpg)
![A soldier under your command](docs/images/combat.jpg)
![An election debate](docs/images/debat.jpg)
![A region of mountains, seen from high above](docs/images/region.jpg)

</details>

## Run a server

One processor core and 1 to 2 GB of memory are enough, with **no graphics card**: the server computes the life of the towns, each player's device draws it.

| Where                           | How                                                                                                                                                                                                                                             |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Linux** (Debian, Ubuntu…)     | `curl -fsSL https://raw.githubusercontent.com/Slater-proj/mandat/main/installer.sh -o installer.sh && sh installer.sh`. It needs git and [Docker](https://docs.docker.com/engine/install/), and changes nothing else on the machine.            |
| **NAS with Docker Compose**     | Not tried on every brand. Copy the project to a shared folder, then `docker compose up -d --build` in that folder over SSH. To keep the world in a visible folder: `DATA_PATH=/path/to/folder` in `.env`; that folder must belong to user 1000. |
| **Windows or macOS**            | Docker Desktop, then `docker compose up -d --build`.                                                                                                                                                                                            |
| **On the Internet, with HTTPS** | `./serveur.sh https town.example.com`: the certificate is obtained and renewed alone. Do not expose port 8080 directly.                                                                                                                         |

Settings: copy `.env.example` to `.env`. The world is saved every five minutes, with one copy a day kept for two weeks.

| Command (Linux and macOS)                                    | Effect             |
| ------------------------------------------------------------ | ------------------ |
| `./serveur.sh start`, `stop`, `restart`, `logs`, `update`    | life cycle         |
| `./serveur.sh check`, `status`, `players`                    | what is going on   |
| `./serveur.sh backup`, `backups`, `restore <file>`, `export` | saves              |
| `./serveur.sh ban`, `mute`, `whitelist`, `admin`             | players            |
| `./serveur.sh options`, `option wars 0`                      | rules of the world |
| `./serveur.sh help`                                          | everything else    |

With `mandat.bat` or `npm run jouer`, type the same commands straight into the window, without `./serveur.sh`.

**Optional**: a small language model at home lets the inhabitants answer freely and advises the mayors. Nothing leaves your machine, and the game is complete without it ([how](docs/EXPLOITATION.md#conversations-par-un-modèle-local-facultatif), in French).

## Which computer to play on?

Any recent browser. The game measures your device and picks one of three levels of graphics; you can choose yourself in **Settings**. Integrated graphics are usually enough for the city; the first-person view asks for more.

## For developers

```sh
npm install
npm run dev        # http://localhost:5173
npm test
```

TypeScript throughout: a pure, deterministic simulation on the server, Three.js and Preact in the browser. No game engine, no image of a building, no sound file: the town is drawn and heard by code. The people, skies and materials come from freely licensed scans ([credits](packages/client/public/real/CREDITS.md)).

The detailed documentation is in French: [game design](docs/CONCEPTION.md), [architecture](docs/ARCHITECTURE.md), [roadmap](docs/FEUILLE_DE_ROUTE.md), [tests](docs/TESTS.md), [operation](docs/EXPLOITATION.md). `CLAUDE.md` holds the rules of the code.
