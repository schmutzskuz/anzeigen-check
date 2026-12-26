// Rückmeldung oben im Panel und Klappzustand in der Erweiterung (Chrome ohne Fenster, Wegwerfprofil,
// kein Zugriff aufs Internet). TAGCHECK_SCHOTS=<ordner> legt die Bildschirmfotos dort ab.
const HILFE = require('../hilfe.cjs');
HILFE.brauche('anzeige1.html');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const S = HILFE.tempOrdner('chrome');
const SAMPLES = HILFE.SAMPLES;
const chrome = spawn(HILFE.chrome(), [
  '--disable-gpu', // Synthetische Canvas-Fotos unabhängig von der momentanen GPU-Last erzeugen.
  '--headless=new', '--blink-settings=preferredColorScheme=1', `--user-data-dir=${path.join(S, 'chrome-profil-' + Date.now())}`, '--remote-debugging-pipe',
  '--enable-unsafe-extension-debugging', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
  '--disable-component-update', '--window-size=1100,900',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1', 'about:blank',
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

let nummer = 0;
const offen = new Map();
const ereignisse = [];
let puffer = '';
chrome.stdio[4].on('data', (d) => {
  puffer += d.toString('utf8');
  let i;
  while ((i = puffer.indexOf('\0')) >= 0) {
    const m = JSON.parse(puffer.slice(0, i));
    puffer = puffer.slice(i + 1);
    if (m.id) { offen.get(m.id)?.(m); offen.delete(m.id); } else ereignisse.forEach((f) => f(m));
  }
});
const cdp = (method, params = {}, sessionId) => new Promise((ok, nein) => {
  const id = ++nummer;
  const zeit = setTimeout(() => nein(new Error('Timeout ' + method)), 30000);
  offen.set(id, (m) => { clearTimeout(zeit); m.error ? nein(new Error(method + ': ' + m.error.message)) : ok(m.result); });
  chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
});
const warte = (ms) => new Promise((f) => setTimeout(f, ms));
const werte = async (sitzung, ausdruck) => {
  const r = await cdp('Runtime.evaluate', { expression: ausdruck, awaitPromise: true, returnByValue: true }, sitzung);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
const fehlerLog = [];
const verbinde = async (targetId) => {
  const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true });
  await cdp('Runtime.enable', {}, sessionId);
  return sessionId;
};
ereignisse.push((m) => {
  if (m.method === 'Runtime.exceptionThrown') fehlerLog.push(m.params.exceptionDetails.exception?.description);
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) fehlerLog.push(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 160));
});
let n = 0;
let bad = 0;
const pruefe = (name, bedingung, info) => { n++; if (!bedingung) bad++; console.log(bedingung ? 'ok    ' : 'FEHLER', name, bedingung || info === undefined ? '' : JSON.stringify(info).slice(0, 600)); };
const SCHOTS = process.env.TAGCHECK_SCHOTS || path.join(S, 'erweiterung-shots');
fs.mkdirSync(SCHOTS, { recursive: true });
const anzeige = fs.readFileSync(SAMPLES + 'anzeige1.html', 'utf8').replace(/<script(?![^>]*astro)[\s\S]*?<\/script>/g, '').replace(/<link\b[^>]*>/g, '')
  .replace(/(<img\b[^>]*?\s)src=/g, '$1data-src=').replace(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi, 'test@example.invalid');

