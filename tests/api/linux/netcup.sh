#!/bin/bash
# Ausschließlich kurzlebiger öffentlicher GitHub-Runner. Keine Host-Freigaben.
set -euo pipefail
[[ $RUNNER_ENVIRONMENT = github-hosted && $GITHUB_REPOSITORY = schmutzskuz/anzeigen-check ]]
trap 'echo "Abbruch im Containerablauf Zeile $LINENO" >&2' ERR
docker build --quiet -t tc-tresor -f tests/api/linux/Netcup.Dockerfile .
docker network create --internal tc-intern >/dev/null
for typ in quelle ziel offline; do
    net=tc-intern
    if [[ $typ = offline ]]; then net=none; fi
    docker run -d --name "$typ" --network "$net" --init --pids-limit 512 \
        --tmpfs /var/lib/mysql:rw,size=768m --memory 2g --memory-swap 2g --ulimit core=0 \
        -e TC_SYNTHETISCH=1 tc-tresor >/dev/null
done
phase() { docker exec "$1" bash netcup-intern.sh "${@:2}"; }
kopie() { docker exec "$1" cat "/lab/$2" | docker exec -i "$3" sh -ec 'umask 077; cat > "/lab/$1"' sh "$2"; }
phase offline offline
phase ziel ziel
kopie offline recipient.gpg quelle
kopie ziel host.pub quelle
ip=$(docker inspect -f '{{(index .NetworkSettings.Networks "tc-intern").IPAddress}}' ziel)
phase quelle quelle "$ip"
for art in sign.pub transport.pub; do
    docker exec quelle cat "/etc/tc-backup/$art" | docker exec -i ziel tee "/lab/$art" >/dev/null
done
phase ziel start
phase quelle senden
phase ziel pruefen
kopie quelle soll offline
docker exec quelle cat /etc/tc-backup/signers | docker exec -i offline tee /lab/signers >/dev/null
docker stop quelle >/dev/null
name=$(docker exec ziel sh -ec 'cd /var/lib/tc-archive; ls *.tcb | tail -1')
[[ $name =~ ^[0-9]{10}\.tcb$ ]]
docker exec ziel cat "/var/lib/tc-archive/$name" | docker exec -i offline tee "/lab/$name" >/dev/null
docker stop ziel >/dev/null
phase offline restore
