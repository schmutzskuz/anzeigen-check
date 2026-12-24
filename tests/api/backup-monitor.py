"""Lokale Tests ohne DNS, externe Adressen, Schlüssel oder Sicherungen."""
import os
import io
import stat
from pathlib import Path
import runpy
import socket
import ssl
import subprocess
import sys
import unittest
from unittest.mock import patch, MagicMock
from uuid import uuid4

PROGRAMM = Path(__file__).resolve().parents[2] / 'docs/betrieb/netcup/monitor.py'
monitor = runpy.run_path(str(PROGRAMM))
kennung = str(uuid4())
basis = 'https://' + monitor['HOST']
adresse = (basis + '/' + kennung).encode()


def lauf(job):
    return dict(MONITOR_UNIT=job + '.service', MONITOR_SERVICE_RESULT='success',
                MONITOR_EXIT_CODE='exited', MONITOR_EXIT_STATUS='0',
                MONITOR_INVOCATION_ID=uuid4().hex)


class Monitor(unittest.TestCase):
    def test_eingabe(self):
        for wert in (adresse, adresse + b'\n', b'', b' ', adresse + b'/start',
                     adresse + b'?x', adresse + b'/fail', adresse + b'\n\n',
                     adresse.replace(b'https:', b'http:'), adresse.replace(b'//', b'//a@'),
                     adresse.replace(b'.com', b'.com.example'), adresse + b'\r\n',
                     adresse.replace(b'.com', b'.com:443'), b'\x00' + adresse, adresse[:15]):
            prozess = subprocess.run([sys.executable, '-I', str(PROGRAMM), 'pruefen'],
                                     input=wert, capture_output=True, timeout=5)
            self.assertEqual(prozess.returncode == 0, wert in (adresse, adresse + b'\n'))
            self.assertFalse(kennung.encode() in prozess.stderr + prozess.stdout)

    def test_beide_rollen(self):
        for rolle, jobs in monitor['JOBS'].items():
            for job in jobs:
                env = lauf(job)
                status = monitor['ereignis']
                ok = 'ok-' + job
                if job in ('tc-export', 'tc-archive'):
                    self.assertEqual(status(rolle, ok, env), '')
                else:
                    self.assertRaises(ValueError, status, rolle, ok, env)
                self.assertRaises(ValueError, status, rolle, job, env)
                for feld in env:
                    ohne = env.copy()
                    del ohne[feld]
                    self.assertRaises(ValueError, status, rolle, ok, ohne)
                for feld, wert in [('MONITOR_EXIT_CODE', 'killed'), ('MONITOR_EXIT_STATUS', '1'),
                                   ('MONITOR_UNIT', 'andere.service')]:
                    self.assertRaises(ValueError, status, rolle, ok, env | {feld: wert})
                for fehler in ('timeout', 'exit-code', 'signal', 'oom-kill'):
                    env['MONITOR_SERVICE_RESULT'] = fehler
                    self.assertEqual(status(rolle, job, env), '/fail')
                    self.assertRaises(ValueError, status, rolle, ok, env)
                self.assertEqual(status(rolle, 'tc-probe', {}), '/fail')
        self.assertRaises(ValueError, status, 'ziel', 'ok-tc-export', lauf('tc-export'))

    def test_https(self):
        senden = monitor['melden']
        client = MagicMock()
        verbindung = client.return_value
        antwort = verbindung.getresponse.return_value.__enter__.return_value
        with patch.dict(senden.__globals__, HTTPSConnection=client):
            for code, text in [(200, b'OK'), (200, b'OK (not found)'), (200, b'OK (rate limited)'),
                               (200, b''), (301, b'OK'), (403, b'OK'), (503, b'OK')]:
                antwort.status = code
                antwort.read.return_value = text
                verbindung.reset_mock()
                if code == 200 and text == b'OK':
                    senden('/' + kennung, 'quelle')
                else:
                    self.assertRaises(ValueError, senden, '/' + kennung, 'quelle')
                self.assertEqual(client.call_args.args, ('hc-ping.com',))
                kontext = client.call_args.kwargs['context']
                self.assertTrue(kontext.check_hostname and kontext.verify_mode == ssl.CERT_REQUIRED)
                self.assertTrue(0 < client.call_args.kwargs['timeout'] <= 10)
                self.assertTrue(verbindung.request.call_args.args == ('GET', '/' + kennung))
                self.assertEqual(verbindung.request.call_count, 1)
                verbindung.close.assert_called_once()
            for fehler in (TimeoutError, ConnectionRefusedError, ssl.SSLCertVerificationError):
                verbindung.request.side_effect = fehler
                self.assertRaises(fehler, senden, '/' + kennung, 'quelle')

    def test_adressauswahl_und_tls(self):
        # Echte HTTPSConnection bis an die Socket- und TLS-Grenze. Keine externe Verbindung.
        host = monitor['HOST']
        ipv4 = (socket.AF_INET, socket.SOCK_STREAM, socket.IPPROTO_TCP, '', ('192.0.2.1', 443))
        ipv6 = (socket.AF_INET6, socket.SOCK_STREAM, socket.IPPROTO_TCP, '', ('2001:db8::1', 443, 0, 0))
        for rolle in ('ziel', 'quelle'):
            with self.subTest(rolle=rolle), patch('socket.getaddrinfo') as dns, \
                    patch('socket.socket') as tcp, patch.object(ssl.SSLContext, 'wrap_socket', autospec=True) as tls:
                # Ohne Familienfilter käme das nicht erreichbare IPv6-Ziel zuerst.
                dns.side_effect = lambda name, port, familie, *args: [ipv4] if familie == socket.AF_INET else [ipv6, ipv4]
                def verbinden(ip):
                    if ip == ipv6[-1]:
                        raise TimeoutError
                    self.assertEqual(ip, ipv4[-1])
                tcp.return_value.connect.side_effect = verbinden
                kanal = tls.return_value
                kanal.makefile.return_value = io.BytesIO(b'HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\nOK')
                monitor['melden']('/' + kennung + '/fail', rolle)
                self.assertEqual(dns.call_args.args[:2], (host, 443))
                if rolle == 'ziel':
                    self.assertEqual(dns.call_args.args[2], socket.AF_INET)
                    tcp.return_value.connect.assert_called_once_with(ipv4[-1])
                else:
                    self.assertEqual(dns.call_args.args[2], socket.AF_UNSPEC)
                    self.assertEqual(tcp.return_value.connect.call_count, 2)
                self.assertEqual(tls.call_args.kwargs['server_hostname'], host)
                kontext = tls.call_args.args[0]
                self.assertTrue(kontext.check_hostname and kontext.verify_mode == ssl.CERT_REQUIRED)
                self.assertEqual(kanal.sendall.call_count, 1)
                anfrage = kanal.sendall.call_args.args[0]
                self.assertTrue(anfrage.startswith(b'GET /' + kennung.encode() + b'/fail HTTP/1.1\r\n'))
                self.assertIn(b'Host: hc-ping.com\r\n', anfrage.split(b'\r\n', 1)[1])

    def test_kein_erfolg_bei_ausfall(self):
        for fehler in (socket.gaierror, TimeoutError, ssl.SSLCertVerificationError):
            with self.subTest(fehler=fehler), patch('socket.getaddrinfo') as dns, \
                    patch('socket.socket') as tcp, patch.object(ssl.SSLContext, 'wrap_socket') as tls:
                dns.return_value = [(socket.AF_INET, socket.SOCK_STREAM, socket.IPPROTO_TCP, '', ('192.0.2.2', 443))]
                if fehler is socket.gaierror:
                    dns.side_effect = fehler
                elif fehler is TimeoutError:
                    tcp.return_value.connect.side_effect = fehler
                else:
                    tls.side_effect = fehler
                self.assertRaises(fehler, monitor['melden'], '/' + kennung, 'ziel')
                dns.assert_called_once()
                tcp.return_value.sendall.assert_not_called()
                tls.return_value.sendall.assert_not_called()
                if fehler is socket.gaierror:
                    tcp.assert_not_called()
                if fehler is TimeoutError:
                    tcp.return_value.close.assert_called_once()

    def test_konfiguration(self):
        senden = MagicMock()
        with patch.dict(os.environ, lauf('tc-archive')), patch('os.fstat') as info, \
                patch.object(sys, 'argv', [str(PROGRAMM), 'ziel', 'ok-tc-archive']), \
                patch.object(sys, 'stdin') as eingabe, \
                patch.dict(monitor['main'].__globals__, melden=senden):
            info.side_effect = FileNotFoundError
            self.assertRaises(FileNotFoundError, monitor['main'])
            info.side_effect = None
            for uid, modus, daten in [(1, 0o600, adresse), (0, 0o644, adresse), (0, 0o600, b'')]:
                info.return_value.st_uid = uid
                info.return_value.st_mode = stat.S_IFREG | modus
                eingabe.buffer = io.BytesIO(daten)
                self.assertRaises(ValueError, monitor['main'])
            senden.assert_not_called()
            eingabe.buffer = io.BytesIO(adresse)
            monitor['main']()
            self.assertTrue(senden.call_args.args == ('/' + kennung, 'ziel'))


if __name__ == '__main__':
    unittest.main()
