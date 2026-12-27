/**
 * Baut die Fassungen der Erweiterung und die Datenschutz-Webseite.
 *
 *   node build.mjs
 *
 * Erzeugt:
 *   extension/core/, extension/_locales/   Kopie des gemeinsamen Kerns aus core/ (nicht im Git)
 *   app/www/core/, app/www/_locales/, app/www/icons/   dasselbe für die Android-App
 *   dist/firefox/                Entwicklerfassung für Firefox (zum Laden als temporäres Add-on)
 *   dist/store/chrome/            Store-Fassung für den Chrome Web Store
 *   dist/store/firefox/           Store-Fassung für addons.mozilla.org
 *   dist/tagcheck-chrome.zip      zum Hochladen in den Chrome Web Store
 *   dist/tagcheck-firefox.zip     zum Hochladen bei addons.mozilla.org
 *   backend/public/datenschutz.html  aus docs/DATENSCHUTZ.md und docs/PRIVACY.md (für den Server)
 *   website/datenschutz.html         dieselbe Seite für die Projekt-Domain tagcheck.info
 *   website/impressum.html           Impressum aus docs/anbieter.json
 *   website/app-version.json         aktuelle App-Version für den Update-Hinweis der App
 *   website/neu.html, en/neu.html    "Was ist neu?" aus den Abschnitten "Für Nutzer" / "For users"
 *                                    in CHANGELOG.md; Versionen und APK-Links in den Webseiten
 * Name, Anschrift und E-Mail stehen nur in docs/anbieter.json; das Skript schreibt sie auch in
 * docs/DATENSCHUTZ.md und docs/PRIVACY.md (zwischen den Markierungen <!-- anbieter -->).
 *
 * Chrome lädt zum Entwickeln direkt den Ordner extension/. Firefox kennt keinen Service Worker für
 * Erweiterungen; dort wird background.service_worker durch background.scripts ersetzt und
 * browser_specific_settings.gecko ergänzt (Kennung, Mindestversion, Datenerhebung).
 * Die Store-Fassungen haben die Server-Adresse fest eingebaut (src/ausgabe.js mit store: true).
 * Ohne Abhängigkeiten, nur Node (ab 22, wegen zlib.crc32). Das Skript löscht nichts außer den
 * beiden ZIP-Dateien, die es selbst neu schreibt.
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { crc32, deflateRawSync } from 'node:zlib';
import { apkName, downloadUrl, leseVersion } from './release-app.mjs';

const WURZEL = dirname(fileURLToPath(import.meta.url));
const QUELLE = join(WURZEL, 'extension');
const nurAndroid = process.argv.includes('--android');
const nurWeb = process.argv.includes('--webseite');
const nurProduktseiten = nurWeb && process.env.TAGCHECK_WEB_ONLY === '1';
const APP_WWW = join(WURZEL, 'app', 'www');
// Lokale Prüfläufe dürfen vorhandene Store-Pakete nicht überschreiben.
const DIST = join(WURZEL, 'dist', process.env.TAGCHECK_RC === 'browser' ? 'browser-build' : process.env.TAGCHECK_RC === '1' ? 'rc-build' : '');

// Server der Store-Fassung; seine allowed_origins müssen die Store-Kennungen enthalten.
const STORE_BACKEND = 'https://api.tagcheck.info';
// Datenschutzerklärung auf der Projekt-Domain (Dokumentstamm = Ordner website/)
const DATENSCHUTZ_URL = 'https://tagcheck.info/datenschutz.html';

const GECKO = {
  id: 'tagcheck@schmutzskuz',
  // data_collection_permissions gibt es ab Firefox 140
  strict_min_version: '140.0',
  // Pflicht für neue Einreichungen bei addons.mozilla.org (seit 03.11.2025): Übertragen werden
  // Prüfsummen von Seiteninhalten (Fotos, Titel- und Satz-Hashes) und Anzeigennummern
  data_collection_permissions: {
    required: ['websiteContent', 'browsingActivity'],
    // Freitext und die Browser-/Versionsangabe bei Bewertungsrückmeldungen.
    optional: ['personalCommunications', 'technicalAndInteraction'],
  },
};
// Firefox für Android kennt data_collection_permissions erst ab 142 (sonst Warnung bei AMO)
const GECKO_ANDROID = { strict_min_version: '142.0' };

// Nur die LSTM-Laufzeit und die beiden geprüften Modelle aus dem Android-Release.
const OCR = {
  'tesseract-core-lstm.js': '48a3ee8e00924cb8c7f0cc0d099b1318fea120af56b3ee8fb3a70dd2311806c2',
  'tesseract-core-lstm.wasm': '220e2e87551edccb85519796a170469f8ab2a8055216789e3b8b1ada18b7bc2b',
  'deu.traineddata': '19d219bbb6672c869d20a9636c6816a81eb9a71796cb93ebe0cb1530e2cdb22d',
  'eng.traineddata': '7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2',
};
const AUSGESCHLOSSEN = /(^|[\\/])(\.DS_Store|Thumbs\.db|desktop\.ini|\.gitattributes)$/i;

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

/* ---------- Gemeinsamer Kern (core/) ---------- */

/**
 * Kopiert core/ in die Erweiterung und in die App. Parser, Regeln, Hashes, Suche, Server-Client,
 * Ablauf, Darstellung und Texte gibt es so nur einmal. Die Kopien sind nicht im Git
 * (siehe .gitignore); Chrome lädt extension/ also erst nach einem Lauf dieses Skripts.
 */
