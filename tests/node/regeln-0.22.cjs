// 0.22.0: Gerätetyp und Zielkategorie, Zubehör bei Geräten, Deckel 60, neues Konto mit Geräten, "ich"
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const EXT = `${HILFE.WURZEL}/extension/`;
const ctx = { TextEncoder, URL };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(`${EXT}core/i18n.js`, 'utf8'), ctx);
vm.runInContext(`AnzeigenCheck.i18n.setze('de', ${fs.readFileSync(`${EXT}_locales/de/messages.json`, 'utf8')});`, ctx);
for (const f of ['selectors.js', 'parser.js', 'hash-text.js', 'suche.js', 'verkaeufer.js', 'rules.js']) vm.runInContext(fs.readFileSync(`${EXT}core/${f}`, 'utf8'), ctx);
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
const T = 86400000;

/* ---------- Gerätetyp ---------- */
const typ = (titel, kat = null) => S.geraeteTyp(titel, kat);
const A = 'Nintendo Switch 2 Zelda 40th Anniversary Edition';
const B = 'Sony PlayStation 5 Slim Digital Edition 1TB';
const C = 'Xbox Series X + 2 originale Controller';
pruefe('A in Weitere Elektronik: Konsole', typ(A, 168), 'konsolen');
pruefe('B in Videospiele: Konsole (Slim, 1TB)', typ(B, 227), 'konsolen');
pruefe('C in Videospiele: Konsole (Series X)', typ(C, 227), 'konsolen');
for (const [titel, kat] of [['The Legend of Zelda Tears of the Kingdom Nintendo Switch', 227], ['FIFA 24 PS5', 227],
  ['PS5 Spiel FIFA 24', null], ['Hülle iPhone 13', null], ['Zelda für Switch 2', null], ['Nintendo Switch 2 Pro Controller', null],
  ['Gaming PC Tisch', null], ['Fahrrad 28 Zoll', null], ['Xbox Series X Controller', null], ['iPhone Ladekabel', null],
  ['Mario Kart World Nintendo Switch 2', 227]]) {
  pruefe(`kein Gerät: ${titel}`, typ(titel, kat), null);
}
pruefe('Spiel außerhalb Videospiele bleibt Konsole (bekannte Schwäche)', typ('Mario Kart World Nintendo Switch 2', 168), 'konsolen');
pruefe('iPhone', typ('Apple iPhone 13 128GB'), 'handy');
pruefe('Galaxy S24', typ('Samsung Galaxy S24 Ultra'), 'handy');
pruefe('iPad', typ('Apple iPad Air 5'), 'tablets');
pruefe('Galaxy Tab vor Handy', typ('Samsung Galaxy Tab S9'), 'tablets');
pruefe('Laptop mit RTX', typ('Gaming Laptop RTX 4060'), 'notebooks');
pruefe('Gaming PC', typ('Gaming PC RTX 4070 Ryzen 7'), 'pcs');
pruefe('Grafikkarte', typ('MSI RTX 4070 Ti Super'), 'grafikkarten');
pruefe('Konsole mit Zubehör hinter "+"', typ('PS5 Slim + 2 Controller + Spiele'), 'konsolen');

const ziel = (titel, kategorieId) => ({ ...S.zielKategorie({ titel, kategorieId }) });
pruefe('A: Suche in Konsolen', ziel(A, 168), { id: '279', geraet: 'konsolen', geaendert: true });
pruefe('B: Suche in Konsolen', ziel(B, 227), { id: '279', geraet: 'konsolen', geaendert: true });
pruefe('Konsole in Konsolen: unverändert', ziel(A, 279), { id: '279', geraet: 'konsolen', geaendert: false });
pruefe('Spiel in Videospiele: bleibt', ziel('FIFA 24 PS5', 227), { id: '227', geraet: null, geaendert: false });
pruefe('Fahrrad: eigene Kategorie', ziel('Fahrrad 28 Zoll', 217), { id: '217', geraet: null, geaendert: false });
pruefe('ohne Kategorie, kein Gerät', ziel('Fahrrad', null), { id: null, geraet: null, geaendert: false });

