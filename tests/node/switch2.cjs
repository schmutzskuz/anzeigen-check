// Testfall Switch 2 Bundle: Preisvergleich über Kernwörter, gehacktes Konto über neue Anzeigen,
// allgemeiner Verkäufername, Wegfall der Boni beim Preisalarm – und Fehlalarme.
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
const pruefe = (name, ist, soll) => { n++; if (JSON.stringify(ist) !== JSON.stringify(soll)) { bad++; console.log('FEHLER', JSON.stringify(name), 'ist', JSON.stringify(ist), 'soll', JSON.stringify(soll)); } };
const jetzt = new Date(2026, 10, 28, 16, 0);
const T = 24 * 60 * 60 * 1000;
const zeige = (r) => `${r.vertrauen}/100 ${r.ampel}: ` + [...r.gruende].map((g) => `${g.punkte > 0 ? '-' : '+'}${Math.abs(g.punkte)} ${g.id}`).join(', ');
const ids = (r) => [...r.gruende].map((g) => g.id).sort().join();

/* ---------- Suche: Kernwörter, Bundle ---------- */
const TITEL = 'Nintendo Switch 2 Zelda 40th Anniversary + Ocarina of Time';
pruefe('Bundle erkannt', S.istBundle(TITEL), true);
pruefe('Suchwörter nur vom Hauptartikel', [...S.suchwoerter(TITEL)], ['Nintendo', 'Switch', '2', 'Zelda', '40th', 'Anniversary']);
for (const t of ['iPhone 13 mit Hülle', 'Canon EOS 250D inkl. Objektiv', 'PS5 + 2 Controller', 'Fahrrad mit Korb'])
  pruefe(`Bundle: ${t}`, S.istBundle(t), true);
for (const t of ['iPhone 13 mit OVP und Rechnung', 'PS5 inkl. Versand', 'Nintendo Switch, Zelda Tears of the Kingdom', 'Mit Liebe gestrickt Schal', 'Lego 42143 + OVP', 'Sofa mit Verpackung'])
  pruefe(`kein Bundle: ${t}`, S.istBundle(t), false);
pruefe('ohne Bundle unverändert', [...S.suchwoerter('Nintendo Switch, Zelda Tears of the Kingdom')], ['Nintendo', 'Switch', 'Zelda', 'Tears', 'Kingdom']);

const gleich = (a, b) => S.gleichesProdukt(a, b);
pruefe('Konsole allein vergleichbar', gleich(TITEL, 'Nintendo Switch 2 – Zelda 40th Anniversary Edition'), true);
pruefe('andere Reihenfolge', gleich(TITEL, 'Zelda 40th Anniversary Nintendo Switch 2 Konsole neu OVP'), true);
pruefe('mit Zusatz hinter "+" vergleichbar', gleich(TITEL, 'Nintendo Switch 2 Zelda 40th Anniversary + 3 Spiele'), true);
pruefe('ohne "2" nicht', gleich(TITEL, 'Nintendo Switch Zelda 40th Anniversary'), false);
pruefe('Kernwort fehlt', gleich(TITEL, 'Nintendo Switch 2 Mario Kart Bundle'), false);
pruefe('iPhone 13 ≠ iPhone 13 Pro', gleich('Apple iPhone 13 128GB', 'Apple iPhone 13 Pro 128GB'), false);
pruefe('Switch ≠ Switch 2', gleich('Nintendo Switch Konsole', 'Nintendo Switch 2 Konsole'), false);
pruefe('PS5 ≠ PS5 Digital', gleich('Sony PS5 Konsole', 'Sony PS5 Digital Konsole'), false);
pruefe('Speichergröße stört nicht', gleich('Apple iPhone 13 grün', 'Apple iPhone 13 grün 256 GB'), true);
pruefe('ein Kernwort reicht nicht', gleich('Fahrrad', 'Fahrrad 28 Zoll'), false);

