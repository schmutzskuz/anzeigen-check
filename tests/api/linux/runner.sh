#!/bin/bash
# Ausschließlich für eine frische GitHub-VM. Keine Übernahme lokaler Konfigurationen.
set -euo pipefail
trap 'echo "Abbruch bei Vorbereitung, Zeile $LINENO" >&2' ERR
[[ $EUID = 0 && $1 = github-hosted && $SUDO_USER = runner && -d /home/runner/work/_temp ]]
[[ -x $2 && $(cat /proc/1/comm) = systemd && ! -e /etc/psa && ! -e /usr/local/psa ]]
grep -qx 'VERSION_ID="24.04"' /etc/os-release
[[ $(findmnt -no FSTYPE /run) = tmpfs && $(findmnt -no FSTYPE /dev/shm) = tmpfs ]]
[[ -z $(swapon --noheadings --show=NAME) ]] || echo 'Runner verwendet Swap, Testdienste mit MemorySwapMax=0'
for p in /var/lib/tclab /run/tclab /var/lib/mysql-tagcheck /etc/tagcheck-db /etc/tagcheck-backup /var/backups/tagcheck-db /run/tagcheck-db /etc/cron.d/tclab; do
    [[ ! -e $p && ! -L $p ]]
done
for u in tclab tagcheck-db tagcheck-backup; do
    if getent passwd "$u" >/dev/null || getent group "$u" >/dev/null; then exit 1; fi
done
# Die Ubuntu-Pakete dürfen keine Standarddienste automatisch starten.
if [[ ! -e /usr/sbin/policy-rc.d ]]; then
    printf '#!/bin/sh\nexit 101\n' > /usr/sbin/policy-rc.d
    chmod 755 /usr/sbin/policy-rc.d
fi
apt-get update -qq
extra=()
if [[ ${3:-} == true ]]; then extra=(php8.3-sqlite3); fi
apt-get install -y -qq --no-install-recommends mariadb-server mariadb-client nginx php8.3-cli \
    php8.3-fpm php8.3-mbstring php8.3-mysql cron gnupg openssl "${extra[@]}" >/dev/null
mariadbd --no-defaults --version
php8.3 -v | head -1
php8.3 -r 'exit(extension_loaded("pdo_mysql") && extension_loaded("mbstring") && extension_loaded("ctype") ? 0 : 1);'
nginx -v
php-fpm8.3 -v | head -1
"$2" --version
test -r /usr/lib/mysql/plugin/file_key_management.so
for u in tclab tagcheck-db tagcheck-backup; do
    useradd --system --no-create-home --user-group --shell /usr/sbin/nologin "$u"
done
install -d -m 755 /var/lib/tclab /run/tclab
cp -R backend tests docs /var/lib/tclab/
ln -s "$2" /run/tclab/node
install -d -m 700 -o tclab -g tclab /var/lib/tclab/dist/prueflauf/privat
touch /run/tclab/isolation
