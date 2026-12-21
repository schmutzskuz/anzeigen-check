#!/bin/bash
# Läuft ausschließlich in kurzlebigen, isolierten Testcontainern.
set -euo pipefail
umask 077
[[ -f /.dockerenv && $PWD = /lab && $TC_SYNTHETISCH = 1 ]]
trap 'echo "Laborstopp $1 Zeile $LINENO" >&2' ERR
export GNUPGHOME=/dev/shm/privat
etc=/etc/tc-backup
prog=/usr/local/sbin/tc-backup
q=/var/lib/tc-export
a=/var/lib/tc-archive
db() {
    chown mysql:mysql /var/lib/mysql
    install -d -o mysql -g mysql /run/mysqld
    mariadb-install-db --no-defaults --user=mysql --datadir=/var/lib/mysql --skip-test-db >/dev/null 2>&1
    mariadbd --no-defaults --user=mysql --datadir=/var/lib/mysql --bind-address=127.0.0.1 \
      --socket=/run/mysqld/mysqld.sock --port=3306 --innodb-buffer-pool-size=64M >/dev/null 2>&1 &
    for i in {1..100}; do mariadb-admin ping >/dev/null 2>&1 && break; sleep .2; done
    mariadb -e 'CREATE DATABASE anzeigen_check CHARACTER SET utf8mb4'
}
stand() {
    {
        mariadb -BN anzeigen_check -e "SELECT TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX,COLUMN_NAME,NON_UNIQUE
          FROM information_schema.statistics WHERE table_schema=DATABASE() ORDER BY 1,2,3;
          SELECT TABLE_NAME,COLUMN_NAME,REFERENCED_TABLE_NAME,REFERENCED_COLUMN_NAME
          FROM information_schema.KEY_COLUMN_USAGE WHERE table_schema=DATABASE() AND referenced_table_name IS NOT NULL ORDER BY 1,2;"
        for t in ads ad_images ad_words ad_sentences testers feedback market_reports general_feedback rate_limit; do
            mariadb -BN anzeigen_check -e "SELECT * FROM $t ORDER BY 1,2; CHECK TABLE $t;"
        done
    } | sha256sum
}
nein() { if "$@" >/dev/null 2>&1; then echo 'Erwartete Ablehnung fehlt'; exit 1; fi; }
case $1 in
  offline)
    mkdir -m700 "$GNUPGHOME"
    gpg --batch --pinentry-mode loopback --passphrase '' --quick-gen-key 'Labor <labor@example.invalid>' rsa3072 encr 1d 2>/dev/null
    gpg --batch --export > /lab/recipient.gpg
    ;;
  ziel)
    grep -qx 'VERSION_ID="13"' /etc/os-release
    cat /etc/debian_version
    dpkg-query -W adduser passwd openssh-client openssh-server sudo systemd python3 gnupg nftables unattended-upgrades
    systemctl is-active --quiet ssh.service && exit 1
    adduser --disabled-password --comment '' tcadmin >/dev/null
    usermod -aG sudo tcadmin
    install -d -o tcadmin -g tcadmin -m700 /home/tcadmin/.ssh
    install -o tcadmin -g tcadmin -m600 admin.pub /home/tcadmin/.ssh/authorized_keys
    sudo -l -U tcadmin | grep -F '(ALL : ALL) ALL' >/dev/null
    bash vorbereiten.sh ziel
    install -d -m755 /run/sshd
    /usr/sbin/sshd -t
    cp /etc/ssh/ssh_host_ed25519_key.pub host.pub
    [[ $(stat -c '%U:%G:%a' "$a") = tc-archive:tc-archive:700 ]]
    [[ $(stat -c '%U:%G:%a' /etc/sudoers.d/tc-receive) = root:root:440 ]]
    [[ $(stat -c '%U:%G:%a' /var/lib/tc-inbox/.ssh) = root:root:755 ]]
    install -m644 tc-filter.service /etc/systemd/system/
    install -m600 zugang.nft /etc/tc-zugang.nft
    systemctl daemon-reload
    systemd-analyze verify /etc/systemd/system/tc-*
    systemctl start tc-filter.service
    # Ausgabe komplett abnehmen, damit pipefail keinen vorzeitigen Lesestopp meldet.
    nft list table inet tc_backup > /lab/filter
    [[ $(grep -c 'policy drop' /lab/filter) = 2 ]]
    nein nft -f /etc/tc-zugang.nft
    # Nachweis mit einem tatsächlich lauschenden, inhaltslosen Testport.
    systemd-run --quiet --unit=tc-testport /usr/bin/python3 -I -c \
      'import socket,time; s=socket.socket(); s.bind(("0.0.0.0",8443)); s.listen(); time.sleep(360)'
    ;;
  quelle)
    bash vorbereiten.sh quelle
    systemd-analyze verify /etc/systemd/system/tc-* 2>/dev/null
    db
    mariadb --version
    mariadb anzeigen_check < schema.sql
    mariadb anzeigen_check <<'SQL'
