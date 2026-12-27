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

const APK_NAME = 'tagcheck-2.0.0.apk';
const APK = `https://github.com/schmutzskuz/anzeigen-check/releases/download/app-v2.0.0/${APK_NAME}`;
const SEITEN = ['index.html', 'en/index.html', 'app.html', 'en/app.html'];
const NEU = ['neu.html', 'en/neu.html'];
const inhalt = Object.fromEntries([...SEITEN, ...NEU].map((s) => [s, fs.readFileSync(path.join(WEB, s), 'utf8')]));

for (const seite of SEITEN) {
  const html = inhalt[seite];
  const deutsch = !seite.startsWith('en/');
  pruefe(`${seite}: APK-Link mit Version`, html.includes(`href="${APK}"`), true);
  const alteLinks = [...html.matchAll(/https:\/\/github\.com\/schmutzskuz\/anzeigen-check\/releases\/[^"]+/g)].map((m) => m[0]).filter((url) => url !== APK);
  pruefe(`${seite}: kein alter APK-Link`, [alteLinks, /tagcheck\.apk/.test(html)], [[], false]);
  const skripte = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [];
  const basis = deutsch ? '' : '../';
  pruefe(`${seite}: nur das freigegebene lokale Startskript`, skripte, seite.endsWith('index.html')
    ? [`<script defer src="${basis}start.js?v=${HILFE.backendVersion()}"></script>`] : []);
  pruefe(`${seite}: keine Inline-Ereignisse oder Skriptlinks`, /\son\w+\s*=|(?:href|src)="javascript:/i.test(html), false);
  const fremd = [...html.matchAll(/<(?:img|link|source|iframe)\b[^>]*?(?:src|href)="(https?:\/\/[^"]+)"[^>]*>/g)]
    .filter((m) => !/rel="(canonical|alternate)"/.test(m[0])).map((m) => m[1]);
  pruefe(`${seite}: keine fremden Ressourcen`, fremd, []);

  // Interne Links und Bilder zeigen auf vorhandene Dateien bzw. Sprungmarken
  const kaputt = [];
  for (const [, ziel] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|mailto:)/.test(ziel)) continue;
    const [pfadMitParameter, marke] = ziel.split('#');
    const pfad = pfadMitParameter.split('?')[0];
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
  if (!seite.endsWith('index.html')) pruefe(`${seite}: Beta-Satz`, text.includes(satz), version.beta);
  const programm = html.match(/<aside class="beta-programm"[\s\S]*?<\/aside>/)?.[0] ?? '';
  if (seite.endsWith('index.html')) {
    pruefe(seite + ': Beta-Programm angekündigt, Beitritt inaktiv', [
      programm.includes(deutsch ? 'TagCheck Beta-Programm' : 'TagCheck Beta Program'),
      programm.includes(deutsch ? 'Demnächst bei Google Play verfügbar' : 'Coming soon to Google Play'),
      programm.includes(deutsch ? 'Beta-Versionen können Fehler enthalten.' : 'Beta versions may contain bugs.'),
      programm.includes(deutsch ? 'disabled>Beta-Tester werden' : 'disabled>Become a beta tester'),
      /<a\s|<form/.test(programm)
    ], [true, true, true, true, false]);
  }
  const ohneChat = html.replace(programm, '').replace(/<span class="chat-beta">Beta<\/span>|(Chatprüfung|chat checks) \(Beta\)/g, '');
  pruefe(`${seite}: Beta nur in App-Markierungen, beim Chat oder im Beta-Programm`, /\bBeta\b/.test(ohneChat.replace(/<!-- beta:(\w+) -->[\s\S]*?<!-- \/beta:\1 -->/g, '').replace(/<!--[\s\S]*?-->/g, '')), false);
}

for (const [seite, hilfe] of [['index.html', 'app.html'], ['en/index.html', 'app.html']]) {
  const html = inhalt[seite];
  pruefe(`${seite}: Link zur Hilfeseite`, html.includes(`href="${hilfe}"`), true);
  pruefe(seite + ': dauerhafte APK-Alternative', html.match(/<div class="alternativen">.*?<\/div>/)?.[0].includes('href="' + APK + '"'), true);
  const start = html.match(/<div class="stores">([\s\S]*?)<div class="alternativen">/)?.[1] ?? '';
  const badges = [...start.matchAll(/<a [^>]*href="([^"]+)"[^>]*><img src="(?:\.\.\/)?assets\/([^"]+)" width="\d+" height="\d+" alt="[^"]+">/g)];
  pruefe(seite + ': offizielle Store-Ziele mit lokalen Badges', badges.map(m => [m[1], m[2]]), [
    [version.playStoreUrl, seite.startsWith('en/') ? 'google-play-en.png' : 'google-play-de.png'],
    ['https://addons.mozilla.org/firefox/addon/tagcheck-scam-alerts/', 'firefox-addon.svg'],
    ['https://chromewebstore.google.com/detail/tagcheck/bndojpogdagfkjfcdjjapgdmgllpmllm', 'chrome-web-store.png']
  ]);
  pruefe(seite + ': nur ein Installationsbereich mit Versionsangaben und Anleitung',
    [start.includes('Chrome &amp; Edge'), (html.match(/id="installieren"/g) ?? []).length, html.includes('class="anleitung"')], [true, 1, true]);
  const falsch = [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/g)].filter(([tag, ziel]) => {
    const intern = /^(#|mailto:|\.\.?\/$|en\/$)/.test(ziel);
    return intern ? tag.includes('target=') : !tag.includes('target="_blank" rel="noopener noreferrer"');
  });
  pruefe(`${seite}: interne Navigation und sichere neue Tabs`, falsch, []);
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
pruefe('Updatekanal bleibt auf bestätigter GitHub-APK', [datei.versionName, datei.versionCode, datei.beta, datei.download], ['2.0.0', 14, false, APK]);
pruefe('FAQ: Fehlalarm über „Falsch bewertet“', [/„Falsch bewertet“/.test(inhalt['index.html']), /“Wrong assessment”/.test(inhalt['en/index.html'])], [true, true]);

// Versionen unter den Knöpfen und "Was ist neu?"
// Sprungziele: #faq auf Deutsch und Englisch, alter Anker #fragen bleibt
pruefe('Anker #faq (DE/EN), #fragen weiter da', [inhalt['index.html'].includes('id="faq"'), inhalt['en/index.html'].includes('id="faq"'), inhalt['index.html'].includes('id="fragen"')], [true, true, true]);
for (const seite of ['index.html', 'en/index.html']) {
  // Zwei Menüs mit denselben Ankern: Zeile am Desktop, Aufklapper (<details>) auf dem Handy
  const kopf = inhalt[seite].match(/<header[\s\S]*?<\/header>/)?.[0] ?? '';
  const anker = (teil) => [...teil.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
  const zeile = anker(kopf.match(/<nav class="menue-zeile"[\s\S]*?<\/nav>/)?.[0] ?? '');
  const handy = anker(kopf.match(/<details class="menue-klapp">[\s\S]*?<\/details>/)?.[0] ?? '');
  pruefe(`${seite}: Menü-Anker vorhanden`, zeile.filter((id) => !inhalt[seite].includes(`id="${id}"`)), []);
  pruefe(`${seite}: Navigation ohne doppelten Installationslink`, zeile, ['so-gehts', 'pruefungen', 'datenschutz', 'faq']);
  pruefe(`${seite}: Handy-Menü mit denselben Ankern und Sprache`, [handy.sort().join(), /<div class="menue-handy">\s*<a class="sprache"/.test(kopf), /<summary>[\s\S]*?(Menü|Menu)<\/summary>/.test(kopf)], [zeile.sort().join(), true, true]);
}

const PLAY = 'https://play.google.com/store/apps/details?id=info.tagcheck.app';
pruefe('Öffentlicher Store-Eintrag der Android-App', version.playStoreUrl, PLAY);
for (const seite of SEITEN) {
  const html = inhalt[seite];
  const en = seite.startsWith('en/');
  const auswahl = seite.endsWith('index.html') ? html.split('<div id="installieren">')[1].split('<section')[0]
    : html.match(/<div class="knoepfe">([\s\S]*?)<\/div>/)?.[1] || '';
  pruefe(seite + ': zuerst Google Play, danach APK', [...auswahl.matchAll(/href="([^"]+)"/g)].map(m => m[1]).filter(h => h === PLAY || h === APK), [PLAY, APK]);
  pruefe(seite + ': lokales Badge mit Alternativtext', [
    auswahl.includes(en ? '../assets/google-play-en.png' : 'assets/google-play-de.png'),
    auswahl.includes(en ? 'alt="Get it on Google Play"' : 'alt="Jetzt bei Google Play"')
  ], [true, true]);
  const installation = html.slice(html.indexOf('<!-- play:link -->'), html.indexOf('</section>', html.indexOf('<!-- play:link -->')));
  pruefe(seite + ': Installationshinweis mit Store-Link und ohne Umgehung', [
    installation.includes('href="' + PLAY + '"'), installation.includes('Play Protect'),
    /Trotzdem installieren|Install anyway|Produktionszugang|production access|noch nicht aus dem Play Store|not in the Play Store yet/i.test(html.replace(/<details id="frage-chrome">[\s\S]*?<\/details>/, ''))
  ], [true, true, false]);
}

for (const seite of [...SEITEN, ...NEU]) {
  pruefe(seite + ': keine Testwerbung oder Anmeldung', /#tester|testerAnmeldung|apps\/testing|Tester gesucht|Testers wanted|closed alpha|geschlossener Test/i.test(inhalt[seite]), false);
}

// Zwischenspeicher: Stil-Adressen mit der Webseiten-Version, .htaccess lässt Stile, Skripte und Seiten prüfen
const stilId = require('node:zlib').crc32(fs.readFileSync(path.join(WEB, 'produkt.css'), 'utf8').replace(/\r\n/g, '\n')).toString(16);
const webVersion = fs.readFileSync(path.join(HILFE.WURZEL, 'backend/public/api.php'), 'utf8').match(/const VERSION = '([^']+)'/)[1];
for (const seite of [...SEITEN, ...NEU]) {
  const links = [...inhalt[seite].matchAll(/<link\b[^>]*?href="([^"]+[.]css[^"]*)"/g)].map((m) => m[1]);
  const stil = seite.endsWith('index.html') ? 'start.css' : 'style.css';
  pruefe(`${seite}: Stil-Adresse mit ?v=<Webseiten-Version>`, links.join() === (seite.endsWith('index.html') ? [stil, 'produkt.css'] : [stil])
    .map(name => (seite.startsWith('en/') ? '../' : '') + name + '?v=' + webVersion + (name === 'produkt.css' ? '-' + stilId : '')).join(), true);
}
const htaccess = fs.readFileSync(path.join(WEB, '.htaccess'), 'utf8');
pruefe('.htaccess: no-cache für css, js und html sowie die Versionsdatei', [/<FilesMatch "\\.\(css\|js\|html\)\$">[\s\S]*Cache-Control "no-cache"/.test(htaccess), htaccess.includes('<Files "app-version.json">')], [true, true]);

// API-Subdomain: nicht in Suchmaschinen, Startadresse leitet weiter, api.php bleibt erreichbar
const apiHtaccess = fs.readFileSync(path.join(WEB, '..', 'backend', 'public', '.htaccess'), 'utf8');
const umleitung = new RegExp(apiHtaccess.match(/RedirectMatch 301 "([^"]+)" "https:\/\/tagcheck\.info\/"/)?.[1] ?? '(?!)');
pruefe('API: nur die Startadresse wird weitergeleitet', ['/', '/index.html', '/api.php', '/datenschutz.html', '/robots.txt'].map((p) => umleitung.test(p)), [true, true, false, false, false]);
const robots = fs.readFileSync(path.join(WEB, '..', 'backend', 'public', 'robots.txt'), 'utf8').split('\n').map((z) => z.trim()).filter(Boolean);
pruefe('API: noindex für alle Antworten, robots.txt sperrt alles', [/Header always set X-Robots-Tag "noindex"/.test(apiHtaccess), robots], [true, ['User-agent: *', 'Disallow: /']]);
const datenschutz = fs.readFileSync(path.join(WEB, 'datenschutz.html'), 'utf8');
pruefe('Identischer Datenschutz auf Website und API', datenschutz === fs.readFileSync(path.join(WEB, '..', 'backend/public/datenschutz.html'), 'utf8'), true);
for (const wort of ['Datenfreigaben in Firefox', 'Firefox data permissions', 'Website-Inhalte', 'website content',
  'Surfaktivitäten', 'browsing activity', 'Persönliche Kommunikation', 'Personal communications',
  'Technische Daten und Interaktionsdaten', 'Technical and interaction data', 'Feedback &amp; Ideen', 'Feedback &amp; ideas',
  'Hosting und Zugriffsschutz', 'Hosting and access controls', 'Sicherungskopien', 'backup copies']) {
  pruefe('Datenschutz enthält ' + wort, datenschutz.includes(wort), true);
}
pruefe('Firefox-Widerruf in beiden Sprachen', datenschutz.split('about:addons').length - 1, 2);
pruefe('Datenschutzerklärung (DE/EN): Tester-Anmeldung mit Einwilligung, Löschung, Widerruf', [datenschutz.includes('Tester-Anmeldung für den Play-Store-Test'), datenschutz.includes('Tester sign-up for the Play Store test'), datenschutz.includes('Art. 6 Abs. 1 lit. a DSGVO'), datenschutz.includes('Art. 6(1)(a) GDPR'), datenschutz.includes('nach 90 Tagen')], [true, true, true, true, true]);

for (const [ziel, quelle] of [['icon.svg','extension/icons/icon.svg'],['icon-32.png','extension/icons/icon-32.png'],['tagcheck-horizontal.svg','docs/design/tagcheck-horizontal.svg'],['produkt/screenshot-4-rot.png','docs/playstore/screenshot-4-rot.png']]) {
  pruefe('Aktuelles Original ' + ziel, fs.readFileSync(path.join(WEB, 'assets', ziel)).equals(fs.readFileSync(path.join(HILFE.WURZEL, quelle))), true);
}
// Versionen und Neuigkeiten im Einstieg und in der aufklappbaren Übersicht
for (const seite of ['index.html', 'en/index.html']) {
  const html = inhalt[seite];
  const zeile = html.match(/<div class="stores">([\s\S]*?)<div class="alternativen">/)?.[1] ?? '';
  const nummern = (t) => [...t.matchAll(/<!-- version:(\w+) -->([^<]*)<!-- \/version:\1 -->/g)].map(([, art, nr]) => [art, nr]);
  const app = ['app', version.versionName];
  const englisch = seite.startsWith('en/');
  pruefe(seite + ': gemeinsame produktive Versionen', nummern(zeile), [app, ['firefox', '2.0.2'], ['erweiterung', '2.0.2']]);
  pruefe(seite + ': Marke und aktuelles Firefox-Panel', [html.includes('tagcheck-horizontal.svg'), html.includes('produkt/browser-2-2-gelb.png'), html.includes('panel-gelb.png'), html.includes('class="rot-browser">35/100')], [true, true, false, true]);
  pruefe(seite + ': Gemeinsame Aktion und dauerhafter Link', [html.includes('data-standard href="#tagcheck-20"'), html.includes('class="chat-beta">Beta</span>'), html.split('</header>')[0].includes('Beta')], [true, true, false]);
  const aktion = html.match(/<section class="auftakt"[^>]+data-aktion[^>]+hidden>([\s\S]*?)<\/section>/)?.[1] || '';
  const titel = englisch ? 'TagCheck 2.0 at a glance' : 'TagCheck 2.0 im Überblick';
  pruefe(seite + ': gemeinsame Aktion nur für ausgelieferte Versionen', [
    aktion.includes(titel), aktion.includes('🎉'), html.includes('data-release-start="2026-12-19"'),
    /Android, Chrome, Microsoft Edge (und|and) Mozilla Firefox/.test(aktion), html.includes('1.6.1'), aktion.includes('chromewebstore'),
    aktion.includes('href="#tagcheck-20"'), aktion.includes('class="chat-beta"')
  ], [true, false, true, true, false, false, true, true]);
  const browser = html.match(/<div class="browser-neu">([\s\S]*?)<\/ul>/)?.[1] || '';
  const faq = html.split('<details class="neu-kasten">')[1].split('</details>')[0];
  const plattformen = englisch ? 'Chrome, Edge and Firefox' : 'Chrome, Edge und Firefox';
  pruefe(seite + ': Chat seit 2.0.1 und separate Freigaben in 2.0.2', [
    browser.includes(plattformen), /kopier|copy/i.test(browser), /PayPal/.test(browser), /Feedback/.test(browser),
    /Dunkelmodus|dark mode/.test(browser), /Chat|chat/.test(browser) && /screenshots/i.test(browser),
    faq.includes(plattformen) && faq.includes('2.0.1'), /In Arbeit|In development|nur in der Android-App|exclusive to the Android app/.test(html),
    html.includes(englisch ? 'Agree and check listings' : 'Zustimmen und Anzeigen prüfen'),
    html.includes(englisch ? 'Stop contributing' : 'Beiträge beenden'),
    html.includes(englisch ? 'Withdraw consent' : 'Einwilligung widerrufen')
  ], [true, true, true, true, true, true, true, false, true, true, true]);
  for (const bild of ['1-gruen', '2-gelb', '3-rot']) {
    pruefe(seite + ': Ampelbild und Zoom ' + bild, html.includes('produkt/browser-2-' + bild + '.png" class="erw'), true);
  }
  for (const typ of ['chat', 'start', 'teilen-ergebnis', 'verlauf', 'feedback', 'link']) {
    const bild = 'assets/app-' + typ + (englisch ? '-en' : '') + '.webp';
    const tag = html.match(/<img [^>]+>/g).find(t => t.includes(bild)) || '';
    pruefe(seite + ': ' + bild, [/alt="[^"]+"/.test(tag), tag.includes('loading="lazy"'), fs.statSync(path.join(WEB, bild)).size < 160000], [true, true, true]);
  }
  const kasten = html.slice(html.indexOf('<section id="neu"'), html.indexOf('</section>', html.indexOf('<section id="neu"')));
  pruefe(`${seite}: „Was ist neu?“-Kasten zu, mit Versionen und Link auf neu.html`, [kasten.includes('<details class="neu-kasten">'), nummern(kasten), kasten.includes('href="neu.html"')], [true, [['firefox', '2.0.2'], app], true]);
}
for (const [seite, link, knoepfe] of [['app.html', 'Was ist neu?', 1], ['en/app.html', 'What’s new?', 1]]) {
  const html = inhalt[seite];
  const versionen = [...html.matchAll(/<span class="knopf-version">(?:Ältere Version|Older version) <!-- version:(\w+) -->([^<]*)<!-- \/version:\1 -->/g)].map(([, art, nummer]) => [art, nummer]);
  pruefe(`${seite}: Version in jedem Download-Knopf`, versionen.length, knoepfe);
  pruefe(seite + ': ältere APK und aktuelle Play-Version', [versionen, html.includes('<!-- version:app -->' + version.versionName), /Ältere Version|Older version/.test(html)], [[['apk', '2.0.0']], true, true]);
  pruefe(`${seite}: keine Versionszeile unter den Knöpfen, „${link}“ als Hinweis`, [/class="versionen"/.test(html), html.includes(`<p class="hinweis"><a href="neu.html">${link}</a></p>`)], [false, true]);
}
const changelog = fs.readFileSync(path.join(HILFE.WURZEL, 'CHANGELOG.md'), 'utf8').replace(/\r\n/g, '\n');
// Der neueste Eintrag kann auch ausschließlich die Webseite betreffen.
const veroeffentlicht = changelog.split(/^## /m).slice(1).filter(t => /^.+ – \d{2}\.\d{2}\.\d{4}\n/.test(t));
const neuester = veroeffentlicht.find((a) => a.includes('\n### Für Nutzer\n'))
  .match(/^(.*?) – /)[1].split(/,\s*/).filter((t) => /^(Erweiterung|Firefox|App)\b/.test(t)).join(', ');
for (const [seite, kopf, englisch] of [['neu.html', '### Für Nutzer', false], ['en/neu.html', '### For users', true]]) {
  const html = inhalt[seite];
  pruefe(`${seite}: erzeugt, kein Skript, keine fremden Ressourcen`, [html.includes('Erzeugt von build.mjs aus CHANGELOG.md'), /<script/i.test(html), /<(?:img|link)\b[^>]*?(?:src|href)="https?:\/\/(?!tagcheck\.info)/.test(html)], [true, false, false]);
  pruefe(`${seite}: ein Eintrag je Abschnitt mit "${kopf}"`, [...html.matchAll(/<article class="neu-eintrag">/g)].length, veroeffentlicht.filter(t => t.includes(`\n${kopf}\n`)).length);
  pruefe(seite + ': beide bestätigten Store-Updates vom 27.12.', [
    html.includes('<h2>App 2.0.1 (Google Play)</h2>'), html.includes('<h2>' + (englisch ? 'Extension' : 'Erweiterung') + ' 2.0.2</h2>'),
    html.split(englisch ? '27 December 2026' : '27. Dezember 2026').length - 1
  ], [true, true, 2]);
  pruefe(seite + ': öffentliche Versionszeile und Neuigkeiten aller Plattformen', [
    html.includes('Android 2.0.1 (Google Play)') && html.includes('Firefox 2.0.2 · Chrome/Edge 2.0.2'), html.includes('<h2>App 2.0.0</h2>'),
    /<h2>(Extension|Erweiterung) 2\.0\.0<\/h2>/.test(html), html.includes('<h2>Firefox 2.0.0</h2>'),
    html.includes('Microsoft Edge') && html.includes('Chrome Web Store')
  ], [true, true, true, true, true]);
  pruefe(`${seite}: neueste Version zuerst`, html.match(/<h2>(.*?)<\/h2>/)?.[1], neuester ? (englisch ? neuester.replace('Erweiterung', 'Extension') : neuester) : (englisch ? 'Website' : 'Webseite'));
  pruefe(`${seite}: keine Technik (Backend, Code)`, /Backend|schema\.sql|<code>/.test(html), false);
  pruefe(`${seite}: Versionen, ohne Link auf sich`, [html.includes(`<p class="versionen">`), /href="neu\.html"/.test(html.split('<main>')[1])], [true, false]);
}

const de = Object.keys(JSON.parse(fs.readFileSync(path.join(HILFE.WURZEL, 'app/texte/de.json'), 'utf8'))).sort();
const en = Object.keys(JSON.parse(fs.readFileSync(path.join(HILFE.WURZEL, 'app/texte/en.json'), 'utf8'))).sort();
// Der frühere Hinweisbalken "Tester gesucht" ist auf allen Seiten entfallen (Webseite 1.9.0)
for (const f of ['index.html', 'en/index.html', 'app.html', 'en/app.html', 'neu.html', 'en/neu.html', 'datenschutz.html', 'impressum.html']) {
  pruefe(`${f}: kein Tester-Balken`, fs.readFileSync(path.join(WEB, f), 'utf8').includes('tester-balken'), false);
}
pruefe('App-Texte: gleiche Schlüssel in beiden Sprachen', de, en);

// Hauptadresse ohne www: Sitemap nennt jede Seite, nichts auf der Webseite zeigt auf www
const sitemap = fs.readFileSync(path.join(WEB, 'sitemap.xml'), 'utf8');
const html = ['', 'en'].flatMap((o) => fs.readdirSync(path.join(WEB, o)).filter((f) => f.endsWith('.html')).map((f) => (o ? o + '/' + f : f)));
pruefe('Sitemap: jede Seite mit der Adresse ohne www',
  sitemap.split('<loc>').slice(1).map((teil) => teil.split('<')[0]).sort(),
  html.map((f) => 'https://tagcheck.info/' + f.replace('index.html', '')).sort());
pruefe('Webseite: kein Verweis auf www.tagcheck.info', [...html, 'sitemap.xml', 'robots.txt'].filter((f) => fs.readFileSync(path.join(WEB, f), 'utf8').includes('www.tagcheck.info')), []);
pruefe('robots.txt nennt die Sitemap', fs.readFileSync(path.join(WEB, 'robots.txt'), 'utf8').includes('Sitemap: https://tagcheck.info/sitemap.xml'), true);

// ---------- Startseite (Webseite 1.9.0) ----------
const startCss = fs.readFileSync(path.join(WEB, 'start.css'), 'utf8');
for (const [seite, sprache] of [['index.html', 'de'], ['en/index.html', 'en']]) {
  const html = inhalt[seite];
  // „Was ist neu?“: Punkte der neuesten Version aus CHANGELOG.md
  const kopf = sprache === 'de' ? 'Für Nutzer' : 'For users';
  const abschnitt = veroeffentlicht.find((t) => t.includes(`\n### ${kopf}\n`) && /^(?:[^\n]*, )?App /.test(t));
  const erster = abschnitt.split(`### ${kopf}\n`)[1].split('\n').find((z) => z.startsWith('- ')).slice(2).replace(/`/g, '');
  pruefe(`${seite}: „Was ist neu?“ zeigt die Punkte der neuesten Version`, (html.match(/<!-- neu:punkte -->([\s\S]*?)<!-- \/neu:punkte -->/)?.[1] ?? '').includes(erster.slice(0, 40)), true);
  // Die Grundansicht verlinkt beide Themen und zeigt alle Schritte ohne Skript.
  pruefe(`${seite}: Plattformwahl und drei Originalansichten pro Gerät`,
    ['hilfe-app', 'hilfe-web'].map(id => html.includes(`id="${id}"`) && html.includes(`for="${id}"`))
      .concat(['app', 'erw'].map(typ => [1, 2, 3].every(n => html.includes(`class="${typ} beispiel${n}"`)))), [true, true, true, true]);
  pruefe(`${seite}: Anleitungen, Ampel, frühere Anker und manuelle Steuerung`,
    ['#so-gehts', '#ampel', 'id="so-titel"', 'id="geraet-app"', 'id="geraet-browser"', 'class="zurueck"', 'class="weiter"', 'class="neu"'].every(w => html.includes(w)), true);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  pruefe(`${seite}: eindeutige IDs`, new Set(ids).size, ids.length);
  pruefe(`${seite}: Schrift selbst gehostet (preload, gleiche Herkunft)`, html.includes('assets/fonts/inter-latin-var.woff2" as="font" type="font/woff2" crossorigin'), true);
  pruefe(`${seite}: Knopf „Nach oben“ mit aria-label`, /<button class="nach-oben" type="button" aria-label="[^"]+" disabled>/.test(html) && html.includes('<body id="oben">'), true);
  pruefe(`${seite}: Fußzeile mit Was ist neu, Ko-fi, Datenschutz, Impressum`, ['neu.html', 'https://ko-fi.com/tagcheck', 'datenschutz.html#', 'impressum.html#'].map((z) => (html.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? '').includes(z)), [true, true, true, true]);
}
// Keine Ich-Form auf Startseiten und Hilfeseiten; ausgenommen sind Sätze, in denen Besucher oder Beispielverkäufer sprechen
// (Einwilligung, Fragen wie „Wie melde ich …“, „Ich habe einen Fehler gefunden“)
const BESUCHER = [/zweite Meinung/g, /Can I trust/g, /Verkaufe meine Konsole/g, /Selling my console/g, /Ich bin einverstanden, dass meine Adresse/g, /I agree that my address/g, /Meine Adresse wird nur für den Test genutzt/g, /My address is only used for the test/g,
  /Wie melde ich/g, /How do I/g, /Ich habe einen Fehler gefunden/g, /I found a bug/g, /work on my phone/g];
for (const seite of SEITEN) {
  let text = inhalt[seite].replace(/<head>[\s\S]*?<\/head>/, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ');
  for (const re of BESUCHER) text = text.replace(re, '');
  pruefe(`${seite}: keine Ich-Form`, text.match(seite.startsWith('en/') ? /\b(I|me|my|mine|I'd|I'm)\b/g : /\b(ich|mir|mich|mein\w*)\b/gi) ?? [], []);
}
pruefe('start.css: Schrift Inter mit font-display: swap, Lizenz daneben', [/@font-face \{[^}]*font-family: "Inter";[^}]*font-display: swap;[^}]*url\("assets\/fonts\/inter-latin-var\.woff2"\)/.test(startCss), fs.existsSync(path.join(WEB, 'assets/fonts/OFL.txt'))], [true, true]);
const produkt = fs.readFileSync(path.join(WEB, 'produkt.css'), 'utf8');
const skript = fs.readFileSync(path.join(WEB, 'start.js'), 'utf8');
pruefe('Startseite: reduzierte Bewegung in Stil und Steuerung',
  [startCss.includes('scroll-behavior: auto'), produkt.includes('prefers-reduced-motion: reduce'), skript.includes('prefers-reduced-motion: reduce')], [true, true, true]);
pruefe('Plattformwahl, Fokus und Ampel ohne JavaScript',
  [':has(#hilfe-web:checked)', '.plattform input:focus-visible + label', '#ampel:target', ':has(#fall3:checked)'].every(w => produkt.includes(w)), true);
pruefe('Startskript: keine externen Abrufe, Persistenz oder HTML-Injektion',
  /\b(fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|innerHTML|cookie|eval)\b/.test(skript), false);
for (const seite of ['impressum.html', 'datenschutz.html']) {
  // Beide Rechtsseiten enthalten ab Werk nur die bestehende Auswahl des Sprachankers.
  const bloecke = fs.readFileSync(path.join(WEB, seite), 'utf8').match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [];
  pruefe(`${seite}: nur bisherige Sprachwahl, kein Startskript`,
    [bloecke.length, bloecke[0]?.startsWith('<script>'), bloecke[0]?.includes('navigator.language')], [1, true, true]);
}
pruefe('start.css: Meldungen nur über :target, Formular verschwindet nach „Danke“', [startCss.includes('.tester-meldung:target { display: block; }'), startCss.includes('#tester-danke:target ~ .tester-form { display: none; }')], [true, true]);

console.log(`${n - bad} / ${n} bestanden`);
process.exitCode = bad ? 1 : 0;
