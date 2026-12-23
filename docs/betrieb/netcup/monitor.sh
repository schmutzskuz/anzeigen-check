#!/bin/bash
# Einmalige Ergänzung der vorhandenen Dienste. Niemals einen Timer starten.
set +x
set -euo pipefail
umask 077
ulimit -c 0
cd "$(dirname "$0")"
[[ $EUID = 0 && $# = 1 && -f monitor.py ]]
case $1 in
    quelle) job=export; dienste=(export send source) ;;
    ziel) job=archive; dienste=(archive) ;;
    *) exit 2 ;;
esac
etc=/etc/tc-backup
prog=/usr/local/sbin/tc-monitor
units=/etc/systemd/system
alarm=$units/tc-alert@.service.d
erfolg=$units/tc-$job.service.d
probe=$units/tc-alert@tc-probe.service.d
datei=$etc/healthchecks
trap 'echo "Einrichtung gestoppt in Zeile $LINENO. Zustand prüfen, Timer auslassen." >&2' ERR
[[ $(stat -c '%U:%G:%a' "$etc") = root:root:755 ]]
[[ $(systemctl --version | awk 'NR==1 {print $2}') -ge 251 ]]
[[ $(systemctl show tc-alert@tc-"$job".service -p User --value) = tc-alert ]]
for d in "${dienste[@]}"; do
    name=tc-$d
    [[ $(systemctl show "$name.timer" -p UnitFileState --value) = disabled ]]
    for typ in service timer; do
        [[ $(systemctl show "$name.$typ" -p ActiveState --value) = inactive ]]
    done
    [[ $(systemctl show "$name.service" -p OnFailure --value) = "tc-alert@$name.service" ]]
    grep -Fxq "ExecStart=/usr/local/sbin/tc-backup $d" "$units/$name.service"
    [[ -z $(systemctl show "$name.service" -p DropInPaths --value) ]]
done
for p in "$datei" "$prog" "$alarm" "$erfolg" "$probe"; do
    [[ ! -e $p && ! -L $p ]] || { echo 'Ziel belegt. Nichts überschrieben.'; exit 2; }
done

# Nur Shell-Builtins verarbeiten die verdeckte Eingabe, kein Argument oder Export.
unset adresse
IFS= read -r -s -p 'Eigene Healthchecks-UUID-Adresse verdeckt eingeben: ' adresse
printf '\n'
printf '%s\n' "$adresse" | /usr/bin/python3 -I monitor.py pruefen
set -C
printf '%s\n' "$adresse" > "$datei"
unset adresse
[[ $(stat -c '%U:%G:%a' "$datei") = root:root:600 ]]
install -m 0755 -o root -g root monitor.py "$prog"
install -d -m 0755 -o root -g root "$alarm" "$erfolg" "$probe"
# Eigene Instanz für Erfolg. Bei identischen Handlern fehlen MONITOR_* unter systemd 255.
cat > "$alarm/70-https.conf" <<EOF
[Unit]
RefuseManualStart=yes
[Service]
ExecStart=
ExecStart=$prog $1 %i
LoadCredential=ping:$datei
UnsetEnvironment=SSLKEYLOGFILE SSL_CERT_FILE SSL_CERT_DIR
TimeoutStartSec=20s
EOF
cat > "$erfolg/70-https.conf" <<EOF
[Unit]
OnSuccess=tc-alert@ok-tc-$job.service
EOF
# Ausschließlich der Fehlerprobe erlauben, manuell zu starten.
printf '[Unit]\nRefuseManualStart=no\n' > "$probe/80-probe.conf"
chmod 0644 "$alarm/70-https.conf" "$erfolg/70-https.conf" "$probe/80-probe.conf"
systemd-analyze verify "$units/tc-alert@.service" "$units/tc-$job.service"
systemctl daemon-reload
[[ $(systemctl show "tc-$job.service" -p OnSuccess --value) = "tc-alert@ok-tc-$job.service" ]]
[[ $(systemctl show tc-alert@tc-probe.service -p RefuseManualStart --value) = no ]]
[[ $(systemctl show "tc-alert@ok-tc-$job.service" -p RefuseManualStart --value) = yes ]]
for d in "${dienste[@]}" probe "ok-tc-$job"; do
    [[ $d = ok-* ]] || d=tc-$d
    [[ $(systemctl show "tc-alert@$d.service" -p ExecStart --value) = *"$prog $1 $d"* ]]
done
echo 'HTTPS vorbereitet. Keine Meldung gesendet, keine Timer gestartet.'
