FROM ubuntu:24.04
# Nur die öffentlich archivierte Teilmenge des Labor-Commits. Kein produktives Image.
RUN apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    mariadb-server mariadb-client nginx php8.3-cli php8.3-fpm php8.3-mbstring php8.3-mysql \
    php8.3-sqlite3 nodejs gnupg openssl >/dev/null && \
    useradd -u 10001 --create-home --shell /bin/bash tclab && \
    install -d -o tclab -g tclab -m 700 /tc/dist/prueflauf/privat /tc/dist/prueflauf/privat/betrieb
WORKDIR /tc
COPY backend backend
COPY tests tests
COPY docs docs
USER 10001:10001
ENV TC_LAB=/tc/dist/prueflauf/privat TC_FPM=1 TC_AUSFALL=1 LC_ALL=C HOME=/home/tclab
CMD ["sleep", "infinity"]
