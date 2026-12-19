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
