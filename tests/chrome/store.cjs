// Lädt die Store-Fassung (dist/store/chrome) und prüft Einstellungen, Popup und Server-Adresse
const HILFE = require('../hilfe.cjs');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
// Version immer aus dem Manifest, damit der Test nach einem Versionssprung nicht veraltet
const VERSION = HILFE.erweiterungsVersion();
const S = HILFE.tempOrdner('chrome');
const chrome = spawn(HILFE.chrome(), [
  '--headless=new', '--blink-settings=preferredColorScheme=1', `--user-data-dir=${path.join(S, 'chrome-store-' + Date.now())}`, '--remote-debugging-pipe',
  '--enable-unsafe-extension-debugging', '--no-first-run', '--no-default-browser-check', '--window-size=900,900', '--lang=de-DE', 'about:blank',
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
let nummer = 0; const offen = new Map(); let puffer = '';
chrome.stdio[4].on('data', (d) => {
  puffer += d.toString('utf8'); let i;
  while ((i = puffer.indexOf('\0')) >= 0) { const m = JSON.parse(puffer.slice(0, i)); puffer = puffer.slice(i + 1); if (m.id) { offen.get(m.id)?.(m); offen.delete(m.id); } }
});
const cdp = (method, params = {}, sessionId) => new Promise((ok, nein) => {
  const id = ++nummer; const zeit = setTimeout(() => nein(new Error('Timeout ' + method)), 60000);
  offen.set(id, (m) => { clearTimeout(zeit); m.error ? nein(new Error(method + ': ' + m.error.message)) : ok(m.result); });
  chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
});
const warte = (ms) => new Promise((f) => setTimeout(f, ms));
const werte = async (s, a) => { const r = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const verbinde = async (t) => { const { sessionId } = await cdp('Target.attachToTarget', { targetId: t, flatten: true }); await cdp('Runtime.enable', {}, sessionId); return sessionId; };
let n = 0; let bad = 0;
const pruefe = (name, ok, info) => { n++; if (!ok) bad++; console.log(ok ? 'ok    ' : 'FEHLER', name, ok ? '' : JSON.stringify(info)); };
(async () => {
  try {
    // Firefox-Fassungen: Mindestversion getrennt für Desktop und Android
    for (const ordner of ['firefox', 'store/firefox']) {
      const m = JSON.parse(fs.readFileSync(path.join(HILFE.WURZEL, 'dist', ordner, 'manifest.json'), 'utf8'));
      const b = m.browser_specific_settings ?? {};
      pruefe(`dist/${ordner}: Desktop ab 140, Android ab 142`, m.version === VERSION && b.gecko?.strict_min_version === '140.0' && b.gecko_android?.strict_min_version === '142.0', b);
    }
    const { id } = await cdp('Extensions.loadUnpacked', { path: path.join(HILFE.WURZEL, 'dist', 'store', 'chrome') });
    let sw;
    for (let i = 0; i < 40 && !sw; i++) { await warte(250); sw = (await cdp('Target.getTargets', { filter: [{}] })).targetInfos.find((t) => t.type === 'service_worker' && t.url.includes(id)); }
    const swS = await verbinde(sw.targetId);
    pruefe('Store-Fassung geladen', await werte(swS, 'AnzeigenCheck.ausgabe.store === true'));
    // Selbst eine gespeicherte andere Adresse zählt nicht
    await werte(swS, "chrome.storage.local.set({ backendUrl: 'https://example.invalid' })");
    pruefe('Server fest eingebaut', (await werte(swS, 'AnzeigenCheck.einstellungen.lade().then((w) => w.backendUrl)')) === 'https://api.tagcheck.info');
    const ext = await cdp('Target.createTarget', { url: 'chrome://extensions' });
    await warte(1500);
    const extS = await verbinde(ext.targetId);
    const info = await werte(extS, "chrome.developerPrivate.getExtensionsInfo().then((l) => JSON.stringify(l.filter((e) => e.name === 'TagCheck').map((e) => [e.version, e.installWarnings, e.manifestErrors.map((x) => x.message), e.description])))");
    pruefe(`Manifest ${VERSION} ohne Warnungen`, JSON.parse(info)[0][0] === VERSION && JSON.parse(info)[0][1].length === 0 && JSON.parse(info)[0][2].length === 0, info);
    const opt = await cdp('Target.createTarget', { url: `chrome-extension://${id}/options/options.html` });
    await warte(1500);
    const o = await verbinde(opt.targetId);
    pruefe('Einstellungen: Adresse nur lesbar', await werte(o, "document.getElementById('backend').readOnly && document.getElementById('backend').value === 'https://api.tagcheck.info'"));
    pruefe('Einstellungen: Kennung ausgeblendet', await werte(o, "document.getElementById('kennung').hidden === true"));
    pruefe('Einstellungen: Erweitert zugeklappt', await werte(o, "document.getElementById('erweitert').open === false && document.querySelector('#erweitert summary').textContent === 'Erweitert'"));
    pruefe('Einstellungen: Datenschutz-Link', await werte(o, "document.getElementById('datenschutz').href === 'https://tagcheck.info/datenschutz.html' && document.getElementById('datenschutz').textContent === 'Datenschutz'"));
    await werte(o, "document.getElementById('erweitert').open = true");
    await cdp('Emulation.setDeviceMetricsOverride', { width: 760, height: 980, deviceScaleFactor: 1, mobile: false }, o);
    await warte(400);
    const bild = await cdp('Page.captureScreenshot', { format: 'png' }, o);
    fs.writeFileSync(path.join(S, 'store-optionen.png'), Buffer.from(bild.data, 'base64'));
    const pop = await cdp('Target.createTarget', { url: `chrome-extension://${id}/popup/popup.html` });
    await warte(1200);
    const p = await verbinde(pop.targetId);
    pruefe('Popup: Datenschutz-Link', await werte(p, "document.getElementById('datenschutz').href === 'https://tagcheck.info/datenschutz.html'"));
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 600, deviceScaleFactor: 1, mobile: false }, p);
    await werte(p, "document.querySelector('#chat-bereich').open = true; 'ok'");
    await warte(150);
    await werte(p, "document.querySelector('#chat-text').value = 'Testmarker: Ich schicke einen Kurier. Du musst die Versicherung vorstrecken.'; document.querySelector('#chat-start').click(); 'ok'");
    pruefe('Popup: lokale Kurierwarnung ohne horizontales Scrollen', await werte(p, "document.querySelector('#chat-ergebnis').textContent.includes('Hohes Betrugsrisiko') && document.documentElement.scrollWidth <= 320"));
    pruefe('Popup: keine Nachricht gespeichert', await werte(p, "chrome.storage.local.get(null).then(w => !JSON.stringify(w).includes('Testmarker'))"));
    const chat = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }, p);
    fs.writeFileSync(path.join(S, 'store-chat.png'), Buffer.from(chat.data, 'base64'));
  } catch (e) { console.log('ABBRUCH', e.message); bad++; }
  console.log(`${n - bad} / ${n} bestanden`);
  chrome.kill(); process.exit(bad ? 1 : 0);
})();
