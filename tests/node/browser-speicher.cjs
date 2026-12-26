// Tatsächliche Browseradapter in isolierten Worker-Kontexten, ohne Netzwerk.
'use strict';
const { WURZEL } = require('../hilfe.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
let n = 0;
const pruefe = (wert, grund) => { assert.ok(wert, grund); n++; };

function bereich(inhalt) {
  return {
    async get(keys) {
      if (keys === null) return structuredClone(inhalt);
      return Object.fromEntries([].concat(keys).filter(k => Object.hasOwn(inhalt, k)).map(k => [k, inhalt[k]]));
    },
    async set(w) { Object.assign(inhalt, w); },
    async remove(keys) { for (const k of [].concat(keys)) delete inhalt[k]; },
  };
}

async function test() {
  const alt = {
    sprache:'en', darstellung:'dunkel', teilen:true, autoSuche:false, fremd:42,
    kleinanzeigenAbrufe:[1], kleinanzeigenSperre:10, letzteSuche:2,
    'anfrage:alt':{ auszug:'Privatmarker' }, 'check:809001':{}, 'meldung:809001':{},
  };
  const ram = {};
  const storage = { local: bereich(alt), session: bereich(ram) };
  function starte() {
    const ctx = vm.createContext({ chrome:{ storage }, AnzeigenCheck:{}, URL });
    for (const name of ['einstellungen','sitzung']) {
      vm.runInContext(fs.readFileSync(path.join(WURZEL,'extension/src',name + '.js'),'utf8'), ctx);
    }
    return ctx.AnzeigenCheck;
  }
  const ac = starte();
  const lesen = storage.local.get;
  let fehler = true;
  storage.local.get = async k => {
    if (fehler) throw Error('Speicher nicht verfügbar');
    return lesen(k);
  };
  await assert.rejects(ac.sitzung.bereit());
  fehler = false;
  pruefe(await ac.sitzung.bereit(), 'Neuer Versuch nach Lesefehler');
  const w = await ac.einstellungen.lade();
  pruefe(!w.teilen && w.anzeigenFreigabe === null, 'Alter Standard ist kein Opt-in');
  pruefe(w.sprache === 'en' && w.darstellung === 'dunkel' && !w.autoSuche && alt.fremd === 42, 'Präferenzen und unbekannte Schlüssel erhalten');
  pruefe(!Object.keys(alt).some(k => k.includes(':')), 'Keine alten Ergebnisschlüssel');
  const lauf = new AbortController();
  const s = ac.sitzung.speicher(lauf.signal);
  for (const k of ['anfrage:Suchtext','verkaeufer:809001','saetze:809001','meldung:809001','suche:809001','check:809001']) {
    await s.set({ [k]:{text:'Privatmarker'} });
    pruefe(ram[k] && !JSON.stringify(alt).includes('Privatmarker'), k);
  }
  const neu = starte().sitzung;
  pruefe((await neu.speicher(lauf.signal).get('anfrage:Suchtext'))['anfrage:Suchtext'].text === 'Privatmarker', 'Sitzung übersteht Worker-Wechsel');
  await s.set({ letzteSuche:1234 });
  pruefe(alt.letzteSuche === 1234 && !ram.letzteSuche && alt.kleinanzeigenAbrufe[0] === 1 && alt.kleinanzeigenSperre === 10, 'Technische Fristen bleiben');
  storage.session.set = async () => { throw Error('Kein Platz'); };
  await s.set({ 'anfrage:neu':{text:'Privatmarker'} });
  pruefe(!JSON.stringify(alt).includes('Privatmarker') && ram['meldung:809001'], 'Kein dauerhafter Ausweichcache bei vollem Sitzungsspeicher');
  lauf.abort();
  await assert.rejects(s.set({'check:809002':{}}));
  await neu.leeren();
  pruefe(!Object.keys(ram).length && alt.sprache === 'en', 'Widerruf löscht Sitzungsdaten und sperrt verspätete Speicherung');
  console.log(n + ' / ' + n + ' bestanden');
}
test().catch(e => { console.error(e); process.exitCode = 1; });
