/**
 * Chrome-Gesamttest der Erweiterung (rund 10 Minuten): lädt extension/ in ein Chrome ohne Fenster,
 * spielt Panel, Suche, Verkäuferliste, Einstellungen, Popup und verwaisten Kontext mit den
 * Beispielseiten aus docs/samples/ durch. Vorher läuft "node build.mjs".
 *
 *   node tests/chrome.mjs
 *
 * Ohne Beispielseiten oder ohne Chrome wird der Test übersprungen (Exit-Code 0, Hinweis).
 */
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TESTS = dirname(fileURLToPath(import.meta.url));
const WURZEL = dirname(TESTS);

const build = spawnSync(process.execPath, ['build.mjs'], { cwd: WURZEL, encoding: 'utf8' });
if (build.status !== 0) {
  console.log(build.stdout, build.stderr);
  console.log('Build fehlgeschlagen – Test nicht gestartet.');
  process.exit(1);
}
const lauf = spawnSync(process.execPath, [join(TESTS, 'chrome', 'gesamt.cjs')], { cwd: WURZEL, stdio: 'inherit', timeout: 20 * 60 * 1000 });
process.exit(lauf.status === 77 ? 0 : lauf.status ?? 1);
