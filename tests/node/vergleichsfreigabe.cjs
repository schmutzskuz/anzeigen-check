// Echter App-Adapter und Dienst, nur synthetische Antworten im Arbeitsspeicher.
'use strict';
const H = require('../hilfe.cjs');
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
let n = 0;
const pruefe = (ok, grund) => { assert.ok(ok, grund); n++; };

async function fall(alt, ja, widerruf) {
  const ctx = vm.createContext({ TextEncoder, URL, crypto, setTimeout, clearTimeout });
  for (const datei of ['core/selectors', 'core/parser', 'core/hash-text', 'core/suche',
    'core/verkaeufer', 'core/dienst', 'app/www/einstellungen']) {
    vm.runInContext(fs.readFileSync(H.WURZEL + '/' + datei + '.js', 'utf8'), ctx);
  }
  const AC = ctx.AnzeigenCheck;
  const daten = { ...alt, 'verkaeufer:120': { zeit: Date.now(), anzeigen: [{ adId: '900123', saetze: ['a'.repeat(64)] }] } };
  const speicher = AC.speicher = {
    get: async k => structuredClone(k === null ? daten :
      Object.fromEntries([].concat(k).filter(key => key in daten).map(key => [key, daten[key]]))),
    set: async obj => Object.assign(daten, structuredClone(obj)),
    remove: async liste => { for (const k of [].concat(liste)) delete daten[k]; },
  };
  const e = AC.einstellungen;
  pruefe(!(await e.lade()).teilen, 'Kein automatisches Ja');
  if (ja !== undefined) await e.waehleVergleich(ja);
  const anfragen = [];
  const holen = async (url, opt) => {
    if (opt.art === 'text') return { ok: true, status: 200, daten: '<html></html>' };
    const aktion = new URL(url).searchParams.get('action');
    anfragen.push({ aktion, ...structuredClone(opt.json) });
    return { ok: true, status: 200, daten: { ok: true, data: { market: null } } };
  };
  const dienst = AC.dienst.erzeuge({ speicher, holen, stand: 'test' });
  AC.suche.leseErgebnisse = () => Array.from({ length: 7 }, (_, i) => ({
    adId: String(900010 + i), titel: 'Testkonsole Modell 11', preis: 11000 + i * 100,
    ort: 'Musterort', verkaeuferId: String(210 + i), link: 'https://example.invalid/' + i,
  }));
  const anzeige = { anzeigenId: '900001', titel: 'Testkonsole Modell 11',
    beschreibung: 'Im Lieferumfang befinden sich außer dem Gerät mehrere Ladekabel und eine passende Tasche.',
    bilder: [], preisCent: 12000, kategorie: [], verkaeufer: { id: '120', name: 'TEST', aktivSeit: '01.01.2019' } };
  const lesen = e.lade;
  for (const typ of ['ac:pruefen', 'ac:saetze', 'ac:suchen']) {
    // Nach der ersten Freigabe, vor dem Transport widerrufen.
    if (widerruf) {
      await e.waehleVergleich(true);
      // Die Suche liest zuerst die Automatik und die Adresse zum reinen Marktpreisabruf.
      let vorab = typ === 'ac:suchen' ? 2 : 0;
      e.lade = async () => {
        const w = await lesen();
        if (vorab-- > 0) return w;
        e.lade = lesen;
        await e.waehleVergleich(false);
        return w;
      };
    }
    const ergebnis = await dienst.bearbeite({ typ, anzeige, automatisch: true });
    pruefe(ergebnis.ok, typ);
    if (typ === 'ac:suchen') pruefe(ergebnis.daten.preisvergleich.anzahl >= 5, 'Marktpreis vorhanden');
  }
  await new Promise(ok => setImmediate(ok));
  if (widerruf) pruefe(e.lade === lesen && !(await lesen()).teilen, 'Widerruf vor dem Marktbericht');
  const aktiv = ja === true && !widerruf;
  const [check, saetze, markt, beitrag] = anfragen;
  pruefe(check.aktion === 'check' && check.share === aktiv, 'Freigabe Anzeige');
  pruefe(saetze.aktion === 'sentences' && saetze.share === aktiv &&
    saetze.others.length === Number(aktiv), 'Satzabfrage und Fremdauszüge');
  pruefe(markt.aktion === 'market' && markt.share === false, 'Marktpreis lesen');
  if (aktiv) {
    speicher.set = async () => { throw Error('Schreibfehler'); };
    await assert.rejects(e.waehleVergleich(false));
    pruefe(!(await e.lade()).teilen && !('vergleichTeilen' in daten), 'Widerruf trotz Schreibfehler');
  }
  pruefe(aktiv ? beitrag?.share === true && beitrag.median > 0 : anfragen.length === 3, 'Marktpreis beitragen');
}

(async () => {
  await fall({});
  await fall({ teilen: true });
  await fall({ teilen: false });
  await fall({ vergleichTeilen: 'true' });
  await fall({}, true);
  await fall({}, false);
  await fall({}, true, true);
  console.log(n + ' / ' + n + ' bestanden');
})();
