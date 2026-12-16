// Erweiterung 1.6.0 / App 1.7.0: Preisvergleich gebraucht gegen Neuware.
// Ist die eigene Anzeige ausdrücklich gebraucht (Zustand "Sehr Gut"/"Gut"/"In Ordnung" oder "gebraucht",
// "benutzt", "Gebrauchsspuren" im Text, nicht verneint), zählen Vergleichsangebote mit "NEU", "OVP",
// "versiegelt" … im Titel nicht. Bleiben weniger als 5 Preise, kein Preisalarm aus der Suche; bleibt nichts
// außer Neuware, Info-Zeile "Vergleich nur mit Neuware möglich – nicht gewertet". Neuware (Zustand "Neu" oder
// im Text) vergleicht wie bisher, ebenso eine Anzeige mit unbekanntem Zustand.
// Fall (live, 13.12.2026): PS5 Slim Digital gebraucht, Konto seit 2021 mit Abzeichen, 1 Anzeige online,
// Median 780 € aus 17 Neuware-Angeboten → war 35 (rot) durch Preisalarm und „gehacktes Konto“.
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const EXT = `${HILFE.WURZEL}/extension/`;
const ctx = { TextEncoder, URL };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(`${EXT}core/i18n.js`, 'utf8'), ctx);
vm.runInContext(`AnzeigenCheck.i18n.setze('de', ${fs.readFileSync(`${EXT}_locales/de/messages.json`, 'utf8')});`, ctx);
for (const f of ['selectors.js', 'parser.js', 'verkaeufer.js', 'hash-image.js', 'hash-text.js', 'suche.js', 'rules.js', 'ablauf.js']) {
  vm.runInContext(fs.readFileSync(`${EXT}core/${f}`, 'utf8'), ctx);
}
const { suche: S, rules: R, ablauf: A } = ctx.AnzeigenCheck;

let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => { n++; if (JSON.stringify(ist) !== JSON.stringify(soll)) { bad++; console.log('FEHLER', JSON.stringify(name), 'ist', JSON.stringify(ist), 'soll', JSON.stringify(soll)); } };

const jetzt = new Date(2026, 11, 16, 12, 0);
const anzeige = (titel, beschreibung, preisCent, zustand = null) => ({
  anzeigenId: '3590000000', titel, beschreibung, preisCent, zustand, preisTyp: 'festpreis', kategorieId: '279',
  bilder: ['1', '2', '3'], eingestellt: '2026-12-12', versandMoeglich: true, nurAbholung: false, sicherBezahlen: false,
  abzeichen: ['TOP Zufriedenheit', 'Besonders freundlich', 'Besonders zuverlässig'],
  verkaeufer: { id: '1', name: 'Jana', gewerblich: false, impressum: false, aktivSeit: '2021-10-07', anzeigenOnline: 1, bewertungen: 0 },
});
let id = 3591000000;
const angebot = (titel, euro) => ({ adId: String(id++), titel, preis: `${euro} €`, verkaeuferId: String(id), ort: 'Ort' });
const NEU = [
  angebot('Sony PlayStation 5 Slim Digital NEU OVP', 450), angebot('Sony PlayStation 5 Slim Digital versiegelt', 460),
  angebot('Sony PlayStation 5 Slim Digital Neu', 470), angebot('PlayStation 5 Slim Digital originalverpackt', 455),
  angebot('Sony PlayStation 5 Slim Digital - Neu & OVP', 465), angebot('PlayStation 5 Slim Digital Neuware', 449),
];
const GEBRAUCHT = [
  angebot('Sony PlayStation 5 Slim Digital', 330), angebot('PlayStation 5 Slim Digital wie neu', 350),
  angebot('Sony PlayStation 5 Slim Digital mit OVP gebraucht', 340),
];
const GEBRAUCHT_VIELE = [...GEBRAUCHT, angebot('Sony PlayStation 5 Slim Digital top', 320), angebot('Sony PlayStation 5 Slim Digital Konsole', 345)];

const PS5_GEBRAUCHT = anzeige('Sony PlayStation 5 Slim Digital inklusive Rechnung',
  'Wir verkaufen unsere Konsole mit Rechnung, Controller und Karton. Sie ist in sehr gutem Zustand.', 30000, 'sehr_gut');
// Gleicher Text ohne Zustand-Feld: "sehr gutem Zustand" allein sagt nicht "gebraucht" → unbekannt
const PS5_UNBEKANNT = { ...PS5_GEBRAUCHT, zustand: null };
const PS5_NEU = anzeige('Sony PlayStation 5 Slim Digital NEU versiegelt', 'Originalverpackt, ungeöffnet, mit Rechnung.', 30000);

