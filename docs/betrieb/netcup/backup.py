#!/usr/bin/python3 -I
"""TagCheck-Sicherung. Bestand siehe M2.18g, separater Zielmodus erst nach M2.24-Abnahme."""
import base64
from contextlib import closing, contextmanager, ExitStack
import fcntl
import hashlib
import os
from pathlib import Path
import re
import resource
import shutil
import signal
import smtplib
import stat
import ssl
import subprocess as sp
import sys
import tempfile
import time
from email.message import EmailMessage

ETC = Path('/etc/tc-backup')
QUEUE = Path('/var/lib/tc-export')
ACK = Path('/var/lib/tc-send')
STORE = Path('/var/lib/tc-archive')
WECHSEL = Path('/var/lib/tagcheck-wechsel')
MAX = 128 * 1024**2
RESERVE = 2 * 1024**3
DB = ['--defaults-file=' + str(ETC / 'client.cnf'), '--protocol=tcp',
      '--host=127.0.0.1', '--port=3306', '--database=anzeigen_check']
TABLES = {'ads', 'ad_images', 'ad_words', 'ad_sentences', 'testers', 'feedback',
          'market_reports', 'general_feedback', 'rate_limit'}
ENV = {'PATH': '/usr/bin:/bin', 'LC_ALL': 'C', 'HOME': '/nonexistent'}


def require(ok):
    if not ok:
        raise ValueError('Prüfung fehlgeschlagen')


def run(args, **kw):
    return sp.run(args, check=True, stdout=sp.PIPE, stderr=sp.DEVNULL,
                  env=ENV, timeout=180, **kw).stdout


