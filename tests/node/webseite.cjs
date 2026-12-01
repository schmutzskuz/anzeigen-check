// Webseite tagcheck.info: App-Download, Hilfeseite, FAQ, Beta-Kennzeichnung, interne Links,
// keine fremden Ressourcen und kein JavaScript auf den Inhaltsseiten.
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const path = require('path');

let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => { n++; if (JSON.stringify(ist) !== JSON.stringify(soll)) { bad++; console.log('FEHLER', JSON.stringify(name), 'ist', JSON.stringify(ist), 'soll', JSON.stringify(soll)); } };

const WEB = path.join(HILFE.WURZEL, 'website');
const version = JSON.parse(fs.readFileSync(path.join(HILFE.WURZEL, 'app/version.json'), 'utf8'));
const APK = 'https://github.com/schmutzskuz/anzeigen-check/releases/latest/download/tagcheck.apk';
const SEITEN = ['index.html', 'en/index.html', 'app.html', 'en/app.html'];
const inhalt = Object.fromEntries(SEITEN.map((s) => [s, fs.readFileSync(path.join(WEB, s), 'utf8')]));

for (const seite of SEITEN) {
  const html = inhalt[seite];
  const deutsch = !seite.startsWith('en/');
  pruefe(`${seite}: APK-Link`, html.includes(`href="${APK}"`), true);
  pruefe(`${seite}: kein Skript`, /<script/i.test(html), false);
  const fremd = [...html.matchAll(/<(?:img|link|source|iframe)\b[^>]*?(?:src|href)="(https?:\/\/[^"]+)"[^>]*>/g)]
    .filter((m) => !/rel="(canonical|alternate)"/.test(m[0])).map((m) => m[1]);
  pruefe(`${seite}: keine fremden Ressourcen`, fremd, []);

  // Interne Links und Bilder zeigen auf vorhandene Dateien bzw. Sprungmarken
  const kaputt = [];
  for (const [, ziel] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|mailto:)/.test(ziel)) continue;
    const [pfad, marke] = ziel.split('#');
    let datei = pfad ? path.resolve(path.dirname(path.join(WEB, seite)), pfad) : path.join(WEB, seite);
    if (fs.existsSync(datei) && fs.statSync(datei).isDirectory()) datei = path.join(datei, 'index.html');
    if (!fs.existsSync(datei)) { kaputt.push(ziel); continue; }
    if (marke && !fs.readFileSync(datei, 'utf8').includes(`id="${marke}"`)) kaputt.push(ziel);
  }
  pruefe(`${seite}: interne Links`, kaputt, []);

  // Beta-Kennzeichnung folgt app/version.json
  const bloecke = [...html.matchAll(/<!-- beta:(\w+) -->([\s\S]*?)<!-- \/beta:\1 -->/g)];
  pruefe(`${seite}: Beta-Markierungen vorhanden`, bloecke.length > 0, true);
  pruefe(`${seite}: Beta passend zu version.json`, bloecke.every(([, , x]) => Boolean(x) === version.beta), true);
  const text = html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
  const satz = deutsch ? 'Die Android-App ist in der Testphase – Fehler bitte an info@tagcheck.info melden.'
    : 'The Android app is in testing – please report bugs to info@tagcheck.info.';
  pruefe(`${seite}: Beta-Satz`, text.includes(satz), version.beta);
  pruefe(`${seite}: außerhalb der Markierungen kein Beta`, /\bBeta\b/.test(html.replace(/<!-- beta:(\w+) -->[\s\S]*?<!-- \/beta:\1 -->/g, '').replace(/<!--[\s\S]*?-->/g, '')), false);
}

for (const [seite, hilfe] of [['index.html', 'app.html'], ['en/index.html', 'app.html']]) {
  const html = inhalt[seite];
  pruefe(`${seite}: Link zur Hilfeseite`, html.includes(`href="${hilfe}"`), true);
  pruefe(`${seite}: Hinweis unbekannte Quellen`, /unbekannten Quellen erlauben|allow installation from unknown sources/.test(html), true);
  pruefe(`${seite}: Android-Knopf bei Chrome und Firefox`, /<div class="knoepfe">[\s\S]*?Firefox[\s\S]*?(Android-App \(APK\)|Android app \(APK\))[\s\S]*?<\/div>/.test(html), true);
}
pruefe('FAQ deutsch angepasst', [/Auf Android ja/.test(inhalt['index.html']), /iPhone gibt es TagCheck noch nicht/.test(inhalt['index.html']), /Browser auf dem Handy werden bisher nicht/.test(inhalt['index.html'])], [true, true, false]);
pruefe('FAQ englisch angepasst', [/On Android, yes/.test(inhalt['en/index.html']), /no TagCheck for the iPhone yet/.test(inhalt['en/index.html'])], [true, true]);

// Hilfeseite passt zur Einführung in der App
for (const [seite, sprache] of [['app.html', 'de'], ['en/app.html', 'en']]) {
  const texte = JSON.parse(fs.readFileSync(path.join(HILFE.WURZEL, 'app/texte', `${sprache}.json`), 'utf8'));
  const html = inhalt[seite];
  for (const schluessel of ['introTeilenTitel', 'introErgebnisTitel', 'introDatenTitel']) {
    pruefe(`${seite}: Überschrift "${texte[schluessel].message}"`, html.includes(texte[schluessel].message), true);
  }
  pruefe(`${seite}: Installation erklärt`, /tagcheck\.apk/.test(html) && /Aus dieser Quelle zulassen|Allow from this source/.test(html), true);
}
// Versionsdatei für den Update-Hinweis der App
const datei = JSON.parse(fs.readFileSync(path.join(WEB, 'app-version.json'), 'utf8'));
pruefe('app-version.json passt zu app/version.json', [datei.versionName, datei.versionCode, datei.beta, datei.download], [version.versionName, version.versionCode, version.beta, APK]);
pruefe('FAQ: Fehlalarm über „Falsch bewertet“', [/„Falsch bewertet“/.test(inhalt['index.html']), /“Wrong assessment”/.test(inhalt['en/index.html'])], [true, true]);

const de = Object.keys(JSON.parse(fs.readFileSync(path.join(HILFE.WURZEL, 'app/texte/de.json'), 'utf8'))).sort();
const en = Object.keys(JSON.parse(fs.readFileSync(path.join(HILFE.WURZEL, 'app/texte/en.json'), 'utf8'))).sort();
pruefe('App-Texte: gleiche Schlüssel in beiden Sprachen', de, en);

console.log(`${n - bad} / ${n} bestanden`);
process.exitCode = bad ? 1 : 0;