/* ---------- Suchwörter ---------- */
pruefe('C: Modellbuchstabe bleibt', [...S.suchwoerter(C)], ['Xbox', 'Series', 'X']);
pruefe('Xbox Series S', [...S.suchwoerter('Xbox Series S 512GB')], ['Xbox', 'Series', 'S', '512GB']);
pruefe('kleines "x" bleibt draußen', [...S.suchwoerter('Tisch 2 x Stuhl')], ['Tisch', '2', 'Stuhl']);
pruefe('erstes Wort als Buchstabe bleibt draußen', [...S.suchwoerter('A Gaming Stuhl')], ['Gaming', 'Stuhl']);

/* ---------- Zubehör bei Geräten ---------- */
const unv = (titel, eigen) => S.istUnvergleichbar(titel, eigen);
pruefe('A: "mit aufsteller" raus', unv('Nintendo Switch 2 40th Anniversary Edition Zelda mit aufsteller', A), true);
pruefe('A: Pro Controller raus', unv('Nintendo Switch 2 Pro Controller Zelda 40th Anniversary Edition', A), true);
pruefe('A: Controller raus', unv('Zelda Switch 2 Controller 40th Anniversary Nintendo', A), true);
pruefe('A: Konsole bleibt', unv('Nintendo Switch 2 The Legend Zelda 40th Anniversary Edition', A), false);
pruefe('C: "mit 2 Controllern" bleibt (eigener Titel nennt Controller)', unv('Xbox Series X mit 2 Controllern', C), false);
pruefe('C: Controller allein raus', unv('Xbox Series X Controller', C), true);
pruefe('C: Konsole bleibt', unv('Microsoft Xbox Series X 1TB', C), false);
pruefe('C: mit Spielen raus', unv('Xbox Series X + 5 Spiele', C), true);
pruefe('B: Ladestation raus', unv('PS5 Slim Digital Ladestation', B), true);
pruefe('kein Gerät: Regel greift nicht', unv('Fahrradkorb mit Halterung', 'Fahrrad 28 Zoll mit Korb'), false);

const erg = (id, titel, preis) => ({ adId: String(id), titel, preis, verkaeuferId: 'v' + id });
const pvA = S.preisVergleich({ anzeigenId: '3585053124', titel: A, verkaeufer: { id: 'x' } }, [
  erg(1, 'Nintendo Switch 2 The Legend Zelda 40th Anniversary Edition', '630 €'),
  erg(2, 'Nintendo Switch 2 40th Anniversary Edition Zelda mit aufsteller', '185 €'),
  erg(3, 'Nintendo Switch 2 Pro Controller Zelda 40th Anniversary Edition', '160 €'),
  erg(4, 'Zelda Switch 2 Controller 40th Anniversary Nintendo', '130 €'),
]);
pruefe('A: nur die Konsole im Preisvergleich', pvA.preise.map((p) => p.adId), ['1']);

/* ---------- Regeln ---------- */
const anz = (preisEuro, tageAlt, id, geraet = true) => ({ adId: id, preisCent: preisEuro * 100, datum: jetzt.getTime() - tageAlt * T, neuware: false, geraet });
const liste = (anzeigen) => ({ zeit: jetzt.getTime(), anzeigen, unvollstaendig: false, privat: true });
const tr = (x = {}) => ({ imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0, ...x });
const ids = (r) => [...r.gruende].map((g) => g.id).sort().join();
const zeige = (r) => `${r.vertrauen}/100 ${r.ampel}: ${[...r.gruende].map((g) => `${g.punkte > 0 ? '-' : '+'}${Math.abs(g.punkte)} ${g.id}`).join(', ')}`;
const basis = { bilder: ['a', 'b', 'c'], versandMoeglich: true, nurAbholung: false, sicherBezahlen: true, preisTyp: 'festpreis', beschreibung: 'Verkaufe hier.' };
const bewerte = (ad, treffer = null) => R.bewerte({ ...basis, ...ad }, { jetzt, treffer });

