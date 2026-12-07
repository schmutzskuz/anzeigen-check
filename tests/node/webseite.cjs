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

// ---------- Anmeldung für den Play-Store-Test (ohne JavaScript) ----------
const TESTER_API = 'https://api.tagcheck.info/api.php?action=testerAnmeldung';
const MELDUNGEN = ['tester-danke', 'tester-fehler', 'tester-einwilligung', 'tester-zuviele', 'tester-technisch'];
for (const [seite, sprache, einwilligung, knopf, oben, bald, mitLink] of [
  ['app.html', 'de', 'Meine Adresse wird nur für den Test genutzt und spätestens nach Ende des Tests gelöscht.', 'Als Tester eintragen', 'Android-Tester für den Play Store gesucht', 'Link folgt in Kürze', 'Am Test teilnehmen'],
  ['en/app.html', 'en', 'My address is only used for the test and will be deleted at the latest when the test ends.', 'Sign up as a tester', 'Android testers wanted for the Play Store', 'Link coming soon', 'Join the test'],
]) {
  const html = inhalt[seite];
  const abschnitt = html.slice(html.indexOf('<section id="tester">'), html.indexOf('</section>', html.indexOf('<section id="tester">')));
  const formular = abschnitt.slice(abschnitt.indexOf('<form'), abschnitt.indexOf('</form>'));
  pruefe(`${seite}: Abschnitt #tester mit Formular an die API (POST, Sprache ${sprache})`, [abschnitt.length > 0, formular.includes('method="post"'), formular.includes(`action="${TESTER_API}"`), formular.includes(`name="sprache" value="${sprache}"`)], [true, true, true, true]);
  pruefe(`${seite}: Adressfeld (E-Mail, Pflicht, höchstens 254 Zeichen)`, [formular.includes('name="email"'), formular.includes('type="email"'), formular.includes('required'), formular.includes('maxlength="254"')], [true, true, true, true]);
  pruefe(`${seite}: Pflicht-Checkbox mit Einwilligungstext und Link zur Datenschutzerklärung`, [formular.includes('name="einwilligung"'), formular.includes('type="checkbox"'), formular.includes(einwilligung), formular.includes(sprache === 'de' ? 'datenschutz.html#de' : 'datenschutz.html#en')], [true, true, true, true]);
  pruefe(`${seite}: Honeypot auch ohne CSS unsichtbar (hidden, display:none, aria-hidden, kein Tab-Stopp)`, [formular.includes('name="homepage"'), formular.includes('class="tester-falle" hidden aria-hidden="true" style="display:none"'), formular.includes('tabindex="-1"'), formular.includes('autocomplete="off"')], [true, true, true, true]);
  pruefe(`${seite}: Absenden-Knopf`, formular.includes(`type="submit">${knopf}</button>`), true);
  const stellen = MELDUNGEN.map((id) => abschnitt.indexOf(`id="${id}"`));
  pruefe(`${seite}: fünf Meldungen vor dem Formular (für die Sprungmarken)`, [stellen.every((i) => i > 0 && i < abschnitt.indexOf('<form')), stellen.join() === [...stellen].sort((a, b) => a - b).join()], [true, true]);
  const mail = sprache === 'de' ? 'Sobald der Test für dich freigeschaltet ist, bekommst du einmalig eine E-Mail mit dem Link.' : 'As soon as the test is unlocked for you, you will get a one-time email with the link.';
  pruefe(`${seite}: Text und Danke-Meldung kündigen die einmalige E-Mail mit dem Link an`, [abschnitt.split(mail).length - 1, abschnitt.includes(sprache === 'de' ? 'keine E-Mail' : 'not get an email')], [2, false]);
  pruefe(`${seite}: Zeile oben passt zu playTestUrl (läuft: „${version.playTestUrl ? (sprache === 'de' ? 'Play-Store-Test läuft – als Tester mitmachen' : 'Play Store test running – join as a tester') : oben}“)`, html.includes(version.playTestUrl ? (sprache === 'de' ? 'Play-Store-Test läuft – als Tester mitmachen' : 'Play Store test running – join as a tester') : oben), true);
  pruefe(`${seite}: Hinweis ganz oben mit Sprung zum Abschnitt, vor dem Download-Knopf`, [html.includes(`<a href="#tester">`), html.indexOf('<p class="tester-hinweis">') > 0 && html.indexOf('<p class="tester-hinweis">') < html.indexOf('<div class="knoepfe">'), html.indexOf('<div class="knoepfe">') < html.indexOf('<section id="tester">')], [true, true, true]);
  pruefe(`${seite}: Menü verweist auf #tester`, html.slice(html.indexOf('<nav'), html.indexOf('</nav>')).includes('href="#tester"'), true);
  // Stelle für den Teilnahme-Link: gesteuert von app/version.json (playTestUrl, leer = bald verfügbar)
  const platz = html.match(/<!-- playtest -->(.*?)<!-- \/playtest -->/s)?.[1] ?? '';
  const url = version.playTestUrl ?? '';
  pruefe(`${seite}: Platz für den Teilnahme-Link passt zu playTestUrl`, url ? [platz.includes(`href="${url}"`), platz.includes(mitLink), platz.includes(bald), platz.includes(sprache === 'de' ? 'bis zu einem Tag dauern' : 'up to a day'), platz.includes(sprache === 'de' ? 'vorher deinstallieren' : 'uninstall it first')] : [platz.includes('href='), platz.includes(bald), platz.includes('class="hinweis"')], url ? [true, true, false, true, true] : [false, true, true]);
}
for (const [seite, zeileAus, zeileAn, ziel] of [['index.html', 'Android-Tester für den Play Store gesucht', 'Play-Store-Test läuft – als Tester mitmachen', 'app.html#tester'], ['en/index.html', 'Android testers wanted for the Play Store', 'Play Store test running – join as a tester', 'app.html#tester']]) {
  const html = inhalt[seite];
  const zeile = version.playTestUrl ? zeileAn : zeileAus;
  const hinweis = html.slice(html.indexOf('<p class="tester-hinweis">'), html.indexOf('</p>', html.indexOf('<p class="tester-hinweis">')));
  const knoepfe = html.indexOf('<div class="knoepfe">');
  pruefe(`${seite}: auffällige Zeile unter den Download-Knöpfen, vor den grauen Hinweisen`, [hinweis.includes(zeile), hinweis.includes(`href="${ziel}"`), html.indexOf('<p class="tester-hinweis">') > html.indexOf('</div>', knoepfe), html.indexOf('<p class="tester-hinweis">') < html.indexOf('class="hinweis"')], [true, true, true, true]);
}
const css = fs.readFileSync(path.join(WEB, 'style.css'), 'utf8');
pruefe('Stil: Meldungen nur über :target, Formular verschwindet nach „Danke“, Honeypot nie sichtbar', [css.includes('.tester-meldung:target { display: block; }'), css.includes('#tester-danke:target ~ .tester-schritt1 { display: none; }'), css.includes('.tester-falle { display: none; }')], [true, true, true]);
// Schlichte Zeile auf der Startseite: kein Kasten, kein Strich, keine Hintergrundfarbe
const zeilenStil = css.slice(css.indexOf('.tester-hinweis {'), css.indexOf('}', css.indexOf('.tester-hinweis {')));
pruefe('Stil: Tester-Zeile ohne Rahmen, Strich, Schatten und Hintergrund, normale Textfarbe', [/box-shadow|border|background|padding/.test(zeilenStil), zeilenStil.includes('color: var(--text)'), zeilenStil.includes('margin-top: 14px')], [false, true, true]);
pruefe('Stil: Karte wie das Panel (12 px, Schatten)', [/[.]tester-karte [{][^}]*border-radius: 12px/.test(css), /[.]tester-karte [{][^}]*box-shadow: var[(]--schatten[)]/.test(css)], [true, true]);
// Zwischenspeicher: Stil-Adressen mit der Webseiten-Version, .htaccess lässt Stile, Skripte und Seiten prüfen
const webVersion = fs.readFileSync(path.join(HILFE.WURZEL, 'backend/public/api.php'), 'utf8').match(/const VERSION = '([^']+)'/)[1];
for (const seite of [...SEITEN, ...NEU]) {
  const links = [...inhalt[seite].matchAll(/<link\b[^>]*?href="([^"]+[.]css[^"]*)"/g)].map((m) => m[1]);
  pruefe(`${seite}: Stil-Adresse mit ?v=<Webseiten-Version>`, links.length > 0 && links.every((l) => l.endsWith(`style.css?v=${webVersion}`)), true);
}
const htaccess = fs.readFileSync(path.join(WEB, '.htaccess'), 'utf8');
pruefe('.htaccess: no-cache für css, js und html sowie die Versionsdatei', [/<FilesMatch "\\.\(css\|js\|html\)\$">[\s\S]*Cache-Control "no-cache"/.test(htaccess), htaccess.includes('<Files "app-version.json">')], [true, true]);

