// Einen Versionswechsel mit dem echten Build in einer getrennten Projektkopie nachstellen.
const HILFE = require('../hilfe.cjs');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const ordner = HILFE.tempOrdner('web-build');
const ziel = datei => path.join(ordner, datei);
const lesen = datei => fs.readFileSync(ziel(datei), 'utf8');
const schreiben = (datei, wert) => fs.writeFileSync(ziel(datei), wert);
const build = () => execFileSync(process.execPath, ['build.mjs', '--webseite'], { cwd: ordner, windowsHide: true, stdio: 'pipe' });
const html = ['index.html', 'en/index.html', 'app.html', 'en/app.html', 'neu.html', 'en/neu.html'];
for (const datei of ['core', 'extension', 'build.mjs', 'release-app.mjs', 'tools/chat-android.mjs', 'CHANGELOG.md',
  'app/version.json', 'backend/public/api.php', 'docs/DATENSCHUTZ.md', 'docs/PRIVACY.md',
  ...html.map(datei => 'website/' + datei)]) {
  fs.cpSync(path.join(HILFE.WURZEL, datei), ziel(datei), { recursive: true });
}
schreiben('docs/anbieter.json', JSON.stringify({ name: 'Test', strasse: 'Test', ort: 'Test', land: 'Test', email: 'test@example.invalid' }));
const app = JSON.parse(lesen('app/version.json'));
const manifest = JSON.parse(lesen('extension/manifest.json'));
const naechste = version => version.replace(/\d+$/, n => Number(n) + 1);
const cache = naechste(HILFE.backendVersion());
manifest.version = naechste(manifest.version);
app.versionName = naechste(naechste(manifest.version));
app.versionCode++;
app.testerBanner = app.beta = false;
app.playStoreUrl = app.playTestUrl = '';
schreiben('backend/public/api.php', lesen('backend/public/api.php').replace("const VERSION = '" + HILFE.backendVersion() + "'", "const VERSION = '" + cache + "'"));
schreiben('extension/manifest.json', JSON.stringify(manifest));
schreiben('app/version.json', JSON.stringify(app));
schreiben('CHANGELOG.md', `## Erweiterung ${manifest.version}, App ${app.versionName} – 01.01.2030

### Für Nutzer
- Test des Versionswechsels

### For users
- Version change test

` + lesen('CHANGELOG.md'));
let n = 0;
function pruefe(ok, name) {
  assert.ok(ok, name);
  n++;
}

build();
for (const sprache of ['', 'en/']) {
  const seite = lesen('website/' + sprache + 'index.html');
  const sichtbar = seite.replace(/<template data-tester>[\s\S]*?<\/template>/g, '');
  const punkt = sprache ? 'Version change test' : 'Test des Versionswechsels';
  pruefe(!sichtbar.includes('href="#tester"') && !sichtbar.includes('id="tester"'), 'Testbereich abgeschaltet');
  pruefe(!sichtbar.includes('Beta') && sichtbar.includes('<!-- android --><a class="knopf hell" href="app.html" target="_blank" rel="noopener noreferrer"'), 'Anleitung statt Test');
  pruefe(sichtbar.includes('tagcheck-' + app.versionName + '.apk'), 'APK');
  pruefe(sichtbar.includes('<!-- version:gemeinsam -->' + manifest.version.replace(/\.\d+$/, '') + '<!-- /version:gemeinsam -->'), 'Gemeinsame Version trotz verschiedener Patches');
  pruefe(['start.css', 'produkt.css', 'start.js'].every(name => seite.includes(name + '?v=' + cache)), 'Cache');
  pruefe(sichtbar.includes(punkt) && lesen('website/' + sprache + 'neu.html').includes(punkt), 'Neuigkeiten');
}
app.testerBanner = app.beta = true;
app.playTestUrl = 'https://play.google.com/apps/testing/example.invalid';
schreiben('app/version.json', JSON.stringify(app));
build();
for (const sprache of ['', 'en/']) {
  const seite = lesen('website/' + sprache + 'index.html');
  pruefe(!seite.includes('<template data-tester>') && seite.includes('id="tester"') && seite.includes('<!-- android --><a class="knopf hell" href="#tester">'), 'Testbereich wieder sichtbar');
  pruefe(seite.includes(app.playTestUrl) && seite.includes('(Beta)'), 'Play-Test und Beta');
}
const stand = () => html.map(datei => lesen('website/' + datei));
const vorher = stand();
build();
pruefe(stand().every((text, i) => text === vorher[i]), 'Wiederholter Build');
schreiben('CHANGELOG.md', lesen('CHANGELOG.md').replace(/^(## Erweiterung 2\.0\.0, App 2\.0\.0.* – ).*$/m, (_, titel) => titel + '03.04.2030'));
build();
pruefe(['index.html', 'en/index.html'].every(name => lesen('website/' + name).includes('data-release-start="2030-04-03"')), 'Datum des Originals statt eines Patches');
manifest.version = '99.8.7';
schreiben('extension/manifest.json', JSON.stringify(manifest));
assert.throws(build, /Haupt- und Nebenversion/);
n++;
console.log(`${n} / ${n} bestanden`);
