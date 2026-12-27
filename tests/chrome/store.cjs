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
const direkt = require('./direktimport.cjs');
let quellS;
let nummer = 0; const offen = new Map(); let puffer = '';
const worker = new Map();
chrome.stdio[4].on('data', (d) => {
  puffer += d.toString('utf8'); let i;
  while ((i = puffer.indexOf('\0')) >= 0) { const m = JSON.parse(puffer.slice(0, i)); puffer = puffer.slice(i + 1);
    if (m.method === 'ServiceWorker.workerVersionUpdated') {
      for (const v of m.params.versions) worker.set(v.versionId, v);
    }
    if (m.method === 'Fetch.requestPaused' && m.sessionId === quellS) {
      cdp('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200,
        responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }],
        body: Buffer.from(direkt.html).toString('base64') }, quellS);
    }
    if (m.id) { offen.get(m.id)?.(m); offen.delete(m.id); }
  }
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
      pruefe(browser + ': Store-ZIP mit lokaler Chatprüfung ohne Testdiagnose', zip.includes('popup/popup.html') &&
        ['core/linkpruefung.js', 'core/chatansicht.js', 'core/chatpruefung.js', 'core/chatbilder.js',
          'chat/chat.html', 'chat/direkt.js', 'chat/details.js', 'chat/lesen.js', 'chat/ocr/tesseract-core-lstm.wasm', 'chat/ocr/eng.traineddata',
          'chat/ocr/deu.traineddata'].every(pfad => zip.includes(pfad)) && !zip.includes('teststand.js') &&
        !zip.includes('chatdiagnose.js') && ['manifest.json','popup/popup.html'].every(datei =>
          !fs.readFileSync(path.join(HILFE.DIST,'store',browser,datei),'utf8').includes('chatdiagnose.js')));
    }
    // Firefox-Fassungen: Mindestversion getrennt für Desktop und Android
    for (const ordner of ['firefox', 'store/firefox']) {
      const m = JSON.parse(fs.readFileSync(path.join(HILFE.DIST, ordner, 'manifest.json'), 'utf8'));
      const b = m.browser_specific_settings ?? {};
      pruefe(`dist/${ordner}: Desktop ab 140, Android ab 142`, m.version === VERSION && b.gecko?.strict_min_version === '140.0' && b.gecko_android?.strict_min_version === '142.0', b);
    }
    const paket = path.join(HILFE.DIST, 'store', 'chrome');
    const vorher = process.env.TAGCHECK_VORVERSION;
    const zielordner = vorher ? path.join(S, 'update') : paket;
    let alt;
    if (vorher) {
      // Beide Fassungen unter demselben temporären Pfad laden. Dadurch bleibt die lokale ID stabil.
      fs.cpSync(path.join(vorher, 'chrome'), zielordner, { recursive: true });
      alt = await cdp('Extensions.loadUnpacked', { path: zielordner });
      const test = await cdp('Target.createTarget', { url: 'chrome-extension://' + alt.id + '/options/options.html' });
      await warte(700);
      const kontext = await verbinde(test.targetId);
      pruefe('Vorversion geladen', await werte(kontext, 'chrome.runtime.getManifest().version') === HILFE.erwarteteVorversion());
      await werte(kontext, "chrome.storage.local.set({sprache:'de',darstellung:'hell',teilen:false,autoSuche:false})");
      await werte(kontext, `chrome.storage.local.set({
        'check:80900': {titel:'Testinhalt'}, 'meldung:80900': {zeit:Date.now()}, 'anfrage:Testinhalt': {},
        'verkaeufer:80900': {}, 'suche:80900': {}, 'saetze:80900': {},
        'autosuche:809005': {zeit:Date.now()}, 'autoverkaeufer:80900': {zeit:Date.now()},
        kleinanzeigenAbrufe:[1], letzteSuche:1, kleinanzeigenSperre:1, panelEingeklappt:true
      })`);
      await cdp('Target.closeTarget', { targetId: test.targetId });
      fs.cpSync(paket, zielordner, { recursive: true });
    }
    const { id } = await cdp('Extensions.loadUnpacked', { path: zielordner });
    if (!vorher) console.log('Lokale Store-Testfassung:', id);
    if (vorher) pruefe('Update unter gleicher ID', id === alt.id);
    // Während des Updates kann das alte Ziel kurz sichtbar bleiben.
    let swS;
    for (let i = 0; i < 40 && !swS; i++) {
      await warte(250);
      const ziele = (await cdp('Target.getTargets', { filter: [{}] })).targetInfos;
      for (const t of ziele.filter(t => t.type === 'service_worker' && t.url.includes(id))) {
        const s = await verbinde(t.targetId).catch(() => null);
        if (!s) continue;
        if (await werte(s, `!!globalThis.AnzeigenCheck?.ausgabe && chrome.runtime.getManifest().version === '${VERSION}'`).catch(() => false)) {
          swS = s;
          break;
        }
        await cdp('Target.detachFromTarget', { sessionId: s }).catch(() => {});
      }
    }
    if (!swS) throw Error('Neuer Service Worker fehlt');
    pruefe('Store-Fassung geladen', await werte(swS, 'AnzeigenCheck.ausgabe.store === true'));
    if (vorher) {
      pruefe('Version und Einstellungen nach Update', await werte(swS, `(async () => {
        const w = await AnzeigenCheck.einstellungen.lade();
        return chrome.runtime.getManifest().version === '${VERSION}' && w.sprache === 'de' &&
          w.darstellung === 'hell' && w.autoSuche === false && w.teilen === false;
      })()`));
    }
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
    if (vorher) pruefe('Altbestand migriert, Einstellungen und technische Pausen erhalten', await werte(o,
      `chrome.storage.local.get(null).then(w => w.panelEingeklappt && w.letzteSuche === 1 && w.kleinanzeigenAbrufe[0] === 1 &&
        w.kleinanzeigenSperre === 1 && w.abrufpausenV1.iv.length === 12 && !Object.keys(w).some(k => k.includes(':')) &&
        !JSON.stringify(w).includes('Testinhalt'))`));
    const freigabe = () => werte(o, "chrome.runtime.sendMessage({typ:'ac:freigabe'})");
    const waehle = async id => {
      await werte(o, "document.getElementById('" + id + "').click()");
      await warte(350);
    };
    pruefe('Keine Vorauswahl oder stille Freigabe', !await freigabe() && await werte(o,
      "!document.querySelector('#freigabe').hidden && document.querySelector('#vergleich').hidden && document.querySelector('#testen').disabled"));
    await cdp('Emulation.setDeviceMetricsOverride', { width: 360, height: 900, deviceScaleFactor: 1, mobile: false }, o);
    await warte(150);
    pruefe('Offenlegung ohne horizontalen Überlauf', await werte(o,
      "document.documentElement.scrollWidth <= 360 && !!document.querySelector('#freigabe-titel').innerText"));
    const hinweis = await cdp('Page.captureScreenshot', { format: 'png' }, o);
    fs.writeFileSync(path.join(process.env.TAGCHECK_SCHOTS || S, 'freigabe.png'), Buffer.from(hinweis.data, 'base64'));
    await werte(swS, `globalThis.abgleiche = [];
      globalThis.fetch = async (url, opts) => {
        abgleiche.push([JSON.parse(opts.body).share,opts.cache,opts.credentials]);
        if (abgleiche.length === 3) return new Promise((ok, nein) => opts.signal.addEventListener('abort', () => {
          globalThis.abgebrochen = true;
          nein(Error('Abbruch'));
        }));
        return Response.json({ok:true,data:{imageMatches:[],textMatches:[]}});
      }; true`);
    const auftrag = id => `chrome.runtime.sendMessage({typ:'ac:pruefen',anzeige:{
      anzeigenId:'80900${id}',titel:'Testinhalt',beschreibung:'Nur Test',bilder:[],
      verkaeufer:{name:'Beispiel',aktivSeit:'01.01.2018'}
    }})`;
    pruefe('Keine Übertragung vor Entscheidung', !(await werte(o, auftrag(0))).ok && await werte(swS,'!abgleiche.length'));
    await waehle('ablehnen');
    await werte(o, "document.querySelector('#sprache').value='en';document.querySelector('#sprache').dispatchEvent(new Event('change'));true");
    await warte(350);
    pruefe('Ablehnung auch auf Englisch sichtbar', await werte(o, "document.querySelector('#entscheidung').innerText.includes('are off') && document.querySelector('#erlauben').innerText.includes('Agree')"));
    await werte(o, "document.querySelector('#sprache').value='de';document.querySelector('#sprache').dispatchEvent(new Event('change'));true");
    await warte(350);
    pruefe('Ablehnung sperrt auch direkten Dienstauftrag', !await freigabe() && await werte(o,
      "chrome.runtime.sendMessage({typ:'ac:pruefen',anzeige:{anzeigenId:'123456789'}}).then(w=>w.ok === false)"));
    await waehle('erlauben');
    pruefe('Zustimmung ohne optionales Teilen', await freigabe() && await werte(o,
      "AnzeigenCheck.einstellungen.lade().then(w=>!w.teilen && !document.querySelector('#testen').disabled)"));
    pruefe('Abgleich ohne Speichern, nur Sitzung', (await werte(o, auftrag(1))).ok &&
      await werte(o, "chrome.storage.session.get('check:809001').then(w => !!w['check:809001'])") &&
      await werte(o, "chrome.storage.local.get(null).then(w => !JSON.stringify(w).includes('809001'))"));
    pruefe('Beitrag getrennt, zwei gleich große Aktionen und Datenschutz', await werte(o,
      `(() => { const [ja, nein] = document.querySelectorAll('#vergleich button');
        return ja.offsetWidth > 0 && ja.offsetWidth === nein.offsetWidth && ja.offsetHeight === nein.offsetHeight &&
          document.querySelector('#vergleich-datenschutz').href === 'https://tagcheck.info/datenschutz.html' &&
          document.documentElement.scrollWidth <= 360; })()`));
    await werte(o, "document.querySelector('#vergleich').scrollIntoView(); true");
    const vergleich = await cdp('Page.captureScreenshot', { format: 'png' }, o);
    fs.writeFileSync(path.join(process.env.TAGCHECK_SCHOTS || S, 'vergleich.png'), Buffer.from(vergleich.data, 'base64'));
    await waehle('vergleich-nein');
    pruefe('Nein gespeichert, Anzeigenprüfung bleibt aktiv', await freigabe() && await werte(o,
      "chrome.storage.local.get('vergleichTeilen').then(w=>w.vergleichTeilen===false)"));
    await werte(o, "window.originalSpeichern = AnzeigenCheck.einstellungen.speichere; AnzeigenCheck.einstellungen.speichere = async () => { throw Error() }; true");
    await waehle('vergleich-ja');
    pruefe('Speicherfehler gewährt kein Teilen', await werte(o,
      "AnzeigenCheck.einstellungen.lade().then(w=>!w.teilen && document.querySelector('#vergleich-status').textContent.includes('fehlgeschlagen'))"));
    await werte(o, "AnzeigenCheck.einstellungen.speichere = window.originalSpeichern; true");
    await waehle('vergleich-ja');
    pruefe('Teilen gesondert aktiviert', await werte(o, "AnzeigenCheck.einstellungen.lade().then(w=>w.teilen)"));
    pruefe('Nur auf Wunsch mit Teilen, jeweils ohne HTTP-Cache und Cookies', (await werte(o, auftrag(2))).ok &&
      await werte(swS, "JSON.stringify(abgleiche) === JSON.stringify([[false,'no-store','omit'],[true,'no-store','omit']])"));
    await werte(o, 'window.laufend = ' + auftrag(3) + ';true');
    await warte(250);
    await waehle('vergleich-nein');
    pruefe('Widerruf stoppt laufenden Vergleich', await werte(swS, 'globalThis.abgebrochen === true') &&
      await werte(o, 'window.laufend.then(w=>!w.ok)'));
    await werte(o, "document.querySelector('[type=submit]').click(); true");
    await warte(250);
    pruefe('Widerruf lässt Abgleich ohne Beiträge zu, Formular reaktiviert nichts', await freigabe() &&
      (await werte(o, auftrag(4))).ok && await werte(swS, 'abgleiche[3][0] === false'));
    await waehle('vergleich-ja');
    await waehle('ablehnen');
    pruefe('Widerruf entfernt Sitzungsdaten und Teilen', !await freigabe() && await werte(o,
      "chrome.storage.session.get(null).then(w=>!Object.keys(w).length && document.querySelector('#vergleich').hidden)"));
    await waehle('erlauben');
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
    pruefe('Store-Popup ohne Diagnose', await werte(p, "!AnzeigenCheck.chatdiagnose && !document.querySelector('#chat-diagnose')"));
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 600, deviceScaleFactor: 1, mobile: false }, p);
    pruefe('Popup: Beta am Chat, keine OCR im Popup und kein Überlauf', await werte(p,
      "document.querySelector('#chat-bereich:enabled .chat-beta').innerText.includes('Beta') && !!AnzeigenCheck.chatpruefung && !AnzeigenCheck.chatbilder && !document.querySelector('#chat-text') && document.documentElement.scrollWidth <= 320"));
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
      const apiTabs = (globalThis.browser ?? chrome).tabs;
      const sende = apiTabs.sendMessage.bind(apiTabs);
      apiTabs.sendMessage = async (...args) => args[1].typ !== 'ac:status' ? sende(...args) : ({ anzeigenId: '123456789', titel: 'Testmarker',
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
    const q = await cdp('Target.createTarget', { url: 'about:blank' });
    quellS = await verbinde(q.targetId);
    await cdp('Fetch.enable', { patterns: [{ urlPattern: direkt.url, resourceType: 'Document' }] }, quellS);
    await cdp('Page.navigate', { url: direkt.url }, quellS);
    await warte(700);
    pruefe('Einstellungsseite darf keinen Chat lesen', await werte(o, `(async () => {
      const [tab] = await chrome.tabs.query({ url: '${direkt.url}' });
      if (!tab) return false;
      const antwort = await chrome.tabs.sendMessage(tab.id, { typ: 'ac:unterhaltung' }).catch(() => undefined);
      return antwort == null;
    })()`));
    await cdp('Target.activateTarget', { targetId: q.targetId });
    await cdp('Page.reload', {}, p);
    await warte(800);
    await cdp('Target.activateTarget', { targetId: pop.targetId });
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 560, deviceScaleFactor: 1, mobile: false }, p);
    await werte(p, "document.querySelector('#chat-bereich').click(); document.querySelector('#chat-alternative').click()");
    await warte(500);
    await cdp('Target.activateTarget', { targetId: pop.targetId });
    await werte(p, "document.querySelector('#schnell-zurueck').click()");
    await direkt.pruefePopup(a => werte(p,a), a => werte(quellS,a), pruefe);
    const schuss = async (session,name) => {
      const { data } = await cdp('Page.captureScreenshot', { format:'png', captureBeyondViewport:true },session);
      fs.writeFileSync(path.join(process.env.TAGCHECK_SCHOTS || S, 'chat-' + name + '.png'), Buffer.from(data, 'base64'));
    };
    await schuss(p,'kurz');
    await werte(p, "document.querySelector('#schnell-details').click()");
    await cdp('Target.closeTarget', { targetId: pop.targetId });
    await warte(750);
    const detail = (await cdp('Target.getTargets')).targetInfos.find(t => t.url.endsWith('/chat/chat.html#details'));
    const d = await verbinde(detail.targetId);
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1024, deviceScaleFactor: 1, mobile: false }, d);
    await schuss(d,'details');
    await direkt.pruefeDetails(a => werte(d,a), a => werte(quellS,a), pruefe);
    await cdp('Page.reload', {}, d);
    await warte(500);
    pruefe('Neu laden ohne erneuten Import oder Verlaufsdaten', await werte(d,
      "!document.querySelector('#chat-verlauf').textContent && document.querySelector('#chat-ergebnis').textContent === AnzeigenCheck.i18n.t('chatAbgelaufen')"));
    const ziel = (await cdp('Target.getTargets')).targetInfos.find(t => t.url === 'chrome-extension://' + id + '/chat/chat.html');
    await cdp('Target.activateTarget', { targetId: ziel.targetId });
    const seite = await verbinde(ziel.targetId);
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }, seite);
    const foto = async name => {
      if (name === 'bildtext') {
        pruefe('Kopie benennt die Einschränkung ohne Originalnachrichten', await werte(seite, `(() => {
          document.querySelector('#chat .teilaktion button')?.click();
          const text = window.kopien.pop();
          return !!text && text.includes(AnzeigenCheck.i18n.t('chatBildGrenze')) && !/Abholung|Bildschirmfotos|Vorkasse/.test(text);
        })()`));
      }
      if (name === 'ergebnis') {
        pruefe('Chat kopiert nur die bereinigte Zusammenfassung auf Klick', await werte(seite, `
          !window.kopien.length && (() => {
            document.querySelector('#chat .teilaktion button').click();
            return window.kopien.length === 1 && window.kopien[0].includes('Chat') &&
              !/Privatmarker|fake.invalid|img src/.test(window.kopien[0]);
          })()`));
      }
      const { data } = await cdp('Page.captureScreenshot', { format: 'png' }, seite);
      fs.writeFileSync(path.join(process.env.TAGCHECK_SCHOTS || S, 'chat-' + name + '.png'), Buffer.from(data, 'base64'));
    };
    await werte(seite, "window.kopien=[];Object.defineProperty(navigator,'clipboard',{value:{writeText: async t=>{window.kopien.push(t)}}}); true");
    await direkt.pruefeImport(a => werte(seite, a), a => werte(quellS, a), pruefe, foto);
    pruefe('Import ohne Backend-Aufruf', await werte(swS, 'ideenTest.length === 1'));
    await require('./browserchat.cjs')(a => werte(seite, a), pruefe, foto);
    await werte(seite, "chrome.storage.local.set({sprache:'en',darstellung:'dunkel'})");
    await cdp('Page.reload', {}, seite);
    await warte(500);
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 720, deviceScaleFactor: 1, mobile: false }, seite);
    pruefe('Englisch, dunkel und schmal', await werte(seite,
      "document.documentElement.matches('.dunkel[lang=en]') && document.querySelector('h1').innerText.includes('Check chat') && document.documentElement.scrollWidth <= 320"));
    await foto('dunkel');
    pruefe('Englische Direktvorschau im schmalen Dunkelmodus', await werte(seite, `(async () => {
      const taste = document.querySelector('#chat-direkt');
      await taste.onclick();
      const v = document.querySelector('#chat-vorschau');
      return taste.textContent === 'Check current conversation' && v.querySelectorAll('li').length === 3 &&
        v.querySelector('h2').textContent === 'Loaded messages (3)' && document.documentElement.scrollWidth <= 320;
    })()`));
    await foto('import-dunkel');
    pruefe('Englische Zahlungshinweise am Anfang und Ende, schmaler Dunkelmodus', await werte(seite, `(() => {
      document.querySelector('#chat-vorschau .haupt').click();
      const liste = document.querySelector('#chat-verlauf ol');
      return liste.firstElementChild.textContent.startsWith('Payment requested') &&
        liste.lastElementChild.textContent.startsWith('Price offer declined') &&
        liste.querySelector('.plattform-hinweis')?.textContent.startsWith('Kleinanzeigen flagged') &&
        liste.querySelectorAll('li[data-von]').length === 3 && document.documentElement.scrollWidth <= 320;
    })()`));
    await schuss(seite,'zahlung-en');
    const eng = await cdp('Target.createTarget', { url: 'about:blank' });
    const menue = await verbinde(eng.targetId);
    await cdp('Target.activateTarget', { targetId: q.targetId });
    await cdp('Page.navigate', { url: 'chrome-extension://' + id + '/popup/popup.html' }, menue);
    await warte(700);
    await cdp('Target.activateTarget', { targetId: eng.targetId });
    await cdp('Emulation.setDeviceMetricsOverride', { width: 280, height: 560, deviceScaleFactor: 1, mobile: false }, menue);
    await werte(menue, "document.querySelector('#chat-bereich').focus()");
    const enter = async () => {
      for (const type of ['keyDown','keyUp']) {
        await cdp('Input.dispatchKeyEvent', { type, key:'Enter', code:'Enter', windowsVirtualKeyCode:13, text: type === 'keyDown' ? '\r' : '' }, menue);
      }
    };
    await enter();
    await enter();
    await warte(350);
    pruefe('Englisches Popup, Tastatur, Dunkelmodus und schmale Ansicht', await werte(menue, `
      document.documentElement.matches('.dunkel[lang=en]') && document.documentElement.scrollWidth <= 280 &&
      document.activeElement.id === 'schnell-status' && document.querySelector('#schnell-start').textContent === 'Check again' &&
      document.querySelector('#schnell-status').textContent.includes('Only loaded text messages') &&
      document.querySelector('#schnell-status').dataset.risiko === 'Vorsicht'`));
    await schuss(menue,'kurz-en');
    await werte(quellS, "document.querySelector('.MessageList').innerHTML = " + JSON.stringify(direkt.mitBild('Ja.')) + "; true");
    await werte(menue, "document.querySelector('#schnell-start').onclick().then(() => true)");
    pruefe('Englische Bildwahl vor Textanalyse, schmaler Dunkelmodus', await werte(menue, `
      !document.querySelector('#schnell-status').dataset.risiko && document.documentElement.scrollWidth <= 280 &&
      document.querySelector('#schnell-text').innerText === 'Check text messages only' &&
      document.querySelector('#schnell-status').textContent.includes('Image attachments not checked: 1')`));
    await schuss(menue,'bildwahl-en');
    await werte(menue, "document.querySelector('#schnell-text').click()");
    pruefe('Englisches Ergebnis auf Text beschränkt', await werte(menue, `
      document.querySelector('#schnell-status').dataset.risiko === 'Neutral' &&
      document.querySelector('#schnell-status').textContent.includes('Limited assessment') &&
      document.documentElement.scrollWidth <= 280`));
    await werte(quellS, "document.querySelector('.MessageList').setAttribute('aria-busy','true')");
    pruefe('Erneute Prüfung verwirft altes Ergebnis auch bei Ladefehler', await werte(menue, `(async () => {
      await document.querySelector('#schnell-start').onclick();
      return document.querySelector('#schnell-details').hidden &&
        document.querySelector('#schnell-status').textContent === AnzeigenCheck.i18n.t('chatLaedt');
    })()`));

    // Echter Neustart ohne Neuladen der Erweiterung oder des Profils.
    await cdp('ServiceWorker.enable', {}, o);
    await warte(500);
    const aktiv = [...worker.values()].find(w => w.scriptURL.includes(id) && w.runningStatus === 'running');
    if (!aktiv) throw Error('Aktiver Hintergrunddienst fehlt');
    await werte(o, "chrome.storage.session.set({'check:809004':{zeit:1}})");
    await cdp('Target.detachFromTarget', { sessionId: swS });
    await cdp('ServiceWorker.stopWorker', { versionId: aktiv.versionId }, o);
    await warte(500);
    pruefe('Worker wirklich gestoppt', worker.get(aktiv.versionId).runningStatus === 'stopped');
    pruefe('Neue Instanz liest Freigabe und Sitzung', await freigabe() &&
      await werte(o, "chrome.storage.session.get('check:809004').then(w => w['check:809004'].zeit === 1)"));
    if (vorher) await werte(o, 'chrome.storage.local.set({autoSuche:true})');
    if (vorher) pruefe('Neustart behält verschlüsselte Automatikpause', await werte(o,
      "chrome.runtime.sendMessage({typ:'ac:suchen',automatisch:true,anzeige:{anzeigenId:'809005',titel:'Nintendo Switch Zelda'}}).then(w => w.schonVersucht === true)"));

    // Entwicklerfassung im selben isolierten Browser, mit eigener Erweiterungs-ID.
    const lokal = await cdp('Extensions.loadUnpacked', { path: path.join(HILFE.WURZEL,'extension') });
    // Bei Erstinstallation öffnet TagCheck die Entscheidung in einem eigenen Tab.
    // Erst danach die synthetische Chatquelle aktivieren und das Popup laden.
    const optionenUrl = 'chrome-extension://' + lokal.id + '/options/options.html';
    let offen = false;
    for (let i = 0; i < 50 && !offen; i++) {
      await warte(100);
      offen = (await cdp('Target.getTargets')).targetInfos.some(t => t.url === optionenUrl);
    }
    pruefe('Erstinstallation öffnet die Freigabe', offen);
    await cdp('Page.reload', {}, quellS);
    await warte(700);
    await cdp('Target.activateTarget', { targetId: q.targetId });
    const popupUrl = 'chrome-extension://' + lokal.id + '/popup/popup.html';
    await cdp('Page.navigate', { url: popupUrl }, menue);
    let bereit = false;
    for (let i = 0; i < 50 && !bereit; i++) {
      await warte(100);
      bereit = await werte(menue, `location.href === '${popupUrl}' && !!document.querySelector('#chat-diagnose') && document.querySelector('#ideen').hidden`).catch(() => false);
    }
    if (!bereit) throw Error('Entwickler-Popup vor Zustimmung nicht bereit');
    pruefe('Ohne Anzeigenfreigabe bleibt die lokale Chatprüfung verfügbar', await werte(menue,
      "!document.querySelector('#chat-bereich').disabled && !document.querySelector('#meldung').hidden"));
    await cdp('Target.activateTarget', { targetId: eng.targetId });
    await direkt.pruefeDiagnose(a => werte(menue,a), a => werte(quellS,a), pruefe, name => schuss(menue,name));
  } catch (e) { console.log('ABBRUCH', e.message); bad++; }
  console.log(`${n - bad} / ${n} bestanden`);
  chrome.kill(); process.exit(bad ? 1 : 0);
})();
