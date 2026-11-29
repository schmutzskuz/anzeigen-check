// 0.26.0: Preisstufen bis −50, Deckel ab −50, Defekt ohne Preisalarm, Zubehör nicht in der Suche, Speicher-Rückfall
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const EXT = `${HILFE.WURZEL}/extension/`;
const ctx = { TextEncoder, URL };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(`${EXT}core/i18n.js`, 'utf8'), ctx);
vm.runInContext(`AnzeigenCheck.i18n.setze('de', ${fs.readFileSync(`${EXT}_locales/de/messages.json`, 'utf8')});`, ctx);
for (const f of ['selectors.js', 'parser.js', 'verkaeufer.js', 'hash-text.js', 'suche.js', 'rules.js']) vm.runInContext(fs.readFileSync(`${EXT}core/${f}`, 'utf8'), ctx);
const { rules: R, suche: S } = ctx.AnzeigenCheck;
let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => {
  n++;
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  if (!ok) bad++;
  console.log(ok ? 'ok    ' : 'FEHLER', name, ok ? '' : `${JSON.stringify(ist)} soll ${JSON.stringify(soll)}`);
};
const jetzt = new Date(2026, 10, 28, 20, 0);
const zeige = (r) => `${r.vertrauen}/100 ${r.ampel}: ${[...r.gruende].map((g) => `${g.punkte > 0 ? '-' : '+'}${Math.abs(g.punkte)} ${g.id}`).join(', ')}`;
const preisPunkte = (r) => [...r.gruende].find((g) => g.id === 'preis-auffaellig')?.punkte ?? 0;

const ids = (r) => [...r.gruende].map((g) => g.id);
const tr = (median, anzahl = 9, kategorie = '279') => ({ imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0, suchPreis: { median, anzahl, kategorie } });

// Unauffälliger Verkäufer: altes Konto ohne Abzeichen, keine weiteren Signale
const basis = {
  anzeigenId: '3585400000', titel: 'Sony PlayStation 5 Slim Disc 1TB', beschreibung: 'Gebraucht, funktioniert einwandfrei.',
  bilder: ['a', 'b', 'c'], abzeichen: [], versandMoeglich: true, nurAbholung: false, sicherBezahlen: false,
  preisCent: 40000, preisTyp: 'festpreis',
  verkaeufer: { id: '5', name: 'Kai', aktivSeit: '2019-04-01', gewerblich: false, impressum: false, anzeigenOnline: 4, bewertungen: 0 },
};
const b = (ad = {}, treffer = tr(40000)) => R.bewerte({ ...basis, ...ad }, { jetzt, treffer });
const stufe = (anteil, ad = {}) => preisPunkte(b({ preisCent: Math.round(40000 * anteil), ...ad }));

/* ---------- Stufen ---------- */
pruefe('gebraucht 69 / 59 / 44 / 29 %', [stufe(0.69), stufe(0.59), stufe(0.44), stufe(0.29)], [10, 20, 35, 50]);
pruefe('gebraucht 71 %: kein Alarm', stufe(0.71), 0);
const neu = { beschreibung: 'Neu und originalverpackt.' };
pruefe('Neuware 84 / 74 / 59 / 44 %', [stufe(0.84, neu), stufe(0.74, neu), stufe(0.59, neu), stufe(0.44, neu)], [10, 20, 35, 50]);
pruefe('gebrauchtes iPhone 65 %: −10', preisPunkte(R.bewerte({ ...basis, titel: 'Apple iPhone 15 128GB', beschreibung: 'Gebraucht mit leichten Kratzern.', preisCent: 65000 }, { jetzt, treffer: tr(100000, 9, '173') })), 10);

/* ---------- Starkes Signal ab −35, Deckel ab −50 ---------- */
const r20 = b({ preisCent: 22000 });
console.log('55 % (−20)        :', zeige(r20));
pruefe('−20 allein: gelb/grün, kein Deckel', [ids(r20).includes('deckel-kombi'), ids(r20).includes('deckel-preis-extrem')], [false, false]);
const r35 = b({ preisCent: 16000 });
console.log('40 % (−35)        :', zeige(r35));
pruefe('−35 allein: kein Deckel', [ids(r35).includes('deckel-kombi'), ids(r35).includes('deckel-preis-extrem'), r35.vertrauen], [false, false, 55]);
const r50 = b({ preisCent: 10000 });
console.log('25 % (−50)        :', zeige(r50));
pruefe('−50 allein: Deckel 35 "Preis extrem weit unter Marktwert"', [r50.vertrauen, r50.ampel, ids(r50).includes('deckel-preis-extrem')], [35, 'rot', true]);
pruefe('Text Deckel extrem', [...r50.gruende].find((g) => g.id === 'deckel-preis-extrem').text, 'Preis extrem weit unter Marktwert – Score höchstens 35.');
const f35 = b({ preisCent: 16000, beschreibung: 'Zahlung per Freunde und Familie.' });
pruefe('−35 + F&F: Kombi-Deckel (zwei starke Signale)', ids(f35).includes('deckel-kombi'), true);
const f20 = b({ preisCent: 22000, beschreibung: 'Zahlung per Freunde und Familie.' });
pruefe('−20 + F&F: Kombi-Deckel (−20 ist starkes Signal)', ids(f20).includes('deckel-kombi'), true);
// Junges Konto + Preisalarm ab −20 bleibt (Regel aus 0.23.1)
const jung = b({ preisCent: 22000 }, tr(40000));
const jungR = R.bewerte({ ...basis, preisCent: 22000, verkaeufer: { ...basis.verkaeufer, aktivSeit: '2026-11-15' } }, { jetzt, treffer: tr(40000) });
pruefe('junges Konto + −20: weiter Deckel 35', [jungR.vertrauen <= 35, ids(jungR).includes('deckel-kombi'), jung.ampel !== 'rot'], [true, true, true]);
// Gehacktes Konto ab −20 bleibt (eigene Regel)
const alt = R.bewerte({ ...basis, preisCent: 22000, verkaeufer: { ...basis.verkaeufer, aktivSeit: '2012-01-01', anzeigenOnline: 1 } }, { jetzt, treffer: tr(40000) });
pruefe('altes Konto, 1 Anzeige, −20: gehacktes Konto', ids(alt).includes('gehacktes-konto'), true);