const erg = (id, titel, preis, uid = id) => ({ adId: String(id), titel, preis, verkaeuferId: String(uid) });
const anzeige = { anzeigenId: '3590000000', titel: TITEL, verkaeufer: { id: '999' } };
const ergebnisse = [
  erg(1, 'Nintendo Switch 2 Zelda 40th Anniversary Edition', '620 €'),
  erg(2, 'Nintendo Switch 2 – Zelda 40th Anniversary', '649 € VB'),
  erg(3, 'Switch 2 Zelda 40th Anniversary Nintendo neu OVP', '600 €'),
  erg(4, 'Nintendo Switch 2 Zelda 40th Anniversary Konsole', '630 €'),
  erg(5, 'Nintendo Switch 2 Zelda 40th Anniversary neu', '690 €'),
  erg(11, 'Nintendo Switch 2 Zelda 40th Anniversary + Pro Controller', '690 €'),
  erg(6, 'Tasche für Nintendo Switch 2 Zelda 40th Anniversary', '25 €'),
  erg(7, 'Suche Nintendo Switch 2 Zelda 40th Anniversary', '500 €'),
  erg(8, 'Nintendo Switch 2 Zelda 40th Anniversary defekt', '200 €'),
  erg(9, 'Nintendo Switch Zelda 40th Anniversary', '280 €'),
  erg(10, 'Nintendo Switch 2 Zelda 40th Anniversary', '645 €', 999),
];
const vergleich = S.preisVergleich(anzeige, ergebnisse);
pruefe('Median aus 5 Angeboten', [vergleich.median, vergleich.anzahl], [63000, 5]);

/* ---------- Bewertung ---------- */
const anz = (preisEuro, tageAlt, id) => ({ adId: id, preisCent: preisEuro * 100, datum: jetzt.getTime() - tageAlt * T, neuware: false });
const liste = (anzeigen, x = {}) => ({ zeit: jetzt.getTime(), anzeigen, unvollstaendig: false, privat: true, ...x });
const fall = {
  anzeigenId: '3590000000', titel: TITEL, beschreibung: 'Verkaufe meine Switch 2, kaum benutzt.', bilder: ['a', 'b', 'c'],
  abzeichen: ['TOP Zufriedenheit', 'Freundlich'], versandMoeglich: true, nurAbholung: false, sicherBezahlen: true,
  preisCent: 35000, preisTyp: 'festpreis',
};
const verk = { id: '999', name: 'privater Anbieter', aktivSeit: '2012-05-01', gewerblich: false, impressum: false, anzeigenOnline: 2, bewertungen: 3 };
const b = (ad = {}, v = {}, treffer = null) => R.bewerte({ ...fall, ...ad, verkaeufer: { ...verk, ...v } }, { jetzt, treffer });
const tr = (x = {}) => ({ imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0, ...x });
const neueListe = liste([anz(350, 0, '3590000000'), anz(120, 1, '3589990000')]);

