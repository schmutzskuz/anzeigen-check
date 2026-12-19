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
  '--enable-unsafe-extension-debugging', '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND', '--no-first-run', '--no-default-browser-check', '--window-size=900,900', '--lang=de-DE', 'about:blank',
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
    for (const browser of ['chrome', 'firefox']) {
      const paket = path.join(HILFE.DIST, 'tagcheck-' + browser + '.zip');
      // Dateinamen stehen im ZIP-Verzeichnis unkomprimiert, unabhängig vom Kompressionsverfahren.
      const zip = fs.readFileSync(paket).toString('latin1');
      pruefe(browser + ': Store-ZIP ohne Chatmodule oder Testdiagnose', zip.includes('popup/popup.html') &&
        zip.includes('core/linkpruefung.js') && !/chatansicht\.js|chatpruefung\.js|chatbilder\.js|teststand\.js/.test(zip));
    }
    // Firefox-Fassungen: Mindestversion getrennt für Desktop und Android
    for (const ordner of ['firefox', 'store/firefox']) {
      const m = JSON.parse(fs.readFileSync(path.join(HILFE.DIST, ordner, 'manifest.json'), 'utf8'));
      const b = m.browser_specific_settings ?? {};
      pruefe(`dist/${ordner}: Desktop ab 140, Android ab 142`, m.version === VERSION && b.gecko?.strict_min_version === '140.0' && b.gecko_android?.strict_min_version === '142.0', b);
    }
    const { id } = await cdp('Extensions.loadUnpacked', { path: path.join(HILFE.DIST, 'store', 'chrome') });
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
    await werte(p, "document.querySelector('#chat-bereich').click(); 'ok'");
    pruefe('Popup: Chat gesperrt, keine Chatmodule und kein Überlauf', await werte(p,
      "document.querySelector('#chat-bereich:disabled').innerText.includes('In Arbeit') && !AnzeigenCheck.chatpruefung && !AnzeigenCheck.chatansicht && !document.querySelector('#chat-text') && document.documentElement.scrollWidth <= 320"));
    const chat = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }, p);
    fs.writeFileSync(path.join(S, 'store-chat.png'), Buffer.from(chat.data, 'base64'));

    // Die echte Nachrichtenkette bis zum HTTP-Aufruf prüfen, der Browser ist zusätzlich offline.
    await werte(swS, `globalThis.ideenTest = [];
      globalThis.fetch = async (url, o) => {
        ideenTest.push([url, o.method, o.credentials, JSON.parse(o.body)]);
        return Response.json({ok:true, data:{gespeichert:true}});
      }; 'ok'`);
    await werte(p, `document.querySelector('#ideen summary').click();
      document.querySelector('#ideen-text').value = 'Entwurf';
      document.querySelector('#ideen .zweit').click(); 'ok'`);
    pruefe('Popup: Abbrechen verwirft ohne Übertragung', await werte(swS, '!ideenTest.length') && await werte(p, "!document.querySelector('#ideen-text').value && !document.querySelector('#ideen').open"));
    await werte(p, `document.querySelector('#ideen summary').click();
      document.querySelector('#ideen-art').value = 'technik';
      document.querySelector('#ideen-text').value = 'Beispiel';
      document.querySelector('#ideen-text').focus(); 'ok'`);
    await warte(200);
    const ideenBild = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }, p);
    fs.writeFileSync(path.join(S, 'store-ideen.png'), Buffer.from(ideenBild.data, 'base64'));
    await werte(p, "document.querySelector('#ideen .haupt').click()");
    await warte(400);
    pruefe('Popup: keine Chat- oder Anzeigendaten im Feedback', await werte(swS, `JSON.stringify(ideenTest) === JSON.stringify([
      ['https://api.tagcheck.info/api.php?action=idee','POST','omit',{kategorie:'technik',nachricht:'Beispiel'}]])`) &&
      await werte(p, "document.querySelector('#ideen [role=status]').dataset.i18n === 'ideenDanke' && document.documentElement.scrollWidth <= 320"));

    // Beim Neuladen die Antwort des aktiven Tabs und die Zwischenablage simulieren.
    // Weder eine echte Seite noch die Zwischenablage des Nutzers wird benötigt.
    await cdp('Page.enable', {}, p);
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `
      window.kopien = [];
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => {
        if (window.gesperrt) throw new Error('Testfehler');
        window.kopien.push(text);
      } } });
      (globalThis.browser ?? chrome).tabs.sendMessage = async () => ({ anzeigenId: '123456789', titel: 'Testmarker',
        ergebnis: { vertrauen: 65, ampel: 'gelb', ampelText: 'Vorsicht',
          gruende: [{ id: 'foto-fremder-verkaeufer', punkte: 35, text: '<img src=x> Testmarker' }] } });
    ` }, p);
    await cdp('Page.reload', {}, p);
    await warte(900);
    pruefe('Popup: echter Ergebnisbereich ohne automatische Kopie', await werte(p, "!document.querySelector('#ergebnis').hidden && window.kopien.length === 0 && !document.querySelector('#ergebnis img')"), await werte(p, "[typeof window.kopien,document.getElementById('meldung').textContent,typeof browser]"));
    await cdp('Emulation.setDeviceMetricsOverride', { width: 280, height: 300, deviceScaleFactor: 1, mobile: false }, p);
    await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, p);
    pruefe('Popup: lange Texte bei schmalem Fenster mit Scrollbalken und reduzierter Bewegung', await werte(p, `(() => {
      const titel = document.querySelector('#titel'), original = titel.textContent;
      titel.textContent = 'Beispiel'.repeat(60);
      const html = document.documentElement;
      const passt = html.scrollHeight > html.clientHeight && html.scrollWidth <= html.clientWidth
        && titel.scrollWidth <= titel.clientWidth && getComputedStyle(titel).transitionDuration === '0s'
        && document.querySelector('#einstellungen span').textContent && document.querySelector('.marke img').naturalWidth === 48;
      titel.textContent = original;
      return passt;
    })()`));
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 600, deviceScaleFactor: 1, mobile: false }, p);
    await werte(p, "window.abrufe = 0; window.fetch = () => { window.abrufe++; throw new Error('Netz'); }; document.querySelector('#anzeige-teilen button').click(); 'ok'");
    pruefe('Popup: Zwischenablage nur mit Kurztext', await werte(p, "window.kopien.length === 1 && window.kopien[0].includes('65/100') && window.kopien[0].includes('Vorsicht') && window.kopien[0].includes('Ähnliches Foto') && !/Testmarker|img|123456789/.test(window.kopien[0]) && document.querySelector('#anzeige-teilen').textContent.includes('Ergebnis kopiert')"));
    const kopie = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }, p);
    fs.writeFileSync(path.join(S, 'store-teilen.png'), Buffer.from(kopie.data, 'base64'));
    await werte(p, "window.gesperrt = true; document.querySelector('#anzeige-teilen button').click(); 'ok'");
    pruefe('Popup: bei Kopierfehler nur bereinigter Klartext', await werte(p, "document.querySelector('#anzeige-teilen textarea').readOnly && document.querySelector('#anzeige-teilen textarea').value === window.kopien[0] && window.kopien.length === 1 && !document.querySelector('#anzeige-teilen button').disabled && !document.querySelector('#anzeige-teilen img') && window.abrufe === 0"));
    await werte(p, "window.gesperrt = false; document.querySelector('#anzeige-teilen button').click(); 'ok'");
    pruefe('Popup: erneutes Kopieren möglich, Fehler entfernt', await werte(p, "window.kopien.length === 2 && !document.querySelector('#anzeige-teilen textarea')"));
  } catch (e) { console.log('ABBRUCH', e.message); bad++; }
  console.log(`${n - bad} / ${n} bestanden`);
  chrome.kill(); process.exit(bad ? 1 : 0);
})();
