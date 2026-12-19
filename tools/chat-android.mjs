// Gemeinsame, explizite Android-Freigabe. Ausschließlich in ein frisches Variantenverzeichnis schreiben.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const wurzel = fileURLToPath(new URL('../', import.meta.url));
const quelle = name => path.join(wurzel, name);
const lesen = name => fs.readFileSync(quelle(name), 'utf8').replace(/\r/g, '');
const json = name => JSON.parse(lesen(name));
// Bei einem geänderten Aufbau abbrechen statt die Trennung unbemerkt zu verlieren.
function ersetze(text, alt, neu) {
  assert.equal(text.split(alt).length, 2, 'Eindeutige Einfügestelle fehlt: ' + alt);
  return text.replace(alt, () => neu);
}

export function vorbereiten(ordner, { debug = false } = {}) {
  const dep = process.env.TAGCHECK_OCR;
  assert(dep, 'Bisheriges TAGCHECK_OCR für den lokalen Chat-Build angeben');
  const ziel = name => path.join(ordner, name);
  function schreibe(name, wert) {
    fs.mkdirSync(path.dirname(ziel(name)), { recursive: true });
    fs.writeFileSync(ziel(name), wert);
  }
  function geprueft(name, hash, ausgabe) {
    const daten = fs.readFileSync(path.join(dep, name));
    assert.equal(createHash('sha256').update(daten).digest('hex'), hash, name);
    schreibe(ausgabe, daten);
  }
  geprueft('tesseract4android-4.9.0.aar', 'bce5d6413a1a5ae3d7240033fbbc851ba3217d0a08d9769400e17a077f42cb2a', 'libs/tesseract4android-4.9.0.aar');
  geprueft('deu.traineddata', '19d219bbb6672c869d20a9636c6816a81eb9a71796cb93ebe0cb1530e2cdb22d', 'assets/tessdata/deu.traineddata');
  geprueft('eng.traineddata', '7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2', 'assets/tessdata/eng.traineddata');
  geprueft('LICENSE-ocr.txt', 'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30', 'assets/LICENSE-ocr.txt');
  schreibe('assets/QUELLEN.txt', lesen('app/test/QUELLEN.txt').replace('TagCheck Test', 'TagCheck'));
  const java = 'java/info/tagcheck/app/';
  for (const klasse of ['ChatBilderPlugin', 'BildLeser', 'BildPlan', 'Blasen', 'Originale']) {
    schreibe(java + klasse + '.java', lesen('app/test/' + klasse + '.java'));
  }
  const web = 'assets/public/';
  let html = lesen('app/www/index.html');
  html = ersetze(html, '<script src="core/teilen.js"></script>',
    '<script src="core/chatpruefung.js"></script>\n  <script src="core/teilen.js"></script>\n  <script src="core/chatansicht.js"></script>');
  html = ersetze(html, '<span class="chat-status" data-i18n="chatInArbeit"></span></strong>',
    '<span class="chat-beta" data-i18n="chatBeta"></span></strong><small data-i18n="appStartChat"></small>');
  html = ersetze(html, '</head>', '  <link rel="stylesheet" href="chatbilder.css">\n</head>');
  html = ersetze(html, '<script src="app.js"></script>',
    (debug ? '<script src="schutz.js"></script>\n  <script src="bildstatus.js"></script>\n  ' : '') + '<script src="chatbilder.js"></script>\n  <script src="app.js"></script>');
  if (debug) return html;
  schreibe(web + 'index.html', html);
  for (const datei of ['chatbilder.js', 'chatbilder.css']) schreibe(web + datei, lesen('app/test/' + datei));

  // Die reguläre App behält Speicher, Einstellungen, Feedback und Capacitor-Konfiguration.
  const assets = 'app/android/app/src/main/assets/';
  for (const datei of ['capacitor.config.json', 'public/cordova.js', 'public/cordova_plugins.js']) {
    schreibe('assets/' + datei, lesen(assets + datei));
  }
  const plugins = json(assets + 'capacitor.plugins.json');
  plugins.push({ pkg: 'tagcheck-chatbilder', classpath: 'info.tagcheck.app.ChatBilderPlugin' });
  schreibe('assets/capacitor.plugins.json', JSON.stringify(plugins));
  for (const datei of ['core','icons','app.css','app.js','verlauf.js','fassung.js','capacitor.js','netz.js','speicher.js','einstellungen.js']) {
    fs.cpSync(quelle('app/www/' + datei), ziel(web + datei), { recursive: true });
  }
  for (const sprache of ['de', 'en']) {
    const datei = '_locales/' + sprache + '/messages.json';
    const texte = json('app/test/texte/' + sprache + '.json');
    const ocr = Object.fromEntries(Object.entries(texte).filter(([key]) =>
      key.startsWith('ocr') && !/^ocr(Diagnose|Bilder|Beitraege|Systemteile|Unklar|Lesefehler|Geprueft|Antwortbezug|Berechnet|Gerendert|Ja|Nein)$/.test(key)));
    schreibe(web + datei, JSON.stringify({ ...json('app/www/' + datei), ...ocr }));
  }
}
