// Erzeugt die Grafiken für den Google-Play-Eintrag in docs/playstore/:
//   Symbol vorher mit node tools/marke.cjs erzeugen.
//   vorstellungsgrafik-1024x500.png   Vorstellungsgrafik im Stil der Webseite
//   screenshot-1-einfuehrung.png … 4  Handy-Bildschirmfotos der echten App-Oberfläche (1080 × 1920)
//   screenshot-5-linkpruefung.png     Link-Prüfung mit roter Warnung (nachgemachte Adresse)
//   screenshot-6-start.png, screenshot-7-chat.png
// Nur mit --webseite zusätzlich für die Hilfeseite der Webseite website/assets/app-{teilen,ergebnis,daten,link}[-en].webp (720 × 1360)
//
//   node tools/playstore-grafiken.cjs [Zielordner] [--webseite]
//
// TAGCHECK_VORSCHAU=<ordner> legt dort zusätzlich vorschau-rot-dunkel.png und vorschau-link-gruen.png ab
// (zum Ansehen, nicht für den Store).
//
// Die App (app/www, vorher node build.mjs) läuft in Chrome ohne Fenster mit nachgebildeten Plugins; alle
// Abrufe beantwortet ein lokaler Server. Anzeigendaten kommen aus den gespeicherten Beispielseiten, werden
// aber vor dem Foto unkenntlich gemacht (neutraler Titel, kein Verkäufername, Fotos entfernt). Es gibt
// keinen Zugriff aufs Internet, und es wird nichts aus den Beispielseiten in die Grafiken kopiert außer dem
// Aufbau der Oberfläche.
const HILFE = require('../tests/hilfe.cjs');
HILFE.brauche('anzeige1.html', 'suche1.html', 'verkaeufer1.html');
const { spawn } = require('child_process');
const http = require('http');
const path = require('path');
const fs = require('fs');

const WWW = `${HILFE.WURZEL}/app/www`;
const ZIEL = path.resolve(process.argv.slice(2).find(a => a !== '--webseite') || `${HILFE.WURZEL}/docs/playstore`);
const TEMP = HILFE.tempOrdner('playstore');
const PORT = 3919;
const WEBSEITE = `${HILFE.WURZEL}/website/assets`;
const VORSCHAU = process.env.TAGCHECK_VORSCHAU ? path.resolve(process.env.TAGCHECK_VORSCHAU) : null;
if (VORSCHAU) fs.mkdirSync(VORSCHAU, { recursive: true });
fs.mkdirSync(ZIEL, { recursive: true });
if (!fs.existsSync(`${WWW}/capacitor.js`) || !fs.existsSync(`${WWW}/core/dienst.js`)) {
  console.error('App nicht vorbereitet: im Ordner app einmal "npm install", danach node build.mjs');
  process.exit(1);
}

const bereinige = (html) => html.replace(/<script(?![^>]*astro)[\s\S]*?<\/script>/g, '').replace(/<link\b[^>]*>/g, '')
  .replace(/(<img\b[^>]*?\s)src=/g, '$1data-src=').replace(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi, 'test@example.invalid');
const anzeige = bereinige(fs.readFileSync(HILFE.SAMPLES + 'anzeige1.html', 'utf8'));
const suchseite = bereinige(fs.readFileSync(HILFE.SAMPLES + 'suche1.html', 'utf8'));
const verkaeuferseite = bereinige(fs.readFileSync(HILFE.SAMPLES + 'verkaeufer1.html', 'utf8'));
const ID = '3582865528';
const BILD = fs.readFileSync(`${WWW}/icons/neutral-128.png`).toString('base64');