// C: Xbox 199 €, Konto seit 16.11.2026 ohne Abzeichen, B und C in der Liste
const verkBC = { id: '77', name: 'Max', aktivSeit: '2026-11-16', gewerblich: false, impressum: false, anzeigenOnline: 2, bewertungen: 0 };
const listeBC = liste([anz(340, 0, '3585129232'), anz(199, 0, '3585133505')]);
const fallC = { anzeigenId: '3585133505', titel: C, preisCent: 19900, abzeichen: [], verkaeufer: verkBC };
const cVor = bewerte(fallC);
console.log('C vorher            :', zeige(cVor));
pruefe('C ohne Suche und Liste: höchstens 60 (gelb)', [cVor.vertrauen, cVor.ampel, ids(cVor).includes('deckel-jung-teuer')], [60, 'gelb', true]);
const cListe = bewerte(fallC, tr({ verkaeuferListe: listeBC }));
console.log('C mit Liste         :', zeige(cListe));
pruefe('C mit Liste: neues Konto mit Geräten, gelb', [cListe.ampel, ids(cListe).includes('neues-konto-geraete')], ['gelb', true]);
const cNach = bewerte(fallC, tr({ verkaeuferListe: listeBC, suchPreis: { median: 40000, anzahl: 8, kategorie: '279' } }));
console.log('C nach Suche        :', zeige(cNach));
pruefe('C nach Suche: rot (höchstens 35)', [cNach.vertrauen <= 35, cNach.ampel], [true, 'rot']);
pruefe('C: Text neue Regel', [...cNach.gruende].find((g) => g.id === 'neues-konto-geraete').text.replace(/\u00a0/g, ' '),
  'Neues Konto mit mehreren teuren Geräten (2 Anzeigen über 150 €).');

// B: PS5 340 €, gleicher Verkäufer
const fallB = { anzeigenId: '3585129232', titel: B, preisCent: 34000, abzeichen: [], verkaeufer: verkBC };
const bVor = bewerte(fallB);
console.log('B vorher            :', zeige(bVor));
pruefe('B ohne Liste: gelb', bVor.ampel, 'gelb');
const bListe = bewerte(fallB, tr({ verkaeuferListe: listeBC }));
console.log('B mit Liste         :', zeige(bListe));
pruefe('B mit Liste: rot (junges Konto teuer + Geräte)', [bListe.vertrauen, bListe.ampel], [35, 'rot']);

// A: Zelda 300 €, Name "ich", Konto 2012, 3 Abzeichen, 2 Anzeigen online
const verkA = { id: '55', name: 'ich', aktivSeit: '2012-03-01', gewerblich: false, impressum: false, anzeigenOnline: 2, bewertungen: 5 };
const fallA = { anzeigenId: '3585053124', titel: A, preisCent: 30000, abzeichen: ['TOP Zufriedenheit', 'Freundlich', 'Zuverlässig'], verkaeufer: verkA };
const aVor = bewerte(fallA);
console.log('A vorher            :', zeige(aVor));
pruefe('A: "ich" ist allgemeiner Name und Warnsignal', [ids(aVor).includes('allgemeiner-name'), aVor.warnsignal], [true, true]);
const aNach = bewerte(fallA, tr({ suchPreis: { median: 62000, anzahl: 9, kategorie: '279' }, verkaeuferListe: liste([anz(300, 0, '3585053124'), anz(120, 1, '3585050000', false)]) }));
console.log('A nach Suche        :', zeige(aNach));
pruefe('A nach Suche: rot', [aNach.vertrauen, aNach.ampel], [35, 'rot']);
for (const name of ['Ich', 'ich ', 'Ichiro', 'Michi']) pruefe(`Name ${name}`, R.istAllgemeinerName ? R.istAllgemeinerName(name) : null, name.trim().toLowerCase() === 'ich');

/* ---------- Fehlalarme ---------- */
const fahrrad = bewerte({ anzeigenId: '3585000001', titel: 'Damen Fahrrad 28 Zoll Kalkhoff', preisCent: 20000, abzeichen: [],
  verkaeufer: { id: '1', name: 'Anna', aktivSeit: '2026-11-20', gewerblich: false, impressum: false, anzeigenOnline: 1, bewertungen: 0 } },
tr({ verkaeuferListe: liste([anz(200, 0, '3585000001', false)]) }));
console.log('Fahrrad, neues Konto:', zeige(fahrrad));
pruefe('Fahrrad 200 €, neues Konto: gelb, nicht rot', [fahrrad.ampel, fahrrad.vertrauen >= 41], ['gelb', true]);
pruefe('Fahrrad: keine Geräte-Regel', ids(fahrrad).includes('neues-konto-geraete'), false);
const fahrradBillig = bewerte({ anzeigenId: '3585000002', titel: 'Kinderfahrrad 16 Zoll', preisCent: 8000, abzeichen: [],
  verkaeufer: { id: '1', name: 'Anna', aktivSeit: '2026-11-20', gewerblich: false, impressum: false, anzeigenOnline: 1, bewertungen: 0 } });
pruefe('80 €: kein Deckel 60', ids(fahrradBillig).includes('deckel-jung-teuer'), false);