const meldungen = [];
let fehlerAntwort = false;
const server = require('http').createServer((q, a) => {
  a.setHeader('Access-Control-Allow-Origin', '*'); a.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (q.method === 'OPTIONS') return a.end();
  const aktion = new URL(q.url, 'http://x').searchParams.get('action');
  let b = ''; q.on('data', (d) => { b += d; });
  q.on('end', () => {
    if (aktion === 'feedback') {
      if (fehlerAntwort) { a.statusCode = 429; return a.end(JSON.stringify({ ok: false, error: 'Zu viele Rückmeldungen heute' })); }
      meldungen.push(JSON.parse(b));
      return a.end(JSON.stringify({ ok: true, data: { gespeichert: true } }));
    }
    // check: ähnliches Foto bei einem fremden Verkäufer (Abstand 4) und fast gleicher Text bei einem anderen
    const hashes = aktion === 'check' ? JSON.parse(b).imageHashes ?? [] : [];
    const treffer = { imageMatches: hashes.length ? [{ adId: '3500000001', sameSeller: false, distance: 4, sellerRef: 1, photos: [hashes[0]] }] : [],
      textMatches: [{ adId: '3500000002', sameSeller: false, distance: 3 }] };
    const daten = { check: { ...treffer, priceMedian: null, priceCount: 0 }, sentences: { sentenceMatches: [] }, market: { market: null } }[aktion] ?? { imageMatches: [] };
    a.end(JSON.stringify({ ok: true, data: daten }));
  });
}).listen(0, '127.0.0.1');

