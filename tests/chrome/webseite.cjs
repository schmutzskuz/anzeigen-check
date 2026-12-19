// Beide Startseiten im isolierten Chrome prüfen. POST ausschließlich an den lokalen Testserver.
const HILFE = require('../hilfe.cjs');
const http = require('node:http');
let fehler = 0;
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const S = HILFE.tempOrdner('chrome');
const chrome = spawn(HILFE.chrome(), [
  '--headless=new', `--user-data-dir=${path.join(S, 'chrome-profil-' + Date.now())}`, '--remote-debugging-pipe',
  '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update',
  '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', 'about:blank',
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

let nummer = 0;
const offen = new Map();
let puffer = '';
chrome.stdio[4].on('data', (d) => {
  puffer += d.toString('utf8');
  let i;
  while ((i = puffer.indexOf('\0')) >= 0) {
    const m = JSON.parse(puffer.slice(0, i));
    if (m.method === 'Runtime.exceptionThrown' || (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')) fehler++;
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


const web = path.join(HILFE.WURZEL, 'website');
const typ = { html: 'text/html', css: 'text/css', js: 'text/javascript', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', webp: 'image/webp', ico: 'image/x-icon' };
let antwort, seite, daten;
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (req.method === 'POST' && url.pathname === '/simulation') {
    let text = '';
    for await (const teil of req) text += teil;
    daten = Object.fromEntries(new URLSearchParams(text));
    res.writeHead(303, { Location: seite + '#tester-' + antwort });
    return res.end();
  }
  const datei = path.join(web, url.pathname);
  const mime = typ[path.extname(datei).slice(1)];
  if (!mime || !datei.startsWith(web + path.sep) || !fs.existsSync(datei)) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader('Content-Type', mime);
  res.setHeader('Content-Security-Policy', "form-action 'self'; connect-src 'none'; script-src " + (url.searchParams.has('ohne') ? "'none'" : "'self'"));
  fs.createReadStream(datei).pipe(res);
});

(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const basis = 'http://127.0.0.1:' + server.address().port;
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
  const { sessionId: s } = await cdp('Target.attachToTarget', { targetId, flatten: true });
  await cdp('Runtime.enable', {}, s);
  const lies = ausdruck => werte(s, ausdruck);
  async function geladen(pfad) {
    for (let i = 0; i < 200; i++) {
      await new Promise(ok => setTimeout(ok, 50));
      if (await lies("document.readyState === 'complete' && location.href === " + JSON.stringify(basis + pfad)).catch(() => false)) return;
    }
    throw new Error('Nicht geladen: ' + pfad);
  }
  for (const sprache of ['de', 'en']) for (const ohne of [false, true]) {
    seite = (sprache === 'de' ? '/' : '/en/') + 'index.html' + (ohne ? '?ohne' : '');
    await cdp('Page.navigate', { url: basis + seite }, s);
    await geladen(seite);
    pruefe(seite + ' Bilder', await lies('[...document.images].filter(b => b.loading !== "lazy").every(b => b.naturalWidth > 0)'), true);
    if (!ohne) {
      await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false }, s);
      await new Promise(ok => setTimeout(ok, 250));
      pruefe('Automatische Hero-Präsentation mit Pause und Fortsetzen', await lies(`(() => {
        const film = document.querySelector('.vorschau');
        const taste = film.querySelector('button');
        const laeuft = () => film.style.getPropertyValue('--lauf');
        const start = laeuft();
        taste.click();
        const pause = laeuft();
        taste.click();
        return [start, pause, laeuft()];
      })()`), ['running', 'paused', 'running']);
      await lies("window.echt = Date.now; window.banner = document.querySelector('[data-release-start]'); window.startwert = banner.dataset.releaseStart; 'ok'");
      for (const [datum, jetzt, aktiv] of [
        ['', '2030-03-20T08:00Z', false], ['2030-03-20', '2030-03-19T22:59Z', false],
        ['2030-03-20', '2030-03-19T23:00Z', true], ['2030-03-20', '2030-04-16T21:59Z', true],
        ['2030-03-20', '2030-04-16T22:00Z', false],
      ]) {
        pruefe('Berlin ' + datum + ' / ' + jetzt, await lies(`(() => {
          banner.dataset.releaseStart = '${datum}';
          Date.now = () => Date.parse('${jetzt}');
          window.dispatchEvent(new Event('pageshow'));
          return [!banner.hidden, !document.querySelector('#tagcheck-20').hidden, document.querySelector('[data-standard]').hidden,
            document.querySelectorAll('#installieren a.knopf').length];
        })()`), [aktiv, aktiv, aktiv, 3]);
      }
      await lies("Date.now = echt; banner.dataset.releaseStart = '2030-03-20'; Date.now = () => Date.parse('2030-03-21'); window.dispatchEvent(new Event('pageshow')); 'ok'");
      await cdp('Emulation.setEmulatedMedia', { features: [{name:'prefers-reduced-motion',value:'reduce'}] }, s);
      for (const width of [320, 390, 768, 1366]) {
        await cdp('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false }, s);
        await lies("document.querySelector('#tagcheck-20 img').loading = 'eager'; document.querySelector('#tagcheck-20 img').decode()");
        pruefe('Ankündigung, Bild und Downloads ' + width, await lies(`document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll('.auftakt, .auftakt h1, .neuheiten, #installieren a, .neuheiten img')].every(el => el.offsetWidth && el.getBoundingClientRect().right <= innerWidth + 1 && el.scrollWidth <= el.clientWidth + 1)`), true);
        if (width === 390 || width === 1366) {
          const { data } = await cdp('Page.captureScreenshot', { format:'png', captureBeyondViewport:true,
            clip: { x:0, y:0, width, height: Math.ceil(await lies("document.querySelector('#tagcheck-20').getBoundingClientRect().bottom")), scale:1 } }, s);
          fs.writeFileSync(path.join(S, 'web-' + sprache + width + '.png'), Buffer.from(data, 'base64'));
        }
      }
      pruefe('Reduzierte Bewegung mit manuellem Gerätewechsel', await lies(`(() => {
        const film = document.querySelector('.vorschau');
        film.querySelector('button').click();
        return film.classList.contains('desktopwahl') && film.style.getPropertyValue('--lauf') === 'paused';
      })()`), true);
      await new Promise(ok => setTimeout(ok, 300));
      const bild = await cdp('Page.captureScreenshot', { format:'png' }, s);
      fs.writeFileSync(path.join(S, 'web-browser-' + sprache + '.png'), Buffer.from(bild.data, 'base64'));
      pruefe('Manuelle Anleitung, Browser und rotes Beispiel', await lies(`(() => {
        document.querySelector('#hilfe-web').click();
        document.querySelector('.bedienung .weiter').click();
        const stand = document.querySelector('.hilfebild .webfenster').dataset.schritt;
        document.querySelector('.themen a:last-child').click();
        document.querySelector('#fall3').click();
        return [stand, !document.querySelector('#stufen').inert, !document.querySelector('.bilder .erw.beispiel3').inert];
      })()`), ['2', true, true]);
      await lies("document.querySelector('.auftakt a').focus()");
      await cdp('Input.dispatchKeyEvent', { type:'keyDown', key:'Enter', windowsVirtualKeyCode:13 }, s);
      await cdp('Input.dispatchKeyEvent', { type:'keyUp', key:'Enter', windowsVirtualKeyCode:13 }, s);
      pruefe('Tastatur zum Abschnitt', await lies('location.hash'), '#tagcheck-20');
      await lies("window.scrollTo({top: 850, behavior: 'instant'})");
      await new Promise(ok => setTimeout(ok, 150));
      pruefe('Nach oben verfügbar', await lies("!document.querySelector('.nach-oben').disabled"), true);
      await lies("document.querySelector('.nach-oben').click()");
      await new Promise(ok => setTimeout(ok, 150));
      pruefe('Nach oben mit Fokus auf der Marke', await lies("scrollY === 0 && document.activeElement.matches('.marke') && document.querySelector('.nach-oben').disabled"), true);
      pruefe('FAQ und Datenschutz zu freiwilligen Nachrichten', await lies(`(() => {
        const frage = document.querySelector('#faq details');
        frage.querySelector('summary').click();
        return frage.open && /Feedback & (Ideen|ideas)/.test(document.querySelector('#datenschutz').innerText);
      })()`), true);
      await lies("Date.now = echt; banner.dataset.releaseStart = startwert; window.dispatchEvent(new Event('pageshow')); 'ok'");
      await cdp('Emulation.clearDeviceMetricsOverride', {}, s);
      await cdp('Emulation.setEmulatedMedia', { features: [] }, s);
    } else pruefe('Ohne Skript regulärer Einstieg', await lies("!!document.querySelector('[data-standard]').offsetWidth && !document.querySelector('[data-aktion]').offsetWidth"), true);
    if (!require('../../app/version.json').testerBanner) continue;
    pruefe('API', await lies('document.forms[0].action'), 'https://api.tagcheck.info/api.php?action=testerAnmeldung');
    pruefe('Pflichtfelder', await lies('!document.forms[0].email.checkValidity() && !document.forms[0].einwilligung.checkValidity()'), true);
    for (antwort of ['fehler', 'einwilligung', 'zuviele', 'technisch', 'danke']) {
      daten = null;
      await lies(`(() => {
        const f = document.forms[0];
        f.action = '/simulation';
        f.email.value = 'test@example.invalid';
        f.einwilligung.checked = true;
        f.requestSubmit();
      })()`);
      await geladen(seite + '#tester-' + antwort);
      pruefe('POST ' + sprache, daten, { sprache, ziel: 'start', email: 'test@example.invalid', homepage: '', einwilligung: '1' });
      pruefe('Rückmeldung', await lies('[...document.querySelectorAll(".tester-meldung")].filter(m => m.offsetHeight).map(m => m.id)'), ['tester-' + antwort]);
      pruefe('Formular', await lies('!!document.forms[0].offsetHeight'), antwort !== 'danke');
    }
  }
  pruefe('Skriptfehler', fehler, 0);
  console.log(`${n - bad} / ${n} bestanden`);
  if (bad) process.exitCode = 1;
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
}).finally(() => {
  server.close();
  server.closeAllConnections();
  chrome.kill();
});
