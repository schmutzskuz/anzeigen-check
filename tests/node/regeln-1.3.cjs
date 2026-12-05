// Regeln 1.3.0: Wiederverkäufer ("Mydealzer"), allgemeiner Verkäufername nur noch Hinweis,
// gehacktes Konto ohne Neuware-Strenge, Deckel für Neuware bei altem Konto, Rechnung/Garantie,
// strengere Foto-Grenze bei günstigen Artikeln.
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
const pruefe = (name, ist, soll) => { n++; if (JSON.stringify(ist) !== JSON.stringify(soll)) { bad++; console.log('FEHLER', JSON.stringify(name), 'ist', JSON.stringify(ist), 'soll', JSON.stringify(soll)); } };
const jetzt = new Date(2026, 11, 5, 12, 0);
const T = 24 * 60 * 60 * 1000;
const ids = (r) => [...r.gruende].map((g) => g.id).sort().join();
const punkte = (r, id) => [...r.gruende].find((g) => g.id === id)?.punkte ?? null;
const erg = (r) => [r.vertrauen, r.ampel];

/* ---------- Wiederverkäufer: Neuware etwas unter Marktpreis ---------- */
// Median 400 €, Neuware, 5 eigene Fotos, Abholung und Versand, 2 Anzeigen online
const basis = {
  anzeigenId: '3590500000', titel: 'Dyson V15 Detect Absolute neu OVP', beschreibung: 'Neu und originalverpackt.',
  bilder: ['1', '2', '3', '4', '5'], preisTyp: 'festpreis', eingestellt: '2026-12-04', versandMoeglich: true, nurAbholung: false,
  sicherBezahlen: true, abzeichen: [], preisCent: 26000,
};
const verk = { id: '77', name: 'Thomas', gewerblich: false, impressum: false, aktivSeit: '2025-12-01', anzeigenOnline: 2, bewertungen: 0 };
const tr = (x = {}) => ({ imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0, suchPreis: { median: 40000, anzahl: 12, kategorie: '161' }, ...x });
const b = (ad = {}, v = {}, treffer = tr()) => R.bewerte({ ...basis, ...ad, verkaeufer: { ...verk, ...v } }, { jetzt, treffer });
const mitBew = { abzeichen: ['TOP Zufriedenheit', 'Freundlich'] };

// Konto 1 Jahr: Neuware −35 % → −20, grün; "Privat" kostet nichts mehr
pruefe('1 Jahr, −35 %, Vorname: 75 grün', erg(b()), [75, 'gruen']);
pruefe('1 Jahr, −35 %, „Privat“: 75 grün (vorher 60)', erg(b({}, { name: 'Privat' })), [75, 'gruen']);
pruefe('1 Jahr, −35 %, „S. E.“, mit Bewertungen: 85', erg(b(mitBew, { name: 'S. E.', bewertungen: 12 })), [85, 'gruen']);
pruefe('1 Jahr, −25 %, „Privat“: 85 grün (vorher 70)', erg(b({ preisCent: 30000 }, { name: 'Privat' })), [85, 'gruen']);

// R1: Neuware-Strenge macht kein gehacktes Konto mehr. Konto 3 Jahre, 2 Anzeigen, −35 %:
// vorher 35 (rot). Mit "Sicher bezahlen" grün, ohne höchstens 69 (Muster gehackter Konten).
const alt3 = { aktivSeit: '2023-11-01' };
const mitSB = b({}, alt3);
pruefe('3 Jahre, −35 %, SB: kein gehacktes Konto, grün', [ids(mitSB).includes('gehacktes-konto'), ...erg(mitSB)], [false, 75, 'gruen']);
pruefe('3 Jahre, −35 %, SB, Bewertungen: 85', erg(b(mitBew, { ...alt3, bewertungen: 9 })), [85, 'gruen']);
const ohneSB = b({ sicherBezahlen: false }, alt3);
pruefe('3 Jahre, −35 %, ohne SB: Deckel 69', [ids(ohneSB).includes('deckel-neuware-altes-konto'), ...erg(ohneSB)], [true, 69, 'gelb']);
pruefe('3 Jahre, −35 %, ohne SB, mit Bewertungen: trotzdem 69', erg(b({ ...mitBew, sicherBezahlen: false }, { ...alt3, bewertungen: 9 })), [69, 'gelb']);
pruefe('Deckel-Text', [...ohneSB.gruende].find((g) => g.id === 'deckel-neuware-altes-konto').text,
  'Altes Konto mit wenigen Anzeigen und günstiger Neuware ohne „Sicher bezahlen“ – Muster gehackter Konten, Score höchstens 69.');
