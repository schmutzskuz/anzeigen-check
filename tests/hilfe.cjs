/**
 * Gemeinsame Helfer der Tests: Pfade im Projekt, Beispielseiten, Chrome, temporäre Ordner.
 *
 * Beispielseiten (docs/samples/) enthalten echte Anzeigen mit persönlichen Daten und sind nicht im
 * Git. Fehlen sie, überspringen die Tests die betroffenen Prüfungen bzw. sich selbst, statt
 * abzubrechen. Programme lassen sich über Umgebungsvariablen festlegen:
 *   TAGCHECK_CHROME  Pfad zu chrome.exe
 *   TAGCHECK_PHP     Pfad zu php.exe        (API-Test)
 *   TAGCHECK_MYSQL   Ordner mit mysqld.exe und mysql.exe (API-Test)
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

const WURZEL = path.resolve(__dirname, '..').replace(/\\/g, '/');
// Für Betriebsproben auch bei lokal vorhandenen Privatbeispielen ohne Echtdaten laufen.
const SAMPLES = process.env.TAGCHECK_SYNTHETISCH === '1'
  ? `${WURZEL}/tests/ohne-privatbeispiele/` : `${WURZEL}/docs/samples/`;
if (process.env.TAGCHECK_SYNTHETISCH === '1' && fs.existsSync(SAMPLES)) throw Error('Beispielpfad belegt');

/** Exit-Code für "übersprungen" (wird von alle.mjs gezählt, ist kein Fehler). */
const UEBERSPRUNGEN = 77;

/** Text einer Beispielseite oder null (mit Hinweis, welche Prüfungen entfallen). */
function beispiel(name, wofuer = 'die Prüfungen dazu') {
  const pfad = SAMPLES + name;
  if (fs.existsSync(pfad)) return fs.readFileSync(pfad, 'utf8');
  console.log(`übersprungen: docs/samples/${name} fehlt – ${wofuer} entfallen`);
  return null;
}

/** Beendet den Test als übersprungen. */
function ueberspringe(grund) {
  console.log(`ÜBERSPRUNGEN: ${grund}`);
  process.exit(UEBERSPRUNGEN);
}

/** Bricht ab (als übersprungen), wenn Beispielseiten fehlen, ohne die der Test keinen Sinn ergibt. */
function brauche(...namen) {
  const fehlend = namen.filter((name) => !fs.existsSync(SAMPLES + name));
  if (fehlend.length) ueberspringe(`Beispielseiten fehlen in docs/samples/: ${fehlend.join(', ')}`);
}

/** chrome.exe suchen; ohne Chrome wird der Test übersprungen. */
function chrome() {
  const kandidaten = [
    process.env.TAGCHECK_CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    '/usr/bin/google-chrome', '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  const gefunden = kandidaten.find((p) => fs.existsSync(p));
  if (!gefunden) ueberspringe('Chrome nicht gefunden (TAGCHECK_CHROME setzen)');
  return gefunden;
}

/** Neuer temporärer Ordner außerhalb des Projekts (Chrome-Profile, Bildschirmfotos, Test-Server). */
const tempOrdner = (name) => fs.mkdtempSync(path.join(os.tmpdir(), `tagcheck-${name}-`));

/** Version aus extension/manifest.json bzw. backend/public/api.php. */
const erweiterungsVersion = () => JSON.parse(fs.readFileSync(`${WURZEL}/extension/manifest.json`, 'utf8')).version;
// Die erwartete Vorversion unabhängig vom geladenen Paket vorgeben.
function erwarteteVorversion() {
  const version = process.env.TAGCHECK_VORVERSION_NUMMER ?? '2.0.0';
  if (!['2.0.0', '2.0.1'].includes(version) || version === erweiterungsVersion()) throw Error('Unerwartete Test-Vorversion');
  return version;
}
const backendVersion = () => fs.readFileSync(`${WURZEL}/backend/public/api.php`, 'utf8').match(/const VERSION = '([^']+)'/)[1];

const DIST = path.join(WURZEL, 'dist', process.env.TAGCHECK_RC === 'browser' ? 'browser-build' : process.env.TAGCHECK_RC === '1' ? 'rc-build' : '');
module.exports = { WURZEL, DIST, SAMPLES, UEBERSPRUNGEN, beispiel, ueberspringe, brauche, chrome, tempOrdner, erweiterungsVersion, erwarteteVorversion, backendVersion };
