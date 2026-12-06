// Foto-Regel 1.4.0: Fotos mit einfacher Bildstruktur (höchstens 16 Bit-Wechsel in den 8 Hash-Zeilen)
// gelten nur bis Abstand 6 als gleich, sonst bis 10. Backend markiert solche Treffer mit "simple".
// Die Hashes stammen aus nachgerechneten Rückmeldungen (falsche Treffer bei Abstand 7–10).
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const EXT = `${HILFE.WURZEL}/extension/`;
const ctx = { TextEncoder, URL };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(`${EXT}core/i18n.js`, 'utf8'), ctx);
vm.runInContext(`AnzeigenCheck.i18n.setze('de', ${fs.readFileSync(`${EXT}_locales/de/messages.json`, 'utf8')});`, ctx);
for (const f of ['selectors.js', 'parser.js', 'hash-image.js', 'hash-text.js', 'suche.js', 'verkaeufer.js', 'rules.js']) vm.runInContext(fs.readFileSync(`${EXT}core/${f}`, 'utf8'), ctx);
const { rules: R, bildHash: B } = ctx.AnzeigenCheck;

let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => { n++; if (JSON.stringify(ist) !== JSON.stringify(soll)) { bad++; console.log('FEHLER', JSON.stringify(name), 'ist', JSON.stringify(ist), 'soll', JSON.stringify(soll)); } };

/* ---------- Bit-Wechsel und Grenze ---------- */
pruefe('Wechsel: gleichmäßig', B.bitWechsel('f0f0f0f0f0f0f0f0'), 8);
pruefe('Wechsel: Grenzfall 16 = einfach', [B.bitWechsel('fde5e8f0f0f0f0d0'), B.istEinfach('fde5e8f0f0f0f0d0')], [16, true]);
pruefe('Wechsel: 19 = normal', [B.bitWechsel('35e9e8f0f1f0f070'), B.istEinfach('35e9e8f0f1f0f070')], [19, false]);
pruefe('Wechsel: kein Hash = nicht einfach', B.istEinfach('xyz'), false);
const paar = (a, b) => [B.distanz(a, b), B.paarZaehlt(a, b)];
// Falsche Treffer aus Rückmeldungen
pruefe('Türschloss ↔ Fremdfoto, Abstand 10, eines einfach', paar('fc9ebefcf8d8d8f8', '9c969ef0d8585878'), [10, false]);
pruefe('Gaming-PC ↔ Thermomix-Zubehör, Abstand 10', paar('7070e8e8f0f0f030', '0060e0e8d8f0d870'), [10, false]);
pruefe('Game Boy ↔ Thermomix-Zubehör, Abstand 7', paar('00e0e08cd8f0f0f0', '0060e0e8d8f0d870'), [7, false]);
pruefe('Akkuschrauber ↔ Fremdfoto, Abstand 8', paar('35e9e8f0f1f0f070', 'fde5e8f0f0f0f0d0'), [8, false]);
// Gleiche Fotos zählen weiter
pruefe('einfache Fotos, Abstand 6: zählt', B.paarZaehlt('fde5e8f0f0f0f0d0', 'fde5e8f0f0f0f03f'), B.distanz('fde5e8f0f0f0f0d0', 'fde5e8f0f0f0f03f') <= 6);
pruefe('identisches Foto: zählt', paar('474d4d294829edd8', '474d4d294829edd8'), [0, true]);
pruefe('normale Fotos, Abstand 7: zählt', paar('9c969ef0d8585878', '9d979ff1d9595978'), [7, true]);
pruefe('normale Fotos, Abstand 11: zählt nicht', B.paarZaehlt('9c969ef0d8585878', '9d979ff1d9595979'), B.distanz('9c969ef0d8585878', '9d979ff1d9595979') <= 10);

/* ---------- Regeln: Backend-Feld simple ---------- */
const jetzt = new Date(2026, 11, 6, 12, 0);
const ad = {
  anzeigenId: '3590983747', titel: 'Akkuschrauber 18 V', beschreibung: 'Gebraucht, funktioniert.', preisCent: 6500, preisTyp: 'festpreis',
  bilder: ['1', '2'], eingestellt: '2026-12-01', versandMoeglich: true, nurAbholung: false, sicherBezahlen: false, abzeichen: [],
  verkaeufer: { id: '1', name: 'Thomas', gewerblich: false, impressum: false, aktivSeit: '2019-01-01', anzeigenOnline: 3, bewertungen: 0 },
};
const treffer = (x) => ({ imageMatches: [{ adId: '3591211503', sameSeller: false, distance: 8, sellerRef: 1, photos: ['35e9e8f0f1f0f070'], ...x }], textMatches: [], priceMedian: null, priceCount: 0 });
const ids = (t) => [...R.bewerte(ad, { jetzt, treffer: t }).gruende].map((g) => g.id);
pruefe('simple: true → kein Foto-Grund', ids(treffer({ simple: true })).some((id) => /foto/.test(id)), false);
pruefe('simple: false → Foto-Grund wie bisher', ids(treffer({ simple: false })).includes('foto-original'), true);
pruefe('ohne Feld (älteres Backend) → wie bisher', ids(treffer({})).includes('foto-original'), true);
pruefe('simple bei fremdem Verkäufer (+35) → kein Abzug', ids(treffer({ adId: '3500000001', simple: true })).includes('foto-fremder-verkaeufer'), false);

// Weitere Anzeigen des Verkäufers: simple-Treffer der Sammelabfrage zählen nicht
const liste = (simple) => ({
  anzeigen: [{ adId: '3590000001', preisCent: 5000, datum: '2026-12-01', fotoHash: 'aaaaaaaaaaaaaaaa' }],
  fotoAbgleich: { treffer: [{ adId: '3580000001', sameSeller: false, distance: 9, sellerRef: 1, photos: ['aaaaaaaaaaaaaaaa'], simple }] },
});
pruefe('Verkäuferliste: simple → kein Treffer', R.listenFotos(ad, liste(true)).length, 0);
pruefe('Verkäuferliste: nicht simple → Treffer', R.listenFotos(ad, liste(false)).length, 1);

console.log(n - bad, '/', n, 'bestanden');
process.exitCode = bad ? 1 : 0;
