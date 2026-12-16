// Erweiterung 1.6.0 / App 1.7.0: Parser liest den Zustand ("Neu", "Sehr Gut", "Gut", "In Ordnung", "Defekt")
// aus den Merkmalen der Anzeige – aus den Astro-Daten und, als Rückfall, aus der Liste in #viewad-details
// (neues und älteres Layout). Fehlt das Merkmal, ist zustand null.
// Die Seiten werden per DOMParser gelesen (keine Skripte, kein Netz) in einem Chrome ohne Fenster.
const HILFE = require('../hilfe.cjs');
HILFE.brauche('anzeige1.html');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const S = HILFE.tempOrdner('chrome');
const SAMPLES = HILFE.SAMPLES;
const KERN = `${HILFE.WURZEL}/extension/core/`;
const chrome = spawn(HILFE.chrome(), [
  '--headless=new', `--user-data-dir=${path.join(S, 'chrome-profil-' + Date.now())}`, '--remote-debugging-pipe',
  '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update',
  '--host-resolver-rules=MAP * ~NOTFOUND', 'about:blank',
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

let nummer = 0;
const offen = new Map();
let puffer = '';
chrome.stdio[4].on('data', (d) => {
  puffer += d.toString('utf8');
  let i;
  while ((i = puffer.indexOf('\0')) >= 0) {
    const m = JSON.parse(puffer.slice(0, i));
    puffer = puffer.slice(i + 1);
    if (m.id) { offen.get(m.id)?.(m); offen.delete(m.id); }
  }
});
const cdp = (method, params = {}, sessionId) => new Promise((ok, nein) => {
  const id = ++nummer;
  const zeit = setTimeout(() => nein(new Error('Timeout ' + method)), 30000);
  offen.set(id, (m) => { clearTimeout(zeit); m.error ? nein(new Error(method + ': ' + m.error.message)) : ok(m.result); });
  chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
});
const werte = async (sitzung, ausdruck) => {
  const r = await cdp('Runtime.evaluate', { expression: ausdruck, awaitPromise: true, returnByValue: true }, sitzung);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => {
  n++;
  const gut = JSON.stringify(ist) === JSON.stringify(soll);
  if (!gut) bad++;
  console.log(gut ? 'ok    ' : 'FEHLER', name, gut ? '' : `ist ${JSON.stringify(ist)} soll ${JSON.stringify(soll)}`);
};

// Selbst geschriebene Ausschnitte (keine Inhalte aus docs/samples): älteres Layout ohne Astro-Daten
const altesLayout = (wert, name = 'Zustand') => `<div id="viewad-details"><ul class="addetailslist">
  <li class="addetailslist--detail">Art<span class="addetailslist--detail--value">PlayStation</span></li>
  <li class="addetailslist--detail">
    ${name}<span class="addetailslist--detail--value">
      ${wert}</span>
  </li></ul></div>`;
const neuesLayout = (wert) => `<div id="viewad-details"><ul><li><span>Art</span><span>PlayStation</span></li>
  <li><span>Zustand</span><span class="text-right">${wert}</span></li></ul></div>`;

(async () => {
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
  const { sessionId: s } = await cdp('Target.attachToTarget', { targetId, flatten: true });
  for (const datei of ['i18n.js', 'selectors.js', 'parser.js']) await werte(s, fs.readFileSync(KERN + datei, 'utf8'));
  // Liest eine Seite ohne Skripte; nur der Zustand interessiert hier
  await werte(s, `window.__zustand = (html, id) => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return AnzeigenCheck.parser.leseAnzeige(doc, 'https://www.kleinanzeigen.de/s-anzeige/x/' + id + '-279-1')?.zustand;
  }; true`);
  const zustand = (html, id = '3500000001') => werte(s, `__zustand(${JSON.stringify(html)}, ${JSON.stringify(id)})`);
  // Mindestseite, damit leseAnzeige eine Anzeige erkennt (Titel + Anzeigennummer im DOM)
  const seite = (inhalt) => `<h1 id="viewad-title">Sony PlayStation 5</h1><div id="viewad-ad-id-box"><li>3500000001</li></div>${inhalt}`;

  /* ---------- echte Beispielseiten ---------- */
  const erwartet = { 'anzeige1.html': 'sehr_gut', 'fall-a-zelda-weitere-elektronik.html': null, 'fall-b-ps5-videospiele.html': 'sehr_gut',
    'fall-c-xbox-199.html': 'sehr_gut', 'fall-d-ps5-text.html': 'sehr_gut' };
  for (const [datei, soll] of Object.entries(erwartet)) {
    if (!fs.existsSync(SAMPLES + datei)) { console.log('übersprungen', datei); continue; }
    const html = fs.readFileSync(SAMPLES + datei, 'utf8');
    const id = html.match(/s-anzeige\/[^"'\s]*?\/(\d{9,})-/)?.[1] || html.match(/"adid":"(\d+)"/)?.[1];
    pruefe(`${datei}: Zustand`, await zustand(html, id), soll);
    // Ohne Astro-Daten: derselbe Wert aus der Merkmal-Liste im DOM
    const ohneJson = html.replace(/localizedAttributes/g, 'entfernt');
    if (soll) pruefe(`${datei}: Zustand aus dem DOM`, await zustand(ohneJson, id), soll);
  }

  /* ---------- älteres und neues Layout, alle Werte ---------- */
  for (const [wert, soll] of [['Neu', 'neu'], ['Sehr Gut', 'sehr_gut'], ['Gut', 'gut'], ['In Ordnung', 'in_ordnung'], ['Defekt', 'defekt']]) {
    pruefe(`älteres Layout „${wert}“`, await zustand(seite(altesLayout(wert))), soll);
    pruefe(`neues Layout „${wert}“`, await zustand(seite(neuesLayout(wert))), soll);
  }
  pruefe('unbekannter Wert: null', await zustand(seite(altesLayout('Wie neu'))), null);
  pruefe('anderes Merkmal heißt nicht Zustand', await zustand(seite(altesLayout('Gut', 'Zustand der Verpackung'))), null);
  pruefe('ohne Merkmal-Liste: null', await zustand(seite('')), null);

  console.log(`${n - bad} / ${n} bestanden`);
  chrome.kill(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ABBRUCH', e.message); chrome.kill(); process.exit(1); });
