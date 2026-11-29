// 0.25.0: Satz-Fingerabdrücke (Textbausteine), Abhol-Versand-Muster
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

const T = ctx.AnzeigenCheck.textHash;
const ids = (r) => [...r.gruende].map((g) => g.id);
const punkte = (r, id) => [...r.gruende].find((g) => g.id === id)?.punkte ?? 0;

const D = 'Moin,<br />solange das Inserat aktiv ist, steht die Konsole noch zum Verkauf. Es handelt sich um einen reinen Privatverkauf ohne lange Reservierungen – meldet euch daher bitte nur, wenn ihr zeitnah vorbeikommen könnt.<br />Ich biete hier meine PS5 Slim (1 TB) inklusive Laufwerk an. Da ich mir vor Kurzem die PS5 Pro zugelegt habe, wird sie nicht mehr genutzt und ist zum Herumstehen einfach zu schade. Gekauft habe ich sie im Januar 2026 bei MediaMarkt. Den Kaufbeleg lege ich selbstverständlich bei, sodass noch ausreichend Restgarantie vorhanden ist. Die Konsole arbeitet angenehm leise, wurde bereits auf die Werkseinstellungen zurückgesetzt und stammt aus einem gepflegten, tierfreien Nichtraucherhaushalt. Der Controller läuft tadellos und weist keinerlei Stick-Drift auf.<br />Zum Lieferumfang gehört das vollständige Original-Zubehör (Konsole, weißer DualSense Controller sowie Strom-, HDMI- und USB-Kabel), die OVP und die MediaMarkt-Rechnung.<br />Eine Abholung ist nach vorheriger Absprache in 29227 Celle (Nähe Am Kriegersteg) möglich, die genaue Hausnummer teile ich dann gerne im Chat mit. Vor Ort könnt ihr die Konsole natürlich kurz an meinem Fernseher ausprobieren. Falls gewünscht, wäre nach Absprache auch ein Versand machbar – schreibt mir dazu einfach eine kurze Nachricht.<br />Bei Fragen gerne melden!';

/* ---------- Satz-Hashes ---------- */
const sD = T.saetze(D);
console.log('Sätze in Fall D:', sD.length);
pruefe('Fall D: mehrere Sätze', sD.length >= 8, true);
pruefe('"Bei Fragen gerne melden" zu kurz', sD.some((s) => /Bei Fragen/.test(s.satz)), false);
pruefe('Hash-Format', sD.every((s) => /^[0-9a-f]{16}$/.test(s.hash)), true);
pruefe('Floskel: Privatverkauf, keine Garantie oder Rücknahme', T.saetze('Privatverkauf, keine Garantie oder Rücknahme.').length, 0);
pruefe('Floskel lang: nie ein Satz-Hash', T.saetze('Da es sich um einen Privatverkauf handelt, ist keine Garantie, Gewährleistung oder Rücknahme möglich.').length, 0);
pruefe('gleicher Satz, andere Schreibweise: gleicher Hash',
  T.saetze('Die Konsole arbeitet angenehm leise und wurde auf Werkseinstellungen zurückgesetzt!')[0]?.hash,
  T.saetze('die konsole arbeitet ANGENEHM leise, und wurde auf werkseinstellungen zurückgesetzt.')[0]?.hash);
pruefe('Zahlen egal (Preis im Satz)', T.saetze('Ich verkaufe meine gut erhaltene Konsole für 480 Euro an Selbstabholer.')[0]?.hash,
  T.saetze('Ich verkaufe meine gut erhaltene Konsole für 450 Euro an Selbstabholer.')[0]?.hash);
pruefe('Auszug: letzter Satz abgeschnitten zählt nicht', T.saetze('Moin, solange das Inserat aktiv ist, steht die Konsole noch zum Verkauf. Es handelt sich um einen reinen Privatverkauf ohne lange...', { abgeschnitten: true }).length, 1);
pruefe('Auszug gleicher Satz = gleicher Hash wie Volltext', T.saetze('solange das Inserat aktiv ist, steht die Konsole noch zum Verkauf. Es handelt...', { abgeschnitten: true })[0]?.hash, sD[0].hash);
pruefe('höchstens 30 Sätze', T.saetze(Array.from({ length: 40 }, (_, i) => `Das ist der ziemlich lange Beispielsatz Nummer w${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))} mit acht Wörtern.`).join(' ')).length, 30);

