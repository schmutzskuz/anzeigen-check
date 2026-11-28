/**
 * Erzeugt die Firefox-Fassung der Erweiterung in dist/firefox/.
 *
 *   node build.mjs
 *
 * Chrome lädt direkt den Ordner extension/ und braucht keinen Build. Firefox kennt keinen
 * Service Worker für Erweiterungen; deshalb wird dort im Manifest background.service_worker
 * durch background.scripts ersetzt und browser_specific_settings.gecko ergänzt.
 * Ohne Abhängigkeiten, nur Node.
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = dirname(fileURLToPath(import.meta.url));
const QUELLE = join(WURZEL, 'extension');
const ZIEL = join(WURZEL, 'dist', 'firefox');

const GECKO = {
  id: 'tagcheck@schmutzskuz',
  strict_min_version: '128.0',
};

// Betriebssystem-Dateien gehören nicht in die Erweiterung
const AUSGESCHLOSSEN = /(^|[\\/])(\.DS_Store|Thumbs\.db|desktop\.ini)$/i;

function abbrechen(meldung) {
  console.error(`Build abgebrochen: ${meldung}`);
  process.exit(1);
}

/** Alle Dateien eines Ordners als Pfade relativ zu ihm. */
function dateien(ordner) {
  return readdirSync(ordner, { recursive: true, withFileTypes: true })
    .filter((eintrag) => eintrag.isFile())
    .map((eintrag) => relative(ordner, join(eintrag.parentPath, eintrag.name)));
}

/**
 * Die Skripte für background.scripts: alles, was der Service Worker per importScripts lädt,
 * in dieser Reihenfolge, danach er selbst. So gibt es nur eine Liste (in background.js).
 */
function hintergrundSkripte(serviceWorker) {
  const code = readFileSync(join(QUELLE, serviceWorker), 'utf8');
  const aufrufe = [...code.matchAll(/\bimportScripts\(([^)]*)\)/g)];
  if (!aufrufe.length) abbrechen(`In ${serviceWorker} wurde kein importScripts(...) gefunden.`);
  const ordner = posix.dirname(serviceWorker);
  const importiert = aufrufe.flatMap((aufruf) => [...aufruf[1].matchAll(/['"]([^'"]+)['"]/g)])
    .map((treffer) => posix.join(ordner, treffer[1]));
  return [...importiert, serviceWorker];
}

const manifest = JSON.parse(readFileSync(join(QUELLE, 'manifest.json'), 'utf8'));
const serviceWorker = manifest.background?.service_worker;
if (!serviceWorker) abbrechen('extension/manifest.json enthält kein background.service_worker.');

const skripte = hintergrundSkripte(serviceWorker);
const fehlend = skripte.filter((datei) => !existsSync(join(QUELLE, datei)));
if (fehlend.length) abbrechen(`Skript nicht gefunden: ${fehlend.join(', ')}`);

mkdirSync(ZIEL, { recursive: true });
cpSync(QUELLE, ZIEL, { recursive: true, force: true, filter: (pfad) => !AUSGESCHLOSSEN.test(pfad) });

const { service_worker: _, ...hintergrund } = manifest.background;
const firefox = {
  ...manifest,
  background: { ...hintergrund, scripts: skripte },
  browser_specific_settings: { ...manifest.browser_specific_settings, gecko: GECKO },
};
writeFileSync(join(ZIEL, 'manifest.json'), `${JSON.stringify(firefox, null, 2)}\n`);

// Es wird nichts gelöscht: Dateien, die es in extension/ nicht mehr gibt, nur melden
const quellDateien = new Set(dateien(QUELLE));
const veraltet = dateien(ZIEL).filter((datei) => !quellDateien.has(datei));
if (veraltet.length) {
  console.warn(`Hinweis: In dist/firefox liegen Dateien, die es in extension/ nicht mehr gibt:\n  ${veraltet.join('\n  ')}`);
  console.warn('Sie stören nicht. Für einen sauberen Stand den Ordner dist/firefox löschen und neu bauen.');
}

console.log(`Firefox-Fassung ${firefox.version} erstellt: ${join(ZIEL, 'manifest.json')}`);
