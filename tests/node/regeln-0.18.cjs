// 0.18.0: Suche in der Kategorie, Plausibilität des Preisvergleichs, Produktbild, junges Konto.
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const EXT = `${HILFE.WURZEL}/extension/`;
const ctx = { TextEncoder, URL };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(`${EXT}core/i18n.js`, 'utf8'), ctx);
vm.runInContext(`AnzeigenCheck.i18n.setze('de', ${fs.readFileSync(`${EXT}_locales/de/messages.json`, 'utf8')});`, ctx);
for (const f of ['selectors.js', 'parser.js', 'hash-image.js', 'hash-text.js', 'suche.js', 'verkaeufer.js', 'rules.js']) vm.runInContext(fs.readFileSync(`${EXT}core/${f}`, 'utf8'), ctx);
const { rules: R, selectors: SEL, bildHash: BH } = ctx.AnzeigenCheck;

let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => { n++; if (JSON.stringify(ist) !== JSON.stringify(soll)) { bad++; console.log('FEHLER', JSON.stringify(name), 'ist', JSON.stringify(ist), 'soll', JSON.stringify(soll)); } };
const jetzt = new Date(2026, 10, 28, 16, 0);
const zeige = (r) => `${r.vertrauen}/100 ${r.ampel}: ` + [...r.gruende].map((g) => `${g.punkte > 0 ? '-' : '+'}${Math.abs(g.punkte)} ${g.id}`).join(', ');
const ids = (r) => [...r.gruende].map((g) => g.id).sort().join();

/* ---------- 7. Such-URL mit Kategorie ---------- */
pruefe('URL mit Kategorie', SEL.suche.url('Switch 2 Zelda', '279'), 'https://www.kleinanzeigen.de/s-suchanfrage.html?categoryId=279&keywords=Switch%202%20Zelda');
pruefe('URL ohne Kategorie', SEL.suche.url('Switch 2 Zelda', null), 'https://www.kleinanzeigen.de/s-suchanfrage.html?keywords=Switch%202%20Zelda');
const bg = fs.readFileSync(`${HILFE.WURZEL}/core/dienst.js`, 'utf8');
pruefe('Hintergrund sucht mit Kategorie', /const kategorie = kategorieVon\(anzeige\)/.test(bg) && /holeSuchergebnisse\(woerter\.join\(' '\), kategorie\)/.test(bg), true);

/* ---------- Testfall C ---------- */
const fallC = {
  anzeigenId: '3590000100', titel: 'Switch 2 Zelda ocarina of time', beschreibung: 'Verkaufe hier die Konsole, wurde kaum genutzt. Versand möglich.',
  bilder: ['a'], abzeichen: [], versandMoeglich: true, nurAbholung: false, sicherBezahlen: false,
  preisCent: 39000, preisTyp: 'festpreis', kategorie: ['Konsolen'], kategorieId: 279,
};
const verkC = { id: '777', name: 'ChrisS97', aktivSeit: '2026-10-29', gewerblich: false, impressum: false, anzeigenOnline: 2, bewertungen: 0 };
const c = (ad = {}, v = {}, opt = {}) => R.bewerte({ ...fallC, ...ad, verkaeufer: { ...verkC, ...v } }, { jetzt, ...opt });
const preis = (median, kategorie = '279') => ({ imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0, suchPreis: { median, anzahl: 7, kategorie } });

const alt = c({}, {}, { treffer: preis(5500, null) });
console.log('C wie bisher (Spiel, Median 55 €) :', zeige(alt));
pruefe('C: Spiel-Median wird nicht gewertet, Hinweis', [ids(alt).includes('preis-unsicher'), ids(alt).includes('preis-auffaellig')], [true, false]);
const cVor = c({}, {}, { produktbild: true });
console.log('C vor der Suche, Produktbild      :', zeige(cVor));
pruefe('C vor der Suche: mindestens gelb', cVor.ampel !== 'gruen', true);
const cNach = c({}, {}, { produktbild: true, treffer: preis(63000) });
console.log('C nach der Suche in Konsolen      :', zeige(cNach));
pruefe('C nach der Suche: mindestens gelb', cNach.ampel !== 'gruen', true);
pruefe('C: Herstellerfoto-Regel', ids(cNach).includes('nur-herstellerfoto'), true);
const cStark = c({ preisCent: 35000 }, {}, { produktbild: true, treffer: preis(63000) });
console.log('C bei 350 € (56 %)                :', zeige(cStark));
pruefe('C bei 56 %: Kombi (Preis + junges Konto) rot', [cStark.ampel, ids(cStark).includes('deckel-kombi')], ['rot', true]);

/* ---------- 8. Plausibilität ---------- */
const plaus = (preisCent, median, kategorie) => {
  const r = R.bewerte({ ...fallC, preisCent, bilder: ['a', 'b', 'c'], verkaeufer: { ...verkC, aktivSeit: '2015-01-01' }, abzeichen: ['Freundlich'] }, { jetzt, treffer: preis(median, kategorie) });
  return [ids(r).includes('preis-unsicher'), [...r.gruende].find((g) => g.id === 'preis-auffaellig')?.punkte ?? 0];
};
pruefe('über dem 3-Fachen: unsicher', plaus(39000, 12000, '279'), [true, 0]);
pruefe('genau 3-fach: normal', plaus(36000, 12000, '279'), [false, 0]);
pruefe('unter einem Drittel, Suche ohne Kategorie: unsicher', plaus(20000, 63000, null), [true, 0]);
pruefe('unter einem Drittel, Suche in der Kategorie: zählt (−35)', plaus(20000, 63000, '279'), [false, 35]);
pruefe('normal: kein Hinweis', plaus(60000, 63000, '279'), [false, 0]);
pruefe('Datenbank-Median bleibt bei unsicherer Suche', (() => {
  const r = R.bewerte({ ...fallC, preisCent: 39000, verkaeufer: { ...verkC, aktivSeit: '2015-01-01' } }, { jetzt, treffer: { ...preis(5500, null), priceMedian: 63000, priceCount: 6 } });
  return [ids(r).includes('preis-unsicher'), [...r.gruende].find((g) => g.id === 'preis-auffaellig')?.punkte];
})(), [true, 10]);

