// Isolierter Zwei-Instanzen-Test. Kein Produktionsmodus und keine frei wählbare Verbindung.
'use strict';
const H = require('../hilfe.cjs');
const fs = require('node:fs');
const { spawn, spawnSync } = require('node:child_process');
const net = require('node:net');
const { randomBytes } = require('node:crypto');
const { setTimeout: warte } = require('node:timers/promises');
const win = process.platform === 'win32';
if (!process.env.TC_LAB || (win && !process.env.TC_GIT)) H.ueberspringe('Privates Labor fehlt');
const pfad = p => fs.realpathSync(p).replaceAll('\\', '/');
const basis = pfad(process.env.TC_LAB);
function muss(ok, text) { if (!ok) throw Error(text); }
muss(basis.startsWith(pfad(H.WURZEL) + '/dist/prueflauf/') && /^[\w:/.-]+$/.test(basis) &&
  (win || (process.platform === 'linux' && process.getuid() && !(fs.statSync(basis).mode & 0o077))), 'Laborpfad');
process.umask(0o077);
const ausfall = !win && process.env.TC_AUSFALL === '1';
if (ausfall) muss(fs.existsSync('/.dockerenv') && process.env.TC_FPM === '1', 'Nur Testcontainer');
const tmp = ausfall ? pfad(basis + '/betrieb') : pfad(fs.mkdtempSync(basis + '/w-'));
const datei = p => tmp + '/' + p;
const fpm = !win && process.env.TC_FPM === '1';
const entsperrung = ausfall ? '/freigabe/test.wert' : (win ? tmp : fs.mkdtempSync('/dev/shm/tc-db-')) + '/test.wert';
const lies = p => fs.readFileSync(H.WURZEL + '/' + p, 'utf8');
const neu = (p, wert) => fs.writeFileSync(datei(p), wert, { flag: 'wx', mode: 0o600 });
const zufall = () => randomBytes(32).toString('hex');
const umgebung = { HOME: tmp, TMP: tmp, TEMP: tmp, TMPDIR: tmp, PATH: process.env.PATH, LC_ALL: 'C' };
if (win) Object.assign(umgebung, { SystemRoot: process.env.SystemRoot, USERPROFILE: tmp, APPDATA: tmp });
const opt = { cwd: tmp, env: umgebung, windowsHide: true };
const basisDB = win ? basis + '/mariadb-10.11.14-winx64' : '/usr';
const tool = name => win ? basisDB + '/bin/' + name + '.exe' : '/usr/' + (name === 'mariadbd' ? 'sbin/' : 'bin/') + name;
const php = win ? require('./umgebung.cjs').PHP() : fpm ? '/usr/bin/php8.3' : '/usr/bin/php';
const openssl = win ? pfad(process.env.TC_GIT) + '/mingw64/bin/openssl.exe' : '/usr/bin/openssl';
function lauf(prog, args, input) {
  const r = spawnSync(prog, args, { ...opt, timeout: 60000, input, maxBuffer: 8 * 1024 ** 2 });
  const nr = r.stderr?.toString().match(/ERROR (\d+)/)?.[1];
  muss(!r.error && r.status === 0, 'Werkzeug ' + prog.split('/').pop() + ' Fehler ' + (nr || r.status));
  return r.stdout;
}
const ports = new Set([3306, 3307, 33999, 3988]);
async function port() {
  const s = net.createServer();
  await new Promise((ok, nein) => s.once('error', nein).listen(0, '127.0.0.1', ok));
  const n = s.address().port;
  await new Promise(ok => s.close(ok));
  if (ports.has(n)) return port();
  ports.add(n);
  return n;
}
const origins = ['chrome-extension://aaaabbbbccccddddeeeeffffgggghhhh', 'moz-extension://probe', 'android-app://info.tagcheck.app'];
const cfg = { salt: zufall(), verwaltung: zufall(), labor: zufall(), origins };
const steuerung = { a: zufall(), b: zufall() };
const dienste = [], worker = [], web = [];
function sql(d, befehl) {
  muss(d.bereit && d.prozess.exitCode === null, 'Keine Laborverbindung');
  return lauf(tool('mariadb'), [...d.client, '-N', '-B', '--default-character-set=utf8mb4'], befehl).toString().replaceAll('\r', '').trim();
}
async function starten(d, tcp, fehlschluessel = false) {
  const { id, dir, sock } = d;
  const args = ['--no-defaults', '--datadir=' + dir, '--tmpdir=' + tmp, '--socket=' + sock,
    '--pid-file=' + dir + '/test.pid', '--innodb-buffer-pool-size=64M', '--innodb-log-file-size=16M',
    '--skip-log-bin', '--local-infile=0', '--innodb-fast-shutdown=0',
    ...(tcp ? ['--skip-name-resolve', '--bind-address=127.0.0.1', '--port=' + cfg[id].port] : ['--skip-networking'])];
  if (win) args.push('--console', '--enable-named-pipe', '--basedir=' + basisDB, '--plugin-dir=' + basisDB + '/lib/plugin');
  if (id === 'b' || ausfall) {
    const optionen = lies('docs/betrieb/tagcheck-db.cnf.example').split(/\r?\n/)
      .filter(z => /^(?:innodb_|encrypt_|file_key_management(?:=|_encryption_algorithm)|plugin_load_add|general_log|slow_query_log)/.test(z));
    args.push(...optionen.map(z => '--' + z), '--file-key-management-filename=' + datei(ausfall ? id + '.enc' : 'test.enc'),
      '--file-key-management-filekey=FILE:' + entsperrung + (fehlschluessel ? '.falsch' : ''));
  }
  const proc = d.prozess = spawn(tool('mariadbd'), args, { ...opt, stdio: ['ignore', 'pipe', 'pipe'] });
  let bereit = false, abgewiesen = false;
  for (const stream of [proc.stderr, proc.stdout]) stream.on('data', b => {
    if (b.toString().includes('ready for connections')) bereit = true;
    if (/file_key_management|decrypt|filekey/i.test(b.toString())) abgewiesen = true;
  });
  for (let i = 0; !bereit && i < 300 && proc.exitCode === null; i++) await warte(100);
  if (fehlschluessel) return muss(!bereit && abgewiesen && proc.exitCode > 0, 'Falscher Schlüssel');
  muss(bereit && proc.exitCode === null, 'DB-Start ' + id);
  const zeile = lauf(tool('mariadb'), [...d.client, '-N', '-B'],
    'SELECT @@datadir,@@version,@@socket,@@skip_networking,@@port,@@log_bin').toString().trim().split('\t');
  const erwartet = win ? /^10\.11\.14-MariaDB/ : /^10\.11\.\d+-MariaDB/;
  muss(pfad(zeile[0]) === dir && erwartet.test(zeile[1]) && zeile[2] === sock &&
    +zeile[3] === +!tcp && (!tcp || +zeile[4] === cfg[id].port) && zeile[5] === '0', 'Instanzprüfung');
  if (tcp) console.log('MariaDB', id, zeile[1]);
  d.bereit = true;
}
async function beenden(d) {
  const proc = d.prozess;
  if (!proc || proc.exitCode !== null) return;
  try {
    if (d.bereit) lauf(tool('mariadb-admin'), [...d.client, 'shutdown']);
    for (let i = 0; i < 100 && proc.exitCode === null; i++) await warte(100);
    muss(proc.exitCode === 0, 'Laborprozess nicht regulär beendet');
  } finally {
    d.bereit = false;
    if (proc.exitCode === null) proc.kill();
  }
}
async function datenbank(id) {
  const dir = datei('db-' + id), sock = win ? zufall().slice(0, 30) : datei(id + '.sock');
  const d = { id, dir, sock, client: ['--no-defaults', '--protocol=' + (win ? 'pipe' : 'socket'), '--socket=' + sock, '--user=root'] };
  dienste.push(d);
  if (ausfall && fs.existsSync(dir)) {
    d.client[0] = '--defaults-file=' + datei(id + '.cnf');
    await starten(d, true);
    return d;
  }
  muss(!fs.existsSync(dir), 'Labor belegt');
  lauf(tool('mariadb-install-db'), win ? ['--datadir=' + dir, '--skip-networking', '--silent'] :
    ['--no-defaults', '--datadir=' + dir, '--auth-root-authentication-method=normal', '--skip-test-db']);
  await starten(d, false);
  // Vor Freigabe des zufälligen Loopback-Ports alle Bootstrap-Konten absichern.
  const pass = zufall();
  const accounts = sql(d, "SELECT CONCAT(QUOTE(User),'@',QUOTE(Host)) FROM mysql.user WHERE NOT (User='root' AND Host='localhost')");
  for (const name of accounts.split('\n').filter(Boolean)) sql(d, 'ALTER USER ' + name + ' ACCOUNT LOCK');
  cfg[id] = { host: '127.0.0.1', port: await port(), user: 'anwendung', name: 'tclabor', password: zufall() };
  const leer = ausfall && process.argv[2] === 'ersatz' && id === 'a';
  sql(d, "CREATE DATABASE tclabor CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; USE tclabor;\n" +
    (leer ? '' : lies('backend/schema.sql')));
  const api = "'anwendung'@'127.0.0.1'", abgleich = "'abgleich'@'127.0.0.1'";
  sql(d, "CREATE USER " + api + " IDENTIFIED BY '" + cfg[id].password + "';" +
    "CREATE USER " + abgleich + " IDENTIFIED BY '" + steuerung[id] + "';" +
    "GRANT SELECT" + (id === 'a' ? ',INSERT,UPDATE,DELETE' : '') + " ON tclabor.* TO " + api + ";" +
    "GRANT SELECT,INSERT,UPDATE,DELETE,ALTER ON tclabor.* TO " + abgleich + " WITH GRANT OPTION;" +
    "GRANT PROCESS ON *.* TO " + abgleich + ";");
  if (ausfall) {
    sql(d, "CREATE DATABASE tcstand; CREATE TABLE tcstand.zeuge(id INT PRIMARY KEY, wert CHAR(36) NOT NULL) ENGINE=InnoDB;" +
      "GRANT SELECT ON tcstand.zeuge TO " + api + "; GRANT SELECT,UPDATE ON tcstand.zeuge TO " + abgleich + ";");
  }
  neu(id + '.cnf', '[client]\npassword=' + pass + '\n');
  // Erst nach dem letzten Bootstrap-Befehl wechseln, auch der Shutdown braucht das neue Konto.
  sql(d, "ALTER USER 'root'@'localhost' IDENTIFIED BY '" + pass + "';");
  d.client[0] = '--defaults-file=' + datei(id + '.cnf');
  await beenden(d);
  await starten(d, true);
  return d;
}
function verschluesselt(d) {
  return sql(d, "SELECT COUNT(*) FROM information_schema.INNODB_TABLESPACES_ENCRYPTION WHERE " +
    "(NAME='innodb_system' OR NAME LIKE 'tclabor/%') AND ENCRYPTION_SCHEME=1 AND MIN_KEY_VERSION>0 " +
    "AND CURRENT_KEY_VERSION>0 AND ROTATING_OR_FLUSHING=0 AND @@innodb_encrypt_tables='FORCE' AND @@innodb_encrypt_log=1") === '10';
}
async function bereit(d) {
  for (let i = 0; i < 150; i++) { if (verschluesselt(d)) return; await warte(200); }
  throw Error('Verschlüsselung');
}
function steuerungStart(modus) {
  const cmd = spawn(php, [datei('abgleich.php'), modus], opt);
  cmd.stdin.end(JSON.stringify(steuerung));
  let out = '', err = '', signal;
  const zu = new Promise(ok => { signal = ok; });
  cmd.stdout.on('data', b => { out += b; if (/TOR|SNAPSHOT/.test(out)) signal(true); });
  cmd.stderr.on('data', b => { err += b; });
  const fertig = new Promise(ok => cmd.on('close', code => {
    signal(false);
    ok({ code, out, err });
  }));
  return { zu, async ende() {
    const { code, out, err } = await fertig;
    muss(!code && code !== null, modus + ' ' + (err.match(/Laborstopp Zeile \d+ Code \w+( SQL \d+)?/)?.[0] || 'PHP-Fehler'));
    const r = JSON.parse(out.replace(/^(TOR|SNAPSHOT)\r?\n/, ''));
    console.log(modus, JSON.stringify(r));
    return r;
  } };
}
async function phpStart() {
  if (fpm) {
    const n = await port();
    const sock = datei('fpm.sock');
    const boot = ausfall ? zufall().slice(0, 6) : '';
    neu('fpm' + boot + '.conf', `[global]
daemonize = no
error_log = ${tmp}/fpm.log
pid = ${tmp}/fpm.pid
[labor]
listen = ${sock}
listen.mode = 0600
pm = static
pm.max_children = 10
php_admin_flag[display_errors] = off
php_admin_flag[opcache.enable] = on
php_admin_value[opcache.file_update_protection] = 0
`);
    neu('nginx' + boot + '.conf', `daemon off;
pid ${tmp}/nginx.pid;
error_log ${tmp}/nginx.log;
events {}
http {
    access_log off;
    client_body_temp_path ${tmp}/body;
    fastcgi_temp_path ${tmp}/fcgi;
    proxy_temp_path ${tmp}/proxy;
    scgi_temp_path ${tmp}/scgi;
    uwsgi_temp_path ${tmp}/uwsgi;
    server {
        listen 127.0.0.1:${n};
        location = /api.php {
            include /etc/nginx/fastcgi_params;
            fastcgi_param SCRIPT_FILENAME ${tmp}/public/api.php;
            fastcgi_pass unix:${sock};
        }
        location / { return 404; }
    }
}
`);
    const start = (exe, args) => {
      const p = spawn(exe, args, { ...opt, stdio: 'ignore' });
      worker.push(p);
      return p;
    };
    const pool = start('/usr/sbin/php-fpm8.3', ['-F','-y',datei('fpm' + boot + '.conf')]);
    for (let i = 0; !fs.existsSync(sock); i++) {
      muss(pool.exitCode === null && i < 200, 'FPM-Start');
      await warte(50);
    }
    const nginx = start('/usr/sbin/nginx', ['-p', tmp, '-e', datei('nginx.log'), '-c', datei('nginx' + boot + '.conf')]);
    for (let i = 0; ; i++) {
      muss(nginx.exitCode === null && i < 100, 'nginx-Start');
      try {
        if ((await fetch('http://127.0.0.1:' + n + '/intern', { redirect: 'error' })).status === 404) break;
      } catch { /* Noch kein Listener */ }
      await warte(50);
    }
    web.push('http://127.0.0.1:' + n + '/api.php?action=');
    return;
  }
  for (let i = 0; i < 7; i++) {
    const n = await port();
    const p = spawn(php, ['-d', 'display_errors=0', '-d', 'log_errors=0', '-S', '127.0.0.1:' + n, '-t', datei('public')],
      { ...opt, stdio: ['ignore','ignore','pipe'] });
    worker.push(p);
    let ok = false;
    p.stderr.on('data', d => { if (d.toString().includes('started')) ok = true; });
    for (let versuch = 0; !ok && versuch < 150 && p.exitCode === null; versuch++) await warte(50);
    muss(ok && p.exitCode === null, 'PHP-Server');
    web.push('http://127.0.0.1:' + n + '/api.php?action=');
  }
}
function cron() {
  const p = spawn(php, [datei('cron/cleanup.php')], opt);
  let zeilen = '';
  p.stdout.on('data', b => { zeilen += b; });
  p.stderr.resume();
  return new Promise(ok => p.on('close', code => ok(code === 0 && /Aufgeräumt:/.test(zeilen))));
}
const basisDaten = { platform: 'kleinanzeigen', adId: '880000', sellerHash: 'a'.repeat(64) };
const foto = 'fedcba9876543210';
const anzeige = { ...basisDaten, titleHash: foto, titleWords: [foto], descHash: foto, priceCents: 35700,
  category: '279', plz2: null, imageHashes: [foto], share: true };
