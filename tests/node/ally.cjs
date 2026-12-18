// Meldung #62: künstliche Angebote, keine Anzeigendaten oder Netzabrufe.
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const ctx = vm.createContext({ TextEncoder, URL, setTimeout, clearTimeout });
for (const datei of ['i18n', 'selectors', 'parser', 'verkaeufer', 'hash-image', 'hash-text', 'suche', 'dienst', 'rules', 'ablauf']) {
  vm.runInContext(fs.readFileSync(`${HILFE.WURZEL}/core/${datei}.js`, 'utf8'), ctx);
}
const S = ctx.AnzeigenCheck.suche;
ctx.AnzeigenCheck.i18n.setze('de', JSON.parse(fs.readFileSync(`${HILFE.WURZEL}/core/_locales/de/messages.json`, 'utf8')));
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
const passend = [' 2TB SSD', ' Z2 Extreme 2TB', ' 2 TB', ' Z2E 2TB', ' 2TB mit Tasche'].map((zusatz) => modelle[3] + zusatz);
const fremd = [' Z1 Extreme 2TB', ' Z2 A 2TB', ' Z2 2TB', ' 24GB RAM 1TB', ' mit 512 GB SSD', ' 2TB defekt', ' 2TB Tasche', ' 2TB mit Hülle']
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
for (const text of ['inkl. 2TB SSD', 'inkl. SSD 2 TB', '2 TB inkl. Z2 Extreme', 'inkl. Z2E 2 TB SSD',
  '24 GB RAM 2 TB SSD inkl. 512GB microSD', '2 TB inkl. SD-Karte 1 TB',
  '2TB SSD inkl. 1TB externe SSD', '2TB inkl. externer SSD 1 TB', '2TB inkl. Tasche']) {
  pruefe('passende Ausstattung: ' + text, vergleich(lang, [zusatz(text)]).anzahl, 1);
}
pruefe('Speicherkarte ist keine SSD', S.allyVariante(zusatz('inkl. 1TB Speicherkarte')).ssd, null);
pruefe('externe SSD ist keine interne SSD', S.allyVariante(zusatz('inkl. externe SSD 1TB')).ssd, null);
pruefe('keine allgemeine Ersetzung', S.allyVariante('Testgerät AllyX'), null);
pruefe('Zubehör bleibt Zubehör', S.allyVariante('Tasche für ROG AllyX'), null);

