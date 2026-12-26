// Lädt die Erweiterung in ein Chrome ohne Fenster (Wegwerfprofil, kein Zugriff aufs Internet)
// und spielt die Suche nach ähnlichen Anzeigen mit den gespeicherten Beispielseiten durch.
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
// --- Sicherheitstest: präparierte Anzeige, Suchergebnisse und Server-Antworten ---
const LAST = '<img src=x onerror=window.__xss=1>';
const NAME = '<b onmouseover=window.__xss=2>S</b>';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const bereinige = (html) => html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<link\b[^>]*>/g, '')
  .replace(/(<img\b[^>]*?\s)src=/g, '$1data-src=').replace(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi, 'test@example.invalid');
const anzeige = bereinige(fs.readFileSync(SAMPLES + 'anzeige1.html', 'utf8'))
  .replaceAll('Nintendo Switch, Zelda Tears of the Kingdom', esc(LAST))
  .replaceAll('&quot;S.N&quot;', '&quot;' + esc(NAME) + '&quot;').replaceAll('>S.N<', '>' + esc(NAME) + '<');

const bild = (url) => [1, [[0, { adTableThumbnailUrl: [0, url], xLargeUrl: [0, url] }]]];
const ergebnis = (id, link, url) => [0, { organicAdPreview: [0, { id: [0, id], title: [0, LAST], price: [0, '30 €'], userId: [0, id], seoLink: [0, link], imageList: bild(url), description: [0, LAST + ' "><script>window.__xss=3</script>'] }] }];
const OK_BILD = 'https://img.kleinanzeigen.de/api/v1/prod-ads/images/aa/aaaaaaaa-0000-0000-0000-000000000001?rule=$_2.JPG';
const suchseite = '<ul id="srchrslt-adtable"></ul><x props="' + JSON.stringify({ resultAds: [1, [
  ergebnis(3500002001, 'javascript:window.__xss=4', 'javascript:window.__xss=5'),
  ergebnis(3500002002, '//evil.example/s-anzeige/x', 'https://evil.example/a.jpg?rule=$_2.JPG'),
  ergebnis(3500002003, '/s-anzeige/x/3500002003-1-1', 'data:image/svg+xml,<svg onload=window.__xss=6>'),
  ergebnis(3500002004, '/s-anzeige/x/3500002004-1-1', OK_BILD),
]] }).replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '">';

// Feindlicher Server: falsche Typen, HTML in allen Feldern, riesige Listen, Fehlertext mit HTML
let fall = 'daten';
const server = require('http').createServer((q, a) => {
  a.setHeader('Access-Control-Allow-Origin', '*'); a.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (q.method === 'OPTIONS') return a.end();
  const aktion = new URL(q.url, 'http://x').searchParams.get('action');
  let b = ''; q.on('data', (d) => { b += d; });
  q.on('end', () => {
    if (aktion === 'health') return a.end(JSON.stringify({ ok: true, version: LAST }));
    if (fall === 'fehler') { a.statusCode = 400; return a.end(JSON.stringify({ ok: false, error: LAST + 'A'.repeat(1000) })); }
    if (aktion === 'sentences') return a.end(JSON.stringify({ ok: true, data: { sentenceMatches: [{ hash: LAST, sellers: '9', adIds: [LAST] }, 'x', null] } }));
    if (aktion === 'market') return a.end(JSON.stringify({ ok: true, data: { market: { median: LAST, count: 50 } } }));
    a.end(JSON.stringify({ ok: true, data: {
      imageMatches: [
        { adId: LAST, sameSeller: false, distance: 0, sellerRef: 1, photos: [LAST], priceCents: 100 },
        { adId: '3500003001', sameSeller: 'ja', distance: '0', sellerRef: LAST, photos: LAST, priceCents: LAST },
        null, 'x', ...Array.from({ length: 2000 }, () => ({ adId: 'kaputt' })),
      ],
      textMatches: [{ adId: LAST, distance: 0 }, { adId: '3500003002', distance: 3, sameSeller: false }],
      priceMedian: LAST, priceCount: '7',
      variantPrices: [{ adId: LAST, priceCents: 5 }, { adId: '3500003003', priceCents: -5 }],
    } }));
  });
}).listen(0, '127.0.0.1');

