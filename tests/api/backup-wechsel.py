"""M2.24: echtes SQLite-Journal, synthetische DB-Antworten, keine externen Prozesse."""
import hashlib
import os
from pathlib import Path
import runpy
import sqlite3
import stat
import sys
import tempfile
import unittest
from unittest.mock import MagicMock, patch


BETRIEB = Path(__file__).resolve().parents[2] / 'docs/betrieb'
with patch.dict(sys.modules, {'fcntl': MagicMock(), 'resource': MagicMock()}):
    b = runpy.run_path(str(BETRIEB / 'netcup/backup.py'))['export_aktiv'].__globals__


class Wechsel(unittest.TestCase):
    def setUp(self):
        self.ordner = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.journal = self.ordner / 'stand.sqlite'
        self.g = '1' * 32
        self.zeilen = [f'3307\t/var/lib/mysql-tagcheck/\tanzeigen_check\t{t}\tInnoDB\tb:+:{self.g}'
                       for t in sorted(b['TABLES'])]
        for name in ('tor', 'aktiv', 'abgleich', 'client-b.cnf'):
            (self.ordner / name).touch()
        (self.ordner / 'recipient.gpg').write_bytes(b'test')
        (self.ordner / 'recipient.sha256').write_text(hashlib.sha256(b'test').hexdigest())
        db = sqlite3.connect(self.journal)
        try:
            db.execute('CREATE TABLE stand(id,quelle,generation,auftrag)')
            db.execute("INSERT INTO stand VALUES(1,'b',?,'-')", (self.g,))
            db.commit()
        finally:
            db.close()
        self.info = MagicMock(st_uid=0, st_gid=12, st_mode=stat.S_IFREG | 0o640)
        self.enterContext(patch.object(os, 'getegid', return_value=12, create=True))
        original = Path.lstat
        def dateistatus(p):
            if p.name != 'client-b.cnf':
                return original(p)
            if self.info is None:
                raise FileNotFoundError
            return self.info
        self.enterContext(patch.object(Path, 'lstat', dateistatus))
        self.prozess = MagicMock()
        self.prozess.Popen.return_value.__enter__.return_value.wait.return_value = 0
        self.prozess.run.side_effect = self.gpg
        self.sperren = MagicMock(LOCK_SH=1, LOCK_NB=4)
        self.enterContext(patch.dict(b, ETC=self.ordner, WECHSEL=self.ordner, QUEUE=self.ordner,
                                    lock=MagicMock(), capacity=MagicMock(), sp=self.prozess,
                                    fcntl=self.sperren, run=MagicMock(side_effect=self.antwort),
                                    publish=MagicMock(), check=MagicMock(side_effect=self.signiert)))

    def antwort(self, args, **kw):
        if args[0] == 'ssh-keygen':
            return b'test'
        self.assertEqual(args[0], 'mariadb')
        return ('\n'.join(self.zeilen) + '\n').encode()

    def gpg(self, args, **kw):
        self.assertEqual(args[0], 'gpg')
        self.assertIn('AES256', args)
        args[args.index('--output') + 1].write_bytes(b'x' * 128)

    def signiert(self, path):
        kopf = path.read_bytes().splitlines()[0].split()
        return int(kopf[1]), kopf[3].decode()

    def aendern(self, sql):
        db = sqlite3.connect(self.journal)
        try:
            db.execute(sql)
            db.commit()
        finally:
            db.close()

    def gesperrt(self):
        with self.assertRaises((ValueError, OSError, sqlite3.Error)):
            b['export_aktiv']()
        b['publish'].assert_not_called()
        self.prozess.Popen.assert_not_called()

    def test_aktiver_export(self):
        vorher = self.journal.read_bytes()
        b['export_aktiv']()
        self.assertEqual(self.journal.read_bytes(), vorher)
        self.assertEqual([x.args[1] for x in self.sperren.flock.call_args_list], [5, 5, 5])
        abfragen = [x.args[0] for x in b['run'].call_args_list if x.args[0][0] == 'mariadb']
        self.assertEqual(len(abfragen), 2)
        self.prozess.Popen.assert_called_once()
        dump = self.prozess.Popen.call_args.args[0]
        self.assertEqual(dump[0], 'mariadb-dump')
        self.assertIn('--single-transaction', dump)
        for befehl in [*abfragen, dump]:
            self.assertEqual(befehl[1:5], ['--defaults-file=' + str(self.ordner / 'client-b.cnf'),
                                          '--protocol=tcp', '--host=127.0.0.1', '--port=3307'])
        b['publish'].assert_called_once()

    def test_keine_ersatzquelle(self):
        with self.assertRaises(ValueError):
            b['export']()
        b['run'].assert_not_called()
        self.aendern("UPDATE stand SET quelle='a'")
        self.gesperrt()
        b['run'].assert_not_called()

    def test_bisheriger_export(self):
        self.zeilen = [f'3306\t/var/lib/mysql/\tanzeigen_check\t{t}\tInnoDB' for t in b['TABLES']]
        self.info = None
        with patch.dict(b, WECHSEL=self.ordner / 'noch-ohne-umschaltung'):
            b['export']()
        self.assertIn('--port=3306', self.prozess.Popen.call_args.args[0])
        b['publish'].assert_called_once()

    def test_altmodus_mit_journal(self):
        self.info = None
        self.gesperrt()
        with self.assertRaises(ValueError):
            b['export']()
        self.aendern("UPDATE stand SET quelle='a', auftrag='offen'")
        with self.assertRaises(ValueError):
            b['export']()
        b['run'].assert_not_called()
        self.aendern("UPDATE stand SET auftrag='-'")
        self.zeilen = [f'3306\t/var/lib/mysql/\tanzeigen_check\t{t}\tInnoDB' for t in b['TABLES']]
        b['export']()
        b['publish'].assert_called_once()

    def test_ungueltiger_stand(self):
        for sql in ("UPDATE stand SET auftrag='offen'", "UPDATE stand SET auftrag='-', generation='x'",
                    "INSERT INTO stand VALUES(2,'b','x','-')", 'DELETE FROM stand'):
            self.aendern(sql)
            self.gesperrt()
        b['run'].assert_not_called()

    def test_kein_journal_anlegen(self):
        with patch.dict(b, WECHSEL=self.ordner / 'fehlt'):
            with self.assertRaises(ValueError):
                b['ziel_pruefen']([])
        self.assertFalse((self.ordner / 'fehlt').exists())

    def test_falsche_instanz_oder_tabelle(self):
        basis = self.zeilen
        for alt, neu in [('3307', '3306'), ('mysql-tagcheck', 'mysql'), ('anzeigen_check', 'fremd'),
                         ('InnoDB', 'Aria'), ('b:+:', 'b:-:'), (self.g, '2' * 32)]:
            self.zeilen = [z.replace(alt, neu) for z in basis]
            self.gesperrt()
        for self.zeilen in [[], basis[1:], basis + [basis[0]], basis[:-1] + [basis[0]]]:
            self.gesperrt()

    def test_konkurrierender_wechsel(self):
        self.sperren.flock.side_effect = BlockingIOError
        self.gesperrt()
        b['run'].assert_not_called()

    def test_clientrechte(self):
        self.info.st_mode |= 0o004
        self.gesperrt()
        b['run'].assert_not_called()

    def test_neue_generation_vor_freigabe(self):
        def wechsel(args, **kw):
            self.gpg(args, **kw)
            self.aendern("UPDATE stand SET generation='" + '2' * 32 + "'")
            self.zeilen = [z.replace(self.g, '2' * 32) for z in self.zeilen]
        self.prozess.run.side_effect = wechsel
        with self.assertRaises(ValueError):
            b['export_aktiv']()
        self.prozess.Popen.assert_called_once()
        b['publish'].assert_not_called()

    def test_dumpfehler(self):
        self.prozess.Popen.return_value.__enter__.return_value.wait.return_value = 1
        with self.assertRaises(ValueError):
            b['export_aktiv']()
        b['publish'].assert_not_called()

    def test_vorlagen(self):
        def zeilen(datei):
            return (BETRIEB / datei).read_text(encoding='utf8').splitlines()
        cfg = zeilen('tagcheck-db.cnf.example')
        for option in ('port=3307', 'bind_address=127.0.0.1', 'datadir=/var/lib/mysql-tagcheck',
                       'innodb_encrypt_tables=FORCE', 'innodb_flush_log_at_trx_commit=1',
                       'file_key_management=FORCE', 'innodb_encrypt_log=ON', 'skip-log-bin'):
            self.assertIn(option, cfg)
        dienst = zeilen('m224/40-datenbank.conf')
        self.assertIn('Restart=on-failure', dienst)
        self.assertIn('OnFailure=tagcheck-db-alarm.service', dienst)
        self.assertIn('SyslogLevel=alert', zeilen('m224/tagcheck-db-alarm.service'))
        self.assertEqual([z for z in zeilen('m224/90-export.conf') if z.startswith('ExecStart=')],
                         ['ExecStart=', 'ExecStart=/usr/local/sbin/tc-backup export-aktiv'])


if __name__ == '__main__':
    unittest.main()
