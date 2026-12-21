#!/bin/bash
# Ausschließlich kurzlebiger öffentlicher GitHub-Runner. Keine Host-Freigaben.
set -euo pipefail
[[ $RUNNER_ENVIRONMENT = github-hosted && $GITHUB_REPOSITORY = schmutzskuz/anzeigen-check ]]
trap 'echo "Abbruch im Containerablauf Zeile $LINENO" >&2' ERR
for ziel in datenbank archiv; do
    docker build --quiet --target "$ziel" -t "tc-$ziel" -f tests/api/linux/Netcup.Dockerfile .
done
docker network create --internal tc-intern >/dev/null
for typ in quelle ziel offline; do
    net=tc-intern
    if [[ $typ = offline ]]; then net=none; fi
    if [[ $typ = ziel ]]; then
        # Nur die kurzlebige Test-VM, keine Host-Mounts, keine Portfreigabe.
        docker run -d --name ziel --network tc-intern --cgroupns=private --pids-limit 512 \
          --cap-add=SYS_ADMIN --cap-add=NET_ADMIN --security-opt apparmor=unconfined \
          --tmpfs /run --tmpfs /tmp --memory 1g --memory-swap 1g --ulimit core=0 \
          -e TC_SYNTHETISCH=1 tc-archiv >/dev/null
        for i in {1..60}; do
            docker exec ziel systemctl is-active --quiet multi-user.target 2>/dev/null && break
            [[ $(docker inspect -f '{{.State.Running}}' ziel) = true ]] || break
            sleep 1
        done
        docker exec ziel systemctl is-active multi-user.target || {
            docker logs ziel 2>&1 | grep -Ei 'failed|cgroup|permission denied' | tail -10
            exit 1
        }
        continue
    fi
    docker run -d --name "$typ" --network "$net" --init --pids-limit 512 \
        --tmpfs /var/lib/mysql:rw,size=768m --memory 2g --memory-swap 2g --ulimit core=0 \
        -e TC_SYNTHETISCH=1 tc-datenbank >/dev/null
done
phase() { docker exec "$1" bash netcup-intern.sh "${@:2}"; }
kopie() { docker exec "$1" cat "/lab/$2" | docker exec -i "$3" sh -ec 'umask 077; cat > "/lab/$1"' sh "$2"; }
phase offline offline
docker exec quelle ssh-keygen -q -t ed25519 -N '' -f /lab/admin
kopie quelle admin.pub ziel
phase ziel ziel
kopie offline recipient.gpg quelle
kopie ziel host.pub quelle
ip=$(docker inspect -f '{{(index .NetworkSettings.Networks "tc-intern").IPAddress}}' ziel)
phase quelle quelle "$ip"
for art in sign.pub transport.pub; do
    docker exec quelle cat "/etc/tc-backup/$art" | docker exec -i ziel tee "/lab/$art" >/dev/null
done
phase ziel start
phase quelle zugang "$ip"
phase ziel haerten
phase quelle zugang "$ip"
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
