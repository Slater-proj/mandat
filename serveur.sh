#!/bin/sh
# Commands of the MANDAT server. Usage: ./serveur.sh <command>
set -eu
# In the language of the machine: t "français" "English".
case "${MANDAT_LANG:-${LC_ALL:-${LANG:-}}}" in fr*) FR=1 ;; *) FR='' ;; esac
t() { if [ -n "$FR" ]; then echo "$1"; else echo "$2"; fi; }
cd "$(dirname "$0")"

admin() { docker compose exec -T mandat mandat "$@"; }
fail() { t "$1" "${2:-$1}" >&2; exit 1; }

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
  if [ -n "$ip" ] && [ "$(get BIND)" != 127.0.0.1 ]; then echo "http://$ip:$(port)   $(t "(téléphone ou autre PC du réseau)" "(phone or another PC on the network)")"; fi
}
answers() { docker compose exec -T mandat node -e "fetch('http://127.0.0.1:8080/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" 2>/dev/null; }
# A server that started is a server that answers: a big world takes a moment to load.
ready() {
  i=0
  until answers; do
    i=$((i + 1))
    if [ "$i" -gt 90 ]; then docker compose logs --tail=20 mandat; fail "Le serveur ne répond pas. Voir ci-dessus, puis ./serveur.sh check" "The server does not answer. See above, then ./serveur.sh check"; fi
    sleep 1
  done
  t "MANDAT est ouvert :" "MANDAT is open:"
  address
}

https() {
  case "${1:-}" in
    '' | *[!A-Za-z0-9.-]* | .* | -*) fail "Usage : ./serveur.sh https ville.exemple.fr" "Usage: ./serveur.sh https city.example.com" ;;
  esac
  put DOMAIN "$1"
  put COMPOSE_PROFILES "$(get COMPOSE_PROFILES | tr ',' '\n' | grep -vx https | grep . | tr '\n' ',' || true)https"
  # Only the proxy talks to the outside from now on, and it tells the real address of visitors.
  put BIND 127.0.0.1
  put TRUST_PROXY 1
  # A proxy that found its port taken would start again without any network: remove it, so that the next try is a clean one.
  if ! docker compose up -d --build; then
    docker compose --profile https rm -sf https
    fail "HTTPS n’a pas démarré, voir ci-dessus. Si un port est déjà pris (sudo ss -ltnp) : libérez-le, ou changez HTTP_PORT et HTTPS_PORT dans .env" \
      "HTTPS did not start, see above. If a port is already taken (sudo ss -ltnp): free it, or change HTTP_PORT and HTTPS_PORT in .env"
  fi
  ready
  t "Le nom $1 doit mener à cette machine, ports 80 et 443 ouverts : le certificat arrive alors seul." \
    "The name $1 must lead to this machine, ports 80 and 443 open: the certificate then comes by itself."
  t "Une fois les comptes créés : ./serveur.sh set REGISTRATION closed" "Once the accounts are created: ./serveur.sh set REGISTRATION closed"
}
local_only() {
  put COMPOSE_PROFILES "$(get COMPOSE_PROFILES | tr ',' '\n' | grep -vx https | grep . | paste -sd, - || true)"
  put BIND 0.0.0.0
  put TRUST_PROXY 0
  docker compose --profile https rm -sf https
  docker compose up -d
  ready
}
# A language model beside the game, on this machine: inhabitants then answer in their own words.
talk() {
  model=${1:-qwen2.5:1.5b}
  list=$(get COMPOSE_PROFILES)
  case ",$list," in *,ia,*) ;; *) put COMPOSE_PROFILES "${list:+$list,}ia" ;; esac
  docker compose up -d ia || fail "Le modèle ne démarre pas." "The model does not start."
  i=0
  until docker compose exec -T ia ollama list >/dev/null 2>&1; do
    i=$((i + 1)); [ "$i" -lt 30 ] || fail "Le modèle ne répond pas : docker logs mandat-ia" "The model does not answer: docker logs mandat-ia"
    sleep 1
  done
  docker compose exec -T ia ollama pull "$model" || fail "Téléchargement impossible : $model" "Could not download $model"
  put LLM_URL http://ia:11434
  put LLM_MODEL "$model"
  docker compose up -d; ready
  t "Les habitants parlent librement, avec $model. Pour arrêter : ./serveur.sh ia non" "The inhabitants talk freely, with $model. To stop: ./serveur.sh ia non"
}
no_talk() {
  put COMPOSE_PROFILES "$(get COMPOSE_PROFILES | tr ',' '\n' | grep -vx ia | grep . | paste -sd, - || true)"
  put LLM_URL ''
  docker compose --profile ia stop ia
  docker compose up -d
  ready
}
check() {
  bad=0
  say() { if [ "$1" = 0 ]; then echo "  ok   $2"; else echo "  $(t NON NO)  $2 : $3"; bad=1; fi; }
  docker info >/dev/null 2>&1 && r=0 || r=1
  say "$r" "$(t "Docker répond" "Docker answers")" \
    "$(t "lancer « sudo systemctl start docker », ou ajouter ce compte au groupe docker" "run 'sudo systemctl start docker', or add this account to the docker group")"
  docker compose version >/dev/null 2>&1 && r=0 || r=1
  say "$r" "$(t "Docker Compose est là" "Docker Compose is there")" "$(t "installer le paquet docker-compose-plugin" "install the package docker-compose-plugin")"
  free=$(df -Pm . | awk 'NR==2 {print $4}')
  [ "$free" -gt 2000 ] && r=0 || r=1
  say "$r" "$(t "Place sur le disque ($free Mo)" "Disk space ($free MB)")" \
    "$(t "il faut environ 2 Go pour construire l’image" "about 2 GB are needed to build the image")"
  if [ -r /proc/meminfo ]; then
    mem=$(awk '/MemAvailable/ {print int($2 / 1024)}' /proc/meminfo)
    [ "$mem" -gt 500 ] && r=0 || r=1
    say "$r" "$(t "Mémoire disponible ($mem Mo)" "Free memory ($mem MB)")" "$(t "le jeu en demande environ 300 Mo" "the game needs about 300 MB")"
  fi
  answers && r=0 || r=1
  say "$r" "$(t "Le jeu répond" "The game answers")" "$(t "./serveur.sh start, puis ./serveur.sh logs" "./serveur.sh start, then ./serveur.sh logs")"
  [ "$r" = 0 ] && { address; echo; admin status; }
  return $bad
}