const haendler = bewerte({ anzeigenId: '3585000010', titel: 'PlayStation 5 Slim Digital 1TB neu', preisCent: 42900,
  abzeichen: ['TOP Zufriedenheit', 'Freundlich'],
  verkaeufer: { id: '2', name: 'Konsolenshop Müller', aktivSeit: '2019-04-01', gewerblich: true, impressum: true, anzeigenOnline: 24, bewertungen: 120 } },
tr({ verkaeuferListe: liste([anz(429, 0, '3585000010'), anz(449, 1, '3585000011'), anz(399, 2, '3585000012'), anz(529, 5, '3585000013'), anz(299, 9, '3585000014')]),
  suchPreis: { median: 43000, anzahl: 9, kategorie: '279' } }));
console.log('Händler mit Konsolen:', zeige(haendler));
pruefe('Händler mit Konsolen und Abzeichen: grün', haendler.ampel, 'gruen');
pruefe('Händler: keine Geräte-Regel', ids(haendler).includes('neues-konto-geraete'), false);

// Geräte-Regel: Grenzen
const verkNeu = { ...verkBC, aktivSeit: '2026-09-10' }; // 79 Tage
pruefe('Konto 79 Tage, 2 Geräte: Regel', ids(bewerte({ ...fallC, verkaeufer: verkNeu }, tr({ verkaeuferListe: listeBC }))).includes('neues-konto-geraete'), true);
pruefe('Konto 100 Tage: keine Regel', ids(bewerte({ ...fallC, verkaeufer: { ...verkBC, aktivSeit: '2026-08-20' } }, tr({ verkaeuferListe: listeBC }))).includes('neues-konto-geraete'), false);
pruefe('nur 1 Gerät über 150 €: keine Regel', ids(bewerte(fallC, tr({ verkaeuferListe: liste([anz(199, 0, '3585133505'), anz(120, 0, '3585129232')]) }))).includes('neues-konto-geraete'), false);
pruefe('Liste ohne die geöffnete Anzeige: zählt mit', ids(bewerte(fallC, tr({ verkaeuferListe: liste([anz(340, 0, '3585129232')]) }))).includes('neues-konto-geraete'), true);
pruefe('Liste ohne Gerät-Merkmal (alte Liste): keine Regel', ids(bewerte({ ...fallC, titel: 'Fahrrad' }, tr({ verkaeuferListe: liste([anz(340, 0, '1', false), anz(400, 0, '2', false)]) }))).includes('neues-konto-geraete'), false);

// Verkäuferliste: Merkmal "geraet" aus dem Titel
const html = '<div class="userprofile">'
  + '<article data-adid="3585129232"><a class="ellipsis" href="#">Sony PlayStation 5 Slim Digital Edition 1TB</a><p class="aditem-main--middle--price-shipping--price">340 €</p></article>'
  + '<article data-adid="3585133505"><a class="ellipsis" href="#">Xbox Series X + 2 originale Controller</a><p class="aditem-main--middle--price-shipping--price">199 €</p></article>'
  + '<article data-adid="3585133506"><a class="ellipsis" href="#">PS5 Controller DualSense</a><p class="aditem-main--middle--price-shipping--price">45 €</p></article></div>';
const gelesen = ctx.AnzeigenCheck.verkaeuferListe.lese(html, jetzt.getTime());
pruefe('Liste: Gerät erkannt', gelesen.anzeigen.map((a) => a.geraet), [true, true, false]);

// Kellerräumung: Spiele und Zubehör sind keine Geräte
const kh = '<div class="userprofile">' + [['1', 'Zelda Skyward Sword HD Nintendo Switch - wie neu'], ['2', 'Nintendo Switch OLED Dock weiß + Netzteil'], ['3', 'Nintendo Switch Joy-Con Paar Blau/Neongelb'], ['4', 'Nintendo Switch OLED Konsole weiß']]
  .map(([id, t]) => '<article data-adid="358500000' + id + '"><a class="ellipsis" href="#">' + t + '</a></article>').join('') + '</div>';
pruefe('Liste: Spiele, Dock, Joy-Con kein Gerät, Konsole schon', ctx.AnzeigenCheck.verkaeuferListe.lese(kh, jetzt.getTime()).anzeigen.map((a) => a.geraet), [false, false, false, true]);
console.log(`${n - bad} / ${n} bestanden`);
process.exitCode = bad ? 1 : 0;
