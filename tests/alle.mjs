/**
 * Führt alle schnellen Tests aus: Node-Tests (Regeln, Suche, Verkäuferliste, Sätze, Einstellungen),
 * API-Test (eigene MySQL-Instanz + PHP), XSS-, Store- und App-Test in Chrome ohne Fenster.
 * Vorher läuft "node build.mjs", damit extension/, app/www/ und dist/ aktuell sind.
 *
 *   node tests/alle.mjs              alle schnellen Tests
 *   node tests/alle.mjs node api     nur Tests, deren Pfad eines der Wörter enthält
 *   node tests/alle.mjs --ohne-build ohne vorheriges node build.mjs
 *
 * Den langen Chrome-Gesamttest startet tests/chrome.mjs.
 * Fehlende Beispielseiten (docs/samples/), Chrome, PHP oder MySQL führen zu "übersprungen", nicht zu Fehlern.
 */
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const TESTS = dirname(fileURLToPath(import.meta.url));
const WURZEL = dirname(TESTS);
const UEBERSPRUNGEN = 77;

const argumente = process.argv.slice(2);
const ohneBuild = argumente.includes('--ohne-build');
const filter = argumente.filter((a) => !a.startsWith('--'));

const liste = [
  ...readdirSync(join(TESTS, 'node')).filter((d) => d.endsWith('.cjs')).sort().map((d) => join(TESTS, 'node', d)),
  join(TESTS, 'api', 'api.cjs'),
  join(TESTS, 'api', 'feedback.cjs'),
  join(TESTS, 'api', 'wiederherstellung.cjs'),
  join(TESTS, 'api', 'tester.cjs'),
  join(TESTS, 'chrome', 'xss.cjs'),
  join(TESTS, 'chrome', 'zustand.cjs'),
  join(TESTS, 'chrome', 'rueckmeldung.cjs'),
  join(TESTS, 'chrome', 'store.cjs'),
  join(TESTS, 'chrome', 'app.cjs'),
  join(TESTS, 'chrome', 'webseite.cjs'),
].filter((pfad) => !filter.length || filter.some((wort) => relative(TESTS, pfad).replace(/\\/g, '/').includes(wort)));

if (!ohneBuild) {
  const build = spawnSync(process.execPath, ['build.mjs'], { cwd: WURZEL, encoding: 'utf8' });
  if (build.status !== 0) {
    console.log(build.stdout, build.stderr);
    console.log('Build fehlgeschlagen – Tests nicht gestartet.');
    process.exit(1);
  }
  console.log(build.stdout.split('\n').find((z) => z.startsWith('TagCheck')) ?? 'Build fertig');
}

const ergebnisse = [];
for (const pfad of liste) {
  const name = relative(TESTS, pfad).replace(/\\/g, '/');
  const start = Date.now();
  const lauf = spawnSync(process.execPath, [pfad], { cwd: WURZEL, encoding: 'utf8', timeout: 10 * 60 * 1000, maxBuffer: 1 << 26 });
  const ausgabe = `${lauf.stdout ?? ''}${lauf.stderr ?? ''}`;
  const zeilen = ausgabe.split(/\r?\n/);
  const zaehler = [...ausgabe.matchAll(/(\d+)\s*\/\s*(\d+) bestanden/g)].pop();
  const vollstaendig = zaehler && zaehler[1] === zaehler[2];
  const status = lauf.status === UEBERSPRUNGEN ? 'übersprungen' : lauf.status === 0 && vollstaendig ? 'ok' : 'FEHLER';
  const sekunden = ((Date.now() - start) / 1000).toFixed(1);
  const hinweis = status === 'übersprungen'
    ? zeilen.find((z) => z.startsWith('ÜBERSPRUNGEN'))?.replace('ÜBERSPRUNGEN: ', '')
    : [zaehler ? `${zaehler[1]}/${zaehler[2]}` : '', zeilen.some((z) => z.startsWith('übersprungen:')) ? '(Teile übersprungen)' : ''].filter(Boolean).join(' ');
  console.log(`${status.padEnd(12)} ${name.padEnd(28)} ${hinweis ?? ''} ${sekunden} s`);
  if (status === 'FEHLER') {
    const wichtig = zeilen.filter((z) => /^(FEHLER|ABBRUCH)|Error|error/.test(z)).slice(0, 15);
    for (const z of (wichtig.length ? wichtig : zeilen.slice(-15))) console.log(`             ${z}`);
  }
  ergebnisse.push(status);
}

const anzahl = (s) => ergebnisse.filter((e) => e === s).length;
console.log(`\n${anzahl('ok')} ok, ${anzahl('übersprungen')} übersprungen, ${anzahl('FEHLER')} mit Fehlern`);
process.exit(anzahl('FEHLER') ? 1 : 0);
