#!/bin/sh
# Installs MANDAT on a Linux with Docker, then starts it. Read it before running it, like any script from the Internet:
#   curl -fsSL https://raw.githubusercontent.com/Slater-proj/mandat/main/installer.sh -o installer.sh
#   sh installer.sh [folder]
set -eu
# In the language of the machine: t "français" "English".
case "${MANDAT_LANG:-${LC_ALL:-${LANG:-}}}" in fr*) FR=1 ;; *) FR='' ;; esac
t() { if [ -n "$FR" ]; then echo "$1"; else echo "$2"; fi; }
REPO=${REPO:-https://github.com/Slater-proj/mandat.git}
DIR=${1:-mandat}

need() { command -v "$1" >/dev/null 2>&1; }
if ! need git; then
  t "Il manque git : sudo apt install git, puis relancer." "git is missing: sudo apt install git, then start again." >&2
  exit 1
fi
if ! need docker || ! docker compose version >/dev/null 2>&1; then
  # Installing Docker changes the whole machine: that stays the owner's decision.
  t "Il manque Docker avec Compose. Suivre https://docs.docker.com/engine/install/ puis relancer." \
    "Docker with Compose is missing. Follow https://docs.docker.com/engine/install/ then start again." >&2
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  t "Docker est installé mais ne répond pas à ce compte. Au choix :" "Docker is installed but does not answer this account. Either:" >&2
  echo "  sudo systemctl start docker" >&2
  echo "  sudo usermod -aG docker $(id -un)   $(t "(puis se reconnecter)" "(then log in again)")" >&2
  exit 1
fi

if [ -d "$DIR/.git" ]; then
  t "MANDAT est déjà dans $DIR : mise à jour." "MANDAT is already in $DIR: updating."
  git -C "$DIR" pull --ff-only
else
  git clone --depth 1 "$REPO" "$DIR"
fi
cd "$DIR"
[ -f .env ] || cp .env.example .env
./serveur.sh start
echo
t "Le premier compte créé dans le jeu devient administrateur." "The first account created in the game becomes administrator."
t "Commandes : cd $DIR && ./serveur.sh aide" "Commands: cd $DIR && ./serveur.sh help"