/* ---------- Defekt / Bastler: kein Preisalarm ---------- */
const defekt = b({ titel: 'PS5 defekt, für Bastler', beschreibung: 'Startet nicht mehr.', preisCent: 8000 });
console.log('PS5 defekt 80 €   :', zeige(defekt));
pruefe('PS5 defekt, für Bastler 80 €: kein Preisalarm', [preisPunkte(defekt), defekt.ampel], [0, 'gruen']);
for (const text of ['Nur für Teile.', 'Als Ersatzteilspender.', 'Funktioniert nicht.', 'Kaputtes Display.']) {
  pruefe(`kein Preisalarm: ${text}`, preisPunkte(b({ beschreibung: text, preisCent: 8000 })), 0);
}
for (const text of ['Nicht defekt, alles funktioniert.', 'Kein Defekt, top Zustand.']) {
  pruefe(`Alarm trotz "${text}"`, preisPunkte(b({ beschreibung: text, preisCent: 8000 })), 50);
}

/* ---------- Bugaboo bleibt grün ---------- */
const bugaboo = R.bewerte({
  anzeigenId: '3495167345', titel: 'Bugaboo Cameleon 3 Plus mit Sitzauflage und Regencover', beschreibung: 'Gebraucht, guter Zustand.',
  bilder: Array.from({ length: 11 }, (_, i) => `b${i}`), abzeichen: ['TOP Zufriedenheit', 'Freundlich', 'Zuverlässig'],
  versandMoeglich: false, nurAbholung: true, sicherBezahlen: false, preisCent: 2500, preisTyp: 'festpreis', preisVorherCent: 5000, eingestellt: '2026-08-26',
  verkaeufer: { id: '139445081', name: 'Denise_S', aktivSeit: '2024-03-29', gewerblich: false, impressum: false, anzeigenOnline: 4, bewertungen: 12 },
}, { jetzt, treffer: tr(23250, 9, '25') });
console.log('Bugaboo           :', zeige(bugaboo));
pruefe('Bugaboo 25 € (11 %): grün ohne Preisalarm', [bugaboo.ampel, preisPunkte(bugaboo), ids(bugaboo).includes('deckel-preis-extrem')], ['gruen', 0, false]);

/* ---------- Suchanfrage: kein Zubehör bei Geräten ---------- */
pruefe('Ps5 + Controller …', [...S.suchwoerter('Ps5 + Controller Digital Slim Edition')], ['Ps5', 'Digital', 'Slim', 'Edition']);
pruefe('DualSense raus', [...S.suchwoerter('PS5 Slim Digital mit 2 DualSense Controllern')], ['PS5', 'Slim', 'Digital']);
pruefe('Pro Controller als Angebot bleibt', [...S.suchwoerter('Sony PS5 Pro Controller DualSense Edge')].includes('Controller'), true);
pruefe('kein Gerät: Wörter bleiben', [...S.suchwoerter('Kinderwagen mit Tasche und Regencover')].includes('Kinderwagen'), true);

/* ---------- Speichergröße nur als Filter, wenn ≥ 5 übrig ---------- */
const erg = (id, titel, preis) => ({ adId: String(id), titel, preis, verkaeuferId: 'v' + id });
const anz = { anzeigenId: '9', titel: 'Apple iPhone 15 Pro 256GB', verkaeufer: { id: 'x' } };
const wenige = S.preisVergleich(anz, [
  erg(1, 'iPhone 15 Pro 256GB', '800 €'), erg(2, 'iPhone 15 Pro 256 GB', '820 €'),
  erg(3, 'iPhone 15 Pro 128GB', '700 €'), erg(4, 'iPhone 15 Pro 512GB', '950 €'), erg(5, 'iPhone 15 Pro 128 GB', '690 €'),
]);
pruefe('nur 2 mit 256 GB: ohne Speicher verglichen', [wenige.anzahl, wenige.speicherIgnoriert], [5, true]);
const genug = S.preisVergleich(anz, [
  erg(1, 'iPhone 15 Pro 256GB', '800 €'), erg(2, 'iPhone 15 Pro 256 GB', '820 €'), erg(3, 'iPhone 15 Pro 256GB blau', '790 €'),
  erg(4, 'iPhone 15 Pro 256GB', '810 €'), erg(5, 'iPhone 15 Pro', '805 €'), erg(6, 'iPhone 15 Pro 128GB', '700 €'),
]);
pruefe('5 passende: Speicher filtert', [genug.anzahl, genug.speicherIgnoriert], [5, false]);

console.log(`${n - bad} / ${n} bestanden`);
process.exitCode = bad ? 1 : 0;