// API-Subdomain: nicht in Suchmaschinen, Startadresse leitet weiter, api.php bleibt erreichbar
const apiHtaccess = fs.readFileSync(path.join(WEB, '..', 'backend', 'public', '.htaccess'), 'utf8');
const umleitung = new RegExp(apiHtaccess.match(/RedirectMatch 301 "([^"]+)" "https:\/\/tagcheck\.info\/"/)?.[1] ?? '(?!)');
pruefe('API: nur die Startadresse wird weitergeleitet', ['/', '/index.html', '/api.php', '/datenschutz.html', '/robots.txt'].map((p) => umleitung.test(p)), [true, true, false, false, false]);
const robots = fs.readFileSync(path.join(WEB, '..', 'backend', 'public', 'robots.txt'), 'utf8').split('\n').map((z) => z.trim()).filter(Boolean);
pruefe('API: noindex für alle Antworten, robots.txt sperrt alles', [/Header always set X-Robots-Tag "noindex"/.test(apiHtaccess), robots], [true, ['User-agent: *', 'Disallow: /']]);
// Meldungen sind ohne CSS verborgen (hidden); es kann nie mehr als eine sichtbar sein
for (const seite of ['app.html', 'en/app.html']) {
  const meldungen = [...inhalt[seite].matchAll(/<p class="tester-meldung [^"]*" id="tester-[a-z]+"[^>]*>/g)].map((m) => m[0]);
  pruefe(`${seite}: alle fünf Meldungen mit hidden-Attribut`, [meldungen.length, meldungen.every((m) => m.endsWith(' hidden>'))], [5, true]);
}
const datenschutz = fs.readFileSync(path.join(WEB, 'datenschutz.html'), 'utf8');
pruefe('Datenschutzerklärung (DE/EN): Tester-Anmeldung mit Einwilligung, Löschung, Widerruf', [datenschutz.includes('Tester-Anmeldung für den Play-Store-Test'), datenschutz.includes('Tester sign-up for the Play Store test'), datenschutz.includes('Art. 6 Abs. 1 lit. a DSGVO'), datenschutz.includes('Art. 6(1)(a) GDPR'), datenschutz.includes('nach 90 Tagen')], [true, true, true, true, true]);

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
// Hinweisbalken "Tester gesucht": folgt dem Schalter testerBanner und playTestUrl in app/version.json
for (const s of ['index.html', 'en/index.html', 'app.html', 'en/app.html', 'neu.html', 'en/neu.html', 'datenschutz.html', 'impressum.html']) {
  const text = fs.readFileSync(path.join(WEB, s), 'utf8');
  const balken = text.match(/<body><!-- tester-balken -->(.*?)<!-- \/tester-balken -->/)?.[1] ?? '';
  pruefe(`${s}: Tester-Balken ${version.testerBanner ? 'vorhanden, direkt hinter <body>, Link auf app.html#tester' : 'fehlt (Schalter aus)'}`,
    version.testerBanner ? /href="app\.html#tester"/.test(balken) && !/<script|onclick/.test(balken) : text.includes('tester-balken'), version.testerBanner ? true : false);
  if (version.testerBanner && !s.includes('datenschutz') && !s.includes('impressum')) {
    const en = s.startsWith('en/');
    const erwartet = version.playTestUrl ? (en ? 'Play Store test is running' : 'Play-Store-Test läuft') : (en ? 'Android testers wanted for the Play Store' : 'Android-Tester für den Play Store gesucht');
    pruefe(`${s}: Balkentext`, balken.includes(erwartet), true);
  }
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

console.log(`${n - bad} / ${n} bestanden`);
process.exitCode = bad ? 1 : 0;
