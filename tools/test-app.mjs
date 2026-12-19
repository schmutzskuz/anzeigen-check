// Erstellt ausschließlich eine temporäre Gradle-Kopie für :app:assembleDebug.
// Vorher node build.mjs ausführen. Kein Zugriff auf Release-Schlüssel oder Signaturdateien.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const wurzel = fileURLToPath(new URL('../', import.meta.url));
const quelle = name => path.join(wurzel, name);
const lesen = name => fs.readFileSync(quelle(name), 'utf8').replace(/\r/g, '');
const json = name => JSON.parse(lesen(name));
const dep = process.env.TAGCHECK_OCR;
assert(dep && process.env.ANDROID_USER_HOME, 'TAGCHECK_OCR und bisheriges ANDROID_USER_HOME angeben');
assert(fs.existsSync(path.join(process.env.ANDROID_USER_HOME, 'debug.keystore')), 'Bisheriger Debug-Schlüssel fehlt');
const test = fs.mkdtempSync(path.join(os.tmpdir(), 'tagcheck-chat-'));
const ziel = name => path.join(test, name);
function kopie(name, neu = name) {
  fs.cpSync(quelle(name), ziel(neu), { recursive: true, force: false, errorOnExist: true });
}
function schreibe(name, wert) {
  fs.mkdirSync(path.dirname(ziel(name)), { recursive: true });
  fs.writeFileSync(ziel(name), wert);
}
function geprueft(name, hash, ausgabe) {
  const daten = fs.readFileSync(path.join(dep, name));
  assert.equal(createHash('sha256').update(daten).digest('hex'), hash, name);
  schreibe(ausgabe, daten);
}
// Bei einem geänderten Aufbau abbrechen statt die Trennung unbemerkt zu verlieren.
function ersetze(text, alt, neu) {
  assert.equal(text.split(alt).length, 2, 'Eindeutige Einfügestelle fehlt: ' + alt);
  return text.replace(alt, () => neu);
}
const modul = 'app/android/app/';
const debug = modul + 'src/debug/';
const java = modul + 'src/main/java/info/tagcheck/app/';
const assets = modul + 'src/main/assets/';
const web = assets + 'public/';
const name = 'TagCheck Test';
const id = 'info.tagcheck.app.test';
const testCode = 23;
const version = json('app/version.json');
assert.equal(version.versionName, '2.0.0');
assert.equal(version.versionCode, 14);
assert(lesen('app/www/fassung.js').includes(JSON.stringify(version.versionName)));
// Eine unveränderte Versionsnummer beweist keinen aktuellen Webstand.
for (const datei of ['chatansicht.js', 'chatpruefung.js', 'chat.css', 'linkpruefung.js', 'teilen.js', 'i18n.js']) {
  const kopie = lesen('app/www/core/' + datei);
  assert.equal(kopie.slice(kopie.indexOf('\n') + 1), lesen('core/' + datei), datei + ' veraltet – node build.mjs ausführen');
}
for (const sprache of ['de', 'en']) {
  const datei = '_locales/' + sprache + '/messages.json';
  assert.deepEqual(json('app/www/' + datei), { ...json('core/' + datei), ...json('app/texte/' + sprache + '.json') },
    datei + ' veraltet – node build.mjs ausführen');
}
const dateien = execFileSync('git', ['ls-files', '-z', 'app/android'], { cwd: wurzel, encoding: 'utf8' });
for (const datei of dateien.split('\0').filter(Boolean)) {
  if (/keystore|\.jks|google-services|local\.properties|assets\/|\.pem|\.local\.|\.env/i.test(datei)) continue;
  kopie(datei);
}
for (const ort of ['app/android/capacitor-cordova-android-plugins',
  'app/node_modules/@capacitor/android/capacitor', 'app/node_modules/@capacitor/app/android']) {
  for (const teil of ['src', 'build.gradle', 'cordova.variables.gradle', 'proguard-rules.pro', 'consumer-rules.pro']) {
    if (fs.existsSync(quelle(ort + '/' + teil))) kopie(ort + '/' + teil);
  }
}
kopie('app/version.json');
kopie(assets + 'capacitor.plugins.json');
for (const f of ['cordova.js', 'cordova_plugins.js']) kopie(web + f);
const config = json('app/capacitor.config.json');
assert.equal(config.appId + '.test', id);
config.android.webContentsDebuggingEnabled = false;
// Gleicher Ursprung und Speicher. Der Startpfad kennzeichnet den Paketwechsel.
config.server = { ...config.server, appStartPath: '/?test=' + testCode };
schreibe(assets + 'capacitor.config.json', JSON.stringify({ ...config, appId: id, appName: name }));
const gradle = ersetze(lesen(modul + 'build.gradle'), '    buildTypes {', `    buildTypes {
        debug {
            applicationIdSuffix ".test"
            signingConfig signingConfigs.debug
        }`);
