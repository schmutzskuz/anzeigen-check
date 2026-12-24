#!/usr/bin/python3 -I
"""Nur Betriebsstatus melden. Keine Verbindung zu Datenbank, Archiv oder API."""
from http.client import HTTPSConnection
import os
import re
import socket
import ssl
import stat
import sys
import time

HOST = 'hc-ping.com'
JOBS = {'quelle': {'tc-export', 'tc-source', 'tc-send'}, 'ziel': {'tc-archive'}}


def pfad(daten):
    # Nur die unveränderte UUID-Adresse. Kein Slug, Port, Query oder fremder Host.
    basis = ('https://' + HOST).encode('ascii')
    treffer = re.fullmatch(re.escape(basis) + rb'(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\n?', daten)
    if not treffer:
        raise ValueError
    return treffer[1].decode('ascii')


def ereignis(rolle, instanz, env):
    if instanz == 'tc-probe':
        return '/fail'  # Nur ausdrücklich angeforderter Alarmtest, niemals grün.
    job = instanz.removeprefix('ok-')
    if (job not in JOBS[rolle] or env.get('MONITOR_UNIT') != job + '.service'
            or not env.get('MONITOR_INVOCATION_ID')):
        raise ValueError
    ergebnis = env.get('MONITOR_SERVICE_RESULT')
    if instanz == job and ergebnis and ergebnis != 'success':
        return '/fail'
    if (instanz == 'ok-' + job and job in ('tc-export', 'tc-archive')
            and ergebnis == 'success' and env.get('MONITOR_EXIT_CODE') == 'exited'
            and env.get('MONITOR_EXIT_STATUS') == '0'):
        return ''
    raise ValueError


def archiv_tcp(adresse, timeout, quelle):
    # Nur den TCP-Aufbau auf netcup eingrenzen. TLS, SNI und Host bleiben bei HTTPSConnection.
    if adresse != (HOST, 443) or quelle is not None:
        raise ValueError
    ende = time.monotonic() + timeout
    fehler = socket.gaierror('Keine IPv4-Adresse')
    for familie, typ, protokoll, _, ip in socket.getaddrinfo(
            HOST, 443, socket.AF_INET, socket.SOCK_STREAM, socket.IPPROTO_TCP):
        if familie != socket.AF_INET:
            continue
        rest = ende - time.monotonic()
        if rest <= 0:
            raise TimeoutError
        sock = socket.socket(familie, typ, protokoll)
        try:
            sock.settimeout(rest)
            sock.connect(ip)
            sock.settimeout(timeout)
            return sock
        except OSError as exc:
            sock.close()
            fehler = exc
    raise fehler


def melden(ziel, rolle):
    verbindung = HTTPSConnection(HOST, timeout=6, context=ssl.create_default_context())
    if rolle == 'ziel':
        # Instanzlokale TCP-Fabrik von CPython. Keine globale Änderung der Auflösung.
        verbindung._create_connection = archiv_tcp
    try:
        # Keine Weiterleitungen, Proxys, Inhalte oder Wiederholung alter Erfolge.
        verbindung.request('GET', ziel)
        with verbindung.getresponse() as antwort:
            if antwort.status != 200 or antwort.read(32).strip() != b'OK':
                raise ValueError
    finally:
        verbindung.close()


def main():
    if sys.argv[1:] == ['pruefen']:
        pfad(sys.stdin.buffer.read(128))
        return
    rolle, instanz = sys.argv[1:]
    status = ereignis(rolle, instanz, os.environ)
    # systemd öffnet die root-Datei vor dem Benutzerwechsel nur zum Lesen.
    quelle = os.fstat(0)
    if quelle.st_uid != 0 or quelle.st_mode != stat.S_IFREG | 0o600:
        raise ValueError
    melden(pfad(sys.stdin.buffer.read(128)) + status, rolle)


if __name__ == '__main__':
    try:
        main()
    except Exception as fehler:
        # Auch eine manipulierte HTTP-Antwort darf nicht im Journal landen.
        stelle = fehler.__traceback__
        while stelle.tb_next and stelle.tb_next.tb_frame.f_code.co_filename == __file__:
            stelle = stelle.tb_next
        sys.exit(f'TagCheck: Fehler {type(fehler).__name__} in Zeile {stelle.tb_lineno}')