def syncdir(path):
    fd = os.open(path, os.O_DIRECTORY | os.O_RDONLY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def lock(path):
    fd = os.open(path, os.O_RDONLY | os.O_DIRECTORY)
    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    return fd  # Bis zum Prozessende halten.


def items(path):
    return sorted(path.glob('*.tcb'))


def capacity(path):
    require(len(items(path)) < 45 and shutil.disk_usage(path).free >= RESERVE + 2 * MAX)


def publish(tmp, target):
    # Kein Ersetzen, auch bei Namenskonflikt. Nur der eigene temporäre Link entfällt.
    with tmp.open('rb') as f:
        os.fsync(f.fileno())
    os.link(tmp, target)
    syncdir(target.parent)


def digest(f):
    return hashlib.file_digest(f, 'sha256').hexdigest()


def header(f):
    line = f.readline(160)
    m = re.fullmatch(rb'TC1 ([0-9]{10}) ([1-9][0-9]{0,8}) ([0-9a-f]{64})\n', line)
    require(m and int(m[2]) <= MAX and int(m[1]) <= time.time() + 300)
    sig = f.readline(2048)
    require(sig.endswith(b'\n'))
    with tempfile.TemporaryDirectory() as work:
        path = Path(work) / 'sig'
        path.write_bytes(base64.b64decode(sig[:-1], validate=True))
        run(['ssh-keygen', '-Y', 'verify', '-f', ETC / 'signers', '-n', 'tagcheck-db',
             '-I', 'export', '-s', path], input=line)
    return int(m[1]), int(m[2]), m[3].decode(), line + sig


def check(path):
    require(path.is_file() and not path.is_symlink())
    with path.open('rb') as f:
        stamp, length, sha, prefix = header(f)
        require(path.stat().st_size == len(prefix) + length and digest(f) == sha)
    return stamp, sha, len(prefix)


ZIEL_SQL = """SELECT @@port,@@datadir,DATABASE(),TABLE_NAME,ENGINE,tcstand.zeuge.wert
    FROM information_schema.tables CROSS JOIN tcstand.zeuge
    WHERE TABLE_SCHEMA=DATABASE() AND tcstand.zeuge.id=1
    AND @@innodb_encrypt_tables='FORCE' AND @@innodb_encrypt_log=1
    AND @@innodb_encrypt_temporary_tables=1 AND @@encrypt_tmp_files=1
    AND @@encrypt_tmp_disk_tables=1 AND @@log_bin=0
    AND @@general_log=0 AND @@slow_query_log=0
    AND @@innodb_flush_log_at_trx_commit=1"""


def stand_lesen():
    # Dasselbe Journal und derselbe Zeuge wie in M2.18d. Niemals initialisieren
    # oder bei einem offenen Auftrag auf den alten Datenbestand zurückgreifen.
    import sqlite3
    pfad = WECHSEL / 'stand.sqlite'
    require(pfad.is_file() and not pfad.is_symlink())
    with closing(sqlite3.connect(pfad.as_uri() + '?mode=ro', uri=True, timeout=2)) as journal:
        journal.execute('PRAGMA trusted_schema=OFF')
        eintraege = journal.execute('SELECT id,quelle,generation,auftrag FROM stand').fetchmany(2)
    require(len(eintraege) == 1)
    nr, quelle, generation, auftrag = eintraege[0]
    require(nr == 1 and quelle in ('a', 'b') and auftrag == '-' and re.fullmatch('[0-9a-f]{32}', generation))
    return quelle, generation


def generation_lesen(seite):
    quelle, generation = stand_lesen()
    require(quelle == seite)
    if not fehlt(ETC / 'client-a.cnf'):
        freigabe = WECHSEL / (seite + '.frei')
        require(freigabe.is_file() and not freigabe.is_symlink() and
                freigabe.read_bytes() == generation.encode() and
                fehlt(WECHSEL / ('b.frei' if seite == 'a' else 'a.frei')))
    return generation


def ziel_pruefen(db, verwaltet=False):
    generation = generation_lesen('b')
    sql = ZIEL_SQL + " AND (SELECT COUNT(*) FROM tcstand.zeuge)=1"
    if verwaltet:
        sql += " AND CURRENT_USER()='tc25_export@127.0.0.1'"
    rows = run(['mariadb', *db, '-BN', '-e', sql]).decode().splitlines()
    require(len(rows) == len(TABLES) and set(rows) == {
        f'3307\t/var/lib/mysql-tagcheck/\tanzeigen_check\t{t}\tInnoDB\tb:+:{generation}' for t in TABLES})
    return generation


@contextmanager
def lesesperre():
    # Gemeinsame Sperren bis einschließlich Veröffentlichung. Der Controller
    # nimmt zuerst abgleich exklusiv, damit kein Export den Eingang aufstaut.
    with ExitStack() as stack:
        for name in ('abgleich', 'tor', 'aktiv'):
            pfad = WECHSEL / name
            require(pfad.is_file() and not pfad.is_symlink())
            datei = stack.enter_context(pfad.open('rb'))
            fcntl.flock(datei, fcntl.LOCK_SH | fcntl.LOCK_NB)
        yield


def clientdatei(client):
    info = client.lstat()
    require(info.st_uid == 0 and info.st_gid == os.getegid() and info.st_mode == stat.S_IFREG | 0o640)
    return '--defaults-file=' + str(client)


def export_ziel(verwaltet):
    db = [clientdatei(ETC / 'client-b.cnf'), '--protocol=tcp',
          '--host=127.0.0.1', '--port=3307', '--database=anzeigen_check']
    lock(QUEUE)
    capacity(QUEUE)
    generation = ziel_pruefen(db, verwaltet)
    sichern(db, lambda: ziel_pruefen(db, verwaltet) == generation)


def export_aktiv():
    with lesesperre():
        export_ziel(True)


def fehlt(pfad):
    try:
        pfad.lstat()
    except FileNotFoundError:
        return True
    return False


def nur_altbestand():
    require(fehlt(ETC / 'client-b.cnf'))
    return None if fehlt(WECHSEL) else generation_lesen('a')


def export():
    # M2.25: getrennter A-Zugang erzwingt die Auswahl unter derselben Sperre.
    # Beide Seiten sind vorbereitet, nur die aktive SQL-Rolle darf sich anmelden.
    if not fehlt(ETC / 'client-a.cnf'):
        require(fehlt(ETC / 'client.cnf'))
        with lesesperre():
            clientdatei(ETC / 'client-b.cnf')
            quelle, generation = stand_lesen()
            if quelle == 'b':
                return export_ziel(True)
            return export_alt(generation, True)
    # Ohne Umschaltverzeichnis gilt ausschließlich die bisherige Installation.
    if fehlt(WECHSEL):
        return export_alt(None)
    with lesesperre():
        export_alt(generation_lesen('a'))


def export_alt(generation, verwaltet=False):
    lock(QUEUE)
    capacity(QUEUE)
    lesen = (lambda: generation_lesen('a')) if verwaltet else nur_altbestand
    require(lesen() == generation)
    db = [clientdatei(ETC / 'client-a.cnf'), *DB[1:]] if verwaltet else DB
    zusatz = " AND CURRENT_USER()='tc25_export@127.0.0.1'" if verwaltet else ''
    # Nur die für diese Quelle geprüften Tabellen, keine systemweiten Rechte.
    rows = run(['mariadb', *db, '-BN', '-e',
                "SELECT @@port,@@datadir,DATABASE(),TABLE_NAME,ENGINE FROM information_schema.tables "
                "WHERE TABLE_SCHEMA=DATABASE()" + zusatz]).decode().splitlines()
    require(set(rows) == {'3306\t/var/lib/mysql/\tanzeigen_check\t' + t + '\tInnoDB' for t in TABLES})
    sichern(db, lambda: lesen() == generation)


def sichern(db, noch_aktiv):
    stamp = int(time.time())
    recipient = ETC / 'recipient.gpg'
    require(hashlib.sha256(recipient.read_bytes()).hexdigest() ==
            (ETC / 'recipient.sha256').read_text().strip())
    with tempfile.TemporaryDirectory(dir=QUEUE) as work:
        data = Path(work) / 'data.gpg'
        args = ['mariadb-dump', *db[:-1], '--single-transaction', '--quick', '--hex-blob',
                '--no-tablespaces', '--skip-add-drop-table', '--skip-triggers',
                '--skip-lock-tables', 'anzeigen_check']
        with sp.Popen(args, stdout=sp.PIPE, stderr=sp.DEVNULL, env=ENV) as dump:
            try:
                # Der SQL-Strom erreicht ausschließlich GnuPG über die Pipe.
                sp.run(['gpg', '--no-options', '--homedir', work, '--batch', '--no-tty',
                        '--no-autostart', '--no-auto-key-retrieve', '--cipher-algo', 'AES256',
                        '--recipient-file', recipient, '--output', data, '--encrypt'],
                       stdin=dump.stdout, stdout=sp.DEVNULL, stderr=sp.DEVNULL,
                       check=True, env=ENV, timeout=300)
                require(dump.wait(timeout=10) == 0)
            finally:
                if dump.poll() is None:
                    dump.kill()
        length = data.stat().st_size
        require(100 < length <= MAX)
        with data.open('rb') as f:
            sha = digest(f)
        line = f'TC1 {stamp} {length} {sha}\n'.encode()
        sig = run(['ssh-keygen', '-Y', 'sign', '-n', 'tagcheck-db', '-f', ETC / 'sign'], input=line)
        tmp = Path(work) / 'paket'
        with tmp.open('xb') as f, data.open('rb') as payload:
            f.write(line + base64.b64encode(sig) + b'\n')
            shutil.copyfileobj(payload, f)
        require(check(tmp)[:2] == (stamp, sha))
        tmp.chmod(0o640)
        require(noch_aktiv())
        publish(tmp, QUEUE / f'{stamp}.tcb')


def receive():
    # Nur über den erzwungenen SSH-Befehl. Keine Pfade oder Kommandos vom Absender.
    signal.alarm(200)
    lock(STORE)
    src = sys.stdin.buffer
    stamp, length, sha, prefix = header(src)
    target = STORE / f'{stamp}.tcb'
    if not target.exists():
        capacity(STORE)
    with tempfile.TemporaryDirectory(dir=STORE) as work:
        tmp = Path(work) / 'eingang'
        with tmp.open('xb') as f:
            f.write(prefix)
            while length:
                part = src.read(min(length, 65536))
                require(part)
                f.write(part)
                length -= len(part)
            require(not src.read(1))
        require(check(tmp)[:2] == (stamp, sha))
        if not target.exists():
            publish(tmp, target)
        require(check(target)[:2] == (stamp, sha))
        syncdir(STORE)
        print(f'OK {stamp} {sha}', flush=True)


def send():
    lock(ACK)
    failed = False
    for p in items(QUEUE):
        marker = ACK / (p.name + '.ok')
        if marker.exists():
            continue
        try:
            stamp, sha, _ = check(p)
            require(p.name == f'{stamp}.tcb')
        except (ValueError, OSError, sp.SubprocessError):
            # Einen lokalen Defekt melden, intakte Folgestände trotzdem zustellen.
            failed = True
            continue
        try:
            expected = f'OK {stamp} {sha}\n'.encode()
            with p.open('rb') as f:
                result = run(['ssh', '-F', ETC / 'ssh.conf', '-T', 'tc-vault', 'put'], stdin=f)
            require(result == expected)
            with tempfile.TemporaryDirectory(dir=ACK) as work:
                tmp = Path(work) / 'ok'
                tmp.write_bytes(expected)
                publish(tmp, marker)
        except (ValueError, OSError):
            failed = True
        # Bei Verbindungsfehler keine Schleife. Nächster Versuch per Timer.
    require(not failed)


def watch(root):
    files = items(root)
    require(files and len(files) < 35 and shutil.disk_usage(root).free >= RESERVE + 2 * MAX)
    latest = 0
    for p in files:
        stamp, sha, _ = check(p)
        require(p.name == f'{stamp}.tcb')
        # Auch eine Lücke zwischen zwei gültigen Ständen melden (inklusive Zeitumstellung).
        require(not latest or 0 < stamp - latest < 26 * 3600)
        latest = stamp
        if root == QUEUE and time.time() - stamp > 3600:
            require((ACK / (p.name + '.ok')).read_bytes() == f'OK {stamp} {sha}\n'.encode())
    require(time.time() - latest < 26 * 3600)


def alert(unit):
    require(re.fullmatch(r'tc-(export|send|source|archive|probe)', unit))
    host, user, password, sender, dest = (ETC / 'smtp').read_text().splitlines()
    msg = EmailMessage()
    msg['From'], msg['To'] = sender, dest
    msg['Subject'] = 'TagCheck Sicherung: ' + unit
    msg.set_content('Sicherungsdienst prüfen. Keine automatische Löschung. Bei tc-probe nur Zustelltest.')
    with smtplib.SMTP_SSL(host, 465, timeout=20, context=ssl.create_default_context()) as mail:
        mail.login(user, password)
        require(not mail.send_message(msg))


def main():
    os.umask(0o077)
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    mode = sys.argv[1]
    require(len(sys.argv) == (3 if mode in ('alert', 'unpack') else 2))
    if mode == 'unpack':
        # Nur verifiziertes Chiffrat an ein privates Offline-Verzeichnis übergeben.
        p = Path(sys.argv[2])
        with p.open('rb') as f:
            stamp, _, offset = check(p)
            require(p.name == f'{stamp}.tcb' and os.path.samestat(os.fstat(f.fileno()), p.stat()))
            f.seek(offset)
            shutil.copyfileobj(f, sys.stdout.buffer)
    elif mode == 'alert':
        alert(sys.argv[2])
    else:
        {'export': export, 'export-aktiv': export_aktiv, 'send': send, 'receive': receive, 'source': lambda: watch(QUEUE),
         'archive': lambda: watch(STORE)}[mode]()


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        # Nur Programmstelle und Fehlerklasse, keine Kommandoargumente oder fremden Ausgaben.
        trace = exc.__traceback__
        while trace.tb_next and trace.tb_next.tb_frame.f_code.co_filename == __file__:
            trace = trace.tb_next
        sys.exit(f'TagCheck: Fehler {type(exc).__name__} in Zeile {trace.tb_lineno}')
