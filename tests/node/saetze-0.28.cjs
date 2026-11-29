// 0.27.1: Satz-Fingerabdrücke ohne Titelwörter, Steckbrief-Zeilen und kurze Aufzählungen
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
const hashes = (text, titel, optionen = {}) => T.saetze(text, { titel, ...optionen }).map((s) => s.hash);
const gemeinsam = (a, b) => a.filter((h) => b.includes(h));

/* ---------- Zelda: Produktangaben sind keine Textbausteine ---------- */
const ZT = 'The Legend of Zelda: Tears of the Kingdom – Nintendo Switch';
const ZB = [
  'Verkaufe hier mein Spiel.',
  '- Titel: The Legend of Zelda: Tears of the Kingdom',
  '- Plattform: Nintendo Switch',
  '- Zustand: sehr gut, keine Kratzer',
  '- Sprache: Deutsch',
  '• Mit Hülle und Anleitung',
  'Das Spiel The Legend of Zelda Tears of the Kingdom für die Nintendo Switch.',
  'Versand gegen Aufpreis möglich, Abholung in Hamburg.',
].join('\n');
const zelda = T.saetze(ZB, { titel: ZT });
console.log('Zelda: gehashte Sätze', zelda.map((s) => s.satz));
pruefe('Zelda: kein Steckbrief-Satz gehasht', zelda.some((s) => /Titel:|Plattform:|Zustand:|Sprache:/.test(s.satz)), false);
pruefe('Zelda: Aufzählung unter 12 Wörtern nicht gehasht', zelda.some((s) => /Hülle und Anleitung/.test(s.satz)), false);
pruefe('Zelda: Satz aus Titelwörtern (unter 8 übrig) nicht gehasht', zelda.some((s) => /Das Spiel The Legend/.test(s.satz)), false);

// Andere Verkäufer mit demselben Spiel und eigener Beschreibung
const andere = [
  ['Zelda Tears of the Kingdom Switch Spiel', '- Titel: The Legend of Zelda: Tears of the Kingdom\n- Plattform: Nintendo Switch\n- Zustand: wie neu\nNur einmal durchgespielt, läuft einwandfrei auf der Switch und der Switch 2.'],
  ['The Legend of Zelda Tears of the Kingdom', 'Titel: The Legend of Zelda: Tears of the Kingdom\nZustand: gut\nDas Spiel The Legend of Zelda Tears of the Kingdom für die Nintendo Switch.'],
];
for (const [titel, text] of andere) {
  pruefe(`Zelda: keine gemeinsamen Hashes mit „${titel}“`, gemeinsam(hashes(ZB, ZT), hashes(text, titel)), []);
}

// Score ohne Textbaustein-Abzug: Satz-Treffer gibt es nur für gehashte Sätze
const zeldaAd = {
  anzeigenId: '3585500000', titel: ZT, beschreibung: ZB, bilder: ['a', 'b', 'c'], abzeichen: ['TOP Zufriedenheit', 'Freundlich'],
  versandMoeglich: true, nurAbholung: false, sicherBezahlen: true, preisCent: 3500, preisTyp: 'festpreis',
  verkaeufer: { id: '7', name: 'Lena', aktivSeit: '2018-05-01', gewerblich: false, impressum: false, anzeigenOnline: 3, bewertungen: 9 },
};
// Die Datenbank kennt die Steckbrief-Zeile des alten Verfahrens bei 3 anderen Verkäufern: Sie wird nicht mehr gesendet
const altHash = T.fnv1a64('s:titel the legend of zelda tears of the kingdom').toString(16).padStart(16, '0');
const eigeneHashes = new Set(hashes(ZB, ZT));
const serverTreffer = [{ hash: altHash, sellers: 3, adIds: ['1'] }].filter((x) => eigeneHashes.has(x.hash));
const satzTreffer = serverTreffer.map((x) => ({ ...x, satz: '?' }));
const z = R.bewerte(zeldaAd, { jetzt, treffer: { imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0, satzTreffer } });
console.log('Zelda-Anzeige      :', zeige(z));
pruefe('Zelda: kein Textbaustein-Abzug, grün', [ids(z).includes('textbaustein'), z.ampel], [false, 'gruen']);

