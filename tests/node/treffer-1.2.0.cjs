// 1.2.0: Gegen-Anzeigen bei Foto-, Text- und Satz-Gründen (für den Link „andere Anzeige ansehen“ im
// Panel und für die Rückmeldung): Regeln liefern nur geprüfte Nummern, die Meldung trägt sie in
// snapshot.treffer, das Werkzeug zeigt sie mit Link.
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { pathToFileURL } = require('url');

let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => { n++; if (JSON.stringify(ist) !== JSON.stringify(soll)) { bad++; console.log('FEHLER', JSON.stringify(name), 'ist', JSON.stringify(ist), 'soll', JSON.stringify(soll)); } };

const ctx = { TextEncoder, URL, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(`${HILFE.WURZEL}/core/i18n.js`, 'utf8'), ctx);
vm.runInContext(`AnzeigenCheck.i18n.setze('de', ${fs.readFileSync(`${HILFE.WURZEL}/core/_locales/de/messages.json`, 'utf8')});`, ctx);
for (const f of ['selectors.js', 'parser.js', 'verkaeufer.js', 'hash-text.js', 'suche.js', 'rules.js', 'ablauf.js']) {
  vm.runInContext(fs.readFileSync(`${HILFE.WURZEL}/core/${f}`, 'utf8'), ctx);
}
const AC = ctx.AnzeigenCheck;

const jetzt = new Date('2026-12-01T12:00:00Z');
const anzeige = {
  anzeigenId: '3600000123', titel: 'Nintendo Switch 2 Konsole', preisCent: 30000, preisTyp: 'festpreis', eingestellt: '2026-11-30',
  beschreibung: 'Verkaufe meine Switch 2 in gutem Zustand mit allem Zubehör aus dem Karton.',
  bilder: ['a', 'b'], kategorie: ['Elektronik', 'Konsolen'], kategorieId: 279,
  verkaeufer: { id: '1', name: 'Max M.', gewerblich: false, impressum: false, aktivSeit: '2020-01-01', anzeigenOnline: 3, bewertungen: 5 },
  abzeichen: ['Freundlich', 'Zuverlässig'], versandMoeglich: true, nurAbholung: false, sicherBezahlen: true,
};
const bewerte = (treffer) => AC.rules.bewerte(anzeige, { jetzt, treffer: { textMatches: [], priceMedian: null, priceCount: 0, imageMatches: [], ...treffer } });
const grund = (e, id) => e.gruende.find((g) => g.id === id);

// ---------- Foto: fremder Verkäufer ----------
let e = bewerte({ imageMatches: [
  { adId: '3500000001', sameSeller: false, distance: 6, sellerRef: 1, photos: ['p1'] },
  { adId: '3500000001', sameSeller: false, distance: 2, sellerRef: 1, photos: ['p2'] },
] });
pruefe('Foto fremd: Gegen-Anzeige mit kleinstem Abstand, ohne Doppelte', grund(e, 'foto-fremder-verkaeufer')?.anzeigen, [{ adId: '3500000001', distanz: 2 }]);
pruefe('Foto fremd: Punkte unverändert', grund(e, 'foto-fremder-verkaeufer')?.punkte, AC.rules.PUNKTE.gleichesFoto);
e = bewerte({ imageMatches: [1, 2, 3, 4].map((i) => ({ adId: `350000000${i}`, sameSeller: false, distance: i, sellerRef: i, photos: [`p${i}`] })) });
pruefe('Foto fremd: höchstens 3 Gegen-Anzeigen', grund(e, 'foto-fremder-verkaeufer')?.anzeigen?.length, 3);
// Die eigene Anzeige und ungültige Nummern sind nie ein Link
e = bewerte({ imageMatches: [
  { adId: '3600000123', sameSeller: false, distance: 0, sellerRef: 1, photos: ['p2'] },
  { adId: 'javascript:alert(1)', sameSeller: false, distance: 0, sellerRef: 2, photos: ['p3'] },
  { adId: '12', sameSeller: false, distance: 0, sellerRef: 3, photos: ['p4'] },
  { adId: '3500000007', sameSeller: false, distance: 4, sellerRef: 4, photos: ['p1'] },
] });
pruefe('nur gültige fremde Nummern', grund(e, 'foto-fremder-verkaeufer')?.anzeigen, [{ adId: '3500000007', distanz: 4 }]);

