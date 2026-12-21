#!/bin/bash
# Nur in der leeren GitHub-VM. Drei Container ohne Netzwerk und ohne Host-Sockets.
set -euo pipefail
umask 077
[[ $RUNNER_ENVIRONMENT = github-hosted && $GITHUB_REPOSITORY = schmutzskuz/anzeigen-check ]]
[[ $(findmnt -no FSTYPE /dev/shm) = tmpfs ]]
trap 'echo "Abbruch im Ausfalltest, Zeile $LINENO" >&2' ERR
docker build --quiet -t tc-ausfall -f tests/api/linux/Ausfall.Dockerfile .
labor=$(mktemp -d)
start() {
    local frei
    frei=$(mktemp -d /dev/shm/freigabe.XXXXXXXX)
    openssl rand -hex 32 | tr -d '\n' > "$frei/test.wert"
    openssl rand -hex 32 | tr -d '\n' > "$frei/test.wert.falsch"
    if [[ -f $labor/empfaenger.gpg ]]; then cp "$labor/empfaenger.gpg" "$frei/"; fi
    sudo chown -R 10001:10001 "$frei"
    docker run -d --init --network none --cap-drop ALL --security-opt no-new-privileges \
        --ulimit core=0 --memory 3g --memory-swap 3g --pids-limit 512 \
        --mount "type=bind,src=$frei,dst=/freigabe,readonly" tc-ausfall
}
# Der Speicher bekommt nur das Chiffrat. Nur das Ersatzziel hat den privaten Testschlüssel.
safe=$(start)
ersatz=$(start)
docker exec "$ersatz" bash -ec '
    export GNUPGHOME=/dev/shm/gpg
    mkdir -m 700 "$GNUPGHOME"
    gpg --batch --pinentry-mode loopback --passphrase "" --quick-gen-key "Labor <test@example.invalid>" rsa3072 encr 1d 2>/dev/null
    gpg --batch --export
' > "$labor/empfaenger.gpg"
test -s "$labor/empfaenger.gpg"
quelle=$(start)
pfad=/tc/dist/prueflauf/privat/betrieb
docker exec "$quelle" mariadbd --no-defaults --version
docker exec "$quelle" php8.3 -r 'echo PHP_VERSION, " SQLite ", SQLite3::version()["versionString"], PHP_EOL;'
for teil in start weiter; do
    docker exec "$quelle" node tests/api/wechsel.cjs "$teil" &
    pid=$!
    for i in {1..120}; do
        if docker exec "$quelle" test -f "$pfad/bereit-$teil"; then break; fi
        kill -0 "$pid"
        sleep 1
    done
    docker exec "$quelle" test -f "$pfad/bereit-$teil"
    vorher=$(docker inspect -f '{{.State.StartedAt}}' "$quelle")
    docker kill --signal=KILL "$quelle" >/dev/null
    wait "$pid" || true
    [[ $(docker inspect -f '{{.State.Running}}' "$quelle") = false ]]
    docker start "$quelle" >/dev/null
    [[ $(docker inspect -f '{{.State.StartedAt}}' "$quelle") != "$vorher" ]]
    echo "Vollständiger Containerneustart nach $teil"
done
docker exec "$quelle" node tests/api/wechsel.cjs aktiv
read -r paket dump daten < <(docker exec "$quelle" cat "$pfad/pruefung")
for summe in "$paket" "$dump" "$daten"; do [[ $summe =~ ^[0-9a-f]{64}$ ]]; done
docker exec "$quelle" cat "$pfad/extern.gpg" | docker exec -i "$safe" sh -ec 'umask 077; cat > /home/tclab/extern.gpg'
docker stop "$quelle" >/dev/null
[[ $(docker exec "$safe" sha256sum /home/tclab/extern.gpg | cut -d' ' -f1) = "$paket" ]]
echo 'Quelle gestoppt, externes Chiffrat bestätigt'
# Nur geprüfte Testdaten an die frische Instanz. Keine Klartextkopie auf dem Runner-Dateisystem.
docker exec "$safe" cat /home/tclab/extern.gpg |
    docker exec -i "$ersatz" sh -ec 'umask 077; gpg --homedir /dev/shm/gpg --batch --decrypt > /dev/shm/wieder.sql 2>/dev/null'
docker exec "$ersatz" node tests/api/wechsel.cjs ersatz "$dump" "$daten"
echo 'Wiederanlauf und Ersatzprüfung bestanden'
