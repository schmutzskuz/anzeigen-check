// Regeln Erweiterung 1.5.0 / App 1.6.0: Preisalarm erst ab 30 € unter dem Median,
// „Na ja Zufriedenheit“ als eigener Abzug.
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const EXT = `${HILFE.WURZEL}/extension/`;
const ctx = { TextEncoder, URL };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(`${EXT}core/i18n.js`, 'utf8'), ctx);
vm.runInContext(`AnzeigenCheck.i18n.setze('de', ${fs.readFileSync(`${EXT}_locales/de/messages.json`, 'utf8')});`, ctx);
for (const f of ['selectors.js', 'parser.js', 'hash-text.js', 'suche.js', 'verkaeufer.js', 'rules.js']) vm.runInContext(fs.readFileSync(`${EXT}core/${f}`, 'utf8'), ctx);
const { rules: R } = ctx.AnzeigenCheck;

let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => { n++; const ok = JSON.stringify(ist) === JSON.stringify(soll); if (!ok) bad++; console.log(ok ? 'ok    ' : 'FEHLER', name, ok ? '' : `${JSON.stringify(ist)} soll ${JSON.stringify(soll)}`); };
const jetzt = new Date(2026, 11, 10, 12, 0);
const punkte = (r, id) => [...r.gruende].find((g) => g.id === id)?.punkte ?? null;

const anzeige = (preisCent, extra = {}) => ({
  anzeigenId: '3590600000', titel: 'Testartikel', beschreibung: 'Gebraucht, guter Zustand.', bilder: ['1', '2'],
  preisTyp: 'festpreis', preisCent, abzeichen: ['OK Zufriedenheit'], versandMoeglich: false, nurAbholung: false,
  verkaeufer: { name: 'Tester', aktivSeit: '2015-01-01', gewerblich: false, anzeigenOnline: 2 }, ...extra,
});
const mitMedian = (median) => ({ jetzt, treffer: { imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0, suchPreis: { median, anzahl: 8, kategorie: '79' } } });

/* ---------- Preisalarm erst ab 30 € unter dem Median ---------- */
pruefe('DVD 8 € bei Median 31,50 €: kein Preisalarm (23,50 € darunter)', punkte(R.bewerte(anzeige(800), mitMedian(3150)), 'preis-auffaellig'), null);
pruefe('20 € bei Median 49 €: kein Preisalarm (29 € darunter)', punkte(R.bewerte(anzeige(2000), mitMedian(4900)), 'preis-auffaellig'), null);
pruefe('20 € bei Median 100 €: Preisalarm bleibt (80 € darunter, 20 %)', punkte(R.bewerte(anzeige(2000), mitMedian(10000)), 'preis-auffaellig'), 50);
pruefe('300 € bei Median 600 €: unverändert (50 % → −20)', punkte(R.bewerte(anzeige(30000), mitMedian(60000)), 'preis-auffaellig'), 20);

/* ---------- „Na ja Zufriedenheit“ ---------- */
const naja = R.bewerte(anzeige(38000, { abzeichen: ['NA JA Zufriedenheit'] }), { jetzt });
pruefe('Na ja: eigener Abzug −10', [punkte(naja, 'schlechte-bewertung'), punkte(naja, 'keine-abzeichen')], [10, null]);
pruefe('Na ja: Score 90', naja.vertrauen, 90);
pruefe('OK Zufriedenheit: kein Abzug', punkte(R.bewerte(anzeige(38000), { jetzt }), 'schlechte-bewertung'), null);
pruefe('TOP und Freundlich: kein Abzug', punkte(R.bewerte(anzeige(38000, { abzeichen: ['TOP Zufriedenheit', 'Freundlich'] }), { jetzt }), 'schlechte-bewertung'), null);

console.log(`\n${n - bad} / ${n} bestanden`);
process.exit(bad ? 1 : 0);