// ---------- Foto: Original, Hersteller, selber Verkäufer ----------
e = bewerte({ imageMatches: [{ adId: '3700000009', sameSeller: false, distance: 1, sellerRef: 1, photos: ['p1'] }] });
pruefe('Original: Gegen-Anzeige (neuere Kopie)', grund(e, 'foto-original')?.anzeigen, [{ adId: '3700000009', distanz: 1 }]);
e = bewerte({ imageMatches: [
  { adId: '3500000011', sameSeller: false, distance: 0, sellerRef: 1, photos: ['p1'] },
  { adId: '3500000012', sameSeller: false, distance: 3, sellerRef: 2, photos: ['p1'] },
] });
pruefe('Herstellerfoto: beide Gegen-Anzeigen', grund(e, 'herstellerfoto')?.anzeigen, [{ adId: '3500000011', distanz: 0 }, { adId: '3500000012', distanz: 3 }]);
e = bewerte({ imageMatches: [{ adId: '3500000013', sameSeller: true, distance: 0, sellerRef: 9, photos: ['p1'] }] });
pruefe('selber Verkäufer (Hinweis): Gegen-Anzeige', [grund(e, 'foto-gleicher-verkaeufer')?.punkte, grund(e, 'foto-gleicher-verkaeufer')?.anzeigen], [0, [{ adId: '3500000013', distanz: 0 }]]);

// ---------- Text und Sätze: nur Nummern, kein Abstand ----------
e = bewerte({ textMatches: [{ adId: '3500000021', sameSeller: false, distance: 4 }] });
pruefe('Text fremd: nur Nummer', grund(e, 'text-fremder-verkaeufer')?.anzeigen, [{ adId: '3500000021' }]);
e = bewerte({ textMatches: [{ adId: '3500000022', sameSeller: true, distance: 1 }] });
pruefe('Text selber Verkäufer: nur Nummer', grund(e, 'text-gleicher-verkaeufer')?.anzeigen, [{ adId: '3500000022' }]);
e = bewerte({ satzTreffer: [{ hash: 'h1', sellers: 2, adIds: ['3500000031', '3500000032', 'x'], satz: 'ein ziemlich langer gleicher satz aus einer anderen anzeige' }] });
pruefe('Satz: Nummern der Gegen-Anzeigen, ungültige fallen weg', grund(e, 'textbaustein')?.anzeigen, [{ adId: '3500000031' }, { adId: '3500000032' }]);
e = bewerte({ satzTreffer: [{ hash: 'h1', sellers: 2, adIds: [], satz: 'ein ziemlich langer gleicher satz aus einer anderen anzeige' }] });
pruefe('Satz ohne bekannte Nummer: Grund ohne Link-Feld', ['anzeigen' in grund(e, 'textbaustein')], [false]);
pruefe('ohne Treffer kein Link-Feld', bewerte({}).gruende.some((g) => 'anzeigen' in g), false);

// ---------- Weitere Anzeigen des Verkäufers ----------
const liste = {
  anzeigen: [{ adId: '3600000123', fotoHash: 'aaaaaaaaaaaaaaaa', preisCent: 1000 }, { adId: '3600000124', fotoHash: 'bbbbbbbbbbbbbbbb', preisCent: 2000 }],
  fotoAbgleich: { status: 'fertig', verglichen: 2, treffer: [{ adId: '3500000041', sameSeller: false, distance: 0, sellerRef: 1, photos: ['bbbbbbbbbbbbbbbb'] }] },
  zeit: jetzt.getTime(),
};
e = bewerte({ verkaeuferListe: liste });
pruefe('Foto der weiteren Anzeige: Gegen-Anzeige, ohne Abstand', grund(e, 'foto-fremder-verkaeufer')?.anzeigen, [{ adId: '3500000041' }]);

