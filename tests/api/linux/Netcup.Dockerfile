FROM debian:13 AS archiv
RUN apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    adduser ca-certificates gnupg iproute2 nftables openssh-server openssh-client python3 sudo \
    systemd-sysv unattended-upgrades >/dev/null && \
    systemctl disable ssh.service ssh.socket nftables.service apt-daily.timer apt-daily-upgrade.timer
WORKDIR /lab
COPY docs/betrieb/netcup/ tests/api/linux/netcup-intern.sh ./
ENV container=docker
# Ausschließlich den privaten cgroup-Namensraum des Labors einbinden.
CMD ["/bin/bash","-ec","grep -qx '0::/' /proc/self/cgroup; mount -t cgroup2 none /sys/fs/cgroup; exec /sbin/init"]

FROM ubuntu:24.04 AS datenbank
RUN apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    python3 mariadb-client mariadb-server openssh-client openssh-server sudo gnupg systemd >/dev/null
WORKDIR /lab
COPY docs/betrieb/netcup ./
COPY backend/schema.sql tests/api/linux/netcup-intern.sh ./
CMD ["sleep", "infinity"]
