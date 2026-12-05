// 0.23.0: strengere Preisstufen für Neuware, Kombi junges Konto + Preisalarm, Modellzusätze in der Suche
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

/* ---------- Suchanfrage ---------- */
const TITEL = 'NEU & VERSIEGELT Apple iPhone 18 Pro Max 256GB Burgunder';
pruefe('Suche behält Pro Max', [...S.suchwoerter(TITEL)], ['Apple', 'iPhone', '18', 'Pro', 'Max', '256GB']);
pruefe('Galaxy S25 Ultra', [...S.suchwoerter('Samsung Galaxy S25 Ultra 512GB Titanium Schwarz neu')], ['Samsung', 'Galaxy', 'S25', 'Ultra', '512GB']);
pruefe('iPhone 16 Plus', [...S.suchwoerter('Apple iPhone 16 Plus 128GB Blau Schwarz Pink')].includes('Plus'), true);
pruefe('iPad mini', [...S.suchwoerter('Apple iPad mini 7 Wi-Fi 128 GB Space Grau')].includes('mini'), true);

/* ---------- Vergleich: Marke, Speicher, Farbe (0.23.2) ---------- */
const gp = (t) => S.gleichesProdukt(TITEL, t);
pruefe('ohne Marke vergleichbar', gp('iPhone 18 Pro Max 256GB Burgundy'), true);
pruefe('"256 GB" mit Leerzeichen', gp('iPhone 18 Pro Max schwarz 256 GB neu mit Rechnung'), true);
pruefe('andere Farbe vergleichbar', gp('Apple iPhone 18 Pro Max 256GB Silber Neu & Versiegelt'), true);
pruefe('ohne Speicherangabe vergleichbar', gp('iPhone 18 Pro Max'), true);
pruefe('anderer Speicher nicht', gp('iPhone 18 Pro Max 512GB'), false);
pruefe('1 TB nicht', gp('iPhone 18 Pro Max 1 TB'), false);
pruefe('ohne "Max" nicht', gp('iPhone 18 Pro 256GB'), false);
pruefe('anderes Modell nicht', gp('iPhone 17 Pro Max 256GB'), false);
pruefe('Farbe nicht in der Suche', [...S.suchwoerter('Sofa schwarz Leder 3-Sitzer')].includes('schwarz'), false);
pruefe('Speicher zusammengezogen in der Suche', [...S.suchwoerter('iPhone 15 128 GB blau')], ['iPhone', '15', '128GB']);

/* ---------- iPhone-Testfall ---------- */
const fall = {
  anzeigenId: '3585200000', titel: TITEL, beschreibung: 'Originalverpackt, nie geöffnet.', bilder: ['a', 'b', 'c'],
  abzeichen: [], versandMoeglich: true, nurAbholung: false, sicherBezahlen: true, preisCent: 100000, preisTyp: 'festpreis',
  verkaeufer: { id: '9', name: 'Privat', aktivSeit: '2026-11-08', gewerblich: false, impressum: false, anzeigenOnline: 1, bewertungen: 0 },
};
const tr = (median, anzahl = 9) => ({ imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0, suchPreis: { median, anzahl, kategorie: '173' } });
const b = (ad = {}, v = {}, treffer = tr(139900)) => R.bewerte({ ...fall, ...ad, verkaeufer: { ...fall.verkaeufer, ...v } }, { jetzt, treffer });
const vor = b({}, {}, null);
console.log('iPhone vor der Suche :', zeige(vor));
const nach = b();
console.log('iPhone nach der Suche:', zeige(nach));
pruefe('iPhone: 71,5 % Neuware → −20', preisPunkte(nach), 20);
pruefe('iPhone: rot (höchstens 35)', [nach.ampel, nach.vertrauen <= 35], ['rot', true]);