function kopiereKern() {
  const kern = join(WURZEL, 'core');
  const kopfzeile = (datei) => `/* Kopie von core/${datei} – erzeugt von build.mjs. Nur in core/ ändern. */\n`;
  const ziele = [
    { ordner: join(QUELLE, 'core'), locales: join(QUELLE, '_locales') },
    { ordner: join(APP_WWW, 'core'), locales: join(APP_WWW, '_locales') },
  ];
  const kernDateien = readdirSync(kern, { withFileTypes: true }).filter((e) => e.isFile() && /\.(js|css)$/.test(e.name)).map((e) => e.name);
  if (!kernDateien.length) abbrechen('core/ enthält keine Dateien.');
  for (const { ordner, locales } of ziele) {
    if (nurAndroid && !ordner.startsWith(APP_WWW)) continue;
    if (ordner.startsWith(APP_WWW) && !existsSync(APP_WWW)) continue;
    mkdirSync(ordner, { recursive: true });
    for (const datei of kernDateien) {
      const neu = kopfzeile(datei) + readFileSync(join(kern, datei), 'utf8');
      const pfad = join(ordner, datei);
      if (!existsSync(pfad) || readFileSync(pfad, 'utf8') !== neu) writeFileSync(pfad, neu);
    }
    cpSync(join(kern, '_locales'), locales, { recursive: true, force: true });
    schreibeNeuigkeiten(ordner, ordner.startsWith(APP_WWW) ? 'App' : 'Erweiterung');
  }
  if (!nurAndroid && !nurWeb) {
    // Dieselbe Vorschau, Nachrichtenrekonstruktion und Korrektur wie im Android-Release.
    for (const datei of ['chatbilder.js', 'chatbilder.css']) {
      cpSync(join(WURZEL, 'app/test', datei), join(QUELLE, 'core', datei));
    }
    for (const sprache of ['de', 'en']) {
      const pfad = join(QUELLE, '_locales', sprache, 'messages.json');
      const texte = JSON.parse(readFileSync(pfad, 'utf8'));
      const ocr = JSON.parse(readFileSync(join(WURZEL, 'app/test/texte', sprache + '.json'), 'utf8'));
      for (const key of Object.keys(ocr)) {
        if (key.startsWith('ocr') && !/^ocr(Diagnose|Bilder|Beitraege|Systemteile|Unklar|Lesefehler|Geprueft|Antwortbezug|Berechnet|Gerendert|Ja|Nein)$/.test(key)) texte[key] = ocr[key];
      }
      // Auf dem Desktop auch per Maus und Tastatur bedienbar.
      texte.ocrPruefen.message = sprache === 'de'
        ? 'Nachricht zum Bearbeiten auswählen. Unklare Beiträge werden geprüft, selbst als „Ich“ markierte ausgelassen.'
        : 'Select a message to edit it. Unclear senders are included. Messages you mark as “Me” are skipped.';
      texte.ocrZuViele.message = sprache === 'de' ? 'Höchstens 12 Bilder pro Chat.' : 'Up to 12 images per chat.';
      writeFileSync(pfad, JSON.stringify(texte, null, 2) + '\n');
    }
  }
  if (existsSync(APP_WWW)) {
    ergaenzeAppTexte();
    schreibeAppFassung();
    if (!nurAndroid && !nurPlay) schreibeAppVersionDatei();
  }
  // Status- und App-Icons der Erweiterung auch für die App
  if (existsSync(APP_WWW)) {
    mkdirSync(join(APP_WWW, 'icons'), { recursive: true });
    for (const datei of readdirSync(join(QUELLE, 'icons')).filter((d) => /^(gruen|gelb|rot|neutral|icon)-(32|48|128)\.png$|\.svg$/.test(d))) {
      cpSync(join(QUELLE, 'icons', datei), join(APP_WWW, 'icons', datei));
    }
    // Capacitor-Laufzeit für Seiten ohne Bundler (nach "npm install" in app/)
    const capacitor = join(WURZEL, 'app', 'node_modules', '@capacitor', 'core', 'dist', 'capacitor.js');
    if (existsSync(capacitor)) cpSync(capacitor, join(APP_WWW, 'capacitor.js'));
    else console.warn('Hinweis: app/node_modules fehlt – für die App zuerst "npm install" im Ordner app/ ausführen.');
  }
  return kernDateien.length;
}

/* ---------- Nur für die App: eigene Texte, Beta-Schalter ---------- */

/**
 * Texte, die nur die App braucht (app/texte/<sprache>.json), an die Kopie der gemeinsamen Texte
 * anhängen. So ändern sie die Erweiterung nicht. Beide Sprachen müssen dieselben Schlüssel haben.
 */
function ergaenzeAppTexte() {
  const lies = (pfad) => JSON.parse(readFileSync(pfad, 'utf8'));
  const sprachen = ['de', 'en'].map((s) => [s, lies(join(WURZEL, 'app', 'texte', `${s}.json`))]);
  const [de, en] = sprachen.map(([, texte]) => Object.keys(texte).sort().join());
  if (de !== en) abbrechen('app/texte/de.json und en.json haben nicht dieselben Schlüssel.');
  for (const [sprache, texte] of sprachen) {
    const ziel = join(APP_WWW, '_locales', sprache, 'messages.json');
    writeFileSync(ziel, `${JSON.stringify({ ...lies(ziel), ...texte }, null, 2)}\n`);
  }
}

/** app/www/fassung.js aus app/version.json: Beta-Schalter und Version der App. */
function schreibeAppFassung() {
  writeFileSync(join(APP_WWW, 'fassung.js'), `/* Erzeugt von build.mjs aus app/version.json – dort ändern. */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});
  AC.appFassung = Object.freeze({ beta: ${APP_VERSION.beta}, version: ${JSON.stringify(APP_VERSION.versionName)} });
})();
`);
}

/* ---------- "Was ist neu" für Erweiterung und App (offline eingepackt) ---------- */

const NEU_HOECHSTENS = 8;

/** Markdown-Auszeichnungen entfernen: Die Punkte kommen nur als Text ins Panel bzw. die App. */
const nurText = (text) => text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1')
  .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

/**
 * Die letzten Versionen eines Produkts ("Erweiterung" oder "App") mit den Punkten aus
 * "### Für Nutzer" bzw. "### For users": [{ version, datum, punkte[] }], neueste zuerst.
 */