// Was der Server antwortet: grün = nichts gefunden, gelb = gleiches Foto bei einem anderen Verkäufer,
// rot = dazu fast gleicher Text und ein Marktpreis weit über dem Preis der Anzeige
let variante = 'gruen';
let preisCent = 0;
function antworte(o) {
  const url = o.url;
  const html = (daten, ziel = url, status = 200) => ({ status, headers: { 'Content-Type': 'text/html; charset=utf-8' }, data: daten, url: ziel });
  if (url.startsWith('https://api.tagcheck.info/api.php?action=')) {
    const aktion = url.split('action=')[1];
    if (aktion === 'check' && o.data?.priceCents) preisCent = o.data.priceCents;
    const daten = {
      check: {
        // gelb: gleiches Foto bei genau einem anderen Verkäufer; rot: dazu gleicher Text und niedriger Preis
        imageMatches: variante !== 'gruen' && o.data?.imageHashes?.length ? [{ adId: '3500000001', sameSeller: false, distance: 2, sellerRef: 1, photos: [o.data.imageHashes[0]] }] : [],
        textMatches: variante === 'rot' ? [{ adId: '3500000002', sameSeller: false, distance: 2 }] : [],
        priceMedian: null, priceCount: 0, variantPrices: [],
      },
      market: { market: variante === 'rot' && preisCent ? { median: preisCent * 3, count: 19, reporters: 3, ageSeconds: 60 } : null }, sentences: { sentenceMatches: [] }, checkImages: { imageMatches: [] }, feedback: { gespeichert: true },
    }[aktion];
    return { status: 200, headers: { 'Content-Type': 'application/json' }, data: { ok: true, data: daten }, url };
  }
  if (url === 'https://tagcheck.info/app-version.json') return { status: 404, headers: {}, data: '', url };
  if (url.startsWith('https://img.kleinanzeigen.de/')) return { status: 200, headers: { 'Content-Type': 'image/png' }, data: BILD, url };
  if (url.startsWith('https://www.kleinanzeigen.de/s-anzeige/') && url.includes(ID)) return html(anzeige, `https://www.kleinanzeigen.de/s-anzeige/test/${ID}-227-1916`);
  // gelb: Suche ohne Ergebnisse, sonst zählt das überall gleiche Ersatzbild als Herstellerfoto
  if (url.startsWith('https://www.kleinanzeigen.de/s-suchanfrage.html')) return html(variante === 'gelb' ? '<html><body></body></html>' : suchseite);
  if (url.startsWith('https://www.kleinanzeigen.de/s-bestandsliste.html')) return html(verkaeuferseite);
  console.log('  (unbekannte Adresse)', url);
  return html('unbekannt', url, 404);
}

const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  if (req.url === '/proxy' && req.method === 'POST') {
    let body = ''; req.on('data', (d) => { body += d; });
    req.on('end', () => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(antworte(JSON.parse(body)))); });
    return;
  }
  if (req.url.startsWith('/seite/')) { // Grafik-Seiten aus dem Speicher
    const inhalt = seiten[decodeURIComponent(req.url.slice(7).split('?')[0])];
    if (inhalt === undefined) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(inhalt); return;
  }
  const datei = path.join(WWW, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!datei.startsWith(path.normalize(WWW)) || !fs.existsSync(datei)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPEN[path.extname(datei)] || 'application/octet-stream' });
  res.end(fs.readFileSync(datei));
}).listen(PORT, '127.0.0.1');

const ERSATZ = `(() => {
  const tagcheck = { geteilterText: async () => ({ text: null }), addListener: () => Promise.resolve({ remove() {} }), oeffne: async () => {}, installer: async () => ({ paket: null }) };
  const app = { getInfo: async () => ({ version: '${require('../app/version.json').versionName}', build: '${require('../app/version.json').versionCode}' }), addListener: () => Promise.resolve({ remove() {} }), exitApp: () => {} };
  const httpErsatz = { request: async (o) => { const r = await fetch('/proxy', { method: 'POST', body: JSON.stringify(o) }); return r.json(); } };
  let echt;
  Object.defineProperty(window, 'capacitorExports', { configurable: true, get: () => echt, set: (wert) => {
    const original = wert.registerPlugin;
    wert.registerPlugin = (name, ...rest) => (name === 'TagCheck' ? tagcheck : name === 'App' ? app : original(name, ...rest));
    wert.CapacitorHttp = httpErsatz; echt = wert;
  } });
})();`;

