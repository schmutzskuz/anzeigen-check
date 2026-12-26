#!/bin/bash
# Ausschließlich kurzlebiger Ubuntu-Runner nach runner.sh. Keine produktiven Pfade übernehmen.
set -Eeuo pipefail
umask 077
[[ $EUID = 0 && $SUDO_USER = runner && -f /run/tclab/isolation && -d /home/runner/work/_temp ]]
[[ ! -e /etc/psa && ! -e /usr/local/psa && $(findmnt -no FSTYPE /run) = tmpfs ]]
[[ -z $(ss -H -ltn 'sport = :3307 or sport = :3306 or sport = :19025') ]]
cd /var/lib/tclab
for p in /etc/tagcheck-db /etc/tagcheck-wechsel /etc/tc-backup /var/lib/mysql-tagcheck /var/lib/tagcheck-wechsel backend/config.php; do
    [[ ! -e $p && ! -L $p ]]
done
trap 'echo "Integrationsstopp Zeile $LINENO" >&2' ERR
nein() { if "$@" >/dev/null 2>&1; then echo "Abweisung fehlt, Zeile $BASH_LINENO"; exit 1; fi; }
unit=tagcheck-db.service
sys=/run/systemd/system
etc=/etc/tagcheck-db
priv=/run/tclab/privat
w=/var/lib/tagcheck-wechsel
e=/etc/tc-backup
q=/var/lib/tc-export
for u in "$unit" tagcheck-db-alarm.service; do
    [[ $(systemctl show -p LoadState --value "$u") = not-found ]]
done
install -m644 docs/betrieb/tagcheck-db.service.example "$sys/$unit"
install -d -m755 "$sys/$unit.d"
install -m644 docs/betrieb/m224/40-datenbank.conf "$sys/$unit.d/"
install -m644 docs/betrieb/m224/tagcheck-db-alarm.service "$sys/"
install -d -m750 -g tagcheck-db "$etc"
install -d -m700 -o tagcheck-db -g tagcheck-db /var/lib/mysql-tagcheck
install -m640 -g tagcheck-db docs/betrieb/tagcheck-db.cnf.example "$etc/server.cnf"
systemctl daemon-reload
systemd-analyze verify "$unit" tagcheck-db-alarm.service
mariadb-install-db --no-defaults --user=tagcheck-db --datadir=/var/lib/mysql-tagcheck \
    --auth-root-authentication-method=socket --skip-test-db >/dev/null 2>&1
install -d -m700 "$priv"
openssl rand -hex 32 | tr -d '\n' > "$priv/wert"
{ printf '1;'; openssl rand -hex 32; printf '2;'; openssl rand -hex 32; } |
    openssl enc -aes-256-cbc -md sha1 -salt -pass file:"$priv/wert" -out "$etc/keys.enc" 2>/dev/null
sha256sum "$etc/keys.enc" > "$etc/keys.enc.sha256"
chgrp tagcheck-db "$etc"/keys.enc*
chmod 640 "$etc"/keys.enc*
# Start ohne Entsperrwert bis zur Startbegrenzung und zum lokalen Alarm.
nein systemctl start "$unit"
for i in {1..35}; do
    if systemctl is-failed --quiet "$unit" && journalctl -u tagcheck-db-alarm.service -o cat | grep -F 'TagCheck Datenbank ausgefallen' >/dev/null; then break; fi
    sleep 1
