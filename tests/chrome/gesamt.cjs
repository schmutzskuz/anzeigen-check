// Lädt die Erweiterung in ein Chrome ohne Fenster (Wegwerfprofil, kein Zugriff aufs Internet)
// und spielt die Suche nach ähnlichen Anzeigen mit den gespeicherten Beispielseiten durch.
const HILFE = require('../hilfe.cjs');
HILFE.brauche('anzeige1.html', 'suche1.html', 'verkaeufer1.html');
const { spawn } = require('child_process');
const fs = require('fs');
// Version immer aus dem Manifest, damit der Test nach einem Versionssprung nicht veraltet
const VERSION = HILFE.erweiterungsVersion();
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

const bereinige = (html) => html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<link\b[^>]*>/g, '')
  .replace(/(<img\b[^>]*?\s)src=/g, '$1data-src=').replace(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi, 'test@example.invalid');
const anzeige = bereinige(fs.readFileSync(SAMPLES + 'anzeige1.html', 'utf8'))
  .replaceAll('&quot;S.N&quot;', '&quot;Sven N&quot;').replaceAll('>S.N<', '>Sven N<');
// In der Ergebnisseite bekommt eine Anzeige die Nutzernummer des Verkäufers der Beispielanzeige
const SELBER = '3584518587';
let suchseite = bereinige(fs.readFileSync(SAMPLES + 'suche1.html', 'utf8')).replaceAll('29339520', '55207104');

const PS = 'Sony PlayStation 5 Digital Edition 825GB';
const testfall = (html) => html.replaceAll('Nintendo Switch, Zelda Tears of the Kingdom', PS)
  .replaceAll('&quot;amount&quot;:[0,35]', '&quot;amount&quot;:[0,320]').replaceAll('>35 €<', '>320 €<')
  .replaceAll('voll funktionsfähig', 'Zahlung bitte per Freunde und Familie.').replaceAll('30.04.2018', '01.03.2013')
  .replaceAll('OK Zufriedenheit', 'TOP Zufriedenheit').replace(/>10(<!-- --> Anzeigen online)/, '>1$1');
const ergebnis = (id, titel, preis) => [0, { organicAdPreview: [0, { id: [0, id], title: [0, titel], price: [0, preis], userId: [0, id], seoLink: [0, '/s-anzeige/x/' + id + '-1-1'], imageList: [1, []] }] }];
const psSeite = '<ul id="srchrslt-adtable"></ul><x props="' + JSON.stringify({ resultAds: [1, [
  ergebnis(3500001001, PS, '600 €'), ergebnis(3500001002, PS, '610 € VB'), ergebnis(3500001003, PS + ' wie neu', '620 €'), ergebnis(3500001004, PS, '625 €'),
  ergebnis(3500001005, PS, '630 €'), ergebnis(3500001006, PS, '640 €'), ergebnis(3500001007, PS, '650 €'),
  ergebnis(3500001008, PS + ' Tasche', '25 €'), ergebnis(3500001009, PS, '1 €'), ergebnis(3500001010, 'Suche ' + PS, '150 €'),
]] }).replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '">';

const verkaeuferSeite = fs.readFileSync(SAMPLES + 'verkaeufer1.html', 'utf8');

