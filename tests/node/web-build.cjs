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
for (const datei of ['core', 'extension', 'build.mjs', 'release-app.mjs', 'tools/chat-android.mjs',
  'app/test/chatbilder.js', 'app/test/chatbilder.css', 'app/test/texte', 'CHANGELOG.md',
  'app/version.json', 'website/app-version.json', 'website/produkt.css', 'backend/public/api.php', 'docs/DATENSCHUTZ.md', 'docs/PRIVACY.md',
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
const download = 'https://github.com/schmutzskuz/anzeigen-check/releases/download/app-v' + app.versionName + '/tagcheck-' + app.versionName + '.apk';
schreiben('website/app-version.json', JSON.stringify({ ...app, download }));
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

if (process.env.TAGCHECK_WEB_ONLY === '1') {
  build();
  console.log('übersprungen: ZIP-Prüfung in der Testkopie (nur Website)');
} else {
  // Nur in der Kopie: Auch gültig benannte lokale Skripte und Altlasten dürfen nicht ins ZIP.
  schreiben('extension/src/lokal.js', '/* Test */');
  const dist = ziel(path.relative(HILFE.WURZEL, HILFE.DIST));
  for (const browser of ['chrome', 'firefox']) {
    fs.mkdirSync(path.join(dist, 'store', browser), { recursive: true });
    fs.writeFileSync(path.join(dist, 'store', browser, 'veraltet.js'), '/* Test */');
  }
  execFileSync(process.execPath, ['build.mjs'], { cwd: ordner, windowsHide: true, stdio: 'pipe' });
  for (const browser of ['chrome', 'firefox']) {
    const zip = fs.readFileSync(path.join(dist, 'tagcheck-' + browser + '.zip')).toString('latin1');
    pruefe(!/lokal\.js|veraltet\.js|icons\/\w+\.svg/.test(zip), browser + ': keine lokalen Dateien');
    for (const datei of ['src/background.js', 'core/ideen.js', 'core/teilen.js', 'popup/popup.css',
      'options/options.js', 'icons/icon-128.png', '_locales/de/messages.json', '_locales/en/messages.json']) {
      pruefe(zip.includes(datei), browser + ': ' + datei);
    }
  }
}
for (const sprache of ['', 'en/']) {
  const seite = lesen('website/' + sprache + 'index.html');
  const sichtbar = seite.replace(/<template data-tester>[\s\S]*?<\/template>/g, '');
  const punkt = sprache ? 'Version change test' : 'Test des Versionswechsels';
  pruefe(!sichtbar.includes('href="#tester"') && !sichtbar.includes('id="tester"'), 'Testbereich abgeschaltet');
  pruefe(!sichtbar.includes('(Beta)') && sichtbar.includes('<!-- play:badge --><a class="knopf hell" href="app.html" target="_blank" rel="noopener noreferrer"'), 'Anleitung statt Test');
  pruefe(!seite.includes('https://play.google.com/') && !seite.includes('class="play-badge"'), 'Kein Store-Link ohne Freigabe');
  pruefe(sichtbar.includes('tagcheck-' + app.versionName + '.apk'), 'APK');
  pruefe(sichtbar.includes('<!-- version:erweiterung -->' + manifest.version) && sichtbar.includes('<!-- version:app -->' + app.versionName), 'Getrennte Versionen');
  pruefe(['start.css', 'produkt.css', 'start.js'].every(name => seite.includes(name + '?v=' + cache)), 'Cache');
  pruefe(sichtbar.includes(sprache ? 'TagCheck 2.0 at a glance' : 'TagCheck 2.0 im Überblick') &&
    sichtbar.includes(sprache ? 'For Android, Chrome, Microsoft Edge and Mozilla Firefox.' : 'Für Android, Chrome, Microsoft Edge und Mozilla Firefox.') &&
    sichtbar.includes('<!-- version:firefox -->' + manifest.version) && sichtbar.includes('Chrome &amp; Edge <!-- version:erweiterung -->' + manifest.version) && !sichtbar.includes('<!-- release:status --><small>'),
    'Gemeinsamer Auftritt nach datierter Freigabe');
  pruefe(sichtbar.includes(punkt) && lesen('website/' + sprache + 'neu.html').includes(punkt), 'Neuigkeiten');
}
schreiben('CHANGELOG.md', '## Erweiterung 9.0.0 – unveröffentlicht\n\n### Für Nutzer\n- SperrprobeDE\n\n### For users\n- SperrprobeEN\n\n' + lesen('CHANGELOG.md'));
build();
pruefe(html.every(f => !/9\.0\.0|SperrprobeDE|SperrprobeEN/.test(lesen('website/' + f))), 'Unveröffentlichte Erweiterung bleibt verborgen');
const stand = () => html.map(datei => lesen('website/' + datei));
const vorher = stand();
build();
pruefe(stand().every((text, i) => text === vorher[i]), 'Wiederholter Build');
schreiben('CHANGELOG.md', lesen('CHANGELOG.md').replace(/^(## Webseite Android 2\.0 – ).*$/m, (_, titel) => titel + '03.04.2030'));
build();
pruefe(['index.html', 'en/index.html'].every(name => lesen('website/' + name).includes('data-release-start="2030-04-03"')), 'Datum des Originals statt eines Patches');
const stilLink = () => lesen('website/index.html').match(/produkt\.css\?v=[^"]+/)[0];
const vorStil = stilLink();
schreiben('website/produkt.css', lesen('website/produkt.css') + '\n/* Neuer Stil */');
build();
pruefe(stilLink() !== vorStil && lesen('website/en/index.html').includes(stilLink()), 'Neuer Produktstil auch ohne Backend-Update');
// Eine Play-Freigabe allein ist keine neue APK. Bei widersprüchlichem Updatekanal abbrechen.
const play = naechste(app.versionName);
schreiben('app/version.json', JSON.stringify({ ...app, versionName: play, versionCode: app.versionCode + 1, playStoreUrl: 'https://play.google.com/store/apps/details?id=info.tagcheck.app' }));
schreiben('CHANGELOG.md', '## App ' + play + ' (Google Play) – 02.01.2030\n\n' + lesen('CHANGELOG.md'));
build();
pruefe(html.every(f => !lesen('website/' + f).includes('tagcheck-' + play + '.apk')) &&
  ['index.html', 'en/index.html', 'app.html', 'en/app.html'].every(f => {
    const t = lesen('website/' + f);
    return t.includes(download) && t.includes('<!-- version:app -->' + play) && t.includes('<!-- version:apk -->' + app.versionName);
  }), 'Play-Update lässt den bestätigten APK-Kanal unverändert');
schreiben('website/app-version.json', JSON.stringify({ ...app, download: 'https://example.invalid/fehler.apk' }));
assert.throws(build, /APK-Freigabe/);
n++;
manifest.version = '99.8.7';
schreiben('extension/manifest.json', JSON.stringify(manifest));
assert.throws(build, /Haupt- und Nebenversion/);
n++;
console.log(`${n} / ${n} bestanden`);
