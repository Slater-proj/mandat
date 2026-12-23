#!/bin/sh
# Commandes du serveur MANDAT. Usage : ./serveur.sh <commande>
set -eu
cd "$(dirname "$0")"
admin() { docker compose exec -T mandat mandat "$@"; }
case "${1:-aide}" in
  start)     docker compose up -d --build; echo "Ouvert sur http://localhost:$(docker compose port mandat 8080 | sed 's/.*://')" ;;
  stop)      docker compose stop ;;
  restart)   docker compose restart ;;
  logs)      docker compose logs -f --tail=100 ;;
  image)     docker compose pull mandat; docker compose up -d --no-build; echo "Image publiée en service" ;;
  update)    admin backup || true; git pull --ff-only; docker compose up -d --build ;;
  export)    mkdir -p sauvegardes; docker compose cp mandat:/data/. sauvegardes/; echo "Copié dans ./sauvegardes" ;;
  aide|help) echo "Hôte : start | stop | restart | logs | update | image | export"; echo; admin help 2>/dev/null || echo "Démarrez le serveur pour voir les commandes de jeu." ;;
  *)         admin "$@" ;;
esac
