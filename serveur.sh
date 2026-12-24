#!/bin/sh
# Commandes du serveur MANDAT. Usage : ./serveur.sh <commande>
set -eu
cd "$(dirname "$0")"

admin() { docker compose exec -T mandat mandat "$@"; }
fail() { echo "$*" >&2; exit 1; }

# --- Settings live in .env, one KEY=value per line ---
get() { [ -f .env ] && sed -n "s/^$1=//p" .env | tail -n 1 || true; }
put() {
  [ -f .env ] || cp .env.example .env
  # Through a copy, then written in place: the file keeps its owner and rights (it may hold a key).
  rest=$(grep -v "^$1=" .env || true)
  printf '%s\n%s=%s\n' "$rest" "$1" "$2" > .env
}
port() { p=$(get PORT); echo "${p:-8080}"; }
address() {
  site=$(get DOMAIN)
  case ",$(get COMPOSE_PROFILES)," in
    *,https,*)
      p=$(get HTTPS_PORT)
      if [ "${p:-443}" = 443 ]; then p=''; fi
      echo "https://$site${p:+:$p}"; return ;;
  esac
  echo "http://localhost:$(port)"
  # The address to type on a phone of the same network.
  ip=$(hostname -I 2>/dev/null | cut -d ' ' -f 1 || true)
  if [ -n "$ip" ] && [ "$(get BIND)" != 127.0.0.1 ]; then echo "http://$ip:$(port)   (téléphone ou autre PC du réseau)"; fi
}
answers() { docker compose exec -T mandat node -e "fetch('http://127.0.0.1:8080/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" 2>/dev/null; }
# A server that started is a server that answers: a big world takes a moment to load.
ready() {
  i=0
  until answers; do
    i=$((i + 1))
    if [ "$i" -gt 90 ]; then docker compose logs --tail=20 mandat; fail "Le serveur ne répond pas. Voir ci-dessus, puis ./serveur.sh check"; fi
    sleep 1
  done
  echo "MANDAT est ouvert :"
  address
}

https() {
  case "${1:-}" in
    '' | *[!A-Za-z0-9.-]* | .* | -*) fail "Usage : ./serveur.sh https ville.exemple.fr" ;;
  esac
  put DOMAIN "$1"
  put COMPOSE_PROFILES "$(get COMPOSE_PROFILES | tr ',' '\n' | grep -vx https | grep . | tr '\n' ',' || true)https"
  # Only the proxy talks to the outside from now on, and it tells the real address of visitors.
  put BIND 127.0.0.1
  put TRUST_PROXY 1
  # A proxy that found its port taken would start again without any network: remove it, so that the next try is a clean one.
  if ! docker compose up -d --build; then
    docker compose --profile https rm -sf https
    fail "HTTPS n’a pas démarré, voir ci-dessus. Si un port est déjà pris (sudo ss -ltnp) : libérez-le, ou changez HTTP_PORT et HTTPS_PORT dans .env"
  fi
  ready
  echo "Le nom $1 doit mener à cette machine, ports 80 et 443 ouverts : le certificat arrive alors seul."
  echo "Une fois les comptes créés : ./serveur.sh set REGISTRATION closed"
}
local_only() {
  put COMPOSE_PROFILES "$(get COMPOSE_PROFILES | tr ',' '\n' | grep -vx https | grep . | paste -sd, - || true)"
  put BIND 0.0.0.0
  put TRUST_PROXY 0
  docker compose --profile https rm -sf https
  docker compose up -d
  ready
}
check() {
  bad=0
  say() { if [ "$1" = 0 ]; then echo "  ok   $2"; else echo "  NON  $2 : $3"; bad=1; fi; }
  docker info >/dev/null 2>&1 && r=0 || r=1
  say "$r" "Docker répond" "lancer « sudo systemctl start docker », ou ajouter ce compte au groupe docker"
  docker compose version >/dev/null 2>&1 && r=0 || r=1
  say "$r" "Docker Compose est là" "installer le paquet docker-compose-plugin"
  free=$(df -Pm . | awk 'NR==2 {print $4}')
  [ "$free" -gt 2000 ] && r=0 || r=1
  say "$r" "Place sur le disque ($free Mo)" "il faut environ 2 Go pour construire l’image"
  if [ -r /proc/meminfo ]; then
    mem=$(awk '/MemAvailable/ {print int($2 / 1024)}' /proc/meminfo)
    [ "$mem" -gt 500 ] && r=0 || r=1
    say "$r" "Mémoire disponible ($mem Mo)" "le jeu en demande environ 300 Mo"
  fi
  answers && r=0 || r=1
  say "$r" "Le jeu répond" "./serveur.sh start, puis ./serveur.sh logs"
  [ "$r" = 0 ] && { address; echo; admin status; }
  return $bad
}

case "${1:-aide}" in
  start)     docker compose up -d --build; ready ;;
  stop)      docker compose stop ;;
  restart)   docker compose restart; ready ;;
  logs)      docker compose logs -f --tail=100 ;;
  image)     docker compose pull mandat || fail "Aucune image publiée pour l’instant : ./serveur.sh start la construit ici."; docker compose up -d --no-build; ready ;;
  update)    admin backup || true; git pull --ff-only; docker compose up -d --build; ready ;;
  export)    mkdir -p sauvegardes; docker compose cp mandat:/data/. sauvegardes/; echo "Copié dans ./sauvegardes" ;;
  set)
    [ $# = 3 ] || fail "Usage : ./serveur.sh set <REGLAGE> <valeur>   (liste : .env.example)"
    grep -Eq "^(# )?$2=" .env.example || fail "Réglage inconnu : $2 (liste : .env.example)"
    put "$2" "$3"; docker compose up -d; ready ;;
  https)     https "${2:-}" ;;
  local)     local_only ;;
  check)     check ;;
  aide|help)
    echo "Hôte : start | stop | restart | logs | update | image | export"
    echo "       set <REGLAGE> <valeur>   change un réglage de .env et l’applique"
    echo "       https <domaine>          ouvre le jeu sur Internet, certificat compris"
    echo "       local                    revient au réseau local"
    echo "       check                    dit ce qui va et ce qui ne va pas"
    echo; admin help 2>/dev/null || echo "Démarrez le serveur pour voir les commandes de jeu." ;;
  *)         admin "$@" ;;
esac