const vor = b();
console.log('Testfall vor Suche und Liste :', zeige(vor));
pruefe('vorher: Name, Warnsignal', [ids(vor), vor.warnsignal], ['abholung-sicher-bezahlen,allgemeiner-name,etablierter-verkaeufer', true]);
const nurPreis = b({}, {}, tr({ suchPreis: vergleich }));
console.log('nur nach der Suche          :', zeige(nurPreis));
const nurListe = b({}, {}, tr({ verkaeuferListe: neueListe }));
console.log('nur nach der Verkäuferliste :', zeige(nurListe));
// Seit 1.3.0: Name allein macht aus "alle Anzeigen neu" kein gehacktes Konto mehr (Gelegenheitsverkäufer)
pruefe('nur Liste: Name allein → kein gehacktes Konto', [ids(nurListe), nurListe.vertrauen], ['abholung-sicher-bezahlen,allgemeiner-name,etablierter-verkaeufer', 100]);
const nach = b({}, {}, tr({ suchPreis: vergleich, verkaeuferListe: neueListe }));
console.log('nach Suche und Liste        :', zeige(nach));
pruefe('Borkum-Testfall: rot', [nach.vertrauen, nach.ampel], [35, 'rot']);
pruefe('Testfall: Gründe', ids(nach), 'allgemeiner-name,deckel-kombi,gehacktes-konto,preis-auffaellig');
pruefe('Text Kombi-Deckel', [...nach.gruende].find((x) => x.id === 'deckel-kombi').text, 'Mehrere starke Warnsignale zusammen – Score höchstens 35.');
pruefe('Kombi-Deckel ist Info (0 Punkte)', [...nach.gruende].find((x) => x.id === 'deckel-kombi').punkte, 0);
pruefe('Testfall: kein Verstärker mehr', [...nach.gruende].filter((g) => g.id === 'allgemeiner-name-verstaerker').length, 0);
pruefe('Testfall: Name ohne Punkte', [...nach.gruende].find((g) => g.id === 'allgemeiner-name').punkte, 0);
pruefe('Testfall: gehackt nur einmal', [...nach.gruende].filter((g) => g.id === 'gehacktes-konto').length, 1);
const texte = Object.fromEntries([...nach.gruende].map((g) => [g.id, g.text.replace(/\u00a0/g, ' ')]));
pruefe('Text Bundle', texte['preis-auffaellig'], 'Preis deutlich unter vergleichbaren Angeboten (Median 630 €) – trotz zusätzlichem Zubehör');
pruefe('Text Name', texte['allgemeiner-name'], 'Allgemeiner Verkäufername „privater Anbieter“ – sagt allein wenig aus');
const listeFF = b({ beschreibung: 'Verkaufe meine Switch 2. Zahlung per PayPal Freunde und Familie.' }, {}, tr({ verkaeuferListe: neueListe }));
pruefe('Text gehackt über Liste (mit F&F)', [...listeFF.gruende].find((x) => x.id === 'gehacktes-konto').text, 'Mögliches gehacktes Konto: älter als 2 Jahre, aber alle 2 aktiven Anzeigen in den letzten 3 Tagen eingestellt.');
pruefe('ohne Abzeichen: rot', b({ abzeichen: [] }, { bewertungen: 0 }, tr({ suchPreis: vergleich, verkaeuferListe: neueListe })).ampel, 'rot');
pruefe('Preistext ohne Bundle', [...b({ titel: 'Nintendo Switch 2 Zelda 40th Anniversary' }, {}, tr({ suchPreis: vergleich })).gruende].find((g) => g.id === 'preis-auffaellig').text.replace(/\u00a0/g, ' '),
  'Preis deutlich unter vergleichbaren Angeboten (Median 630 €)');

// Preisalarm streicht beide Boni
const preisOhneName = b({}, { name: 'Peter Schmidt' }, tr({ suchPreis: vergleich }));
pruefe('Preisalarm: keine Boni', ids(preisOhneName), 'deckel-kombi,gehacktes-konto,preis-auffaellig');
pruefe('ohne Preisalarm: Boni bleiben', ids(b({}, { name: 'Peter Schmidt', anzeigenOnline: 8 })), 'abholung-sicher-bezahlen,etablierter-verkaeufer');

/* ---------- Allgemeine Namen ---------- */
for (const name of ['Privat', 'privat', 'Privater Anbieter', 'privater anbieter', 'Privatverkauf', 'Privat-Verkauf', 'Privatverkäufer', 'Privatperson', 'Privater Verkäufer',
  'Familie', 'Verkäufer', 'Verkäuferin', 'Anbieter', ' Privat ', '„Privat“'])
  pruefe(`allgemein: ${name}`, R.istAllgemeinerName(name), true);