// Neuware-Stufen
const stufe = (anteil, ad = {}) => preisPunkte(b({ preisCent: Math.round(139900 * anteil), ...ad }, { aktivSeit: '2015-01-01' }));
pruefe('Neuware 84 % → 10', stufe(0.84), 10);
pruefe('Neuware 86 % → 0', stufe(0.86), 0);
pruefe('Neuware 74 % → 20', stufe(0.74), 20);
pruefe('Neuware 59 % → 35', stufe(0.59), 35);
const gebraucht = { titel: 'Apple iPhone 18 Pro Max 256GB Burgunder', beschreibung: 'Gebraucht, ein paar Kratzer.' };
pruefe('Gebraucht 74 % → 0', stufe(0.74, gebraucht), 0);
pruefe('Gebraucht 69 % → 10', stufe(0.69, gebraucht), 10);
pruefe('Gebraucht 59 % → 20', stufe(0.59, gebraucht), 20);
pruefe('"wie neu" ist keine Neuware: 74 % → 0', stufe(0.74, { titel: 'Apple iPhone 18 Pro Max 256GB', beschreibung: 'Zustand wie neu.' }), 0);
pruefe('"ungeöffnet" ist Neuware: 74 % → 20', stufe(0.74, { titel: 'Apple iPhone 18 Pro Max 256GB', beschreibung: 'Ungeöffnet, mit Rechnung.' }), 20);

// Kombi: Konto jünger als 30 Tage ohne Abzeichen + Preisalarm ab der +20-Stufe
const kleinAlarm = b({ preisCent: Math.round(139900 * 0.8) });
console.log('junges Konto, 80 %   :', zeige(kleinAlarm));
// Seit 1.3.0 gibt der allgemeine Name keine Punkte und keinen Verstärker mehr
pruefe('junges Konto + kleiner Preisalarm (−10), Name "Privat": gelb', [preisPunkte(kleinAlarm), kleinAlarm.vertrauen, kleinAlarm.ampel], [10, 60, 'gelb']);
// Fehlalarm: neues Konto, versiegeltes Handy für 84 % → gelb mit Deckel 60
const handy84 = b({ preisCent: Math.round(139900 * 0.84) }, { name: 'Lena' });
console.log('neues Konto, 84 %    :', zeige(handy84));
pruefe('neues Konto, versiegelt 84 %: 60, gelb, kein Kombi-Deckel',
  [preisPunkte(handy84), handy84.vertrauen, handy84.ampel, [...handy84.gruende].some((g) => g.id === 'deckel-kombi')], [10, 60, 'gelb', false]);
// Auch unter 300 € (kein weiteres starkes Signal) deckelt erst der starke Preisalarm
const billig = (anteil) => b({ preisCent: Math.round(30000 * anteil) }, { name: 'Lena' }, tr(30000));
pruefe('unter 300 €, 80 %: gelb', [preisPunkte(billig(0.8)), billig(0.8).ampel], [10, 'gelb']);
pruefe('unter 300 €, 72 %: rot (35)', [preisPunkte(billig(0.72)), billig(0.72).vertrauen], [20, 35]);
const ohneAlarm = b({ preisCent: Math.round(139900 * 0.9) });
pruefe('junges Konto ohne Preisalarm: kein Kombi-Deckel', [...ohneAlarm.gruende].some((g) => g.id === 'deckel-kombi'), false);
const mitAbzeichen = b({ preisCent: Math.round(139900 * 0.8), abzeichen: ['Freundlich'] }, { bewertungen: 2 });
pruefe('junges Konto mit Abzeichen + kleiner Alarm: kein Kombi-Deckel', [...mitAbzeichen.gruende].some((g) => g.id === 'deckel-kombi'), false);

/* ---------- Fehlalarme ---------- */
const ehrlich = b({ preisCent: Math.round(139900 * 0.9), abzeichen: ['TOP Zufriedenheit', 'Freundlich'] },
  { name: 'Thomas', aktivSeit: '2014-05-01', anzeigenOnline: 6, bewertungen: 40 });
console.log('ehrlich, versiegelt 90 %:', zeige(ehrlich));
pruefe('altes Konto mit Abzeichen, versiegelt 90 %: grün', ehrlich.ampel, 'gruen');
const kratzer = b({ ...gebraucht, preisCent: Math.round(139900 * 0.72), abzeichen: ['TOP Zufriedenheit', 'Freundlich'] },
  { name: 'Thomas', aktivSeit: '2014-05-01', anzeigenOnline: 6, bewertungen: 40 });
console.log('gebraucht, Kratzer 72 %:', zeige(kratzer));
pruefe('gebrauchtes iPhone mit Kratzern, 72 %: grün', kratzer.ampel, 'gruen');

console.log(`${n - bad} / ${n} bestanden`);
process.exitCode = bad ? 1 : 0;