(async () => {
  const { id } = await cdp('Extensions.loadUnpacked', { path: path.join(HILFE.WURZEL, 'extension') });
  let sw;
  for (let i = 0; i < 40 && !sw; i++) {
    await warte(250);
    sw = (await cdp('Target.getTargets', { filter: [{}] })).targetInfos.find((t) => t.type === 'service_worker' && t.url.includes(id));
  }
  const swS = await verbinde(sw.targetId);
  pruefe('Module im Worker', (await werte(swS, 'Object.keys(AnzeigenCheck).sort().join()')) === 'ausgabe,bildHash,dienst,einstellungen,parser,selectors,suche,textHash,verkaeuferListe');
  const ext = await cdp('Target.createTarget', { url: 'chrome://extensions' });
  await warte(1500);
  const extS = await verbinde(ext.targetId);
  const warnungen = await werte(extS, "chrome.developerPrivate.getExtensionsInfo().then((l) => JSON.stringify(l.filter((e) => e.name === 'TagCheck').map((e) => [e.version, e.installWarnings, e.manifestErrors.map((x) => x.message)])))");
  pruefe('Manifest ohne Warnungen', warnungen === JSON.stringify([[VERSION, [], []]]), warnungen);
  await werte(swS, "chrome.storage.local.set({ backendUrl: '', sprache: 'de', autoSuche: false })");
  await werte(swS, "(() => { globalThis.__icons = []; const echt = chrome.action.setIcon.bind(chrome.action); chrome.action.setIcon = (d) => { __icons.push([d.tabId, d.path[16]]); return echt(d); }; })()");

  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
  const tab = await verbinde(targetId);
  ereignisse.push((m) => {
    if (m.method !== 'Fetch.requestPaused' || m.sessionId !== tab) return;
    const nr = m.params.request.url.match(/\/(\d{10})-/)[1];
    cdp('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }], body: Buffer.from((/^35000009\d\d$/.test(nr) ? testfall(anzeige) : nr === '3500000899' ? anzeige.replaceAll('voll funktionsfähig', 'Versand per Spedition, Zoll zahlt der Käufer.') : anzeige).replaceAll('3582865528', nr)).toString('base64') }, tab).catch(() => {});
  });
  await cdp('Fetch.enable', { patterns: [{ urlPattern: 'https://www.kleinanzeigen.de/*', resourceType: 'Document' }] }, tab);
  await cdp('Page.enable', {}, tab);
  const oeffne = async (nr) => { await cdp('Page.navigate', { url: `https://www.kleinanzeigen.de/s-anzeige/test/${nr}-227-1916` }, tab); await warte(4500); };
  // Die Abschnitte starten zugeklappt; zum Lesen des ganzen Texts werden sie aufgeklappt
  const panel = () => werte(tab, "(() => { document.querySelectorAll('#ac-panel .ac-klapp').forEach((d) => { d.open = true; }); return document.querySelector('#ac-panel')?.innerText ?? ''; })()");
  const suchbereich = () => werte(tab, "(() => { const s = document.querySelector('#ac-panel .ac-suche .ac-klapp-inhalt'); return s ? s.textContent.trim() : ''; })()");
  const klick = async (ms = 2500) => {
    await werte(tab, "document.querySelector('#ac-panel .ac-suchen').click()");
    await warte(ms);
    // Bei langsamer Bildverarbeitung den laufenden Auftrag abwarten, nie erneut klicken.
    for (let i = 0; i < 40 && (await suchbereich()).includes('Suche läuft'); i++) await warte(250);
  };

  await oeffne('3582865528');
  pruefe('Button vorhanden', (await suchbereich()) === 'Ähnliche Anzeigen suchen', await panel());
  pruefe('nichts gesucht ohne Klick', (await werte(swS, "chrome.storage.local.get(null).then((a) => Object.keys(a).sort().join())")) === 'autoSuche,backendUrl,sprache');
  pruefe('Automatisches Panel mit Statuslogo, Score und beschrifteten Aktionen', await werte(tab, `(() => {
    const p = document.querySelector('#ac-panel');
    const bild = p.querySelector('.ac-marke img');
    return bild.naturalWidth === 48 && p.classList.contains('ac-' + bild.src.split('/').pop().split('-')[0])
      && !!p.querySelector('.ac-optionen[aria-label]') && !!p.querySelector('.teilaktion button')
      && /^\\d+$/.test(p.querySelector('.ac-zahl').textContent);
  })()`));
  pruefe('Einklappen und Aufklappen mit Fokus und unverändertem Score', await werte(tab, `(() => {
    const p = document.querySelector('#ac-panel'), taste = p.querySelector('.ac-einklappen');
    const inhalt = p.querySelector('.ac-inhalt'), score = p.querySelector('.ac-zahl');
    taste.focus(); taste.click();
    const zu = taste.getAttribute('aria-expanded') === 'false' && !inhalt.offsetHeight && score.offsetHeight;
    taste.click();
    return !!zu && taste === document.activeElement && taste.getAttribute('aria-expanded') === 'true' && inhalt.offsetHeight > 0;
  })()`));

  await klick(3000);
  const blockiert = await suchbereich();
  pruefe('Fehler ohne Netz', blockiert.includes('Kleinanzeigen ist nicht erreichbar.') && blockiert.includes('Ähnliche Anzeigen suchen'), blockiert);
  await klick(1000);
  pruefe('10-Sekunden-Sperre', /Bitte noch \d+ Sekunden warten/.test(await suchbereich()), await suchbereich());
  await warte(9500);

  // Ab jetzt beantwortet eine Attrappe im Worker Suche und Bilder
  await werte(swS, `globalThis.__vkSeite = ${JSON.stringify(verkaeuferSeite)}`);
  await werte(swS, `(() => {
    const seite = ${JSON.stringify(suchseite)};
    const eigene = ['5da0f258-1064-4c31-a6d1-90a80aad0105', 'ab9b77b7-2258-4780-b730-b6f279c9245b'];
    const e = AnzeigenCheck.suche.leseErgebnisse(seite);
    const kennung = (u) => u.split('?')[0].split('/').pop();
    // 2. Ergebnis zeigt das erste Foto der Anzeige, das Ergebnis desselben Verkäufers das zweite
    const alias = { [kennung(e[1].bildUrl)]: eigene[0], [kennung(e.find((x) => x.adId === '${SELBER}').bildUrl)]: eigene[1] };
    globalThis.__p = { suchen: [], bilder: [], fotoTreffer: e[1].adId, antwort: 200 };
    const echt = globalThis.fetch.bind(globalThis);
    globalThis.fetch = async (url, o) => {
      if (url.startsWith('http://127.0.0.1')) return echt(url, o);
      if (url.includes('s-bestandsliste')) { globalThis.__vk = (globalThis.__vk || 0) + 1; globalThis.__vkUrl = url; return new Response(globalThis.__vkSeite); }
      if (url.includes('s-suchanfrage')) { __p.suchen.push([url, o.credentials, Date.now()]); return new Response(seite, { status: __p.antwort }); }
      __p.bilder.push(url);
      const saat = alias[kennung(url)] || kennung(url);
      let z = 2166136261; for (const c of saat) z = Math.imul(z ^ c.charCodeAt(0), 16777619);
      const r = () => { z = Math.imul(z ^ (z >>> 15), 2246822519); z = Math.imul(z ^ (z >>> 13), 3266489917); return ((z ^= z >>> 16) >>> 0) / 4294967296; };
      const c = new OffscreenCanvas(400, 300); const g = c.getContext('2d'); g.fillStyle = '#888'; g.fillRect(0, 0, 400, 300);
      for (let i = 0; i < 40; i++) { g.fillStyle = 'rgb(' + (r() * 256 | 0) + ',' + (r() * 256 | 0) + ',' + (r() * 256 | 0) + ')'; g.fillRect(r() * 360, r() * 270, r() * 200, r() * 150); }
      return new Response(await c.convertToBlob());
    };
  })()`);

  // Fehler ohne Sperre (500): Meldung, nicht gemerkt
  await werte(swS, '__p.antwort = 500');
  await klick(2000);
  pruefe('abgelehnt (500)', (await suchbereich()).includes('abgelehnt (HTTP 500)'), await suchbereich());
  pruefe('Fehlgeschlagener Preisvergleich ist als nicht verfügbar markiert', await werte(tab, "document.querySelector('#ac-panel .ac-suche summary .ac-zeile-wert').textContent") === 'nicht verfügbar');
  pruefe('Fehlschlag wird nicht gemerkt', (await werte(swS, "chrome.storage.local.get('suche:3582865528').then((a) => Object.keys(a).length)")) === 0);
  await warte(10500);
  // Sperrseite (429): Hinweis, 30 Minuten Pause, danach kein Abruf mehr
  await werte(swS, '__p.antwort = 429');
  await klick(2000);
  const sperrText = await suchbereich();
  const sperre = await werte(swS, "chrome.storage.local.get('kleinanzeigenSperre').then((a) => a.kleinanzeigenSperre - Date.now())");
  pruefe('429: Hinweis „schränkt gerade Abrufe ein“', sperrText.includes('schränkt gerade Abrufe ein'), sperrText);
  pruefe('429: Pause etwa 30 Minuten', sperre > 29 * 60000 && sperre <= 30 * 60000, sperre);
  const vorSperre = (await werte(swS, '__p.suchen.length'));
  await warte(10500);
  await klick(2000);
  pruefe('während der Pause: kein Abruf', (await werte(swS, '__p.suchen.length')) === vorSperre && (await suchbereich()).includes('schränkt gerade Abrufe ein'), [await werte(swS, '__p.suchen.length'), vorSperre, await suchbereich()]);
  await werte(swS, "chrome.storage.local.remove(['kleinanzeigenSperre', 'kleinanzeigenAbrufe'])");
  await warte(10500);
  await werte(swS, '__p.antwort = 200');
  await klick(6000);
  const ergebnis = await suchbereich();
  const gespeichert = await werte(swS, "chrome.storage.local.get('suche:3582865528').then((a) => a['suche:3582865528'])");
  console.log('--- Panel nach der Suche ---\n' + (await panel()) + '\n----------------------------');
  const p = await werte(swS, '__p');
  pruefe('Suchbegriff', decodeURIComponent(p.suchen.at(-1)[0].split('keywords=')[1]) === 'Nintendo Switch Zelda Tears Kingdom', p.suchen.at(-1)[0]);
  pruefe('mit Cookies', p.suchen.at(-1)[1] === 'include');
  pruefe('Bildgröße $_59', p.bilder.filter((u) => !u.startsWith('/icons/')).every((u) => u.includes('$_59')), p.bilder.filter((u) => !u.includes('$_59')));
  pruefe('alle Ergebnisse geprüft', gespeichert?.geprueft === 27 && gespeichert.fehlendeFotos === 0, gespeichert && [gespeichert.geprueft, gespeichert.fehlendeFotos]);
  const t = gespeichert?.treffer ?? [];
  pruefe('Foto-Treffer fremd zuerst', t[0]?.adId === p.fotoTreffer && t[0].gleichesFoto && !t[0].gleicherVerkaeufer && t[0].distanz === 0, t[0]);
  const selber = t.find((x) => x.adId === SELBER);
  pruefe('selber Verkäufer markiert, am Ende', selber?.gleicherVerkaeufer && selber.gleichesFoto && t.at(-1) === t.at(-1) && t.indexOf(selber) === t.length - 1, t.map((x) => x.adId));
  pruefe('keine falschen Foto-Treffer', t.filter((x) => x.gleichesFoto).length === 2, t.filter((x) => x.gleichesFoto));
  pruefe('Score mit +35 und Hinweis', ergebnis.includes('ähnliches Foto') && (await panel()).includes('−35') && (await panel()).includes('desselben Verkäufers'));
  pruefe('Vertrauens-Score', /Vertrauens-Score: 65 von 100/.test(await panel()) && !(await panel()).includes('Risiko') && (await werte(tab, "document.querySelector('#ac-panel .ac-zahl').textContent")) === '65' && (await werte(tab, "document.querySelector('#ac-panel').className")).includes('ac-gelb'), await panel());
  pruefe('Links und Bilder sicher', await werte(tab, "[...document.querySelectorAll('.ac-treffer a')].every((a) => a.href.startsWith('https://www.kleinanzeigen.de/s-anzeige/') && a.target === '_blank') && document.querySelectorAll('.ac-treffer img').length > 0"));
  const bild = await cdp('Page.captureScreenshot', {}, tab);
  fs.writeFileSync(path.join(S, 'panel.png'), Buffer.from(bild.data, 'base64'));

  const vorher = (await werte(swS, '__p.suchen.length'));
  await oeffne('3582865528');
  await warte(1000);
  pruefe('nach Neuladen gespeichert angezeigt', (await suchbereich()).includes('Gesucht nach') && (await panel()).includes('−35'), await suchbereich());
  pruefe('ohne neue Suche', (await werte(swS, '__p.suchen.length')) === vorher);
  const nochmal = await werte(tab, "document.querySelector('#ac-panel .ac-suche .ac-suchen')");
  pruefe('kein zweiter Suchbutton', !nochmal);

  // Zwei verschiedene Anzeigen gleichzeitig: nur eine darf suchen
  await warte(10500);
  await oeffne('3582865530');
  await oeffne('3582865531');
  const beide = await werte(extS, 'null');
  const opt = await cdp('Target.createTarget', { url: `chrome-extension://${id}/options/options.html` });
  await warte(1200);
  const optS = await verbinde(opt.targetId);
  const doppelt = await werte(optS, `Promise.all(['700001', '700002', '700001'].map((anzeigenId) => chrome.runtime.sendMessage({ typ: 'ac:suchen', anzeige: { anzeigenId, titel: 'Nintendo Switch Zelda', bilder: null, verkaeufer: { id: '1' } } })))`);
  pruefe('gleichzeitig: eine sucht, eine wartet', doppelt[0].ok && doppelt[1].wartenSekunden > 0 && doppelt[2].ok && (await werte(swS, '__p.suchen.length')) === vorher + 1, doppelt.map((d) => [d.ok, d.wartenSekunden]));
  pruefe('ohne eigene Fotos', doppelt[0].daten.fotosVerglichen === false, doppelt[0].daten.fotosVerglichen);
  await werte(optS, "document.getElementById('leeren').click()");
  await warte(500);
  pruefe('Leeren entfernt Suchergebnisse', (await werte(swS, "chrome.storage.local.get(null).then((a) => Object.keys(a).filter((k) => k.startsWith('suche:')).length)")) === 0);

  // Rückfallprüfung Phase 2: der Datenbank-Abgleich schickt weiterhin die Foto-Hashes
  let koerper = null;
  const server = require('http').createServer((q, a) => {
    a.setHeader('Access-Control-Allow-Origin', '*'); a.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (q.method === 'OPTIONS') return a.end();
    let b = ''; q.on('data', (d) => { b += d; }); q.on('end', () => { koerper = JSON.parse(b); a.end(JSON.stringify({ ok: true, data: { imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0 } })); });
  }).listen(0, '127.0.0.1');
  await new Promise((f) => server.on('listening', f));
  await werte(swS, `chrome.storage.local.set({ backendUrl: 'http://127.0.0.1:${server.address().port}' })`);
  const check = await werte(optS, `chrome.runtime.sendMessage({ typ: 'ac:pruefen', anzeige: { anzeigenId: '700009', titel: 'Nintendo Switch Zelda', beschreibung: null, preisCent: 100, preisTyp: 'festpreis', kategorie: ['A'], plz: '58239', verkaeufer: { id: '1', name: 'x', aktivSeit: '2020-01-01' }, bilder: ['https://img.kleinanzeigen.de/a/eins?rule=$_59.AUTO', 'https://img.kleinanzeigen.de/a/zwei?rule=$_59.AUTO'] } })`);
  pruefe('Datenbank-Abgleich unverändert', check.ok && check.fehlendeFotos === 0 && koerper?.imageHashes.length === 2 && koerper.imageHashes.every((h) => /^[0-9a-f]{16}$/.test(h)) && !('id' in koerper) && !JSON.stringify(koerper).includes('"x"'), [check, koerper]);
  server.close();

  // Die geprüfte Anzeige hat eine niedrigere ID als alle Treffer: Original
  await warte(10500);
  await oeffne('3500000001');
  await klick(6000);
  const og = await panel();
  pruefe('Original über Suche', og.includes('evtl. ist diese Anzeige das Original') && og.includes('−15') && !og.includes('−35') && og.includes('Vertrauens-Score: 100 von 100'), og);

  // Herstellerfoto: zwei fremde Verkäufer zeigen das erste Foto der Anzeige
  await werte(swS, "chrome.storage.local.set({ backendUrl: '' })");
  // Die Suchseite nennt bei zwei Ergebnissen die Bildadresse des ersten eigenen Fotos (jede Adresse
  // wird nur einmal geladen, ein anderer Inhalt unter derselben Adresse käme deshalb nicht an)
  await werte(swS, `(() => { const vorher = globalThis.fetch; const s = ${JSON.stringify(suchseite)}; const e = AnzeigenCheck.suche.leseErgebnisse(s);
    const k = (u) => u.split('?')[0].split('/').pop(); const eigen = '5da0f258-1064-4c31-a6d1-90a80aad0105';
    const geaendert = s.split(k(e[1].bildUrl)).join(eigen).split(k(e[2].bildUrl)).join(eigen);
    globalThis.fetch = (url, o) => (url.includes('s-suchanfrage') ? vorher(url, o).then((r) => new Response(geaendert, { status: r.status })) : vorher(url, o)); })()`);
  await werte(swS, "chrome.storage.local.get(null).then((a) => chrome.storage.local.remove(Object.keys(a).filter((k) => k.startsWith('anfrage:'))))");
  await warte(10500);
  await oeffne('3582865540');
  await klick(6000);
  const her = await panel();
  pruefe('Herstellerfoto', her.includes('Ähnliche Fotos bei mehreren Anbietern – evtl. Herstellerfoto') && her.includes('−5') && !her.includes('−35') && her.includes('Vertrauens-Score: 100 von 100'), her);
  console.log(her.split('Ähnliche Anzeigen')[0]);
  const popup = await cdp('Target.createTarget', { url: `chrome-extension://${id}/popup/popup.html` });
  await warte(800);
  const popS = await verbinde(popup.targetId);
  pruefe('Popup lädt', (await werte(popS, 'document.body.innerText')).includes('TagCheck'));
  // Nur im Popup, mit synthetischem Text. Keine Übernahme aus der aktiven Seite.
  pruefe('Popup: Chat startet leer und eingeklappt', await werte(popS, "!document.querySelector('#chat-bereich').open && !document.querySelector('#chat-text').value"));
  pruefe('Popup hell: Beta nur am Chat', await werte(popS, "document.querySelectorAll('.chat-beta').length === 1 && document.querySelector('#chat-bereich summary .chat-beta').offsetWidth > 0 && document.querySelector('#chat-bereich summary').textContent.trim() === 'Chat prüfen · Beta'"));
  const vorChat = await werte(popS, "document.querySelector('#zahl').textContent");
  // Die Systemzwischenablage des Nutzers bleibt unberührt.
  await werte(popS, "window.__kopien = []; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => window.__kopien.push(text) } }); 'ok'");
  await werte(popS, "document.querySelector('#chat-bereich').open = true; document.querySelector('#chat-text').value = '<img src=x onerror=alert(1)> Nur Vorkasse! https://dhl.fake.invalid'; 'ok'");
  pruefe('Popup: vor Bestätigung kein Ergebnis', await werte(popS, "!document.querySelector('#chat-ergebnis').textContent"));
  await werte(popS, "document.querySelector('#chat-start').click(); 'ok'");
  pruefe('Popup: lokales Ergebnis ohne fremdes HTML und ohne Nachricht', await werte(popS, "document.querySelector('#chat-ergebnis').dataset.risiko === 'Hoch' && !document.querySelector('#chat-text').value && !document.querySelector('#chat img, #chat a') && !document.querySelector('#chat').textContent.includes('fake.invalid')"));
  pruefe('Popup: Anzeigen-Score unverändert', await werte(popS, "document.querySelector('#zahl').textContent") === vorChat);
  pruefe('Popup: keine automatische Kopie', await werte(popS, "window.__kopien.length === 0"));
  await werte(popS, "document.querySelector('#chat .teilaktion button').click(); 'ok'");
  pruefe('Popup: Chat nur als Kurztext ohne Nachricht, Linkziel oder Score', await werte(popS, "window.__kopien.length === 1 && window.__kopien[0].includes('Hohes Betrugsrisiko') && window.__kopien[0].includes('https://tagcheck.info/') && !/fake.invalid|onerror|<img|100|Score/.test(window.__kopien[0])"));
  await werte(popS, "document.querySelector('#chat-neu').click(); document.querySelector('#chat-text').value = 'Testnachricht'; document.querySelector('#chat-bereich').open = false; 'ok'");
  await warte(150);
  pruefe('Popup: Zuklappen entfernt Eingabe und Ergebnis', await werte(popS, "!document.querySelector('#chat-text').value && !document.querySelector('#chat-ergebnis').textContent"));
  await werte(popS, "document.querySelector('#chat-bereich').open = true; document.querySelector('#chat-text').value = 'Die Kauffunktion ist nicht eingerichtet.'; document.querySelector('#chat-start').click(); 'ok'");
  pruefe('Popup: Klärung und Beta trotz neutraler Stufe sichtbar', await werte(popS,
    "document.querySelector('#chat-ergebnis').dataset.risiko==='Neutral' && document.querySelector('#chat-ergebnis strong').innerText==='Zahlungsweise klären' && document.querySelector('#chat-ergebnis strong').offsetHeight>0 && document.querySelector('#chat-bereich .chat-beta').offsetWidth>0"));
  await werte(popS, "document.querySelector('#chat-bereich').open = false; 'ok'");
  await warte(150);

  // Datenbank meldet: diese Anzeige war zuerst da
  const server2 = require('http').createServer((q, a) => {
    a.setHeader('Access-Control-Allow-Origin', '*'); a.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (q.method === 'OPTIONS') return a.end();
    let k = ''; q.on('data', (d) => { k += d; }); q.on('end', () => { if (q.url.includes('action=sentences')) return a.end(JSON.stringify({ ok: true, data: { sentenceMatches: [] } })); const h = JSON.parse(k).imageHashes; a.end(JSON.stringify({ ok: true, data: { imageMatches: [{ adId: '3999999999', sameSeller: false, distance: 0, sellerRef: 1, photos: [h[1]], selfFirst: true }], textMatches: [], priceMedian: null, priceCount: 0 } })); });
  }).listen(0, '127.0.0.1');
  await new Promise((f) => server2.on('listening', f));
  await werte(swS, `chrome.storage.local.set({ backendUrl: 'http://127.0.0.1:${server2.address().port}' })`);
  // Die Fotos müssen sich unterscheiden und ladbar sein
  await werte(swS, `(() => { globalThis.fetch = ((vorher) => (url, o) => vorher(url, o))(globalThis.fetch); })()`);
  await oeffne('3582865550');
  await warte(2000);
  const o = await panel();
  pruefe('Original-Hinweis', o.includes('Ähnliches Foto in einem neueren Angebot – evtl. ist diese Anzeige das Original') && o.includes('−15') && !o.includes('−35') && o.includes('Etablierter Verkäufer') && o.includes('Vertrauens-Score: 100 von 100'), o);
  server2.close();

  // Testfall des Nutzers mit der echten Erweiterung
  await werte(swS, "chrome.storage.local.set({ backendUrl: '', autoSuche: true })");
  await werte(swS, `(() => { const vorher = globalThis.fetch; globalThis.fetch = (url, o) => (url.includes('s-suchanfrage') && url.includes('PlayStation') ? Promise.resolve((globalThis.__ps = (globalThis.__ps || 0) + 1, new Response(${JSON.stringify(psSeite)}, { status: globalThis.__psStatus || 200 }))) : vorher(url, o)); })()`);
  await warte(10500);
  await cdp('Page.bringToFront', {}, tab);
  await oeffne('3500000999');
  await warte(3000);
  pruefe('Testfall: automatisch gesucht, ohne Klick', (await werte(swS, 'globalThis.__ps')) === 1 && (await panel()).includes('Automatisch gesucht (Preisvergleich).'), await panel());
  pruefe('Zeile Preisvergleich mit Marktpreis kurz rechts', (await werte(tab, "document.querySelector('#ac-panel .ac-suche summary .ac-zeile-wert').textContent")).replace(/\u00a0/g, ' ') === 'Ø 625 € · 7 Angebote', await werte(tab, "document.querySelector('#ac-panel .ac-suche summary').textContent"));
  const nach = (await panel()).replace(/ /g, ' ');
  console.log('--- Testfall nach der Suche ---\n' + nach.split('Datenbank-Abgleich')[0]);
  pruefe('Testfall: rot mit 40', nach.includes('Vertrauens-Score: 35 von 100') && nach.includes('Hohes Risiko') && (await werte(tab, "document.querySelector('#ac-panel').className")).includes('ac-rot'), nach);
  pruefe('Testfall: Gründe', nach.includes('Preis deutlich unter vergleichbaren Angeboten (Median 625 €)') && nach.includes('Mögliches gehacktes Konto') && nach.includes('Freunde und Familie') && !nach.includes('Etablierter Verkäufer') && !nach.includes('+10'), nach);
  pruefe('Testfall: Preiszeile', nach.includes('Median 625 € aus 7 vergleichbaren Angeboten'), nach);
  await cdp('Page.bringToFront', {}, tab);
  await warte(500);
  const testbild = await cdp('Page.captureScreenshot', {}, tab);
  await werte(tab, "document.querySelector('#ac-panel .ac-inhalt').scrollTop = 0"); fs.writeFileSync(path.join(S, 'testfall.png'), Buffer.from(testbild.data, 'base64'));

  const ps = () => werte(swS, 'globalThis.__ps');
  await oeffne('3500000999');
  await warte(1000);
  pruefe('Neuladen: gespeichert, keine neue Suche', (await ps()) === 1 && (await panel()).includes('Vertrauens-Score: 35 von 100'), await panel());

  // Zwei Warn-Anzeigen kurz nacheinander: Mindestabstand gilt auch automatisch
  await warte(10500);
  await werte(swS, "chrome.storage.local.get(null).then((a) => chrome.storage.local.remove(Object.keys(a).filter((k) => k.startsWith('anfrage:'))))");
  await oeffne('3500000997');
  await werte(swS, "chrome.storage.local.get(null).then((a) => chrome.storage.local.remove(Object.keys(a).filter((k) => k.startsWith('anfrage:'))))");
  await oeffne('3500000998');
  const wartend = await panel();
  pruefe('Sperre: Wartemeldung, noch nicht gesucht', (await ps()) === 2 && /Die Suche startet in \d+ Sekunden/.test(wartend) && wartend.includes('Vertrauens-Score: 69 von 100'), [await ps(), wartend]);
  await warte(10000);
  pruefe('Sperre: danach von selbst gesucht', (await ps()) === 3 && (await panel()).includes('Vertrauens-Score: 35 von 100'), [await ps(), await panel()]);
  const zeiten = await werte(swS, "chrome.storage.local.get(['suche:3500000997', 'suche:3500000998']).then((a) => a['suche:3500000998'].zeit - a['suche:3500000997'].zeit)");
  pruefe('mindestens 10 Sekunden Abstand', zeiten >= 10000, zeiten);

  // Abgelehnte automatische Suche wird nicht wiederholt
  await warte(10500);
  await werte(swS, 'globalThis.__psStatus = 500');
  await werte(swS, "chrome.storage.local.get(null).then((a) => chrome.storage.local.remove(Object.keys(a).filter((k) => k.startsWith('anfrage:'))))");
  await oeffne('3500000996');
  await warte(1000);
  pruefe('abgelehnt: Meldung', (await ps()) === 4 && (await panel()).includes('abgelehnt (HTTP 500)') && (await panel()).includes('Vertrauens-Score: 69 von 100'), [await ps(), await panel()]);
  await warte(10500);
  await oeffne('3500000996');
  await warte(2000);
  const erneut = await suchbereich();
  pruefe('abgelehnt: kein zweiter Automatik-Versuch', (await ps()) === 4 && erneut === 'Ähnliche Anzeigen suchen', [await ps(), erneut]);
  await werte(swS, 'globalThis.__psStatus = 200');
  await werte(swS, "chrome.storage.local.get(null).then((a) => chrome.storage.local.remove(Object.keys(a).filter((k) => k.startsWith('anfrage:'))))");
  await klick(3000);
  pruefe('von Hand geht es weiterhin', (await ps()) === 5 && (await panel()).includes('Vertrauens-Score: 35 von 100') && !(await suchbereich()).includes('Automatisch gesucht'), [await ps(), await panel()]);

  // Tab im Hintergrund sucht erst, wenn er sichtbar wird
  await warte(10500);
  const vorne = await cdp('Target.createTarget', { url: `chrome-extension://${id}/popup/popup.html` });
  await cdp('Target.activateTarget', { targetId: vorne.targetId });
  await warte(500);
  const sicht = await werte(tab, 'document.visibilityState');
  await werte(swS, "chrome.storage.local.get(null).then((a) => chrome.storage.local.remove(Object.keys(a).filter((k) => k.startsWith('anfrage:'))))");
  await oeffne('3500000995');
  await warte(1500);
  if (sicht === 'hidden') {
    pruefe('Hintergrund-Tab sucht nicht', (await ps()) === 5, await ps());
    await cdp('Target.activateTarget', { targetId });
    await warte(3000);
    pruefe('beim Sichtbarwerden wird gesucht', (await ps()) === 6, await ps());
  } else console.log('HINWEIS Hintergrund-Tab nicht prüfbar, Sichtbarkeit:', sicht);
  const keineMerker = await werte(swS, "chrome.storage.local.get(null).then((a) => Object.keys(a).filter((k) => ['autosuche:3582865528', 'autosuche:3582865530', 'autosuche:3582865531', 'autosuche:3500000001'].includes(k)))");
  pruefe('unauffällige Anzeigen nie automatisch', keineMerker.length === 0, keineMerker);

  // Schalter für die automatische Suche
  const alle = () => werte(swS, '__p.suchen.length + globalThis.__ps');
  await werte(swS, 'globalThis.__psStatus = 200');
  const einst = await cdp('Target.createTarget', { url: `chrome-extension://${id}/options/options.html` });
  await warte(1200);
  const eS = await verbinde(einst.targetId);
  const stelle = async (an) => { await werte(eS, `(async () => { document.getElementById('autosuche').checked = ${an}; document.querySelector('[type=submit]').click(); await new Promise((r) => setTimeout(r, 500)); })()`); };
  pruefe('Schalter vorhanden, Standard an', await werte(eS, "document.getElementById('autosuche').checked && document.body.innerText.includes('Preisvergleich automatisch durchführen')"));
  await stelle(false);
  pruefe('gespeichert: aus', (await werte(swS, "chrome.storage.local.get('autoSuche').then((a) => a.autoSuche)")) === false);
  await warte(10500);
  await cdp('Page.bringToFront', {}, tab);
  let vor = await alle();
  await oeffne('3500000994');
  await warte(2000);
  pruefe('aus: keine automatische Suche', (await alle()) === vor && (await suchbereich()) === 'Ähnliche Anzeigen suchen', [await alle(), vor, await suchbereich()]);
  const direkt = await werte(eS, "chrome.runtime.sendMessage({ typ: 'ac:suchen', automatisch: true, anzeige: { anzeigenId: '700777', titel: 'Nintendo Switch Zelda', bilder: null, verkaeufer: {} } })");
  pruefe('aus: auch der Hintergrund lehnt ab', direkt.abgeschaltet === true && (await alle()) === vor, direkt);
  pruefe('aus: kein Vermerk', (await werte(swS, "chrome.storage.local.get(['autosuche:3500000994', 'autosuche:700777']).then((a) => Object.keys(a).length)")) === 0);
  await werte(swS, "chrome.storage.local.get(null).then((a) => chrome.storage.local.remove(Object.keys(a).filter((k) => k.startsWith('anfrage:'))))");
  await klick(3000);
  pruefe('aus: von Hand geht es', (await alle()) === vor + 1 && (await panel()).includes('Vertrauens-Score: 35 von 100'), [await alle(), vor, await panel()]);
  await stelle(true);
  await warte(10500);
  await cdp('Page.bringToFront', {}, tab);
  vor = await alle();
  await werte(swS, "chrome.storage.local.get(null).then((a) => chrome.storage.local.remove(Object.keys(a).filter((k) => k.startsWith('anfrage:'))))");
  await oeffne('3500000993');
  await warte(2000);
  pruefe('wieder an: sucht von selbst', (await alle()) === vor + 1, [await alle(), vor]);
  await warte(10500);
  const vkVorSp = await werte(swS, 'globalThis.__vk || 0');
  await oeffne('3500000899');
  await warte(2500);
  const sp = await panel();
  pruefe('Spedition/Zoll: Punkte ja, Verkäuferliste nicht automatisch', (await werte(swS, 'globalThis.__vk || 0')) === vkVorSp && sp.includes('„Zoll“') && sp.includes('„Spedition“') && sp.includes('−10'), [vkVorSp, sp]);

  // Screenshots: Optionen, Popup, Bildersuche
  const schnappschuss = async (sitzung, datei, breite, hoehe) => {
    await cdp('Page.enable', {}, sitzung);
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: hoehe, deviceScaleFactor: 1, mobile: false }, sitzung);
    await warte(300);
    const b = await cdp('Page.captureScreenshot', {}, sitzung);
    fs.writeFileSync(path.join(S, datei), Buffer.from(b.data, 'base64'));
  };
  const opt2 = await cdp('Target.createTarget', { url: 'chrome-extension://' + id + '/options/options.html' });
  await warte(1000);
  await schnappschuss(await verbinde(opt2.targetId), 'optionen.png', 760, 900);
  const pop2 = await cdp('Target.createTarget', { url: 'chrome-extension://' + id + '/popup/popup.html' });
  await warte(800);
  const pop2S = await verbinde(pop2.targetId);
  await werte(pop2S, `(() => { const $ = (x) => document.getElementById(x); $('meldung').hidden = true; $('ergebnis').hidden = false;
    $('kopf').className = 'kopf rot'; $('urteilzeile').hidden = false; $('ampeltext').textContent = 'Hohes Risiko'; $('zahl').textContent = '40';
    $('titel').textContent = 'Sony PlayStation 5 Digital Edition 825GB';
    $('gruende').innerHTML = '<li class=risiko><span>Zahlung per „Freunde und Familie“ im Text.</span><span class=punkte>−20</span></li><li class=info><span>Hinweis auf ähnliches Foto beim selben Verkäufer.</span><span class=punkte>Info</span></li><li class=entlastung><span>Etablierter Verkäufer.</span><span class=punkte>+10</span></li>'; })()`);
  await schnappschuss(pop2S, 'popup.png', 320, 440);
  const pruefeFusszeile = async (sitzung, sprache, anfang) => {
    const zustand = await werte(sitzung, `(() => {
      const links = document.querySelectorAll('a[href*="ko-fi"]');
      const a = links[0];
      const stil = getComputedStyle(a);
      return {
        einzeln: links.length === 1 && a === document.querySelector('footer > :last-child'),
        ziel: a.href === 'https://ko-fi.com/tagcheck' && a.target === '_blank' &&
          a.relList.contains('noopener') && a.relList.contains('noreferrer'),
        text: a.textContent, dezent: stil.position === 'static' && parseFloat(stil.fontSize) <= 12 &&
          stil.animationName === 'none' && a.offsetWidth > 0 && document.documentElement.scrollWidth <= 320 &&
          a.getBoundingClientRect().top >= document.querySelector('#chat-bereich').getBoundingClientRect().bottom,
        lokal: !performance.getEntriesByType('resource').some(e => e.name.includes('ko-fi.com'))
      };
    })()`);
    pruefe('Popup ' + sprache + ': eine dezente Fußzeile unter allen Funktionen', zustand.einzeln && zustand.dezent && zustand.text.startsWith(anfang), zustand);
    pruefe('Popup ' + sprache + ': sicherer neuer Tab, kein automatischer Ko-fi-Abruf', zustand.ziel && zustand.lokal);
  };
  await pruefeFusszeile(pop2S, 'hell', '☕ TagCheck ist kostenlos.');
  await cdp('Page.bringToFront', {}, tab);
  await oeffne('3582865528');
  await werte(tab, "document.getElementById('ac-bildersuche').scrollIntoView()");
  await schnappschuss(tab, 'leiste.png', 1000, 700);

  // ---------- Status-Icons ----------
  const letztesIcon = () => werte(swS, '(globalThis.__icons.at(-1) || [])[1] || null');
  await werte(swS, "chrome.storage.local.set({ backendUrl: '' })");
  await cdp('Page.bringToFront', {}, tab);
  await oeffne('3500000999');
  await warte(2500);
  pruefe('Panel: roter Kopf', (await werte(tab, "document.getElementById('ac-panel').classList.contains('ac-rot') && getComputedStyle(document.querySelector('#ac-panel .ac-kopf')).backgroundColor")) === 'rgb(255, 240, 237)');
  pruefe('Toolbar: rot', (await letztesIcon()) === '/icons/rot-16.png', await werte(swS, 'globalThis.__icons.slice(-4)'));
  const tabId = (await werte(swS, 'globalThis.__icons.at(-1)'))[0];
  await oeffne('3582865528');
  await warte(1500);
  pruefe('Toolbar: grün', (await letztesIcon()) === '/icons/gruen-16.png' && (await werte(tab, "document.getElementById('ac-panel').classList.contains('ac-gruen')")), await werte(swS, 'globalThis.__icons.slice(-3)'));
  await werte(tab, "history.pushState({}, '', '/s-suche/k0')");
  await warte(2500);
  pruefe('Toolbar: neutral nach SPA-Wechsel zur Suche', (await letztesIcon()) === '/icons/neutral-16.png', await werte(swS, 'globalThis.__icons.slice(-3)'));
  await oeffne('3582865528');
  await warte(1500);
  await cdp('Page.navigate', { url: 'about:blank' }, tab);
  await warte(1500);
  const nachher = await werte(swS, 'globalThis.__icons.at(-1)');
  pruefe('Toolbar: neutral auf anderer Seite, gleicher Tab', nachher[1] === '/icons/neutral-16.png' && nachher[0] === tabId, nachher);
  const fremd = await werte(swS, `chrome.runtime.sendMessage === undefined`);


  // ---------- Englisch ----------
  const opt3 = await cdp('Target.createTarget', { url: 'chrome-extension://' + id + '/options/options.html' });
  await warte(1000);
  const o3 = await verbinde(opt3.targetId);
  pruefe('Optionen deutsch', (await werte(o3, "document.querySelector('h1').textContent")) === 'TagCheck – Einstellungen' && (await werte(o3, "document.getElementById('sprache').value")) === 'de');
  await cdp('Page.bringToFront', {}, tab);
  await oeffne('3500000999');
  await warte(2000);
  await werte(o3, "(() => { const s = document.getElementById('sprache'); s.value = 'en'; s.dispatchEvent(new Event('change')); })()");
  await warte(1500);
  pruefe('Optionen sofort englisch', (await werte(o3, "document.querySelector('h1').textContent + '|' + document.querySelector('[type=submit]').textContent + '|' + document.documentElement.lang")) === 'TagCheck – Settings|Save|en');
  const englisch = (await panel()).replace(/\u00a0/g, ' ');
  console.log('--- Panel englisch ---\n' + englisch.split('Similar listings')[0]);
  pruefe('Panel ohne Neuladen englisch', englisch.includes('Trust score: 35 of 100') && englisch.includes('High risk') && englisch.includes('Price well below comparable offers (median €625)') && englisch.includes('Possibly hacked account') && englisch.includes('Automatic assessment – not proof.'), englisch);
  pruefe('keine deutschen Reste', !/Vertrauens|Anzeige|Preis |Zahlung|Einschätzung|Gesucht|Datenbank/.test(englisch.replace(/Sony PlayStation[^\n]*/g, '').replace('TagCheck', '')), englisch);
  pruefe('keine rohen Schlüssel', !/\b[a-z]+[A-Z][a-zA-Z]+\b/.test(englisch.replace(/PlayStation|PlayStation 5/g, '')), englisch.match(/\b[a-z]+[A-Z][a-zA-Z]+\b/g));
  await cdp('Page.bringToFront', {}, tab);
  await warte(300);
  { await werte(tab, "document.querySelector('#ac-panel .ac-inhalt').scrollTop = 0"); const b = await cdp('Page.captureScreenshot', {}, tab); fs.writeFileSync(path.join(S, 'englisch.png'), Buffer.from(b.data, 'base64')); }
  const pop3 = await cdp('Target.createTarget', { url: 'chrome-extension://' + id + '/popup/popup.html' });
  await warte(1000);
  const p3 = await verbinde(pop3.targetId);
  pruefe('Popup englisch', (await werte(p3, "document.getElementById('einstellungen').textContent")) === 'Settings');
  pruefe('Popup englisch: Beta nur am Chat', await werte(p3, "document.querySelectorAll('.chat-beta').length === 1 && document.querySelector('#chat-bereich summary .chat-beta').offsetWidth > 0 && document.querySelector('#chat-bereich summary').textContent.trim() === 'Check chat · Beta'"));
  await schnappschuss(p3, 'popup-englisch.png', 320, 260);
  await pruefeFusszeile(p3, 'englisch', '☕ TagCheck is free.');
  pruefe('Popup: englisches grünes Urteil und Score-Hinweis', await werte(p3,
    "AnzeigenCheck.i18n.t('ampelGruen') === 'Looks normal' && AnzeigenCheck.i18n.t('popupScoreTitel').includes('Looks normal')"));
  const auto = await werte(o3, "(() => { const s = document.getElementById('sprache'); s.value = 'auto'; s.dispatchEvent(new Event('change')); return chrome.i18n.getUILanguage(); })()");
  await warte(1200);
  const erwartetAuto = auto.toLowerCase().startsWith('de') ? 'TagCheck – Einstellungen' : 'TagCheck – Settings';
  pruefe('Automatisch folgt der Browsersprache (' + auto + ')', (await werte(o3, "document.querySelector('h1').textContent")) === erwartetAuto);
  const ext2 = await werte(extS, "chrome.developerPrivate.getExtensionsInfo().then((l) => l.filter((x) => x.id === '" + id + "').map((x) => x.name + '|' + x.description))");
  pruefe('Name/Beschreibung aus _locales', ext2.length === 1 && !ext2[0].includes('__MSG_'), ext2);
  await werte(o3, "(() => { const s = document.getElementById('sprache'); s.value = 'de'; s.dispatchEvent(new Event('change')); })()");
  await warte(800);

  // ---------- Darstellung: Einstellungen, Popup und Panel ----------
  pruefe('Optionen: Darstellung „Wie System“ mit drei Werten', (await werte(o3, "document.getElementById('darstellung').value + '|' + [...document.getElementById('darstellung').options].map((o) => o.textContent).join(',')")) === 'system|Wie System,Hell,Dunkel');
  await werte(o3, "(() => { const s = document.getElementById('darstellung'); s.value = 'dunkel'; s.dispatchEvent(new Event('change')); })()");
  await warte(1200);
  pruefe('Optionen dunkel: sofort, gespeichert', (await werte(o3, "document.documentElement.classList.contains('dunkel') + '|' + getComputedStyle(document.querySelector('main')).backgroundColor")) === 'true|rgb(30, 33, 37)'
    && (await werte(swS, "chrome.storage.local.get('darstellung').then((w) => w.darstellung)")) === 'dunkel');
  // Nach dem Popup die Optionen sichtbar machen, damit Chrome den Screenshot zeichnet.
  await cdp('Page.bringToFront', {}, o3);
  { const b = await cdp('Page.captureScreenshot', {}, o3); fs.writeFileSync(path.join(S, 'optionen-dunkel.png'), Buffer.from(b.data, 'base64')); }
  pruefe('Panel dunkel ohne Neuladen', await werte(tab, "document.getElementById('ac-panel').classList.contains('ac-dunkel')"));
  const pop4 = await cdp('Target.createTarget', { url: 'chrome-extension://' + id + '/popup/popup.html' });
  await warte(1000);
  const p4 = await verbinde(pop4.targetId);
  pruefe('Popup dunkel', (await werte(p4, "document.documentElement.classList.contains('dunkel') + '|' + getComputedStyle(document.body).backgroundColor")) === 'true|rgb(30, 33, 37)');
  pruefe('Popup dunkel: Beta nur am Chat', await werte(p4, "document.querySelectorAll('.chat-beta').length === 1 && document.querySelector('#chat-bereich summary .chat-beta').offsetWidth > 0 && document.querySelector('#chat-bereich summary').textContent.trim() === 'Chat prüfen · Beta'"));
  await schnappschuss(p4, 'popup-dunkel.png', 320, 260);
  await pruefeFusszeile(p4, 'dunkel', '☕ TagCheck ist kostenlos.');
  await werte(o3, "(() => { const s = document.getElementById('darstellung'); s.value = 'system'; s.dispatchEvent(new Event('change')); })()");
  await warte(1500);
  pruefe('Optionen zurück auf „Wie System“ (hell)', !(await werte(o3, "document.documentElement.classList.contains('dunkel')")) && !(await werte(tab, "document.getElementById('ac-panel').classList.contains('ac-dunkel')")));

  // ---------- Weitere Anzeigen des Verkäufers ----------
  const vk = () => werte(swS, 'globalThis.__vk || 0');
  const abschnittText = () => werte(tab, "document.querySelector('#ac-panel .ac-verkaeufer')?.textContent.replace(/\\s+/g, ' ').trim() ?? ''");
  const kurzVk = () => werte(tab, "document.querySelector('#ac-panel .ac-verkaeufer summary')?.textContent.trim() ?? ''");
  await werte(swS, "chrome.storage.local.get(null).then((a) => chrome.storage.local.remove(Object.keys(a).filter((k) => /^(auto)?verkaeufer:/.test(k))))");
  console.log('Abrufe der Verkäuferseite bisher (automatisch bei Warnsignal-Anzeigen):', await vk());
  await warte(10500);
  await cdp('Page.bringToFront', {}, tab);
  let vorVk = await vk();
  await oeffne('3582865528');
  await warte(2500);
  pruefe('Abschnitt da, ohne Warnsignal kein Abruf', (await abschnittText()).startsWith('Weitere Anzeigen (10)') && (await abschnittText()).includes('Weitere Anzeigen des Verkäufers prüfen') && (await vk()) === vorVk, [await abschnittText(), await vk(), vorVk]);
  pruefe('Abschnitt startet zugeklappt', !(await werte(tab, "document.querySelector('#ac-panel .ac-verkaeufer').open")));
  await werte(tab, "document.querySelector('#ac-panel .ac-verkaeufer summary').click()");
  await warte(300);
  await werte(tab, "document.querySelector('#ac-panel .ac-verkaeufer .ac-suchen').click()");
  await warte(3000);
  const vkText = (await abschnittText()).replace(/\u00a0/g, ' ');
  console.log('--- Weitere Anzeigen ---\n' + vkText);
  pruefe('per Button abgerufen', (await vk()) === vorVk + 1 && (await werte(swS, 'globalThis.__vkUrl')).endsWith('s-bestandsliste.html?userId=55207104'), [await vk(), vorVk]);
  pruefe('Zusammenfassung', /^Weitere Anzeigen \(\d+\)\d+ geprüft/.test(vkText) && /^Weitere Anzeigen \(\d+\)\d+ geprüft$/.test(await kurzVk()) && /11 Anzeigen am \d\d\.\d\d\.\d{4} geprüft/.test(vkText) && vkText.includes('Preise von 30 € bis 89 €') && vkText.includes('Neuwaren über 300 €: 0'), vkText);
  pruefe('Kellerräumung schlägt nicht an', !(await panel()).includes('Plötzlich viele') && !(await panel()).includes('Neuwaren über 300 € an'), await panel());
  const cache = await werte(swS, "chrome.storage.local.get('verkaeufer:55207104').then((a) => a['verkaeufer:55207104'])");
  pruefe('Cache: nur ID, Preis, Datum, Neuware, Gerät', cache && cache.anzeigen.length === 11 && Object.keys(cache.anzeigen[0]).sort().join() === 'adId,datum,geraet,neuware,preisCent,saetze', cache && Object.keys(cache.anzeigen[0]));
  pruefe('aufgeklappt bleibt beim Neuzeichnen offen', await werte(tab, "document.querySelector('#ac-panel .ac-verkaeufer').open"));
  await oeffne('3582865528');
  await warte(2000);
  pruefe('nach Neuladen aus dem Cache, kein neuer Abruf', (await vk()) === vorVk + 1 && (await abschnittText()).includes('11 Anzeigen am'), [await vk(), await abschnittText()]);
  pruefe('nach Neuladen wieder zugeklappt', !(await werte(tab, "document.querySelector('#ac-panel .ac-verkaeufer').open")));
  await werte(tab, "document.querySelector('#ac-panel .ac-verkaeufer summary').click()");
  await warte(300);
  pruefe('aufklappbar', await werte(tab, "document.querySelector('#ac-panel .ac-verkaeufer').open"));
  await werte(tab, "document.querySelector('#ac-panel .ac-verkaeufer summary').click()");
  await warte(300);
  pruefe('einklappbar', !(await werte(tab, "document.querySelector('#ac-panel .ac-verkaeufer').open")));
  pruefe('Klappzustand nicht gespeichert', (await werte(swS, "chrome.storage.local.get('klappzustand').then((a) => Object.keys(a).length)")) === 0);
  // Warnsignal: automatisch, aber nur einmal je Verkäufer
  await werte(swS, "chrome.storage.local.get(null).then((a) => chrome.storage.local.remove(Object.keys(a).filter((k) => /^(auto)?(verkaeufer|suche):/.test(k))))");
  await warte(10500);
  vorVk = await vk();
  await oeffne('3500000999');
  await warte(14000);
  const autoText = (await abschnittText()).replace(/\u00a0/g, ' ');
  pruefe('Warnsignal: automatisch abgerufen (nach dem Mindestabstand zur Suche)', (await vk()) === vorVk + 1 && autoText.includes('Wegen eines Warnsignals automatisch geprüft.'), [await vk(), vorVk, autoText]);
  await werte(swS, "chrome.storage.local.remove('verkaeufer:55207104')");
  await warte(10500);
  await oeffne('3500000998');
  await warte(4000);
  pruefe('automatisch nur einmal je Verkäufer', (await vk()) === vorVk + 1, [await vk(), vorVk]);
  { await werte(tab, "document.querySelector('#ac-panel .ac-verkaeufer').scrollIntoView()"); const b = await cdp('Page.captureScreenshot', {}, tab); fs.writeFileSync(path.join(S, 'verkaeufer.png'), Buffer.from(b.data, 'base64')); }

  // ---------- Foto-Abgleich der Vorschaubilder ----------
  const anfragen = [];
  // Antwort der Attrappe: art bestimmt, welche Treffer zur Sammelabfrage zurückkommen
  const attrappe = { art: 'fremd', status: 200 };
  const server3 = require('http').createServer((q, a) => {
    a.setHeader('Access-Control-Allow-Origin', '*'); a.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (q.method === 'OPTIONS') return a.end();
    let b = ''; q.on('data', (d) => { b += d; }); q.on('end', () => {
      const aktion = new URL(q.url, 'http://x').searchParams.get('action');
      const inhalt = JSON.parse(b);
      anfragen.push({ aktion, inhalt });
      if (aktion === 'check') return a.end(JSON.stringify({ ok: true, data: { imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0 } }));
      if (aktion === 'sentences') return a.end(JSON.stringify({ ok: true, data: { sentenceMatches: [] } }));
      if (attrappe.status !== 200) { a.statusCode = attrappe.status; return a.end(JSON.stringify({ ok: false, error: 'Unbekannte Aktion' })); }
      const h = inhalt.imageHashes;
      const t = (adId, sellerRef, foto, sameSeller = false) => ({ adId, sameSeller, distance: 0, sellerRef, photos: [foto] });
      const arten = {
        fremd: [t('3500000001', 1, h[0]), t('3500000002', 2, h[1]), t('3500000003', 3, h[1]), t('3500000004', 4, h[2], true)],
        hersteller: [t('3500000002', 2, h[1]), t('3500000003', 3, h[1])],
        keine: [],
      };
      a.end(JSON.stringify({ ok: true, data: { imageMatches: arten[attrappe.art] } }));
    });
  }).listen(0, '127.0.0.1');
  await new Promise((f) => server3.on('listening', f));
  const adresse = 'http://127.0.0.1:' + server3.address().port;
  const leere = () => werte(swS, "chrome.storage.local.get(null).then((a) => chrome.storage.local.remove(Object.keys(a).filter((k) => /^(auto)?(verkaeufer|suche):|^check:/.test(k))))");
  const sammel = () => anfragen.filter((x) => x.aktion === 'checkImages');
  const vkKnopf = () => werte(tab, "document.querySelector('#ac-panel .ac-verkaeufer .ac-suchen').click()");
  const text = async () => (await abschnittText()).replace(/\u00a0/g, ' ');
  const zahl = () => werte(tab, "document.querySelector('#ac-panel .ac-zahl').textContent");
  const gruende = () => werte(tab, "document.querySelector('#ac-panel .ac-gruende-abschnitt').innerText.replace(/\\u00a0/g, ' ')");

  await leere();
  await werte(swS, "chrome.storage.local.set({ backendUrl: '" + adresse + "' })");
  await warte(10500);
  await cdp('Page.bringToFront', {}, tab);
  vorVk = await vk();
  await oeffne('3582865528');
  await warte(2500);
  pruefe('vor dem Abruf keine Sammelabfrage', sammel().length === 0, anfragen.map((x) => x.aktion));
  const ohneListe = Number(await zahl());
  await werte(swS, '__p.bilder = []');
  await vkKnopf();
  await warte(6000);
  const s1 = sammel();
  const gespeichert1 = await werte(swS, "chrome.storage.local.get('verkaeufer:55207104').then((a) => a['verkaeufer:55207104'])");
  pruefe('ein Seitenabruf, eine Sammelabfrage', (await vk()) === vorVk + 1 && s1.length === 1, [await vk() - vorVk, s1.length]);
  const i1 = s1[0]?.inhalt ?? {};
  pruefe('Anfrage: nur Nummern und Hashes', Object.keys(i1).sort().join() === 'adId,excludeAdIds,imageHashes,platform,sellerHash'
    && i1.adId === '3582865528' && /^[0-9a-f]{64}$/.test(i1.sellerHash) && i1.imageHashes.length === 11 && i1.imageHashes.every((h) => /^[0-9a-f]{16}$/.test(h))
    && i1.excludeAdIds.length === 11 && !JSON.stringify(i1).includes('http'), i1);
  pruefe('derselbe Verkäufer-Hash wie beim Abgleich der Anzeige', anfragen.find((x) => x.aktion === 'check' && x.inhalt.adId === '3582865528')?.inhalt.sellerHash === i1.sellerHash);
  const bilder = await werte(swS, '__p.bilder');
  const vorschau = bilder.filter((u) => u.includes('img.kleinanzeigen'));
  pruefe('11 Vorschaubilder in Hash-Größe geladen', new Set(vorschau).size === 11 && vorschau.every((u) => u.includes('$_59')), vorschau);
  pruefe('Cache: Hash statt Bildadresse', gespeichert1?.anzeigen.every((a) => Object.keys(a).sort().join() === 'adId,datum,fotoHash,geraet,neuware,preisCent,saetze') && !JSON.stringify(gespeichert1).includes('img.kleinanzeigen'), gespeichert1?.anzeigen[0]);
  pruefe('Cache: Abgleich gemerkt', gespeichert1?.abgleich?.verglichen === 11 && gespeichert1.abgleich.backendUrl === adresse && !('fotoAbgleich' in gespeichert1), gespeichert1?.abgleich);
  const t1 = await text();
  console.log('--- Weitere Anzeigen mit Treffern ---\n' + t1);
  pruefe('Panel: Treffer bei fremden Verkäufern', t1.includes('Mit der Datenbank verglichene Vorschaubilder: 11.') && t1.includes('ähnliches Foto bei einem anderen Verkäufer (Anzeige 3500000001)') && t1.includes('ähnliche Fotos bei mehreren Anbietern (Anzeige 3500000002, 3500000003)') && !t1.includes('3500000004'), t1);
  const g1 = await gruende();
  console.log('--- Gründe ---\n' + g1);
  pruefe('einmal −35, kein zusätzlicher Foto-Abzug', (g1.match(/−35/g) || []).length === 1 && g1.includes('ähnelt dem eines anderen Verkäufers') && !g1.includes('Herstellerfoto') && !g1.includes('Etablierter Verkäufer'), g1);
  pruefe('Score gesunken', Number(await zahl()) < ohneListe, [ohneListe, await zahl()]);
  { await werte(tab, "document.querySelector('#ac-panel .ac-verkaeufer').scrollIntoView()"); await warte(300); const b = await cdp('Page.captureScreenshot', {}, tab); fs.writeFileSync(path.join(S, 'listenfotos.png'), Buffer.from(b.data, 'base64')); }

  await oeffne('3582865528');
  await warte(2500);
  pruefe('Neuladen: aus dem Cache, nichts erneut', (await vk()) === vorVk + 1 && sammel().length === 1 && (await text()).includes('ähnliches Foto bei einem anderen Verkäufer'), [await vk() - vorVk, sammel().length]);

  // Herstellerfoto: −5
  attrappe.art = 'hersteller';
  await leere();
  await warte(10500);
  await oeffne('3582865528');
  await warte(2500);
  await vkKnopf();
  await warte(6000);
  const g2 = await gruende();
  pruefe('Herstellerfoto aus der Liste: −5', g2.includes('Ähnliche Fotos bei mehreren Anbietern – evtl. Herstellerfoto') && g2.includes('−5') && !g2.includes('−35') && g2.includes('Etablierter Verkäufer'), g2);

  // Alter Server ohne checkImages: Meldung, Liste bleibt, späterer Versuch ohne neuen Abruf
  attrappe.art = 'keine';
  attrappe.status = 404;
  await leere();
  await warte(10500);
  vorVk = await vk();
  let vorSammel = sammel().length;
  await oeffne('3582865528');
  await warte(2500);
  await vkKnopf();
  await warte(6000);
  const t3 = await text();
  pruefe('Fehler: Liste bleibt sichtbar, Meldung', t3.includes('11 Anzeigen am') && t3.includes('Vergleich der Vorschaubilder fehlgeschlagen: Unbekannte Aktion'), t3);
  pruefe('Fehler wird nicht gemerkt', await werte(swS, "chrome.storage.local.get('verkaeufer:55207104').then((a) => !a['verkaeufer:55207104'].abgleich)"));
  attrappe.status = 200;
  await oeffne('3582865528');
  await warte(3500);
  pruefe('erneuter Versuch ohne Abruf bei Kleinanzeigen', (await vk()) === vorVk + 1 && sammel().length === vorSammel + 2 && (await text()).includes('keine Treffer bei anderen Verkäufern'), [await vk() - vorVk, sammel().length - vorSammel, await text()]);

  // Abgleich aus: keine Vorschaubilder laden, keine Anfrage
  await leere();
  await werte(swS, "chrome.storage.local.set({ backendUrl: '' })");
  await warte(10500);
  vorSammel = sammel().length;
  await oeffne('3582865528');
  await warte(2500);
  await werte(swS, '__p.bilder = []');
  await vkKnopf();
  await warte(4000);
  const t4 = await text();
  pruefe('ohne Server: Hinweis, keine Bilder, keine Anfrage', t4.includes('Der Datenbank-Abgleich ist ausgeschaltet') && sammel().length === vorSammel && (await werte(swS, '__p.bilder.filter((u) => u.includes("img.kleinanzeigen")).length')) === 0, [t4, await werte(swS, '__p.bilder')]);
  // Später eingeschaltet: Die Liste ist noch gemerkt, aber ohne Foto-Hashes
  await werte(swS, "chrome.storage.local.set({ backendUrl: '" + adresse + "' })");
  await oeffne('3582865528');
  await warte(2500);
  pruefe('gemerkte Liste ohne Hashes: keine Anfrage', sammel().length === vorSammel && (await text()).includes('Es wurden keine Vorschaubilder verglichen.'), await text());
  await werte(swS, "chrome.storage.local.set({ backendUrl: '' })");
  server3.close();

  // ---------- Unterstützen-Link ----------
  const links = await werte(o3, "[...document.querySelectorAll('a[href]')].map((a) => a.href + '|' + a.textContent + '|' + a.target)");
  pruefe('Einstellungen: Datenschutz- und Unterstützen-Link', links.length === 2 && links[0] === 'https://tagcheck.info/datenschutz.html|Datenschutz|_blank' && links[1] === 'https://ko-fi.com/tagcheck|☕ Projekt unterstützen|_blank', links);
  const popLink = await werte(p3, "(async () => { await AnzeigenCheck.i18n.laden(); AnzeigenCheck.i18n.uebersetzeSeite(); const a = document.getElementById('unterstuetzen'); return a.href + '|' + a.textContent; })()");
  pruefe('Popup: Unterstützen-Link', popLink === 'https://ko-fi.com/tagcheck|☕ TagCheck ist kostenlos. Freiwillig unterstützen ↗', popLink);
  pruefe('Panel ohne Unterstützen-Link', await werte(tab, "!document.querySelector('#ac-panel a[href*=\"ko-fi\"]') && !document.getElementById('ac-panel').textContent.includes('☕')"));
  await cdp('Emulation.setDeviceMetricsOverride', { width: 300, height: 260, deviceScaleFactor: 1, mobile: false }, tab);
  pruefe('Sehr kleines Fenster: Kopf und Inhalt erreichbar, kein seitlicher Überlauf', await werte(tab, `(() => {
    const p = document.querySelector('#ac-panel'), i = p.querySelector('.ac-inhalt');
    const taste = p.querySelector('.teilaktion button');
    taste.focus();
    const r = taste.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= innerHeight && [p,i].every(e => e.scrollWidth <= e.clientWidth);
  })()`));
  await cdp('Emulation.clearDeviceMetricsOverride', {}, tab);

  // ---------- Verwaister Kontext: Erweiterung neu laden ----------
  await cdp('Page.bringToFront', {}, tab);
  await oeffne('3582865528');
  await warte(1500);
  pruefe('vor dem Neuladen: Panel da', await werte(tab, "Boolean(document.getElementById('ac-panel'))"));
  const fehlerVorher = fehlerLog.length;
  await werte(extS, "chrome.developerPrivate.reload('" + id + "', { failQuietly: true })");
  await warte(3000);
  // Seite verändert sich weiter (SPA, Klicks) – das alte Skript darf keine Fehler werfen
  await werte(tab, "document.body.append(document.createElement('div')); history.pushState({}, '', '/s-anzeige/test/3582865529-227-1916'); 'ok'");
  await warte(3000);
  const neueFehler = fehlerLog.slice(fehlerVorher);
  pruefe('nach dem Neuladen: Panel still entfernt', await werte(tab, "!document.getElementById('ac-panel') && !document.getElementById('ac-bildersuche')"));
  pruefe('keine Fehler aus verwaistem Kontext', !neueFehler.some((z) => /context invalidated|reading 'local'|reading 'sendMessage'|reading 'getURL'/i.test(z)), neueFehler);

  // Warnung bei der absichtlich ausgelösten Sperre (429) ist erwartet
  const erwartet = /Failed to fetch|ERR_NAME_NOT_RESOLVED|Kleinanzeigen schränkt Abrufe ein/;
  const unerwartet = fehlerLog.filter((z) => !erwartet.test(z));
  pruefe('keine unerwarteten Konsolenfehler', unerwartet.length === 0, unerwartet);
  console.log(n - bad, '/', n, 'bestanden');
})().catch((e) => { console.log('ABBRUCH', e.message); process.exitCode = 1; })
  .finally(async () => { await cdp('Browser.close').catch(() => {}); chrome.kill(); setTimeout(() => process.exit(process.exitCode || (bad ? 1 : 0)), 500); });