INSERT INTO ads(platform,ad_id,seller_hash,last_seen) VALUES ('tc','1',REPEAT('1',64),NOW());
INSERT INTO ad_images(ad_ref,position,dhash) VALUES (1,0,17);
INSERT INTO ad_words VALUES (1,18);
INSERT INTO ad_sentences(platform,ad_id,sentence_hash,seller_key,last_seen) VALUES ('tc','1',19,REPEAT('1',64),NOW());
INSERT INTO market_reports VALUES ('tc',11,REPEAT('1',64),1600,8,NOW());
INSERT INTO testers(email,lang,created_at) VALUES ('test@example.invalid','de',NOW());
INSERT INTO rate_limit VALUES(REPEAT('1',64),UNIX_TIMESTAMP(),1);
INSERT INTO feedback(platform,ad_id,reporter_hash,client,version,verdict,score,reasons,snapshot,updated_at)
 VALUES('tc','1',REPEAT('1',64),'chrome','2.0.0','passt',70,'[]','{}',NOW());
INSERT INTO general_feedback(category,message,created_utc,daily_slot)
 VALUES ('idee','TC_SYNTHETISCH_4711',UTC_TIMESTAMP(),UNHEX(REPEAT('1',64)));
SQL
    stand > /lab/soll
    pw=$(python3 -I -c 'import secrets; print(secrets.token_hex(32))')
    echo "CREATE USER 'tc_dumper'@'127.0.0.1' IDENTIFIED BY '$pw'; GRANT SELECT ON anzeigen_check.* TO 'tc_dumper'@'127.0.0.1';" | mariadb 2>/dev/null
    printf '[client]\nuser=tc_dumper\npassword=%s\n' "$pw" > "$etc/client.cnf"
    unset pw
    ssh-keygen -q -t ed25519 -N '' -f "$etc/sign"
    ssh-keygen -q -t ed25519 -N '' -f "$etc/transport"
    sha256sum recipient.gpg | cut -d' ' -f1 > "$etc/recipient.sha256"
    install -m644 recipient.gpg "$etc/"
    chgrp tc-export "$etc"/{client.cnf,sign,recipient.sha256}
    chgrp tc-send "$etc/transport"
    chmod 640 "$etc"/{client.cnf,sign,transport,recipient.sha256}
    printf 'ssh-ed25519 AAAA\n' > /lab/ungueltig.pub
    nein bash verbinden.sh quelle /lab/ungueltig.pub "$2"
    bash verbinden.sh quelle /lab/host.pub "$2"
    nein runuser -u tc-send -- cat "$etc/sign"
    nein runuser -u tc-send -- cat "$etc/client.cnf"
    nein runuser -u tc-export -- cat "$etc/transport"
    runuser -u tc-export -- "$prog" export
    nein grep -aFq TC_SYNTHETISCH_4711 "$q"/*.tcb
    # Dienst am Ziel noch nicht gestartet. Beide Generationen müssen lokal erhalten bleiben.
    nein runuser -u tc-send -- "$prog" send
    sleep 1
    runuser -u tc-export -- "$prog" export
    [[ $(find "$q" -name '*.tcb' | wc -l) = 2 ]]
    stand | cmp - /lab/soll
    # Zeitgrenzen mit synthetischen Zeitstempeln prüfen, keine Systemuhr umstellen.
    python3 -I - <<'PY'
import runpy
from unittest.mock import patch
from pathlib import Path
watch = runpy.run_path('/usr/local/sbin/tc-backup')['watch']
for stamps, ok in [([1000000000,1000090000], True), ([1000000000,1000093600], False), ([1000000000], False)]:
    with patch.dict(watch.__globals__, {
        'items': lambda _: [Path(f'{s}.tcb') for s in stamps],
        'check': lambda p: (int(p.stem), '', 0)
    }), patch('time.time', return_value=1000093700):
        try:
            watch(Path('/lab'))
        except ValueError:
            assert not ok
        else:
            assert ok
print('25-Stunden-Tag, Sicherungslücke und veralteter Stand geprüft')
PY
    echo 'SELECT-Export, Rollen, unveränderte Quelle und Ausfall vor SSH-Start geprüft'
    ;;
  start)
    bash verbinden.sh ziel /lab/sign.pub /lab/transport.pub
    [[ $(stat -c '%U:%G:%a' /var/lib/tc-inbox/.ssh/authorized_keys) = root:root:644 ]]
    nein runuser -u tc-inbox -- ls "$a"
    nein runuser -u tc-archive -- "$prog" archive
    systemctl start ssh.service
    ss -ltn | grep ':8443 ' >/dev/null
    ;;
  zugang)
    ssh -F /dev/null -i /lab/admin -o HostKeyAlias=tc-vault -o BatchMode=yes \
      -o UserKnownHostsFile="$etc/known_hosts" -o StrictHostKeyChecking=yes \
      "tcadmin@$2" 'id -nG' | grep -w sudo >/dev/null
    python3 -I - "$2" <<'PY'
import socket, sys
try:
    socket.create_connection((sys.argv[1], 8443), 2)
except TimeoutError:
    print('Administrator per Schlüssel erreichbar, Testport gefiltert')
else:
    raise SystemExit(1)
PY
    ;;
  haerten)
    install -m644 00-tagcheck.conf /etc/ssh/sshd_config.d/
    /usr/sbin/sshd -t
    /usr/sbin/sshd -T > /lab/effektiv
    for wert in 'permitrootlogin no' 'passwordauthentication no' 'authenticationmethods publickey' \
                'kbdinteractiveauthentication no' 'disableforwarding yes'; do
        grep -qx "$wert" /lab/effektiv
    done
    systemctl reload ssh.service
    nft list chain inet tc_backup eingang | grep -E 'counter packets [1-9][0-9]* bytes' >/dev/null
    echo 'Eingangsfilter und wirksame SSH-Richtlinie geprüft'
    ;;
  senden)
    runuser -u tc-send -- "$prog" send
    runuser -u tc-send -- "$prog" source
    [[ $(find /var/lib/tc-send -name '*.ok' | wc -l) = 2 ]]
    sshweg=(runuser -u tc-send -- ssh -F "$etc/ssh.conf" -T tc-vault)
    files=("$q"/*.tcb)
    "${sshweg[@]}" put < "${files[0]}" | grep '^OK ' >/dev/null
    nein "${sshweg[@]}" id </dev/null
    head -c 700 "${files[0]}" | nein "${sshweg[@]}" put
    echo 'SSH-Nachholen, Empfangsbestätigung, Wiederholung, Fremdkommando und Abbruch geprüft'
    ;;
  pruefen)
    runuser -u tc-archive -- "$prog" archive
    systemctl start tc-archive.service
    systemctl start tc-archive.timer
    systemctl is-active --quiet tc-archive.timer
    systemctl show tc-archive.timer -p NextElapseUSecRealtime --value | grep '[0-9]' >/dev/null
    echo 'Debian-Archivdienst ausgeführt und Timer mit nächstem Termin aktiv'
    files=("$a"/*.tcb)
    [[ ${#files[@]} = 2 ]]
    x=${files[0]}
    cp "$x" /lab/kopie
    # Daten und Signatur nur in einer zusätzlichen synthetischen Testkopie manipulieren.
    mkdir /lab/defekt
    for pos in 100 610; do
        cp /lab/kopie "/lab/defekt/${x##*/}"
        python3 -c 'import sys; p=sys.argv[1]; b=bytearray(open(p,"rb").read()); b[int(sys.argv[2])] ^= 1; open(p,"wb").write(b)' "/lab/defekt/${x##*/}" "$pos"
        nein "$prog" unpack "/lab/defekt/${x##*/}"
    done
    echo 'Empfang, Signatur- und Datenmanipulation geprüft'
    ;;
  restore)
    db
    install -m755 backup.py "$prog"
    mkdir "$etc"
    install -m644 /lab/signers "$etc/"
    "$prog" unpack /lab/*.tcb | gpg --batch --no-tty --decrypt 2>/dev/null | mariadb anzeigen_check
    stand | cmp - /lab/soll
    echo 'Ersatzsystem ohne Netzwerk: Daten, Indizes und Fremdschlüssel der neun Tabellen identisch'
    ;;
  *) exit 2 ;;
esac
