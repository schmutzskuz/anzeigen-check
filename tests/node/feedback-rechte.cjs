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
  let auftrag, erlaubt = [];
  const aufrufe = [];
  const url = firefox ? 'moz-extension://test/' : 'chrome-extension://test/';
  const api = {
    runtime: {
      id: 'test', getURL: pfad => url + pfad, getManifest: () => ff,
      onInstalled: { addListener() {} }, onMessage: { addListener: fn => { auftrag = fn; } },
    },
    tabs: { onUpdated: { addListener() {} } },
    storage: { local: {} },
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
    [firefox ? 'browser' : 'chrome']: api,
    AnzeigenCheck: { dienst: { erzeuge: () => dienst } },
  });
  const popup = url + 'popup/popup.html';
  const seite = 'https://www.kleinanzeigen.de/';
  const sende = (nachricht, quelle) => new Promise(ok => {
    if (!auftrag(nachricht, { id: 'test', url: quelle }, ok)) ok(null);
  });
  return {
    freigabe: liste => { erlaubt = liste; },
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
  pruefe((await c.idee()).ok, true, 'Chromium ohne Mozilla-Abfrage');
  pruefe((await c.bewertung('Text')).ok, true, 'Chromium-Bewertung');
  console.log(`${anzahl} / ${anzahl} bestanden`);
})().catch(e => { console.error(e); process.exitCode = 1; });
