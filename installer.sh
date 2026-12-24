#!/bin/sh
# Installe MANDAT sur un Linux avec Docker, puis le démarre. À relire avant de lancer, comme tout script pris sur Internet :
#   curl -fsSL https://raw.githubusercontent.com/Slater-proj/mandat/main/installer.sh -o installer.sh
#   sh installer.sh [dossier]
set -eu
REPO=${REPO:-https://github.com/Slater-proj/mandat.git}
DIR=${1:-mandat}

need() { command -v "$1" >/dev/null 2>&1; }
if ! need git; then
  echo "Il manque git : sudo apt install git, puis relancer." >&2
  exit 1
fi
if ! need docker || ! docker compose version >/dev/null 2>&1; then
  # Installing Docker changes the whole machine: that stays the owner's decision.
  echo "Il manque Docker avec Compose. Suivre https://docs.docker.com/engine/install/ puis relancer." >&2
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "Docker est installé mais ne répond pas à ce compte. Au choix :" >&2
  echo "  sudo systemctl start docker" >&2
  echo "  sudo usermod -aG docker $(id -un)   (puis se reconnecter)" >&2
  exit 1
fi

if [ -d "$DIR/.git" ]; then
  echo "MANDAT est déjà dans $DIR : mise à jour."
  git -C "$DIR" pull --ff-only
else
  git clone --depth 1 "$REPO" "$DIR"
fi
cd "$DIR"
[ -f .env ] || cp .env.example .env
./serveur.sh start
echo
echo "Le premier compte créé dans le jeu devient administrateur."
echo "Commandes : cd $DIR && ./serveur.sh aide"