for (const name of ['MK', 'M.K.', 'M. K.', 'm.k.', 'A', 'J.S', 'S.N', 'Peter', 'Familie Müller', 'Jo', 'Al', 'Privatier', 'Anna Privat', 'Verkäufer Max', 'Max M.', 'Kerstin', 'Li', 'Hans-Peter', 'Bernd K.', '', null, 'Ali', 'Eva'])
  pruefe(`kein allgemeiner Name: ${name}`, R.istAllgemeinerName(name), false);

/* ---------- Gehacktes Konto über neue Anzeigen ---------- */
// Gehackt über neue Anzeigen braucht ein zweites Signal: hier "Freunde und Familie"
// (seit 1.3.0 reicht der allgemeine Name dafür nicht mehr)
const FF = 'Verkaufe meine Switch 2. Zahlung per PayPal Freunde und Familie.';
const g = (l, v = {}, ad = {}) => ids(b({ beschreibung: FF, ...ad }, { name: 'Privat', ...v }, tr({ verkaeuferListe: l })));
const hatGehackt = (l, v, ad) => g(l, v, ad).includes('gehacktes-konto');
pruefe('2 neue (eine teuer): gehackt', hatGehackt(neueListe), true);
pruefe('5 neue: gehackt', hatGehackt(liste([anz(350, 0, '1'), anz(20, 0, '2'), anz(30, 1, '3'), anz(40, 2, '4'), anz(50, 2, '5')]), { anzeigenOnline: 5 }), true);
pruefe('Kellerräumung 6 neue: nicht', hatGehackt(liste([anz(350, 0, '1'), anz(20, 0, '2'), anz(30, 1, '3'), anz(40, 2, '4'), anz(50, 2, '5'), anz(15, 2, '6')]), { anzeigenOnline: 6 }), false);
pruefe('nur billige neue: nicht', hatGehackt(liste([anz(50, 0, '1'), anz(30, 1, '2')])), false);
pruefe('eine ältere Anzeige: nicht', hatGehackt(liste([anz(350, 0, '1'), anz(120, 1, '2'), anz(80, 40, '3')]), { anzeigenOnline: 3 }), false);
pruefe('nur 1 Anzeige: nicht', hatGehackt(liste([anz(350, 0, '1')]), { anzeigenOnline: 1 }), false);
pruefe('Konto 1 Jahr alt: nicht', hatGehackt(neueListe, { aktivSeit: '2025-06-01' }), false);
pruefe('"Anzeigen online" größer als Liste: nicht', hatGehackt(neueListe, { anzeigenOnline: 4 }), false);
pruefe('unvollständige Liste ohne Gesamtzahl: nicht', hatGehackt(liste(neueListe.anzeigen, { unvollstaendig: true }), { anzeigenOnline: null }), false);
pruefe('mit "Plötzlich viele" nicht doppelt', g(liste([anz(350, 0, '1'), anz(400, 0, '2'), anz(500, 1, '3')]), { anzeigenOnline: 3 }), 'allgemeiner-name,freunde-familie,verkaeufer-ploetzlich');
// Ohne zweites Signal keine Zeile
const echt = (l, v = {}, treffer = {}) => ids(b({}, { name: 'Peter Schmidt', ...v }, tr({ verkaeuferListe: l, ...treffer })));
pruefe('neue Anzeigen, echter Name, normaler Preis: keine Zeile', echt(neueListe, {}, { suchPreis: { median: 36000, anzahl: 7 } }), 'abholung-sicher-bezahlen,etablierter-verkaeufer');
pruefe('neue Anzeigen, echter Name, ohne Suche: keine Zeile', echt(neueListe), 'abholung-sicher-bezahlen,etablierter-verkaeufer');
pruefe('neue Anzeigen, Initialen: keine Zeile', echt(neueListe, { name: 'S.N' }), 'abholung-sicher-bezahlen,etablierter-verkaeufer');
pruefe('neue Anzeigen + Preisalarm, 4 online: gehackt', echt(liste([anz(350, 0, '1'), anz(120, 1, '2'), anz(30, 1, '3'), anz(30, 2, '4')]), { anzeigenOnline: 4 }, { suchPreis: vergleich }), 'deckel-kombi,gehacktes-konto,preis-auffaellig');

