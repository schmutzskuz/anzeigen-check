// Meldung #62: künstliche Angebote, keine Anzeigendaten oder Netzabrufe.
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const ctx = vm.createContext({ TextEncoder, URL, setTimeout, clearTimeout });
for (const datei of ['selectors', 'parser', 'verkaeufer', 'hash-text', 'suche', 'dienst']) {
  vm.runInContext(fs.readFileSync(`${HILFE.WURZEL}/core/${datei}.js`, 'utf8'), ctx);
}
const S = ctx.AnzeigenCheck.suche;
let n = 0;
let fehler = 0;
function pruefe(name, ist, soll) {
  n++;
  if (JSON.stringify(ist) !== JSON.stringify(soll)) {
    fehler++;
    console.log('FEHLER', name, ist, 'statt', soll);
  }
}

const modelle = ['ROG Ally', 'ROG Ally X', 'ROG Xbox Ally', 'ROG Xbox Ally X'];
const lang = 'ASUS ROG XBOX Ally X Z2 Extreme 24GB RAM 2TB SSD Handheld + Tasche und Dock';
const vergleich = (titel, angebote, beschreibung = '') => S.preisVergleich({ titel, beschreibung },
  angebote.map((name, i) => ({ adId: String(i + 1), titel: name, preis: `${500 + 10 * i} €` })));
for (const modell of modelle) {
  pruefe(modell, S.suchwoerter(modell).join(' '), modell);
  pruefe('nur das richtige Modell ' + modell, vergleich(modell, modelle).preise.map((p) => p.titel), [modell]);
}
pruefe('Modell bleibt zusammen', S.suchwoerter(lang).join(' '), modelle[3]);
const passend = ['', ' Z2 Extreme', ' 2 TB', ' Z2E 2TB', ' mit Tasche'].map((zusatz) => modelle[3] + zusatz);
const fremd = [' Z1 Extreme', ' Z2 A', ' Z2', ' 24GB RAM 1TB', ' mit 512 GB SSD', ' defekt', ' Tasche', ' mit Hülle']
  .map((zusatz) => modelle[3] + zusatz).concat('Dock für ROG Xbox Ally X', lang.replace('Ally X', 'Ally'));
pruefe('auch bei wenigen Treffern keine fremden Varianten', vergleich(lang, fremd).anzahl, 0);
const pv = vergleich(lang, [...passend, ...fremd]);
pruefe('nur passende Angebote bestimmen den Median', [pv.anzahl, pv.median], [5, 52000]);
pruefe('SSD in der Beschreibung', vergleich(modelle[3], ['ROG Xbox Ally X 1TB'], '24 GB RAM, 2 TB SSD').anzahl, 0);
pruefe('kein Speicher aus Verneinung', S.varianteAusBeschreibung(modelle[3], 'Keine 2 TB SSD'), null);
pruefe('kein Speicher aus Zubehör', S.varianteAusBeschreibung(modelle[3], 'Mit 512 GB microSD'), null);
pruefe('Z1 und Z1 Extreme getrennt', vergleich('ROG Ally Z1', ['ROG Ally Z1 Extreme']).anzahl, 0);
pruefe('Zubehör behält eigene Suchbegriffe', S.suchwoerter('Tasche für ROG Ally X').includes('Tasche'), true);

// Dieselbe Suchseite darf für verschiedene SSDs genutzt werden, der Median nicht.
ctx.AnzeigenCheck.einstellungen = {
  lade: async () => ({ backendUrl: 'https://api.example.test', autoSuche: true }),
  normalisiereUrl: (url) => url,
};
async function marktSchluessel(titel) {
  let schluessel;
  const dienst = ctx.AnzeigenCheck.dienst.erzeuge({
    stand: 'test',
    speicher: { get: async () => ({}), set: async () => {} },
    holen: async (url, optionen) => {
      if (!url.endsWith('?action=market')) throw new Error('Unerwarteter Abruf');
      schluessel = optionen.json.queryHash;
      return { ok: true, daten: { ok: true, data: { market: { median: 50000, count: 6, ageSeconds: 30 } } } };
    },
  });
  const antwort = await dienst.sucheEinmal({ titel, anzeigenId: '1000000000', kategorieId: 279 }, { automatisch: true });
  pruefe('simulierter Marktpreis ' + titel, antwort.daten?.marktVonAnderen, true);
  return schluessel;
}

(async () => {
  const basis = await marktSchluessel('ROG Xbox Ally X Z2 Extreme 2 TB');
  pruefe('einheitlicher Schlüssel', await marktSchluessel(lang), basis);
  pruefe('anderer Speicher', await marktSchluessel('ROG Xbox Ally X Z2 Extreme 1 TB') !== basis, true);
  pruefe('andere CPU', await marktSchluessel('ROG Xbox Ally X Z2 A 2 TB') !== basis, true);
  console.log(`${n - fehler} / ${n} bestanden`);
  process.exitCode = fehler ? 1 : 0;
})();
