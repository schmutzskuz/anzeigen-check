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
const manifest = JSON.parse(fs.readFileSync(path.join(HILFE.WURZEL, 'extension/manifest.json'), 'utf8'));
const APK_NAME = `tagcheck-${version.versionName}.apk`;
const APK = `https://github.com/schmutzskuz/anzeigen-check/releases/download/app-v${version.versionName}/${APK_NAME}`;
const SEITEN = ['index.html', 'en/index.html', 'app.html', 'en/app.html'];
const NEU = ['neu.html', 'en/neu.html'];
const inhalt = Object.fromEntries([...SEITEN, ...NEU].map((s) => [s, fs.readFileSync(path.join(WEB, s), 'utf8')]));

for (const seite of SEITEN) {
  const html = inhalt[seite];
  const deutsch = !seite.startsWith('en/');
  pruefe(`${seite}: APK-Link mit Version`, html.includes(`href="${APK}"`), true);
  const alteLinks = [...html.matchAll(/https:\/\/github\.com\/schmutzskuz\/anzeigen-check\/releases\/[^"]+/g)].map((m) => m[0]).filter((url) => url !== APK);
  pruefe(`${seite}: kein alter APK-Link`, [alteLinks, /tagcheck\.apk/.test(html)], [[], false]);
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
  pruefe(`${seite}: Installation erklärt`, html.includes(`<strong>${APK_NAME}</strong>`) && /Aus dieser Quelle zulassen|Allow from this source/.test(html), true);
}
// Versionsdatei für den Update-Hinweis der App
const datei = JSON.parse(fs.readFileSync(path.join(WEB, 'app-version.json'), 'utf8'));
pruefe('app-version.json passt zu app/version.json', [datei.versionName, datei.versionCode, datei.beta, datei.download], [version.versionName, version.versionCode, version.beta, APK]);
pruefe('FAQ: Fehlalarm über „Falsch bewertet“', [/„Falsch bewertet“/.test(inhalt['index.html']), /“Wrong assessment”/.test(inhalt['en/index.html'])], [true, true]);

// Versionen unter den Knöpfen und "Was ist neu?"
// Sprungziele: #faq auf Deutsch und Englisch, alter Anker #fragen bleibt
pruefe('Anker #faq (DE/EN), #fragen weiter da', [inhalt['index.html'].includes('id="faq"'), inhalt['en/index.html'].includes('id="faq"'), inhalt['index.html'].includes('id="fragen"')], [true, true, true]);
for (const seite of ['index.html', 'en/index.html']) {
  const menue = [...(inhalt[seite].match(/<header[\s\S]*?<\/header>/)?.[0] ?? '').matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
  pruefe(`${seite}: Menü-Anker vorhanden`, menue.filter((id) => !inhalt[seite].includes(`id="${id}"`)).concat(menue.length === 4 ? [] : ["Anzahl"]), []);
}

// Play-Protect-Warnung: Schritt in der Installationsanleitung und FAQ-Eintrag (mit Link zum Quellcode)
const GITHUB = 'https://github.com/schmutzskuz/anzeigen-check';
for (const [seite, schritt, knopf, faq] of [['app.html', 'Play Protect kennt von diesem Entwickler noch keine anderen Apps', 'Trotzdem installieren', null], ['en/app.html', 'doesn’t know any other apps from this developer yet', 'Install anyway', null],
  ['index.html', null, 'Trotzdem installieren', 'Play Store erscheinen'], ['en/index.html', null, 'Install anyway', 'Play Store later']]) {
  const html = inhalt[seite];
  const stelle = schritt ?? faq;
  const block = html.slice(Math.max(0, html.indexOf(stelle) - 700), html.indexOf(stelle) + 900);
  pruefe(`${seite}: Play-Protect-Hinweis mit Knopf und Quellcode-Link`, [html.includes(stelle), block.includes(knopf), block.includes(`href="${GITHUB}"`) || html.slice(html.indexOf(stelle), html.indexOf(stelle) + 1200).includes(`href="${GITHUB}"`)], [true, true, true]);
}
pruefe('app.html: Play Protect als eigener Schritt nach „Installieren“', [/<li>Tippe auf <strong>Installieren<\/strong>\.<\/li>\s*<li>Google Play Protect/.test(inhalt['app.html']), /<li>Tap <strong>Install<\/strong>\.<\/li>\s*<li>Google Play Protect/.test(inhalt['en/app.html'])], [true, true]);

// Version als zweite Zeile in jedem Download-Knopf, keine Versionszeile darunter
for (const [seite, link, knoepfe] of [['index.html', 'Was ist neu?', 3], ['en/index.html', 'What’s new?', 3], ['app.html', 'Was ist neu?', 1], ['en/app.html', 'What’s new?', 1]]) {
  const html = inhalt[seite];
  const versionen = [...html.matchAll(/<span class="knopf-version">Version <!-- version:(\w+) -->([^<]*)<!-- \/version:\1 -->/g)].map(([, art, nummer]) => [art, nummer]);
  pruefe(`${seite}: Version in jedem Download-Knopf`, versionen.length, knoepfe);
  pruefe(`${seite}: Versionen aus Manifest und app/version.json`, versionen.every(([art, nummer]) => nummer === (art === 'app' ? version.versionName : manifest.version)), true);
  pruefe(`${seite}: keine Versionszeile unter den Knöpfen, „${link}“ als Hinweis`, [/class="versionen"/.test(html), html.includes(`<p class="hinweis"><a href="neu.html">${link}</a></p>`)], [false, true]);
}
const changelog = fs.readFileSync(path.join(HILFE.WURZEL, 'CHANGELOG.md'), 'utf8').replace(/\r\n/g, '\n');
// Neuester Abschnitt mit Nutzer-Liste (reine Webseiten- oder Technik-Einträge haben keine)
const neuester = changelog.split(/^## /m).slice(1).find((a) => a.includes('\n### Für Nutzer\n'))
  .match(/^(.*?) – /)[1].split(/,\s*/).filter((t) => /^(Erweiterung|App)\b/.test(t)).join(', ');
for (const [seite, kopf, englisch] of [['neu.html', '### Für Nutzer', false], ['en/neu.html', '### For users', true]]) {
  const html = inhalt[seite];
  pruefe(`${seite}: erzeugt, kein Skript, keine fremden Ressourcen`, [html.includes('Erzeugt von build.mjs aus CHANGELOG.md'), /<script/i.test(html), /<(?:img|link)\b[^>]*?(?:src|href)="https?:\/\/(?!tagcheck\.info)/.test(html)], [true, false, false]);
  pruefe(`${seite}: ein Eintrag je Abschnitt mit "${kopf}"`, [...html.matchAll(/<article class="neu-eintrag">/g)].length, changelog.split(`\n${kopf}\n`).length - 1);
  pruefe(`${seite}: neueste Version zuerst`, html.match(/<h2>(.*?)<\/h2>/)?.[1], englisch ? neuester.replace('Erweiterung', 'Extension') : neuester);
  pruefe(`${seite}: keine Technik (Backend, Code)`, /Backend|schema\.sql|<code>/.test(html), false);
  pruefe(`${seite}: Versionen, ohne Link auf sich`, [html.includes(`<p class="versionen">`), /href="neu\.html"/.test(html.split('<main>')[1])], [true, false]);
}

const de = Object.keys(JSON.parse(fs.readFileSync(path.join(HILFE.WURZEL, 'app/texte/de.json'), 'utf8'))).sort();
const en = Object.keys(JSON.parse(fs.readFileSync(path.join(HILFE.WURZEL, 'app/texte/en.json'), 'utf8'))).sort();
pruefe('App-Texte: gleiche Schlüssel in beiden Sprachen', de, en);

console.log(`${n - bad} / ${n} bestanden`);
process.exitCode = bad ? 1 : 0;