/* ---------- Kombi-Deckel ---------- */
const kombi = (ad, v, treffer) => { const r = b(ad, { name: 'Peter Schmidt', ...v }, treffer); return [r.vertrauen, ids(r).includes('deckel-kombi')]; };
const fremdFoto = { imageMatches: [{ adId: '3500000001', sameSeller: false, distance: 0, sellerRef: 1, photos: ['aaaaaaaaaaaaaaaa'] }] };
pruefe('Preisalarm allein (Bundle, 56 % → −35): kein Deckel', kombi({}, { anzeigenOnline: 8 }, tr({ suchPreis: vergleich })), [65, false]);
pruefe('fremdes Foto allein: kein Deckel', kombi({}, { anzeigenOnline: 8 }, tr(fremdFoto)), [65, false]);
pruefe('F&F allein: kein Kombi-Deckel', kombi({ beschreibung: 'Zahlung per Freunde und Familie.' }, { anzeigenOnline: 8 }, null)[1], false);
pruefe('Foto + Preis: 30', kombi({}, { anzeigenOnline: 8 }, tr({ ...fremdFoto, suchPreis: vergleich })), [30, true]);
pruefe('Foto + F&F: 35', kombi({ beschreibung: 'Zahlung per Freunde und Familie.' }, { anzeigenOnline: 8 }, tr(fremdFoto)), [35, true]);
pruefe('Preis + gehackt: 35', kombi({}, {}, tr({ suchPreis: vergleich })), [35, true]);
const tief = b({ beschreibung: 'Zahlung per Freunde und Familie. WhatsApp 0171 1234567, Vorkasse.' }, { name: 'Privat', aktivSeit: '2026-11-20' }, tr({ ...fremdFoto, suchPreis: vergleich }));
pruefe('schon tiefer als 35: bleibt tiefer', [tief.vertrauen < 35, ids(tief).includes('deckel-kombi')], [true, true]);
pruefe('Herstellerfoto + Preis: kein Deckel', kombi({}, { anzeigenOnline: 8 }, tr({ suchPreis: vergleich, imageMatches: [fremdFoto.imageMatches[0], { ...fremdFoto.imageMatches[0], adId: '3500000002', sellerRef: 2 }] }))[1], false);

