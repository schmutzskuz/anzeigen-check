// Testet die App-Oberfläche (app/www) in Chrome ohne Fenster mit Handy-Größe.
// CapacitorHttp und die nativen Plugins werden ersetzt: Abrufe gehen an einen lokalen Server,
// der die gespeicherten Beispielseiten ausliefert. Kein Zugriff aufs Internet.
const HILFE = require('../hilfe.cjs');
HILFE.brauche('anzeige1.html', 'suche1.html', 'verkaeufer1.html');
if (!require('fs').existsSync(`${HILFE.WURZEL}/app/www/capacitor.js`) || !require('fs').existsSync(`${HILFE.WURZEL}/app/www/core/dienst.js`)) {
  HILFE.ueberspringe('App nicht vorbereitet: im Ordner app einmal "npm install", danach node build.mjs');
}
const { spawn } = require('child_process');
const http = require('http');
const path = require('path');
const fs = require('fs');
const S = HILFE.tempOrdner('chrome');
// Separater Lauf mit den tatsächlich für die Test-APK vorbereiteten Webdateien.
const testfassung = process.argv.includes('--chatbilder');
const chatRC = process.argv.includes('--android-chat-rc');
const WWW = testfassung || chatRC ? path.resolve(process.env.TAGCHECK_TEST_WWW) : `${HILFE.WURZEL}/app/www`;
const SAMPLES = HILFE.SAMPLES;
const PORT = chatRC ? 3941 : testfassung ? 3938 : 3917;
// TAGCHECK_SCHOTS=<ordner> legt die Bildschirmfotos dort ab
const SCHOTS = process.env.TAGCHECK_SCHOTS || path.join(S, 'app-shots');
fs.mkdirSync(SCHOTS, { recursive: true });

const bereinige = (html) => html.replace(/<script(?![^>]*astro)[\s\S]*?<\/script>/g, '').replace(/<link\b[^>]*>/g, '')
  .replace(/(<img\b[^>]*?\s)src=/g, '$1data-src=').replace(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi, 'test@example.invalid');
const anzeige = bereinige(fs.readFileSync(SAMPLES + 'anzeige1.html', 'utf8'));
const suchseite = bereinige(fs.readFileSync(SAMPLES + 'suche1.html', 'utf8'));
const verkaeuferseite = bereinige(fs.readFileSync(SAMPLES + 'verkaeufer1.html', 'utf8'));
const ID = '3582865528';
const BILDER = ['gruen-128.png', 'gelb-128.png', 'rot-128.png', 'neutral-128.png', 'icon-128.png'].map((d) => fs.readFileSync(`${WWW}/icons/${d}`).toString('base64'));

const anfragen = [];
let ideenStatus = 429;
function antworte(o) {
  const url = o.url;
  anfragen.push({ url, method: o.method, headers: o.headers, data: o.data });
  const html = (daten, ziel = url, status = 200) => ({ status, headers: { 'Content-Type': 'text/html; charset=utf-8' }, data: daten, url: ziel });
  if (url.startsWith('https://api.tagcheck.info/api.php?action=')) {
    const aktion = url.split('action=')[1];
    if (aktion === 'idee') return { status: ideenStatus, headers: { 'Content-Type': 'application/json' },
      data: { ok: ideenStatus === 200, data: { gespeichert: true } }, url };
    const daten = { check: { imageMatches: o.data?.imageHashes?.length ? [{ adId: '3500000001', sameSeller: false, distance: 4, sellerRef: 1, photos: [o.data.imageHashes[0]] }] : [], textMatches: [{ adId: '3500000002', sameSeller: false, distance: 3 }], priceMedian: null, priceCount: 0, variantPrices: [] }, market: { market: null }, sentences: { sentenceMatches: [] }, checkImages: { imageMatches: [] }, feedback: { gespeichert: true } }[aktion];
    return { status: 200, headers: { 'Content-Type': 'application/json' }, data: { ok: true, data: daten }, url };
  }
  // Neuere App-Version auf der Webseite; die fremde Download-Adresse muss die App verwerfen
  if (url === 'https://tagcheck.info/app-version.json') {
    return { status: 200, headers: { 'Content-Type': 'application/json' }, data: { versionName: '9.9.0', versionCode: 99, download: 'https://evil.example/tagcheck.apk' }, url };
  }
  if (url.startsWith('https://img.kleinanzeigen.de/')) {
    let h = 0; for (const z of url) h = (h * 31 + z.charCodeAt(0)) >>> 0;
    return { status: 200, headers: { 'Content-Type': 'image/png' }, data: BILDER[h % BILDER.length], url };
  }
  if (url === 'https://www.kleinanzeigen.de/s-anzeige/9999999999') return html('nicht da', url, 404);
  if (url === `https://www.kleinanzeigen.de/s-anzeige/${ID}`) return html(anzeige, `https://www.kleinanzeigen.de/s-anzeige/test/${ID}-227-1916`);
  if (url.startsWith('https://www.kleinanzeigen.de/s-anzeige/')) return html(anzeige);
  if (url.startsWith('https://www.kleinanzeigen.de/s-suchanfrage.html')) return html(suchseite);
  if (url.startsWith('https://www.kleinanzeigen.de/s-bestandsliste.html')) return html(verkaeuferseite);
  return html('unbekannt', url, 404);
}

// Für den isolierten Update-Test nur das Verzeichnis wechseln. Der Ursprung bleibt gleich.
let webOrdner = WWW;
const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  if (req.url === '/proxy' && req.method === 'POST') {
    let body = ''; req.on('data', (d) => { body += d; });
    req.on('end', () => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(antworte(JSON.parse(body)))); });
    return;
  }
  const datei = path.join(webOrdner, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!datei.startsWith(path.normalize(webOrdner) + path.sep) || !fs.existsSync(datei)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPEN[path.extname(datei)] || 'application/octet-stream' });
  res.end(fs.readFileSync(datei));
}).listen(PORT, '127.0.0.1');

// Ersetzt CapacitorHttp und die nativen Plugins, sobald capacitor.js geladen ist
const ERSATZ = `(() => {
  window.__geoeffnet = []; window.__teile = null; window.__zurueck = null; window.__beendet = false; window.__installer = null;
  const tagcheck = { geteilterText: async () => ({ text: null }), addListener: (n, f) => { window.__teile = f; return Promise.resolve({ remove() {} }); }, oeffne: async ({ url }) => { window.__geoeffnet.push(url); }, installer: async () => ({ paket: window.__installer ?? null }) };
  window.__ausgehend = [];
  tagcheck.teileErgebnis = async (daten) => {
    if (window.__teilenGesperrt) throw new Error('Testfehler');
    window.__ausgehend.push(daten);
  };
  const app = { getInfo: async () => window.testInfo ?? ({ version: '0.1.0', build: '2' }), addListener: (n, f) => { window.__zurueck = f; return Promise.resolve({ remove() {} }); }, exitApp: () => { window.__beendet = true; } };
  const httpErsatz = { request: async (o) => { const r = await fetch('/proxy', { method: 'POST', body: JSON.stringify(o) }); return r.json(); } };
  let echt;
  Object.defineProperty(window, 'capacitorExports', { configurable: true, get: () => echt, set: (wert) => {
    const original = wert.registerPlugin;
    wert.registerPlugin = (name, ...rest) => (name === 'TagCheck' ? tagcheck : name === 'App' ? app : original(name, ...rest));
    wert.CapacitorHttp = httpErsatz; echt = wert;
  } });
})();`;