function neuigkeitenFuer(produkt, sprache) {
  const unter = sprache === 'de' ? 'Für Nutzer' : 'For users';
  const text = readFileSync(join(WURZEL, 'CHANGELOG.md'), 'utf8').replace(/\r\n/g, '\n');
  const liste = [];
  for (const abschnitt of text.split(/^## /m).slice(1)) {
    const [kopf, ...rest] = abschnitt.split('\n');
    const [versionen, datum = ''] = kopf.split(/\s+–\s+/);
    const version = versionen.match(new RegExp(`(?:^|,\\s*)${produkt} (\\d+\\.\\d+\\.\\d+)`))?.[1];
    if (!version) continue;
    const teil = rest.join('\n').split(/^### /m).find((t) => t.startsWith(`${unter}\n`));
    if (!teil) continue;
    const punkte = [];
    for (const zeile of teil.split('\n').slice(1)) {
      if (zeile.startsWith('- ')) punkte.push(zeile.slice(2).trim());
      else if (/^ {2}\S/.test(zeile) && punkte.length) punkte[punkte.length - 1] += ` ${zeile.trim()}`;
      else if (zeile.trim()) break;
    }
    // Punkte, die mit "App:" bzw. "Erweiterung:"/"Extension:" beginnen, gelten nur für dieses Produkt
    const fremd = produkt === 'App' ? /^(?:Erweiterung|Extension):\s*/ : /^App:\s*/;
    const eigen = produkt === 'App' ? /^App:\s*/ : /^(?:Erweiterung|Extension):\s*/;
    const passend = punkte.filter((p) => !fremd.test(p)).map((p) => nurText(p.replace(eigen, '')));
    if (!passend.length) continue;
    liste.push({ version, datum: datum === 'unveröffentlicht' && sprache === 'en' ? 'unreleased' : datum.trim(), punkte: passend });
    if (liste.length >= NEU_HOECHSTENS) break;
  }
  return liste;
}

/** core/neuigkeiten.js (nur in den Kopien): AC.neuigkeiten = { de: [...], en: [...] }. */
function schreibeNeuigkeiten(ordner, produkt) {
  const daten = { de: neuigkeitenFuer(produkt, 'de'), en: neuigkeitenFuer(produkt, 'en') };
  if (!daten.de.length || !daten.en.length) abbrechen(`CHANGELOG.md: keine "Für Nutzer"-Punkte für ${produkt}.`);
  const inhalt = `/* Erzeugt von build.mjs aus CHANGELOG.md ("Für Nutzer"/"For users") – dort ändern. */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});
  AC.neuigkeiten = ${JSON.stringify(daten, null, 2)};
})();
`;
  const pfad = join(ordner, 'neuigkeiten.js');
  if (!existsSync(pfad) || readFileSync(pfad, 'utf8') !== inhalt) writeFileSync(pfad, inhalt);
}

/**
 * website/app-version.json aus app/version.json: Die App vergleicht beim Start ihre Version damit
 * und zeigt bei einer neueren "Update verfügbar". Die Datei geht mit dem Push live – die neue
 * Version also erst pushen, wenn das GitHub-Release gleich danach angelegt wird (docs/APP.md).
 */
function schreibeAppVersionDatei() {
  const pfad = join(WURZEL, 'website', 'app-version.json');
  const inhalt = `${JSON.stringify({
    versionName: APP_VERSION.versionName,
    versionCode: APP_VERSION.versionCode,
    beta: APP_VERSION.beta,
    download: downloadUrl(APP_VERSION.versionName),
    hilfe: 'https://tagcheck.info/app.html',
  }, null, 2)}\n`;
  if (!existsSync(pfad) || readFileSync(pfad, 'utf8') !== inhalt) writeFileSync(pfad, inhalt);
}

const APP_VERSION = leseVersion();
const manifest = JSON.parse(readFileSync(join(QUELLE, 'manifest.json'), 'utf8'));
const kurz = nummer => /^(\d+\.\d+)\.\d+$/.exec(nummer)?.[1];
const gemeinsam = kurz(manifest.version);
if (!gemeinsam || gemeinsam !== kurz(APP_VERSION.versionName)) {
  abbrechen('App und Erweiterung brauchen dieselbe Haupt- und Nebenversion.');
}
// Ein reines Play-Release darf den Updatekanal der GitHub-APK nicht vorziehen.
const changelog = readFileSync(join(WURZEL, 'CHANGELOG.md'), 'utf8').replace(/\r\n/g, '\n');
const nurPlay = changelog.split('\n').some(zeile =>
  zeile.startsWith(`## App ${APP_VERSION.versionName} (Google Play) – `));
const anzahlKern = nurWeb ? null : kopiereKern();
if (nurAndroid) {
  console.log('Android-Webdateien aktualisiert.');
  process.exit(0);
}
const serviceWorker = manifest.background?.service_worker;
if (!serviceWorker) abbrechen('extension/manifest.json enthält kein background.service_worker.');
const skripte = hintergrundSkripte(serviceWorker);
const fehlend = skripte.filter((datei) => !existsSync(join(QUELLE, datei)));
if (fehlend.length) abbrechen(`Skript nicht gefunden: ${fehlend.join(', ')}`);

/** Firefox-Manifest: background.scripts statt Service Worker, gecko-Angaben ergänzt. */
function firefoxManifest() {
  const { service_worker: _, ...hintergrund } = manifest.background;
  return {
    ...manifest,
    // Die lokalen Vergleichs-Caches sind nicht für private Sitzungen getrennt.
    incognito: 'not_allowed',
    background: { ...hintergrund, scripts: skripte },
    browser_specific_settings: { ...manifest.browser_specific_settings, gecko: GECKO, gecko_android: GECKO_ANDROID },
  };
}

/** Store-Fassung von src/ausgabe.js: Server fest eingebaut. */
const STORE_AUSGABE = `/** Store-Fassung (erzeugt von build.mjs): Server-Adresse fest eingebaut. */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});
  AC.ausgabe = Object.freeze({
    store: true,
    backendUrl: ${JSON.stringify(STORE_BACKEND)},
    datenschutzUrl: ${JSON.stringify(DATENSCHUTZ_URL)},
  });
})();
`;

/** Nur Laufzeitdateien zulassen, auch wenn im Arbeitsbaum lokale Dateien liegen. */
function storeDateien() {
  const pfade = new Set([
    'manifest.json', '_locales/de/messages.json', '_locales/en/messages.json',
    'chat/lesen.js', 'chat/blasen.js', 'chat/ocr/LICENSE.txt', 'chat/ocr/QUELLEN.txt',
    ...Object.keys(OCR).map(name => 'chat/ocr/' + name),
    ...skripte, ...manifest.content_scripts.flatMap(e => [...e.js, ...e.css]),
    ...Object.values(manifest.icons), ...Object.values(manifest.action.default_icon),
  ]);
  for (const farbe of ['gruen', 'gelb', 'rot', 'neutral']) {
    for (const groesse of [16, 32, 48, 128]) pfade.add(`icons/${farbe}-${groesse}.png`);
  }
  for (const seite of [manifest.action.default_popup, manifest.options_ui.page, 'chat/chat.html']) {
    pfade.add(seite);
    const html = readFileSync(join(QUELLE, seite), 'utf8');
    for (const [, ziel] of html.matchAll(/<(?:script|link|img)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/gi)) {
      pfade.add(posix.join(posix.dirname(seite), ziel));
    }
  }
  // Die lokale Diagnose ist nur in der Entwicklerfassung eingebunden.
  pfade.delete('src/chatdiagnose.js');
  for (const pfad of pfade) {
    if (!/^[\w/-]+\.(?:js|css|html|json|png|txt|traineddata|wasm)$/.test(pfad) || pfad.startsWith('/') || AUSGESCHLOSSEN.test(pfad)) {
      abbrechen('Unzulässige Store-Datei: ' + pfad);
    }
  }
  return [...pfade].map(pfad => pfad.split('/').join(sep));
}

/** Kopiert extension/ nach ziel, schreibt das Manifest und meldet veraltete Dateien. */
function baue(ziel, zielManifest, { store }) {
  mkdirSync(ziel, { recursive: true });
  const quellDateien = new Set(store ? storeDateien() : dateien(QUELLE).filter(datei => !AUSGESCHLOSSEN.test(datei)));
  for (const datei of quellDateien) {
    if (datei === 'manifest.json' || (store && datei === join('src', 'ausgabe.js'))) continue;
    if (store && datei === join('popup', 'popup.html')) {
      const popup = readFileSync(join(QUELLE, datei), 'utf8').replace('  <script src="../src/chatdiagnose.js"></script>', '');
      if (popup.includes('chatdiagnose.js')) abbrechen('Lokale Diagnose im Store-Popup');
      mkdirSync(dirname(join(ziel, datei)), { recursive: true });
      writeFileSync(join(ziel, datei), popup);
    } else cpSync(join(QUELLE, datei), join(ziel, datei));
  }
  if (store) {
    zielManifest = { ...zielManifest, content_scripts: zielManifest.content_scripts.map(e => ({
      ...e, js: e.js.filter(pfad => pfad !== 'src/chatdiagnose.js'),
    })) };
  }
  writeFileSync(join(ziel, 'manifest.json'), `${JSON.stringify(zielManifest, null, 2)}\n`);
  if (store) writeFileSync(join(ziel, 'src', 'ausgabe.js'), STORE_AUSGABE);
  // Kein Löschen im Ausgabeordner. Die ZIP-Datei enthält nur die gewählte Liste.
  const veraltet = dateien(ziel).filter((datei) => !quellDateien.has(datei));
  if (veraltet.length) {
    console.warn(`Hinweis: In ${relative(WURZEL, ziel)} liegen weitere Dateien außerhalb des Builds:\n  ${veraltet.join('\n  ')}`);
    console.warn('Für einen sauberen Stand den Ordner löschen und neu bauen. In die ZIP-Datei kommen sie nicht.');
  }
  return [...quellDateien];
}

/* ---------- ZIP (ohne Abhängigkeiten) ---------- */

/** Schreibt die genannten Dateien eines Ordners als ZIP (Deflate), Pfade mit "/", feste Zeitangabe. */
function zippe(ordner, zipDatei, liste) {
  const lokal = [];
  const verzeichnis = [];
  let versatz = 0;
  // 01.01.2026 00:00 im DOS-Format; gleiche Eingabe ergibt so eine gleiche ZIP-Datei
  const zeit = 0;
  const datum = ((2026 - 1980) << 9) | (1 << 5) | 1;
  for (const pfad of [...liste].sort()) {
    const name = Buffer.from(pfad.split(sep).join('/'), 'utf8');
    const inhalt = readFileSync(join(ordner, pfad));
    const gepackt = deflateRawSync(inhalt, { level: 9 });
    const pruefsumme = crc32(inhalt);
    const kopf = Buffer.alloc(30);
    kopf.writeUInt32LE(0x04034b50, 0);
    kopf.writeUInt16LE(20, 4);         // benötigte Version
    kopf.writeUInt16LE(0x0800, 6);     // Dateinamen in UTF-8
    kopf.writeUInt16LE(8, 8);          // Deflate
    kopf.writeUInt16LE(zeit, 10);
    kopf.writeUInt16LE(datum, 12);
    kopf.writeUInt32LE(pruefsumme, 14);
    kopf.writeUInt32LE(gepackt.length, 18);
    kopf.writeUInt32LE(inhalt.length, 22);
    kopf.writeUInt16LE(name.length, 26);
    kopf.writeUInt16LE(0, 28);
    lokal.push(kopf, name, gepackt);

    const eintrag = Buffer.alloc(46);
    eintrag.writeUInt32LE(0x02014b50, 0);
    eintrag.writeUInt16LE(20, 4);      // erstellt mit
    eintrag.writeUInt16LE(20, 6);
    eintrag.writeUInt16LE(0x0800, 8);
    eintrag.writeUInt16LE(8, 10);
    eintrag.writeUInt16LE(zeit, 12);
    eintrag.writeUInt16LE(datum, 14);
    eintrag.writeUInt32LE(pruefsumme, 16);
    eintrag.writeUInt32LE(gepackt.length, 20);
    eintrag.writeUInt32LE(inhalt.length, 24);
    eintrag.writeUInt16LE(name.length, 28);
    eintrag.writeUInt32LE(versatz, 42);
    verzeichnis.push(eintrag, name);
    versatz += kopf.length + name.length + gepackt.length;
  }
  const zentral = Buffer.concat(verzeichnis);
  const ende = Buffer.alloc(22);
  ende.writeUInt32LE(0x06054b50, 0);
  ende.writeUInt16LE(verzeichnis.length / 2, 8);
  ende.writeUInt16LE(verzeichnis.length / 2, 10);
  ende.writeUInt32LE(zentral.length, 12);
  ende.writeUInt32LE(versatz, 16);
  writeFileSync(zipDatei, Buffer.concat([...lokal, zentral, ende]));
  return verzeichnis.length / 2;
}

// Separater Browser-Build für AMO ohne Anbieterdatei oder Website.
// Der isolierte Webseitentest benötigt keine Browser-Pakete.
let anzahlChrome, anzahlFirefox;
if (!nurWeb) {
  for (const [name, hash] of Object.entries(OCR)) {
    const daten = readFileSync(join(QUELLE, 'chat/ocr', name));
    if (createHash('sha256').update(daten).digest('hex') !== hash) abbrechen('OCR-Prüfsumme: ' + name);
  }
  const firefox = firefoxManifest();
  baue(join(DIST, 'firefox'), firefox, { store: false });
  const listeChrome = baue(join(DIST, 'store', 'chrome'), manifest, { store: true });
  const listeFirefox = baue(join(DIST, 'store', 'firefox'), firefox, { store: true });
  anzahlChrome = zippe(join(DIST, 'store', 'chrome'), join(DIST, 'tagcheck-chrome.zip'), listeChrome);
  anzahlFirefox = zippe(join(DIST, 'store', 'firefox'), join(DIST, 'tagcheck-firefox.zip'), listeFirefox);
}
if (process.argv.includes('--browser')) process.exit(0);

/* ---------- Datenschutz-Webseite aus Markdown ---------- */

const html = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Inline-Formatierung: `Code`, **fett**, Links. */
function inline(text) {
  return html(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])(https:\/\/[^\s)<]+[^\s)<.,;:])/g, '$1<a href="$2">$2</a>');
}

