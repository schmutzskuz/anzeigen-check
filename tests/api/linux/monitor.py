"""Nur im kurzlebigen Debian-Container des Alarmtests. Keine externe Verbindung."""
import base64
import hashlib
from http.server import BaseHTTPRequestHandler, HTTPServer
import os
from pathlib import Path
import re
import socket
import ssl
import subprocess as sp
import sys
import threading
import time
from uuid import uuid4

if (not Path('/.dockerenv').exists() or Path.cwd() != Path('/lab')
        or os.getenv('TC_SYNTHETISCH') != '1' or os.listdir('/sys/class/net') != ['lo']):
    sys.exit('Kein isoliertes Labor')

rolle = sys.argv[1]
os.umask(0o022)
job = {'quelle': 'export', 'ziel': 'archive'}[rolle]
etc = Path('/etc/tc-backup')
host = 'hc-ping.com'
pfad = '/' + str(uuid4())
sign = etc / 'sign'
ereignisse = []


def diagnose(unit):
    journal = sp.check_output(['journalctl', '--no-pager', '-u', unit, '-o', 'cat'])
    for info in re.findall(rb'TagCheck: Fehler [A-Za-z]+ in Zeile [0-9]+|status=[0-9]+/[A-Z_]+', journal):
        print(info.decode())


def aufruf(*args, daten=None, ok=True):
    p = sp.run(args, input=daten, capture_output=True, timeout=40)
    if (p.returncode == 0) != ok:
        for zeile in p.stderr.splitlines():
            if re.fullmatch(rb'Einrichtung gestoppt in Zeile [0-9]+[.].*', zeile):
                print(zeile.split(b'.')[0].decode())
        if args[:2] == ('systemctl', 'start'):
            diagnose(args[2])
        raise RuntimeError('Unerwarteter Status ' + args[0] + ' ' + str(p.returncode))
    return p.stdout


class Empfaenger(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.headers.get('Host') != host or self.headers.get('Content-Length') or self.headers.get('Transfer-Encoding'):
            ereignisse.append('falsch')
        else:
            ereignisse.append({pfad: 'ok', pfad + '/fail': 'fehler'}.get(self.path, 'falsch'))
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'OK')


def lauf(dienst, erfolgreich):
    vorher = list(ereignisse)
    aufruf('systemctl', 'start', 'tc-' + dienst, ok=erfolgreich)
    for _ in range(100):
        if len(ereignisse) > len(vorher):
            break
        time.sleep(.1)
    time.sleep(.3)
    if ereignisse != vorher + ['ok' if erfolgreich else 'fehler']:
        handler = 'tc-alert@' + ('ok-' if erfolgreich else '') + 'tc-' + dienst + '.service'
        diagnose(handler)
        print(aufruf('systemctl', 'show', handler, '-p', 'Result', '-p', 'ExecMainStatus'))
        raise AssertionError((dienst, ereignisse))
    print(dienst, ereignisse[-1], flush=True)


aufruf('bash', 'vorbereiten.sh', rolle)
aufruf('systemctl', 'daemon-reload')
aufruf('bash', 'monitor.sh', rolle, daten=('https://' + host + pfad + '\n').encode())
assert (etc / 'healthchecks').stat().st_mode & 0o777 == 0o600
aufruf('systemctl', 'start', 'tc-alert@ok-tc-' + job, ok=False)
assert not ereignisse

with open('/etc/hosts', 'a') as datei:
    if rolle == 'ziel':
        # Nur auf IPv4 lauscht der Empfänger. IPv6 besitzt hier keinen HTTPS-Dienst.
        datei.write('\n::1 ' + host + '\n')
    datei.write('\n127.0.0.1 ' + host + '\n')
ca = '/usr/local/share/ca-certificates/labor.crt'
zertifikat = '/run/test.crt'
aufruf('openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
       '-keyout', '/run/ca.key', '-out', ca, '-subj', '/CN=TC-Labor',
       '-addext', 'basicConstraints=critical,CA:TRUE',
       '-addext', 'keyUsage=critical,keyCertSign,cRLSign')
aufruf('openssl', 'req', '-new', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=' + host,
       '-keyout', '/run/test.key', '-out', '/run/test.csr')
Path('/run/ext').write_text('basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,'
                            'keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:' + host + '\n')