(async () => {
  await new Promise((f) => server.on('listening', f));
  const port = server.address().port;
  const { id } = await cdp('Extensions.loadUnpacked', { path: path.join(HILFE.WURZEL, 'extension') });
  let sw;
  for (let i = 0; i < 40 && !sw; i++) {
    await warte(250);
    sw = (await cdp('Target.getTargets', { filter: [{}] })).targetInfos.find((t) => t.type === 'service_worker' && t.url.includes(id));
  }
  const swS = await verbinde(sw.targetId);
  await werte(swS, `chrome.storage.local.set({ anzeigenFreigabe: true, backendUrl: 'http://127.0.0.1:${port}', sprache: 'de', autoSuche: false })`);
  await werte(swS, `(() => {
    const seite = ${JSON.stringify(suchseite)};
    globalThis.__abrufe = [];
    const echt = globalThis.fetch.bind(globalThis);
    globalThis.fetch = async (url, o) => {
      __abrufe.push(String(url));
      if (String(url).startsWith('http://127.0.0.1')) return echt(url, o);
      if (url.includes('s-suchanfrage')) return new Response(seite);
      if (url.includes('s-bestandsliste')) return new Response('<html></html>');
      const c = new OffscreenCanvas(90, 80); const g = c.getContext('2d'); g.fillStyle = '#4a6'; g.fillRect(0, 0, 90, 80);
      return new Response(await c.convertToBlob());
    };
  })()`);

  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
  const tab = await verbinde(targetId);
  ereignisse.push((m) => {
    if (m.method !== 'Fetch.requestPaused' || m.sessionId !== tab) return;
    const nr = m.params.request.url.match(/\/(\d{10})-/)?.[1] ?? '3582865528';
    cdp('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }], body: Buffer.from(anzeige.replaceAll('3582865528', nr)).toString('base64') }, tab).catch(() => {});
  });
  await cdp('Fetch.enable', { patterns: [{ urlPattern: 'https://www.kleinanzeigen.de/*', resourceType: 'Document' }] }, tab);
  await cdp('Page.enable', {}, tab);
  const oeffne = async (nr) => { await cdp('Page.navigate', { url: `https://www.kleinanzeigen.de/s-anzeige/test/${nr}-227-1916` }, tab); await warte(5000); };
  // Die Abschnitte starten zugeklappt; zum Lesen des ganzen Texts werden sie aufgeklappt
  const panel = () => werte(tab, "(() => { document.querySelectorAll('#ac-panel .ac-klapp').forEach((d) => { d.open = true; }); return document.querySelector('#ac-panel')?.innerText ?? ''; })()");
  // Alles, was die Erweiterung in die Seite gesetzt hat
  const unsicher = () => werte(tab, `(() => {
    const knoten = [...document.querySelectorAll('#ac-panel, #ac-panel *, #ac-bildersuche, #ac-bildersuche *')];
    const links = [/^https:\\/\\/www\\.kleinanzeigen\\.de\\//, /^https:\\/\\/lens\\.google\\.com\\/uploadbyurl\\?url=/, /^https:\\/\\/tineye\\.com\\/search\\?url=/, /^https:\\/\\/www\\.bing\\.com\\/images\\/search\\?/];
    return {
      knoten: knoten.length,
      onAttribute: knoten.flatMap((e) => [...e.attributes].filter((a) => /^on/i.test(a.name)).map((a) => e.tagName + ' ' + a.name)),
      fremdeTags: knoten.filter((e) => ['SCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'B'].includes(e.tagName)).map((e) => e.tagName),
      fremdeLinks: knoten.filter((e) => e.hasAttribute('href')).map((e) => e.getAttribute('href')).filter((h) => !links.some((m) => m.test(h))),
      fremdeBilder: knoten.filter((e) => e.hasAttribute('src')).map((e) => e.getAttribute('src')).filter((s) => !s.startsWith('https://img.kleinanzeigen.de/') && !s.startsWith('chrome-extension://')),
      xss: window.__xss ?? null,
    };
  })()`);

  await oeffne('3582865528');
  let text = await panel();
  pruefe('Panel da', text.includes('Vertrauens-Score'), text.slice(0, 300));
  pruefe('Titel als Text', text.includes(LAST), text.slice(0, 300));
  pruefe('Datenbank-Antwort bereinigt (1 Foto, 1 Text)', /Datenbank/.test(text) && !text.includes('kaputt'), text);
  await werte(tab, "document.querySelector('#ac-panel .ac-suchen').click()");
  await warte(5000);
  text = await panel();
  console.log('--- Panel ---\n' + text + '\n-------------');
  const u = await unsicher();
  pruefe('kein Skript ausgeführt', u.xss === null, u);
  pruefe('keine on*-Attribute', u.onAttribute.length === 0, u.onAttribute);
  pruefe('keine eingeschleusten Tags', u.fremdeTags.length === 0, u.fremdeTags);
  pruefe('nur erlaubte Links', u.fremdeLinks.length === 0, u.fremdeLinks);
  pruefe('nur erlaubte Bilder', u.fremdeBilder.length === 0, u.fremdeBilder);
  const treffer = await werte(tab, "[...document.querySelectorAll('#ac-panel .ac-treffer li')].map((li) => [li.querySelector('a')?.getAttribute('href') ?? null, li.querySelector('img')?.getAttribute('src') ?? null])");
  pruefe('Suchtreffer: javascript-Link und fremde Bilder weg, echter Link bleibt', treffer.length >= 1
    && treffer.some(([h]) => h === 'https://www.kleinanzeigen.de/s-anzeige/x/3500002004-1-1')
    && treffer.every(([h, s]) => (h === null || h.startsWith('https://www.kleinanzeigen.de/s-anzeige/')) && (s === null || s.startsWith('https://img.kleinanzeigen.de/'))), treffer);
  const abrufe = await werte(swS, '__abrufe');
  pruefe('Abrufe nur an feste Hosts', abrufe.filter((x) => !x.startsWith('/icons/')).every((x) => /^(https:\/\/(www|img)\.kleinanzeigen\.de\/|http:\/\/127\.0\.0\.1:)/.test(x)), abrufe.filter((x) => !/kleinanzeigen|127\.0\.0\.1/.test(x)));
  pruefe('Suchbegriff kodiert', abrufe.filter((x) => x.includes('s-suchanfrage')).every((x) => !/[<> "]/.test(x)), abrufe.filter((x) => x.includes('s-suchanfrage')));

  // Fehlertext des Servers: nur als Text, gekürzt
  fall = 'fehler';
  await oeffne('3582865529');
  text = await panel();
  const zeile = text.split('\n').find((z) => z.includes('<img')) || '';
  const u2 = await unsicher();
  pruefe('Server-Fehler als Text, gekürzt', text.includes(LAST) && !text.includes('A'.repeat(300)) && u2.xss === null && u2.onAttribute.length === 0, zeile.slice(0, 300));

  // Webseite erreicht den Background nicht
  pruefe('Seite ohne Zugang zur Erweiterung', await werte(tab, 'typeof globalThis.chrome?.runtime?.sendMessage'), null);
  const zugang = await werte(tab, `(async () => { try { await chrome.runtime.sendMessage(${JSON.stringify(id)}, { typ: 'ac:suchen' }); return 'angenommen'; } catch (e) { return 'abgelehnt'; } })()`).catch(() => 'abgelehnt');
  pruefe('externe Nachricht abgelehnt', zugang === 'abgelehnt', zugang);

  // Einstellungen: Server-Version nur als kurzer Text
  const opt = await cdp('Target.createTarget', { url: `chrome-extension://${id}/options/options.html` });
  await warte(1500);
  const o = await verbinde(opt.targetId);
  fall = 'daten';
  await werte(o, "document.getElementById('erweitert').open = true; document.getElementById('testen').click()");
  await warte(2000);
  const status = await werte(o, "[document.getElementById('status').textContent, document.querySelectorAll('#status *').length]");
  pruefe('Einstellungen: fremde Version nicht übernommen', !status[0].includes('<img') && status[1] === 0, status);

  pruefe('keine Fehler in der Konsole', fehlerLog.filter((f) => !/Failed to load resource|net::ERR/.test(f)).length === 0, fehlerLog);
  console.log(`${n - bad} / ${n} bestanden`);
  server.close(); chrome.kill(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ABBRUCH', e.message); chrome.kill(); process.exit(1); });