// Vorstellungsgrafik mit derselben Wortmarke wie im Browser-Store.
const seiten = {
  'vorstellung.html': `<!doctype html><meta charset="utf-8"><style>
    body { margin: 0; height: 100vh; display: grid; place-content: center; justify-items: center;
      background: #f7f9f8; color: #121b22; font: 600 39px/1.3 system-ui; letter-spacing: -1px; }
    svg { width: 460px; margin-bottom: 36px; }
    p { margin: 12px 0 0; color: #126840; font-size: 30px; letter-spacing: -.5px; }
  </style>${fs.readFileSync(path.join(HILFE.WURZEL, 'docs/design/tagcheck-horizontal.svg'), 'utf8')}
  <div>Betrugsrisiken bei Kleinanzeigen erkennen</div><p>Anzeigen, Chats und Links prüfen</p>`,
};

const chrome = spawn(HILFE.chrome(), [
  '--headless=new', '--disable-gpu', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', `--user-data-dir=${path.join(TEMP, 'chrome-' + Date.now())}`, '--remote-debugging-pipe',
  '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update', '--lang=de-DE', 'about:blank',
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
let nummer = 0; const offen = new Map(); let puffer = '';
chrome.stdio[4].on('data', (d) => {
  puffer += d; let i;
  while ((i = puffer.indexOf('\0')) >= 0) { const m = JSON.parse(puffer.slice(0, i)); puffer = puffer.slice(i + 1); if (m.id) { offen.get(m.id)?.(m); offen.delete(m.id); } }
});
const cdp = (method, params = {}, sessionId) => new Promise((ok, nein) => {
  const id = ++nummer; const zeit = setTimeout(() => nein(new Error('Timeout ' + method)), 60000);
  offen.set(id, (m) => { clearTimeout(zeit); m.error ? nein(new Error(method + ': ' + m.error.message)) : ok(m.result); });
  chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
});
const warte = (ms) => new Promise((f) => setTimeout(f, ms));
const speichere = (name, data) => { fs.writeFileSync(path.join(ZIEL, name), Buffer.from(data, 'base64')); console.log(`  ${name}`); };

(async () => {
  try {
    const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
    const { sessionId: s } = await cdp('Target.attachToTarget', { targetId, flatten: true });
    await cdp('Runtime.enable', {}, s);
    await cdp('Page.enable', {}, s);
    const werte = async (a) => { const r = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    const lade = async (url) => { await cdp('Page.navigate', { url }, s); await warte(1200); };
    const foto = async (name, breite, hoehe) => {
      const { data } = await cdp('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: breite, height: hoehe, scale: 1 } }, s);
      speichere(name, data);
    };
    console.log(`Grafiken nach ${ZIEL}:`);

    // Vorstellungsgrafik
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1024, height: 500, deviceScaleFactor: 1, mobile: false }, s);
    await lade(`http://127.0.0.1:${PORT}/seite/vorstellung.html`);
    await foto('vorstellungsgrafik-1024x500.png', 1024, 500);

    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: ERSATZ }, s);
    const handyFoto = async (name) => {
      const { data } = await cdp('Page.captureScreenshot', { format: 'png' }, s);
      speichere(name, data);
    };
    const vorschauFoto = async (name) => {
      const { data } = await cdp('Page.captureScreenshot', { format: 'png' }, s);
      fs.writeFileSync(path.join(VORSCHAU, name), Buffer.from(data, 'base64'));
      console.log(`  ${path.join(VORSCHAU, name)}`);
    };
    // Unkenntlich machen: neutraler Titel, keine Anzeigenfotos; „Zur Anzeige“ bleibt (Fußleiste)
    const unkenntlich = async () => {
      await werte(`(() => {
        for (const el of document.querySelectorAll('#ergebnis-kopf .ac-titel, #ac-panel .ac-titel')) el.textContent = 'Spielkonsole mit Zubehör';
        const bilder = document.getElementById('bilder');
        if (bilder) bilder.style.display = 'none';
        window.scrollTo(0, 0);
        return 'ok';
      })()`);
      await warte(300);
    };

    await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] }, s);
    await cdp('Emulation.setDeviceMetricsOverride', { width: 450, height: 800, deviceScaleFactor: 2.4, mobile: true }, s);
    // 1. Einführung (erster Start)
    await lade(`http://127.0.0.1:${PORT}/index.html`);
    await werte("document.getElementById('einfuehrung').hidden ? 'zu' : 'offen'").then(async (z) => {
      if (z === 'zu') { await werte("document.getElementById('hilfe').click(); 'ok'"); await warte(500); }
    });
    await handyFoto('screenshot-1-einfuehrung.png');
    await werte("document.getElementById('intro-ueberspringen').click(); 'ok'");
    await warte(500);

    await handyFoto('screenshot-6-start.png');
    await werte("document.getElementById('zu-einstellungen').click(); const wahl = document.getElementById('darstellung'); wahl.value = 'dunkel'; wahl.dispatchEvent(new Event('change')); document.getElementById('zurueck').click(); 'ok'");
    await warte(350);
    await werte("document.querySelector('#zu-chat').click(); document.querySelector('#chat-text').value = 'Bitte bestätige deine Kreditkartendaten, um das Geld zu erhalten.'; document.querySelector('#chat-start').click(); 'ok'");
    await warte(400);
    if (!await werte("document.querySelector('#chat-ergebnis').dataset.risiko === 'Hoch'")) throw new Error('Chat-Ergebnis fehlt');
    await werte("document.querySelector('#chat-ergebnis').blur()");
    await handyFoto('screenshot-7-chat.png');

    // 2–4. Ergebnisse: jeweils frisch geladen, damit der Zwischenspeicher nichts vermischt
    for (const [nr, name, v] of [[2, 'gruen', 'gruen'], [3, 'gelb', 'gelb'], [4, 'rot', 'rot']]) {
      variante = v;
      // Je nach Umfang einen passenden Telefonbildschirm wählen. Das Bild bleibt 1080 × 1920.
      const breite = v === 'rot' ? 432 : 486;
      await cdp('Emulation.setDeviceMetricsOverride', {
        width: breite, height: breite * 16 / 9, deviceScaleFactor: 1080 / breite, mobile: true,
      }, s);
      // Frischer Speicher je Variante (Prüfergebnisse werden sonst bis zu 24 h wiederverwendet)
      await cdp('Page.navigate', { url: 'about:blank' }, s);
      await warte(300);
      await cdp('Storage.clearDataForOrigin', { origin: `http://127.0.0.1:${PORT}`, storageTypes: 'indexeddb' }, s);
      await lade(`http://127.0.0.1:${PORT}/index.html`);
      await werte("AnzeigenCheck.speicher.set({ einfuehrungGesehen: true, darstellung: 'hell' }).then(() => 'ok')");
      await lade(`http://127.0.0.1:${PORT}/index.html`);
      await werte(`document.getElementById('link').value = 'https://www.kleinanzeigen.de/s-anzeige/test/${ID}-227-1916'; document.querySelector('#eingabe button').click(); 'ok'`);
      await warte(9000);
      await unkenntlich();
      const score = await werte("document.querySelector('#ergebnis-kopf .ac-zahl')?.textContent");
      console.log(`  Variante ${v}: Score ${score}`);
      if (!score || await werte('document.body.dataset.stufe') !== v) throw new Error('Unerwartete Risikostufe: ' + v);
      await handyFoto(`screenshot-${nr}-${name}.png`);
      if (v === 'rot' && VORSCHAU) {
        await werte("AnzeigenCheck.speicher.set({ darstellung: 'dunkel' }).then(() => { AnzeigenCheck.darstellung.wendeAn('dunkel'); document.getElementById('zu-einstellungen').click(); return 'ok'; })");
        await warte(300);
        await werte("(() => { const d = document.getElementById('darstellung'); d.value = 'dunkel'; d.dispatchEvent(new Event('change')); document.getElementById('zurueck').click(); return 'ok'; })()");
        await warte(800);
        await unkenntlich();
        await vorschauFoto('vorschau-rot-dunkel.png');
        await werte("(() => { const d = document.getElementById('darstellung'); document.getElementById('zu-einstellungen').click(); d.value = 'hell'; d.dispatchEvent(new Event('change')); return 'ok'; })()");
        await warte(300);
      }
    }

    // 5. Link-Prüfung: nachgemachte Adresse aus einer Chat-Nachricht (Beispieladresse, wird nicht abgerufen)
    await lade(`http://127.0.0.1:${PORT}/index.html`);
    await werte("document.getElementById('chatlink').value = 'Zahlung erhalten! Bitte hier bestätigen: https://kleinanzeigen-sicher-bezahlen.example/zahlung/bestaetigen'; document.querySelector('#linkform button').click(); 'ok'");
    await warte(400);
    if (await werte('document.body.dataset.stufe') !== 'rot') throw Error('Linkwarnung fehlt');
    await handyFoto('screenshot-5-linkpruefung.png');
    if (VORSCHAU) {
      await werte("document.getElementById('link-neu').click(); document.getElementById('chatlink').value = 'https://www.kleinanzeigen.de/s-anzeige/beispiel/3590000000-279-1234'; document.querySelector('#linkform button').click(); 'ok'");
      await warte(400);
      await vorschauFoto('vorschau-link-gruen.png');
    }

    if (!process.argv.includes('--webseite')) return;

    for (const name of ['screenshot-2-gruen.png', 'screenshot-3-gelb.png', 'screenshot-4-rot.png']) {
      fs.copyFileSync(path.join(ZIEL, name), path.join(WEBSEITE, 'produkt', name));
    }
    // Webseite (app.html, DE/EN): die drei Seiten der Einführung und die Link-Prüfung als WebP, 720 × 1360
    console.log(`Webseite nach ${WEBSEITE}:`);
    await cdp('Emulation.setDeviceMetricsOverride', { width: 360, height: 680, deviceScaleFactor: 2, mobile: true }, s);
    const webFoto = async (name) => {
      const { data } = await cdp('Page.captureScreenshot', { format: 'webp', quality: 82 }, s);
      fs.writeFileSync(path.join(WEBSEITE, name), Buffer.from(data, 'base64'));
      console.log(`  ${name}`);
    };
    for (const [sprache, endung] of [['de', ''], ['en', '-en']]) {
      await lade(`http://127.0.0.1:${PORT}/index.html`);
      await werte(`AnzeigenCheck.speicher.set({ sprache: '${sprache}', darstellung: 'hell', einfuehrungGesehen: true }).then(() => 'ok')`);
      await lade(`http://127.0.0.1:${PORT}/index.html`);
      await werte("document.getElementById('hilfe').click(); 'ok'");
      await warte(500);
      for (const [i, name] of ['teilen', 'ergebnis', 'daten'].entries()) {
        await werte(`(() => { const b = document.getElementById('intro-bahn'); b.scrollTo({ left: ${i} * b.clientWidth }); return 'ok'; })()`);
        await warte(700);
        await webFoto(`app-${name}${endung}.webp`);
      }
      await werte("document.getElementById('intro-ueberspringen').click(); 'ok'");
      await warte(300);
      const nachricht = sprache === 'de' ? 'Zahlung erhalten! Bitte hier bestätigen: ' : 'Payment received! Please confirm here: ';
      await werte(`document.getElementById('chatlink').value = '${nachricht}https://kleinanzeigen-sicher-bezahlen.example/zahlung'; document.querySelector('#linkform button').click(); 'ok'`);
      await warte(400);
      await webFoto(`app-link${endung}.webp`);
      await werte("AnzeigenCheck.speicher.set({ darstellung: 'dunkel' }).then(() => 'ok')");
      await lade(`http://127.0.0.1:${PORT}/index.html`);
      await werte("document.querySelector('#zu-chat').click(); document.querySelector('#chat-text').value = 'Bitte bestätige deine Kreditkartendaten, um das Geld zu erhalten.'; document.querySelector('#chat-start').click(); document.querySelector('#chat-ergebnis').blur(); 'ok'");
      await warte(400);
      if (!await werte("document.querySelector('#chat-ergebnis').dataset.risiko === 'Hoch'")) throw new Error('Chat-Ergebnis fehlt');
      await webFoto(`app-chat${endung}.webp`);
    }
  } catch (fehler) {
    console.error('Fehler:', fehler.message);
    process.exitCode = 1;
  } finally {
    chrome.kill();
    server.close();
  }
})();