for (const [name, modell] of [['Xbox ROG Ally', 2], ['ASUS Xbox ROG Ally X', 3], ['Xbox ROG AllyX', 3],
  ['Xbox ROG Ally-X', 3], ['AllyX', 1], ['Ally-X', 1]]) {
  pruefe('Suchanfrage ' + name, S.suchwoerter(name).join(' '), modelle[modell]);
  pruefe('Zuordnung ' + name, modelle.map((m) => vergleich(m, [name]).anzahl), modelle.map((_, i) => Number(i === modell)));
}
for (const name of ['ROG Ally / ROG Ally X', 'ROG Ally oder Ally-X', 'ROG Xbox Ally X + ROG Ally X', 'ROG Ally X Xbox', 'Xbox ROG Ally oder ROG Ally']) {
  pruefe('Widerspruch ' + name, S.allyVariante(name).unklar, true);
  pruefe('kein Modellpreis ' + name, vergleich(name, modelle).anzahl, 0);
  pruefe('kein Vergleichsangebot ' + name, modelle.some((m) => vergleich(m, [name]).anzahl), false);
}
const ausstattung = (titel, text) => S.allyVariante(titel, S.varianteAusBeschreibung(titel, text));
for (const text of ['inkl. 1TB Speicherkarte', 'mit microSD-Karte 1 TB', 'inklusive 1TB externe SSD',
  'externe SSD mit 1TB', 'Speicherkarte mit 1TB', 'RAM 128 GB', '1 TB SSD-Gehäuse', '1TB microSDXC', 'SDXC-Karte 1TB',
  '+ externe SSD 1TB', '24 GB RAM', 'mit 1 TB SSD extern', 'inkl. 512 GB SD-Karte', 'inkl. USB-Stick 256GB']) {
  pruefe('keine interne SSD im Titel ' + text, S.allyVariante(zusatz(text)).ssd, null);
  pruefe('keine interne SSD im Text ' + text, ausstattung(modelle[3], text).ssd, null);
  pruefe('kein 1-TB-Treffer ' + text, vergleich(zusatz('1TB SSD'), [zusatz(text)]).anzahl, 0);
}
for (const text of ['1 TB Speicherkarte und 2 TB interne SSD', '2 TB SSD + 1TB microSD', '24GB RAM mit SSD 2 TB',
  'interne SSD mit 2 TB', '24GB RAM 2 TB SSD', '2TB SSD inkl. Speicherkarte mit 1TB',
  'Z2 Extreme + 2TB SSD', 'inklusive 2 TB SSD', 'mit 2 TB SSD + 1TB externe SSD', 'inkl. externe SSD 1TB und 2TB NVMe']) {
  pruefe('interne SSD im Titel ' + text, S.allyVariante(zusatz(text)).ssd, '2tb');
  pruefe('interne SSD im Text ' + text, ausstattung(modelle[3], text).ssd, '2tb');
  pruefe('Treffer über vorhandenen Auszug ' + text, S.preisVergleich({ titel: lang }, [
    { adId: '1', titel: modelle[3], beschreibung: text, preis: '650 €' },
  ]).anzahl, 1);
}
for (const text of ['Z2 Extreme + 1TB SSD', 'inkl. Z2 Extreme', '+ 2TB', '1 TB SSD + 2 TB SSD', '2TB SSD + Z1 Extreme']) {
  pruefe('kein 2-TB-Treffer ' + text, vergleich(lang, [zusatz(text)]).anzahl, 0);
}
pruefe('1 TB hinter Plus', vergleich(zusatz('1TB SSD'), [zusatz('Z2 Extreme + 1TB SSD')]).anzahl, 1);
pruefe('Widerspruch zur Beschreibung', vergleich(lang, passend, 'Interne SSD 1 TB').anzahl, 0);
pruefe('mehrere Größen im Text', ausstattung(modelle[3], '1 TB SSD oder 2 TB SSD').unklar, true);
pruefe('Alternative im Text', ausstattung(modelle[3], '1 TB oder 2 TB SSD').unklar, true);
pruefe('Alternative nach SSD', ausstattung(modelle[3], '2 TB SSD oder 1 TB').unklar, true);
pruefe('Modellwiderspruch im Text', ausstattung(modelle[3], 'Verkaufe ROG Ally X mit 2 TB SSD').unklar, true);
pruefe('Modellbestätigung im Text', ausstattung(modelle[3], 'Verkaufe Xbox ROG Ally X mit 2 TB SSD').ssd, '2tb');
pruefe('microSD mit Kapazität', ausstattung(zusatz('2TB SSD + microSD mit 1 TB'), '').ssd, '2tb');
pruefe('Auszug widerspricht Titel', S.preisVergleich({ titel: lang }, [
  { adId: '1', titel: lang, beschreibung: '1 TB SSD', preis: '700 €' },
]).anzahl, 0);
pruefe('andere Produktgruppe bleibt unverändert', vergleich('PS5 Slim 1 TB', ['PS5 Slim']).anzahl, 1);

// Wie bei #62: sechs Angebote ohne SSD-Nachweis dürfen keinen Preisalarm auslösen.
const unbekannt = [...Array(5).fill(modelle[3]), zusatz('Z2 Extreme')];
const geraet = zusatz('Z2 Extreme 2TB SSD');
const ohne = vergleich(geraet, unbekannt);
const vier = vergleich(geraet, [...passend.slice(0, 4), ...unbekannt]);
const fuenf = vergleich(geraet, [...passend.slice(0, 4), zusatz('2TB SSD'), ...unbekannt]);
pruefe('ohne bestätigte Preise kein Median', [ohne.anzahl, ohne.median], [0, null]);
pruefe('kein Rückfall auf unbekannte SSD', [vier.anzahl, vier.speicherIgnoriert], [4, false]);
pruefe('fünf bestätigte Preise', [fuenf.anzahl, fuenf.median], [5, 52000]);
const gruende = (preisvergleich, beschreibung = '') => ctx.AnzeigenCheck.ablauf.bewerte({
  daten: { titel: geraet, beschreibung, preisCent: 29000, preisTyp: 'festpreis', bilder: [], abzeichen: [], verkaeufer: {} },
  suche: { daten: { preisvergleich: { ...preisvergleich, kategorie: '279' } } },
}).gruende;
const alarm = (pv) => gruende(pv).find((g) => g.id === 'preis-auffaellig')?.punkte ?? 0;
pruefe('Preisalarm erst ab fünf', [alarm(ohne), alarm(vier), alarm(fuenf)], [0, 0, 20]);
pruefe('F&F bleibt trotz fehlendem Preisvergleich', gruende(ohne, 'PayPal Freunde und Familie').some((g) => g.id === 'freunde-familie'), true);

