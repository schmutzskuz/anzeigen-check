FROM ubuntu:24.04
RUN apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    python3 mariadb-client mariadb-server openssh-client openssh-server sudo gnupg systemd >/dev/null
WORKDIR /lab
COPY docs/betrieb/netcup ./
COPY backend/schema.sql tests/api/linux/netcup-intern.sh ./
CMD ["sleep", "infinity"]