(async () => {
  await new Promise((f) => server.on('listening', f));
  const { id } = await cdp('Extensions.loadUnpacked', { path: path.join(HILFE.WURZEL, 'extension') });
  let sw;
  for (let i = 0; i < 40 && !sw; i++) {
    await warte(250);
    sw = (await cdp('Target.getTargets', { filter: [{}] })).targetInfos.find((t) => t.type === 'service_worker' && t.url.includes(id));
  }
  const swS = await verbinde(sw.targetId);
  await werte(swS, `chrome.storage.local.set({ anzeigenFreigabe: true, backendUrl: 'http://127.0.0.1:${server.address().port}', sprache: 'de', autoSuche: false, klappzustand: { suche: true, verkaeufer: true } })`);
  await werte(swS, `(() => { const echt = globalThis.fetch.bind(globalThis); globalThis.fetch = async (url, o) => {
    if (String(url).startsWith('http://127.0.0.1')) return echt(url, o);
    // Ein gleichmäßig gefärbtes Bild hätte keinen aussagekräftigen Hash: Rechtecke je Adresse zufällig
    let z = 2166136261; for (const ch of String(url)) z = Math.imul(z ^ ch.charCodeAt(0), 16777619);
    const r = () => { z = Math.imul(z ^ (z >>> 15), 2246822519); z = Math.imul(z ^ (z >>> 13), 3266489917); return ((z ^= z >>> 16) >>> 0) / 4294967296; };
    const c = new OffscreenCanvas(400, 300); const g = c.getContext('2d'); g.fillStyle = '#888'; g.fillRect(0, 0, 400, 300);
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgb(' + (r() * 256 | 0) + ',' + (r() * 256 | 0) + ',' + (r() * 256 | 0) + ')'; g.fillRect(r() * 360, r() * 270, r() * 200, r() * 150); }
    return new Response(await c.convertToBlob()); }; })()`);
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
  const tab = await verbinde(targetId);
  ereignisse.push((m) => {
    if (m.method !== 'Fetch.requestPaused' || m.sessionId !== tab) return;
    const nr = m.params.request.url.match(/\/(\d{10})-/)?.[1] ?? '3582865528';
    cdp('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }], body: Buffer.from(anzeige.replaceAll('3582865528', nr)).toString('base64') }, tab).catch(() => {});
  });
  await cdp('Fetch.enable', { patterns: [{ urlPattern: 'https://www.kleinanzeigen.de/*', resourceType: 'Document' }] }, tab);
  await cdp('Page.enable', {}, tab);
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1000, height: 760, deviceScaleFactor: 2, mobile: false }, tab);
  const oeffne = async (nr) => { await cdp('Page.navigate', { url: `https://www.kleinanzeigen.de/s-anzeige/test/${nr}-227-1916` }, tab); await warte(4500); };
  // Rückmeldung: Zeile mit Haken/X im Inhalt, Formular bzw. Dank als Karte im Inhalt
  const melden = () => werte(tab, "(() => { const z = document.querySelector('#ac-panel .ac-melde-zeile'); const k = document.querySelector('#ac-panel .ac-melden'); if (!z && !k) return null; const teile = [z, k].filter(Boolean); return { text: teile.map((e) => e.textContent).join(''), knoepfe: teile.flatMap((e) => [...e.querySelectorAll('button')]).map((b) => b.getAttribute('aria-label') || b.textContent), formular: !!k?.querySelector('textarea'), imInhalt: !!z?.closest('.ac-inhalt') }; })()");
  // Die Webseite darf das Absenden nicht selbst per .click() auslösen.
  async function senden() {
    const punkt = await werte(tab, `(() => {
      const button = document.querySelector('#ac-panel .ac-melden .ac-suchen');
      button.scrollIntoView({ block: 'center', behavior: 'instant' });
      const r = button.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    for (const type of ['mousePressed', 'mouseReleased']) {
      await cdp('Input.dispatchMouseEvent', { type, ...punkt, button: 'left', clickCount: 1 }, tab);
    }
    await warte(1500);
  }
  const klick = async (auswahl, ms = 700) => { await werte(tab, `document.querySelector('#ac-panel ${auswahl}').click()`); await warte(ms); };
  const offeneAbschnitte = () => werte(tab, "[...document.querySelectorAll('#ac-panel .ac-klapp')].map((d) => d.open).join()");
  const foto = async (name) => {
    const r = await werte(tab, "(() => { const r = document.querySelector('#ac-panel').getBoundingClientRect(); return { x: r.x - 20, y: 0, width: r.width + 40, height: Math.min(r.bottom + 20, innerHeight) }; })()");
    const { data } = await cdp('Page.captureScreenshot', { clip: { ...r, scale: 1 } }, tab);
    fs.writeFileSync(path.join(SCHOTS, name + '.png'), Buffer.from(data, 'base64'));
  };

  await oeffne('3582865528');
  let m = await melden();
  pruefe('Frage und zwei Knöpfe (Haken/X) im Inhalt, Hinweis erst im Formular', m && m.knoepfe.join('|') === 'Passt|Falsch bewertet' && m.text === 'Stimmt die Einschätzung?' && m.imInhalt, m);
  const lage = await werte(tab, "(() => { const p = (x) => document.querySelector('#ac-panel ' + x); const f = (x) => getComputedStyle(p(x)); const k = (x) => p(x).getBoundingClientRect(); return { reihe: [...p('.ac-inhalt').children].slice(0, 2).map((c) => [...c.classList].filter((k) => k !== 'ac-abschnitt' && k !== 'ac-karte')[0]), kopf: f('.ac-kopf').backgroundColor, passt: f('.ac-melde-passt').backgroundColor, haken: f('.ac-melde-passt').color, kreuz: f('.ac-melde-falsch').color, groesse: [k('.ac-melde-passt').width, k('.ac-melde-passt').height], svg: !!p('.ac-melde-passt svg') && !!p('.ac-melde-falsch svg'), eineReihe: k('.ac-melde-passt').top === k('.ac-melde-falsch').top, breit: p('.ac-inhalt').scrollWidth - p('.ac-inhalt').clientWidth }; })()");
  pruefe('Kopf in Stufenfarbe, Rückmeldung direkt vor den Gründen', ['rgb(255, 240, 237)', 'rgb(255, 245, 217)', 'rgb(233, 246, 238)'].includes(lage.kopf) && lage.reihe.join() === 'ac-melde-zeile,ac-gruende-abschnitt', lage);
  pruefe('weiße Knöpfe 34 × 34 mit Haken/X als SVG, in einer Reihe', lage.passt === 'rgb(255, 255, 255)' && lage.haken === 'rgb(47, 122, 82)' && lage.kreuz === 'rgb(165, 72, 63)' && lage.groesse.join() === '34,34' && lage.svg && lage.eineReihe && lage.breit === 0, lage);
  pruefe('Abschnitte starten zugeklappt (alter gespeicherter Zustand zählt nicht)', (await offeneAbschnitte()) === 'false,false,false', await offeneAbschnitte());
  await foto('1-zeile');
  pruefe('Kopieren im Panel ignoriert simulierte Klicks der Seite', await werte(tab, `(() => {
    const knopf = document.querySelector('#ac-panel .teilaktion button');
    knopf.click();
    return !knopf.disabled && !knopf.nextElementSibling.childNodes.length;
  })()`));

  // Gegen-Anzeigen: Link „andere Anzeige ansehen“ bei den Gründen mit ähnlichem Foto bzw. Text
  const links = await werte(tab, "[...document.querySelectorAll('#ac-panel .ac-gruende li')].filter((li) => li.querySelector('.ac-grund-link')).map((li) => ({ grund: li.querySelector('.ac-grund').firstChild.textContent, text: li.querySelector('.ac-grund-link').textContent, href: li.querySelector('.ac-grund-link').getAttribute('href'), ziel: li.querySelector('.ac-grund-link').target, rel: li.querySelector('.ac-grund-link').rel }))");
  const foto1 = links.find((l) => /Ähnliches Foto/.test(l.grund));
  pruefe('Ähnliches Foto: Link zur Gegen-Anzeige', foto1 && foto1.text === 'andere Anzeige ansehen' && foto1.href === 'https://www.kleinanzeigen.de/s-anzeige/3500000001' && foto1.ziel === '_blank' && foto1.rel === 'noopener noreferrer', foto1);
  const text1 = links.find((l) => /Beschreibungstext/.test(l.grund));
  pruefe('Gleicher Text: Link zur Gegen-Anzeige', text1?.href === 'https://www.kleinanzeigen.de/s-anzeige/3500000002', text1);
  pruefe('Gründe ohne Treffer haben keinen Link', await werte(tab, "[...document.querySelectorAll('#ac-panel .ac-gruende li')].filter((li) => !/Ähnliches Foto|Beschreibungstext/.test(li.querySelector('.ac-grund').textContent)).every((li) => !li.querySelector('.ac-grund-link'))"));
  pruefe('Links nur auf kleinanzeigen.de', await werte(tab, "[...document.querySelectorAll('#ac-panel .ac-grund-link')].length === 2 && [...document.querySelectorAll('#ac-panel .ac-grund-link')].every((a) => a.href.startsWith('https://www.kleinanzeigen.de/s-anzeige/'))"));
  await foto('0-gruende-mit-links');

  pruefe('Ohne Suche noch kein Preisvergleich', await werte(tab, "document.querySelector('#ac-panel .ac-suche summary .ac-zeile-wert').textContent") === 'noch nicht geprüft');
  await klick('.ac-suche summary', 300);
  await klick('.ac-melde-falsch');
  m = await melden();
  pruefe('„Falsch bewertet“: Auswahl, Kommentar und Hinweis zum Mitsenden', m.formular && /zu streng/.test(m.text) && m.text.includes('TagCheck-Entwickler') && m.text.includes('Titel und Beschreibung') && m.knoepfe.join('|') === 'Passt|Falsch bewertet|Senden|Abbrechen', m);
  pruefe('Abschnitt bleibt beim Neuzeichnen offen', (await offeneAbschnitte()) === 'true,false,false', await offeneAbschnitte());
  await klick('.ac-melden input[value=zu_mild]', 100);
  await werte(tab, "(() => { const k = document.querySelector('#ac-panel .ac-melde-text'); k.focus(); k.value = 'Preis wirkt zu niedrig.'; k.dispatchEvent(new Event('input')); })()");
  await foto('2-formular');
  await werte(tab, "window.vorher = document.querySelector('.ac-melde-text'); vorher.setSelectionRange(2, 6); 'ok'");
  await werte(swS, "chrome.storage.local.set({ darstellung: 'dunkel' })");
  await warte(800);
  pruefe('Neuzeichnen erhält offenes Formular, Grund, Eingabe und Auswahl', await werte(tab, `(() => {
    const k = document.querySelector('#ac-panel .ac-melde-text');
    return k && k.value === 'Preis wirkt zu niedrig.' && document.querySelector('.ac-melden input:checked')?.value === 'zu_mild' &&
      document.activeElement === k && k.selectionStart === 2 && k.selectionEnd === 6;
  })()`));
  await werte(swS, "chrome.storage.local.set({ darstellung: 'hell' })");
  await warte(700);
  fehlerAntwort = true;
  await senden();
  m = await melden();
  pruefe('Server-Fehler: Formular bleibt mit Eingaben', m.formular && /Senden nicht möglich: Zu viele Rückmeldungen heute/.test(m.text) && (await werte(tab, "document.querySelector('#ac-panel .ac-melde-text').value")) === 'Preis wirkt zu niedrig.', m);
  fehlerAntwort = false;
  await senden();
  m = await melden();
  pruefe('nach dem Senden nur Dank und „Ändern“', m.text === 'Danke für dein Feedback!Ändern' && !m.formular, m);
  pruefe('Rückmeldung enthält die Treffer-Details', JSON.stringify(meldungen[0]?.snapshot?.treffer) === JSON.stringify({ fotos: [{ adId: '3500000001', distanz: 4, wechsel: 20, art: 'foto-fremder-verkaeufer' }], texte: [{ adId: '3500000002', art: 'text-fremder-verkaeufer' }] }), meldungen[0]?.snapshot?.treffer);
  pruefe('gesendet mit Auswahl und Kommentar', meldungen.length === 1 && meldungen[0].verdict === 'zu_mild' && meldungen[0].comment === 'Preis wirkt zu niedrig.' && meldungen[0].client === 'chrome', meldungen[0]);
  await foto('3-danke');

  await oeffne('3582865529');
  pruefe('andere Anzeige: Abschnitte zugeklappt, Zeile wieder da', (await offeneAbschnitte()) === 'false,false,false' && (await melden()).knoepfe.length === 2, [await offeneAbschnitte(), await melden()]);
  await klick('.ac-melde-passt', 1500);
  pruefe('„Passt“ wartet auf Zustimmung', meldungen.length === 1 && (await melden()).text.includes('TagCheck-Entwickler'));
  await foto('4-zustimmung');
  await klick('.ac-melden .ac-suchen');
  await klick('.ac-melden .ac-link');
  pruefe('Synthetischer Klick und Abbruch senden nichts', meldungen.length === 1 && !(await melden()).text.includes('TagCheck-Entwickler'));
  await klick('.ac-melde-passt');
  await senden();
  pruefe('„Passt“ nach Bestätigung gesendet', meldungen.length === 2 && meldungen[1].verdict === 'passt' && (await melden()).text.startsWith('Danke für dein Feedback!'), meldungen[1]);
  await oeffne('3582865528');
  pruefe('nach Neuladen: Dank gemerkt, zugeklappt', (await melden()).text.startsWith('Danke für dein Feedback!') && (await offeneAbschnitte()) === 'false,false,false', await melden());

  // ---------- Hinweis "Neu in Version X" nach einem Update ----------
  const version = await werte(swS, 'chrome.runtime.getManifest().version');
  const neuZeile = () => werte(tab, "(() => { const a = document.querySelector('#ac-panel .ac-neu'); return a ? { text: a.textContent, offen: a.classList.contains('ac-neu-offen'), punkte: a.querySelectorAll('li').length, vorGruenden: a.nextElementSibling?.classList.contains('ac-gruende-abschnitt') } : null; })()");
  const gespeichertNeu = () => werte(swS, "chrome.storage.local.get('neuHinweis').then((w) => w.neuHinweis ?? null)");
  pruefe('ohne Update kein Hinweis', (await neuZeile()) === null);
  await werte(swS, `chrome.storage.local.set({ neuHinweis: '${version}' })`);
  await oeffne('3582865532');
  let neu = await neuZeile();
  pruefe('nach Update: dezente Zeile „Neu in Version X – ansehen“ über den Gründen', neu && neu.text === `Neu in Version ${version} – ansehen×` && !neu.offen && neu.vorGruenden, neu);
  await foto('5-neu-hinweis');
  await klick('.ac-neu .ac-link');
  neu = await neuZeile();
  pruefe('„ansehen“ klappt die Neuerungen im Panel auf', neu?.offen && neu.punkte >= 1 && neu.text.startsWith(`Neu in Version ${version}`), neu);
  pruefe('angesehen: kommt nicht wieder (Eintrag gelöscht)', (await gespeichertNeu()) === null);
  await foto('6-neu-offen');
  await klick('.ac-neu-weg');
  pruefe('× schließt die aufgeklappten Neuerungen', (await neuZeile()) === null, await neuZeile());
  await oeffne('3582865533');
  pruefe('nächste Anzeige: kein Hinweis mehr', (await neuZeile()) === null);
  await werte(swS, `chrome.storage.local.set({ neuHinweis: '${version}' })`);
  await oeffne('3582865534');
  await klick('.ac-neu-weg');
  pruefe('Wegklicken ohne Ansehen: Hinweis weg und gelöscht', (await neuZeile()) === null && (await gespeichertNeu()) === null);
  await werte(swS, "chrome.storage.local.set({ neuHinweis: '0.0.1' })");
  await oeffne('3582865535');
  pruefe('Hinweis einer anderen Version wird nicht gezeigt', (await neuZeile()) === null);

  // ---------- Darstellung dunkel ----------
  await werte(swS, "chrome.storage.local.set({ darstellung: 'dunkel' })");
  await oeffne('3582865536');
  const farben = () => werte(tab, "(() => { const p = document.getElementById('ac-panel'); const f = (x) => getComputedStyle(p.querySelector(x)); return { dunkel: p.classList.contains('ac-dunkel'), hinter: getComputedStyle(p).backgroundColor, karte: f('.ac-karte').backgroundColor, text: f('.ac-grund').color, kopf: f('.ac-kopf').backgroundColor, punkte: f('.ac-punkte').color, leiste: document.getElementById('ac-bildersuche')?.classList.contains('ac-dunkel') }; })()");
  let fa = await farben();
  pruefe('dunkel: Panel und Bildersuche dunkel, Text und Ampel hell', fa.dunkel && fa.leiste && fa.hinter === 'rgb(23, 25, 28)' && fa.karte === 'rgb(36, 40, 45)' && fa.text === 'rgb(230, 231, 233)' && ['rgb(64, 38, 36)', 'rgb(57, 47, 28)', 'rgb(22, 56, 42)'].includes(fa.kopf) && ['rgb(255, 132, 115)', 'rgb(242, 182, 60)', 'rgb(95, 207, 143)'].includes(fa.punkte), fa);
  await foto('7-dunkel');
  await werte(swS, "chrome.storage.local.set({ darstellung: 'hell' })");
  await warte(800);
  fa = await farben();
  pruefe('Wechsel auf hell gilt sofort ohne Neuladen', !fa.dunkel && fa.hinter === 'rgb(247, 249, 248)' && fa.karte === 'rgb(255, 255, 255)', fa);
  await werte(swS, "chrome.storage.local.set({ darstellung: 'system' })");
  await warte(500);
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] }, tab);
  await warte(800);
  pruefe('„Wie System“: folgt dem dunklen System sofort', (await farben()).dunkel, await farben());
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] }, tab);
  await warte(800);
  pruefe('„Wie System“: zurück auf hell', !(await farben()).dunkel);

  await werte(swS, "chrome.storage.local.set({ sprache: 'en' })");
  await oeffne('3582865530');
  m = await melden();
  pruefe('englisch', m.knoepfe.join('|') === 'Looks right|Wrong assessment' && m.text === 'Is this assessment right?', m);
  await foto('4-englisch');
  await werte(swS, "chrome.storage.local.set({ backendUrl: '' })");
  await oeffne('3582865531');
  pruefe('ohne Server keine Rückmeldezeile', (await melden()) === null, await melden());

  pruefe('keine Fehler in der Konsole', fehlerLog.filter((f) => !/Failed to load resource|net::ERR/.test(f)).length === 0, fehlerLog);
  console.log(`${n - bad} / ${n} bestanden`);
  server.close(); chrome.kill(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ABBRUCH', e.message); chrome.kill(); process.exit(1); });