done
systemctl is-failed --quiet "$unit"
journalctl -u tagcheck-db-alarm.service -o cat | grep -F 'TagCheck Datenbank ausgefallen' >/dev/null
systemctl reset-failed "$unit"
openssl rand -hex 32 | systemd-creds encrypt --with-key=host --name=unlock - "$etc/unlock.cred"
nein systemctl start "$unit"
systemctl stop "$unit"
systemctl reset-failed "$unit"
mv "$etc/unlock.cred" "$priv/falsch"
systemd-creds encrypt --with-key=host --name=unlock "$priv/wert" "$etc/unlock.cred"
chmod 600 "$etc/unlock.cred"
mv "$etc/keys.enc" "$priv/original"
install -g tagcheck-db -m640 "$priv/falsch" "$etc/keys.enc"
nein systemctl start "$unit"
systemctl stop "$unit"
systemctl reset-failed "$unit"
mv "$etc/keys.enc" "$priv/vertauscht"
mv "$priv/original" "$etc/keys.enc"
systemctl start "$unit"
a() { mariadb --no-defaults --socket=/run/mysqld/mysqld.sock -uroot -NB "$@"; }
b() { mariadb --no-defaults --socket=/run/tagcheck-db/mariadb.sock -uroot -NB "$@"; }
[[ $(stat -c '%U:%G:%a' "$etc/unlock.cred") = root:root:600 ]]
[[ $(stat -c '%U:%G:%a' "$etc/keys.enc") = root:tagcheck-db:640 ]]
[[ $(stat -c '%U:%G:%a' /run/tagcheck-db) = tagcheck-db:tagcheck-db:700 ]]
[[ $(systemctl show "$unit" -p MemorySwapMax --value) = 0 ]]
nein runuser -u tclab -- test -r "$etc/keys.enc"
nein runuser -u tagcheck-db -- test -w "$etc/server.cnf"
echo 'M225 Schlüssel fehlt, falsch, Datei vertauscht, Alarm und Rechte OK'
# A gehört nur zur Wegwerf-VM. Kein Neustart dieser Instanz während des Tests.
install -d -m755 -o mysql -g mysql /run/mysqld
[[ ! -e /var/lib/mysql/anzeigen_check && ! -e /run/mysqld/mysqld.sock ]]
if [[ ! -d /var/lib/mysql/mysql ]]; then
    mariadb-install-db --no-defaults --user=mysql --datadir=/var/lib/mysql --skip-test-db >/dev/null 2>&1
fi
mariadbd --no-defaults --user=mysql --datadir=/var/lib/mysql --bind-address=127.0.0.1 \
    --socket=/run/mysqld/mysqld.sock --port=3306 --skip-name-resolve >/dev/null 2>&1 &
