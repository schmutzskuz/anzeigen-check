"""Lokale Tests ohne DNS, externe Adressen, Schlüssel oder Sicherungen."""
import os
from pathlib import Path
import runpy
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
                    senden('/' + kennung)
                else:
                    self.assertRaises(ValueError, senden, '/' + kennung)
                self.assertEqual(client.call_args.args, ('hc-ping.com',))
                kontext = client.call_args.kwargs['context']
                self.assertTrue(kontext.check_hostname and kontext.verify_mode == ssl.CERT_REQUIRED)
                self.assertTrue(0 < client.call_args.kwargs['timeout'] <= 10)
                self.assertTrue(verbindung.request.call_args.args == ('GET', '/' + kennung))
                self.assertEqual(verbindung.request.call_count, 1)
                verbindung.close.assert_called_once()
            for fehler in (TimeoutError, ConnectionRefusedError, ssl.SSLCertVerificationError):
                verbindung.request.side_effect = fehler
                self.assertRaises(fehler, senden, '/' + kennung)

    def test_fehlende_datei(self):
        with patch.dict(os.environ, lauf('tc-archive') | {'CREDENTIALS_DIRECTORY': str(PROGRAMM)}), \
                patch.object(sys, 'argv', [str(PROGRAMM), 'ziel', 'ok-tc-archive']), \
                patch.dict(monitor['main'].__globals__, melden=MagicMock()):
            self.assertRaises(OSError, monitor['main'])


if __name__ == '__main__':
    unittest.main()