// ---------- Rückmeldung ----------
const zustand = AC.ablauf.leererZustand(anzeige.anzeigenId);
zustand.daten = anzeige;
zustand.ergebnis = bewerte({
  imageMatches: [{ adId: '3500000001', sameSeller: false, distance: 5, sellerRef: 1, photos: ['p1'] }],
  textMatches: [{ adId: '3500000021', sameSeller: false, distance: 4 }],
});
const m = AC.ablauf.baueMeldung(zustand, { verdict: 'zu_streng' });
pruefe('Meldung: Gründe nur mit Kennung und Punkten', m.reasons.every((g) => Object.keys(g).sort().join() === 'id,punkte'), true);
pruefe('Meldung: Treffer-Details', m.snapshot.treffer, {
  fotos: [{ adId: '3500000001', distanz: 5, art: 'foto-fremder-verkaeufer' }],
  texte: [{ adId: '3500000021', art: 'text-fremder-verkaeufer' }],
});
pruefe('Meldung: Satz-Treffer als Text mit Art', AC.ablauf.baueMeldung({ ...zustand, ergebnis: bewerte({ satzTreffer: [{ hash: 'h', sellers: 1, adIds: ['3500000031'], satz: 'ein ziemlich langer gleicher satz aus einer anderen anzeige' }] }) }, { verdict: 'passt' }).snapshot.treffer,
  { fotos: [], texte: [{ adId: '3500000031', art: 'textbaustein' }] });
pruefe('Meldung ohne Treffer: null', AC.ablauf.baueMeldung({ ...zustand, ergebnis: bewerte({}) }, { verdict: 'passt' }).snapshot.treffer, null);
pruefe('Meldung: höchstens 10 je Liste', AC.ablauf.trefferDetails([{ id: 'foto-fremder-verkaeufer', anzeigen: Array.from({ length: 15 }, (_, i) => ({ adId: String(3500000100 + i), distanz: 1 })) }]).fotos.length, 10);
pruefe('Meldung: Treffer enthalten keine Adressen, Namen oder Texte', /https?:|<|@|Max|Switch/.test(JSON.stringify(m.snapshot.treffer)), false);

// ---------- Werkzeug ----------
(async () => {
  const W = await import(pathToFileURL(path.join(HILFE.WURZEL, 'tools', 'meldungen.mjs')).href);
  const zeilen = W.trefferZeilen(m.snapshot.treffer);
  pruefe('Werkzeug: Link und Art je Treffer', zeilen, [
    '  Foto-Treffer: https://www.kleinanzeigen.de/s-anzeige/3500000001 (Abstand 5, gleiches Foto, anderer Verkäufer)',
    '  Text-Treffer: https://www.kleinanzeigen.de/s-anzeige/3500000021 (fast gleicher Gesamttext)',
  ]);
  pruefe('Werkzeug: Satz-Treffer', W.trefferZeilen({ fotos: [], texte: [{ adId: '3500000031', art: 'textbaustein' }] }), ['  Text-Treffer: https://www.kleinanzeigen.de/s-anzeige/3500000031 (gleicher Satz (Textbaustein))']);
  pruefe('Werkzeug: ungültige Nummer wird nie zum Link', W.trefferZeilen({ fotos: [{ adId: 'javascript:alert(1)', distanz: 1, art: 'herstellerfoto' }, { adId: '3500000001', distanz: null, art: 'unbekannt<b>' }], texte: null }),
    ['  Foto-Treffer: https://www.kleinanzeigen.de/s-anzeige/3500000001 (Abstand ?, unbekannt<b>)']);
  pruefe('Werkzeug: alte Meldung ohne Treffer', [W.trefferZeilen(undefined), W.trefferZeilen(null), W.trefferZeilen({})], [[], [], []]);
  const text = W.uebersicht([{ id: 5, adId: '3600000123', verdict: 'zu_streng', score: 35, client: 'chrome', version: '1.2.0', reasons: m.reasons, comment: null, status: 'neu', updatedAt: jetzt.toISOString(), snapshot: m.snapshot }]);
  pruefe('Werkzeug: Übersicht zeigt die Gegen-Anzeigen', [text.includes('https://www.kleinanzeigen.de/s-anzeige/3500000001 (Abstand 5'), text.includes('3500000021 (fast gleicher Gesamttext)')], [true, true]);

  console.log(`${n - bad} / ${n} bestanden`);
  process.exitCode = bad ? 1 : 0;
})();