pruefe('3 Jahre, 3 Anzeigen, ohne SB: kein Deckel', ids(b({ sicherBezahlen: false }, { ...alt3, anzeigenOnline: 3 })).includes('deckel-neuware-altes-konto'), false);
pruefe('3 Jahre, gebraucht −35 %: kein Neuware-Deckel', ids(b({ titel: 'Dyson V15 Detect Absolute', beschreibung: 'Gebraucht.', sicherBezahlen: false }, alt3)).includes('deckel-neuware-altes-konto'), false);
// Der Deckel greift erst ab der −20-Stufe (Neuware unter 75 %): −25 % ohne SB bleibt grün
const minus25 = b({ preisCent: 30000, sicherBezahlen: false }, alt3);
pruefe('3 Jahre, Neuware −25 %, ohne SB: kein Deckel, grün', [ids(minus25).includes('deckel-neuware-altes-konto'), punkte(minus25, 'preis-auffaellig'), ...erg(minus25)], [false, 10, 85, 'gruen']);
pruefe('3 Jahre, Neuware −25 %, ohne SB, Bewertungen: 95', erg(b({ ...mitBew, preisCent: 30000, sicherBezahlen: false }, { ...alt3, bewertungen: 9 })), [95, 'gruen']);
pruefe('3 Jahre, Neuware −26 % (−20-Stufe), ohne SB: Deckel', ids(b({ preisCent: 29600, sicherBezahlen: false }, alt3)).includes('deckel-neuware-altes-konto'), true);
pruefe('3 Jahre, Neuware ohne Preisalarm: kein Deckel', ids(b({ preisCent: 38000, sicherBezahlen: false }, alt3)).includes('deckel-neuware-altes-konto'), false);
// Ab 40 % unter Median (normale Stufen ab −20) bleibt es ein gehacktes Konto: rot
pruefe('3 Jahre, Neuware −45 %: gehackt, rot', [ids(b({ preisCent: 22000 }, alt3)).includes('gehacktes-konto'), b({ preisCent: 22000 }, alt3).ampel], [true, 'rot']);
pruefe('3 Jahre, gebraucht −50 %: gehackt, rot', erg(b({ titel: 'Dyson V15 Detect Absolute', beschreibung: 'Gebraucht.', preisCent: 20000 }, alt3)), [35, 'rot']);

// R1 über die Verkäuferliste: alle Anzeigen neu (regelmäßig neu eingestellt) zählt nur mit
// Preisalarm ab −20 nach normalen Stufen oder "Freunde und Familie"
const anz = (cent, tage, id) => ({ adId: id, preisCent: cent, datum: jetzt.getTime() - tage * T, neuware: true });
const zweiNeue = { zeit: jetzt.getTime(), unvollstaendig: false, privat: true, anzeigen: [anz(26000, 0, '3590500000'), anz(18000, 1, '3590400000')] };
pruefe('Liste alle neu + Neuware −35 % + „Privat“: kein gehacktes Konto', ids(b({}, { ...alt3, name: 'Privat' }, tr({ verkaeuferListe: zweiNeue }))).includes('gehacktes-konto'), false);
const dreiNeue = { ...zweiNeue, anzeigen: [...zweiNeue.anzeigen, anz(5000, 2, '3590300000')] };
pruefe('Liste alle neu + gebraucht −45 %: gehackt', ids(b({ titel: 'Dyson V15 Detect Absolute', beschreibung: 'Gebraucht.', preisCent: 22000 }, { ...alt3, anzeigenOnline: 3 }, tr({ verkaeuferListe: dreiNeue }))).includes('gehacktes-konto'), true);
pruefe('Liste alle neu + Neuware −35 %, 3 Anzeigen: kein gehacktes Konto', ids(b({}, { ...alt3, anzeigenOnline: 3 }, tr({ verkaeuferListe: dreiNeue }))).includes('gehacktes-konto'), false);

