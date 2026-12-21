#!/bin/bash
# Nur GitHub-VM nach runner.sh, nur die neu angelegte Testinstanz. Keine Rohlogs ausgeben.
set -euo pipefail
umask 077
[[ -f /run/tclab/isolation && $SUDO_USER = runner && ! -e /etc/psa && ! -e /etc/tagcheck-db ]]
cd /var/lib/tclab
trap 'echo "Dienstprobe abgebrochen, Zeile $LINENO" >&2' ERR
[[ -z $(ss -H -ltn 'sport = :3307') && ! -e /var/lib/mysql-tagcheck ]]
for u in tagcheck-db.service tagcheck-backup.service tagcheck-backup.timer; do
    [[ $(systemctl show -p LoadState --value "$u") = not-found ]]
    install -m 644 "docs/betrieb/$u.example" "/run/systemd/system/$u"
done
install -d -m 750 -g tagcheck-db /etc/tagcheck-db
install -d -m 700 -o tagcheck-db -g tagcheck-db /var/lib/mysql-tagcheck
install -d -m 750 -g tagcheck-backup /etc/tagcheck-backup
install -d -m 700 -o tagcheck-backup -g tagcheck-backup /var/backups/tagcheck-db
install -m 640 -g tagcheck-db docs/betrieb/tagcheck-db.cnf.example /etc/tagcheck-db/server.cnf
install -d -m 755 /run/systemd/system/tagcheck-db.service.d
cat > /run/systemd/system/tagcheck-db.service.d/labor.conf <<'UNIT'
[Service]
Restart=on-failure
RestartSec=1s
IPAddressDeny=any
IPAddressAllow=localhost
TimeoutStartSec=45
UNIT
systemctl daemon-reload
systemd-analyze verify tagcheck-db.service tagcheck-backup.service tagcheck-backup.timer
systemd-analyze calendar '*-*-* 05:00:00 Europe/Berlin' >/dev/null
mariadb-install-db --no-defaults --user=tagcheck-db --datadir=/var/lib/mysql-tagcheck \
    --auth-root-authentication-method=socket --skip-test-db >/dev/null 2>&1
# Nur die Test-VM verwendet Hostbindung. Der Entsperrwert bleibt im flüchtigen /run.
install -d -m 700 /run/tclab/privat
priv=/run/tclab/privat
openssl rand -hex 32 | tr -d '\n' > "$priv/wert"
{ printf '1;'; openssl rand -hex 32; printf '2;'; openssl rand -hex 32; } |
    openssl enc -aes-256-cbc -md sha1 -salt -pass file:"$priv/wert" -out /etc/tagcheck-db/keys.enc 2>/dev/null
chgrp tagcheck-db /etc/tagcheck-db/keys.enc
chmod 640 /etc/tagcheck-db/keys.enc
if systemctl start tagcheck-db.service 2>/dev/null; then echo 'Unerwarteter Start ohne Schlüssel'; exit 1; fi
systemctl stop tagcheck-db.service
if systemctl is-failed --quiet tagcheck-db.service; then systemctl reset-failed tagcheck-db.service; fi
systemd-creds encrypt --with-key=host --name=unlock "$priv/wert" /etc/tagcheck-db/unlock.cred
systemctl start tagcheck-db.service
db() { mariadb --no-defaults --protocol=socket --socket=/run/tagcheck-db/mariadb.sock -uroot -NB "$@"; }
[[ $(db -e 'SELECT @@datadir') = /var/lib/mysql-tagcheck/ ]]
echo 'Ohne Credential kein Start, mit Test-Credential aktiv'
db -e 'CREATE DATABASE anzeigen_check CHARACTER SET utf8mb4; CREATE DATABASE kontrolle; CREATE TABLE kontrolle.probe (id INT PRIMARY KEY) ENGINE=InnoDB; INSERT INTO kontrolle.probe VALUES(1);'
db anzeigen_check < backend/schema.sql
db anzeigen_check <<'SQL'
INSERT INTO general_feedback(category,message,created_utc,daily_slot)
  SELECT 'idee',SHA2(seq,256),UTC_TIMESTAMP(),NULL FROM seq_1_to_512;
