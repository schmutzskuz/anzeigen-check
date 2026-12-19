/**
 * Testumgebung für den API-Test: eigene MySQL-Instanz mit Datenverzeichnis im Temp-Ordner (nie die
 * Datenbank von Laragon o. Ä.), Kopie von backend/ mit Test-config.php und PHP-Entwicklungsserver.
 * Alles läuft nur auf 127.0.0.1 und wird am Ende wieder beendet.
 *
 * Programme: TAGCHECK_PHP (php.exe), TAGCHECK_MYSQL (Ordner mit mysqld.exe und mysql.exe);
 * ohne Angabe werden sie unter C:/laragon/bin gesucht. Fehlen sie, wird der Test übersprungen.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const HILFE = require('../hilfe.cjs');

const exe = process.platform === 'win32' ? '.exe' : '';

/** Neuester Unterordner von basis, in dem datei liegt (z. B. C:/laragon/bin/php/php-8.3…/php.exe). */
function suche(basis, unterpfad) {
  if (!fs.existsSync(basis)) return null;
  const treffer = fs.readdirSync(basis).sort().reverse().map((d) => path.join(basis, d, unterpfad)).find((p) => fs.existsSync(p));
  return treffer || null;
}

const PHP = process.env.TAGCHECK_PHP || suche('C:/laragon/bin/php', `php${exe}`);
const MYSQL_BIN = process.env.TAGCHECK_MYSQL || (suche('C:/laragon/bin/mysql', `bin/mysqld${exe}`) && path.dirname(suche('C:/laragon/bin/mysql', `bin/mysqld${exe}`)));

// Feste, unübliche Ports, damit nichts mit laufenden Diensten kollidiert
const PORT_DB = 33999;
const PORT_WEB = 3988;
const DB = 'ac_test';
const ORIGINS = ['chrome-extension://aaaabbbbccccddddeeeeffffgggghhhh', 'moz-extension://*', 'android-app://info.tagcheck.app'];
// Schlüssel für den Abruf der Rückmeldungen (action=meldungen)
const FEEDBACK_KEY = 'f'.repeat(48);

const prozesse = [];
let ordner = null;

const warte = (ms) => new Promise((fertig) => setTimeout(fertig, ms));

function mysql(befehl, datenbank = '') {
  return execFileSync(path.join(MYSQL_BIN, `mysql${exe}`), ['--no-defaults', '-h127.0.0.1', `-P${PORT_DB}`, '-uroot',
    '--default-character-set=utf8mb4', '-N', ...(datenbank ? [datenbank] : [])], { input: befehl, maxBuffer: 1 << 26, stdio: ['pipe', 'pipe', 'pipe'] })
    .toString().replace(/\r/g, '').trim();
}

async function starte() {
  if (!PHP || !fs.existsSync(PHP)) HILFE.ueberspringe('PHP nicht gefunden (TAGCHECK_PHP setzen)');
  if (!MYSQL_BIN || !fs.existsSync(path.join(MYSQL_BIN, `mysqld${exe}`))) HILFE.ueberspringe('MySQL nicht gefunden (TAGCHECK_MYSQL auf den bin-Ordner setzen)');
  ordner = HILFE.tempOrdner('api');
  const daten = path.join(ordner, 'mysql-daten');
  const basis = path.dirname(MYSQL_BIN);

  // 1. Leere MySQL-Instanz anlegen und starten
  execFileSync(path.join(MYSQL_BIN, `mysqld${exe}`), ['--no-defaults', '--initialize-insecure', `--basedir=${basis}`, `--datadir=${daten}`], { stdio: 'ignore' });
  const log = fs.openSync(path.join(ordner, 'mysqld.log'), 'w');
  prozesse.push(spawn(path.join(MYSQL_BIN, `mysqld${exe}`), ['--no-defaults', `--basedir=${basis}`, `--datadir=${daten}`,
    `--port=${PORT_DB}`, '--bind-address=127.0.0.1', '--mysqlx=OFF', '--console'], { stdio: ['ignore', log, log] }));
  for (let versuch = 0; ; versuch++) {
    try {
      mysql('SELECT 1');
      break;
    } catch (fehler) {
      if (versuch > 120) throw new Error(`MySQL startet nicht, siehe ${path.join(ordner, 'mysqld.log')}`);
      await warte(500);
    }
  }
  mysql(`CREATE DATABASE ${DB} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  mysql(fs.readFileSync(path.join(HILFE.WURZEL, 'backend/schema.sql'), 'utf8'), DB);

  // 2. Backend-Kopie mit Test-Zugangsdaten (die echte config.php wird nie gelesen)
  const backend = path.join(ordner, 'backend');
  for (const teil of ['public', 'src', 'cron']) fs.cpSync(path.join(HILFE.WURZEL, 'backend', teil), path.join(backend, teil), { recursive: true });
  fs.writeFileSync(path.join(backend, 'config.php'), `<?php\nreturn ${phpWert({
    db: { host: '127.0.0.1', port: PORT_DB, name: DB, user: 'root', password: '' },
    salt: 't'.repeat(40), allowed_origins: ORIGINS, rate_limit: 60, feedback_key: FEEDBACK_KEY,
  })};\n`);

  // 3. PHP-Entwicklungsserver
  const phpLog = fs.openSync(path.join(ordner, 'php.log'), 'w');
  prozesse.push(spawn(PHP, ['-S', `127.0.0.1:${PORT_WEB}`, '-t', path.join(backend, 'public')], { stdio: ['ignore', phpLog, phpLog] }));
  for (let versuch = 0; ; versuch++) {
    try {
      const antwort = await fetch(`http://127.0.0.1:${PORT_WEB}/api.php?action=health`);
      if (antwort.status === 200) break;
    } catch { /* noch nicht bereit */ }
    if (versuch > 60) throw new Error(`PHP-Server startet nicht, siehe ${path.join(ordner, 'php.log')}`);
    await warte(250);
  }
  return { backend, cleanup: path.join(backend, 'cron', 'cleanup.php') };
}

/** JS-Wert als PHP-Ausdruck (nur für die einfache Test-Konfiguration). */
function phpWert(wert) {
  if (Array.isArray(wert)) return `[${wert.map(phpWert).join(', ')}]`;
  if (wert && typeof wert === 'object') return `[${Object.entries(wert).map(([k, v]) => `'${k}' => ${phpWert(v)}`).join(', ')}]`;
  if (typeof wert === 'string') return `'${wert.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  return String(wert);
}

async function beende() {
  try {
    mysql('SHUTDOWN');
  } catch { /* läuft schon nicht mehr */ }
  for (const prozess of prozesse) prozess.kill();
  await warte(1500);
}

/** schema.sql noch einmal in die Test-Datenbank importieren (Nachrüsten wie auf dem Server). */
const importiereSchema = () => mysql(fs.readFileSync(path.join(HILFE.WURZEL, 'backend/schema.sql'), 'utf8'), DB);

module.exports = { starte, beende, importiereSchema, MYSQL_BIN, PORT_DB, mysql: (befehl) => mysql(befehl, DB), PHP: () => PHP, PORT_WEB, DB, FEEDBACK_KEY };