/* ---------- R3: allgemeiner Name ---------- */
const privat = b({ preisCent: 38000 }, { name: 'Privat' });
pruefe('„Privat“ ohne Preisalarm: Hinweis ohne Punkte, Warnsignal bleibt', [punkte(privat, 'allgemeiner-name'), privat.warnsignal], [0, true]);
pruefe('kein Verstärker mehr', ids(b({}, { name: 'Privat' })).includes('allgemeiner-name-verstaerker'), false);
pruefe('Name-Text', [...privat.gruende].find((g) => g.id === 'allgemeiner-name').text, 'Allgemeiner Verkäufername „Privat“ – sagt allein wenig aus');
pruefe('Liste alle neu + Name, kein Preisalarm: kein gehacktes Konto', ids(b({ preisCent: 38000 }, { ...alt3, name: 'Privat' }, tr({ verkaeuferListe: zweiNeue }))).includes('gehacktes-konto'), false);

/* ---------- R2: Wiederverkäufer-Schutz (nicht unter 41, kein Extrem-Deckel) ---------- */
// Gebraucht für 25 % des Medians (−50), Konto 8 Monate, 3 Anzeigen, keine Abzeichen
const extrem = { titel: 'Gaming PC RTX 4070', beschreibung: 'Gebraucht, läuft einwandfrei.', preisCent: 10000, versandMoeglich: null, nurAbholung: null, bilder: ['1', '2'] };
const v8 = { aktivSeit: '2026-04-01', anzeigenOnline: 3 };
const e = (ad = {}, v = {}, treffer = tr()) => b({ ...extrem, ...ad }, { ...v8, ...v }, treffer);
pruefe('nur SB (ein Merkmal): Extrem-Deckel 35', [ids(e()).includes('deckel-preis-extrem'), e().vertrauen], [true, 35]);
const geschuetzt = e({ beschreibung: 'Gebraucht, läuft einwandfrei. Rechnung vorhanden.' });
pruefe('SB + Rechnung: geschützt, 41 gelb', [ids(geschuetzt).includes('preis-wiederverkaeufer'), ...erg(geschuetzt)], [true, 41, 'gelb']);
pruefe('Schutz-Text', [...geschuetzt.gruende].find((g) => g.id === 'preis-wiederverkaeufer').text, 'Günstig, aber Käuferschutz bzw. Bewertungen vorhanden (evtl. Wiederverkäufer) – Score mindestens 41.');
pruefe('SB + Abholung möglich: geschützt', e({ versandMoeglich: true, nurAbholung: false }).vertrauen, 41);
pruefe('Abholung + Rechnung ohne starkes Merkmal: nicht geschützt', e({ sicherBezahlen: false, versandMoeglich: true, beschreibung: 'Mit Rechnung.' }).vertrauen, 35);
pruefe('5 eigene Fotos + Abholung: geschützt', e({ sicherBezahlen: false, versandMoeglich: true, bilder: ['1', '2', '3', '4', '5'] }).vertrauen >= 41, true);
pruefe('Bewertungen + Konto über 1 Jahr: geschützt', e({ sicherBezahlen: false, ...mitBew }, { aktivSeit: '2024-01-01', bewertungen: 5 }).vertrauen >= 41, true);
const kontakt = e({ beschreibung: 'Rechnung vorhanden. Meldet euch per WhatsApp 0171 2345678' });
pruefe('mit Kontaktdaten im Text: nicht geschützt', [ids(kontakt).includes('preis-wiederverkaeufer'), kontakt.ampel], [false, 'rot']);
pruefe('mit „Freunde und Familie“: nicht geschützt', e({ beschreibung: 'Rechnung vorhanden. Nur PayPal Freunde und Familie.' }).ampel, 'rot');
pruefe('junges Konto: nicht geschützt', e({ beschreibung: 'Rechnung vorhanden.' }, { aktivSeit: '2026-11-20' }).ampel, 'rot');
pruefe('fremdes Foto: nicht geschützt', e({ beschreibung: 'Rechnung vorhanden.' }, {}, tr({ imageMatches: [{ adId: '3500000001', sameSeller: false, distance: 0, sellerRef: 1, photos: ['aaaaaaaaaaaaaaaa'] }] })).ampel, 'rot');
pruefe('Schutz greift nicht, wenn nichts zu schützen ist', ids(b()).includes('preis-wiederverkaeufer'), false);

