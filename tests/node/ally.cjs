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

for (const basis of ['ROG Ally', 'ROG Xbox Ally']) {
  const formen = [' X', '-X', 'X'].map((ende) => basis + ende);
  for (const titel of formen) {
    pruefe('Suchwörter ' + titel, S.suchwoerter(titel).join(' '), formen[0]);
    pruefe('alle X-Schreibweisen, kein Basismodell ' + titel, vergleich(titel, [basis, ...formen]).anzahl, 3);
  }
  pruefe('keine X-Variante für ' + basis, vergleich(basis, formen).anzahl, 0);
}
const zusatz = (text) => 'ROG Xbox AllyX ' + text;
for (const text of ['inkl. 1TB SSD', 'inklusive SSD 1 TB', 'incl. Z1 Extreme', 'inkl. Z2 A',
  '24 GB RAM 1TB SSD', '1TB SSD inkl. 2TB microSD', 'inkl. 1TB', 'inkl. 2 TB',
  '1TB SSD inkl. 2TB SSD', 'Z2 Extreme inkl. Z1 Extreme']) {
  pruefe('abweichend oder unklar: ' + text, vergleich(lang, [zusatz(text)]).anzahl, 0);
  pruefe('umgekehrt: ' + text, vergleich(zusatz(text), [lang]).anzahl, 0);
}
for (const text of ['inkl. 2TB SSD', 'inkl. SSD 2 TB', 'inkl. Z2 Extreme', 'inkl. Z2E 2 TB SSD',
  '24 GB RAM 2 TB SSD inkl. 512GB microSD', '2 TB inkl. SD-Karte 1 TB',
  '2TB SSD inkl. 1TB externe SSD', '2TB inkl. externer SSD 1 TB', '2TB inkl. Tasche']) {
  pruefe('passende Ausstattung: ' + text, vergleich(lang, [zusatz(text)]).anzahl, 1);
}
pruefe('Speicherkarte ist keine SSD', S.allyVariante(zusatz('inkl. 1TB Speicherkarte')).ssd, null);
pruefe('externe SSD ist keine interne SSD', S.allyVariante(zusatz('inkl. externe SSD 1TB')).ssd, null);
pruefe('keine allgemeine Ersetzung', S.allyVariante('Testgerät AllyX'), null);
pruefe('Zubehör bleibt Zubehör', S.allyVariante('Tasche für ROG AllyX'), null);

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
  // Ein kürzlich erfolgter Suchlauf hält den Dienst nach der Marktpreisprüfung an.
  let abrufe = 0;
  const dienst = ctx.AnzeigenCheck.dienst.erzeuge({
    stand: 'test',
    speicher: { get: async () => ({ letzteSuche: Date.now() }), set: async () => {} },
    holen: async () => { abrufe++; throw new Error('Unerwarteter Abruf'); },
  });
  const unklar = await dienst.sucheEinmal({ titel: zusatz('inkl. 2TB'), anzeigenId: '1000000000' }, { automatisch: true });
  pruefe('kein fremder Marktpreis bei unklarer Ausstattung', [abrufe, unklar.wartenSekunden > 0], [0, true]);

  const basis = await marktSchluessel('ROG Xbox Ally X Z2 Extreme 2 TB');
  pruefe('einheitlicher Schlüssel', await marktSchluessel(lang), basis);
  pruefe('gleicher Marktpreis für AllyX inkl. SSD', await marktSchluessel(zusatz('Z2 Extreme inkl. 2TB SSD')), basis);
  pruefe('anderer Speicher', await marktSchluessel('ROG Xbox Ally X Z2 Extreme 1 TB') !== basis, true);
  pruefe('andere CPU', await marktSchluessel('ROG Xbox Ally X Z2 A 2 TB') !== basis, true);
  console.log(`${n - fehler} / ${n} bestanden`);
  process.exitCode = fehler ? 1 : 0;
})();