apid=$!
for i in {1..60}; do if a -e 'SELECT 1' >/dev/null 2>&1; then break; fi; sleep .25; done
a -e "CREATE DATABASE kontrolle; CREATE TABLE kontrolle.probe(id INT PRIMARY KEY); INSERT INTO kontrolle.probe VALUES(25)"
bash docs/betrieb/netcup/vorbereiten.sh quelle
# Ausschließlich in der Test-VM keine Alarmzustellung an externe Ziele.
systemctl mask --runtime tc-alert@tc-export.service
systemctl daemon-reload
[[ $(systemctl show tc-alert@tc-export.service -p LoadState --value) = masked ]]
export GNUPGHOME=$priv/gpg
mkdir "$GNUPGHOME"
gpg --batch --pinentry-mode loopback --passphrase '' --quick-gen-key 'Labor <labor@example.invalid>' rsa3072 encr 1d 2>/dev/null
gpg --batch --export > "$e/recipient.gpg"
sha256sum "$e/recipient.gpg" | cut -d' ' -f1 > "$e/recipient.sha256"
ssh-keygen -q -t ed25519 -N '' -f "$e/sign"
{ printf 'export '; cat "$e/sign.pub"; } > "$e/signers"
chgrp tc-export "$e"/{recipient.gpg,recipient.sha256,sign,signers}
chmod 640 "$e"/{recipient.gpg,recipient.sha256,sign,signers}
groupadd --system tc-leser
useradd --system --user-group --no-create-home --shell /usr/sbin/nologin tc-cron
for u in tclab tc-cron tc-export; do usermod -aG tc-leser "$u"; done
install -d -m2750 -g tc-leser "$w"
chmod 2750 "$w"
install -d -m700 /etc/tagcheck-wechsel
alt=$(openssl rand -hex 16)
neu=$(openssl rand -hex 16)
printf '%s' "$alt" > "$w/a.frei"
printf '%s' "$neu" > "$w/b.bereit"
touch "$w"/{tor,aktiv,abgleich}
chmod 640 "$w"/*
chgrp tc-leser "$w"/*
b -e "CREATE DATABASE tcstand; CREATE TABLE tcstand.zeuge(id INT PRIMARY KEY,wert CHAR(36) NOT NULL) ENGINE=InnoDB;
INSERT INTO tcstand.zeuge VALUES(1,'b:-:$neu')"
for db in a b; do
    "$db" -e 'CREATE DATABASE anzeigen_check CHARACTER SET utf8mb4'
    "$db" anzeigen_check < backend/schema.sql
    printf '{"user":"root","password":""}' > "/etc/tagcheck-wechsel/$db.json"
    gen=$alt
    if [[ $db = b ]]; then gen=$neu; fi
    for rolle in api cron export; do
        pw=$(openssl rand -hex 32)
        konto="'tc25_$rolle'@'127.0.0.1'"
        {
            echo "CREATE USER $konto IDENTIFIED BY '$pw' ACCOUNT LOCK;"
            if [[ $db = b ]]; then echo "GRANT SELECT ON tcstand.zeuge TO $konto;"; fi
            if [[ $rolle = cron ]]; then
                echo "GRANT SELECT(last_seen),DELETE ON anzeigen_check.ads TO $konto;
                GRANT SELECT(last_seen),DELETE ON anzeigen_check.ad_sentences TO $konto;
                GRANT SELECT(updated_at),DELETE ON anzeigen_check.feedback TO $konto;
                GRANT SELECT(created_at),DELETE ON anzeigen_check.testers TO $konto;
                GRANT SELECT(reported_at),DELETE ON anzeigen_check.market_reports TO $konto;
                GRANT SELECT(window_start),DELETE ON anzeigen_check.rate_limit TO $konto;
                GRANT SELECT(created_utc,daily_slot),UPDATE(daily_slot),DELETE ON anzeigen_check.general_feedback TO $konto;"
            else
                for t in ads ad_words ad_images ad_sentences feedback testers market_reports rate_limit general_feedback; do
                    echo "GRANT SELECT ON anzeigen_check.$t TO $konto;"
                    if [[ $rolle = api ]]; then echo "GRANT INSERT ON anzeigen_check.$t TO $konto;"; fi
                done
            fi
            if [[ $rolle = api ]]; then
                for t in ad_images ad_words testers; do echo "GRANT DELETE ON anzeigen_check.$t TO $konto;"; done
                # MariaDB prüft beim Upsert auch die Spalten der INSERT-Liste auf UPDATE.
                echo "GRANT UPDATE(id,platform,ad_id,seller_hash,title_hash,desc_hash,price_cents,category,plz2,last_seen) ON anzeigen_check.ads TO $konto;
                GRANT UPDATE(platform,ad_id,sentence_hash,seller_key,last_seen) ON anzeigen_check.ad_sentences TO $konto;
                GRANT UPDATE(platform,query_hash,reporter_hash,median_cents,price_count,reported_at) ON anzeigen_check.market_reports TO $konto;
                GRANT UPDATE(ip_hash,window_start,count) ON anzeigen_check.rate_limit TO $konto;
                GRANT UPDATE(platform,ad_id,reporter_hash,client,version,verdict,score,reasons,comment,snapshot,updated_at,status,note) ON anzeigen_check.feedback TO $konto;"
            fi
            if [[ $db = a ]]; then echo "ALTER USER $konto ACCOUNT UNLOCK;"; fi
        } | "$db" 2>/dev/null
        if [[ $rolle = export ]]; then
            datei="$e/client-$db.cnf"
            printf '[client]\nuser=tc25_export\npassword=%s\n' "$pw" > "$datei"
            chgrp tc-export "$datei"
        else
            datei="$w/$rolle-$db.json"
            printf '{"generation":"%s","password":"%s"}' "$gen" "$pw" > "$datei"
            if [[ $rolle = api ]]; then chgrp tclab "$datei"; else chgrp tc-cron "$datei"; fi
        fi
        chmod 640 "$datei"
        unset pw
    done
done
systemctl restart "$unit"
pid=$(systemctl show "$unit" -p MainPID --value)
systemctl kill --signal=KILL "$unit"
for i in {1..60}; do
    if systemctl is-active --quiet "$unit" && [[ $(systemctl show "$unit" -p MainPID --value) != "$pid" ]]; then break; fi
    sleep 1
done
[[ $(systemctl show "$unit" -p MainPID --value) != "$pid" ]]
for i in {1..60}; do
    n=$(b -e "SELECT COUNT(*) FROM information_schema.INNODB_TABLESPACES_ENCRYPTION WHERE
        (NAME LIKE 'anzeigen_check/%' OR NAME='innodb_system' OR NAME='tcstand/zeuge') AND ENCRYPTION_SCHEME=1
        AND MIN_KEY_VERSION>0 AND CURRENT_KEY_VERSION>0 AND ROTATING_OR_FLUSHING=0")
    [[ $n = 11 ]] && break
    sleep 1
done
[[ $n = 11 ]]
echo 'M225 Neustart, automatischer Wiederanlauf und elf verschlüsselte Bereiche OK'
nein runuser -u tclab -- test -r "$w/cron-a.json"
nein runuser -u tc-cron -- test -r "$w/api-a.json"
nein runuser -u tc-export -- test -r "$w/api-b.json"
nein runuser -u tclab -- test -w "$w"
nein runuser -u tc-export -- mariadb --defaults-file="$e/client-a.cnf" -h127.0.0.1 -P3306 -e 'DELETE FROM anzeigen_check.ads WHERE 0'
steuerung() { php8.3 backend/wechsel/steuern.php "$1" "$alt" "$neu"; }
steuerung start
nein steuerung start
[[ $(stat -c '%U:%G:%a' "$w/stand.sqlite") = root:tc-leser:640 ]]
nein runuser -u tclab -- test -w "$w/stand.sqlite"
cp "$w/stand.sqlite" "$priv/alt"
openssl rand -hex 32 > "$priv/verwaltung"
cat > "$w/web.php" <<PHP
<?php
return ['db'=>['wechsel'=>true], 'allowed_origins'=>['chrome-extension://aaaabbbbccccddddeeeeffffgggghhhh',
    'moz-extension://*','android-app://info.tagcheck.app'], 'salt'=>'$(openssl rand -hex 32)',
    'feedback_key'=>'$(cat "$priv/verwaltung")','rate_limit'=>120];
PHP
chgrp tclab "$w/web.php"
chmod 640 "$w/web.php"
cat > backend/config.php <<'PHP'
<?php
if (PHP_SAPI === 'cli') return ['db'=>['wechsel'=>true], 'salt'=>str_repeat('x',32)];
return require '/var/lib/tagcheck-wechsel/web.php';
PHP
chmod 644 backend/config.php
nein runuser -u tc-export -- test -r "$w/web.php"
nein runuser -u tc-cron -- test -r "$w/web.php"
for rolle in tclab tc-export tc-cron; do
    for f in tor aktiv abgleich stand.sqlite a.frei; do
        runuser -u "$rolle" -- test -r "$w/$f"
        nein runuser -u "$rolle" -- test -w "$w/$f"
    done
done
runuser -u tclab -- php8.3 -d display_errors=0 -d log_errors=0 -r '
    require "backend/src/Wechsel.php";
    try {
        $tor = Wechsel::sperre("tor",false,0);
        $stand = (new Wechsel())->lesen();
        $db = Wechsel::rolle("api","a",$stand["generation"]);
        if ($db->query("SELECT COUNT(*) FROM ads")->fetchColumn()) exit(1);
        echo "M225 Rollenrechte, Journal und API-Verbindung OK\n";
    } catch (Throwable $e) {
        echo "M225 Rollenprobe ",get_class($e)," Zeile ",$e->getLine()," SQL ",(int)($e->errorInfo[1]??0),"\n";
        exit(1);
    }'
install -d -m700 -o tclab -g tclab /run/tclab/web
cat > "$priv/fpm.conf" <<'FPM'
[global]
error_log = /dev/null
[labor]
listen = /run/tclab/web/fpm.sock
listen.mode = 0600
pm = static
pm.max_children = 4
php_admin_flag[display_errors] = off
php_admin_flag[opcache.enable] = on
php_admin_value[opcache.file_update_protection] = 0
FPM
cat > "$priv/nginx.conf" <<NGINX
pid /run/tclab/web/nginx.pid;
error_log /dev/null;
events {}
http {
    access_log off;
    client_body_temp_path /run/tclab/web/body;
    fastcgi_temp_path /run/tclab/web/fcgi;
    proxy_temp_path /run/tclab/web/proxy;
    scgi_temp_path /run/tclab/web/scgi;
    uwsgi_temp_path /run/tclab/web/uwsgi;
    server {
        listen 127.0.0.1:19025;
        location = /api.php {
            include /etc/nginx/fastcgi_params;
            fastcgi_param SCRIPT_FILENAME $PWD/backend/public/api.php;
            fastcgi_pass unix:/run/tclab/web/fpm.sock;
        }
        location / { return 404; }
    }
}
NGINX
install -m600 -o tclab "$priv/fpm.conf" "$priv/nginx.conf" /run/tclab/web/
runuser -u tclab -- php-fpm8.3 -F -y /run/tclab/web/fpm.conf >/dev/null 2>&1 &
fpid=$!
runuser -u tclab -- nginx -c /run/tclab/web/nginx.conf -g 'daemon off;' >/dev/null 2>&1 &
npid=$!
for i in {1..50}; do
    if [[ -S /run/tclab/web/fpm.sock && -n $(ss -H -ltn 'sport = :19025') ]]; then break; fi
    sleep .1
done
[[ -S /run/tclab/web/fpm.sock && -n $(ss -H -ltn 'sport = :19025') ]]
cronprobe() { runuser -u tc-cron -- php8.3 backend/cron/cleanup.php >/dev/null; }
cronrechte() {
    runuser -u tc-cron -- php8.3 -d display_errors=0 -d log_errors=0 -r '
        require "backend/src/Db.php";
        $db=Db::verbinde(Db::config()["db"]);
        foreach (["SELECT message FROM general_feedback LIMIT 0","SELECT email FROM testers LIMIT 0",
            "SELECT snapshot FROM feedback LIMIT 0"] as $sql) {
            try { $db->query($sql); exit(1); }
            catch (PDOException $e) { if (!in_array($e->errorInfo[1],[1142,1143],true)) exit(2); }
        }'
}
probe() { /run/tclab/node tests/api/linux/schnittstellen.cjs "$1"; }
gesperrt() {
    [[ $(curl --noproxy '*' -sS --max-time 5 -o /dev/null -w '%{http_code}' 'http://127.0.0.1:19025/api.php?action=health') = 500 ]]
    nein cronprobe
    nein runuser -u tc-export -- /usr/local/sbin/tc-backup export
    [[ $(find "$q" -name '*.tcb' | wc -l) = "$1" ]]
}
paket() {
    [[ $(find "$q" -name '*.tcb' | wc -l) = "$1" ]]
    local datei
    datei=$(find "$q" -name '*.tcb' | sort | tail -1)
    /usr/local/sbin/tc-backup unpack "$datei" | gpg --batch --decrypt 2>/dev/null |
        python3 -I -c 'import sys; s=sys.stdin.buffer.read(); assert b"Vorschlag a" in s and (b"Vorschlag b" in s)==(sys.argv[1]!="1") and s.count(b"CREATE TABLE ")==9' "$1"
}
probe a
cronrechte
a anzeigen_check -e "INSERT INTO ads(platform,ad_id,seller_hash,last_seen) VALUES ('kleinanzeigen','870000',REPEAT('1',64),NOW()-INTERVAL 400 DAY);
INSERT INTO ad_images(ad_ref,position,dhash) SELECT id,0,1 FROM ads WHERE ad_id='870000';
INSERT INTO ad_words SELECT id,1 FROM ads WHERE ad_id='870000'"
steuerung kopie
cronprobe
[[ $(a anzeigen_check -e "SELECT COUNT(*) FROM ads WHERE ad_id='870000'") = 0 ]]
[[ $(b anzeigen_check -e "SELECT COUNT(*) FROM ads WHERE ad_id='870000'") = 1 ]]
a anzeigen_check -e "UPDATE feedback SET note='Nachlauf' WHERE ad_id='810000'"
# Ein echter Dump wird im synthetischen A kurz an genau einer Tabelle aufgehalten.
a anzeigen_check -e 'LOCK TABLES ads WRITE; DO SLEEP(6); UNLOCK TABLES' &
halter=$!
for i in {1..50}; do
    if [[ $(a -e "SELECT COUNT(*) FROM information_schema.PROCESSLIST WHERE INFO='DO SLEEP(6)'") = 1 ]]; then break; fi
    sleep .05
done
systemctl start tc-export.service &
exportpid=$!
for i in {1..100}; do if ! flock -n -x "$w/abgleich" true; then break; fi; sleep .03; done
nein flock -n -x "$w/abgleich" true
nein steuerung wechsel
wait "$halter"
wait "$exportpid"
paket 1
echo 'M225 signierter Export A und gleichzeitiger Wechsel blockiert OK'
# Eine Altsitzung überlebt die Kontosperre. Der Auftrag bleibt geschlossen.
mariadb --defaults-file="$e/client-a.cnf" -h127.0.0.1 -P3306 anzeigen_check -e 'DO SLEEP(6)' &
altpid=$!
for i in {1..50}; do
    if [[ $(a -e "SELECT COUNT(*) FROM information_schema.PROCESSLIST WHERE USER='tc25_export'") = 1 ]]; then break; fi
    sleep .05
done
nein steuerung wechsel
[[ -f $w/a.gesperrt ]]
gesperrt 1
wait "$altpid"
nein php8.3 backend/wechsel/steuern.php fortsetzen "$alt" "$(openssl rand -hex 16)"
# Fehler nach dem Markieren erzwingen, Gleichheit beim Fortsetzen erzwingen.
mv "$w/cron-b.json" "$priv/cron-b"
nein steuerung fortsetzen
[[ $(b -e "SELECT wert FROM tcstand.zeuge") = "b:+:$neu" ]]
mv "$priv/cron-b" "$w/cron-b.json"
gesperrt 1
b anzeigen_check -e "UPDATE feedback SET note='Abweichung' WHERE ad_id='810000'"
nein steuerung fortsetzen
[[ $(b anzeigen_check -e "SELECT note FROM feedback WHERE ad_id='810000'") = Abweichung ]]
b anzeigen_check -e "UPDATE feedback SET note='Nachlauf' WHERE ad_id='810000'"
steuerung fortsetzen
nein steuerung wechsel
nein mariadb --defaults-file="$e/client-a.cnf" -h127.0.0.1 -P3306 -e 'SELECT 1'
echo 'M225 Altsitzung, Auftrag, Konflikt nach Markierung und Fortsetzung OK'
probe b
cronrechte
b anzeigen_check -e "INSERT INTO general_feedback(category,message,created_utc) VALUES('idee','abgelaufen',UTC_TIMESTAMP()-INTERVAL 400 DAY)"
cronprobe
[[ $(b anzeigen_check -e "SELECT COUNT(*) FROM general_feedback") = 2 ]]
[[ $(a anzeigen_check -e "SELECT COUNT(*) FROM general_feedback") = 1 ]]
[[ $(b anzeigen_check -e "SELECT COUNT(*) FROM ads WHERE ad_id='870000'") = 0 ]]
systemctl start tc-export.service
paket 2
b -e "UPDATE tcstand.zeuge SET wert='b:-:$neu'"
gesperrt 2
b -e "UPDATE tcstand.zeuge SET wert='b:+:$neu'"
cp "$w/stand.sqlite" "$priv/aktuell"
cat "$priv/alt" > "$w/stand.sqlite"
gesperrt 2
cat "$priv/aktuell" > "$w/stand.sqlite"
# Fremde Exportrolle trotz gültiger Anmeldung und richtiger Datenbank.
cp "$e/client-b.cnf" "$priv/client"
pw=$(openssl rand -hex 32)
echo "CREATE USER 'tc25_fremd'@'127.0.0.1' IDENTIFIED BY '$pw';
GRANT SELECT ON anzeigen_check.* TO 'tc25_fremd'@'127.0.0.1';
GRANT SELECT ON tcstand.zeuge TO 'tc25_fremd'@'127.0.0.1';" | b 2>/dev/null
printf '[client]\nuser=tc25_fremd\npassword=%s\n' "$pw" > "$e/client-b.cnf"
unset pw
mariadb --defaults-file="$e/client-b.cnf" -h127.0.0.1 -P3307 anzeigen_check -e 'SELECT COUNT(*) FROM tcstand.zeuge' >/dev/null
nein systemctl start tc-export.service
cat "$priv/client" > "$e/client-b.cnf"
# Für die neue Ausfallprobe nur am nachweislich laufenden Dienst den Zähler
# der drei vorherigen Teststarts zurücksetzen. Nach dem Stopp kann er entladen sein.
systemctl is-active --quiet "$unit"
systemctl reset-failed "$unit"
systemctl stop "$unit"
gesperrt 2
systemctl start "$unit"
cronprobe
sleep 1
systemctl start tc-export.service
paket 3
kill -0 "$apid"
[[ $(a -e 'SELECT id FROM kontrolle.probe') = 25 ]]
[[ $(a -e "SELECT COUNT(*) FROM information_schema.SCHEMATA WHERE SCHEMA_NAME='tcstand'") = 0 ]]
[[ $(a anzeigen_check -e 'SELECT COUNT(*) FROM general_feedback') = 1 ]]
echo 'M225 B-Export, Fremdzugang, falscher Zeuge, altes Journal, Ausfall ohne Rückfall und Folgeexport OK'
kill -TERM "$npid" "$fpid"
systemctl stop "$unit"
mariadb-admin --no-defaults --socket=/run/mysqld/mysqld.sock -uroot shutdown
echo 'M225 Integration vollständig'