case "${1:-aide}" in
  start)     docker compose up -d --build; ready ;;
  stop)      docker compose stop ;;
  restart)   docker compose restart; ready ;;
  logs)      docker compose logs -f --tail=100 ;;
  image)     docker compose pull mandat || fail "Aucune image publiée pour l’instant : ./serveur.sh start la construit ici." "No image published yet: ./serveur.sh start builds it here."; docker compose up -d --no-build; ready ;;
  update)    admin backup || true; git pull --ff-only; docker compose up -d --build; ready ;;
  export)    mkdir -p sauvegardes; docker compose cp mandat:/data/. sauvegardes/; t "Copié dans ./sauvegardes" "Copied into ./sauvegardes" ;;
  set)
    [ $# = 3 ] || fail "Usage : ./serveur.sh set <REGLAGE> <valeur>   (liste : .env.example)" "Usage: ./serveur.sh set <SETTING> <value>   (list: .env.example)"
    grep -Eq "^(# )?$2=" .env.example || fail "Réglage inconnu : $2 (liste : .env.example)" "Unknown setting: $2 (list: .env.example)"
    put "$2" "$3"; docker compose up -d; ready ;;
  https)     https "${2:-}" ;;
  local)     local_only ;;
  ia)        case "${2:-}" in non|no|off) no_talk ;; *) talk "${2:-}" ;; esac ;;
  check)     check ;;
  aide|help)
    t "Hôte : start | stop | restart | logs | update | image | export" "Host: start | stop | restart | logs | update | image | export"
    t "       set <REGLAGE> <valeur>   change un réglage de .env et l’applique" "      set <SETTING> <value>    changes a setting of .env and applies it"
    t "       https <domaine>          ouvre le jeu sur Internet, certificat compris" "      https <domain>           opens the game to the Internet, certificate included"
    t "       local                    revient au réseau local" "      local                    goes back to the local network"
    t "       ia [modèle|non]          fait parler les habitants avec un modèle local" "      ia [model|no]            makes the inhabitants talk through a local model"
    t "       check                    dit ce qui va et ce qui ne va pas" "      check                    says what works and what does not"
    echo; admin help 2>/dev/null || t "Démarrez le serveur pour voir les commandes de jeu." "Start the server to see the commands of the game." ;;
  *)         admin "$@" ;;
esac
