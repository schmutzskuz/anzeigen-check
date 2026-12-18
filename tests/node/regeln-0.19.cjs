// 0.19.0: Tausch/Gesuch raus, Preisvergleich über ähnliches Foto, Kombi junges Konto + Herstellerfoto + Preis.
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const EXT = `${HILFE.WURZEL}/extension/`;
const ctx = { TextEncoder, URL };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(`${EXT}core/i18n.js`, 'utf8'), ctx);
vm.runInContext(`AnzeigenCheck.i18n.setze('de', ${fs.readFileSync(`${EXT}_locales/de/messages.json`, 'utf8')});`, ctx);
for (const f of ['selectors.js', 'parser.js', 'hash-image.js', 'hash-text.js', 'suche.js', 'verkaeufer.js', 'rules.js']) vm.runInContext(fs.readFileSync(`${EXT}core/${f}`, 'utf8'), ctx);
const { rules: R, suche: S } = ctx.AnzeigenCheck;

let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => { n++; if (JSON.stringify(ist) !== JSON.stringify(soll)) { bad++; console.log('FEHLER', JSON.stringify(name), 'ist', JSON.stringify(ist), 'soll', JSON.stringify(soll)); } };
const jetzt = new Date(2026, 10, 28, 16, 0);
const zeige = (r) => `${r.vertrauen}/100 ${r.ampel}: ` + [...r.gruende].map((g) => `${g.punkte > 0 ? '-' : '+'}${Math.abs(g.punkte)} ${g.id}`).join(', ');
const ids = (r) => [...r.gruende].map((g) => g.id).sort().join();
const erg = (id, titel, preis, uid = id) => ({ adId: String(id), titel, preis, verkaeuferId: String(uid) });

/* ---------- 11. Tausch und Gesuche ---------- */
const TITEL = 'Switch 2 Zelda ocarina of time';
const eigen = { anzeigenId: '3590000200', titel: TITEL, verkaeufer: { id: '777' } };
const liste = [
  erg(1, 'Switch 2 Zelda Ocarina of Time', '480 €'), erg(2, 'Nintendo Switch 2 Zelda Ocarina of Time', '500 €'),
  erg(3, 'Switch 2 Zelda Ocarina of Time Konsole', '470 €'), erg(4, 'Switch 2 + Zelda Ocarina of Time', '490 €'),
  erg(5, 'Switch 2 Zelda Ocarina of Time', '520 €'),
  erg(6, 'Tausche Switch 2 Zelda Ocarina of Time gegen PS5', '100 €'), erg(7, 'Switch 2 Zelda Ocarina of Time Tausch gegen Xbox', '50 €'),
  erg(8, 'Suche Switch 2 Zelda Ocarina of Time', '300 €'), erg(9, 'Gesuch: Switch 2 Zelda Ocarina of Time', '250 €'),
  erg(10, 'Switch 2 Zelda Ocarina of Time – Tauschangebot', '200 €'),
];
const v = S.preisVergleich(eigen, liste);
pruefe('Tausch und Gesuche ausgeschlossen', [v.median, v.anzahl], [49000, 5]);
for (const t of ['Tausche Switch 2', 'Switch 2 Tausch gegen PS5', 'Switch 2 gegen PS5', 'Suche Switch 2', 'Gesuch Switch 2', 'Switch 2 Tauschangebot'])
  pruefe('unvergleichbar: ' + t, S.istUnvergleichbar(t, 'Switch 2 Konsole'), true);