/* ---------- 9. Produktbild-Erkennung (Pixel) ---------- */
const bild = (b, h, farbe) => {
  const p = new Uint8ClampedArray(b * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) { const [r, g, bl] = farbe(x, y); const i = (y * b + x) * 4; p[i] = r; p[i + 1] = g; p[i + 2] = bl; p[i + 3] = 255; }
  return p;
};
let saat = 7;
const zufall = () => { saat = (saat * 1103515245 + 12345) & 0x7fffffff; return saat / 0x7fffffff; };
const mitte = (x, y, b, h) => x > b * 0.2 && x < b * 0.8 && y > h * 0.15 && y < h * 0.85;
const produkt = bild(400, 300, (x, y) => (mitte(x, y, 400, 300) ? [30, 30, 30] : [255, 255, 255]));
const produktGrau = bild(400, 300, (x, y) => (mitte(x, y, 400, 300) ? [200, 20, 20] : [235 + (x % 3), 235, 236]));
const foto = bild(400, 300, () => [zufall() * 255, zufall() * 255, zufall() * 255]);
const raum = bild(400, 300, (x, y) => (y > 200 ? [120 + (x % 40), 80, 40] : [220, 210 - (x / 4), 190]));
pruefe('Produktbild weiß', BH.istProduktbildPixel(produkt, 400, 300), true);
pruefe('Produktbild hellgrau', BH.istProduktbildPixel(produktGrau, 400, 300), true);
pruefe('verrauschtes Foto', BH.istProduktbildPixel(foto, 400, 300), false);
pruefe('Wohnzimmer mit Boden und Wand', BH.istProduktbildPixel(raum, 400, 300), false);

/* ---------- 9./10. Regeln und Fehlalarme ---------- */
pruefe('Produktbild bei 2 Fotos: keine Regel', ids(c({ bilder: ['a', 'b'] }, {}, { produktbild: true })).includes('nur-herstellerfoto'), false);
pruefe('Produktbild unter 300 €: keine Regel', ids(c({ preisCent: 29000 }, {}, { produktbild: true })).includes('nur-herstellerfoto'), false);
pruefe('kein Produktbild: keine Regel', ids(c({}, {}, { produktbild: false })).includes('nur-herstellerfoto'), false);
pruefe('Text', [...c({}, {}, { produktbild: true }).gruende].find((g) => g.id === 'nur-herstellerfoto').text.replace(/\u00a0/g, ' '), 'Nur ein mögliches Herstellerfoto bei einem Artikel über 300 €');

const haendler = R.bewerte({ ...fallC, titel: 'Nintendo Switch 2 Konsole', abzeichen: ['TOP Zufriedenheit', 'Freundlich'], sicherBezahlen: true, preisCent: 46000,
  verkaeufer: { id: '5', name: 'Konsolenshop Müller', aktivSeit: '2019-05-01', gewerblich: true, impressum: true, anzeigenOnline: 40, bewertungen: 200 } }, { jetzt, produktbild: true, treffer: preis(47000) });
console.log('Händler mit Produktfoto           :', zeige(haendler));
pruefe('Händler mit Produktfoto und Abzeichen: grün', haendler.ampel, 'gruen');
const jungEhrlich = R.bewerte({ ...fallC, titel: 'Nintendo Switch 2 Konsole', bilder: ['a', 'b', 'c', 'd'], preisCent: 45000,
  verkaeufer: { ...verkC, aktivSeit: '2026-10-01', name: 'Chris' } }, { jetzt, produktbild: null, treffer: preis(47000) });
console.log('junges Konto, eigene Fotos        :', zeige(jungEhrlich));
pruefe('junges Konto mit eigenen Fotos, normaler Preis: grün', jungEhrlich.ampel, 'gruen');
pruefe('junges Konto, normaler Preis: kein Kombi-Deckel', ids(jungEhrlich).includes('deckel-kombi'), false);
const jungBillig = (v, ad = {}) => ids(R.bewerte({ ...fallC, preisCent: 35000, bilder: ['a', 'b', 'c'], ...ad, verkaeufer: { ...verkC, ...v } }, { jetzt, treffer: preis(63000) })).includes('deckel-kombi');
pruefe('junges Konto ohne Abzeichen + Preis −20: Deckel', jungBillig({}), true);
pruefe('Konto 4 Monate: kein Deckel', jungBillig({ aktivSeit: '2026-07-20' }), false);
pruefe('junges Konto mit Abzeichen: kein Deckel', jungBillig({ bewertungen: 0 }, { abzeichen: ['Freundlich'] }), false);
pruefe('junges Konto unter 300 €: kein Deckel', jungBillig({}, { preisCent: 29000 }), false);

vm.runInContext(`AnzeigenCheck.i18n.setze('en', ${fs.readFileSync(`${EXT}_locales/en/messages.json`, 'utf8')});`, ctx);
pruefe('englisch', [...c({}, {}, { treffer: preis(5500, null) }).gruende].find((g) => g.id === 'preis-unsicher').text, 'Comparison uncertain – other products found');
console.log(n - bad, '/', n, 'bestanden');
process.exitCode = bad ? 1 : 0;
