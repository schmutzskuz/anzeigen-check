// Isolierter Grafikaufbau ohne Netz. Nur lokale Werkzeuge und Testdaten verwenden.
const { spawn } = require('node:child_process');
const HILFE = require('../tests/hilfe.cjs');

module.exports = async function zeichne(aufgabe, lokal = false) {
  const chrome = spawn(HILFE.chrome(), [
    '--headless=new', '--disable-gpu', '--no-first-run', '--disable-background-networking',
    '--disable-component-update', '--host-resolver-rules=MAP * ~NOTFOUND' + (lokal ? ', EXCLUDE 127.0.0.1' : ''),
    '--user-data-dir=' + HILFE.tempOrdner('grafik'), '--remote-debugging-pipe', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true });
  const offen = new Map();
  let nr = 0;
  let puffer = '';
  chrome.stdio[4].setEncoding('utf8').on('data', (stueck) => {
    puffer += stueck;
    let ende;
    while ((ende = puffer.indexOf('\0')) >= 0) {
      const m = JSON.parse(puffer.slice(0, ende));
      puffer = puffer.slice(ende + 1);
      offen.get(m.id)?.(m);
      offen.delete(m.id);
    }
  });
  const cdp = (method, params = {}, sessionId) => new Promise((ok, nein) => {
    const id = ++nr;
    const timer = setTimeout(() => nein(new Error(method)), 60000);
    offen.set(id, m => {
      clearTimeout(timer);
      if (m.error) nein(new Error(m.error.message));
      else ok(m.result);
    });
    chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });
  try {
    const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true });
    const sende = (m, p) => cdp(m, p, sessionId);
    const werte = async (expression) => {
      const r = await sende('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    await aufgabe(werte, sende);
  } finally {
    await cdp('Browser.close').catch(() => chrome.kill());
  }
};
