#!/bin/bash
# Eingabedateien stammen aus einem vorab authentisierten Austausch über den Administrator.
set -euo pipefail
umask 077
cd /etc/tc-backup
[[ $EUID = 0 && $# = 3 && -f $2 && ! -L $2 ]]
key() {
    ssh-keygen -lf "$1" >/dev/null || return 1
    awk 'NR!=1 || $1!="ssh-ed25519" || $2!~/^[A-Za-z0-9+\/=]+$/ {exit 1} {print $1" "$2}' "$1"
}
case $1 in
  quelle)
    [[ ! -e known_hosts && ! -e ssh.conf && ! -e signers ]]
    ip=$(python3 -I -c 'import ipaddress,sys; print(ipaddress.IPv4Address(sys.argv[1]))' "$3")
    host=$(key "$2")
    sig=$(key sign.pub)
    echo "tc-vault $host" > known_hosts
    echo "export $sig" > signers
    cat > ssh.conf <<EOF
Host tc-vault
    HostName $ip
    HostKeyAlias tc-vault
    HostKeyAlgorithms ssh-ed25519
    User tc-inbox
    Port 22
    BatchMode yes
    IdentityFile /etc/tc-backup/transport
    IdentitiesOnly yes
    IdentityAgent none
    StrictHostKeyChecking yes
    UserKnownHostsFile /etc/tc-backup/known_hosts
    GlobalKnownHostsFile /dev/null
    UpdateHostKeys no
    ClearAllForwardings yes
    RequestTTY no
    ConnectTimeout 10
    ServerAliveInterval 15
    ServerAliveCountMax 2
EOF
    chmod 0644 known_hosts signers ssh.conf
    ;;
  ziel)
    auth=/var/lib/tc-inbox/.ssh/authorized_keys
    [[ -d /var/lib/tc-inbox/.ssh && ! -e $auth && ! -e signers ]]
    sig=$(key "$2")
    transport=$(key "$3")
    [[ $sig != "$transport" ]]
    echo "export $sig" > signers
    chmod 0644 signers
    printf 'restrict,command="/usr/bin/sudo -n -u tc-archive /usr/local/sbin/tc-backup receive" %s\n' "$transport" > "$auth"
    chmod 0644 "$auth"
    ;;
  *) exit 2 ;;
esac