/* ---------- Preisvergleich: Spiele und Zubehör "für" die Plattform ---------- */
const fuer = (t, eigen = TITEL) => S.istFuerPlattform(t, eigen);
pruefe('"Zelda für Switch 2" ist kein Konsolenangebot', fuer('Zelda 40th Anniversary für Nintendo Switch 2'), true);
pruefe('"for Switch 2"', fuer('Zelda 40th Anniversary Edition for Nintendo Switch 2'), true);
pruefe('"passend zu Switch 2"', fuer('Zelda 40th Anniversary Hülle passend zu Switch 2'), true);
pruefe('Konsole "ideal für Familien" bleibt', fuer('Nintendo Switch 2 Zelda 40th Anniversary ideal für Familien'), false);
pruefe('"zu verkaufen" bleibt', fuer('Nintendo Switch 2 Zelda 40th Anniversary zu verkaufen'), false);
pruefe('eigene Anzeige mit "für": kein Ausschluss', fuer('Zelda 40th Anniversary für Nintendo Switch 2', 'Zelda 40th Anniversary für Nintendo Switch 2'), false);
pruefe('Spiel: Konsole zählt nicht', fuer('Nintendo Switch 2 Zelda 40th Anniversary', 'Zelda 40th Anniversary für Nintendo Switch 2'), true);
const mitSpielen = [...ergebnisse, erg(11, 'Zelda 40th Anniversary Spiel für Nintendo Switch 2', '70 €'), erg(12, 'Zelda 40th Anniversary für Switch 2 neu', '65 €'), erg(13, 'Zelda 40th Anniversary for Nintendo Switch 2', '60 €')];
const v2 = S.preisVergleich(anzeige, mitSpielen);
pruefe('Spiele drücken den Median nicht', [v2.median, v2.anzahl], [63000, 5]);
// Ehrlicher Spieleverkäufer: Sein Spiel wird nicht mit Konsolen verglichen
const spiel = { anzeigenId: '3590000001', titel: 'Zelda 40th Anniversary für Nintendo Switch 2', verkaeufer: { id: '998' } };
const v3 = S.preisVergleich(spiel, [...mitSpielen, erg(14, 'Zelda 40th Anniversary für Switch 2 OVP', '68 €'), erg(15, 'Zelda 40th Anniversary für Nintendo Switch 2', '72 €')]);
pruefe('Spiel: Vergleich mit Spielen, kein Preisalarm bei 60 €', [v3.median < 10000, 6000 >= v3.median * 0.6], [true, true]);
const kellerSeite = HILFE.beispiel('verkaeufer1.html', 'die Prüfung an der echten Kellerräumung');
if (kellerSeite) {
  const beispiel = ctx.AnzeigenCheck.verkaeuferListe.lese(kellerSeite, jetzt.getTime());
  pruefe('echte Kellerräumung (11 neue): nicht', hatGehackt(beispiel, { anzeigenOnline: 11 }), false);
}

/* ---------- Fehlalarm: ehrlicher Verkäufer "Privat" ---------- */
const ehrlich = { titel: 'Nintendo Switch 2 Zelda 40th Anniversary', preisCent: 59000 };
const alteListe = liste([anz(590, 0, '3590000000'), anz(40, 30, '1'), anz(25, 90, '2'), anz(120, 200, '3')]);
const e1 = b(ehrlich, { name: 'Privat', anzeigenOnline: 4 }, tr({ suchPreis: vergleich, verkaeuferListe: alteListe }));
console.log('ehrlich "Privat"            :', zeige(e1));
pruefe('ehrlich "Privat": grün', [e1.ampel, ids(e1)], ['gruen', 'abholung-sicher-bezahlen,allgemeiner-name,etablierter-verkaeufer']);
const e2 = b(ehrlich, { name: 'Privat', anzeigenOnline: 4 }, null);
pruefe('ehrlich "Privat" vor der Suche: grün', e2.ampel, 'gruen');
const e3 = b({ ...ehrlich, abzeichen: [] }, { name: 'Privat', anzeigenOnline: 4, bewertungen: 0 }, tr({ suchPreis: vergleich, verkaeuferListe: alteListe }));
console.log('ehrlich "Privat" ohne Abz.  :', zeige(e3));
pruefe('ehrlich "Privat" ohne Abzeichen: grün', e3.ampel, 'gruen');
const e4 = b({ ...ehrlich, titel: 'Nintendo Switch 2 Zelda 40th Anniversary + Ocarina of Time', preisCent: 66000 }, { name: 'M.K.', anzeigenOnline: 4 }, tr({ suchPreis: vergleich, verkaeuferListe: alteListe }));
pruefe('ehrliches Bundle über dem Median: grün', [e4.ampel, ids(e4).includes('preis')], ['gruen', false]);
// Ehrlicher Gelegenheitsverkäufer mit echtem Namen und zwei neuen Anzeigen bleibt grün
const e5 = b(ehrlich, { name: 'Peter Schmidt' }, tr({ suchPreis: vergleich, verkaeuferListe: neueListe }));
console.log('Gelegenheitsverkäufer       :', zeige(e5));
pruefe('zwei neue Anzeigen, normaler Preis, echter Name: grün', e5.ampel, 'gruen');