/* ---------- Auswahl der Vergleichsangebote ---------- */
let pv = S.preisVergleich(PS5_GEBRAUCHT, NEU);
pv.kategorie = '279';
pruefe('gebraucht, nur Neuware: keine Preise', [pv.anzahl, pv.median, pv.ohneNeuware, pv.nurNeuware], [0, null, 6, true]);
pv = S.preisVergleich(PS5_GEBRAUCHT, [...NEU, ...GEBRAUCHT]);
pruefe('gebraucht, 3 gebrauchte übrig: nur diese', [pv.anzahl, pv.ohneNeuware, pv.nurNeuware], [3, 6, false]);
pruefe('„wie neu“ und „mit OVP gebraucht“ bleiben', pv.preise.map((p) => p.titel).sort(), GEBRAUCHT.map((g) => g.titel).sort());
pv = S.preisVergleich(PS5_GEBRAUCHT, [...NEU, ...GEBRAUCHT_VIELE]);
pruefe('gebraucht, 5 gebrauchte: Median nur aus diesen', [pv.anzahl, pv.median], [5, 34000]);
pv = S.preisVergleich(PS5_NEU, [...NEU, ...GEBRAUCHT]);
pruefe('Neuware vergleicht wie bisher mit allen', [pv.anzahl, pv.ohneNeuware, pv.nurNeuware], [9, 0, false]);
pruefe('gebraucht, nur 3 Neuware: kein Hinweis', S.preisVergleich(PS5_GEBRAUCHT, NEU.slice(0, 3)).nurNeuware, false);
pruefe('Erkennung der eigenen Anzeige', [S.vergleichOhneNeuware(PS5_GEBRAUCHT), S.vergleichOhneNeuware(PS5_NEU)], [true, false]);
pv = S.preisVergleich(PS5_UNBEKANNT, [...NEU, ...GEBRAUCHT]);
pruefe('unbekannter Zustand: kein Filter, alle Preise', [pv.anzahl, pv.ohneNeuware, pv.nurNeuware], [9, 0, false]);

/* ---------- Drei Fälle: neu / gebraucht / unbekannt ---------- */
const art = (titel, beschreibung, zustand = null) => ctx.AnzeigenCheck.verkaeuferListe.zustandsArt({ titel, beschreibung, zustand });
const P = 'Sony PlayStation 5 Slim Digital';
pruefe('Zustand Neu', art(P, '', 'neu'), 'neu');
pruefe('Neuware im Text vor Zustand', art(`${P} OVP versiegelt`, '', 'sehr_gut'), 'neu');
pruefe('Zustand Sehr Gut / Gut / In Ordnung', ['sehr_gut', 'gut', 'in_ordnung'].map((z) => art(P, '', z)), ['gebraucht', 'gebraucht', 'gebraucht']);
pruefe('Zustand Defekt: kein Gebraucht-Filter', art(P, '', 'defekt'), 'unbekannt');
// Zustand "Defekt" aus dem Merkmal zählt wie "defekt" im Text: kein Preisalarm
const defektAlarm = (zustand, beschreibung) => R.bewerte(anzeige(P, beschreibung, 15000, zustand), { jetzt, treffer: {
  imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0,
  suchPreis: { median: 45000, anzahl: 6, angebote: [], kategorie: '279' } } }).gruende.some((g) => g.id.startsWith('preis-auffaellig'));
