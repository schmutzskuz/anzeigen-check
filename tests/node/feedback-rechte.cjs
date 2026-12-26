// Freiwillige Meldungen im echten Hintergrundskript mit nachgebildeten Browserrechten.
// Die Dienstgrenze bleibt lokal. Kein HTTP-Aufruf und keine Anzeigendaten.
'use strict';
const { DIST, WURZEL } = require('../hilfe.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const manifest = browser => JSON.parse(fs.readFileSync(path.join(DIST, 'store', browser, 'manifest.json'), 'utf8'));
const ff = manifest('firefox');
const datentypen = ff.browser_specific_settings.gecko.data_collection_permissions;
const text = 'personalCommunications';
const technik = 'technicalAndInteraction';
const skript = fs.readFileSync(path.join(WURZEL, 'extension/src/background.js'), 'utf8');
let anzahl = 0;
function pruefe(ist, soll, name) {
  assert.deepEqual(ist, soll, name);
  anzahl++;
}

function hintergrund(firefox) {
  let auftrag, schliesse, tab = 0, erlaubt = [], anzeigenFreigabe;
  const timer = new Map();
  const aufrufe = [];
  const url = firefox ? 'moz-extension://test/' : 'chrome-extension://test/';
  const api = {
    runtime: {
      id: 'test', getURL: pfad => url + pfad, getManifest: () => ff,
      onInstalled: { addListener() {} }, onMessage: { addListener: fn => { auftrag = fn; } },
    },
    tabs: {
      onRemoved: { addListener(fn) { schliesse = fn; } }, onUpdated: { addListener() {} },
      async create() { return { id: ++tab }; },
      async update(id) { if (id === 5) throw Error('Tab geschlossen'); },
    },
    storage: { local: { get: async () => ({ anzeigenFreigabe }) }, onChanged: { addListener() {} } },
    permissions: { async getAll() {
      if (!firefox || erlaubt === null) throw Error('Keine Auskunft');
      return { data_collection: erlaubt };
    } },
  };
  const dienst = {
    async bearbeite(n) { aufrufe.push(n.typ); return { ok: true }; },
    async sendeIdee() { aufrufe.push('idee'); return { ok: true }; },
  };
  vm.runInNewContext(skript, {
    setTimeout(fn, ms, id) { timer.set(id, () => fn(id)); return id; },
    clearTimeout(id) { timer.delete(id); },
    [firefox ? 'browser' : 'chrome']: api,
    AbortController,
    AnzeigenCheck: { dienst: { erzeuge: () => dienst }, sitzung: { bereit: async () => true, speicher() {} } },
  });
  const popup = url + 'popup/popup.html';
  const seite = 'https://www.kleinanzeigen.de/';
  const sende = (nachricht, quelle, id) => new Promise(ok => {
    if (!auftrag(nachricht, { id: 'test', url: quelle, tab: { id } }, ok)) ok(null);
  });
  return {
    uebergib: (befund, quelle = popup) => sende({ typ: 'ac:chat-details', befund }, quelle),
    hole: (id, quelle = url + 'chat/chat.html#details') => sende({ typ: 'ac:chat-abholen' }, quelle, id),
    timer, schliesse,
    freigabe: liste => { erlaubt = liste; },
    anzeigen: wert => { anzeigenFreigabe = wert; },
    idee: (quelle = popup) => sende({ typ: 'ac:idee', daten: {} }, quelle),
    bewertung: comment => sende({ typ: 'ac:melden', meldung: { comment } }, seite),
    pruefung: () => sende({ typ: 'ac:pruefen' }, seite),
    aufrufe,
  };
}

(async () => {
  pruefe(ff.incognito, 'not_allowed', 'Privatfenster ausgeschlossen');
  pruefe(datentypen.required, ['websiteContent', 'browsingActivity'], 'Pflichtangaben wie zuvor');
  pruefe(datentypen.optional, [text, technik], 'Feedback getrennt und optional');
  pruefe(manifest('chrome').browser_specific_settings, undefined, 'Keine Firefox-Felder in Chrome');
  const f = hintergrund(true);
  for (const stand of [[], null, undefined]) {
    f.freigabe(stand);
    pruefe((await f.idee()).ok, false, 'Idee bei fehlender Freigabe gesperrt');
    pruefe((await f.bewertung('')).ok, false, 'Bewertung ohne Freigabe gesperrt');
  }
  pruefe(f.aufrufe, [], 'Keine Übermittlung bei fehlender Auskunft');
  pruefe((await f.pruefung()).ok, true, 'Anzeigenprüfung unabhängig von Feedback');
  f.freigabe([technik]);
  pruefe((await f.bewertung(null)).ok, true, 'Bewertung ohne Kommentar');
  pruefe((await f.bewertung('Text')).fehler.schluessel, 'feedbackTextFehlt', 'Kommentar gesperrt');
  f.freigabe([text]);
  pruefe((await f.idee()).ok, true, 'Idee ohne technische Daten');
  pruefe(await f.idee('https://www.kleinanzeigen.de/'), null, 'Idee nur aus dem Popup');
  pruefe((await f.bewertung('Text')).fehler.schluessel, 'feedbackTechnikFehlt', 'Beide Kategorien notwendig');
  f.freigabe([text, technik]);
  pruefe((await f.bewertung('Text')).ok, true, 'Bewertung mit Kommentar');
  f.freigabe([]);
  pruefe((await f.idee()).ok, false, 'Widerruf sofort wirksam');
  pruefe(f.aufrufe, ['ac:pruefen', 'ac:melden', 'idee', 'ac:melden'], 'Nur zugelassene Aufträge');
  const c = hintergrund(false);
  for (const wahl of [undefined, false, 'true', 1]) {
    c.anzeigen(wahl);
    pruefe((await c.pruefung()).ok, false, 'Ohne ausdrückliches Ja keine Anzeige');
    pruefe((await c.idee()).ok, false, 'Keine Idee ohne Freigabe');
    pruefe((await c.bewertung('Text')).ok, false, 'Keine Rückmeldung ohne Freigabe');
  }
  pruefe(c.aufrufe, [], 'Keine Dienstaufrufe vor Zustimmung');
  c.anzeigen(true);
  pruefe((await c.idee()).ok, true, 'Chromium ohne Mozilla-Abfrage');
  pruefe((await c.bewertung('Text')).ok, true, 'Chromium-Bewertung');
  c.anzeigen(false);
  pruefe((await c.pruefung()).ok, false, 'Widerruf sperrt neue Aufträge');
  for (const h of [c,f]) {
    const fremd = 'https://www.kleinanzeigen.de/';
    const stand = h.aufrufe.length;
    pruefe(await h.uebergib('A', fremd), null, 'Keine Übergabe aus der Website');
    await h.uebergib('A');
    await h.uebergib('B');
    pruefe(await h.hole(1, fremd), null, 'Kein Zugriff aus dem Content Script');
    pruefe(await h.hole(77), null, 'Keine Übergabe an einen fremden Tab');
    pruefe(await h.hole(2), 'B', 'Zweiter Tab zuerst');
    pruefe(await h.hole(1), 'A', 'Erster Tab bleibt unabhängig');
    pruefe(await h.hole(1), null, 'Kein zweiter Zugriff');
    await h.uebergib('C');
    h.schliesse(3);
    pruefe(await h.hole(3), null, 'Geschlossenen Tab aufgeräumt');
    await h.uebergib('D');
    h.timer.get(4)();
    pruefe(await h.hole(4), null, 'Ablauffrist verwirft Übergabe');
    pruefe(await h.uebergib('E'), false, 'Fehler beim Öffnen');
    pruefe(await h.hole(5), null, 'Fehlgeschlagene Übergabe entfernt');
    pruefe(h.timer.size, 0, 'Keine verwaisten Timer');
    pruefe(h.aufrufe.length, stand, 'Keine Übergabe an den Anzeigendienst');
  }
  console.log(`${anzahl} / ${anzahl} bestanden`);
})().catch(e => { console.error(e); process.exitCode = 1; });