/* ---------- 0.17.0: Testfälle A und B, Preisstufen, Zubehör, F&F ohne Boni ---------- */
const pr = (median) => ({ suchPreis: { median, anzahl: 7 } });
const A = b({}, { name: 'privater Anbieter' }, tr({ ...pr(63000), verkaeuferListe: neueListe }));
console.log('Testfall A                  :', zeige(A));
pruefe('A: rot', [A.vertrauen <= 35, A.ampel], [true, 'rot']);
const fallB = {
  titel: 'Nintendo Switch 2 - Zelda 40th Anniversary Edition', preisCent: 40000,
  beschreibung: 'Verkaufe meine Switch 2 Zelda Edition. Dazu gibt es einen Pro Controller und eine Tasche. Zahlung per PayPal Freunde und Familie.',
};
const vB = { name: 'Privater Nutzer', aktivSeit: '2022-03-01', anzeigenOnline: 1 };
const Bvor = b(fallB, vB, null);
const B = b(fallB, vB, tr(pr(62000)));
console.log('Testfall B vor der Suche    :', zeige(Bvor));
console.log('Testfall B                  :', zeige(B));
pruefe('B: rot', [B.vertrauen <= 35, B.ampel], [true, 'rot']);
pruefe('B: Preis mit Zubehör eine Stufe härter (65 % → −20)', [...B.gruende].find((g) => g.id === 'preis-auffaellig').punkte, 20);
pruefe('B: Kombi-Deckel aus Preis und F&F', ids(B).includes('deckel-kombi'), true);

// Stufen
const stufe = (anteil, ad = {}) => [...b({ titel: 'Nintendo Switch 2 Zelda 40th Anniversary', preisCent: Math.round(63000 * anteil), ...ad }, { name: 'Peter Schmidt', anzeigenOnline: 8 }, tr(pr(63000))).gruende]
  .find((g) => g.id === 'preis-auffaellig')?.punkte ?? 0;
pruefe('Stufen: 75 / 69 / 59 / 44 / 29 %', [stufe(0.75), stufe(0.69), stufe(0.59), stufe(0.44), stufe(0.29)], [0, 10, 20, 35, 0]); // 29 % ohne Kategorie: Vergleich unsicher
pruefe('Stufen mit Zubehör: 75 / 69 / 59 / 44 / 29 %', [0.75, 0.69, 0.59, 0.44, 0.29].map((a) => stufe(a, { beschreibung: 'Inklusive Pro Controller.' })), [0, 20, 35, 50, 0]); // 29 % ohne Kategorie: Vergleich unsicher
pruefe('−10-Stufe ist kein starkes Signal', ids(b({ titel: 'Nintendo Switch 2 Zelda 40th Anniversary', preisCent: 43000, beschreibung: 'Zahlung per Freunde und Familie.' }, { name: 'Peter Schmidt', anzeigenOnline: 8 }, tr(pr(63000)))).includes('deckel-kombi'), false);

// Zubehör erkennen
const z = (beschreibung, titel = 'Nintendo Switch 2') => R.hatZusatzZubehoer({ titel, beschreibung });
for (const t of ['Mit Pro Controller.', 'Dazu ein zweiter Controller', 'inkl. 2 Joy-Cons extra', 'Tasche und Schutzfolie dabei', 'Mario Kart Spiel liegt bei', 'Zwei Spiele dabei', 'Amiibo Link', 'mit Ladestation', 'Hülle gibt es dazu'])
  pruefe('Zubehör: ' + t, z(t), true);
for (const t of ['Ein Controller ist dabei.', 'Mit Joy-Cons und Dock.', 'Ohne Tasche.', 'Keine Spiele dabei.', 'Tasche ist nicht dabei', 'Ich spiele nicht mehr damit.', 'Da ich kaum noch spiele, muss sie weg.', 'Originalverpackung vorhanden', 'Hosentasche-Format, Taschenformat'])
  pruefe('kein Zubehör: ' + t, z(t), false);