// Dieselbe Suchseite darf für verschiedene SSDs genutzt werden, der Median nicht.
ctx.AnzeigenCheck.einstellungen = {
  lade: async () => ({ backendUrl: 'https://api.example.test', autoSuche: true }),
  normalisiereUrl: (url) => url,
};
async function marktSchluessel(titel, beschreibung = '') {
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
  const antwort = await dienst.sucheEinmal({ titel, beschreibung, anzeigenId: '1000000000', kategorieId: 279 }, { automatisch: true });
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
  pruefe('Wortfolge gleicher Markt', await marktSchluessel('Xbox ROG AllyX Z2E + 2TB SSD'), basis);
  pruefe('Ausstattung aus Beschreibung', await marktSchluessel(modelle[3], 'Z2 Extreme, 2TB SSD'), basis);
  const ohneSSD = await marktSchluessel(zusatz('Z2 Extreme'));
  pruefe('unbekannt getrennt', ohneSSD !== basis, true);
  pruefe('Speicherkarte bleibt unbekannt', await marktSchluessel(zusatz('Z2 Extreme'), 'inkl. 2TB Speicherkarte'), ohneSSD);
  const generationen = [];
  for (const modell of modelle) generationen.push(await marktSchluessel(modell));
  pruefe('getrennte Generationen', new Set(generationen).size, 4);
  for (const titel of ['ROG Ally / ROG Ally X', zusatz('2TB SSD mit 1TB SSD'), zusatz('Z2E + Z1 Extreme')]) {
    await dienst.sucheEinmal({ titel, anzeigenId: '1000000000' }, { automatisch: true });
    pruefe('kein Marktpreis bei ' + titel, abrufe, 0);
  }
  // Dieselbe Anzeige kann nachträglich eine andere SSD in der Beschreibung nennen.
  const anzeige = { anzeigenId: '1000000000', titel: modelle[3], beschreibung: 'Z2E 2TB SSD',
    kategorieId: 279, verkaeufer: { name: 'Test', aktivSeit: '2020-01-01' } };
  const treffer = { priceCount: 6, priceMedian: 80000, variantPrices: [{ adId: '2', priceCents: 80000 }],
    textMatches: [{ adId: '3' }], imageMatches: [{ adId: '4' }] };
  const alt = { stand: 'test', zeit: Date.now() };
  const cache = {
    'suche:1000000000': { ...alt, marktVonAnderen: true },
    'check:1000000000': { ...alt, teilen: true, backendUrl: 'https://api.example.test', daten: treffer },
  };
  const lokal = ctx.AnzeigenCheck.dienst.erzeuge({
    stand: 'test', speicher: { get: async () => cache, set: async () => {} },
    holen: async () => { abrufe++; throw new Error('Unerwarteter Abruf'); },
  });
  const gemerkt = (daten) => lokal.sucheEinmal(daten, { nurGespeichert: true });
  pruefe('alter Ally-Median verworfen', (await gemerkt(anzeige)).keine, true);
  cache['suche:1000000000'].allyMarkt = basis;
  pruefe('passender lokaler Marktpreis', (await gemerkt(anzeige)).ok, true);
  pruefe('SSD geändert', (await gemerkt({ ...anzeige, beschreibung: 'Z2E 1TB SSD' })).keine, true);
  pruefe('SSD jetzt unklar', (await gemerkt({ ...anzeige, beschreibung: '1TB SSD oder 2TB SSD' })).keine, true);
  const db = (await lokal.pruefeEinmal(anzeige)).daten;
  pruefe('kein unbestätigter Datenbankpreis', [db.priceCount, db.priceMedian, db.variantPrices], [0, null, []]);
  pruefe('Foto- und Texttreffer bleiben', [db.imageMatches, db.textMatches], [treffer.imageMatches, treffer.textMatches]);
  pruefe('andere Geräte behalten Datenbankpreis', (await lokal.pruefeEinmal({ ...anzeige, titel: 'PS5 Slim' })).daten.priceMedian, 80000);
  pruefe('Cache ohne Netz', abrufe, 0);
  console.log(`${n - fehler} / ${n} bestanden`);
  process.exitCode = fehler ? 1 : 0;
})();