const chrome = spawn(HILFE.chrome(), [
  '--headless=new', '--blink-settings=preferredColorScheme=1', `--user-data-dir=${path.join(S, 'chrome-app-' + Date.now())}`, '--remote-debugging-pipe',
  '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update', '--lang=de-DE',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1', 'about:blank',
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
let nummer = 0; const offen = new Map(); let puffer = ''; const fehlerListe = [];
chrome.stdio[4].on('data', (d) => {
  puffer += d.toString('utf8'); let i;
  while ((i = puffer.indexOf('\0')) >= 0) {
    const m = JSON.parse(puffer.slice(0, i)); puffer = puffer.slice(i + 1);
    if (m.id) { offen.get(m.id)?.(m); offen.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') fehlerListe.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') fehlerListe.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
  }
});
const cdp = (method, params = {}, sessionId) => new Promise((ok, nein) => {
  const id = ++nummer; const zeit = setTimeout(() => nein(new Error('Timeout ' + method)), 60000);
  offen.set(id, (m) => { clearTimeout(zeit); m.error ? nein(new Error(method + ': ' + m.error.message)) : ok(m.result); });
  chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
});
const warte = (ms) => new Promise((f) => setTimeout(f, ms));
const werte = async (s, a) => { const r = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
let n = 0; let bad = 0;
const pruefe = (name, ok, info) => { n++; if (!ok) bad++; console.log(ok ? 'ok    ' : 'FEHLER', name, ok || info === undefined ? '' : JSON.stringify(info).slice(0, 500)); };
const foto = async (s, name) => { const { data } = await cdp('Page.captureScreenshot', { captureBeyondViewport: true }, s); fs.writeFileSync(path.join(SCHOTS, name + '.png'), Buffer.from(data, 'base64')); };

(async () => {
  try {
    const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
    const { sessionId: s } = await cdp('Target.attachToTarget', { targetId, flatten: true });
    await cdp('Runtime.enable', {}, s);
    await cdp('Page.enable', {}, s);
    await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }, s);
    let ersatz = testfassung || chatRC ? ERSATZ.replace("name === 'TagCheck' ? tagcheck", "name === 'ChatBilder' ? window.ocr : name === 'TagCheck' ? tagcheck") + require('./chatbilder.cjs').bruecke : ERSATZ;
    let startKennung;
    if (chatRC) {
      ersatz = ersatz.replace('text: null', 'text: window.startAnzeige') +
        '\nwindow.ocr.anzahl=0; window.testInfo=undefined;';
      const start = await cdp('Page.addScriptToEvaluateOnNewDocument', {
        source: "window.startAnzeige='Titel\\nhttps://kleinanzeigen.de/s-anzeige/9999999999?utm_source=teilen';"
      }, s);
      startKennung = start.identifier;
    }
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: ersatz }, s);
    await cdp('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html` }, s);
    // Auf den tatsächlichen WebView-Start warten, auch bei hoher Rechnerlast.
    for (let i = 0; i < 80; i++) {
      if (await werte(s, "!!window.AnzeigenCheck?.rules && !document.getElementById('einfuehrung')?.hidden")) break;
      await warte(200);
    }

    if (chatRC) await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: startKennung }, s);
    pruefe('App-Kern bewertet verkürzte und verneinte Freunde-Zahlung', await werte(s,
      `AnzeigenCheck.rules.bewerte({ beschreibung: 'Zahlung per PayPa Freunde.' }).vertrauen === 69 &&
       !AnzeigenCheck.rules.verlangtFreundeFamilie('Nicht per PayPa Freunde zahlen.')`));
    if (testfassung) {
      const vorgaenger = process.env.TAGCHECK_TEST_ALT;
      const wechsel = vorgaenger ? alt => { webOrdner = alt ? path.resolve(vorgaenger) : WWW; } : null;
      await require('./chatbilder.cjs').pruefung({ s, cdp, werte, foto, pruefe, warte, anfragen, ID, wechsel,
        standSkript:fs.readFileSync(path.join(WWW,'teststand.js'),'utf8') });
      pruefe('keine Skriptfehler', fehlerListe.length === 0, fehlerListe);
      return;
    }
    // ---------- Einführung beim ersten Start ----------
    const intro = () => werte(s, "({ offen: !document.getElementById('einfuehrung').hidden, seite: [...document.querySelectorAll('.punkte span')].findIndex((p) => p.classList.contains('aktiv')), knopf: document.getElementById('intro-weiter').textContent, titel: [...document.querySelectorAll('.intro-seite h2')].map((h) => h.textContent), links: Math.round(document.getElementById('intro-bahn').scrollLeft / document.getElementById('intro-bahn').clientWidth) })");
    const klick = (id) => werte(s, `document.getElementById('${id}').click(); 'ok'`);
    let e = await intro();
    pruefe('Einführung: beim ersten Start offen, Seite 1', e.offen && e.seite === 0 && e.knopf === 'Weiter', e);
    pruefe('Einführung: drei Überschriften', e.titel.join('|') === 'So prüfst du eine Anzeige|So liest du das Ergebnis|Deine Daten', e.titel);
    pruefe('Einführung: Kopfzeile und Inhalt gesperrt', await werte(s, "document.querySelector('body > header').inert && document.querySelector('body > main').inert"));
    pruefe('Einführung: keine leeren Texte', await werte(s, "[...document.querySelectorAll('#einfuehrung [data-i18n]')].every((el) => el.textContent.trim() && !/^[a-z]+[A-Z]\\w+$/.test(el.textContent))"));
    await foto(s, 'intro-1');
    // Geteilter Link während des ersten Starts: wartet, nichts wird abgerufen
    if (!chatRC) await werte(s, "window.__teile({ text: 'https://www.kleinanzeigen.de/s-anzeige/9999999999' }); 'ok'");
    await warte(700);
    pruefe('Einführung: geteilter Link wartet', anfragen.filter((a) => !a.url.includes('app-version.json')).length === 0 && await werte(s, "!document.getElementById('intro-wartet').hidden"), anfragen.map((a) => a.url));
    await werte(s, 'window.__zurueck(); "ok"');
    pruefe('Einführung: Zurück auf Seite 1 beim ersten Start beendet die App', await werte(s, 'window.__beendet'));
    await werte(s, "window.__beendet = false; 'ok'");
    await klick('intro-weiter');
    await warte(900);
    e = await intro();
    pruefe('Einführung: Weiter → Seite 2', e.seite === 1 && e.links === 1, e);
    await foto(s, 'intro-2');
    pruefe('Einführung: Ampel erklärt', await werte(s, "[...document.querySelectorAll('.ampeln li')].map((l) => l.textContent.trim()).join('|') === '70–100 Unauffällig|41–69 Vorsicht|0–40 Hohes Risiko'"));
    await klick('intro-weiter');
    await warte(900);
    e = await intro();
    pruefe('Einführung: Seite 3 mit „Los geht’s“', e.seite === 2 && e.knopf === 'Los geht’s', e);
    await foto(s, 'intro-3');
    await werte(s, 'window.__zurueck(); "ok"');
    await warte(900);
    pruefe('Einführung: Zurück → Seite 2', (await intro()).seite === 1);
    // Wischen: die Bahn selbst scrollen
    await werte(s, "const b = document.getElementById('intro-bahn'); b.scrollTo({ left: 2 * b.clientWidth }); 'ok'");
    await warte(600);
    pruefe('Einführung: Wischen setzt Punkte und Knopf', (await intro()).knopf === 'Los geht’s');
    await klick('intro-weiter');
    await warte(250);
    pruefe('Freiwilliger Beitrag nach Einführung ohne Vorauswahl', await werte(s,
      `AnzeigenCheck.einstellungen.lade().then(w => !w.teilen && document.querySelector('#vergleich-dialog').open &&
        document.activeElement.id === 'vergleich-titel' && document.querySelector('#vergleich-dialog a').href === 'https://tagcheck.info/datenschutz.html' &&
        document.querySelector('#vergleich-ja').offsetHeight === document.querySelector('#vergleich-nein').offsetHeight &&
        document.querySelector('#vergleich-ja').offsetWidth === document.querySelector('#vergleich-nein').offsetWidth &&
        document.querySelector('#vergleich-ja').offsetTop > document.querySelector('#vergleich-dialog a').offsetTop)`));
    await foto(s, 'vergleich-de');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 1, mobile: true }, s);
    await warte(150);
    pruefe('Kleines Display: Erklärung scrollbar, beide Antworten vollständig sichtbar', await werte(s,
      `(() => {
        const text = document.querySelector('#vergleich-text');
        const dialog = document.querySelector('#vergleich-dialog');
        return text.scrollHeight > text.clientHeight && text.scrollWidth <= text.clientWidth &&
          dialog.scrollHeight <= dialog.clientHeight && document.querySelector('#vergleich-nein').getBoundingClientRect().bottom <= innerHeight;
      })()`));
    await foto(s, 'vergleich-klein');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }, s);
    await klick('vergleich-ja');
    await warte(1200);
    pruefe('Einführung: geschlossen, wartender Link geprüft', !(await intro()).offen && anfragen.some((a) => a.url.endsWith('/s-anzeige/9999999999')), anfragen.map((a) => a.url));
    pruefe('Einführung: gemerkt, Inhalt wieder bedienbar', await werte(s, "AnzeigenCheck.speicher.get('einfuehrungGesehen').then((w) => w.einfuehrungGesehen === true && !document.querySelector('body > main').inert)"));
    pruefe('Erste Installation: kein „Was ist neu“, Version gemerkt', await werte(s, "AnzeigenCheck.speicher.get('neuGesehen').then((w) => document.getElementById('neu-fenster').hidden && w.neuGesehen === AnzeigenCheck.appFassung.version)"));
    await werte(s, "document.getElementById('neue-pruefung').click(); 'ok'");

    pruefe('Neue Prüfung öffnet direkt die Eingabe', await werte(s, "document.activeElement.id === 'link' && !document.querySelector('#eingabe').hidden"));
    await klick('zu-anzeige');
    // ---------- Beta-Kennzeichnung ----------
    const koFi = 'https://ko-fi.com/tagcheck';
    const sichtbareUnterstuetzung = () => werte(s,
      "[...document.links].filter(a => a.hostname === 'ko-fi.com' && a.offsetWidth).map(a => a.textContent)");
    const hinweis = await werte(s, `(() => {
      const a = document.querySelector('#ansicht-start > :last-child');
      const stil = getComputedStyle(a);
      return {
        href: a.href, text: a.textContent, unten: a.getBoundingClientRect().top >= document.querySelector('#linkform').getBoundingClientRect().bottom,
        dezent: !a.closest('.karte, dialog') && stil.position === 'static' && stil.animationName === 'none' &&
          parseFloat(stil.fontSize) < parseFloat(getComputedStyle(document.body).fontSize),
        ohneAbruf: !performance.getEntriesByType('resource').some(e => e.name.includes('ko-fi.com'))
      };
    })()`);
    pruefe('Unterstützung: genau ein dezenter Hinweis unter den Hauptfunktionen', hinweis.href === koFi &&
      hinweis.text.includes('TagCheck ist kostenlos.') && hinweis.text.includes('wenn du möchtest') &&
      hinweis.unten && hinweis.dezent && (await sichtbareUnterstuetzung()).length === 1, hinweis);
    pruefe('Unterstützung: kein automatisches Öffnen oder Laden', hinweis.ohneAbruf &&
      !(await werte(s, 'window.__geoeffnet')).includes(koFi) && !anfragen.some(a => a.url.includes('ko-fi.com')));
    await werte(s, "document.querySelector('.projekt-hinweis').click(); 'ok'");
    pruefe('Unterstützung: nur nach Antippen einmal extern über das Plugin', await werte(s, "location.pathname === '/index.html'") &&
      (await werte(s, 'window.__geoeffnet')).filter(url => url === koFi).length === 1);
    pruefe('Kein allgemeines Beta', await werte(s, "!document.querySelector('#beta-schild,.beta-hinweis') && !document.querySelector('.kopf-zeile').innerText.includes('Beta')"));
    for (const breite of [320, 360, 390]) {
      await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 740, deviceScaleFactor: 2, mobile: true }, s);
      await warte(200);
      const kopf = await werte(s, "(() => { const k = document.querySelector('.kopfleiste'); return { breit: k.scrollWidth, platz: k.clientWidth, hoch: k.getBoundingClientRect().height, rechts: document.getElementById('zu-einstellungen').getBoundingClientRect().right, seite: document.documentElement.scrollWidth }; })()");
      pruefe(`Kopfzeile passt bei ${breite} px`, kopf.breit <= kopf.platz && kopf.hoch < 70 && kopf.rechts <= breite && kopf.seite <= breite, kopf);
      pruefe(`Unterstützung: lesbar und ohne Überlauf bei ${breite} px`, await werte(s,
        "(() => { const a = document.querySelector('.projekt-hinweis'); return a.offsetHeight >= 44 && a.scrollWidth <= a.clientWidth && a.getBoundingClientRect().right <= innerWidth; })()"));
      await foto(s, `kopf-${breite}`);
      pruefe('Vier sichtbare Menüpunkte bei ' + breite, await werte(s,
        "[...document.querySelectorAll('.start-aktion')].filter(k => k.innerText && k.offsetHeight >= 48 && k.scrollWidth <= k.clientWidth).length === 4"));
    }
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 2, mobile: true }, s);
    await werte(s, "document.getElementById('zu-anzeige').focus()");
    for (const type of ['keyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: type === 'keyDown' ? '\r' : '' }, s);
    pruefe('Tastatur öffnet die Anzeigenprüfung und setzt den Fokus', await werte(s,
      "document.activeElement.id === 'link' && document.querySelector('#zu-anzeige').getAttribute('aria-expanded') === 'true'"));
    await klick('zu-link');
    pruefe('Linkprüfung öffnet separat ohne Überlauf', await werte(s,
      "document.activeElement.id === 'chatlink' && document.querySelector('#eingabe').hidden && document.documentElement.scrollWidth <= innerWidth"));
    await klick('zu-link');
    await klick('hilfe');
    await warte(300);
    pruefe('Einführung klein (320×568): Knopf sichtbar, kein Querscrollen', await werte(s, "(() => { const r = document.getElementById('intro-weiter').getBoundingClientRect(); const seite = document.querySelector('.intro-seite'); return r.bottom <= window.innerHeight && seite.scrollWidth <= seite.clientWidth; })()"));
    await foto(s, 'intro-klein');
    await klick('intro-ueberspringen');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }, s);
    await werte(s, "window.__geoeffnet.length = 0; 'ok'");
    // ---------- Update-Hinweis ----------
    const update = anfragen.filter((a) => a.url === 'https://tagcheck.info/app-version.json');
    pruefe('Update: Versionsdatei einmal abgefragt', update.length === 1, update.length);
    pruefe('Update: Hinweis mit neuer Version', await werte(s, "!document.getElementById('update-hinweis').hidden && document.getElementById('update-text').textContent === 'Update verfügbar: Version 9.9.0.'"),
      await werte(s, "document.getElementById('update-hinweis').textContent"));
    pruefe('Update: fremde Download-Adresse verworfen', await werte(s, "document.getElementById('update-link').getAttribute('href')") === 'https://github.com/schmutzskuz/anzeigen-check/releases/latest');
    await werte(s, "document.getElementById('update-link').click(); 'ok'");
    await warte(200);
    pruefe('Update: Link öffnet sich außerhalb', (await werte(s, 'window.__geoeffnet')).includes('https://github.com/schmutzskuz/anzeigen-check/releases/latest'));
    await foto(s, 'update-hinweis');
    // Zurück in die App: innerhalb einer Stunde kein neuer Abruf
    const updateAbrufe = () => anfragen.filter((a) => a.url === 'https://tagcheck.info/app-version.json').length;
    const zurueckInApp = () => werte(s, "document.dispatchEvent(new Event('visibilitychange')); 'ok'");
    await zurueckInApp();
    await warte(400);
    pruefe('Update: beim Zurückkehren innerhalb einer Stunde kein neuer Abruf', updateAbrufe() === 1, updateAbrufe());
    pruefe('Update: Abruf ohne Zwischenspeicher', anfragen.find((a) => a.url === 'https://tagcheck.info/app-version.json')?.headers['Cache-Control'] === 'no-cache');
    // Gemerkter alter Stand (wie bei 1.1.1: "keine neuere Version"), älter als eine Stunde: neu abrufen
    await werte(s, "document.getElementById('update-hinweis').hidden = true; AnzeigenCheck.speicher.set({ updatePruefung: { zeit: Date.now() - 2 * 3600 * 1000, versionName: '0.1.0', versionCode: 2, download: 'https://github.com/schmutzskuz/anzeigen-check/releases/latest' } }).then(() => 'ok')");
    await zurueckInApp();
    await warte(800);
    pruefe('Update: veralteter Stand wird beim Zurückkehren neu abgerufen', updateAbrufe() === 2 && await werte(s, "!document.getElementById('update-hinweis').hidden"), updateAbrufe());
    await werte(s, "AnzeigenCheck.speicher.set({updatePruefung: {zeit: Date.now(), versionName: '9.9.0', versionCode: 99, download: 'https://example.invalid/alt.apk'}})");
    await zurueckInApp();
    await warte(400);
    pruefe('Update: auch beim Lesen aus dem Speicher nur das eigene Release', await werte(s,
      "document.getElementById('update-link').href === 'https://github.com/schmutzskuz/anzeigen-check/releases/latest'"));
    // Installation aus dem Play Store (com.android.vending): kein Hinweis, kein Abruf der Versionsdatei;
    // andere Installer (Browser/Dateimanager) und "unbekannt" bleiben wie bisher
    await werte(s, "window.__installer = 'com.android.vending'; document.getElementById('update-hinweis').hidden = false; AnzeigenCheck.speicher.set({ updatePruefung: { zeit: Date.now() - 2 * 3600 * 1000, versionName: '9.9.0', versionCode: 99, download: 'https://github.com/schmutzskuz/anzeigen-check/releases/latest' } }).then(() => 'ok')");
    const vorPlay = updateAbrufe();
    await zurueckInApp();
    await warte(800);
    pruefe('Update aus Play Store: Hinweis ausgeblendet, kein Abruf der Versionsdatei', await werte(s, "document.getElementById('update-hinweis').hidden") && updateAbrufe() === vorPlay, [updateAbrufe(), vorPlay]);
    await werte(s, "window.__installer = 'com.android.chrome'; 'ok'");
    await zurueckInApp();
    await warte(800);
    pruefe('Update bei anderem Installer (Browser): Hinweis wie bisher', await werte(s, "!document.getElementById('update-hinweis').hidden") && updateAbrufe() === vorPlay + 1, [updateAbrufe(), vorPlay]);
    await werte(s, "window.__installer = null; document.getElementById('update-hinweis').hidden = true; 'ok'");
    await zurueckInApp();
    await warte(800);
    pruefe('Update ohne Installer (APK von Hand): Hinweis wie bisher', await werte(s, "!document.getElementById('update-hinweis').hidden"));
    await werte(s, "window.__geoeffnet.length = 0; 'ok'");
    anfragen.length = 0;

    pruefe('Start: deutsch übersetzt', await werte(s, "document.querySelector('#ansicht-start button.haupt').textContent") === 'Anzeige prüfen');
    pruefe('Start: Versionszeile', await werte(s, "document.getElementById('version').textContent") === 'TagCheck-App Version 0.1.0');
    pruefe('Start: Teilen-Listener angemeldet', await werte(s, 'typeof window.__teile') === 'function');
    await foto(s, '1-start');
    const ideen = () => anfragen.filter(a => a.url.endsWith('action=idee'));
    pruefe('Ideen: freiwillig und vier Kategorien', await werte(s, `!document.querySelector('#ideen').open &&
      [...document.querySelectorAll('#ideen-art option')].map(o => o.value).join() === 'idee,design,technik,sonstiges' &&
      document.querySelector('#ideen-text').maxLength === 1000`));
    await werte(s, "document.querySelector('#ideen summary').click(); document.querySelector('#ideen .haupt').click()");
    pruefe('Ideen: leer bleibt lokal', !ideen().length && await werte(s, "document.activeElement.id === 'ideen-text'"));
    await werte(s, "document.querySelector('#ideen-art').value = 'design'; document.querySelector('#ideen-text').value = ' Farbe\\nKontrast '; document.querySelector('#ideen .haupt').click()");
    await warte(600);
    pruefe('Ideen: bei Tageslimit Eingabe behalten', await werte(s, "document.querySelector('#ideen [role=status]').dataset.i18n === 'ideenLimit' && document.querySelector('#ideen-text').value.includes('Farbe')"));
    await foto(s, 'ideen');
    ideenStatus = 200;
    await werte(s, "document.querySelector('#ideen .haupt').click()");
    await warte(600);
    pruefe('Ideen: nur Kategorie und eigener Text', ideen().length === 2 && ideen().every(a => a.method === 'POST' &&
      JSON.stringify(a.data) === JSON.stringify({ kategorie: 'design', nachricht: 'Farbe\nKontrast' })), ideen());
    pruefe('Ideen: Dank und geleerte Eingabe', await werte(s, "document.querySelector('#ideen [role=status]').dataset.i18n === 'ideenDanke' && !document.querySelector('#ideen-text').value"));
    await werte(s, "document.querySelector('#ideen summary').click(); window.scrollTo(0,0)");

    // Ungültige Eingabe
    await werte(s, "document.getElementById('link').value = 'irgendwas ohne Adresse'; document.querySelector('#eingabe button').click(); 'ok'");
    await warte(300);
    pruefe('Ungültige Eingabe: Meldung', await werte(s, "!document.getElementById('eingabe-fehler').hidden && document.getElementById('eingabe-fehler').textContent.startsWith('Keine Kleinanzeigen-Anzeige')"));

    // ---------- Link-Prüfung (core/linkpruefung.js): nichts wird abgerufen, Adresse nur als Text ----------
    const linkLage = () => werte(s, "({ sichtbar: !document.getElementById('ansicht-link').hidden, stufe: document.body.dataset.stufe, kopf: document.querySelector('#ergebnis-kopf .ac-urteil')?.textContent, karten: [...document.querySelectorAll('#link-ergebnis .link-karte')].map((k) => k.querySelector('.link-stufe').textContent), host: [...document.querySelectorAll('#link-ergebnis .link-host')].map((h) => h.textContent), links: document.querySelectorAll('#link-ergebnis a').length, kopfFarbe: getComputedStyle(document.querySelector('#ergebnis-kopf .ac-kopf')).backgroundColor, fuss: document.getElementById('fussleiste').hidden })");
    const vorLink = anfragen.length;
    const teileErgebnis = (bereich) => werte(s, "document.querySelector('#" + bereich + " .teilaktion button').click(); 'ok'");
    pruefe('Teilen: kein altes Ergebnis nach Ladefehler', await werte(s, "!document.querySelector('#anzeige-teilen button')"));
    const vorExtern = await werte(s, 'window.__geoeffnet.length');
    if (chatRC) {
      const check = async (name, ausdruck) => pruefe(name, await werte(s, ausdruck));
      await check('Chat-Beta nur am Einstieg', "document.querySelector('#zu-chat:enabled strong').innerText === 'Chat prüfen · Beta' && !document.querySelector('#ocr-diagnose,#teststand,[data-test-web]') && !AnzeigenCheck.testWeb");
      await werte(s, "window.__teile({text:'Testmarker Nur Vorkasse!'});true");
      await check('Text öffnet keinen Chat', "document.querySelector('#ansicht-chat').hidden && !document.querySelector('#chat-text').value");
      await klick('zu-chat');
      await check('Bewusste Auswahl mit lokalem Import und Lesehinweis',
        "!document.querySelector('#ansicht-chat').hidden && document.querySelector('.ocr-titel').innerText==='Screenshot-Erkennung · Beta' && !!document.querySelector('[data-i18n=ocrLesegrenzen]')");
      await foto(s, 'chat-beta');
      await werte(s, `document.querySelector('#chat-text').value='Bitte schicke deine Kreditkartendaten und PIN.';
        document.querySelector('#chat-start').click();true`);
      await check('Manuelle Analyse mit Ergebnis', "!!document.querySelector('#chat-ergebnis strong')?.offsetWidth");
      await klick('chat-neu');
      await werte(s,`const blase=(text,y,ich)=>({...zeile(text,y),links:ich ? .55 : .15,rechts:ich ? .94 : .63,
        blase:{farbe:ich?'gruen':'grau',links:ich ? .51 : .13,rechts:ich ? .97 : .66,oben:y-.02,unten:y+.07,sicherheit:100}});
        ocr.wahl={originale:[1,2],seiten:[[blase('Wir können die Kauffunktion nutzen.',.4,true)],[blase('Habe ich nicht eingerichtet.',.72,false)]]};
        document.querySelector('[data-i18n=ocrWahl]').click();true`);
      await warte(180);
      await check('Zwei Bilder mit zwei zugeordneten Sprechern', "document.querySelectorAll('.ocr-blase').length===2 && !document.querySelector('[data-i18n=ocrVonOffen]')");
      await werte(s,"document.querySelector('.ocr-layout input').click();document.querySelector('[data-i18n=ocrAnalyse]').click();true");
      await check('Zahlungshinweis ohne Testdiagnose', "document.querySelector('#chat-ergebnis strong').innerText==='Zahlungsweise klären' && !document.querySelector('#ocr-diagnose,#teststand')");
      await foto(s, 'zahlung-beta');
      await werte(s,"window.__zurueck();true");
    } else {
      pruefe('Start: Chat gesperrt', await werte(s, "document.querySelector('#zu-chat:disabled strong').innerText === 'Chat prüfen · In Arbeit'"));
      await werte(s, "document.querySelector('#zu-chat').dispatchEvent(new MouseEvent('click')); location.hash='ansicht-chat'; window.__teile({ text: 'Testmarker Nur Vorkasse!' }); 'ok'");
      pruefe('Keine Chatansicht über Teilen, Fragment oder Klick', await werte(s,
        "!document.querySelector('#ansicht-start').hidden && document.querySelector('#ansicht-chat').hidden && !AnzeigenCheck.chatansicht && !AnzeigenCheck.chatpruefung && !document.querySelector('#chat-text,#chat-start,#ocr-diagnose,#chat-import,#teststand,[data-test-web],script[src*=teststand]') && !AnzeigenCheck.testWeb"));
    }
    pruefe('Keine Weitergabe oder Speicherung', await werte(s, "AnzeigenCheck.speicher.get(null).then(w => !JSON.stringify(w).includes('Testmarker') && !document.body.textContent.includes('Testmarker') && !window.__ausgehend.length)"));
    await werte(s, "window.__teile({ text: 'https://bit.ly/beispiel' }); 'ok'");
    pruefe('Teilen: einzelner Kurzlink nur in der Linkansicht', (await linkLage()).stufe === 'gelb');
    pruefe('Chat: kein externer Aufruf', anfragen.length === vorLink && await werte(s, 'window.__geoeffnet.length') === vorExtern);
    await klick('link-neu');
    await werte(s, "document.getElementById('link').value = 'https://example.com/irgendwas'; document.querySelector('#eingabe button').click(); 'ok'");
    await warte(300);
    let lk = await linkLage();
    pruefe('Fremde Adresse im Anzeigen-Feld: Link-Prüfung grau', lk.sichtbar && lk.stufe === 'grau' && lk.kopf === 'Keine Kleinanzeigen-Seite' && lk.host.join() === 'example.com' && lk.links === 0 && lk.fuss, lk);
    await werte(s, "window.__zurueck(); 'ok'");
    await warte(200);
    pruefe('Link-Prüfung: Zurück zum Start, Kopf neutral', await werte(s, "!document.getElementById('ansicht-start').hidden && !document.body.dataset.stufe && getComputedStyle(document.querySelector('.kopfleiste')).backgroundColor === 'rgb(247, 249, 248)'"));
    await werte(s, "document.getElementById('chatlink').value = 'Zahlung erhalten! Hier bestätigen: https://kleinanzeigen.de.zahlung-sicher.example/confirm?id=5'; document.querySelector('#linkform button').click(); 'ok'");
    await warte(300);
    lk = await linkLage();
    pruefe('Chat-Link gefälscht: rot, Host hervorgehoben, kein anklickbarer Link', lk.sichtbar && lk.stufe === 'rot' && lk.kopf === 'Nachgemachte Adresse' && lk.kopfFarbe === 'rgb(255, 240, 237)' && lk.host.join() === 'kleinanzeigen.de.zahlung-sicher.example' && lk.links === 0, lk);
    pruefe('Chat-Link gefälscht: Warnung', /gibt sich als Kleinanzeigen aus/.test(await werte(s, "document.querySelector('#link-ergebnis .link-warnung')?.textContent || ''")));
    await foto(s, 'link-rot');
    await werte(s, "window.__teile({ text: 'Deine Anzeige: https://www.kleinanzeigen.de/s-vorschau.html und https://bit.ly/3abc' }); 'ok'");
    pruefe('Teilen: Text mit Links bleibt lokal', await werte(s, "document.querySelector('#ansicht-chat').hidden && !document.querySelector('#ansicht-link').hidden") && anfragen.length === vorLink);
    await warte(300);
    lk = await linkLage();
    pruefe('Geteilter Text mit zwei Adressen: je eine Karte, schlimmste zählt', lk.sichtbar && lk.stufe === 'gelb' && lk.karten.join('|') === 'Echte Kleinanzeigen-Adresse|Kurzlink – Ziel unbekannt', lk);
    await werte(s, "document.getElementById('link-neu').click(); document.getElementById('chatlink').value = 'https://m.kleinanzeigen.de/s-anzeigen/meins'; document.querySelector('#linkform button').click(); 'ok'");
    await warte(300);
    lk = await linkLage();
    pruefe('Echte Kleinanzeigen-Adresse: grün mit Hinweis zu Kartendaten', lk.stufe === 'gruen' && lk.kopf === 'Echte Kleinanzeigen-Adresse' && /nie Kartendaten/.test(await werte(s, "document.querySelector('#link-ergebnis .link-text').textContent")), lk);
    await foto(s, 'link-gruen');
    await werte(s, "document.getElementById('chatlink').value = 'ohne Link'; document.getElementById('link-neu').click(); document.getElementById('chatlink').value = 'nur Text'; document.querySelector('#linkform button').click(); 'ok'");
    await warte(200);
    pruefe('Link-Prüfung ohne Adresse: Hinweis', await werte(s, "!document.getElementById('link-fehler').hidden && document.getElementById('ansicht-link').hidden"));
    pruefe('Link-Prüfung: keine Abrufe', anfragen.length === vorLink, anfragen.slice(vorLink).map((a) => a.url));
    await werte(s, "document.getElementById('chatlink').value = ''; document.getElementById('link-fehler').hidden = true; 'ok'");

    // Teilen aus der Kleinanzeigen-App
    await werte(s, `window.__teile({ text: 'Schau dir das an: https://www.kleinanzeigen.de/s-anzeige/test/${ID}-227-1916?utm_source=sharesheet&utm_medium=social' }); 'ok'`);
    pruefe('Teilen: eingebettete Anzeige ohne Umweg, nur bereinigte URL', await werte(s,
      "document.querySelector('#ansicht-chat').hidden && !document.querySelector('#ansicht-ergebnis').hidden"));
    await warte(800);
    pruefe('Abruf enthält weder Betreff noch Tracking', anfragen.slice(vorLink).some(a => a.url === 'https://www.kleinanzeigen.de/s-anzeige/test/' + ID + '-227-1916') &&
      !JSON.stringify(anfragen.slice(vorLink)).includes('utm_source=sharesheet'));
    pruefe('Geteilt: Ergebnis sichtbar', await werte(s, "!document.getElementById('ansicht-ergebnis').hidden && !!document.querySelector('#ergebnis #ac-panel')"));
    pruefe('Geteilt: Score und Titel im Kopf', await werte(s, "/^\\d+$/.test(document.querySelector('#ergebnis-kopf .ac-zahl').textContent) && document.querySelector('#ergebnis-kopf .ac-titel').textContent.length > 3 && !document.querySelector('#ac-panel .ac-zahl')"));
    pruefe('Bildersuche-Buttons', await werte(s, "document.querySelectorAll('#bilder .ac-knoepfe a').length >= 3"));
    const kopfFarbe = await werte(s, "({ stufe: document.body.dataset.stufe, farbe: getComputedStyle(document.querySelector('#ergebnis-kopf .ac-kopf')).backgroundColor, schrift: getComputedStyle(document.querySelector('#ergebnis-kopf .ac-urteil')).color, zahl: parseFloat(getComputedStyle(document.querySelector('#ergebnis-kopf .ac-zahl')).fontSize), fest: getComputedStyle(document.querySelector('.kopfleiste')).position })");
    pruefe('Kopf in Stufenfarbe, kontrastierende Schrift, Score 48 px, fest oben', ['rot', 'gelb', 'gruen'].includes(kopfFarbe.stufe) && { rot: 'rgb(255, 240, 237)', gelb: 'rgb(255, 245, 217)', gruen: 'rgb(233, 246, 238)' }[kopfFarbe.stufe] === kopfFarbe.farbe && kopfFarbe.schrift === { rot: 'rgb(162, 56, 50)', gelb: 'rgb(131, 86, 0)', gruen: 'rgb(18, 104, 64)' }[kopfFarbe.stufe] && kopfFarbe.zahl === 48 && kopfFarbe.fest === 'sticky', kopfFarbe);
    // "Zur Anzeige": fest in der Fußleiste, öffnet außerhalb der App
    const zur = await werte(s, "(() => { const k = document.getElementById('anzeige-oeffnen'); const r = k.getBoundingClientRect(); return { sichtbar: !document.getElementById('fussleiste').hidden && r.height === 52, text: k.textContent.replace(/\\s+/g, ' ').trim(), unten: Math.abs(window.innerHeight - r.bottom) < 30, fest: getComputedStyle(document.getElementById('fussleiste')).position === 'fixed' }; })()");
    pruefe('Zur Anzeige: Knopf 52 px fest unten in der Fußleiste', zur.sichtbar && zur.text === 'Zur Anzeige ↗' && zur.unten && zur.fest, zur);
    await werte(s, "window.__geoeffnet.length = 0; document.getElementById('anzeige-oeffnen').click(); 'ok'");
    await warte(100);
    pruefe('Zur Anzeige: öffnet die Anzeige extern (Plugin)', JSON.stringify(await werte(s, 'window.__geoeffnet')) === JSON.stringify([`https://www.kleinanzeigen.de/s-anzeige/test/${ID}-227-1916`]) && (await werte(s, 'location.pathname')) === '/index.html', await werte(s, 'window.__geoeffnet'));
    await werte(s, "window.__geoeffnet.length = 0; 'ok'");
    await warte(7000);
    const vorTeilen = anfragen.length;
    pruefe('Teilen: Anzeigenknopf sichtbar und gut bedienbar', await werte(s, "document.querySelector('#anzeige-teilen button').offsetHeight >= 44 && document.querySelector('#anzeige-teilen button').textContent === 'Ergebnis teilen' && window.__ausgehend.length === 0"));
    pruefe('Teilen: gleich hohe Aktionen ohne Überlauf', await werte(s, "document.querySelector('#anzeige-teilen button').offsetHeight === document.querySelector('#neue-pruefung').offsetHeight && document.documentElement.scrollWidth <= window.innerWidth"));
    await teileErgebnis('anzeige-teilen');
    pruefe('Teilen: tatsächlicher Score ohne Titel oder Anzeigen-ID', await werte(s, "(() => { const t = window.__ausgehend[0].text; return t.includes(document.querySelector('#ergebnis-kopf .ac-zahl').textContent + '/100') && t.includes('https://tagcheck.info/') && !t.includes(document.querySelector('#ergebnis-kopf .ac-titel').textContent) && !t.includes('3582865528') && !t.includes('img.kleinanzeigen'); })()"));
    await werte(s, "window.__teilenGesperrt = true");
    await teileErgebnis('anzeige-teilen');
    pruefe('Teilen: bei Fehler nur Kurztext zum manuellen Kopieren', await werte(s,
      "document.querySelector('#anzeige-teilen textarea:read-only')?.value === window.__ausgehend[0].text && window.__ausgehend.length === 1"));
    await werte(s, "window.__teilenGesperrt = false");
    await teileErgebnis('anzeige-teilen');
    pruefe('Teilen: nach erfolgreichem Versuch kein Kopierfeld', await werte(s, "!document.querySelector('#anzeige-teilen textarea')"));
    pruefe('Teilen: kein neuer Abruf', anfragen.length === vorTeilen);
    const nachAbgleich = await werte(s, "({ abgleich: document.querySelector('.ac-abgleich p')?.textContent, kurz: [...document.querySelectorAll('#ac-panel .ac-zeilen summary')].map((e) => e.textContent) })");
    pruefe('Datenbank-Abgleich fertig', /Datenbank/.test(nachAbgleich.abgleich || '') && !/läuft/.test(nachAbgleich.abgleich || ''), nachAbgleich);
    const suchAnfragen = anfragen.filter((a) => a.url.includes('s-suchanfrage.html'));
    pruefe('Preisvergleich automatisch gesucht (genau 1 Abruf)', suchAnfragen.length === 1, anfragen.map((a) => a.url));
    pruefe('Zeilen: Preisvergleich, weitere Anzeigen, Datenbank', nachAbgleich.kurz.length === 3 && /^Preisvergleich/.test(nachAbgleich.kurz[0]) && /^Weitere Anzeigen/.test(nachAbgleich.kurz[1]) && /^Datenbank/.test(nachAbgleich.kurz[2]), nachAbgleich);
    const tipps = await werte(s, "({ ueber: document.querySelector('#ac-panel .ac-tipps-abschnitt h3')?.textContent, zahl: document.querySelectorAll('#ac-panel .ac-tipps li').length, nachDetails: document.querySelector('#ac-panel .ac-zeilen')?.nextElementSibling?.classList.contains('ac-tipps-abschnitt'), ampel: document.body.dataset.stufe })");
    pruefe('„Was jetzt?“ direkt unter den Details (nur gelb/rot)', tipps.ampel === 'gruen' ? !tipps.ueber : tipps.ueber === 'Was jetzt?' && tipps.zahl >= 1 && tipps.zahl <= 3 && tipps.nachDetails, tipps);
    await foto(s, '2-ergebnis');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 420, deviceScaleFactor: 2, mobile: true }, s);
    pruefe('Langer Titel und lange Gründe in kleinem Fenster vollständig erreichbar', await werte(s, `(() => {
      const titel = document.querySelector('.ergebnis-kopf .ac-titel'), original = titel.textContent;
      const grund = document.querySelector('#ac-panel .ac-grund'), probe = document.createTextNode('Beispiel'.repeat(50));
      titel.textContent = probe.data;
      grund.append(probe);
      titel.scrollTop = titel.scrollHeight;
      const ok = titel.scrollTop > 0 && titel.scrollWidth <= titel.clientWidth && grund.scrollWidth <= grund.clientWidth
        && document.documentElement.scrollWidth <= innerWidth && getComputedStyle(document.querySelector('.kopfleiste')).position === 'static';
      titel.textContent = original;
      probe.remove();
      return ok;
    })()`));
    await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }, s);

    // Gegen-Anzeigen: Link „andere Anzeige ansehen“ bei gleichem Foto und Text, öffnet außerhalb der App
    // Im Test findet auch die Suche das Foto bei weiteren Anzeigen: Herstellerfoto mit mehreren Gegen-Anzeigen
    const grundLinks = await werte(s, "[...document.querySelectorAll('#ac-panel .ac-gruende li')].filter((li) => li.querySelector('.ac-grund-link')).map((li) => ({ grund: li.querySelector('.ac-grund').firstChild.textContent, links: [...li.querySelectorAll('.ac-grund-link')].map((a) => [a.textContent, a.href]), kopf: li.querySelector('.ac-grund-links').firstChild.textContent }))");
    const textGrund = grundLinks.find((g) => /Beschreibungstext/.test(g.grund));
    const fotoGrund = grundLinks.find((g) => /Herstellerfoto/.test(g.grund));
    pruefe('Gleicher Text: ein Link „andere Anzeige ansehen“', JSON.stringify(textGrund?.links) === JSON.stringify([['andere Anzeige ansehen', 'https://www.kleinanzeigen.de/s-anzeige/3500000002']]), textGrund);
    pruefe('Mehrere Gegen-Anzeigen: „andere Anzeigen ansehen: 1 · 2 · 3“', fotoGrund?.links.length === 3 && fotoGrund.links.map(([text]) => text).join() === '1,2,3' && fotoGrund.kopf === 'andere Anzeigen ansehen:' && fotoGrund.links.every(([, href]) => /^https:[/][/]www[.]kleinanzeigen[.]de[/]s-anzeige[/][0-9]{6,20}$/.test(href)) && fotoGrund.links.some(([, href]) => href.endsWith('/3500000001')), fotoGrund);
    await werte(s, "window.__geoeffnet.length = 0; document.querySelector('#ac-panel .ac-grund-link').click(); 'ok'");
    await warte(200);
    pruefe('Link zur Gegen-Anzeige öffnet extern (Plugin), nicht in der App', JSON.stringify(await werte(s, 'window.__geoeffnet')) === JSON.stringify(['https://www.kleinanzeigen.de/s-anzeige/3500000002']) && (await werte(s, 'location.pathname')) === '/index.html' && !!(await werte(s, "document.querySelector('#ac-panel')")), await werte(s, 'window.__geoeffnet'));
    await werte(s, "window.__geoeffnet.length = 0; 'ok'");
    await foto(s, 'gruende-mit-links');

    const ka = anfragen.filter((a) => a.url.startsWith('https://www.kleinanzeigen.de/'));
    pruefe('Kleinanzeigen: Desktop-Kennung, keine Cookies', ka.every((a) => /X11; Linux x86_64/.test(a.headers['User-Agent']) && !a.headers.Cookie), ka.map((a) => a.headers));
    const server = anfragen.filter((a) => a.url.startsWith('https://api.tagcheck.info/'));
    pruefe('Server: Origin der App', server.length >= 2 && server.every((a) => a.headers.Origin === 'android-app://info.tagcheck.app'), server.map((a) => [a.url, a.headers.Origin]));
    const check = server.find((a) => a.url.endsWith('action=check'));
    pruefe('Server: check mit Zustimmung ohne Klartext', check && check.data.share === true && Object.keys(check.data).sort().join() === 'adId,category,descHash,excludeWords,imageHashes,platform,plz2,priceCents,sellerHash,share,titleHash,titleWords,variantWords' && check.data.imageHashes.length > 0, check?.data);
    pruefe('Server: keine Beschreibung im Klartext', !JSON.stringify(server.map((a) => a.data)).includes('funktionsf'));
    const bilder = anfragen.filter((a) => a.url.startsWith('https://img.kleinanzeigen.de/'));
    pruefe('Fotos ohne doppelte Abrufe', new Set(bilder.map((a) => a.url)).size === bilder.length, bilder.length);

    // ---------- Abschnitte starten zugeklappt ----------
    const offeneAbschnitte = () => werte(s, "[...document.querySelectorAll('#ac-panel .ac-klapp')].map((d) => d.open)");
    pruefe('Abschnitte starten zugeklappt', JSON.stringify(await offeneAbschnitte()) === '[false,false,false]', await offeneAbschnitte());

    // ---------- Rückmeldung "Passt" / "Falsch bewertet" ----------
    const melden = () => werte(s, "(() => { const teile = [document.querySelector('#ac-panel .ac-melde-zeile'), document.querySelector('#ac-panel .ac-melden')].filter(Boolean); if (!teile.length) return null; const hinweis = document.querySelector('#ac-panel .ac-melde-hinweis')?.textContent ?? ''; return { text: teile.map((a) => a.textContent).join(''), hinweis, knoepfe: teile.flatMap((a) => [...a.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') || b.textContent)), formular: teile.some((a) => !!a.querySelector('textarea')), fehler: teile.map((a) => a.querySelector('[role=alert]:not([hidden])')?.textContent).find(Boolean) ?? null }; })()");
    const knopf = (auswahl) => werte(s, `document.querySelector('#ac-panel .ac-melde-zeile ${auswahl}, #ac-panel .ac-melden ${auswahl}').click(); 'ok'`);
    let mz = await melden();
    pruefe('Melden: Frage, zwei Knöpfe und Hinweis', mz && mz.knoepfe.join('|') === 'Passt|Falsch bewertet' && mz.text === 'Stimmt die Einschätzung?' && mz.hinweis === 'Die Anzeigedaten werden zur Prüfung mitgesendet.', mz);
    const lage = await werte(s, "(() => { const f = (x) => document.querySelector('#ac-panel ' + x); window.scrollTo(0, 0); const r = f('.ac-melde-passt').getBoundingClientRect(); return { imInhalt: !!f('.ac-inhalt > .ac-melde-zeile:first-child') && !document.querySelector('#ergebnis-kopf .ac-melde-zeile') && r.top >= document.querySelector('.kopfleiste').getBoundingClientRect().bottom, groesse: [r.width, r.height], radius: getComputedStyle(f('.ac-melde-passt')).borderRadius, hinter: getComputedStyle(f('.ac-melde-passt')).backgroundColor, passt: getComputedStyle(f('.ac-melde-passt')).color, falsch: getComputedStyle(f('.ac-melde-falsch')).color, svg: !!f('.ac-melde-passt svg') && f('.ac-melde-passt').textContent === '', unten: f('.ac-melde-falsch').getBoundingClientRect().bottom, hoehe: document.querySelector('#fussleiste').getBoundingClientRect().top }; })()");
    pruefe('Melden: Zeile im Inhalt, weiße Symbolknöpfe 44 × 44', lage.imInhalt && lage.groesse.join() === '44,44' && lage.radius === '10px' && lage.hinter === 'rgb(255, 255, 255)' && lage.svg, lage);
    pruefe('Melden: Haken grün, X rot', lage.passt === 'rgb(47, 122, 82)' && lage.falsch === 'rgb(165, 72, 63)', lage);
    pruefe('Melden: ohne Scrollen direkt unter dem Score sichtbar', lage.unten < lage.hoehe, lage);
    pruefe('Melden: Update bleibt sichtbar, aber unter den Ergebnissen', await werte(s, `(() => {
      const hinweis = document.querySelector('#update-hinweis');
      const frage = document.querySelector('#ac-panel .ac-melde-zeile');
      return hinweis.offsetHeight > 0 && hinweis.previousElementSibling.id === 'ergebnis' &&
        frage.getBoundingClientRect().top - document.querySelector('#ergebnis-kopf').getBoundingClientRect().bottom < 40;
    })()`));
    await foto(s, 'melden-zeile');
    // Aufgeklappter Abschnitt bleibt beim Neuzeichnen offen
    await werte(s, "document.querySelector('#ac-panel .ac-suche summary').click(); 'ok'");
    await warte(200);
    await knopf('.ac-melde-falsch');
    await warte(400);
    mz = await melden();
    pruefe('Melden: Formular klappt unter dem Kopf auf', mz.formular && mz.knoepfe.join('|') === 'Passt|Falsch bewertet|Senden|Abbrechen' && /zu streng/.test(mz.text) && /zu mild/.test(mz.text) && /sonstiges/.test(mz.text) && mz.text.includes('Die Anzeigedaten werden zur Prüfung mitgesendet.'), mz);
    pruefe('Melden: „Falsch bewertet“ als aufgeklappt markiert', await werte(s, "document.querySelector('#ac-panel .ac-melde-falsch').getAttribute('aria-expanded') === 'true'"));
    pruefe('Abschnitt bleibt beim Neuzeichnen offen', JSON.stringify(await offeneAbschnitte()) === '[true,false,false]', await offeneAbschnitte());
    await knopf('.ac-melde-falsch');
    await warte(400);
    pruefe('Melden: zweiter Klick klappt zu', !(await melden()).formular);
    await knopf('.ac-melde-falsch');
    await warte(400);
    pruefe('Melden: Kommentar höchstens 300 Zeichen', await werte(s, "document.querySelector('#ac-panel .ac-melde-text').maxLength") === 300);
    await werte(s, "[...document.querySelectorAll('#ac-panel .ac-melden button')].find((b) => b.textContent === 'Senden').click(); 'ok'");
    await warte(200);
    mz = await melden();
    pruefe('Melden: ohne Auswahl nicht gesendet', mz.fehler === 'Bitte wähle aus, was nicht stimmt.' && !anfragen.some((a) => a.url.endsWith('action=feedback')), mz);
    await werte(s, "document.querySelector('#ac-panel .ac-melden input[value=zu_streng]').click(); const k = document.querySelector('#ac-panel .ac-melde-text'); k.focus(); k.value = 'Der Verkäufer ist seit Jahren bekannt <b>!</b>'; k.dispatchEvent(new Event('input')); 'ok'");
    pruefe('Melden: Zeichenzähler', await werte(s, "document.querySelector('#ac-panel .ac-melde-zaehler').textContent === document.querySelector('#ac-panel .ac-melde-text').value.length + '/300'"));
    await foto(s, 'melden-formular');
    await werte(s, "k.setSelectionRange(3,8); document.querySelector('#darstellung').dispatchEvent(new Event('change')); 'ok'");
    await warte(900);
    pruefe('Melden: Neuzeichnen erhält Fokus, Auswahl, Text und Grund', await werte(s, `(() => {
      const neu = document.querySelector('#ac-panel .ac-melde-text');
      return neu !== k && neu === document.activeElement && neu.value === k.value && neu.selectionStart === 3 &&
        neu.selectionEnd === 8 && document.querySelector('#ac-panel .ac-melden input:checked')?.value === 'zu_streng';
    })()`));
    await werte(s, "[...document.querySelectorAll('#ac-panel .ac-melden button')].find((b) => b.textContent === 'Senden').click(); 'ok'");
    await warte(1200);
    const gemeldet = anfragen.filter((a) => a.url.endsWith('action=feedback'));
    const inhalt = gemeldet[0]?.data ?? {};
    pruefe('Melden: genau eine Anfrage mit App-Kennung', gemeldet.length === 1 && gemeldet[0].headers.Origin === 'android-app://info.tagcheck.app', gemeldet.length);
    pruefe('Melden: Inhalt', [inhalt.client, inhalt.version, inhalt.verdict, inhalt.comment, inhalt.adId, Number.isInteger(inhalt.score), Array.isArray(inhalt.reasons)],
      ['android', '0.1.0', 'zu_streng', 'Der Verkäufer ist seit Jahren bekannt <b>!</b>', ID, true, true]);
    const snap = inhalt.snapshot ?? {};
    pruefe('Melden: Momentaufnahme ohne Name, Nutzernummer und Bildadressen', [Object.keys(snap.konto ?? {}).includes('name'), JSON.stringify(snap).includes('img.kleinanzeigen'), 'id' in (snap.konto ?? {})], [false, false, false]);
    pruefe('Melden: Foto-Hashes aus der Prüfung', (snap.anzeige?.fotoHashes ?? []).length > 0 && snap.anzeige.fotoHashes.every((h) => /^[0-9a-f]{16}$/.test(h)), snap.anzeige?.fotoHashes);
    const fotoTreffer = snap.treffer?.fotos ?? [];
    pruefe('Melden: Treffer-Details (ID, Abstand, Art)', fotoTreffer.length >= 1 && fotoTreffer.length <= 10 && fotoTreffer[0].adId === '3500000001' && fotoTreffer[0].distanz === 4 && fotoTreffer.every((x) => x.art === 'herstellerfoto' && /^[0-9]{6,20}$/.test(x.adId) && Number.isInteger(x.distanz)) && JSON.stringify(snap.treffer.texte) === JSON.stringify([{ adId: '3500000002', art: 'text-fremder-verkaeufer' }]), snap.treffer);
    pruefe('Melden: Titel, Beschreibung, Preisvergleich', Boolean(snap.anzeige?.titel) && typeof snap.anzeige?.beschreibung === 'string' && snap.preis?.anzahl > 0, snap.preis);
    mz = await melden();
    pruefe('Melden: nur noch Dank und „Ändern“', mz.text === 'Danke für dein Feedback!Ändern' && mz.knoepfe.join() === 'Ändern' && !mz.formular, mz);
    await foto(s, 'melden-danke');

    // Aufklappen und Link öffnen: nicht in der App, sondern über das Plugin
    await werte(s, "document.querySelectorAll('.ac-klapp').forEach((d) => { d.open = true; }); 'ok'");
    await warte(300);
    const link = await werte(s, "(() => { const a = document.querySelector('#ac-panel a[href], #bilder a[href]'); a.click(); return a.href; })()");
    await warte(200);
    pruefe('Link geht nach außen, Seite bleibt', (await werte(s, 'window.__geoeffnet')).includes(link) && (await werte(s, 'location.pathname')) === '/index.html', link);
    await foto(s, '3-aufgeklappt');
    pruefe('Klappzustand nicht gespeichert', await werte(s, "AnzeigenCheck.speicher.get('klappzustand').then((w) => !('klappzustand' in w))"));

    // Zweites Öffnen: aus dem Speicher, kein neuer Abruf der Suche
    const vorher = anfragen.length;
    await werte(s, "document.getElementById('neue-pruefung').click(); document.getElementById('link').value = 'https://kleinanzeigen.de/s-anzeige/test/" + ID + "-227-1916'; document.querySelector('#eingabe button').click(); 'ok'");
    await warte(4500);
    const neu = anfragen.slice(vorher).map((a) => a.url);
    pruefe('Zweites Öffnen: Suche aus dem Speicher', !neu.some((u) => u.includes('s-suchanfrage')) && neu.some((u) => u.includes('/s-anzeige/')), neu);
    pruefe('Zweites Öffnen: Rückmeldung gemerkt', /Danke für dein Feedback!/.test((await melden())?.text ?? ''));
    pruefe('Zweites Öffnen: Abschnitte wieder zugeklappt', JSON.stringify(await offeneAbschnitte()) === '[false,false,false]', await offeneAbschnitte());
    await knopf('.ac-link');
    await warte(300);
    mz = await melden();
    pruefe('Ändern: Formular wieder offen', mz.formular, mz);
    await werte(s, "[...document.querySelectorAll('#ac-panel .ac-melden button')].find((b) => b.textContent === 'Abbrechen').click(); 'ok'");
    await warte(300);
    pruefe('Abbrechen: zurück zur Danke-Zeile, nichts gesendet', /Danke für dein Feedback!/.test((await melden()).text) && anfragen.filter((a) => a.url.endsWith('action=feedback')).length === 1);
    // „Passt“ aus dem geänderten Zustand: ein Klick sendet sofort
    await knopf('.ac-link');
    await warte(300);
    await knopf('.ac-melde-passt');
    await warte(1200);
    const alle = anfragen.filter((a) => a.url.endsWith('action=feedback'));
    pruefe('„Passt“ sendet ohne Kommentar', alle.length === 2 && alle[1].data.verdict === 'passt' && !alle[1].data.comment && (await melden()).text.startsWith('Danke für dein Feedback!'), alle[1]?.data);

    // Nur die Nummer (Weiterleitung) und gelöschte Anzeige
    await werte(s, `document.getElementById('neue-pruefung').click(); document.getElementById('link').value = 'Anzeigennr.: ${ID}'; document.querySelector('#eingabe button').click(); 'ok'`);
    await warte(1200);
    pruefe('Nur Nummer: Anzeige gelesen', await werte(s, "!!document.querySelector('#ergebnis-kopf .ac-titel')"));
    await werte(s, "document.getElementById('neue-pruefung').click(); document.getElementById('link').value = '9999999999'; document.querySelector('#eingabe button').click(); 'ok'");
    await warte(2500); // 2 s Mindestabstand zwischen zwei Seitenabrufen
    pruefe('Gelöscht: Meldung', /nicht gefunden/.test(await werte(s, "document.querySelector('#ac-panel .ac-leer')?.textContent || ''")));
    pruefe('Gelöscht: kein „Zur Anzeige“, Kopf neutral', await werte(s, "document.getElementById('fussleiste').hidden && !document.body.dataset.stufe && document.getElementById('ergebnis-kopf').hidden"));
    // Wieder eine lesbare Anzeige für die Darstellung im dunklen Schema
    await werte(s, `document.getElementById('neue-pruefung').click(); document.getElementById('link').value = '${ID}'; document.querySelector('#eingabe button').click(); 'ok'`);
    await warte(1200);

    // Einstellungen, Sprache, Zurück-Taste
    await werte(s, "document.getElementById('zu-einstellungen').click(); 'ok'");
    await warte(300);
    pruefe('Einstellungen: Server fest', await werte(s, "document.getElementById('server').textContent") === 'https://api.tagcheck.info');
    pruefe('Einstellungen: nur der bisherige Unterstützen-Link', (await sichtbareUnterstuetzung()).join() === '☕ Projekt unterstützen');
    pruefe('Einstellungen: gewählter Beitrag und Standardwerte', await werte(s, "document.getElementById('teilen').checked && document.getElementById('autosuche').checked && document.getElementById('sprache').value === 'auto'"));
    pruefe('Verlauf: trotz geprüfter Anzeigen standardmäßig aus und leer', await werte(s,
      "AnzeigenCheck.speicher.get('anzeigenVerlauf').then(w => !w.anzeigenVerlauf && !document.querySelector('#verlauf-aktiv').checked)"));
    pruefe('Einstellungen: Darstellung „Wie System“', await werte(s, "document.getElementById('darstellung').value === 'system' && [...document.getElementById('darstellung').options].map((o) => o.textContent).join('|') === 'Wie System|Hell|Dunkel'"));
    const neuListe = await werte(s, "({ titel: document.querySelector('#neu-liste summary').textContent.trim(), versionen: [...document.querySelectorAll('#neu-eintraege .neu-version')].map((p) => p.textContent), punkte: document.querySelectorAll('#neu-eintraege li').length, version: AnzeigenCheck.appFassung.version })");
    pruefe('Einstellungen: „Was ist neu“ mit den letzten Versionen', neuListe.titel === 'Was ist neu' && neuListe.versionen.length >= 2 && neuListe.versionen.length <= 8 && neuListe.versionen[0].startsWith(`Version ${neuListe.version} · `) && /(?:\d{4}|unveröffentlicht)$/.test(neuListe.versionen[0]) && neuListe.punkte >= neuListe.versionen.length, neuListe);
    await werte(s, "document.getElementById('neu-liste').open = true; 'ok'");
    await foto(s, '4-einstellungen');
    await werte(s, "document.getElementById('neu-liste').open = false; const d = document.getElementById('darstellung'); d.value = 'dunkel'; d.dispatchEvent(new Event('change')); 'ok'");
    await warte(400);
    const dunkel = await werte(s, "({ klasse: document.documentElement.classList.contains('dunkel'), schema: getComputedStyle(document.documentElement).colorScheme, hinter: getComputedStyle(document.body).backgroundColor, karte: getComputedStyle(document.querySelector('.karte')).backgroundColor, text: getComputedStyle(document.body).color })");
    pruefe('Dunkel: Seite dunkel, Text hell', dunkel.klasse && dunkel.schema === 'dark' && dunkel.hinter === 'rgb(21, 23, 26)' && dunkel.karte === 'rgb(30, 33, 37)' && dunkel.text === 'rgb(230, 231, 233)', dunkel);
    pruefe('Dunkel: gespeichert', await werte(s, "AnzeigenCheck.einstellungen.lade().then((w) => w.darstellung === 'dunkel')"));
    await foto(s, '4-einstellungen-dunkel');
    await werte(s, 'window.__zurueck(); "ok"');
    await warte(400);
    const panelDunkel = await werte(s, "(() => { const p = document.getElementById('ac-panel'); return { klasse: p.classList.contains('ac-dunkel'), karte: getComputedStyle(p.querySelector('.ac-karte')).backgroundColor, kopf: getComputedStyle(document.querySelector('#ergebnis-kopf .ac-kopf')).backgroundColor, fuss: getComputedStyle(document.getElementById('fussleiste')).backgroundColor, zur: [getComputedStyle(document.getElementById('anzeige-oeffnen')).backgroundColor, getComputedStyle(document.getElementById('anzeige-oeffnen')).color], punkte: getComputedStyle(p.querySelector('.ac-risiko .ac-punkte') || p.querySelector('.ac-punkte')).color, leiste: document.getElementById('ac-bildersuche')?.classList.contains('ac-dunkel') }; })()");
    pruefe('Dunkel: Karten dunkel, Kopf in Stufenfarbe, „Zur Anzeige“ grün', panelDunkel.klasse && panelDunkel.leiste && panelDunkel.karte === 'rgb(30, 33, 37)' && ['rgb(64, 38, 36)', 'rgb(57, 47, 28)', 'rgb(22, 56, 42)'].includes(panelDunkel.kopf) && panelDunkel.fuss === 'rgb(30, 33, 37)' && panelDunkel.zur.join() === 'rgb(17, 108, 68),rgb(255, 255, 255)', panelDunkel);
    await foto(s, '3-ergebnis-dunkel');
    await werte(s, "document.getElementById('zu-einstellungen').click(); 'ok'");
    await warte(300);
    await werte(s, "const w = document.getElementById('sprache'); w.value = 'en'; w.dispatchEvent(new Event('change')); 'ok'");
    await warte(600);
    pruefe('Sprache englisch', await werte(s, "document.querySelector('#ansicht-einstellungen h1').textContent") === 'Settings', await werte(s, "document.querySelector('#ansicht-einstellungen h1').textContent"));
    await werte(s, "document.getElementById('teilen').click(); 'ok'");
    await warte(300);
    pruefe('Teilen aus gespeichert', await werte(s, "AnzeigenCheck.einstellungen.lade().then((w) => w.teilen === false && w.backendUrl === 'https://api.tagcheck.info')"));
    await werte(s, "document.getElementById('leeren').click(); 'ok'");
    await warte(400);
    pruefe('Zwischenspeicher geleert, Einstellungen bleiben', await werte(s, "AnzeigenCheck.speicher.get(null).then((w) => !Object.keys(w).some((k) => k.startsWith('suche:') || k.startsWith('check:')) && w.sprache === 'en' && w.teilen === false)"));
    await werte(s, 'window.__zurueck(); "ok"');
    await warte(200);
    pruefe('Zurück: aus Einstellungen zur vorigen Ansicht', await werte(s, "!document.getElementById('ansicht-ergebnis').hidden"));
    pruefe('Panel jetzt englisch', await werte(s, "document.querySelector('#ac-panel').getAttribute('lang') === 'en'"));
    await werte(s, 'window.__zurueck(); window.__zurueck(); "ok"');
    pruefe('Zurück auf Start beendet die App', await werte(s, 'window.__beendet'));
    pruefe('Unterstützung: Englisch im Dunkelmodus', (await sichtbareUnterstuetzung()).join() ===
      "☕ TagCheck is free. Support its development if you'd like. ↗" && await werte(s,
      "getComputedStyle(document.querySelector('.projekt-hinweis')).color === 'rgb(166, 171, 177)'"));
    await foto(s, 'start-englisch-dunkel');

    // Neue Prüfung auf Englisch: Panel mit Ergebnis
    if (chatRC) {
      pruefe('Englisch dunkel: Beta nur beim Chat', await werte(s,
        "document.querySelector('#zu-chat:enabled strong').innerText === 'Check chat · Beta' && !document.querySelector('.kopf-zeile').innerText.includes('Beta')"));
    } else pruefe('Englisch dunkel: Chat gesperrt, kein Beta', await werte(s,
      "document.querySelector('#zu-chat:disabled strong').innerText === 'Check chat · In development' && !document.body.innerText.includes('Beta') && document.documentElement.scrollWidth <= innerWidth"));
    await werte(s, `document.getElementById('link').value = 'https://www.kleinanzeigen.de/s-anzeige/test/${ID}-227-1916'; document.querySelector('#eingabe button').click(); 'ok'`);
    await warte(2500);
    await foto(s, '5-englisch');
    pruefe('Ergebnis: Open listing samt Hilfetext, keine Spendenaufforderung', !(await sichtbareUnterstuetzung()).length &&
      await werte(s, "document.querySelector('#anzeige-oeffnen span').textContent === 'Open listing' && document.querySelector('#anzeige-oeffnen').title.includes('Opens the listing')"));
    await teileErgebnis('anzeige-teilen');
    pruefe('Teilen: englische Anzeige nach Wechsel', await werte(s, "window.__ausgehend.at(-1).text.includes('Trust score') && window.__ausgehend.at(-1).text.includes('not proof of fraud')"));
    pruefe('Kein waagerechtes Scrollen', await werte(s, 'document.documentElement.scrollWidth <= window.innerWidth'), await werte(s, '[document.documentElement.scrollWidth, window.innerWidth]'));
    // Zurück auf hell; danach ein Update simulieren (ältere Version gesehen)
    await werte(s, "AnzeigenCheck.speicher.set({ darstellung: 'hell', neuGesehen: '0.0.1' }).then(() => 'ok')");
    // ---------- Zweiter Start: keine Einführung; "?" öffnet sie wieder ----------
    await cdp('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html` }, s);
    await warte(1500);
    const neuFenster = await werte(s, "({ offen: !document.getElementById('neu-fenster').hidden, titel: document.getElementById('neu-titel').textContent, punkte: [...document.querySelectorAll('#neu-punkte li')].map((li) => li.textContent), ok: document.getElementById('neu-ok').textContent, version: AnzeigenCheck.appFassung.version, gesperrt: document.querySelector('body > main').inert, hell: !document.documentElement.classList.contains('dunkel') })");
    pruefe('Nach Update: „Was ist neu“-Fenster mit Punkten der Version (englisch)', neuFenster.offen && neuFenster.titel === `New in version ${neuFenster.version}` && neuFenster.punkte.length >= 1 && neuFenster.punkte.every((p) => p.length > 10 && !/[*`]/.test(p)) && neuFenster.ok === 'OK' && neuFenster.gesperrt, neuFenster);
    pruefe('Nach Update: Darstellung hell aus dem Speicher', neuFenster.hell);
    await foto(s, 'neu-fenster');
    await klick('neu-ok');
    await warte(200);
    pruefe('„Was ist neu“: OK schließt und merkt die Version', await werte(s, "AnzeigenCheck.speicher.get('neuGesehen').then((w) => document.getElementById('neu-fenster').hidden && !document.querySelector('body > main').inert && w.neuGesehen === AnzeigenCheck.appFassung.version)"));
    await cdp('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html` }, s);
    await warte(1500);
    pruefe('„Was ist neu“: erscheint nur einmal pro Version', await werte(s, "document.getElementById('neu-fenster').hidden"));
    pruefe('Zweiter Start: keine Einführung', !(await intro()).offen);
    await klick('hilfe');
    await warte(300);
    e = await intro();
    pruefe('„?“ öffnet die Einführung (englisch)', e.offen && e.seite === 0 && e.knopf === 'Next' && e.titel[0] === 'How to check a listing', e);
    await foto(s, 'intro-en-1');
    await klick('intro-weiter');
    await warte(900);
    await foto(s, 'intro-en-2');
    await klick('intro-weiter');
    await warte(900);
    await foto(s, 'intro-en-3');
    pruefe('Letzte Seite: „Get started“', (await intro()).knopf === 'Get started');
    await werte(s, 'window.__zurueck(); window.__beendet = false; "ok"');
    await warte(900);
    await werte(s, 'window.__zurueck(); "ok"');
    await warte(900);
    await werte(s, 'window.__zurueck(); "ok"');
    await warte(300);
    pruefe('Über „?“ geöffnet: Zurück auf Seite 1 schließt nur die Einführung', !(await intro()).offen && !(await werte(s, 'window.__beendet')));
    await klick('hilfe');
    await klick('intro-ueberspringen');
    pruefe('„Skip“ schließt', !(await intro()).offen);

    // ---------- Freiwilliger Verlauf in echter IndexedDB, nur simulierte Netzantworten ----------
    const verlaufDaten = () => werte(s, "AnzeigenCheck.speicher.get('anzeigenVerlauf').then(w => w.anzeigenVerlauf || [])");
    // Die Seitenbegrenzung gilt über alle bisherigen Testschritte und Neustarts hinweg.
    async function warteAufEintrag(nach = 0) {
      for (let i = 0; i < 260; i++) {
        const aktuell = await verlaufDaten();
        if (aktuell[0]?.zeit > nach) return aktuell;
        await warte(250);
      }
      throw new Error('Verlauf nach 65 Sekunden nicht aktualisiert');
    }
    const oeffneVerlauf = async () => { await klick('zu-verlauf'); await warte(250); };
    const waehleEintrag = () => werte(s, "document.querySelector('#verlauf-liste button').click(); 'ok'");
    const bestaetige = async () => { await klick('verlauf-bestaetigen'); await warte(250); };
    const pruefUrl = 'https://www.kleinanzeigen.de/s-anzeige/' + ID;
    await oeffneVerlauf();
    pruefe('Verlauf: Hinweis vor Aktivierung, Englisch', await werte(s,
      "document.querySelector('#verlauf-status').textContent.includes('History is off') && document.querySelector('#verlauf-daten').innerText.includes('50 listings') && document.querySelector('#verlauf-ein').offsetWidth > 0"));
    await klick('verlauf-ein');
    await warte(250);
    pruefe('Verlauf: kein Nachtrag, leerer Zustand', !(await verlaufDaten()).length && await werte(s,
      "document.querySelector('#verlauf-leer').innerText === 'No saved listings' && document.querySelector('#verlauf-alle').hidden"));
    await klick('zurueck');
    await werte(s, "window.__teile({ text: 'Testverlauf Nur Vorkasse!' }); 'ok'");
    pruefe('Verlauf: kein Chat gespeichert', !(await verlaufDaten()).length && await werte(s,
      "AnzeigenCheck.speicher.get(null).then(w => !JSON.stringify(w).includes('Testverlauf'))"));
    // Ein frischer Abgleich muss die Freigabe zum Teilen unabhängig vom Verlauf beachten.
    await klick('zu-einstellungen');
    await warte(250);
    await klick('leeren');
    await bestaetige();
    await werte(s, "AnzeigenCheck.speicher.set({sprache:'de', autoSuche:false, teilen:false, darstellung:'hell'})");
    await cdp('Page.reload', {}, s);
    await warte(1500);
    const vorPruefung = anfragen.length;
    await werte(s, "document.querySelector('#link').value = '" + ID + "'; document.querySelector('#eingabe button').click(); 'ok'");
    await warteAufEintrag();
    await warte(5000); // Laufende Teilbewertungen abschließen lassen
    const liste = await verlaufDaten();
    pruefe('Verlauf: echte App-Prüfung mit aktuellem Score gespeichert', liste.length === 1 && liste[0].id === ID &&
      liste[0].vertrauen === await werte(s, "Number(document.querySelector('#ergebnis-kopf .ac-zahl').textContent)"));
    const abgleich = anfragen.slice(vorPruefung).filter(a => a.url.endsWith('action=check'));
    pruefe('Verlauf: regulärer Abgleich ohne Freigabe zum Speichern, keine Zusatzfelder',
      anfragen.slice(vorPruefung).some(a => a.url === pruefUrl) && abgleich.length === 1 &&
      abgleich[0].data.share === false && Object.keys(abgleich[0].data).sort().join() === Object.keys(check.data).sort().join());
    await klick('neue-pruefung');
    const vorVerlauf = anfragen.length;
    await oeffneVerlauf();
    pruefe('Verlauf: Deutsch, hell, Titel, Datum, Ampel und Score', await werte(s,
      "!document.documentElement.classList.contains('dunkel') && document.querySelector('#verlauf-liste .verlauf-titel').innerText.length > 0 && document.querySelector('.verlauf-datum').innerText.startsWith('Zuletzt geprüft am') && document.querySelector('.verlauf-urteil." + liste[0].ampel + " strong').innerText === '" + liste[0].vertrauen + "/100'"));
    await foto(s, 'verlauf-hell');
    await waehleEintrag();
    pruefe('Verlauf: frühere Einschätzung, Hinweis und Kurzgründe', await werte(s,
      "document.querySelector('#ansicht-verlaufdetail').innerText.includes('Frühere Einschätzung') && document.querySelector('#verlauf-detail').innerText.includes('verändert haben') && document.querySelectorAll('#verlauf-detail li').length") === liste[0].gruende.length);
    await foto(s, 'verlauf-detail');
    pruefe('Verlauf: Liste und Details ohne Netzabrufe', anfragen.length === vorVerlauf);
    await klick('verlauf-neu');
    pruefe('Verlauf: erneute Prüfung öffnet Ergebnis', await werte(s, "!document.querySelector('#ansicht-ergebnis').hidden"));
    const erneut = await warteAufEintrag(liste[0].zeit);
    const abrufe = anfragen.slice(vorVerlauf).filter(a => a.url === pruefUrl).length;
    pruefe('Verlauf: genau ein ausdrücklicher Abruf über Anzeigen-ID', abrufe === 1, abrufe);
    pruefe('Verlauf: aktualisiert statt verdoppelt', erneut.length === 1 && erneut[0].zeit > liste[0].zeit &&
      erneut[0].id === ID, { anzahl: erneut.length, neuer: erneut[0]?.zeit > liste[0].zeit });
    await werte(s, "AnzeigenCheck.speicher.get('anzeigenVerlauf').then(w => AnzeigenCheck.speicher.set({sprache:'en', darstellung:'dunkel', anzeigenVerlauf:[{...w.anzeigenVerlauf[0], titel:'<img src=x onerror=alert(1)>' + 'X'.repeat(60), gruende:['teilenVorkasse']}] }))");
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 640, deviceScaleFactor: 1, mobile: true }, s);
    await cdp('Page.reload', {}, s);
    await warte(1500);
    await werte(s, "document.querySelector('#ideen summary').click(); document.querySelector('#ideen-text').focus()");
    await warte(300);
    pruefe('Ideen auf Englisch im Dunkelmodus bei 320 px', await werte(s, `document.documentElement.classList.contains('dunkel') &&
      document.querySelector('#ideen summary').innerText.includes('Feedback & ideas') &&
      document.querySelector('#ideen .haupt').innerText === 'Send feedback' &&
      document.querySelector('#ideen-art').options[2].text === 'Technical problem' &&
      document.documentElement.scrollWidth <= innerWidth`));
    await foto(s, 'ideen-en');
    await werte(s, "document.querySelector('#ideen .zweit').click(); window.scrollTo(0,0)");
    await oeffneVerlauf();
    pruefe('Verlauf: nach Neustart dunkel auf 320 px, Titel als Text', await werte(s,
      "document.documentElement.classList.contains('dunkel') && document.querySelector('#verlauf-liste').innerText.includes('<img') && !document.querySelector('#verlauf-liste img') && document.documentElement.scrollWidth <= innerWidth"));
    await foto(s, 'verlauf-dunkel');
    pruefe('Verlauf: grünes Urteil Looks normal, kein Unterstützen-Link', !(await sichtbareUnterstuetzung()).length &&
      await werte(s, "document.querySelector('.verlauf-urteil.gruen').textContent.includes('Looks normal')"));
    await waehleEintrag();
    pruefe('Verlauf: schmale englische Detailansicht, übersetzter Grund, kein HTML', await werte(s,
      "document.querySelector('#verlauf-detail li').textContent === AnzeigenCheck.i18n.t('teilenVorkasse') && document.querySelector('#verlauf-detail').innerText.includes('may have changed') && document.querySelector('#verlauf-neu').innerText === 'Check again' && !document.querySelector('#verlauf-detail img') && document.documentElement.scrollWidth <= innerWidth"));
    await foto(s, 'verlauf-detail-en');
    await klick('verlauf-entfernen');
    await werte(s, 'window.__zurueck(); "ok"');
    pruefe('Verlauf: Zurück im Dialog bricht Löschen ab', (await verlaufDaten()).length === 1 &&
      await werte(s, "!document.querySelector('#verlauf-dialog').open && !document.querySelector('#ansicht-verlaufdetail').hidden"));
    await klick('verlauf-entfernen');
    await bestaetige();
    pruefe('Verlauf: Eintrag entfernt, zurück zur Liste', !(await verlaufDaten()).length && await werte(s, "!document.querySelector('#verlauf-leer').hidden"));
    const fuelleVerlauf = async () => {
      await werte(s, "AnzeigenCheck.speicher.set({anzeigenVerlauf:['10000001','10000002'].map(id => ({id, titel:'Test', zeit:Date.now(), vertrauen:90, ampel:'gruen', gruende:[]}))})");
      await oeffneVerlauf();
    };
    await klick('zurueck');
    await fuelleVerlauf();
    await klick('verlauf-alle');
    await bestaetige();
    pruefe('Verlauf: Gesamtlöschung bei weiter aktiver Speicherung', !(await verlaufDaten()).length && await werte(s, "document.querySelector('#verlauf-aktiv').checked"));
    await klick('zurueck');
    await fuelleVerlauf();
    await klick('zu-einstellungen');
    await warte(250);
    await klick('leeren');
    pruefe('Verlauf: Cache-Löschung fragt nach', await werte(s, "document.querySelector('#verlauf-dialog').open && document.querySelector('#verlauf-frage').innerText.includes('cache')"));
    await bestaetige();
    pruefe('Verlauf: Cache-Löschung bestätigt und Einstellungen erhalten', await werte(s, "AnzeigenCheck.speicher.get(null).then(w => !w.anzeigenVerlauf && w.verlaufAktiv && w.sprache === 'en' && w.teilen === false && document.querySelector('#einstellungen-status').innerText.includes('Cache and history cleared'))"));
    await klick('zurueck');
    await klick('zurueck');
    await fuelleVerlauf();
    await klick('zu-einstellungen');
    await warte(250);
    await klick('verlauf-aktiv');
    await klick('verlauf-abbrechen');
    pruefe('Verlauf: Abbruch erhält beide Anzeigen', (await verlaufDaten()).length === 2);
    await klick('verlauf-aktiv');
    await bestaetige();
    pruefe('Verlauf: Deaktivieren löscht alle Einträge sofort', await werte(s,
      "AnzeigenCheck.speicher.get(null).then(w => !w.anzeigenVerlauf && !w.verlaufAktiv && !document.querySelector('#verlauf-aktiv').checked)"));
    // Profil aus 1.7.1 nachbilden. Weder Android-Installation noch echter Netzwerkabruf.
    const aktuell = JSON.parse(fs.readFileSync(path.join(HILFE.WURZEL, 'website/app-version.json'), 'utf8'));
    await werte(s, `AnzeigenCheck.speicher.set({ neuGesehen:'1.7.1', einfuehrungGesehen:true, teilen:false,
      darstellung:'dunkel', sprache:'en', updatePruefung:{... ${JSON.stringify(aktuell)}, zeit:Date.now()} })`);
    const info = async (version, build) => {
      const { identifier } = await cdp('Page.addScriptToEvaluateOnNewDocument', {
        source: `window.testInfo = ${JSON.stringify({ version, build: String(build) })}`,
      }, s);
      await cdp('Page.reload', {}, s);
      await warte(1400);
      await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier }, s);
    };
    await info('1.7.1', 13);
    pruefe('Simulierter APK-Stand 1.7.1 erhält genauen Download aus dem Build', await werte(s,
      `!document.getElementById('update-hinweis').hidden && document.getElementById('update-link').href === ${JSON.stringify(aktuell.download)}`));
    await werte(s, "AnzeigenCheck.speicher.set({neuGesehen:'1.7.1'})");
    await info(aktuell.versionName, aktuell.versionCode);
    pruefe('Simulierter Versionswechsel: Neuigkeiten, kein veralteter Hinweis und Verlauf aus', await werte(s,
      `AnzeigenCheck.speicher.get(null).then(w => w.sprache === 'en' && w.darstellung === 'dunkel' && w.teilen === false &&
        !w.verlaufAktiv && !w.anzeigenVerlauf && document.getElementById('update-hinweis').hidden && !document.getElementById('neu-fenster').hidden)`));
    await klick('neu-ok');
    await werte(s, "AnzeigenCheck.speicher.remove('vergleichTeilen')");
    await info(aktuell.versionName, aktuell.versionCode);
    pruefe('Früheres Nein respektiert', await werte(s, "!document.querySelector('#vergleich-dialog').open"));
    await werte(s, "AnzeigenCheck.speicher.set({teilen:true,neuGesehen:'2.0.0'})");
    await info(aktuell.versionName, aktuell.versionCode);
    pruefe('Alte Automatik bleibt aus, Neuigkeiten zuerst', await werte(s,
      "AnzeigenCheck.einstellungen.lade().then(w=>!w.teilen && !document.querySelector('#vergleich-dialog').open)"));
    await klick('neu-ok');
    pruefe('Auswahl beim Update auf Englisch', await werte(s,
      "document.querySelector('#vergleich-dialog').open && document.querySelector('#vergleich-nein').innerText==='No thanks'"));
    await foto(s, 'vergleich-en');
    await werte(s, "window.origSet = AnzeigenCheck.speicher.set; AnzeigenCheck.speicher.set = async () => {throw Error()};true");
    await klick('vergleich-ja');
    pruefe('Speicherfehler bleibt sichtbar und verhindert Freigabe', await werte(s,
      "AnzeigenCheck.einstellungen.lade().then(w=>!w.teilen && !document.querySelector('#vergleich-fehler').hidden)"));
    await werte(s, "AnzeigenCheck.speicher.set = window.origSet; window.__zurueck();true");
    await warte(250);
    await info(aktuell.versionName, aktuell.versionCode);
    pruefe('Schließen bleibt nach Neustart aus', await werte(s,
      "AnzeigenCheck.speicher.get('vergleichTeilen').then(w=>w.vergleichTeilen===false && !document.querySelector('#vergleich-dialog').open)"));
    pruefe('keine Skriptfehler', fehlerListe.length === 0, fehlerListe);
  } catch (fehler) {
    console.log('ABBRUCH', fehler.stack);
    bad++;
  } finally {
    console.log(`${n - bad} / ${n} bestanden`);
    chrome.kill();
    server.close();
    process.exit(bad ? 1 : 0);
  }
})();
