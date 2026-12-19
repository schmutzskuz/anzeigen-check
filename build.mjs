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
import { crc32, deflateRawSync } from 'node:zlib';
import { apkName, downloadUrl, leseVersion } from './release-app.mjs';

const WURZEL = dirname(fileURLToPath(import.meta.url));
const QUELLE = join(WURZEL, 'extension');
const nurAndroid = process.argv.includes('--android');
const APP_WWW = join(WURZEL, 'app', 'www');
// Lokale Prüfläufe dürfen vorhandene Store-Pakete nicht überschreiben.
const DIST = join(WURZEL, 'dist', process.env.TAGCHECK_RC === '1' ? 'rc-build' : '');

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
  data_collection_permissions: { required: ['websiteContent', 'browsingActivity'] },
};
// Firefox für Android kennt data_collection_permissions erst ab 142 (sonst Warnung bei AMO)
const GECKO_ANDROID = { strict_min_version: '142.0' };

// Chatmodule bleiben nur im Quellbaum und in der separaten Android-Test-App.
const AUSGESCHLOSSEN = /(^|[\\/])(\.DS_Store|Thumbs\.db|desktop\.ini|chatansicht\.js|chatpruefung\.js)$/i;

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
  if (existsSync(APP_WWW)) {
    ergaenzeAppTexte();
    schreibeAppFassung();
    if (!nurAndroid) schreibeAppVersionDatei();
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
const anzahlKern = kopiereKern();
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

/** Kopiert extension/ nach ziel, schreibt das Manifest und meldet veraltete Dateien. */
function baue(ziel, zielManifest, { store }) {
  mkdirSync(ziel, { recursive: true });
  cpSync(QUELLE, ziel, { recursive: true, force: true, filter: (pfad) => !AUSGESCHLOSSEN.test(pfad) });
  writeFileSync(join(ziel, 'manifest.json'), `${JSON.stringify(zielManifest, null, 2)}\n`);
  if (store) writeFileSync(join(ziel, 'src', 'ausgabe.js'), STORE_AUSGABE);
  // Es wird nichts gelöscht: Dateien, die es in extension/ nicht mehr gibt, nur melden
  const quellDateien = new Set(dateien(QUELLE).filter(datei => !AUSGESCHLOSSEN.test(datei)));
  const veraltet = dateien(ziel).filter((datei) => !quellDateien.has(datei));
  if (veraltet.length) {
    console.warn(`Hinweis: In ${relative(WURZEL, ziel)} liegen Dateien, die es in extension/ nicht mehr gibt:\n  ${veraltet.join('\n  ')}`);
    console.warn('Für einen sauberen Stand den Ordner löschen und neu bauen. In die ZIP-Datei kommen sie nicht.');
  }
  return dateien(ziel).filter((datei) => quellDateien.has(datei));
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

/**
 * Setzt in einer Webseite die APK-Links und den Dateinamen auf die aktuelle App-Version und füllt
 * <!-- versionen --> … <!-- /versionen --> (Versionszeile auf "Was ist neu?") sowie
 * <!-- version:erweiterung|app --> … (Versionsnummer in den Download-Knöpfen).
 */
function schreibeVersionen(datei, sprache) {
  const pfad = join(WURZEL, 'website', datei);
  const text = readFileSync(pfad, 'utf8');
  const v = APP_VERSION.versionName;
  // Auf "Was ist neu?" selbst ohne Link auf sich
  const link = datei.endsWith('neu.html') ? '' : ` · <a href="neu.html">${sprache === 'de' ? 'Was ist neu?' : 'What’s new?'}</a>`;
  const zeile = sprache === 'de'
    ? `<p class="versionen">Chrome/Edge und Firefox: Version ${html(manifest.version)} · Android-App: Version ${html(v)}<!-- beta:wort --><!-- /beta:wort -->${link}</p>`
    : `<p class="versionen">Chrome/Edge and Firefox: version ${html(manifest.version)} · Android app: version ${html(v)}<!-- beta:wort --><!-- /beta:wort -->${link}</p>`;
  const neu = text
    .replace(APK_LINK, downloadUrl(v))
    .replace(/<strong>tagcheck(?:-\d+\.\d+\.\d+)?\.apk<\/strong>/g, `<strong>${apkName(v)}</strong>`)
    .replace(/<!-- versionen -->[\s\S]*?<!-- \/versionen -->/g, `<!-- versionen -->${zeile}<!-- /versionen -->`)
    // Version als zweite Zeile in den Download-Knöpfen
    .replace(/<!-- version:(erweiterung|app) -->[\s\S]*?<!-- \/version:\1 -->/g,
      (_, art) => `<!-- version:${art} -->${html(art === 'app' ? v : manifest.version)}<!-- /version:${art} -->`);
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
    if (!teil) continue;
    const punkte = [];
    for (const zeile of teil.split('\n').slice(1)) {
      if (zeile.startsWith('- ')) punkte.push(zeile.slice(2).trim());
      else if (/^ {2}\S/.test(zeile) && punkte.length) punkte[punkte.length - 1] += ` ${zeile.trim()}`;
      else if (zeile.trim()) break;
    }
    const [versionen, datum = ''] = kopf.split(/\s+–\s+/);
    // Nur was Nutzer installieren: Erweiterung und App (nicht Backend/Webseite)
    const teile = versionen.split(/,\s*/).filter((t) => /^(Erweiterung|App)\b/.test(t))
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

/* ---------- Link zum Play-Store-Test auf der Webseite ---------- */

/**
 * Füllt <!-- playtest --> … <!-- /playtest --> in app.html (DE/EN): mit "playTestUrl" aus
 * app/version.json der helle Knopf "Am Test teilnehmen" (Schritt 2) mit zwei Hinweisen (bis zu einem Tag
 * Wartezeit, vorher die Fassung von der Webseite deinstallieren), ohne "Link folgt in Kürze".
 * Die Adresse prüft leseVersion() (nur https://play.google.com/…).
 */
function schreibePlayTest(datei, sprache) {
  const url = APP_VERSION.playTestUrl;
  const de = sprache === 'de';
  // Startseite: großer grüner Knopf in der Karte „Schon freigeschaltet?“
  const play = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3.5v17a1 1 0 0 0 1.5.86l14.5-8.5a1 1 0 0 0 0-1.72L5.5 2.64A1 1 0 0 0 4 3.5z"/></svg>';
  const start = datei.endsWith('index.html');
  const block = start
    ? (url
      ? `<a class="knopf play" href="${html(url)}" target="_blank" rel="noopener noreferrer">${play}${de ? 'Testversion im Play Store laden' : 'Get the test version on Google Play'}</a>`
      : `<span>${de ? 'Der Link folgt in Kürze.' : 'The link is coming soon.'}</span>`)
    : url
    ? `<a class="knopf zweit" href="${html(url)}" rel="noopener">${de ? 'Am Test teilnehmen' : 'Join the test'}</a>`
      + `<p class="hinweis">${de
        ? 'Nach dem Eintragen kann es bis zu einem Tag dauern, bis der Link für dich funktioniert.'
        : 'After signing up, it can take up to a day until the link works for you.'}</p>`
      + `<p class="hinweis">${de
        ? 'Falls du TagCheck schon von dieser Webseite installiert hast, bitte vorher deinstallieren.'
        : 'If you already installed TagCheck from this website, please uninstall it first.'}</p>`
    : `<p class="hinweis">${de ? 'Link folgt in Kürze.' : 'Link coming soon.'}</p>`;
  const pfad = join(WURZEL, 'website', datei);
  const text = readFileSync(pfad, 'utf8');
  const neu = text.replace(/<!-- playtest -->[\s\S]*?<!-- \/playtest -->/, () => `<!-- playtest -->${block}<!-- /playtest -->`);
  if (neu === text && !text.includes('<!-- playtest -->')) abbrechen(`website/${datei}: Markierung <!-- playtest --> fehlt.`);
  if (neu !== text) writeFileSync(pfad, neu);
}

/**
 * Füllt <!-- testzeile --> … <!-- /testzeile --> (auffällige Zeile unter den Download-Knöpfen auf der
 * Startseite und auf app.html, DE/EN): ohne "playTestUrl" "Android-Tester … gesucht – hier eintragen",
 * mit "playTestUrl" "Play-Store-Test läuft – als Tester mitmachen" (ganzer Text ist der Link).
 */
function schreibeTestzeile(datei, sprache) {
  const de = sprache === 'de';
  const ziel = datei.startsWith('en/') && datei !== 'en/index.html' ? '#tester' : datei.endsWith('index.html') ? 'app.html#tester' : '#tester';
  const laeuft = Boolean(APP_VERSION.playTestUrl);
  const zeile = laeuft
    ? `<a href="${ziel}">${de ? 'Play-Store-Test läuft – als Tester mitmachen' : 'Play Store test running – join as a tester'}</a>`
    : `${de ? 'Android-Tester für den Play Store gesucht' : 'Android testers wanted for the Play Store'} – <a href="${ziel}">${de ? 'hier eintragen' : 'sign up here'}</a>`;
  const pfad = join(WURZEL, 'website', datei);
  const text = readFileSync(pfad, 'utf8');
  if (!text.includes('<!-- testzeile -->')) abbrechen(`website/${datei}: Markierung <!-- testzeile --> fehlt.`);
  const neu = text.replace(/<!-- testzeile -->[\s\S]*?<!-- \/testzeile -->/, () => `<!-- testzeile -->${zeile}<!-- /testzeile -->`);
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

// Der isolierte Webseitentest benötigt keine Browser-Pakete.
let anzahlChrome, anzahlFirefox;
if (!process.argv.includes('--webseite')) {
  const firefox = firefoxManifest();
  baue(join(DIST, 'firefox'), firefox, { store: false });
  const listeChrome = baue(join(DIST, 'store', 'chrome'), manifest, { store: true });
  const listeFirefox = baue(join(DIST, 'store', 'firefox'), firefox, { store: true });
  anzahlChrome = zippe(join(DIST, 'store', 'chrome'), join(DIST, 'tagcheck-chrome.zip'), listeChrome);
  anzahlFirefox = zippe(join(DIST, 'store', 'firefox'), join(DIST, 'tagcheck-firefox.zip'), listeFirefox);
}
schreibeAnbieter('DATENSCHUTZ.md', 'E-Mail');
schreibeAnbieter('PRIVACY.md', 'Email');
const seite = datenschutzSeite();
writeFileSync(join(WURZEL, 'backend', 'public', 'datenschutz.html'), seite);
mkdirSync(join(WURZEL, 'website'), { recursive: true });
writeFileSync(join(WURZEL, 'website', 'datenschutz.html'), seite);
writeFileSync(join(WURZEL, 'website', 'impressum.html'), impressumSeite());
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
function schreibeCacheParameter(datei) {
  const pfad = join(WURZEL, 'website', datei);
  const text = readFileSync(pfad, 'utf8');
  const neu = text.replace(/(<link\b[^>]*?\bhref="|<script\b[^>]*?\bsrc=")((?!https?:|\/\/)[^"?#]+\.(?:css|js))(?:\?v=[^"#]*)?"/g,
    (_, vor, adresse) => `${vor}${adresse}?v=${WEB_VERSION}"`);
  if (neu !== text) writeFileSync(pfad, neu);
}

/* ---------- Früherer Hinweisbalken "Tester gesucht" (entfallen mit Webseite 1.9.0) ---------- */

/** Entfernt den alten Balken zwischen <!-- tester-balken --> und <!-- /tester-balken -->, falls noch vorhanden. */
function entferneTesterBalken(datei) {
  const pfad = join(WURZEL, 'website', datei);
  const text = readFileSync(pfad, 'utf8');
  const neu = text.replace(/<!-- tester-balken -->[\s\S]*?<!-- \/tester-balken -->/g, '');
  if (neu !== text) writeFileSync(pfad, neu);
}

/* ---------- Startseite (DE/EN): Android-Knopf, Play-Store-Test, „Was ist neu?“ ---------- */

/**
 * Füllt die Markierungen der Startseite aus app/version.json und CHANGELOG.md:
 * - <!-- android --> … : Knopf „Android-App“ – während des Tests (testerBanner) auf #tester, sonst auf playStoreUrl
 *   (leer = app.html)
 * - <!-- android:schritt --> … : erster Schritt der App-Installation passend dazu
 * - <!-- tester:ART --> … (hinweis, menue, abschnitt): bei testerBanner sichtbar, sonst in <template> verpackt.
 *   <template> wird nie angezeigt, der Inhalt bleibt aber in der Datei und kommt beim Einschalten zurück.
 * - <!-- neu:punkte --> … : die „Für Nutzer“- bzw. „For users“-Punkte der neuesten Erweiterungs- und App-Version
 */
// Das Datum gehört zum ursprünglichen Release. Spätere Patches starten die vier Wochen nicht neu.
function startDatum20() {
  const kopf = readFileSync(join(WURZEL, 'CHANGELOG.md'), 'utf8')
    .split(/\r?\n/).find(zeile => /^## Erweiterung 2\.0\.0, App 2\.0\.0\b/.test(zeile));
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
  const fehlt = ['android', 'android:schritt', 'tester:abschnitt', 'tester:hinweis', 'tester:menue', 'neu:punkte', 'version:gemeinsam'].filter((m) => !text.includes(`<!-- ${m} -->`));
  if (fehlt.length) abbrechen(`website/${datei}: Markierungen fehlen: ${fehlt.join(', ')}`);
  const ziel = APP_VERSION.testerBanner ? '#tester' : (APP_VERSION.playStoreUrl || 'app.html');
  const knopf = `<a class="knopf hell" href="${html(ziel)}"${ziel.startsWith('#') ? '' : ' target="_blank" rel="noopener noreferrer"'}>${de ? 'Android-App' : 'Android app'}</a>`;
  // Neueste Erweiterung und neueste App (oft derselbe Abschnitt), Punkte ohne Doppelte
  const eintraege = neuigkeiten(sprache);
  const erweiterung = eintraege.find((e) => /\b(Erweiterung|Extension)\b/.test(e.titel));
  const app = eintraege.find((e) => /\bApp\b/.test(e.titel));
  const punkte = [...new Set([...(app?.punkte ?? []), ...(erweiterung?.punkte ?? [])])];
  if (!punkte.length) abbrechen('CHANGELOG.md: keine "Für Nutzer"-Punkte für die Startseite.');
  const liste = `<ul>\n${punkte.map((punkt) => `          <li>${inline(punkt).replaceAll('<a href="https://', '<a target="_blank" rel="noopener noreferrer" href="https://')}</li>`).join('\n')}\n        </ul>`;
  const schritt = APP_VERSION.testerBanner
    ? (de ? 'Während des Tests über den Play-Store-Test weiter oben, danach direkt im Play Store.' : 'During the test via the Play Store test above, afterwards straight from Google Play.')
    : APP_VERSION.playStoreUrl
      ? (de ? 'Oben auf „Android-App“ tippen und im Play Store installieren.' : 'Tap “Android app” above and install it from Google Play.')
      : (de ? 'Oben auf „Android-App“ tippen und der Anleitung folgen.' : 'Tap “Android app” above and follow the guide.');
  const neu = text
    .replace(/<!-- version:gemeinsam -->.*?<!-- \/version:gemeinsam -->/g,
      `<!-- version:gemeinsam -->${gemeinsam}<!-- /version:gemeinsam -->`)
    .replace(/data-release-start="[^"]*"/, `data-release-start="${startDatum20()}"`)
    .replace(/<!-- android:schritt -->[\s\S]*?<!-- \/android:schritt -->/, () => `<!-- android:schritt -->${schritt}<!-- /android:schritt -->`)
    .replace(/<!-- android -->[\s\S]*?<!-- \/android -->/g, () => `<!-- android -->${knopf}<!-- /android -->`)
    .replace(/<!-- tester:(\w+) -->([\s\S]*?)<!-- \/tester:\1 -->/g, (_, art, inhalt) => {
      const roh = inhalt.replace(/^<template data-tester>/, '').replace(/<\/template>$/, '');
      return `<!-- tester:${art} -->${APP_VERSION.testerBanner ? roh : `<template data-tester>${roh}</template>`}<!-- /tester:${art} -->`;
    })
    .replace(/<!-- neu:punkte -->[\s\S]*?<!-- \/neu:punkte -->/, () => `<!-- neu:punkte -->${liste}<!-- /neu:punkte -->`);
  if (neu !== text) writeFileSync(pfad, neu);
}

const SEITEN = [['index.html', 'de'], ['app.html', 'de'], ['neu.html', 'de'], ['en/index.html', 'en'], ['en/app.html', 'en'], ['en/neu.html', 'en']];
for (const [datei] of SEITEN) schreibeCacheParameter(datei);
for (const [datei, sprache] of SEITEN) schreibeVersionen(datei, sprache);
for (const [datei, sprache] of SEITEN) schreibeBeta(datei, sprache);
for (const [datei, sprache] of [['app.html', 'de'], ['en/app.html', 'en']]) schreibePlayTest(datei, sprache);
for (const [datei, sprache] of [['app.html', 'de'], ['en/app.html', 'en']]) schreibeTestzeile(datei, sprache);
for (const [datei, sprache] of [['index.html', 'de'], ['en/index.html', 'en']]) {
  schreibePlayTest(datei, sprache);
  schreibeStartseite(datei, sprache);
}
for (const datei of [...SEITEN.map(([d]) => d), 'datenschutz.html', 'impressum.html']) entferneTesterBalken(datei);

console.log(`TagCheck ${manifest.version}`);
console.log(`  Gemeinsamer Kern:        ${anzahlKern} Dateien aus core/ nach extension/core/${existsSync(APP_WWW) ? ' und app/www/core/' : ''}`);
if (anzahlChrome != null) {
  console.log(`  Firefox zum Entwickeln:  ${join(DIST, 'firefox', 'manifest.json')}`);
  console.log(`  Chrome Web Store:        ${join(DIST, 'tagcheck-chrome.zip')} (${anzahlChrome} Dateien)`);
  console.log(`  addons.mozilla.org:      ${join(DIST, 'tagcheck-firefox.zip')} (${anzahlFirefox} Dateien)`);
}
console.log(`  Datenschutz-Webseite:    ${join(WURZEL, 'website', 'datenschutz.html')} (und backend/public/)`);
console.log(`  Impressum:               ${join(WURZEL, 'website', 'impressum.html')}`);