INSERT INTO general_feedback(category,message,created_utc,daily_slot) VALUES ('idee','alt',UTC_TIMESTAMP()-INTERVAL 400 DAY,NULL);
SQL
[[ $(db -e "SELECT @@innodb_encrypt_tables='FORCE' AND @@innodb_encrypt_log AND @@innodb_encrypt_temporary_tables AND @@encrypt_tmp_files AND @@encrypt_tmp_disk_tables AND NOT @@log_bin") = 1 ]]
for i in {1..60}; do
    n=$(db -e "SELECT COUNT(*) FROM information_schema.INNODB_TABLESPACES_ENCRYPTION WHERE
        (NAME LIKE 'anzeigen_check/%' OR NAME='innodb_system') AND ENCRYPTION_SCHEME=1
        AND MIN_KEY_VERSION>0 AND CURRENT_KEY_VERSION>0 AND ROTATING_OR_FLUSHING=0")
    [[ $n = 10 ]] && break
    sleep 1
done
[[ $n = 10 ]]
echo 'Zehn verschlüsselte Bereiche, Redo- und Temp-Optionen aktiv'
pid=$(systemctl show tagcheck-db.service -p MainPID --value)
systemctl kill --signal=KILL tagcheck-db.service
for i in {1..60}; do
    sleep 1
    if systemctl is-active --quiet tagcheck-db.service && [[ $(systemctl show tagcheck-db.service -p MainPID --value) != "$pid" ]]; then break; fi
done
systemctl is-active --quiet tagcheck-db.service
[[ $(systemctl show tagcheck-db.service -p MainPID --value) != "$pid" ]]
[[ $(db -e 'SELECT COUNT(*) FROM anzeigen_check.general_feedback') = 513 ]]
echo 'Prozessausfall und automatischer Wiederanlauf bestanden'
# Authentifizierung nur über private Dateien und stdin. Keine Ausgabe von SQL-Fehlertexten mit Testwerten.
pflege=$(openssl rand -hex 32)
backup=$(openssl rand -hex 32)
db 2>/dev/null <<SQL
CREATE USER 'pflege'@'127.0.0.1' IDENTIFIED BY '$pflege';
GRANT SELECT,DELETE ON anzeigen_check.* TO 'pflege'@'127.0.0.1';
GRANT UPDATE(daily_slot) ON anzeigen_check.general_feedback TO 'pflege'@'127.0.0.1';
CREATE USER 'sicherung'@'127.0.0.1' IDENTIFIED BY '$backup';
GRANT SELECT ON anzeigen_check.* TO 'sicherung'@'127.0.0.1';
SQL
install -d -m 700 -o tclab -g tclab /run/tclab/pflege
cp -R backend/cron backend/src /run/tclab/pflege/
printf "<?php return ['db'=>['host'=>'127.0.0.1','port'=>3307,'user'=>'pflege','password'=>'%s','name'=>'anzeigen_check'],'salt'=>str_repeat('x',48)];\n" "$pflege" > /run/tclab/pflege/config.php
chown -R tclab:tclab /run/tclab/pflege
printf '[client]\nuser=sicherung\npassword=%s\n' "$backup" > /etc/tagcheck-backup/client.cnf
unset pflege backup
if mariadb --defaults-file=/etc/tagcheck-backup/client.cnf -h127.0.0.1 -P3307 -e 'DELETE FROM anzeigen_check.general_feedback WHERE 0' 2>"$priv/rechte"; then exit 1; fi
grep -q 'ERROR 1142' "$priv/rechte"
printf '%s\n' '* * * * * tclab /usr/bin/php8.3 /run/tclab/pflege/cron/cleanup.php >/dev/null 2>&1 && /usr/bin/touch /run/tclab/pflege/ok' > /etc/cron.d/tclab
chmod 644 /etc/cron.d/tclab
systemctl start cron.service
for i in {1..85}; do
    [[ -e /run/tclab/pflege/ok ]] && break
    sleep 1
done
[[ -e /run/tclab/pflege/ok && $(db -e 'SELECT COUNT(*) FROM anzeigen_check.general_feedback') = 512 ]]
echo 'Cron mit PDO erfolgreich, eine alte Zeile entfernt, Exportkonto ohne Löschrecht'
# Das Schema enthält keine Trigger, Prozeduren oder Ereignisse. Minimalvariante aus M2.18a.
[[ $(db -e "SELECT (SELECT COUNT(*) FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA='anzeigen_check')+(SELECT COUNT(*) FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA='anzeigen_check')+(SELECT COUNT(*) FROM information_schema.EVENTS WHERE EVENT_SCHEMA='anzeigen_check')") = 0 ]]
sed 's/--triggers --routines --events/--skip-triggers/' docs/betrieb/tagcheck-backup.sh.example > /etc/tagcheck-backup/export.sh
export GNUPGHOME="$priv/gpg"
mkdir -m 700 "$GNUPGHOME"
gpg --batch --pinentry-mode loopback --passphrase '' --quick-gen-key 'Labor <probe@example.invalid>' rsa3072 encr 1d 2>/dev/null
gpg --batch --export > /etc/tagcheck-backup/empfaenger.gpg
(cd /etc/tagcheck-backup && sha256sum empfaenger.gpg > empfaenger.sha256)
chgrp tagcheck-backup /etc/tagcheck-backup/*
chmod 640 /etc/tagcheck-backup/*
systemctl start tagcheck-backup.timer
systemctl is-active --quiet tagcheck-backup.timer
systemctl stop tagcheck-backup.timer
systemctl start tagcheck-backup.service
ausgabe=(/var/backups/tagcheck-db/*/EXPORT_OK)
[[ $# = 0 && -f $ausgabe ]]
ziel=$(dirname "$ausgabe")
(cd "$ziel" && sha256sum --status -c SHA256SUMS)
gpg --batch --decrypt "$ziel/daten.sql.gpg" > "$priv/restore.sql" 2>/dev/null
db -e 'CREATE DATABASE wiederherstellung CHARACTER SET utf8mb4'
db wiederherstellung < "$priv/restore.sql"
[[ $(db -e "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA='wiederherstellung'") = 9 ]]
for schema in anzeigen_check wiederherstellung; do
    db "$schema" -e 'SELECT * FROM general_feedback ORDER BY id' | sha256sum > "$priv/$schema.sha"
done
cmp -s "$priv/anzeigen_check.sha" "$priv/wiederherstellung.sha"
[[ $(db -e 'SELECT COUNT(*) FROM kontrolle.probe') = 1 ]]
echo 'systemd-Timer aktiviert und gestoppt, manueller Dienstlauf und GPG-Restore mit 512 identischen Zeilen'
# Separates, messbares Dateisystem. Kein Überlagern des ersten Sicherungsziels.
eng=/run/tclab/engpass
install -d -m 700 "$eng"
mount -t tmpfs -o size=4096,mode=0700,uid="$(id -u tagcheck-backup)",gid="$(id -g tagcheck-backup)" tmpfs "$eng"
[[ $(df -B1 --output=avail "$eng" | tail -1) -eq 4096 && $(stat -c %s "$ziel/daten.sql.gpg") -gt 4096 ]]
sed "s|/var/backups/tagcheck-db|$eng|g" /etc/tagcheck-backup/export.sh > /etc/tagcheck-backup/eng.sh
chgrp tagcheck-backup /etc/tagcheck-backup/eng.sh
chmod 640 /etc/tagcheck-backup/eng.sh
install -d -m 755 /run/systemd/system/tagcheck-backup.service.d
cat > /run/systemd/system/tagcheck-backup.service.d/engpass.conf <<'UNIT'
[Service]
ExecStart=
ExecStart=/bin/bash /etc/tagcheck-backup/eng.sh
ReadWritePaths=
ReadWritePaths=/run/tclab/engpass
StandardError=file:/run/tclab/privat/engpass.log
UNIT
systemctl daemon-reload
if systemctl start tagcheck-backup.service 2>/dev/null; then echo 'Speichergrenze wirkungslos'; exit 1; fi
[[ $(systemctl show tagcheck-backup.service -p Result --value) = exit-code ]]
grep -qi 'No space left on device' "$priv/engpass.log"
[[ -z $(find "$eng" -name EXPORT_OK -print -quit) ]]
(cd "$ziel" && sha256sum --status -c SHA256SUMS)
echo '4096 Byte frei, ENOSPC, keine Freigabemarke, vorherige Sicherung intakt'
systemctl show tagcheck-db.service -p CPUUsageNSec -p MemoryCurrent -p MemoryPeak -p NRestarts
systemctl show tagcheck-db.service -p MainPID --value > "$priv/pid"
echo 'Dienstprobe bestanden'
