#!/bin/bash
# Erst nach Freigabe auf genau einem Host ausführen. Keine Paketinstallation oder Aktivierung.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
[[ $EUID = 0 && $# = 1 && -f backup.py ]]
case $1 in
  quelle) jobs=(export send source); konten=(export send) ;;
  ziel) jobs=(archive); konten=(archive inbox) ;;
  *) exit 2 ;;
esac
etc=/etc/tc-backup
prog=/usr/local/sbin/tc-backup
units=/etc/systemd/system
for p in "$etc" "$prog" /etc/sudoers.d/tc-receive "$units"/tc-{export,send,source,archive}.{service,timer} "$units/tc-alert@.service"; do
    [[ ! -e $p && ! -L $p ]] || { echo 'Ziel belegt'; exit 2; }
done
for rolle in "${konten[@]}" alert; do
    ! getent passwd "tc-$rolle" >/dev/null || exit 2
    ! getent group "tc-$rolle" >/dev/null || exit 2
    [[ ! -e /var/lib/tc-$rolle && ! -L /var/lib/tc-$rolle ]] || exit 2
done
install -d -m 0755 "$etc"
install -o root -g root -m 0755 backup.py "$prog"
for rolle in "${konten[@]}" alert; do
    shell=/usr/sbin/nologin
    [[ $rolle != inbox ]] || shell=/bin/sh
    useradd --system --user-group --no-create-home --home-dir "/var/lib/tc-$rolle" --shell "$shell" "tc-$rolle"
done
if [[ $1 = quelle ]]; then
    install -d -o tc-export -g tc-send -m 2750 /var/lib/tc-export
    install -d -o tc-send -g tc-send -m 0700 /var/lib/tc-send
else
    install -d -o tc-archive -g tc-archive -m 0700 /var/lib/tc-archive
    install -d -o root -g root -m 0755 /var/lib/tc-inbox /var/lib/tc-inbox/.ssh
    echo "tc-inbox ALL=(tc-archive) NOPASSWD: $prog receive" > "$etc/sudoers"
    chmod 0440 "$etc/sudoers"
    visudo -cf "$etc/sudoers"
    install -m 0440 "$etc/sudoers" /etc/sudoers.d/tc-receive
fi

dienst() {
    local job=$1 user=$2
    cat <<EOF
[Unit]
Description=TagCheck $job
EOF
    if [[ $job != alert ]]; then echo "OnFailure=tc-alert@tc-$job.service"; fi
    cat <<EOF
[Service]
Type=oneshot
User=tc-$user
Group=tc-$user
UMask=0077
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
NoNewPrivileges=true
RestrictSUIDSGID=true
LimitCORE=0
LimitFSIZE=135M
MemorySwapMax=0
MemoryMax=192M
CPUQuota=30%
Nice=15
IOSchedulingClass=idle
TimeoutStartSec=10min
StandardOutput=null
StandardError=journal
EOF
    case $job in
      send) echo 'ReadWritePaths=/var/lib/tc-send' ;;
      export) echo 'ReadWritePaths=/var/lib/tc-export'
              echo 'IPAddressDeny=any'
              echo 'IPAddressAllow=localhost' ;;
      archive|source) echo 'PrivateNetwork=true' ;;
      alert) echo "ExecStart=$prog alert %i"; return ;;
    esac
    echo "ExecStart=$prog $job"
}
dienst alert alert > "$units/tc-alert@.service"
for job in "${jobs[@]}"; do
    case $job in
      export) user=export; zeit='*-*-* 05:00:00 Europe/Berlin' ;;
      send) user=send; zeit='*-*-* *:00,15,30,45:00' ;;
      source) user=send; zeit='*-*-* *:22:00' ;;
      archive) user=archive; zeit='*-*-* *:29:00' ;;
    esac
    dienst "$job" "$user" > "$units/tc-$job.service"
    cat > "$units/tc-$job.timer" <<EOF
[Unit]
Description=TagCheck Zeitplan $job
[Timer]
OnCalendar=$zeit
Persistent=true
RandomizedDelaySec=30
[Install]
WantedBy=timers.target
EOF
    chmod 0644 "$units/tc-$job.service" "$units/tc-$job.timer"
done
chmod 0644 "$units/tc-alert@.service"
echo 'Vorbereitet. Kein Timer gestartet.'