const meldung = { platform: 'kleinanzeigen', adId: '810000', version: '2.0.0', client: 'chrome',
  verdict: 'passt', score: 90, reasons: [], comment: 'Labor', snapshot: {
    anzeige: { titel: 'Testkonsole', preisCent: 35700, preisTyp: 'festpreis', preisVorherCent: null,
      eingestellt: '2026-01-01', kategorie: ['Test'], kategorieId: '279', beschreibung: 'Labor',
      bilderAnzahl: 1, fotoHashes: [foto], produktbild: null, abzeichen: [], versandMoeglich: true,
      nurAbholung: false, sicherBezahlen: true },
    konto: { aktivSeit: '2020-01-01', gewerblich: false, impressum: false, anzeigenOnline: 3,
      bewertungen: 12, allgemeinerName: false }, preis: null } };
const dauer = [], routen = new Set(), prozesse = new Set(), sperrzeiten = [];
let nummer = 0;
async function api(ziel, aktion, daten, extra = {}) {
  const start = performance.now(), nr = nummer++;
  const headers = { 'X-Labor': cfg.labor, ...extra };
  if (['ideen','meldungen','meldungStatus','testerListe','testerLoeschen'].includes(aktion)) {
    headers['X-TagCheck-Schluessel'] = cfg.verwaltung;
  } else if (aktion !== 'health') headers.Origin = origins[nr % 3];
  const formular = aktion === 'testerAnmeldung';
  if (formular) headers.Origin = 'https://tagcheck.info';
  if (daten) headers['Content-Type'] = formular ? 'application/x-www-form-urlencoded' : 'application/json';
  const r = await fetch(web[nr % web.length] + aktion, { headers, method: daten ? 'POST' : 'GET',
    body: daten ? (formular ? new URLSearchParams(daten) : JSON.stringify(daten)) : undefined,
    redirect: 'manual', signal: AbortSignal.timeout(20000) });
  const t = await r.text();
  dauer.push(performance.now() - start);
  if (fpm) {
    muss(r.headers.get('x-labor-opcache') === '1' && r.headers.get('x-labor-php') === 'fpm-fcgi', 'OPcache/FPM');
    prozesse.add(r.headers.get('x-labor-pid'));
    sperrzeiten.push(Number(r.headers.get('x-labor-wartezeit')));
    if (extra['X-Langsam']) muss(+r.headers.get('x-labor-sqlzeit') >= 240, 'Langsame SQL-Abfrage');
  }
  routen.add(aktion);
  muss(r.headers.get('x-labor-ziel') === ziel, aktion + ' falscher Dienst ' + r.status);
  if (formular) return muss(r.status === 303 && r.headers.get('location')?.endsWith('#tester-danke'), 'Formular');
  muss(r.status === 200 && r.headers.get('content-type')?.includes('application/json'), aktion + ' HTTP ' + r.status);
  const j = JSON.parse(t);
  muss(j.ok && (aktion === 'health' ? j.version === H.backendVersion() : !!j.data), aktion + ' Antwort');
  return j.data;
}
async function welle(ziel, i, phase) {
  const sender = { platform: 'kleinanzeigen', adId: String(880000 + i) };
  const bild = { ...basisDaten, adId: '899999', sellerHash: 'c'.repeat(64), imageHashes: [foto] };
  const [f, a, b, s, m, g, , bereinigt] = await Promise.all([
    api(ziel, 'feedback', { ...meldung, adId: String(810000 + i), comment: 'Welle ' + i,
      client: ['chrome','firefox','android'][i % 3] }, phase ? { 'X-Phase': phase } : {}),
    api(ziel, 'check', { ...anzeige, ...sender, sellerHash: String(i).repeat(64), descHash: '0000000000000000', imageHashes: ['0000000000000000'] }),
    api(ziel, 'checkImages', bild),
    api(ziel, 'sentences', { ...sender, sellerKey: 'b'.repeat(64), sentences: [foto], share: true }),
    api(ziel, 'market', { platform: 'kleinanzeigen', queryHash: foto, median: 10000 + i, count: 8, share: true }),
    api(ziel, 'idee', { kategorie: 'idee', nachricht: 'Vorschlag ' + i }),
    api(ziel, 'health'), cron(),
  ]);
  muss(f.gespeichert === true && g.gespeichert === true && bereinigt, 'Speichern oder Cron');
  muss(Array.isArray(a.imageMatches) && Array.isArray(a.textMatches) && Array.isArray(a.variantPrices) &&
    'priceCount' in a && 'priceMedian' in a && b.imageMatches.some(x => x.adId === '880000') &&
    Array.isArray(s.sentenceMatches) && m.market === null, 'Vergleichsantwort');
}
async function umschalten(art, ziel, i) {
  const prozess = steuerungStart(art);
  if (!(await prozess.zu)) await prozess.ende();
  const [r] = await Promise.all([prozess.ende(), welle(ziel, i, art)]);
  muss(r.ziel === ziel && !!r.delta.abgewiesen === (art === 'fehler'), 'Umschaltung');
}
function messung(d) {
  const status = sql(d, "SHOW GLOBAL STATUS WHERE Variable_name IN ('Innodb_data_read','Innodb_data_written','Innodb_os_log_written','Max_used_connections','Threads_connected')");
  console.log(d.id, status.replaceAll('\n', ', '));
  const pid = d.prozess.pid;
  muss(Number.isInteger(pid), 'Prozess');
  if (win) {
    const werte = lauf(process.env.SystemRoot + '/System32/WindowsPowerShell/v1.0/powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', '$p=Get-Process -Id ' + pid +
        '; $p.PeakWorkingSet64; $p.TotalProcessorTime.TotalMilliseconds']).toString().trim().split(/\s+/);
    console.log(d.id, 'max. Working Set (Bytes), CPU (ms)', werte);
  } else {
    const ticks = fs.readFileSync('/proc/' + pid + '/stat', 'utf8').split(' ');
    const hz = Number(lauf('/usr/bin/getconf', ['CLK_TCK']));
    console.log(d.id, fs.readFileSync('/proc/' + pid + '/status', 'utf8').match(/^VmHWM:.+$/m)?.[0],
      'CPU (ms)', 1000 * (+ticks[13] + +ticks[14]) / hz);
  }
}
async function probe() {
  if (ausfall && fs.existsSync(datei('test.json'))) return ausfallprobe(false);
  for (const ordner of ['src','public','cron']) fs.mkdirSync(datei(ordner));
  for (const f of ['public/api.php','cron/cleanup.php', ...fs.readdirSync(H.WURZEL + '/backend/src').filter(x => x.endsWith('.php')).map(x => 'src/' + x)]) {
    let inhalt = lies('backend/' + f);
    if (ausfall && f === 'src/Db.php') {
      // Ausschließlich die private Laborkopie nutzt die bereits geprüfte PDO-Sitzung.
      const stelle = 'public static function verbinde(array $db): PDO\n    {';
      inhalt = inhalt.replaceAll('\r', '');
      muss(inhalt.split(stelle).length === 2, 'DB-Adapter');
      inhalt = inhalt.replace(stelle, stelle + "\n        if (isset($db['geprueft'])) return $db['geprueft'];");
    }
    neu(f, inhalt);
  }
  neu('config.php', lies('tests/api/wechsel/zugang.php'));
  neu('abgleich.php', lies('tests/api/wechsel/abgleich.php'));
  neu('AbgleichDaten.php', lies('backend/wechsel/Abgleich.php'));
  if (ausfall) return ausfallprobe(true);
  fs.writeFileSync(entsperrung, zufall(), { flag: 'wx', mode: 0o600 });
  neu('test.enc', lauf(openssl, ['enc','-aes-256-cbc','-salt','-md','sha1','-pass','file:' + entsperrung],
    '1;' + zufall() + '\n2;' + zufall() + '\n'));
  neu('tor', ''); neu('aktiv', ''); neu('route', 'a'); neu('abgleich', '');
  const a = await datenbank('a'), b = await datenbank('b');
  await bereit(b);
  neu('test.json', JSON.stringify(cfg));
  await phpStart();
  const ab = q => sql(a, 'USE tclabor;\n' + q);
  // Drei MB synthetische Momentaufnahmen und eine abgelaufene Anzeige mit Kindern.
  ab("INSERT INTO feedback(platform,ad_id,reporter_hash,client,version,verdict,score,reasons,snapshot) " +
    "SELECT 'kleinanzeigen',900000+seq,SHA2(seq,256),'chrome','1.6.1','passt',90,'[]',JSON_OBJECT('test',REPEAT('a',3000)) FROM seq_1_to_1000;" +
    "UPDATE feedback SET updated_at=NOW()-INTERVAL 1 DAY;" +
    "INSERT INTO ads(platform,ad_id,seller_hash,last_seen) VALUES ('kleinanzeigen','870000',REPEAT('1',64),NOW()-INTERVAL 400 DAY);" +
    "INSERT INTO ad_images(ad_ref,position,dhash) VALUES(1,0,1); INSERT INTO ad_words VALUES(1,1)");
  await api('a','check',anzeige);
  await api('a','feedback',meldung);
  await api('a','testerAnmeldung',{ email:'labor@example.invalid', einwilligung:'1', sprache:'de' });
  const alt = { ...anzeige, share: false, adId: '860000', titleHash: null, sellerHash: 'd'.repeat(64) };
  delete alt.titleWords;
  const antwort = async ziel => JSON.stringify(await api(ziel, 'check', alt));
  const referenz = await antwort('a');
  muss(JSON.parse(referenz).textMatches.some(x => x.adId === '880000'), 'Referenztext');
  muss(JSON.parse(referenz).imageMatches.some(x => x.adId === '880000' && x.priceCents === 35700), 'Referenzpreis');
  const nr = ab("SELECT id FROM feedback WHERE ad_id='810000'");
  const t0 = performance.now();
  const start = steuerungStart('kopie');
  const erste = await start.ende();
  console.log('Initialkopie ms', Math.round(performance.now() - t0));
  muss(erste.neu > 1000, 'Initialbestand');
  const nebenlaeufig = steuerungStart('parallel');
  if (!(await nebenlaeufig.zu)) await nebenlaeufig.ende();
  await welle('a',1);
  neu('welle-ende', '');
  const kopie = await nebenlaeufig.ende();
  muss(Object.values(kopie).every(n => n === 0), 'Snapshot vermischt');
  const delta = await steuerungStart('kopie').ende();
  muss(delta.neu >= 7 && delta.entfernt === 3, 'Nachlauf mit Kaskade');
  const status = await api('a','meldungStatus',{ ids: [Number(nr)], status: 'erledigt', notiz: 'Laborstatus' });
  muss(status.geaendert.includes(Number(nr)), 'Statusänderung');
  await umschalten('fehler', 'a', 2);
  const spaet = api('a','feedback',{ ...meldung, adId:'820000', comment:'Altanfrage' }, { 'X-Langsam':'1' });
  for (let i = 0; !fs.existsSync(datei('wartet')); i++) { muss(i < 500, 'Altanfrage'); await warte(10); }
  const [spaetAntwort] = await Promise.all([spaet, umschalten('wechsel','b',3)]);
  muss(spaetAntwort.gespeichert && verschluesselt(b), 'Altanfrage oder Zielschutz');
  muss(await antwort('b') === referenz, 'Älteres Check-Format');
  muss(sql(b, "SELECT COUNT(*) FROM tclabor.feedback WHERE ad_id='810000' AND status='erledigt' AND note='Laborstatus'") === '1', 'Status ohne neuen Zeitstempel');
  const tester = (await api('b','testerListe')).tester;
  muss(tester.length === 1 && (await api('b','testerLoeschen',{ ids: [Number(tester[0].id)] })).geloescht === 1, 'Tester');
  const parallel = await Promise.all([1,2].map(() =>
    api('b','feedback',{ ...meldung, version:'1.6.1', comment:'Nach Wechsel' })));
  muss(parallel.every(x => x.gespeichert === true) &&
    sql(b, "SELECT COUNT(*) FROM tclabor.feedback WHERE ad_id='810000' AND status='neu'") === '1', 'Doppelte Rückmeldung');
  await api('b','check',{ ...anzeige, priceCents: 41800 });
  const nachWechsel = await antwort('b');
  muss(JSON.parse(nachWechsel).imageMatches.some(x => x.adId === '880000' && x.priceCents === 41800), 'Geänderter Preis');
  await welle('b',4);
  const meldungen = (await api('b','meldungen')).meldungen;
  muss(meldungen.some(m => m.adId === '820000') && meldungen.some(m => m.comment === 'Nach Wechsel'), 'Meldungsabruf');
  const rueck = await steuerungStart('kopie').ende();
  muss(rueck.entfernt >= 2, 'Tester und altes Foto entfernt');
  await api('b','feedback',{ ...meldung, adId:'830000', comment:'Späte Zieländerung' });
  await umschalten('zurueck','a',5);
  muss(await antwort('a') === nachWechsel, 'Rückweg Check-Format');
  muss((await api('a','ideen')).ideen.length === 5 && routen.size === 13, 'Ideen oder Routen');
  const stand = ab("SELECT (SELECT COUNT(*) FROM ads),(SELECT COUNT(*) FROM ad_words),(SELECT COUNT(*) FROM ad_images)," +
    "(SELECT COUNT(*) FROM ad_sentences),(SELECT COUNT(*) FROM general_feedback),(SELECT COUNT(*) FROM testers)," +
    "(SELECT COUNT(*) FROM feedback),(SELECT COUNT(*) FROM market_reports),(SELECT SUM(count) FROM rate_limit)");
  muss(stand === [6,6,6,5,5,0,1008,1,nummer].join('\t'), 'Sollzahlen ' + stand + ' Anfragen ' + nummer);
  muss(ab("SELECT GROUP_CONCAT(comment ORDER BY ad_id) FROM feedback WHERE ad_id<'900000'") ===
    'Nach Wechsel,Welle 1,Welle 2,Welle 3,Welle 4,Welle 5,Altanfrage,Späte Zieländerung', 'Meldungsinhalt');
  muss(ab("SELECT price_cents FROM ads WHERE ad_id='880000'") === '41800' &&
    ab('SELECT median_cents FROM market_reports') === '10005' &&
    ab("SELECT GROUP_CONCAT(message ORDER BY message) FROM general_feedback") ===
    'Vorschlag 1,Vorschlag 2,Vorschlag 3,Vorschlag 4,Vorschlag 5', 'Änderungen');
  muss((await steuerungStart('kopie').ende()).neu >= 0, 'Schlussabgleich');
  const gleich = await steuerungStart('kopie').ende();
  muss(Object.values(gleich).every(n => n === 0), 'Wiederholung');
  muss(verschluesselt(b), 'Schlussprüfung');
  for (const d of dienste) messung(d);
  if (fpm) {
    muss(prozesse.size >= 3 && Math.max(...sperrzeiten) >= 200, 'Parallelität oder Sperre');
    console.log('FPM mit OPcache, Prozesse', prozesse.size, 'maximale Sperrwartezeit ms', Math.max(...sperrzeiten));
    // Nach der letzten Welle die Route absichtlich sperren und niemals selbst zurücksetzen.
    fs.writeFileSync(datei('route'), '-');
    const ergebnis = lauf(php, ['-r', `require 'src/Db.php';
      try { Db::config(); } catch (RuntimeException $e) { echo $e->getMessage(); }`]);
    muss(ergebnis.toString() === 'Kein freigegebenes Ziel' && fs.readFileSync(datei('route'), 'utf8') === '-',
      'Unklare Route nicht gesperrt');
    console.log('Unbekannte Route abgewiesen, keine automatische Ersatzverbindung');
  }
  dauer.sort((x,y) => x-y);
  console.log('Alle HTTP-Antworten geprüft', nummer, 'Routen', routen.size, 'ms p50/p95/max',
    [.5,.95,1].map(q => Math.round(dauer[Math.ceil(q*dauer.length)-1])));
}
function ausfallprobe(neuaufbau) {
  return require('./wechsel/ausfall.cjs')({ neuaufbau, muss, datei, neu, lies, zufall, lauf, opt, php,
    entsperrung, openssl, datenbank, bereit, sql, cfg, steuerung, phpStart, api, web, meldung, starten, cron, dauer });
}
probe().catch(e => {
  console.error('Laborfehler:', e.message.slice(0,100), e.stack.split('\n').slice(1,6).join('\n'));
  process.exitCode = 1;
}).finally(async () => {
  for (const p of worker) if (p.exitCode === null) p.kill();
  const stop = await Promise.allSettled(dienste.map(beenden));
  if (stop.some(s => s.status !== 'fulfilled')) {
    console.error('Testprozesse prüfen');
    process.exitCode = 1;
  }
});