/* ---------- Abhol-Versand-Muster ---------- */
const basis = {
  anzeigenId: '3585300000', titel: 'Playstation 5 slim 1tb , Top Zustand, OVP', beschreibung: D, bilder: ['a', 'b', 'c'],
  abzeichen: [], versandMoeglich: true, nurAbholung: false, sicherBezahlen: true, preisCent: 48000, preisTyp: 'festpreis',
  verkaeufer: { id: '5', name: 'Kai', aktivSeit: '2021-04-01', gewerblich: false, impressum: false, anzeigenOnline: 3, bewertungen: 0 },
};
const b = (ad = {}, treffer = null) => R.bewerte({ ...basis, ...ad }, { jetzt, treffer });
const d = b();
console.log('Fall D ohne Datenbank:', zeige(d));
pruefe('Fall D: Muster −10', punkte(d, 'abhol-versand-muster'), 10);
pruefe('Fall D: Zeitdruck −5', punkte(d, 'abhol-versand-zeitdruck'), 5);
pruefe('Fall D: Warnsignal (startet Suche)', d.warnsignal, true);
const ohneMuster = (text, ad = {}) => ids(b({ beschreibung: text, versandMoeglich: false, ...ad })).includes('abhol-versand-muster');
pruefe('Abholung in Celle, Versand gegen Aufpreis möglich: kein Abzug', ohneMuster('Abholung in Celle, Versand gegen Aufpreis möglich.'), false);
pruefe('Adresse bei Abholung, ohne Versand: kein Abzug', ohneMuster('Adresse gebe ich bei Abholung bekannt. Nur Abholung.'), false);
pruefe('Adresse nach Absprache, ohne Versand: kein Abzug', ohneMuster('Abholung in Celle möglich, Adresse nach Absprache.'), false);
pruefe('Adresse nach Absprache + "kein Versand": kein Abzug', ohneMuster('Abholung möglich, Adresse nach Absprache. Kein Versand.', { versandMoeglich: true }), false);
pruefe('Adresse nach Absprache + Versand: Abzug', ohneMuster('Abholung in Celle, Adresse nach Absprache. Versand per DHL auch möglich.'), true);
pruefe('Hausnummer per Nachricht + Versand-Angabe: Abzug', ohneMuster('Abholen in Hamburg-Altona, die Hausnummer schicke ich per Nachricht.', { versandMoeglich: true }), true);
pruefe('ohne Abholung: kein Abzug', ohneMuster('Adresse nach Absprache. Versand möglich.'), false);
const zeitOhne = b({ beschreibung: 'Abholung in Celle, Adresse nach Absprache. Versand per DHL auch möglich.' });
pruefe('Muster ohne Zeitdruck: nur −10', [punkte(zeitOhne, 'abhol-versand-muster'), punkte(zeitOhne, 'abhol-versand-zeitdruck')], [10, 0]);
const privat = b({ beschreibung: 'Privatverkauf, keine Garantie oder Rücknahme. Abholung in Celle, Versand gegen Aufpreis möglich.' });
pruefe('Floskel + normale Versandangabe: keine Textregel', ids(privat).filter((id) => /abhol-versand|textbaustein/.test(id)), []);

/* ---------- Textbaustein ---------- */
const satz = (hash, sellers, satzText = 'Die Konsole arbeitet angenehm leise und wurde auf die Werkseinstellungen zurückgesetzt.') => ({ hash, sellers, adIds: ['3585000001'], satz: satzText });
const tr = (satzTreffer, x = {}) => ({ imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0, satzTreffer, ...x });
const ohneD = { beschreibung: 'Normale Beschreibung.' };
const eins = b(ohneD, tr([satz('a', 1)]));
pruefe('1 Satz: −15', punkte(eins, 'textbaustein'), 15);
pruefe('Text zeigt den Satz', [...eins.gruende].find((g) => g.id === 'textbaustein').text,
  'Textbaustein identisch mit Anzeige eines anderen Verkäufers: „Die Konsole arbeitet angenehm leise und wurde auf die Werkseinstellungen zurückgesetzt.“');
const zwei = b(ohneD, tr([satz('a', 1), satz('b', 2)]));
pruefe('2 Sätze: −25', punkte(zwei, 'textbaustein'), 25);
pruefe('Floskel (11 Verkäufer) zählt nicht', ids(b(ohneD, tr([satz('a', 11)]))).includes('textbaustein'), false);
pruefe('10 Verkäufer zählen noch', punkte(b(ohneD, tr([satz('a', 10)])), 'textbaustein'), 15);
pruefe('nur eine zählt mit Floskel: −15', punkte(b(ohneD, tr([satz('a', 1), satz('b', 30)])), 'textbaustein'), 15);
const gleicherText = b(ohneD, tr([satz('a', 1), satz('b', 1)], { textMatches: [{ adId: '3585000001', sameSeller: false, distance: 3 }] }));
pruefe('mit fast gleichem Gesamttext: nicht doppelt', [ids(gleicherText).includes('text-fremder-verkaeufer'), ids(gleicherText).includes('textbaustein')], [true, false]);
const lang = 'x'.repeat(200);
pruefe('langer Satz gekürzt', [...b(ohneD, tr([satz('a', 1, lang)])).gruende].find((g) => g.id === 'textbaustein').text.includes('x…'), true);
// Starkes Signal: 2 Bausteine + starker Preisalarm (ab −35) → Kombi-Deckel; 1 Baustein + Preisalarm nicht
const preis = { suchPreis: { median: 120000, anzahl: 9, kategorie: '279' } };
const kombi2 = b(ohneD, tr([satz('a', 1), satz('b', 1)], preis));
console.log('2 Bausteine + Preis :', zeige(kombi2));
pruefe('2 Bausteine + Preis −35: Kombi-Deckel', ids(kombi2).includes('deckel-kombi'), true);
const kombi1 = b(ohneD, tr([satz('a', 1)], preis));
pruefe('1 Baustein + Preis −35: kein Kombi-Deckel', ids(kombi1).includes('deckel-kombi'), false);

/* ---------- Verkäuferliste: Satz-Hashes ---------- */
const html = '<div class="userprofile"><article data-adid="3585000001"><a class="ellipsis" href="#">PS5 Slim</a><p class="aditem-main--middle--description">Moin,\n\nsolange das Inserat aktiv ist, steht die Konsole noch zum Verkauf. Es handelt sich um einen...</p><p class="aditem-main--middle--price-shipping--price">480 €</p></article></div>';
const gelesen = ctx.AnzeigenCheck.verkaeuferListe.lese(html, jetzt.getTime());
pruefe('Liste: Satz-Hash aus Auszug', gelesen.anzeigen[0].saetze, [sD[0].hash]);

console.log(`${n - bad} / ${n} bestanden`);
process.exitCode = bad ? 1 : 0;
