// Manueller Probelauf. Nur neue lokale Datadirs, keine TCP-Verbindung, keine echten Daten.
'use strict';
const H = require('../hilfe.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { randomBytes, createHash } = require('node:crypto');
const { setTimeout: warte } = require('node:timers/promises');
const win = process.platform === 'win32';
if (!process.env.TC_LAB || (win && !process.env.TC_GIT)) H.ueberspringe('Laborpfad fehlt');
const pfad = p => fs.realpathSync(p).replaceAll('\\', '/');
const basis = pfad(process.env.TC_LAB);
if (!basis.startsWith(pfad(H.WURZEL) + '/dist/prueflauf/') || !/^[\w:/.-]+$/.test(basis)
    || (!win && (process.platform !== 'linux' || !process.getuid() || (fs.statSync(basis).mode & 0o077)))) {
  throw Error('Nur im privaten Testverzeichnis unter dist/prueflauf und ohne root');
}
process.umask(0o077);
const tmp = pfad(fs.mkdtempSync(basis + '/probe-'));
const trezor = win ? tmp : fs.mkdtempSync('/dev/shm/tc-gpg-');
const server = win ? basis + '/mariadb-10.11.14-winx64' : '/usr';
const git = win ? pfad(process.env.TC_GIT) : '';
const db = name => win ? server + '/bin/' + name + '.exe' : '/usr/' + (name === 'mariadbd' ? 'sbin/' : 'bin/') + name;
const gpg = win ? git + '/usr/bin/gpg.exe' : '/usr/bin/gpg';
const openssl = win ? git + '/mingw64/bin/openssl.exe' : '/usr/bin/openssl';
const env = { HOME: tmp, TMP: tmp, TEMP: tmp, TMPDIR: tmp, LC_ALL: 'C', PATH: process.env.PATH };
if (win) Object.assign(env, { SystemRoot: process.env.SystemRoot, USERPROFILE: tmp, APPDATA: tmp });
const opt = { cwd: tmp, windowsHide: true, env };
const lesen = p => fs.readFileSync(H.WURZEL + '/' + p, 'utf8');
const speichern = (p, wert) => fs.writeFileSync(p, wert, { flag: 'wx', mode: 0o600 });
const hash = daten => createHash('sha256').update(daten).digest('hex');
const zufall = () => randomBytes(32).toString('hex');
const marker = 'LABOR_' + zufall().slice(0, 12);
function fordere(ok, grund) { if (!ok) throw Error(grund); }

// Weder Kommandozeilen, SQL-Ausgaben noch Schlüssel im Fehlerbericht.
function lauf(prog, args, input, fehler) {
  const r = spawnSync(prog, args, { ...opt, timeout: 60000, maxBuffer: 8 * 1024 ** 2, input });
  fordere(!r.error && r.status !== null, 'Werkzeug nicht verfügbar oder Zeitlimit');
  if (fehler) {
    fordere(r.status !== 0 && fehler.test(r.stderr.toString()), 'Erwartete Abweisung fehlt');
    return;
  }
  fordere(r.status === 0, 'Fehler in ' + path.basename(prog) + ' (' + r.status + ')');
  return r.stdout;
}

const privat = trezor + '/priv', publicDir = tmp + '/pub';
const pgPfad = dir => win ? '/' + dir[0].toLowerCase() + dir.slice(2) : dir;
const pg = (dir, args, input, fehler) => lauf(gpg,
  ['--no-options', '--homedir', pgPfad(dir), '--batch', '--no-tty', '--no-auto-key-retrieve', ...args], input, fehler);
function empfaenger() {
  fs.mkdirSync(privat);
  fs.mkdirSync(publicDir);
  // Einmalige Testidentität, niemals für echte Sicherungen verwenden.
  pg(privat, ['--pinentry-mode', 'loopback', '--passphrase', '', '--quick-gen-key',
    'Labor <probe@example.invalid>', 'rsa3072', 'cert,sign', '1d']);
  const id = pg(privat, ['--with-colons', '--list-keys']).toString().match(/^fpr:+([0-9A-F]{40}):/m)?.[1];
  fordere(id, 'Testidentität');
  pg(privat, ['--pinentry-mode', 'loopback', '--passphrase', '', '--quick-add-key', id, 'rsa3072', 'encrypt', '1d']);
  const empfaengerDatei = publicDir + '/empfaenger.gpg';
  speichern(empfaengerDatei, pg(privat, ['--export', id]));
  fordere(!pg(publicDir, ['--with-colons', '--list-secret-keys']).length, 'Privater Schlüssel im Exportbereich');
  return pgPfad(empfaengerDatei);
}
function sichern(daten, dateipfad, name) {
  const datei = tmp + '/' + name + '.gpg';
  const paket = pg(publicDir, ['--no-autostart', '--cipher-algo', 'AES256',
    '--recipient-file', dateipfad, '--output', '-', '--encrypt'], daten);
  fordere(paket.length > 100 && !paket.includes(marker), 'Export');
  speichern(datei, paket);
  const summe = hash(paket);
  const kopie = fs.readFileSync(datei);
  fordere(hash(kopie) === summe, 'Transport');
  const lesen = ['--output', '-', '--decrypt'];
  pg(publicDir, lesen, kopie, /secret key|decryption failed/i);
  const defekt = Buffer.from(kopie);
  defekt[defekt.length - 9] ^= 1;
  pg(privat, lesen, defekt, /manipulated|integrity|bad data|decryption failed|invalid packet/i);
  const sql = pg(privat, lesen, kopie);
  fordere(sql.equals(daten), 'Inhalt des Exports');
  console.log(name, 'AES256, privater Schlüssel getrennt, Beschädigung erkannt, Restore bytegleich');
  return sql;
}

// Beim Windows-Test ausschließlich eine zufällige Named Pipe, unter Linux ein privater Socket.
const socket = win ? 'tc' + zufall().slice(0, 32) : tmp + '/db.sock';
const client = user => ['--no-defaults', '--protocol=' + (win ? 'pipe' : 'socket'),
  '--socket=' + socket, '--user=' + user, '--default-character-set=utf8mb4'];
const abfrage = (q, user = 'root', fehler) => lauf(db('mariadb'),
  [...client(user), '--batch', '-N'], q, fehler)?.toString().replaceAll('\r', '').trim();
const tabellen = ['ads', 'ad_images', 'ad_words', 'ad_sentences', 'testers', 'feedback',
  'market_reports', 'general_feedback', 'rate_limit'];
let prozess, verbunden = false;
function sql(q, user, fehler) {
  fordere(verbunden && prozess.exitCode === null, 'Keine geprüfte Laborinstanz');
  return abfrage('USE tcprobe;\n' + q, user, fehler);
}
function initialisiere(dir) {
  fordere(!fs.existsSync(dir), 'Ziel belegt');
  lauf(db('mariadb-install-db'), win ? ['--datadir=' + dir, '--skip-networking', '--silent']
    : ['--no-defaults', '--datadir=' + dir, '--auth-root-authentication-method=normal', '--skip-test-db']);
}
function schluessel(name) {
  const weg = trezor + '/' + name;
  speichern(weg, zufall());
  const material = '1;' + zufall() + '\n2;' + zufall() + '\n';
  speichern(tmp + '/' + name + '.enc', lauf(openssl, ['enc', '-aes-256-cbc', '-salt', '-md', 'sha1',
    '-pass', 'file:' + weg], material));
  return weg;
}
async function starten(dir, key = '', fehlt = false) {
  const optionen = lesen('docs/betrieb/tagcheck-db.cnf.example').split(/\r?\n/)
    .filter(z => /^(?:innodb_|encrypt_|file_key_management(?:=|_encryption_algorithm)|plugin_load_add|skip-|general_log|slow_query_log|local_infile)/.test(z))
    .map(z => '--' + z);
  const args = ['--no-defaults', '--datadir=' + dir, '--tmpdir=' + tmp, '--skip-networking',
    '--socket=' + socket, '--pid-file=' + tmp + '/db.pid', '--innodb-buffer-pool-size=64M',
    '--innodb-log-file-size=16M', '--innodb-fast-shutdown=0'];
  if (win) args.push('--console', '--enable-named-pipe', '--basedir=' + server, '--plugin-dir=' + server + '/lib/plugin');
  if (key) args.push(...optionen, '--file-key-management-filename=' + tmp + '/' + path.basename(key) + '.enc',
    '--file-key-management-filekey=FILE:' + key + (fehlt ? '.fehlt' : ''));
  prozess = spawn(db('mariadbd'), args, { ...opt, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  for (const strom of [prozess.stdout, prozess.stderr]) strom.on('data', d => { log = (log + d).slice(-4096); });
  for (let i = 0; i < 300; i++) {
    await warte(100);
    if (prozess.exitCode !== null) {
      fordere(fehlt && prozess.exitCode !== 0 && /file_key_management|filekey|\.fehlt/i.test(log), 'Startfehler');
      console.log('Ohne Entsperrwert kein Start');
      return;
    }
    if (!log.includes('ready for connections')) continue;
    const [dat, tcpAus, version, kanal] = abfrage('SELECT @@datadir,@@skip_networking,@@version,@@socket').split('\t');
    const erwartet = win ? /^10\.11\.14-MariaDB/ : /^10\.11\.\d+-MariaDB/;
    fordere(pfad(dat) === pfad(dir) && tcpAus === '1' && kanal === socket && erwartet.test(version),
      'Isolation oder Version abweichend');
    verbunden = true;
    fordere(!fehlt, 'Start ohne Entsperrwert');
    console.log(path.basename(dir), version, 'TCP aus');
    return;
  }
  throw Error('Startzeit überschritten');
}
async function stoppen() {
  if (!prozess || prozess.exitCode !== null) return;
  try {
    if (verbunden) {
      lauf(db('mariadb-admin'), [...client('root'), 'shutdown']);
      for (let i = 0; i < 150 && prozess.exitCode === null; i++) await warte(100);
    }
    fordere(prozess.exitCode === 0, 'Kein reguläres Ende der Testinstanz');
  } finally {
    verbunden = false;
    if (prozess.exitCode === null) prozess.kill();
  }
}
function importieren(inhalt) {
  fordere(verbunden, 'Falscher Import');
  abfrage('CREATE DATABASE tcprobe DEFAULT CHARACTER SET utf8mb4');
  sql(inhalt.toString());
}
function exportieren() {
  fordere(verbunden, 'Falscher Export');
  const daten = lauf(db('mariadb-dump'), [...client('root'), '--single-transaction',
    '--quick', '--hex-blob', '--routines', '--events', '--triggers', '--skip-add-drop-table', 'tcprobe']);
  fordere(daten.includes(marker), 'Testdatensatz fehlt');
  return daten;
}
// Den echten Pipeline-Abschnitt der Vorlage mit dem lokalen Socket prüfen.
// Anmeldung, Hostprüfung und Verzeichnisse des späteren Dienstes bleiben außen vor.
function exportProbe(empfaenger, extern = false) {
  const vorlage = lesen('docs/betrieb/tagcheck-backup.sh.example').replaceAll('\r', '');
  const probe = vorlage.match(/^probe="(SELECT [^"]+)"/m)?.[1];
  // Das externe Backup muss schon vor der Migration auf der bisherigen Quelle funktionieren.
  // Ausschließlich im Labor ersetzt die bereits verifizierte lokale Pipe den TCP-Endpunkt.
  const vorpruefung = extern ? probe?.replace("@@innodb_encrypt_tables='FORCE' AND @@innodb_encrypt_log=1",
    "@@innodb_encrypt_tables='OFF' AND @@innodb_encrypt_log=0") : probe;
  fordere(verbunden && vorpruefung && sql(vorpruefung.replace('anzeigen_check', 'tcprobe')
    .replace('@@datadir=\'/var/lib/mysql-tagcheck/\' AND @@port=3307', '@@skip_networking=1')) === '1', 'Exportvorprüfung');
  const teil = vorlage.slice(vorlage.indexOf('mariadb-dump "'));
  fordere(teil.startsWith('mariadb-dump "') && !teil.includes('127.0.0.1'), 'Exportvorlage');
  const bash = win ? git + '/bin/bash.exe' : '/bin/bash';
  // Das Projektschema hat keine Routinen, Trigger oder Events. Die Minimalvariante
  // setzt eine unabhängige Bestätigung dieses Bestands vor dem Einsatz voraus.
  sql("CREATE USER 'export'@'localhost'; GRANT SELECT ON tcprobe.* TO 'export'@'localhost';");
  sql('DELETE FROM ads WHERE 0', 'export', /1142|1143/);
  let externesPaket;
  for (const art of extern ? ['nurLesen', 'dumpfehler', 'ohneSchluessel'] : ['ok', 'nurLesen', 'dumpfehler', 'ohneSchluessel']) {
    const minimal = extern || art === 'nurLesen';
    const ausgabe = tmp + '/' + art;
    fs.mkdirSync(ausgabe);
    const vorbereitung = minimal ? teil.replace('--triggers --routines --events', '--skip-triggers') : teil;
    const befehl = vorbereitung.replace('--skip-triggers', extern ? '--skip-triggers --skip-lock-tables' : '--skip-triggers')
      .replace('anzeigen_check', art === 'dumpfehler' ? 'tcfehlt' : 'tcprobe')
      .replace('mariadb-dump', '"$1"').replace('gpg --no-options', '"$2" --no-options')
      .replace('/run/tagcheck-backup', '"$3"').replace('/etc/tagcheck-backup/empfaenger.gpg', '"$4"');
    const script = 'set -euo pipefail\numask 077\ncd "$5"\ndb=("${@:6}")\n' + befehl;
    const r = spawnSync(bash, ['--noprofile', '--norc', '-c', script, 'test', pgPfad(db('mariadb-dump')),
      pgPfad(gpg), pgPfad(publicDir), art === 'ohneSchluessel' ? empfaenger + '.fehlt' : empfaenger,
      pgPfad(ausgabe), ...client(minimal ? 'export' : 'root')], { ...opt, timeout: 30000 });
    const ok = art === 'ok' || art === 'nurLesen';
    fordere(!r.error && r.status !== null && (r.status === 0) === ok
      && fs.existsSync(ausgabe + '/EXPORT_OK') === ok, 'Pipeline ' + art);
    if (ok) {
      const paket = fs.readFileSync(ausgabe + '/daten.sql.gpg');
      if (extern) externesPaket = paket;
      fordere(fs.readFileSync(ausgabe + '/SHA256SUMS', 'utf8').trim() === hash(paket) + ' *daten.sql.gpg', 'Prüfsumme');
      const dump = pg(privat, ['--output', '-', '--decrypt'], paket).toString();
      fordere(dump.includes(marker) && tabellen.every(t =>
        dump.includes('CREATE TABLE `' + t + '`') && dump.includes('INSERT INTO `' + t + '`')), 'Datenstrom');
    }
  }
  console.log('Dump direkt an GnuPG, auch mit reinem SELECT, beide Fehlerpfade ohne Freigabemarke');
  return externesPaket;
}
function stand() {
  return hash(sql(tabellen.map(t => 'SELECT * FROM ' + t + ' ORDER BY 1,2;').join('\n') +
    'SELECT TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX,COLUMN_NAME,NON_UNIQUE FROM information_schema.statistics ' +
    'WHERE table_schema=DATABASE() ORDER BY 1,2,3; SELECT TABLE_NAME,COLUMN_NAME,REFERENCED_TABLE_NAME,' +
    'REFERENCED_COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE table_schema=DATABASE() ' +
    'AND referenced_table_name IS NOT NULL ORDER BY 1,2;'));
}
async function abnehmen(erwartet) {
  fordere(stand() === erwartet, 'Daten, Indizes oder Fremdschlüssel');
  fordere(sql("SELECT PLUGIN_STATUS FROM information_schema.plugins WHERE PLUGIN_NAME='file_key_management'") === 'ACTIVE', 'Plugin');
  fordere(sql('SELECT @@innodb_encrypt_tables,@@innodb_encrypt_log,@@innodb_encrypt_temporary_tables,' +
    '@@encrypt_tmp_files,@@encrypt_tmp_disk_tables,@@encrypt_binlog,@@log_bin,@@general_log,@@slow_query_log,' +
    '@@innodb_undo_tablespaces,@@aria_used_for_temp_tables,@@local_infile') === 'FORCE\t1\t1\t1\t1\t1\t0\t0\t0\t0\t1\t0', 'Schalter');
  fordere(sql('CHECK TABLE ' + tabellen.join(',')).split('\n').filter(z => z.endsWith('\tstatus\tOK')).length === 9, 'Tabellen');
  const soll = ['innodb_system', ...tabellen.map(t => 'tcprobe/' + t)];
  for (let i = 0; i < 150; i++) {
    const ist = sql('SELECT NAME FROM information_schema.INNODB_TABLESPACES_ENCRYPTION WHERE ENCRYPTION_SCHEME=1 ' +
      'AND MIN_KEY_VERSION>0 AND CURRENT_KEY_VERSION>0 AND ROTATING_OR_FLUSHING=0').split('\n');
    if (soll.every(t => ist.includes(t))) return;
    await warte(200);
  }
  throw Error('Verschlüsselung unvollständig');
}

// Nur das Testobjekt fängt die vom echten PHP-Cron erzeugten SQL-Befehle ab.
// Damit läuft auch unter Windows kein PDO-Verbindungsversuch gegen einen Standardport.
function bereinigung() {
  const php = win ? require('./umgebung.cjs').PHP() : '/usr/bin/php';
  fs.mkdirSync(tmp + '/cron');
  fs.mkdirSync(tmp + '/src');
  speichern(tmp + '/cron/cleanup.php', lesen('backend/cron/cleanup.php'));
  speichern(tmp + '/src/Db.php', `<?php
class Db {
    public static function config() { return ['db' => []]; }
    public static function verbinde($db) { return new self(); }
    public function exec($q) { echo $q . ";\\n"; return 0; }
    public function prepare($q) { return new class($q) {
        public function __construct(private string $q) {}
        public function execute($a) { echo str_replace('?', (string)(int)$a[0], $this->q) . ";\\n"; }
        public function rowCount() { return 0; }
    }; }
}`);
  const zeilen = lauf(php, ['-n', tmp + '/cron/cleanup.php']).toString().split(/\r?\n/)
    .filter(z => /^(DELETE FROM|UPDATE) /.test(z));
  fordere(zeilen.length === 8, 'Cron-Abfragen');
  sql("CREATE USER 'pflege'@'localhost';" +
    ['ads', 'ad_sentences', 'feedback', 'testers', 'market_reports', 'general_feedback', 'rate_limit']
      .map(t => "GRANT SELECT,DELETE ON tcprobe." + t + " TO 'pflege'@'localhost';").join('\n') +
    "GRANT UPDATE(daily_slot) ON tcprobe.general_feedback TO 'pflege'@'localhost';");
  sql('SELECT * FROM mysql.user', 'pflege', /1142|1143/);
  sql('CREATE TABLE unerlaubt(i INT)', 'pflege', /1142/);
  sql('UPDATE general_feedback SET message=message WHERE 0', 'pflege', /1142|1143/);
  sql(zeilen.join('\n'), 'pflege');
  for (const t of tabellen) fordere(sql('SELECT COUNT(*) FROM ' + t) === '1', 'Frist ' + t);
  fordere(sql('SELECT message,daily_slot IS NULL FROM general_feedback') === marker + '\t1', 'Slot');
  const vorher = stand();
  sql(zeilen.join('\n'), 'pflege');
  fordere(stand() === vorher, 'Zweiter Cronlauf');
  console.log('Acht Cron-Anweisungen, Kaskaden, Tageswechsel, Wiederholung und Rechte geprüft');
}
function fuellen() {
  for (const id of [1, 2]) {
    const zeit = id === 1 ? 'NOW()' : 'NOW() - INTERVAL 400 DAY';
    const hex = "REPEAT('" + id + "',64)";
    sql(`INSERT INTO ads(platform,ad_id,seller_hash,last_seen) VALUES ('tc','${id}',${hex},${zeit});
      INSERT INTO ad_images(ad_ref,position,dhash) VALUES (${id},0,17);
      INSERT INTO ad_words VALUES (${id},18);
      INSERT INTO ad_sentences(platform,ad_id,sentence_hash,seller_key,last_seen) VALUES('tc','${id}',19,${hex},${zeit});
      INSERT INTO market_reports VALUES ('tc',11,${hex},1600,8,${zeit});
      INSERT INTO testers(email,lang,created_at) VALUES ('test${id}@example.invalid','de',${zeit});
      INSERT INTO rate_limit VALUES(${hex},UNIX_TIMESTAMP(${zeit}),1);
      INSERT INTO feedback(platform,ad_id,reporter_hash,client,version,verdict,score,reasons,snapshot,updated_at)
        VALUES('tc','${id}',${hex},'chrome','2.0.0','passt',70,'[]','{}',${zeit});
      INSERT INTO general_feedback(category,message,created_utc,daily_slot)
        VALUES ('idee','${id === 1 ? marker : 'alt'}',UTC_TIMESTAMP() - INTERVAL ${id === 1 ? 2 : 181} DAY,UNHEX(${hex}));`);
  }
}
async function probe() {
  if (process.argv[2] === '--nur-exportquelle') {
    // Nur die neue SQL-Abfrage mit den späteren Leserechten. Der Test bleibt ohne TCP.
    const ablauf = lesen('docs/betrieb/netcup/backup.py');
    const pruefung = ablauf.match(/ZIEL_SQL = """(SELECT [\s\S]+?)"""/)?.[1];
    fordere(pruefung && !pruefung.includes(';'), 'Herkunftsabfrage');
    const dir = tmp + '/exportziel';
    initialisiere(dir);
    await starten(dir, schluessel('testwert'));
    importieren(lesen('backend/schema.sql'));
    const zeuge = 'b:+:' + zufall().slice(0, 32);
    sql("CREATE DATABASE tcstand; CREATE TABLE tcstand.zeuge(id INT PRIMARY KEY, wert CHAR(36)) ENGINE=InnoDB;" +
      "INSERT INTO tcstand.zeuge VALUES(1,'" + zeuge + "'); CREATE USER 'export'@'localhost';" +
      "GRANT SELECT ON tcprobe.* TO 'export'@'localhost'; GRANT SELECT ON tcstand.zeuge TO 'export'@'localhost';");
    const zeilen = sql(pruefung, 'export').split('\n').map(z => z.split('\t').slice(2).join('\t')).sort();
    const soll = tabellen.map(t => ['tcprobe', t, 'InnoDB', zeuge].join('\t')).sort();
    fordere(JSON.stringify(zeilen) === JSON.stringify(soll), 'Tabellen und aktiver Zeuge');
    sql('UPDATE tcstand.zeuge SET wert=wert WHERE 0', 'export', /1142/);
    sql('DELETE FROM feedback WHERE 0', 'export', /1142/);
    sql('DELETE FROM tcstand.zeuge');
    fordere(sql(pruefung, 'export') === '', 'Ohne Zeugen gesperrt');
    await stoppen();
    console.log('OK: Herkunftsabfrage, neun Tabellen, Export nur lesend, fehlender Zeuge, regulär beendet');
    return;
  }
  const dateipfad = empfaenger();
  const quelle = tmp + '/quelle', ziel = tmp + '/ziel', ersatz = tmp + '/ersatz';
  initialisiere(quelle);
  await starten(quelle);
  importieren(lesen('backend/schema.sql'));
  fuellen();
  const erwartet = stand();
  if (process.argv[2] === '--extern') {
    const paket = exportProbe(dateipfad, true);
    fordere(stand() === erwartet && !paket.includes(marker), 'Quellvergleich und Verschlüsselung');
    await stoppen();
    const kopie = require('./backup-ziel.cjs')(tmp, paket);
    const entschluesseln = ['--output', '-', '--decrypt'];
    pg(publicDir, entschluesseln, kopie, /secret key|decryption failed/i);
    const defekt = Buffer.from(kopie);
    defekt[defekt.length - 9] ^= 1;
    pg(privat, entschluesseln, defekt, /manipulated|integrity|bad data|decryption failed|invalid packet/i);
    initialisiere(ersatz);
    await starten(ersatz, schluessel('ersatz-key'));
    importieren(pg(privat, entschluesseln, kopie));
    await abnehmen(erwartet);
    console.log('OK: Wiederherstellung aus Pi-Kopie, neun Tabellen, Daten, Indizes, Fremdschlüssel und Zielschutz');
    return;
  }
  const vor = sichern(exportieren(), dateipfad, 'Vorher');
  await stoppen();
  initialisiere(ziel);
  const key = schluessel('eins');
  await starten(ziel, key);
  importieren(vor);
  await abnehmen(erwartet);
  await stoppen();
  fordere(!fs.readFileSync(ziel + '/tcprobe/general_feedback.ibd').includes(marker), 'Klartextmarker');
  await starten(ziel, key, true);
  await starten(ziel, key);
  await abnehmen(erwartet);
  exportProbe(dateipfad);
  const nach = sichern(exportieren(), dateipfad, 'Nachher');
  await stoppen();
  // Ersatzhost mit unabhängigen Schlüsseln nach Verlust des ersten DB-Schlüssels.
  initialisiere(ersatz);
  await starten(ersatz, schluessel('zwei'));
  importieren(nach);
  await abnehmen(erwartet);
  bereinigung();
  await stoppen();
  // Simulierter Rückfall vor Freigabe für echte Schreibzugriffe.
  await starten(quelle);
  fordere(stand() === erwartet, 'Rückfall');
  await stoppen();
  console.log('OK: neun Tabellen, zwei verschlüsselte Exporte, Neustart, Neuverschlüsselung, Rückfall');
}
probe().finally(stoppen).finally(() => {
  for (const dir of [privat, publicDir]) {
    if (fs.existsSync(dir)) lauf(win ? git + '/usr/bin/gpgconf.exe' : '/usr/bin/gpgconf',
      ['--homedir', pgPfad(dir), '--kill', 'gpg-agent']);
  }
}).catch(e => {
  console.error('Labor abgebrochen:', e.message.slice(0, 100), e.stack.split('\n')[1]);
  process.exitCode = 1;
});