/* ---------- Fehlalarm: normale Switch 2 nicht mit Edition vergleichen ---------- */
const normal = { anzeigenId: '3590000300', titel: 'Nintendo Switch 2 Konsole', verkaeufer: { id: '888' } };
const gemischt = [
  erg(21, 'Nintendo Switch 2 Konsole', '460 €'), erg(22, 'Nintendo Switch 2 Konsole neu', '470 €'), erg(23, 'Nintendo Switch 2 Konsole OVP', '455 €'),
  erg(24, 'Nintendo Switch 2 Konsole', '480 €'), erg(25, 'Nintendo Switch 2 Konsole schwarz', '465 €'),
  erg(26, 'Nintendo Switch 2 Konsole Zelda Edition', '625 €'), erg(27, 'Nintendo Switch 2 Zelda Edition Konsole', '640 €'),
  erg(28, 'Nintendo Switch 2 Konsole Mario Kart Bundle', '540 €'), erg(29, 'Nintendo Switch 2 Konsole Limited Edition', '650 €'),
];
const vn = S.preisVergleich(normal, gemischt);
pruefe('normale Switch 2: Editionen und Bundles nicht im Median', [vn.median, vn.anzahl], [46500, 5]);
pruefe('gleiche Edition bleibt vergleichbar', S.gleichesProdukt('Nintendo Switch 2 Zelda 40th Anniversary', 'Nintendo Switch 2 Zelda 40th Anniversary Edition'), true);
pruefe('PS5 Digital Edition bleibt', S.gleichesProdukt('Sony PS5 Digital Konsole', 'Sony PS5 Digital Edition Konsole'), true);
pruefe('andere Edition raus', S.gleichesProdukt('Sony PS5 Konsole', 'Sony PS5 Konsole Spider-Man Edition'), false);
const normalAd = {
  anzeigenId: '3590000300', titel: 'Nintendo Switch 2 Konsole', beschreibung: 'Gebraucht, funktioniert.', bilder: ['a', 'b', 'c'],
  abzeichen: ['Freundlich', 'Zuverlässig'], versandMoeglich: true, sicherBezahlen: true, preisCent: 45000, preisTyp: 'festpreis',
  verkaeufer: { id: '888', name: 'Jonas', aktivSeit: '2018-01-01', gewerblich: false, impressum: false, anzeigenOnline: 6, bewertungen: 10 },
};
const zelda = (id, uid) => ({ adId: String(id), sameSeller: false, distance: 2, sellerRef: uid, photos: ['ffff0000ffff0000'], quelle: 'db', priceCents: 62500 });
const rNormal = R.bewerte(normalAd, { jetzt, treffer: { imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0, suchPreis: { ...vn, kategorie: '279' } } });
console.log('normale Switch 2, 450 €            :', zeige(rNormal));
pruefe('normale Switch 2 für 450 €: grün, kein Preisalarm', [rNormal.ampel, ids(rNormal).includes('preis-auffaellig')], ['gruen', false]);
// Selbst wenn die Zelda-Edition mit anderem Foto in der Datenbank steht: keine Foto-Gruppe
pruefe('Zelda-Edition mit anderem Foto zählt nicht', R.bewerte(normalAd, { jetzt, treffer: { imageMatches: [], textMatches: [], priceMedian: 62500, priceCount: 3 } }).preisBasis, null);

/* ---------- 12. Preisvergleich über ähnliches Foto ---------- */
const H = 'abcdef0123456789';
const fotoDb = (id, ref, cent) => ({ adId: String(id), sameSeller: false, distance: 1, sellerRef: ref, photos: [H], quelle: 'db', priceCents: cent });
const fotoSuche = (id, ref, preis, titel = 'Switch 2 Zelda Edition') => ({ adId: String(id), sameSeller: false, distance: 0, sellerRef: ref, photos: [H], quelle: 'suche', titel, preisCent: ctx.AnzeigenCheck.parser.euroTextZuCent(preis) });
const fallD = {
  anzeigenId: '3590000200', titel: TITEL, beschreibung: 'Verkaufe hier die Konsole, wurde kaum genutzt.', bilder: ['a'], abzeichen: [],
  versandMoeglich: true, nurAbholung: false, sicherBezahlen: false, preisCent: 39000, preisTyp: 'festpreis', kategorie: ['Konsolen'], kategorieId: 279,
};
const verkD = { id: '777', name: 'ChrisS97', aktivSeit: '2026-10-29', gewerblich: false, impressum: false, anzeigenOnline: 2, bewertungen: 0 };
const d = (treffer, opt = {}, ad = {}, vk = {}) => R.bewerte({ ...fallD, ...ad, verkaeufer: { ...verkD, ...vk } }, { jetzt, produktbild: true, treffer, ...opt });
const titelMedian = { suchPreis: { median: 49000, anzahl: 9, kategorie: '279' } };
const gleicheFotos = [fotoDb(41, 1, 62500), fotoDb(42, 2, 59900), fotoSuche(43, 1, '649 €'), fotoSuche(44, 2, '620 € VB')];
const basisTreffer = (bilder) => ({ imageMatches: bilder, textMatches: [], priceMedian: null, priceCount: 0, ...titelMedian });