/* ---------- Rechnung / Garantie ---------- */
for (const text of ['Rechnung vorhanden.', 'Mit Rechnung.', 'Inkl. Originalrechnung', 'Kaufbeleg liegt bei.', 'Garantie bis 03/2027.', 'Noch 18 Monate Garantie.', 'Herstellergarantie läuft noch.'])
  pruefe(`Rechnung/Garantie erkannt: ${text}`, e({ beschreibung: `Gebraucht. ${text}` }).vertrauen, 41);
for (const text of ['Keine Rechnung vorhanden.', 'Ohne Rechnung.', 'Privatverkauf, keine Garantie oder Rücknahme.', 'Garantie abgelaufen.', 'Rechnung leider verloren.'])
  pruefe(`Rechnung/Garantie nicht erkannt: ${text}`, e({ beschreibung: `Gebraucht. ${text}` }).vertrauen, 35);

/* ---------- Strengere Foto-Grenze bei günstigen Artikeln ---------- */
const buch = { titel: 'Cantaloop Buch 1 neu', beschreibung: 'Neu.', preisCent: 500, bilder: ['1', '2'], sicherBezahlen: false };
const foto = (distance, adId = '3329280467') => tr({ suchPreis: null, imageMatches: [{ adId, sameSeller: false, distance, sellerRef: 1, photos: ['p1'] }] });
const hatFoto = (ad, t) => ids(b(ad, {}, t)).includes('foto-fremder-verkaeufer');
pruefe('5 €, Abstand 8: kein gleiches Foto', hatFoto(buch, foto(8)), false);
pruefe('2 €, Abstand 10: kein gleiches Foto', hatFoto({ ...buch, preisCent: 200 }, foto(10)), false);
pruefe('5 €, Abstand 6: gleiches Foto', hatFoto(buch, foto(6)), true);
pruefe('5 €, Abstand 0: gleiches Foto', hatFoto(buch, foto(0)), true);
pruefe('5 €, Abstand unbekannt: zählt weiter', hatFoto(buch, tr({ suchPreis: null, imageMatches: [{ adId: '3329280467', sameSeller: false, sellerRef: 1, photos: ['p1'] }] })), true);
pruefe('30 €, Abstand 8: gleiches Foto (Grenze unter 30 €)', hatFoto({ ...buch, preisCent: 3000 }, foto(8)), true);
pruefe('85 €, Abstand 7: gleiches Foto', hatFoto({ ...buch, preisCent: 8500 }, foto(7)), true);
pruefe('ohne Preis, Abstand 8: gleiches Foto', hatFoto({ ...buch, preisCent: null }, foto(8)), true);

console.log(n - bad, '/', n, 'bestanden');
process.exitCode = bad ? 1 : 0;