pruefe('istDefekt mit Zustand Defekt', R.istDefekt({ titel: P, beschreibung: 'Läuft.', zustand: 'defekt' }), true);
pruefe('Zustand Defekt: kein Preisalarm', defektAlarm('defekt', 'Läuft nicht mehr richtig.'), false);
pruefe('„defekt“ im Text: kein Preisalarm (wie bisher)', defektAlarm(null, 'Defekt, Laufwerk liest keine Discs.'), false);
pruefe('Zustand Gut, gleicher Preis: Preisalarm bleibt', defektAlarm('gut', 'Läuft nicht mehr richtig.'), true);
pruefe('ohne Zustand und ohne Wort: unbekannt', art(P, 'Funktioniert einwandfrei, in wunderbarem Zustand.'), 'unbekannt');
pruefe('„gebraucht“ im Text', art(P, 'Gebraucht, funktioniert einwandfrei.'), 'gebraucht');
pruefe('„kaum benutzt“', art(P, 'Verkaufe meine Konsole, kaum benutzt.'), 'gebraucht');
pruefe('„leichte Gebrauchsspuren“', art(P, 'Leichte Gebrauchsspuren am Gehäuse.'), 'gebraucht');
pruefe('„unbenutzt“ ist Neuware', art(P, 'Unbenutzt.'), 'neu');
pruefe('verneint: nie benutzt, nicht benutzt, keine/ohne Gebrauchsspuren, nicht gebraucht',
  ['Wurde nicht benutzt.', 'Wurde nie benutzt.', 'Keine Gebrauchsspuren.', 'Ohne jegliche Gebrauchsspuren.', 'Nicht gebraucht, nur ausgepackt.']
    .map((b) => art(P, b)), ['unbekannt', 'unbekannt', 'unbekannt', 'unbekannt', 'unbekannt']);
pruefe('Neu-Stufen bei Zustand Neu ohne Neuware-Wort', R.bewerte(anzeige(P, 'Mit Rechnung.', 30000, 'neu'), { jetzt, treffer: {
  imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0,
  suchPreis: { median: 37000, anzahl: 6, angebote: [], kategorie: '279' } } }).gruende.find((g) => g.id.startsWith('preis-auffaellig'))?.punkte, 10);

/* ---------- Bewertung ---------- */
const bewerte = (ad, ergebnisse) => {
  const preisvergleich = { ...S.preisVergleich(ad, ergebnisse), kategorie: '279' };
  const suchPreis = A.vereintePreise({ suche: { daten: { preisvergleich } }, anzeigenId: ad.anzeigenId });
  const e = R.bewerte(ad, { jetzt, treffer: { imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0, suchPreis } });
  return { vertrauen: e.vertrauen, gruende: e.gruende.map((g) => `${g.id}${g.punkte ? ` ${g.punkte}` : ''}`) };
};
const alt = bewerte(PS5_GEBRAUCHT, NEU);
pruefe('PS5 gebraucht gegen Neuware: kein Preisalarm, kein gehacktes Konto', alt.gruende.filter((g) => /^(preis|gehackt|deckel)/.test(g)), ['preis-nur-neuware']);
pruefe('PS5 gebraucht gegen Neuware: grün', alt.vertrauen >= 70, true);
const text = R.bewerte(PS5_GEBRAUCHT, { jetzt, treffer: { imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0,
  suchPreis: A.vereintePreise({ suche: { daten: { preisvergleich: { ...S.preisVergleich(PS5_GEBRAUCHT, NEU), kategorie: '279' } } } }) } })
  .gruende.find((g) => g.id === 'preis-nur-neuware')?.text;
pruefe('Info-Zeile', text, 'Vergleich nur mit Neuware möglich – nicht gewertet');
const unbekannt = bewerte(PS5_UNBEKANNT, [...NEU, ...GEBRAUCHT]);
pruefe('unbekannter Zustand: Preisalarm wie vor 1.6.0', unbekannt.gruende.some((g) => g.startsWith('preis-auffaellig')), true);
pruefe('gebraucht, 3 gebrauchte übrig: weder Alarm noch Info', bewerte(PS5_GEBRAUCHT, [...NEU, ...GEBRAUCHT]).gruende.filter((g) => /^preis/.test(g)), []);
const guenstig = anzeige('Sony PlayStation 5 Slim Digital', 'Gebraucht, funktioniert einwandfrei.', 15000);
pruefe('gebraucht deutlich unter gebrauchten Preisen: Alarm bleibt', bewerte(guenstig, [...NEU, ...GEBRAUCHT_VIELE]).gruende.some((g) => g.startsWith('preis-auffaellig')), true);
pruefe('Neuware unter Neuware-Preisen: Alarm bleibt', bewerte(PS5_NEU, NEU).gruende.some((g) => g.startsWith('preis-auffaellig')), true);
pruefe('nur Neuware ohne Datenbank: Hinweis entfällt, wenn die Datenbank Preise hat',
  R.bewerte(PS5_GEBRAUCHT, { jetzt, treffer: { imageMatches: [], textMatches: [], priceMedian: 32000, priceCount: 6,
    suchPreis: { median: null, anzahl: 0, angebote: [], nurNeuware: true } } }).gruende.some((g) => g.id === 'preis-nur-neuware'), false);

console.log(n - bad, '/', n, 'bestanden');
process.exitCode = bad ? 1 : 0;