const bisher = d(basisTreffer([]));
console.log('Testfall 4 bisher (Titel 490 €)    :', zeige(bisher));
const D = d(basisTreffer(gleicheFotos));
console.log('Testfall 4 mit ähnlichem Foto       :', zeige(D));
pruefe('Testfall 4: rot', [D.vertrauen <= 35, D.ampel], [true, 'rot']);
pruefe('Basis: ähnliches Foto', D.preisBasis, { art: 'foto', median: 62250, anzahl: 4 });
const preisText = [...D.gruende].find((g) => g.id === 'preis-auffaellig').text.replace(/\u00a0/g, ' ');
pruefe('Text nennt die Basis', preisText, 'Preis deutlich unter Anzeigen mit ähnlichem Foto (Median 622,50 € aus 4 Anzeigen)');
pruefe('2 Foto-Preise reichen nicht: Titel-Median', d(basisTreffer(gleicheFotos.slice(0, 2))).preisBasis.art, 'suche');
pruefe('Foto-Gruppe ohne Preise: Titel-Median', d(basisTreffer(gleicheFotos.map((x) => ({ ...x, priceCents: null, preisCent: null })))).preisBasis.art, 'suche');
pruefe('Foto-Gruppe: eigener Verkäufer zählt nicht', d(basisTreffer([...gleicheFotos.slice(0, 2), { ...fotoDb(45, 3, 60000), sameSeller: true }])).preisBasis.art, 'suche');
pruefe('Foto-Gruppe: Tausch zählt nicht', d(basisTreffer([...gleicheFotos.slice(0, 2), fotoSuche(46, 4, '100 €', 'Tausche Switch 2 Zelda')])).preisBasis.art, 'suche');
pruefe('Foto-Gruppe: Doppelte nur einmal', d(basisTreffer([...gleicheFotos.slice(0, 2), fotoDb(41, 1, 62500)])).preisBasis.art, 'suche');
pruefe('Foto-Gruppe auch ohne Suche (nur Datenbank)', d({ imageMatches: [fotoDb(41, 1, 62500), fotoDb(42, 2, 59900), fotoDb(47, 3, 63000)], textMatches: [], priceMedian: null, priceCount: 0 }).preisBasis, { art: 'foto', median: 62500, anzahl: 3 });
pruefe('Titel-Basis angegeben', d(basisTreffer([])).preisBasis, { art: 'suche', median: 49000, anzahl: 9 });

/* ---------- 13. Kombi: junges Konto + Herstellerfoto + Preisalarm ---------- */
const kombi = (opt, ad, vk) => ids(d(basisTreffer(gleicheFotos), opt, ad, vk)).includes('deckel-kombi');
pruefe('alle drei: Deckel', kombi(), true);
pruefe('ohne Produktbild: kein Deckel', kombi({ produktbild: false }), false);
pruefe('mit Abzeichen: kein Deckel', kombi({}, { abzeichen: ['Freundlich'] }), false);
pruefe('altes Konto: kein Deckel', kombi({}, {}, { aktivSeit: '2020-01-01' }), false);
pruefe('ohne Preisalarm (600 €): kein Deckel', kombi({}, { preisCent: 60000 }), false);
// Zwei Signale statt drei reichen nicht
const zwei = d(basisTreffer([]));
pruefe('Testfall 4 ohne Foto-Gruppe: gelb', zwei.ampel, 'gelb');

/* ---------- Fehlalarm: ehrlicher Verkäufer mit Produktfoto und normalem Preis ---------- */
const ehrlich = d(basisTreffer(gleicheFotos), {}, { preisCent: 59000 });
console.log('ähnliches Foto, normaler Preis      :', zeige(ehrlich));
pruefe('junges Konto, Produktfoto, normaler Preis: kein Preisalarm, nicht rot', [ids(ehrlich).includes('preis-auffaellig'), ehrlich.ampel !== 'rot'], [false, true]);

vm.runInContext(`AnzeigenCheck.i18n.setze('en', ${fs.readFileSync(`${EXT}_locales/en/messages.json`, 'utf8')});`, ctx);
pruefe('englisch', [...d(basisTreffer(gleicheFotos)).gruende].find((g) => g.id === 'preis-auffaellig').text.replace(/\u00a0/g, ' '),
  'Price well below listings with a similar photo (median €622.50 from 4 listings)');
console.log(n - bad, '/', n, 'bestanden');
process.exitCode = bad ? 1 : 0;