/** Kleiner Markdown-Umwandler für die Datenschutzerklärung (Überschriften, Absätze, Listen, Tabellen). */
function markdownZuHtml(markdown) {
  const zeilen = markdown.replace(/\r\n/g, '\n').split('\n');
  const teile = [];
  let i = 0;
  while (i < zeilen.length) {
    const zeile = zeilen[i];
    // Leerzeilen und HTML-Kommentare (z. B. die Anbieter-Markierung) erzeugen nichts
    if (!zeile.trim() || /^<!--.*-->$/.test(zeile.trim())) { i++; continue; }
    const ueberschrift = zeile.match(/^(#{1,3})\s+(.*)$/);
    if (ueberschrift) {
      const ebene = ueberschrift[1].length;
      // Sprungmarke: "## Titel {#anker}"
      const anker = ueberschrift[2].match(/^(.*?)\s*\{#([\w-]+)\}$/);
      const idAttr = anker ? ` id="${anker[2]}"` : '';
      teile.push(`<h${ebene}${idAttr}>${inline(anker ? anker[1] : ueberschrift[2])}</h${ebene}>`);
      i++;
      continue;
    }
    if (zeile.startsWith('|')) {
      const tabelle = [];
      while (i < zeilen.length && zeilen[i].startsWith('|')) tabelle.push(zeilen[i++]);
      const zellen = (z) => z.replace(/^\||\|$/g, '').split('|').map((zelle) => inline(zelle.trim()));
      const [kopf, , ...rumpf] = tabelle;
      teile.push(`<table><thead><tr>${zellen(kopf).map((z) => `<th>${z}</th>`).join('')}</tr></thead><tbody>${
        rumpf.map((z) => `<tr>${zellen(z).map((zelle) => `<td>${zelle}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      continue;
    }
    if (zeile.startsWith('- ')) {
      const punkte = [];
      while (i < zeilen.length && (zeilen[i].startsWith('- ') || /^ {2}\S/.test(zeilen[i]))) {
        if (zeilen[i].startsWith('- ')) punkte.push(zeilen[i].slice(2));
        else punkte[punkte.length - 1] += ` ${zeilen[i].trim()}`;
        i++;
      }
      teile.push(`<ul>${punkte.map((p) => `<li>${inline(p)}</li>`).join('')}</ul>`);
      continue;
    }
    const absatz = [];
    while (i < zeilen.length && zeilen[i].trim() && !/^(#|\||- |<!--)/.test(zeilen[i])) absatz.push(zeilen[i++]);
    // Backslash am Zeilenende = Zeilenumbruch (z. B. in der Anschrift)
    teile.push(`<p>${absatz.map((z) => (z.endsWith('\\') ? `${inline(z.slice(0, -1))}<br>` : `${inline(z)} `)).join('').trim()}</p>`);
  }
  return teile.join('\n');
}

/* ---------- Anbieterangaben (eine Quelle: docs/anbieter.json) ---------- */

const ANBIETER = JSON.parse(readFileSync(join(WURZEL, 'docs', 'anbieter.json'), 'utf8'));
for (const feld of ['name', 'strasse', 'ort', 'land', 'email']) {
  if (typeof ANBIETER[feld] !== 'string' || !ANBIETER[feld].trim()) abbrechen(`docs/anbieter.json: Feld "${feld}" fehlt.`);
}

/**
 * Schreibt die Anschrift in eine Markdown-Datei, zwischen <!-- anbieter … --> und <!-- /anbieter -->.
 * So stehen Name, Anschrift und E-Mail nur in docs/anbieter.json.
 */
function schreibeAnbieter(datei, mailWort) {
  const pfad = join(WURZEL, 'docs', datei);
  const text = readFileSync(pfad, 'utf8');
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const block = [`${ANBIETER.name}\\`, `${ANBIETER.strasse}\\`, `${ANBIETER.ort}\\`, `${mailWort}: ${ANBIETER.email}`].join(nl);
  const muster = /(<!-- anbieter\b[^\n]*-->\r?\n)[\s\S]*?(<!-- \/anbieter -->)/;
  if (!muster.test(text)) abbrechen(`docs/${datei}: Markierung <!-- anbieter --> … <!-- /anbieter --> fehlt.`);
  const neu = text.replace(muster, (_, anfang, schluss) => `${anfang}${block}${nl}${schluss}`);
  if (neu !== text) writeFileSync(pfad, neu);
}

/* ---------- Rechtsseiten (Datenschutz, Impressum) ---------- */

/** Quellcode des Projekts (Fußzeilen aller Seiten). */
const QUELLCODE_URL = 'https://github.com/schmutzskuz/anzeigen-check';

/** Fußzeile der Rechtsseiten; absolute Adressen, weil die Datenschutz-Seite auch auf api.tagcheck.info liegt. */
function rechtsFuss(sprache) {
  const de = sprache === 'de';
  return `<footer class="fuss">
<a href="https://tagcheck.info/${de ? '' : 'en/'}">${de ? 'Startseite' : 'Home'}</a>
<a href="https://tagcheck.info/impressum.html#${sprache}">${de ? 'Impressum' : 'Legal notice'}</a>
<a href="https://tagcheck.info/datenschutz.html#${sprache}">${de ? 'Datenschutz' : 'Privacy'}</a>
<a href="${QUELLCODE_URL}" rel="noopener">${de ? 'Quellcode auf GitHub' : 'Source code on GitHub'}</a>
</footer>`;
}

/** Gemeinsame Hülle: Deutsch und Englisch in einer Datei, umgeschaltet über #de / #en. */
function rechtsSeite({ titel, quelle, de, en }) {
  return `<!DOCTYPE html>
<!-- Erzeugt von build.mjs aus ${quelle} – dort ändern, nicht hier. -->
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${titel}</title>
  <link rel="icon" href="https://tagcheck.info/assets/icon.svg" type="image/svg+xml">
  <style>
    :root { --akzent: #1e2b3c; --text: #1c1f23; --leise: #6b7076; --flaeche: #f4f4f2; --rand: #e3e3df; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 32px 16px; background: var(--flaeche); color: var(--text);
      font: 15px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
    main { max-width: 760px; margin: 0 auto; padding: 28px; background: #fff; border-radius: 12px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08); }
    nav { display: flex; gap: 16px; margin-bottom: 8px; font-size: 13px; }
    nav .start { margin-right: auto; font-weight: 600; text-decoration: none; }
    a { color: var(--akzent); }
    h1 { font-size: 24px; margin: 8px 0 4px; hyphens: auto; overflow-wrap: anywhere; }
    h2 { font-size: 18px; margin: 28px 0 8px; }
    h3 { font-size: 15px; margin: 20px 0 6px; }
    table { width: 100%; border-collapse: collapse; margin: 8px 0 16px; font-size: 14px; }
    th, td { text-align: left; vertical-align: top; padding: 6px 8px; border-bottom: 1px solid var(--rand); }
    th { color: var(--leise); font-weight: 600; }
    code { font-size: 13px; background: var(--flaeche); padding: 1px 4px; border-radius: 4px; }
    ul { padding-left: 20px; }
    article { display: none; }
    article:target, article:has(:target), body:not(:has(:target)) #de { display: block; }
    h2:target { background: #fff6d6; border-radius: 6px; padding: 4px 8px; margin-left: -8px; }
    .fuss { display: flex; flex-wrap: wrap; gap: 6px 16px; margin-top: 32px; padding-top: 14px;
      border-top: 1px solid var(--rand); font-size: 13px; }
    @media (max-width: 560px) { main { padding: 18px; } table { display: block; overflow-x: auto; font-size: 13px; } }
  </style>
</head>
<body>
  <main>
    <nav><a class="start" href="https://tagcheck.info/">TagCheck</a><a href="#de">Deutsch</a><a href="#en">English</a></nav>
    <article id="de" lang="de">
${de}
${rechtsFuss('de')}
    </article>
    <article id="en" lang="en">
${en}
${rechtsFuss('en')}
    </article>
  </main>
  <script>
    // Ohne Sprungmarke: englisch, wenn der Browser nicht deutsch eingestellt ist
    var deutsch = /^de\\b/i.test(navigator.language || '');
    if (!location.hash && !deutsch) location.replace('#en');
    // #loeschen (Link für Stores) führt Nicht-Deutsche zum englischen Abschnitt
    if (location.hash === '#loeschen' && !deutsch) location.replace('#deletion');
  </script>
</body>
</html>
`;
}

function datenschutzSeite() {
  return rechtsSeite({
    titel: 'TagCheck – Datenschutz / Privacy',
    quelle: 'docs/DATENSCHUTZ.md und docs/PRIVACY.md',
    de: markdownZuHtml(readFileSync(join(WURZEL, 'docs', 'DATENSCHUTZ.md'), 'utf8')),
    en: markdownZuHtml(readFileSync(join(WURZEL, 'docs', 'PRIVACY.md'), 'utf8')),
  });
}

/* ---------- Versionen, APK-Links und "Was ist neu?" auf der Webseite ---------- */

const APK_LINK = /https:\/\/github\.com\/schmutzskuz\/anzeigen-check\/releases\/(?:latest\/download\/tagcheck\.apk|download\/app-v\d+\.\d+\.\d+\/tagcheck-\d+\.\d+\.\d+\.apk)/g;

// Die erste datierte Freigabe je Vertriebsweg zählt. Ein gemeinsamer Eintrag gilt für beide.
// Der Website-Build verwendet die freigegebene APK aus dem bestehenden Updatekanal.
const apk = JSON.parse(readFileSync(join(WURZEL, 'website', 'app-version.json'), 'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(apk.versionName) || apk.download !== downloadUrl(apk.versionName) ||
    !Number.isInteger(apk.versionCode) || apk.versionCode < 1 ||
    (nurPlay ? apk.versionCode >= APP_VERSION.versionCode || apk.versionName.localeCompare(APP_VERSION.versionName, 'en', { numeric: true }) >= 0
      : apk.versionName !== APP_VERSION.versionName || apk.versionCode !== APP_VERSION.versionCode)) {
  abbrechen('APK-Freigabe in website/app-version.json und Google-Play-Stand prüfen.');
}
const veroeffentlicht = [...changelog
  .matchAll(/^## (Erweiterung|Firefox) (\d+\.\d+\.\d+)\b.* – \d{2}\.\d{2}\.\d{4}$/gm)];
const browser = veroeffentlicht.find(m => m[1] === 'Erweiterung')?.[2];
const firefox = veroeffentlicht[0]?.[2];
if (!browser || !firefox) abbrechen('Keine veröffentlichte Browser-Version im Changelog.');

/**
 * Setzt in einer Webseite die APK-Links und den Dateinamen auf die freigegebene APK-Version und füllt
 * <!-- versionen --> … <!-- /versionen --> (Versionszeile auf "Was ist neu?") sowie
 * <!-- version:erweiterung|app --> … (Versionsnummer in den Download-Knöpfen).
 */
function schreibeVersionen(datei, sprache) {
  const pfad = join(WURZEL, 'website', datei);
  const text = readFileSync(pfad, 'utf8');
  const v = APP_VERSION.versionName;
  // Auf "Was ist neu?" selbst ohne Link auf sich
  const link = datei.endsWith('neu.html') ? '' : ` · <a href="neu.html">${sprache === 'de' ? 'Was ist neu?' : 'What’s new?'}</a>`;
  const zeile = `<p class="versionen">Android ${html(v)}${nurPlay ? " (Google Play)" : ""}<!-- beta:wort --><!-- /beta:wort --> · Firefox ${html(firefox)} · Chrome/Edge ${html(browser)}${link}</p>`;
  const de = sprache === 'de';
  const play = APP_VERSION.playStoreUrl;
  const ziel = html(play || 'app.html');
  const zusatz = 'target="_blank" rel="noopener noreferrer"';
  const alternative = datei.endsWith('index.html')
    ? `<a class="knopf hell" href="app.html" ${zusatz}>${de ? 'Android-App' : 'Android app'}</a>` : '';
  const playTexte = {
    badge: play ? `<a class="play-badge" href="${ziel}" ${zusatz}><img src="${de ? '' : '../'}assets/google-play-${sprache}.png" width="${de ? 180 : 206}" height="${de ? 70 : 80}" alt="${de ? 'Jetzt bei Google Play' : 'Get it on Google Play'}"></a>` : alternative,
    status: play ? (de ? 'Jetzt bei Google Play' : 'Now on Google Play') : (de ? 'Android-App' : 'Android app'),
    link: play ? `<a href="${ziel}" ${zusatz}>Google Play</a>` : 'Google Play',
  };
  const neu = text
    .replace(/<!-- play:(badge|status|link) -->[\s\S]*?<!-- \/play:\1 -->/g,
      (_, art) => `<!-- play:${art} -->${playTexte[art]}<!-- /play:${art} -->`)
    .replace(APK_LINK, apk.download)
    .replace(/<strong>tagcheck(?:-\d+\.\d+\.\d+)?\.apk<\/strong>/g, `<strong>${apkName(apk.versionName)}</strong>`)
    .replace(/<!-- versionen -->[\s\S]*?<!-- \/versionen -->/g, `<!-- versionen -->${zeile}<!-- /versionen -->`)
    // Version als zweite Zeile in den Download-Knöpfen
    .replace(/<!-- version:(erweiterung|firefox|app|apk) -->[\s\S]*?<!-- \/version:\1 -->/g,
      (_, art) => `<!-- version:${art} -->${html({app: v, apk: apk.versionName, erweiterung: browser, firefox}[art])}<!-- /version:${art} -->`);
  if (neu !== text) writeFileSync(pfad, neu);
}

/**
 * Einträge aus CHANGELOG.md für "Was ist neu?": je Abschnitt "## …" die Liste unter
 * "### Für Nutzer" (Deutsch) bzw. "### For users" (Englisch). Abschnitte ohne diese Liste
 * (nur Technik) erscheinen nicht.
 * @returns {{titel:string, datum:string, punkte:string[]}[]}
 */
function neuigkeiten(sprache) {
  const unter = sprache === 'de' ? 'Für Nutzer' : 'For users';
  const text = readFileSync(join(WURZEL, 'CHANGELOG.md'), 'utf8').replace(/\r\n/g, '\n');
  const eintraege = [];
  for (const abschnitt of text.split(/^## /m).slice(1)) {
    const [kopf, ...rest] = abschnitt.split('\n');
    const teil = rest.join('\n').split(/^### /m).find((t) => t.startsWith(`${unter}\n`));
    if (!teil || !/ – \d{2}\.\d{2}\.\d{4}$/.test(kopf)) continue;
    const punkte = [];
    for (const zeile of teil.split('\n').slice(1)) {
      if (zeile.startsWith('- ')) punkte.push(zeile.slice(2).trim());
      else if (/^ {2}\S/.test(zeile) && punkte.length) punkte[punkte.length - 1] += ` ${zeile.trim()}`;
      else if (zeile.trim()) break;
    }
    const [versionen, datum = ''] = kopf.split(/\s+–\s+/);
    // Nur was Nutzer installieren: Erweiterung und App (nicht Backend/Webseite)
    const teile = versionen.split(/,\s*/).filter((t) => /^(Erweiterung|Firefox|App)\b/.test(t))
      .map((t) => (sprache === 'de' ? t : t.replace(/^Erweiterung/, 'Extension')));
    const [tag, monat, jahr] = datum.trim().split('.');
    const datumText = jahr ? new Date(Date.UTC(+jahr, +monat - 1, +tag)).toLocaleDateString(sprache === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
    eintraege.push({ titel: teile.join(', ') || (sprache === 'de' ? 'Webseite' : 'Website'), datum: datum === 'unveröffentlicht' ? (sprache === 'de' ? 'Noch nicht veröffentlicht' : 'Not yet released') : datumText, punkte });
  }
  if (!eintraege.length) abbrechen('CHANGELOG.md: kein Abschnitt "### Für Nutzer" gefunden.');
  return eintraege;
}

/** website/neu.html (Deutsch) bzw. website/en/neu.html (Englisch), im Aufbau der Hilfeseite. */
function neuSeite(sprache) {
  const de = sprache === 'de';
  const pfad = de ? '' : '../';
  const anderer = de ? 'en/neu.html' : '../neu.html';
  const t = de
    ? { titel: 'Was ist neu bei TagCheck?', beschreibung: 'Neuerungen in der Browser-Erweiterung und der Android-App von TagCheck.', start: 'Startseite', impressum: 'Impressum', datenschutz: 'Datenschutz', kontakt: 'Kontakt', andere: 'English', anker: 'de', fuss: 'Nicht mit Kleinanzeigen oder der Adevinta-Gruppe verbunden.', aktuell: 'Aktuell' }
    : { titel: 'What’s new in TagCheck?', beschreibung: 'Changes in the TagCheck browser extension and Android app.', start: 'Home', impressum: 'Legal notice', datenschutz: 'Privacy', kontakt: 'Contact', andere: 'Deutsch', anker: 'en', fuss: 'Not affiliated with Kleinanzeigen or the Adevinta group.', aktuell: 'Current' };
  const eintraege = neuigkeiten(sprache).map((e) => `      <article class="neu-eintrag">
        <h2>${html(e.titel)}</h2>
        <p class="neu-datum">${html(e.datum)}</p>
        <ul>
${e.punkte.map((p) => `          <li>${inline(p)}</li>`).join('\n')}
        </ul>
      </article>`).join('\n');
  return `<!DOCTYPE html>
<!-- Erzeugt von build.mjs aus CHANGELOG.md ("### Für Nutzer" / "### For users") – dort ändern, nicht hier. -->
<html lang="${sprache}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${t.titel}</title>
  <meta name="description" content="${t.beschreibung}">
  <link rel="canonical" href="https://tagcheck.info/${de ? '' : 'en/'}neu.html">
  <link rel="alternate" hreflang="de" href="https://tagcheck.info/neu.html">
  <link rel="alternate" hreflang="en" href="https://tagcheck.info/en/neu.html">
  <link rel="icon" href="${pfad}assets/icon.svg" type="image/svg+xml">
  <link rel="icon" href="${pfad}assets/icon-32.png" sizes="32x32" type="image/png">
  <meta name="theme-color" content="#1e2b3c">
  <link rel="stylesheet" href="${pfad}style.css">
</head>
<body>
  <header class="wrap kopf">
    <a class="marke" href="./"><img src="${pfad}assets/icon.svg" alt="" width="32" height="32">TagCheck</a>
    <a class="sprache" href="${anderer}" hreflang="${de ? 'en' : 'de'}" lang="${de ? 'en' : 'de'}">${t.andere}</a>
  </header>

  <main>
    <div class="wrap app-kopf">
      <h1>${t.titel}</h1>
      <!-- versionen --><!-- /versionen -->
    </div>
    <section class="band">
      <div class="wrap app-abschnitt breit neu">
${eintraege}
      </div>
    </section>
  </main>

  <footer class="wrap fuss">
    <nav aria-label="${de ? 'Rechtliches' : 'Legal'}">
      <a href="./">${t.start}</a>
      <a href="${pfad}impressum.html#${t.anker}">${t.impressum}</a>
      <a href="${pfad}datenschutz.html#${t.anker}">${t.datenschutz}</a>
      <a href="mailto:info@tagcheck.info">${t.kontakt}: info@tagcheck.info</a>
      <a href="${QUELLCODE_URL}" rel="noopener">${de ? 'Quellcode auf GitHub' : 'Source code on GitHub'}</a>
      <a href="${anderer}" hreflang="${de ? 'en' : 'de'}" lang="${de ? 'en' : 'de'}">${t.andere}</a>
    </nav>
    <p>${t.fuss}</p>
  </footer>
</body>
</html>
`;
}

/* ---------- Beta-Kennzeichnung der Android-App auf der Webseite ---------- */

/**
 * Füllt die Markierungen <!-- beta:ART --> … <!-- /beta:ART --> (Schild, Wort, Hinweissatz) aus
 * app/version.json: bei "beta": false bleiben sie leer. Texte und Aussehen nur hier ändern.
 */
function schreibeBeta(datei, sprache) {
  const mail = html(ANBIETER.email);
  const link = `<a href="mailto:${mail}">${mail}</a>`;
  const bloecke = {
    schild: '<span class="beta-schild">Beta</span>',
    wort: ' (Beta)',
    hinweis: sprache === 'de'
      ? `<p class="hinweis">Die Android-App ist in der Testphase – Fehler bitte an ${link} melden.</p>`
      : `<p class="hinweis">The Android app is in testing – please report bugs to ${link}.</p>`,
  };
  const pfad = join(WURZEL, 'website', datei);
  const text = readFileSync(pfad, 'utf8');
  let anzahl = 0;
  const neu = text.replace(/<!-- beta:(\w+) -->[\s\S]*?<!-- \/beta:\1 -->/g, (_, art) => {
    if (!(art in bloecke)) abbrechen(`website/${datei}: unbekannte Markierung beta:${art}`);
    anzahl++;
    return `<!-- beta:${art} -->${APP_VERSION.beta ? bloecke[art] : ''}<!-- /beta:${art} -->`;
  });
  if (!anzahl) abbrechen(`website/${datei}: Markierungen <!-- beta:… --> fehlen.`);
  if (neu !== text) writeFileSync(pfad, neu);
}

function impressumSeite() {
  const a = Object.fromEntries(Object.entries(ANBIETER).map(([k, v]) => [k, html(v)]));
  const anschrift = (land) => `<p>${a.name}<br>${a.strasse}<br>${a.ort}<br>${land}</p>`;
  const mail = `<a href="mailto:${a.email}">${a.email}</a>`;
  return rechtsSeite({
    titel: 'TagCheck – Impressum / Legal notice',
    quelle: 'docs/anbieter.json',
    de: `<h1>Impressum</h1>
<p>Angaben gemäß § 5 DDG</p>
${anschrift(a.land)}
<h2>Kontakt</h2>
<p>E-Mail: ${mail}</p>
<h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
<p>${a.name}, ${a.strasse}, ${a.ort}</p>
<h2>Hinweis</h2>
<p>TagCheck ist ein privates Projekt und nicht mit Kleinanzeigen oder der Adevinta-Gruppe verbunden.</p>
<p><a href="datenschutz.html#de">Datenschutzerklärung</a></p>`,
    en: `<h1>Legal notice</h1>
<p>Information pursuant to § 5 DDG (German Digital Services Act)</p>
${anschrift(a.land === 'Deutschland' ? 'Germany' : a.land)}
<h2>Contact</h2>
<p>Email: ${mail}</p>
<h2>Responsible for the content according to § 18 (2) MStV</h2>
<p>${a.name}, ${a.strasse}, ${a.ort}</p>
<h2>Note</h2>
<p>TagCheck is a private project and is not affiliated with Kleinanzeigen or the Adevinta group.</p>
<p><a href="datenschutz.html#en">Privacy policy</a></p>`,
  });
}

/* ---------- Ablauf ---------- */

if (!nurProduktseiten) {
  schreibeAnbieter('DATENSCHUTZ.md', 'E-Mail');
  schreibeAnbieter('PRIVACY.md', 'Email');
  const seite = datenschutzSeite();
  writeFileSync(join(WURZEL, 'backend', 'public', 'datenschutz.html'), seite);
  mkdirSync(join(WURZEL, 'website'), { recursive: true });
  writeFileSync(join(WURZEL, 'website', 'datenschutz.html'), seite);
  writeFileSync(join(WURZEL, 'website', 'impressum.html'), impressumSeite());
}
for (const [datei, sprache] of [['neu.html', 'de'], ['en/neu.html', 'en']]) {
  const pfad = join(WURZEL, 'website', datei);
  const inhalt = neuSeite(sprache);
  if (!existsSync(pfad) || readFileSync(pfad, 'utf8') !== inhalt) writeFileSync(pfad, inhalt);
}
/* ---------- Cache-Parameter für Stile und Skripte der Webseite ---------- */

// Die Webseiten-Version ist die Version des Backends (Health-Antwort, backend/public/api.php)
const WEB_VERSION = readFileSync(join(WURZEL, 'backend', 'public', 'api.php'), 'utf8').match(/const VERSION = '([^']+)'/)?.[1];
if (!WEB_VERSION) abbrechen('backend/public/api.php: VERSION nicht gefunden.');

/**
 * Hängt an jede eigene Stil- und Skript-Adresse einer Seite ?v=<Webseiten-Version>: Nach einer neuen
 * Version holt der Browser die Datei neu, statt eine alte aus dem Zwischenspeicher zu nehmen
 * (sonst steht eine neue Seite ungestylt da, bis Strg+F5 gedrückt wird).
 */
// Bei reinen Homepage-Updates bleibt die API-Version unverändert.
// Der Zusatz invalidiert nur den geänderten Produktstil, unabhängig von CRLF im Checkout.
const produktStil = readFileSync(join(WURZEL, 'website', 'produkt.css'), 'utf8').replace(/\r\n/g, '\n');
const produktCache = WEB_VERSION + '-' + crc32(produktStil).toString(16);
function schreibeCacheParameter(datei) {
  const pfad = join(WURZEL, 'website', datei);
  const text = readFileSync(pfad, 'utf8');
  const neu = text.replace(/(<link\b[^>]*?\bhref="|<script\b[^>]*?\bsrc=")((?!https?:|\/\/)[^"?#]+\.(?:css|js))(?:\?v=[^"#]*)?"/g,
    (_, vor, adresse) => `${vor}${adresse}?v=${adresse.endsWith('produkt.css') ? produktCache : WEB_VERSION}"`);
  if (neu !== text) writeFileSync(pfad, neu);
}

/* ---------- Startseite (DE/EN): Android, Vorstellung und Neuigkeiten ---------- */

// Der erste öffentliche Webtag bleibt unabhängig von App- und Store-Releases.
function startDatum20() {
  const kopf = readFileSync(join(WURZEL, 'CHANGELOG.md'), 'utf8')
    .split(/\r?\n/).find(zeile => /^## Webseite Android 2\.0\b/.test(zeile));
  if (!kopf || kopf.endsWith(' – unveröffentlicht')) return '';
  const [, tag, monat, jahr] = / – (\d{2})\.(\d{2})\.(\d{4})$/.exec(kopf) ?? [];
  const iso = [jahr, monat, tag].join('-');
  if (!jahr || !Number.isFinite(Date.parse(iso)) || !new Date(iso).toISOString().startsWith(iso)) {
    abbrechen('Ungültiges Veröffentlichungsdatum für TagCheck 2.0.0 im Changelog.');
  }
  return iso;
}

function schreibeStartseite(datei, sprache) {
  const de = sprache === 'de';
  const pfad = join(WURZEL, 'website', datei);
  const text = readFileSync(pfad, 'utf8');
  const fehlt = ['play:badge', 'android:schritt', 'neu:punkte', 'version:firefox', 'release:titel', 'release:browser', 'version:app', 'version:erweiterung'].filter((m) => !text.includes(`<!-- ${m} -->`));
  if (fehlt.length) abbrechen(`website/${datei}: Markierungen fehlen: ${fehlt.join(', ')}`);
  const alle = browser === firefox;
  const plattform = alle ? (de ? 'Chrome, Edge und Firefox' : 'Chrome, Edge and Firefox') : 'Firefox';
  const release = {
    titel: alle ? (de ? 'TagCheck 2.0 im Überblick' : 'TagCheck 2.0 at a glance')
      : (de ? 'TagCheck 2.0 für Android und Firefox' : 'TagCheck 2.0 for Android and Firefox'),
    untertitel: alle ? (de ? 'Für Android, Chrome, Microsoft Edge und Mozilla Firefox.' : 'For Android, Chrome, Microsoft Edge and Mozilla Firefox.')
      : (de ? 'In der App teilst du Ergebnisse, in Firefox kopierst du sie direkt aus dem Prüfbericht.' : 'Share results in the app or copy them directly from the Firefox panel.'),
    status: alle ? '' : (de ? '<small>Für Chrome und Edge ist Version ' + browser + ' verfügbar.</small>'
      : '<small>Version ' + browser + ' is available for Chrome and Edge.</small>'),
    browser: plattform,
  };
  const punkte = neuigkeiten(sprache).find(e => /\bApp\b/.test(e.titel))?.punkte ?? [];
  if (!punkte.length) abbrechen('CHANGELOG.md: keine "Für Nutzer"-Punkte für die Startseite.');
  const liste = `<ul>\n${punkte.map((punkt) => `          <li>${inline(punkt).replaceAll('<a href="https://', '<a target="_blank" rel="noopener noreferrer" href="https://')}</li>`).join('\n')}\n        </ul>`;
  const schritt = APP_VERSION.playStoreUrl
    ? (de ? 'Tippe oben auf „Google Play“ und dann auf „Installieren“.' : 'Tap “Google Play” above, then tap “Install”.')
    : (de ? 'Oben auf „Android-App“ tippen und der Anleitung folgen.' : 'Tap “Android app” above and follow the guide.');
  const neu = text
    .replace(/<!-- release:(titel|untertitel|status|browser) -->[\s\S]*?<!-- \/release:\1 -->/g,
      (_, art) => `<!-- release:${art} -->${release[art]}<!-- /release:${art} -->`)
    .replace(/data-release-start="[^"]*"/, `data-release-start="${startDatum20()}"`)
    .replace(/<!-- android:schritt -->[\s\S]*?<!-- \/android:schritt -->/, () => `<!-- android:schritt -->${schritt}<!-- /android:schritt -->`)
    .replace(/<!-- neu:punkte -->[\s\S]*?<!-- \/neu:punkte -->/, () => `<!-- neu:punkte -->${liste}<!-- /neu:punkte -->`);
  if (neu !== text) writeFileSync(pfad, neu);
}

const SEITEN = [['index.html', 'de'], ['app.html', 'de'], ['neu.html', 'de'], ['en/index.html', 'en'], ['en/app.html', 'en'], ['en/neu.html', 'en']];
for (const [datei] of SEITEN) schreibeCacheParameter(datei);
for (const [datei, sprache] of SEITEN) schreibeVersionen(datei, sprache);
for (const [datei, sprache] of SEITEN) schreibeBeta(datei, sprache);
for (const [datei, sprache] of SEITEN) {
  if (datei.endsWith('index.html')) schreibeStartseite(datei, sprache);
}

console.log(`TagCheck ${manifest.version}`);
if (!nurWeb) console.log(`  Gemeinsamer Kern:        ${anzahlKern} Dateien aus core/ nach extension/core/${existsSync(APP_WWW) ? ' und app/www/core/' : ''}`);
if (anzahlChrome != null) {
  console.log(`  Firefox zum Entwickeln:  ${join(DIST, 'firefox', 'manifest.json')}`);
  console.log(`  Chrome Web Store:        ${join(DIST, 'tagcheck-chrome.zip')} (${anzahlChrome} Dateien)`);
  console.log(`  addons.mozilla.org:      ${join(DIST, 'tagcheck-firefox.zip')} (${anzahlFirefox} Dateien)`);
}
if (!nurProduktseiten) console.log(`  Datenschutz-Webseite:    ${join(WURZEL, 'website', 'datenschutz.html')} (und backend/public/)`);
if (!nurProduktseiten) console.log(`  Impressum:               ${join(WURZEL, 'website', 'impressum.html')}`);