aufruf('openssl', 'x509', '-req', '-in', '/run/test.csr', '-CA', ca, '-CAkey', '/run/ca.key',
       '-days', '1', '-extfile', '/run/ext', '-out', zertifikat)
server = HTTPServer(('127.0.0.1', 443), Empfaenger)
tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
tls.load_cert_chain(zertifikat, '/run/test.key')
tls.sni_callback = lambda sock, name, ctx: None if name == host else ssl.ALERT_DESCRIPTION_UNRECOGNIZED_NAME
server.socket = tls.wrap_socket(server.socket, server_side=True)
threading.Thread(target=server.serve_forever, daemon=True).start()
probe = ['systemctl', 'start', 'tc-alert@tc-probe.service']
aufruf(*probe, ok=False)
assert not ereignisse
aufruf('update-ca-certificates')
with socket.create_connection((host, 443), timeout=5) as sock:
    with ssl.create_default_context().wrap_socket(sock, server_hostname=host) as test:
        print('Lokaler TLS-Handshake', test.version(), flush=True)
        test.sendall(b'HEAD / HTTP/1.0\r\n\r\n')
        while test.recv(1024):
            pass
aufruf(*probe)
assert ereignisse == ['fehler']

aufruf('ssh-keygen', '-q', '-t', 'ed25519', '-N', '', '-f', sign)
(etc / 'signers').write_bytes(b'export ' + (etc / 'sign.pub').read_bytes())
if rolle == 'quelle':
    # Nur die beiden DB-Kommandoausgaben simulieren, alle folgenden Schritte sind echt.
    tabellen = 'ads ad_images ad_words ad_sentences testers feedback market_reports general_feedback rate_limit'
    for name, inhalt in [('mariadb', ''.join('3306\t/var/lib/mysql/\tanzeigen_check\t' + t +
                                            '\tInnoDB\n' for t in tabellen.split())),
                         ('mariadb-dump', 'SELECT 1;\n')]:
        datei = Path('/usr/bin') / name
        with datei.open('x') as f:
            f.write("#!/bin/sh\nprintf '%s' '" + inhalt + "'\n")
        datei.chmod(0o755)
    gpg = ['gpg', '--homedir', '/run/labor', '--batch']
    Path('/run/labor').mkdir(mode=0o700)
    aufruf(*gpg, '--pinentry-mode', 'loopback', '--passphrase', '', '--quick-gen-key',
           'Labor <labor@example.invalid>', 'rsa2048', 'encr', '1d')
    empfaenger = aufruf(*gpg, '--export')
    (etc / 'recipient.gpg').write_bytes(empfaenger)
    (etc / 'recipient.sha256').write_text(hashlib.sha256(empfaenger).hexdigest())
    aufruf('chown', 'tc-export', sign)
    lauf(job, True)
    assert len(list(Path('/var/lib/tc-export').glob('*.tcb'))) == 1
    datei.write_text('#!/bin/sh\nexit 1\n')
    lauf(job, False)
    assert len(list(Path('/var/lib/tc-export').glob('*.tcb'))) == 1
    lauf('send', False)  # Kein SSH-Ziel konfiguriert.
else:
    lauf(job, False)  # Leer.
    for alter in (27, 1):
        zeit = int(time.time()) - alter * 3600
        paket = Path('/var/lib/tc-archive') / f'{zeit}.tcb'
        daten = os.urandom(256)
        zeile = f'TC1 {zeit} 256 {hashlib.sha256(daten).hexdigest()}\n'.encode()
        sig = aufruf('ssh-keygen', '-Y', 'sign', '-n', 'tagcheck-db', '-f', sign, daten=zeile)
        paket.write_bytes(zeile + base64.b64encode(sig) + b'\n' + daten)
        lauf(job, alter == 1)
        if alter == 27:
            paket.rename('/lab/alt')
    with paket.open('ab') as datei:
        datei.write(b'x')
    lauf(job, False)

server.shutdown()
server.server_close()
aufruf(*probe, ok=False)
assert pfad.encode() not in aufruf('journalctl', '--no-pager')
assert aufruf('systemctl', 'show', 'tc-' + job + '.timer', '-p', 'ActiveState', '--value').strip() == b'inactive'
print('TLS, Ausfall, Journal und inaktiver Timer geprüft')