/* ---------- Fall D: echte Textbausteine bleiben erkennbar ---------- */
const DT = 'Playstation 5 slim 1tb , Top Zustand, OVP';
const D = 'Moin,<br />solange das Inserat aktiv ist, steht die Konsole noch zum Verkauf. Es handelt sich um einen reinen Privatverkauf ohne lange Reservierungen – meldet euch daher bitte nur, wenn ihr zeitnah vorbeikommen könnt.<br />Ich biete hier meine PS5 Slim (1 TB) inklusive Laufwerk an. Die Konsole arbeitet angenehm leise, wurde bereits auf die Werkseinstellungen zurückgesetzt und stammt aus einem gepflegten, tierfreien Nichtraucherhaushalt.<br />Eine Abholung ist nach vorheriger Absprache in 29227 Celle (Nähe Am Kriegersteg) möglich, die genaue Hausnummer teile ich dann gerne im Chat mit. Falls gewünscht, wäre nach Absprache auch ein Versand machbar – schreibt mir dazu einfach eine kurze Nachricht.';
// Kopie bei einem anderen Verkäufer mit anderem Titel und leicht geänderten Sätzen drumherum
const kopieT = 'PS5 Slim Disc Edition 1TB neu';
const kopie = 'Hallo,\nsolange das Inserat aktiv ist, steht die Konsole noch zum Verkauf.\nDie Konsole arbeitet angenehm leise, wurde bereits auf die Werkseinstellungen zurückgesetzt und stammt aus einem gepflegten, tierfreien Nichtraucherhaushalt.\nEine Abholung ist nach vorheriger Absprache in 10115 Berlin (Nähe Hauptbahnhof) möglich, die genaue Hausnummer teile ich dann gerne im Chat mit.\nFalls gewünscht, wäre nach Absprache auch ein Versand machbar – schreibt mir dazu einfach eine kurze Nachricht.';
const treffD = gemeinsam(hashes(D, DT), hashes(kopie, kopieT));
console.log('Fall D: gemeinsame Sätze', treffD.length);
pruefe('Fall D: mindestens 2 gemeinsame Sätze trotz anderem Titel', treffD.length >= 2, true);
pruefe('Fall D: Auszug aus der Suche (abgeschnitten) trifft weiterhin', gemeinsam(hashes(D, DT), hashes('solange das Inserat aktiv ist, steht die Konsole noch zum Verkauf. Es handelt...', kopieT, { abgeschnitten: true })).length, 1);
const dSaetze = new Map(T.saetze(D, { titel: DT }).map((s) => [s.hash, s.satz]));
const dAd = { anzeigenId: '3585181069', titel: DT, beschreibung: D, bilder: ['a', 'b', 'c'], abzeichen: [], versandMoeglich: true, nurAbholung: false,
  sicherBezahlen: true, preisCent: 48000, preisTyp: 'festpreis', verkaeufer: { id: '5', name: 'Kai', aktivSeit: '2021-04-01', gewerblich: false, impressum: false, anzeigenOnline: 1, bewertungen: 0 } };
const dTreffer = treffD.map((hash) => ({ hash, sellers: 1, adIds: ['3585999999'], satz: dSaetze.get(hash) }));
const d = R.bewerte(dAd, { jetzt, treffer: { imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0, satzTreffer: dTreffer } });
console.log('Fall D mit Kopie   :', zeige(d));
pruefe('Fall D: −25 Textbausteine', [...d.gruende].find((g) => g.id === 'textbaustein')?.punkte, 25);

/* ---------- Grenzen ---------- */
pruefe('Steckbrief mit langer Angabe ohne bekannte Bezeichnung wird gehasht',
  T.saetze('Wichtig: Ich verschicke nur gegen Vorkasse per Überweisung, bitte keine Anfragen zu PayPal.', { titel: 'Fahrrad' }).length, 1);
pruefe('bekannte Bezeichnung mit langem Text: nicht gehasht',
  T.saetze('Lieferumfang: Konsole, zwei Controller, alle Kabel, Netzteil, Ladestation und die originale Verpackung samt Anleitung.', { titel: 'PS5' }).length, 0);
pruefe('langer Aufzählungspunkt (ab 12 Wörtern) wird gehasht',
  T.saetze('- Die Konsole wurde regelmäßig gereinigt und stand immer in einem gut belüfteten Regal ohne Staub.', { titel: 'PS5' }).length, 1);
pruefe('ohne Titel wie bisher', T.saetze('Die Konsole arbeitet angenehm leise und wurde auf Werkseinstellungen zurückgesetzt.')[0]?.hash,
  T.fnv1a64('s:die konsole arbeitet angenehm leise und wurde auf werkseinstellungen zurueckgesetzt').toString(16).padStart(16, '0'));

console.log(`${n - bad} / ${n} bestanden`);
process.exitCode = bad ? 1 : 0;