pruefe('Zubehör aus Titel-Bundle', z('', 'Switch 2 + Mario Kart'), true);

// F&F: alle Boni weg
const ff = b({ beschreibung: 'Zahlung per Freunde und Familie.' }, { name: 'Peter Schmidt', gewerblich: true, impressum: true, anzeigenOnline: 8 });
pruefe('F&F: keine Boni', ids(ff), 'deckel-freunde-familie,freunde-familie');

// Gehackt über neue Anzeigen mit F&F als zweitem Signal
pruefe('neue Anzeigen + F&F: gehackt', ids(b({ beschreibung: 'Zahlung per Freunde und Familie.' }, { name: 'Peter Schmidt' }, tr({ verkaeuferListe: neueListe }))).includes('gehacktes-konto'), true);

/* ---------- Fehlalarme 0.17.0 ---------- */
const e68 = b({ titel: 'Nintendo Switch 2 Zelda 40th Anniversary', preisCent: Math.round(63000 * 0.68) }, { name: 'Peter Schmidt' }, tr({ ...pr(63000), verkaeuferListe: alteListe }));
console.log('ehrlich 68 %                :', zeige(e68));
pruefe('ehrlich 68 %, sonst nichts: grün', e68.ampel, 'gruen');
const e68b = b({ titel: 'Nintendo Switch 2 Zelda 40th Anniversary', preisCent: Math.round(63000 * 0.68), abzeichen: [] }, { name: 'Peter Schmidt', bewertungen: 0, anzeigenOnline: 1 }, tr(pr(63000)));
console.log('ehrlich 68 %, 1 Anz., ohne A:', zeige(e68b));
pruefe('ehrlich 68 %, 1 Anzeige, ohne Abzeichen: grün, kein gehacktes Konto', [e68b.ampel, ids(e68b).includes('gehackt')], ['gruen', false]);
const nurFF = b({ titel: 'Nintendo Switch 2 Zelda 40th Anniversary', preisCent: 62000, beschreibung: 'Zahlung per Freunde und Familie.' }, { name: 'Peter Schmidt', anzeigenOnline: 8 }, tr({ ...pr(63000), verkaeuferListe: alteListe }));
console.log('F&F allein                  :', zeige(nurFF));
pruefe('F&F allein: gelb', nurFF.ampel, 'gelb');
const privatNormal = b({ titel: 'Nintendo Switch 2 Zelda 40th Anniversary', preisCent: 60000 }, { name: 'Privat', anzeigenOnline: 4 }, tr({ ...pr(63000), verkaeuferListe: alteListe }));
pruefe('"Privat", normaler Preis, alte Anzeigen: grün', privatNormal.ampel, 'gruen');
const sn = b({ titel: 'Nintendo Switch 2 Zelda 40th Anniversary', preisCent: 60000 }, { name: 'S.N.', anzeigenOnline: 4 }, tr({ ...pr(63000), verkaeuferListe: neueListe }));
pruefe('"S.N.": kein Abzug, kein Warnsignal', [sn.gruende.some((g) => g.punkte > 0), b({}, { name: 'S.N.' }).warnsignal], [false, false]);

// Englisch
vm.runInContext(`AnzeigenCheck.i18n.setze('en', ${fs.readFileSync(`${EXT}_locales/en/messages.json`, 'utf8')});`, ctx);
const en = Object.fromEntries([...b({}, {}, tr({ suchPreis: vergleich, verkaeuferListe: neueListe })).gruende].map((x) => [x.id, x.text.replace(/\u00a0/g, ' ')]));
pruefe('englisch', [en['preis-auffaellig'], en['allgemeiner-name']], ['Price well below comparable offers (median €630) – despite additional accessories', 'Generic seller name “privater Anbieter” – says little on its own']);
console.log(n - bad, '/', n, 'bestanden');
process.exitCode = bad ? 1 : 0;
