// Erweiterung 1.6.0 / App 1.7.0 (Meldungen #40, #44, #54, #56):
// - Foto-Grenze nach Bildstruktur: sehr einfach (≤ 12 Bit-Wechsel) bis Abstand 4, einfach (≤ 16) bis 6,
//   sonst bis 8 (vorher 10). Das einfachere der beiden Fotos entscheidet.
// - Gegen-Anzeigen der Foto-Gründe tragen "wechsel" (Bit-Wechsel des eigenen Fotos) für die Rückmeldung.
// - "defekt"/"kaputt" mit "sein/ihr (eigenes)" davor beschreibt eine andere Sache: kein Defekt der Ware.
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

/** Hash mit genau so vielen gekippten Bits (von hinten) wie angegeben. */
const kippe = (hex, bits) => {
  let wert = BigInt(`0x${hex}`);
  for (let i = 0; i < bits; i++) wert ^= 1n << BigInt(i * 7 % 64);
  return wert.toString(16).padStart(16, '0');
};

/* ---------- Grenzen je Bildstruktur ---------- */
const SEHR = '7f2f7f3f3f3f7f7e'; // 11 Wechsel (Meldung #56)
const SEHR12 = '1f07170f1f1f0f2f'; // 12 Wechsel (Meldung #54)
const EINFACH = 'fde5e8f0f0f0f0d0'; // 16 Wechsel
const NORMAL = '0f27075d470b0e0f'; // 19 Wechsel (Meldung #44)
pruefe('Wechsel der Beispiel-Hashes', [SEHR, SEHR12, EINFACH, NORMAL].map(B.bitWechsel), [11, 12, 16, 19]);
pruefe('Grenze je Foto', [SEHR, SEHR12, EINFACH, NORMAL, 'kein-hash'].map(B.grenzeFuer), [4, 4, 6, 8, 8]);
pruefe('Grenze aus Wechseln', [0, 12, 13, 16, 17, 56].map(B.grenzeFuerWechsel), [4, 4, 6, 6, 8, 8]);
pruefe('allgemeine Grenze', B.MAX_ABSTAND, 8);
pruefe('Paar: das einfachere entscheidet', [B.maxAbstand(NORMAL, SEHR), B.maxAbstand(EINFACH, NORMAL), B.maxAbstand(NORMAL, NORMAL)], [4, 6, 8]);
for (const [name, hash, gilt, gilt_nicht] of [['sehr einfach', SEHR, 4, 5], ['einfach', EINFACH, 6, 7], ['normal', NORMAL, 8, 9]]) {
  const nah = kippe(hash, gilt);
  const fern = kippe(hash, gilt_nicht);
  pruefe(`${name}: Abstand ${gilt} zählt`, [B.distanz(hash, nah), B.paarZaehlt(hash, nah)], [gilt, true]);
  pruefe(`${name}: Abstand ${gilt_nicht} zählt nicht`, [B.distanz(hash, fern), B.paarZaehlt(hash, fern)], [gilt_nicht, false]);
}
pruefe('normale Fotos bei Abstand 10 (RAM ↔ Radiowecker) zählen nicht mehr', B.paarZaehlt(NORMAL, kippe(NORMAL, 10)), false);
pruefe('identisches sehr einfaches Foto zählt', B.paarZaehlt(SEHR, SEHR), true);
// Synthetische Kontrollpaare zu #61 und #66, keine Rekonstruktion der fehlenden Bilder.
const vierzehn = '1818181818181800';
pruefe('Kopie mit normaler Struktur zählt', B.paarZaehlt(NORMAL, NORMAL), true);
pruefe('14 Wechsel, Abstand 4 bleibt ein Hinweis', [B.bitWechsel(vierzehn), B.paarZaehlt(vierzehn, kippe(vierzehn, 4))], [14, true]);
pruefe('14 Wechsel, Abstand 7 zählt nicht', B.paarZaehlt(vierzehn, kippe(vierzehn, 7)), false);

/* ---------- wechsel in den Gegen-Anzeigen ---------- */
const jetzt = new Date(2026, 11, 16, 12, 0);
const ad = {
  anzeigenId: '3595847921', titel: 'Mini-PC 32GB', beschreibung: 'Gebraucht, funktioniert.', preisCent: 50000, preisTyp: 'festpreis',
  bilder: ['1', '2'], eingestellt: '2026-12-10', versandMoeglich: true, nurAbholung: false, sicherBezahlen: false, abzeichen: [],
  verkaeufer: { id: '1', name: 'Jan', gewerblich: false, impressum: false, aktivSeit: '2019-01-01', anzeigenOnline: 3, bewertungen: 0 },
};
const treffer = (photos) => ({ imageMatches: [{ adId: '3594689561', sameSeller: false, distance: 3, sellerRef: 1, photos }], textMatches: [], priceMedian: null, priceCount: 0 });
const anzeigen = (photos) => R.bewerte(ad, { jetzt, treffer: treffer(photos) }).gruende.find((g) => g.id === 'foto-fremder-verkaeufer')?.anzeigen;
pruefe('Gegen-Anzeige mit wechsel des eigenen Fotos', anzeigen([SEHR]), [{ adId: '3594689561', distanz: 3, wechsel: 11 }]);
pruefe('mehrere eigene Fotos: das am wenigsten einfache', anzeigen([SEHR, NORMAL]), [{ adId: '3594689561', distanz: 3, wechsel: 19 }]);
pruefe('ohne Fotos: kein wechsel', anzeigen(undefined), [{ adId: '3594689561', distanz: 3 }]);

/* ---------- Defekt: nur die eigene Ware ---------- */
const defekt = (beschreibung, titel = 'Konsole') => R.istDefekt({ titel, beschreibung });
pruefe('Geschichte über einen Käufer (#40)', defekt('Leider wurde ich betrogen, als ein Käufer sein eigenes defektes Teil zurückgeschickt hat.'), false);
pruefe('„ihr kaputtes Handy“', defekt('Sie hat ihr kaputtes Handy zurückgeschickt.'), false);
pruefe('„mein eigenes defektes Handy“ bleibt defekt', defekt('Verkaufe mein eigenes defektes Handy.'), true);
pruefe('„ist defekt“ bleibt defekt', defekt('Die Konsole ist defekt.'), true);
pruefe('„nicht defekt“ bleibt ok', defekt('Nicht defekt, alles funktioniert.'), false);
pruefe('Bastler bleibt defekt', defekt('Für Bastler.'), true);
pruefe('fremder und eigener Defekt: eigener zählt', defekt('Ein Käufer schickte seinen kaputten Controller zurück. Meine Konsole ist aber defekt.'), true);

console.log(n - bad, '/', n, 'bestanden');
process.exitCode = bad ? 1 : 0;
