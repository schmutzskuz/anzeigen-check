#!/bin/bash
set -euo pipefail
[[ -f /run/tclab/isolation && $SUDO_USER = runner ]]
cd /var/lib/tclab
anzahl=1
case "$1" in
    verschluesselung) ;;
    wechsel) anzahl=3 ;;
    *) exit 2 ;;
esac
kontrolle() {
    # Unabhängige dritte Instanz außerhalb des privaten Netzes der Wechselprobe.
    if [[ -f /run/tclab/privat/pid ]]; then
        [[ $(systemctl show tagcheck-db.service -p MainPID --value) = "$(cat /run/tclab/privat/pid)" ]]
        [[ $(mariadb --no-defaults --protocol=socket --socket=/run/tagcheck-db/mariadb.sock -uroot -NB \
            -e 'SELECT COUNT(*) FROM kontrolle.probe') = 1 ]]
        echo 'Kontrollinstanz erreichbar, PID und Kontrollzeile erhalten'
    fi
}
for ((i=1; i<=anzahl; i++)); do
    kontrolle
    echo "$1 Lauf $i"
    # Nur Loopback im privaten Netzwerk, keine GitHub-Umgebung oder fremden DB-Sockets.
    systemd-run --quiet --wait --pipe --collect --unit="tc-$1-$i" -p User=tclab -p Group=tclab \
        -p PrivateNetwork=yes -p PrivateTmp=yes -p ProtectHome=yes -p NoNewPrivileges=yes \
        -p MemorySwapMax=0 -p LimitCORE=0 -p WorkingDirectory="$PWD" \
        /usr/bin/env -i PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin LC_ALL=C \
        TC_LAB="$PWD/dist/prueflauf/privat" TC_FPM=1 /run/tclab/node "tests/api/$1.cjs"
done
kontrolle