schreibe(modul + 'build.gradle', ersetze(gradle, ':!chatansicht.js:!chatpruefung.js', '') + `
android.applicationVariants.all { variante ->
    if (variante.buildType.name == 'debug') {
        variante.outputs.all { versionCodeOverride = ${testCode} }
    }
}
dependencies { debugImplementation files('libs/tesseract4android-4.9.0.aar') }
`);
schreibe(debug + 'res/values/strings.xml', lesen(modul + 'src/main/res/values/strings.xml')
  .replaceAll('>TagCheck<', '>' + name + '<').replaceAll('>info.tagcheck.app<', '>' + id + '<'));
kopie('app/test/AndroidManifest.xml', debug + 'AndroidManifest.xml');
for (const klasse of ['ChatBilderPlugin', 'BildLeser', 'BildPlan', 'Blasen', 'Originale']) {
  kopie('app/test/' + klasse + '.java', debug + 'java/info/tagcheck/app/' + klasse + '.java');
}
schreibe(java + 'MainActivity.java', ersetze(lesen(java + 'MainActivity.java'), 'registerPlugin(TagCheckPlugin.class);',
  'registerPlugin(ChatBilderPlugin.class);\n        registerPlugin(TagCheckPlugin.class);'));
let plugin = ersetze(lesen(java + 'TagCheckPlugin.java'), 'CharSequence text = intent.getCharSequenceExtra',
  'if (intent.getType() != null && intent.getType().startsWith("image/")) return null;\n        CharSequence text = intent.getCharSequenceExtra');
plugin = ersetze(plugin, 'new ComponentName[] { getActivity().getComponentName() }',
  'new ComponentName[] { getActivity().getComponentName(), new ComponentName("info.tagcheck.app", MainActivity.class.getName()) }');
schreibe(java + 'TagCheckPlugin.java', plugin);
geprueft('tesseract4android-4.9.0.aar', 'bce5d6413a1a5ae3d7240033fbbc851ba3217d0a08d9769400e17a077f42cb2a', modul + 'libs/tesseract4android-4.9.0.aar');
geprueft('deu.traineddata', '19d219bbb6672c869d20a9636c6816a81eb9a71796cb93ebe0cb1530e2cdb22d', debug + 'assets/tessdata/deu.traineddata');
geprueft('eng.traineddata', '7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2', debug + 'assets/tessdata/eng.traineddata');
geprueft('LICENSE-ocr.txt', 'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30', debug + 'assets/LICENSE-ocr.txt');
kopie('app/test/QUELLEN.txt', debug + 'assets/QUELLEN.txt');

