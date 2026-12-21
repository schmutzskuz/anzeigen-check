// Speichergrenzen am echten Dienst mit synthetischen Ergebnissen, ohne Netz oder Browserprofil.
'use strict';
const H = require('../hilfe.cjs');
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const tag = 86400000;
let jetzt = Date.now(), n = 0;
const uhr = class extends Date { static now() { return jetzt; } };
const ctx = vm.createContext({ TextEncoder, URL, crypto, setTimeout, clearTimeout, Date: uhr });
for (const datei of ['selectors', 'parser', 'hash-text', 'suche', 'verkaeufer', 'dienst']) {
  vm.runInContext(fs.readFileSync(H.WURZEL + '/core/' + datei + '.js', 'utf8'), ctx);
}
const AC = ctx.AnzeigenCheck;
AC.einstellungen = {
  lade: async () => ({ backendUrl: 'https://api.example.invalid', teilen: false }),
  normalisiereUrl: url => url,
};
AC.suche.leseErgebnisse = () => [{
  adId: '900002', titel: 'Testkonsole Modell 11', preis: 11000, ort: 'Musterort',
  verkaeuferId: '7654321', link: 'https://example.invalid/angebot', beschreibung: 'AUSZUG',
  bildUrl: 'https://example.invalid/bild', vorschauUrl: 'https://example.invalid/vorschau',
}];
const daten = {};
const speicher = {
  get: async k => structuredClone(k === null ? daten : { [k]: daten[k] }),
  set: async obj => Object.assign(daten, structuredClone(obj)),
  remove: async liste => { for (const k of [].concat(liste)) delete daten[k]; },
};
const holen = async (url, opt) => {
  if (opt.art === 'text') return { ok: true, status: 200, daten: '<html></html>' };
  const aktion = new URL(url).searchParams.get('action');
  const data = { market: { market: null }, feedback: { gespeichert: true } }[aktion];
  assert.ok(data, 'Unerwartete Aktion');
  return { ok: true, status: 200, daten: { ok: true, data } };
};
const dienst = AC.dienst.erzeuge({ speicher, holen, stand: 'test' });
const sende = (typ, id, extra = {}) => dienst.bearbeite({
  typ, anzeige: { anzeigenId: id, titel: 'Testkonsole Modell 11', beschreibung: 'EIGENER_TEXT',
    bilder: [], preisCent: 12000, kategorie: [], verkaeufer: { id: '120', name: 'TESTNAME' } },
  ...extra,
});
function pruefe(ok, grund) { assert.ok(ok, grund); n++; }
async function probe() {
  const suche = id => sende('ac:suchen', id, { automatisch: true });
  pruefe((await suche('900001')).ok, 'Suchlauf');
  const k = Object.keys(daten).find(x => x.startsWith('anfrage:'));
  pruefe(k && !k.includes('Testkonsole'), 'Suchbegriff im Schlüssel');
  console.log('Felder des Ergebnis-Caches:', Object.keys(daten[k].ergebnisse[0]).sort().join(', '));
  pruefe((await sende('ac:melden', '900001', { meldung: {
    verdict: 'passt', score: 90, reasons: [], comment: 'KOMMENTAR', snapshot: { anzeige: { titel: 'MOMENTAUFNAHME' } },
  } })).ok, 'Bestätigung');
  pruefe(!/KOMMENTAR|MOMENTAUFNAHME|EIGENER_TEXT|TESTNAME/.test(JSON.stringify(daten)), 'Unerwartete Inhalte');
  pruefe(!/AUSZUG|7654321/.test(JSON.stringify(daten['suche:900001'])), 'Textauszug oder Verkäufer-ID im Langzeitcache');
  pruefe(Object.keys(daten['meldung:900001']).sort().join() === 'verdict,zeit', 'Meldungsmerker');
  jetzt += tag;
  pruefe((await suche('900003')).ok && daten[k].zeit === jetzt, 'Erneuerung nach 24 Stunden');
  jetzt += 59 * tag;
  pruefe((await suche('900004')).ok, 'Erfolgreicher Aufräumauslöser');
  pruefe(!daten['suche:900001'] && !daten['autosuche:900001'] && daten['autosuche:900003'], '60-Tage-Grenze');
  jetzt += 120 * tag;
  pruefe((await sende('ac:meldung-stand', '900001')).daten === null, 'Abgelaufener Merker bleibt unsichtbar');
  pruefe((await suche('900005')).ok && !daten['meldung:900001'], 'Entfernung beim nächsten Aufräumen');
  console.log(n + ' / ' + n + ' bestanden');
}
probe().catch(e => { console.error(e); process.exitCode = 1; });
