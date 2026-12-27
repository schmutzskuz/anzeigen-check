// Optional nach node build.mjs. Nur Testprofil, keine Verbindung zu echten Anzeigen oder Servern.
'use strict';
const direkt = require('./chrome/direktimport.cjs');
const H = require('./hilfe.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const firefox = process.env.TAGCHECK_FIREFOX;
if (!firefox || !fs.existsSync(firefox)) H.ueberspringe('TAGCHECK_FIREFOX auf eine vorhandene Firefox-Datei setzen');
const profil = H.tempOrdner('firefox');
const paket = path.join(H.DIST, 'store', 'firefox');
const manifest = JSON.parse(fs.readFileSync(path.join(paket, 'manifest.json'), 'utf8'));
const id = manifest.browser_specific_settings.gecko.id;
const prefs = {
  'network.proxy.type': 1, 'network.proxy.http': '127.0.0.1', 'network.proxy.http_port': 1,
  'network.proxy.ssl': '127.0.0.1', 'network.proxy.ssl_port': 1, 'network.proxy.failover_direct': false,
  'network.trr.mode': 5, 'network.dns.disablePrefetch': true, 'network.prefetch-next': false,
  'network.captive-portal-service.enabled': false, 'network.connectivity-service.enabled': false,
  'app.normandy.enabled': false, 'datareporting.healthreport.uploadEnabled': false,
  'browser.shell.checkDefaultBrowser': false, 'browser.startup.page': 0,
};
fs.writeFileSync(path.join(profil, 'user.js'), Object.entries(prefs)
  .map(([k, v]) => `user_pref(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('\n'));
const prozess = spawn(firefox, ['-headless', '-no-remote', '-profile', profil, '--remote-debugging-port', '0', 'about:blank'],
  // BiDi benötigt nur für das isolierte Wegwerfprofil Zugriff auf eigene Erweiterungsseiten.
  { windowsHide: true, env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' }, stdio: ['ignore', 'ignore', 'pipe'] });
const warte = ms => new Promise(ok => setTimeout(ok, ms));
const offen = new Map();
let ws, nr = 0, n = 0;
function befehl(method, params = {}) {
  return new Promise((ok, nein) => {
    const id = ++nr;
    const timer = setTimeout(() => nein(Error('Zeitüberschreitung ' + method)), 18000);
    offen.set(id, m => {
      clearTimeout(timer);
      if (m.error) nein(Error(method + ': ' + m.error + ' ' + m.message.slice(0, 170)));
      else ok(m.result);
    });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
function pruefe(name, wert) {
  assert.equal(wert, true, name);
  console.log('ok', name);
  n++;
}

async function start() {
  const anzeige = 'https://www.kleinanzeigen.de/s-anzeige/test/1234567890-227-1916';
  // Synthetische Anzeige mit kyrillischen Zeichen im Zahlungsbegriff (#72).
  const html = `<!doctype html><title>Test</title><p id="viewad-ad-id-box">1234567890</p>
    <h1 id="viewad-title">Test Konsole</h1><p id="viewad-price">100 €</p>
    <p id="viewad-description-text">Nur per \u0420\u0430y\u0420\u0430l als Freund</p>`;
  let netzfehler;
  const basis = await new Promise((ok, nein) => {
    const timer = setTimeout(() => nein(Error('Firefox-Start fehlgeschlagen')), 20000);
    prozess.stderr.on('data', daten => {
      const adresse = daten.toString().match(/ws:\/\/(?:127\.0\.0\.1|localhost):\d+/);
      if (adresse) { clearTimeout(timer); ok(adresse[0]); }
    });
  });
  ws = new WebSocket(basis + '/session');
  await once(ws, 'open');
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === 'network.beforeRequestSent' && m.params.isBlocked) {
      const { request, url } = m.params.request;
      if (url === anzeige || url === direkt.url) {
        befehl('network.provideResponse', { request, statusCode: 200,
          headers: [{ name: 'Content-Type', value: { type: 'string', value: 'text/html; charset=utf-8' } }],
          body: { type: 'string', value: url === anzeige ? html : direkt.html }
        }).catch(e => { netzfehler = e; });
      } else befehl('network.failRequest', { request }).catch(e => { netzfehler = e; });
    }
    if (m.id) { offen.get(m.id)?.(m); offen.delete(m.id); }
  };
  const sitzung = await befehl('session.new', { capabilities: {} });
  console.log('Firefox', sitzung.capabilities.browserVersion);
  let [{ context }] = (await befehl('browsingContext.getTree')).contexts;
  const lade = url => befehl('browsingContext.navigate', { context, url, wait: 'complete' });
  async function lies(expression, ziel = context) {
    const r = await befehl('script.evaluate', { expression, target: { context: ziel }, awaitPromise: true });
    if (r.type === 'exception') throw Error('Skriptfehler im Test: ' + r.exceptionDetails.text.slice(0, 120));
    return r.result.value;
  }
  async function bis(test) {
    for (let i = 0; i < 50; i++) {
      if (await test()) return true;
      await warte(150);
    }
    return false;
  }
  await befehl('session.subscribe', { events: ['network.beforeRequestSent'] });
  await befehl('network.addIntercept', { phases: ['beforeRequestSent'], urlPatterns: [{ type: 'pattern', protocol: 'https' }, { type: 'pattern', protocol: 'http' }] });
  const vorher = process.env.TAGCHECK_VORVERSION;
  async function optionenOeffnen() {
    await lies("document.querySelector('.ac-optionen').click()");
    let seite;
    await bis(async () => {
      seite = (await befehl('browsingContext.getTree')).contexts.find(c =>
        c.url.startsWith('moz-extension://') && c.url.endsWith('/options/options.html'));
      return !!seite;
    });
    pruefe('Einstellungsseite geöffnet', !!seite);
    context = seite.context;
    await bis(() => lies("!!document.querySelector('#backend')"));
  }
  const installieren = pfad => befehl('webExtension.install', { extensionData: { type: 'path', path: pfad } });
  const startseite = context;
  const test = await installieren(vorher ? path.resolve(vorher, 'firefox') : paket);
  if (vorher) pruefe('Vorversion mit derselben ID', test.extension === id);
  // Auch ohne Vorversion vor dem eigentlichen Test Deutsch einstellen und die
  // Preissuche der Testanzeige vom unveränderten Speichervergleich im Chat trennen.
  await lade(anzeige);
  await bis(() => lies("!!document.querySelector('.ac-optionen')"));
  await optionenOeffnen();
  if (vorher) pruefe('Ausgangsversion', await lies('browser.runtime.getManifest().version') === H.erwarteteVorversion());
  await lies("browser.storage.local.set({sprache:'de',darstellung:'dunkel',teilen:false,autoSuche:false})");
  if (vorher) await lies("browser.storage.local.set({'anfrage:alt':{text:'Muster'}, 'meldung:91234':{zeit:Date.now()}, 'autosuche:91234':{zeit:Date.now()}})");
  await befehl('browsingContext.close', { context });
  context = startseite;
  await lade('about:blank');
  const addon = vorher ? await installieren(paket) : test;
  pruefe('Store-Paket temporär geladen', addon.extension === id);
  await lade(anzeige);
  pruefe('Automatisches Panel', await bis(() => lies("!!document.querySelector('#ac-panel .ac-zahl')")));
  pruefe('Zahlungshinweis und Score', await lies("document.querySelector('#ac-panel .ac-zahl').textContent === '69'"));
  pruefe('Statuslogo und Teilen', await bis(() => lies(`document.querySelector('#ac-panel .ac-marke img')?.naturalWidth === 48
    && !!document.querySelector('.teilaktion button')`)));
  pruefe('Ein- und Ausklappen', await lies(`(() => {
    const taste = document.querySelector('#ac-panel .ac-einklappen');
    taste.click();
    const zu = taste.getAttribute('aria-expanded') === 'false';
    taste.click();
    return zu && taste.getAttribute('aria-expanded') === 'true';
  })()`));
  const positiv = "document.querySelector('#ac-panel .ac-melde-passt').click()";
  await lies(positiv);
  pruefe('„Passt“ wartet auf Bestätigung', await bis(() => lies("!!document.querySelector('#ac-panel .ac-melde-hinweis') && !document.querySelector('#ac-panel .ac-melde-text')")));
  await lies(positiv);
  pruefe('Ohne Zustimmung geschlossen', await bis(() => lies("!document.querySelector('#ac-panel .ac-melde-hinweis')")));
  const formular = "document.querySelector('#ac-panel .ac-melde-falsch').click()";
  await lies(formular);
  pruefe('Bewertungsformular geöffnet', await bis(() => lies("!!document.querySelector('#ac-panel .ac-melde-text')")));
  await lies(formular);
  pruefe('Ohne Absendung geschlossen', await bis(() => lies("!document.querySelector('#ac-panel .ac-melde-text')")));
  await lies("document.querySelector('#viewad-description-text').textContent = 'Nur Abholung'");
  pruefe('Automatische Neubewertung', await bis(() => lies("Number(document.querySelector('#ac-panel .ac-zahl').textContent) > 69")));
  await lies("document.querySelector('#viewad-description-text').textContent = 'Zahlung per PayPa Freunde.'");
  pruefe('Verkürzte Zahlungsart begrenzt den Score', await bis(() => lies("document.querySelector('#ac-panel .ac-zahl').textContent === '69'")));
  const quellKontext = context;
  await optionenOeffnen();
  pruefe('Native Freigabe, kein zweiter Dialog, Teilen optional', await lies(
    "document.querySelector('#freigabe').hidden && !document.querySelector('#vergleich').hidden && !document.querySelector('#vergleich-ja').disabled && !document.querySelector('#feedback-rechte').hidden"));
  if (vorher) pruefe('Alte Daten entfernt, Abrufpausen verschlüsselt', await lies(
    "browser.storage.local.get(null).then(w => !!w.abrufpausenV1 && !Object.keys(w).some(k => k.includes(':')))"));
  if (vorher) pruefe('Version und Einstellungen nach Update', await lies(`(async () => {
    const w = await AnzeigenCheck.einstellungen.lade();
    return browser.runtime.getManifest().version === '${manifest.version}' && w.sprache === 'de' &&
      w.darstellung === 'dunkel' && w.autoSuche === false && w.teilen === false;
  })()`));
  await lies("document.querySelector('#vergleich-ja').click()");
  pruefe('Firefox kann freiwillig beitragen', await bis(() => lies("AnzeigenCheck.einstellungen.lade().then(w=>w.teilen)")));
  await lies("document.querySelector('#vergleich-nein').click()");
  pruefe('Firefox beendet Beiträge ohne weitere Anzeigenfreigabe', await bis(() => lies(
    "AnzeigenCheck.einstellungen.lade().then(w=>!w.teilen && !w.vergleichOffen && w.anzeigenFreigabe===null)")));
  await befehl('browsingContext.navigate', { context: quellKontext, url: direkt.url, wait: 'complete' });
  const popup = context;
  await lies(`(async () => {
    const [tab] = await browser.tabs.query({ url: '${direkt.url}' });
    await browser.tabs.update(tab.id, { active: true });
    location.href = browser.runtime.getURL('popup/popup.html');
  })()`);
  await bis(() => lies("!!document.querySelector('#chat-bereich')?.textContent.trim()"));
  await lies("browser.tabs.getCurrent().then(tab => browser.tabs.update(tab.id,{active:true})).then(()=>true)");
  await lies("document.querySelector('#chat-bereich').click(); document.querySelector('#chat-alternative').click()");
  await warte(450);
  await lies("browser.tabs.getCurrent().then(tab => browser.tabs.update(tab.id,{active:true})).then(()=>true)");
  await lies("document.querySelector('#schnell-zurueck').click()");
  await direkt.pruefePopup(lies, a => lies(a, quellKontext), pruefe);
  await lies("document.querySelector('#schnell-details').click()");
  await bis(async () => {
    const d = (await befehl('browsingContext.getTree')).contexts.find(c => c.url.endsWith('/chat/chat.html#details'));
    if (d) context = d.context;
    return !!d;
  });
  await befehl('browsingContext.close', { context: popup });
  await bis(() => lies("!!document.querySelector('#chat-verlauf li')"));
  await direkt.pruefeDetails(lies, a => lies(a, quellKontext), pruefe);
  await bis(async () => {
    const chat = (await befehl('browsingContext.getTree')).contexts.find(c =>
      c.url.startsWith('moz-extension://') && c.url.endsWith('/chat/chat.html'));
    if (chat) context = chat.context;
    return !!chat;
  });
  await bis(() => lies("!!document.querySelector('#chat-direkt')"));
  await direkt.pruefeImport(lies, a => lies(a, quellKontext), pruefe);
  await require('./chrome/browserchat.cjs')(lies, pruefe);
  if (netzfehler) throw netzfehler;
  console.log(`${n} / ${n} bestanden`);
}
start().catch(e => {
  console.error('FEHLER', e.message);
  process.exitCode = 1;
}).finally(async () => {
  if (ws?.readyState === 1) {
    await befehl('browser.close').catch(() => {});
    ws.close();
  }
  if (prozess.exitCode === null) prozess.kill();
});