for (const f of ['core', 'icons', 'app.css', 'verlauf.js', 'fassung.js', 'capacitor.js', 'netz.js']) kopie('app/www/' + f, web + f);
for (const f of ['schutz.js', 'chatbilder.css']) kopie('app/test/' + f, web + f);
schreibe(web + 'chatbilder.js', lesen('app/test/chatbilder.js') + '\nAnzeigenCheck.chatbilder.stand = ' + testCode + ';\n');
const standTexte = {};
for (const sprache of ['de', 'en']) {
  const datei = '_locales/' + sprache + '/messages.json';
  const texte = json('app/test/texte/' + sprache + '.json');
  standTexte[sprache] = Object.fromEntries(Object.entries(texte).filter(([key]) => key.startsWith('testStand'))
    .map(([key, wert]) => [key, wert.message]));
  schreibe(web + datei, JSON.stringify({ ...json('app/www/' + datei), ...texte }));
}
schreibe(web + 'teststand.js', ';(' + lesen('app/test/teststand.js') + ')(' + JSON.stringify(standTexte) + ');\n');
schreibe(web + 'speicher.js', ersetze(lesen('app/www/speicher.js'), "DB_NAME = 'tagcheck'", "DB_NAME = 'tagcheck-test'"));
schreibe(web + 'einstellungen.js', ersetze(lesen('app/www/einstellungen.js'), 'https://api.tagcheck.info', 'https://test.invalid'));
let html = lesen('app/www/index.html').replaceAll('>TagCheck<', '>TagCheck Test<');
for (const vor of ['<div class="karte start-menue">', '<div id="ergebnis"></div>']) {
  html = ersetze(html, vor, '<p class="hinweis" data-i18n="testModus"></p>\n      ' + vor);
}
// Nur diese getrennte App erhält die Freigabe durch Einbindung der Chatmodule.
html = ersetze(html, '<script src="core/teilen.js"></script>',
  '<script src="core/chatpruefung.js"></script>\n  <script src="core/teilen.js"></script>\n  <script src="core/chatansicht.js"></script>');
html = ersetze(html, '<span class="chat-status" data-i18n="chatInArbeit"></span></strong>',
  '<span class="chat-beta" data-i18n="chatBeta"></span></strong><small data-i18n="appStartChat"></small>');
html = ersetze(html, '</head>', '  <link rel="stylesheet" href="chatbilder.css">\n</head>');
html = ersetze(html, '<script src="app.js"></script>',
  '<script src="schutz.js"></script>\n  <script src="chatbilder.js"></script>\n  <script src="app.js"></script>');
html = ersetze(html, '<html lang="en">', '<html lang="en" data-test-web="' + testCode + '">');
html = ersetze(html, '</body>', '  <script src="teststand.js"></script>\n</body>');
html = html.replace(/(src|href)="([\w./-]+\.(?:css|js))"/g, '$1="$2?test=' + testCode + '"');
schreibe(web + 'index.html', html);
let app = ersetze(lesen('app/www/app.js'), "if (updateLaeuft || !appVersion) return;", "if (AC.einstellungen.SERVER === 'https://test.invalid' || updateLaeuft || !appVersion) return;");
app = ersetze(app, "$('server').textContent = AC.einstellungen.SERVER;", "$('server').textContent = t('testLokal');");
app = ersetze(app, '  function leereAuswahl() {', `  const importChat = AC.chatbilder.erzeuge(chat, cap.registerPlugin('ChatBilder'), () => {
    if (ansichtJetzt !== 'chat') oeffneChat();
  });
  function leereAuswahl() {`);
app = ersetze(app, '  function leereChat() {', '  function leereChat() {\n    importChat.leere();');
app = ersetze(app, '    chat.zuruecksetzen(text);', '    importChat.leere();\n    chat.zuruecksetzen(text);\n    importChat.vorschau();');
app = ersetze(app, '    pruefeUpdate();', '    pruefeUpdate();\n    importChat.start();');
app = ersetze(app, '    if (!text) chat.feld.focus();', '    if (!text) chat.feld.focus({ preventScroll: true });');
app = ersetze(app, '_locales/${ziel}/messages.json', '_locales/${ziel}/messages.json?test=' + testCode);
app = ersetze(app, '  function zurueck() {', '  function zurueck() {\n    if (importChat.zurueck()) return true;');
schreibe(web + 'app.js', 'AnzeigenCheck.testWeb = ' + testCode + ';\n' + app);
console.log(test);
