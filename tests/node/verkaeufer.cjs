// Weitere Anzeigen des Verkäufers: Parser, Neuware-Erkennung, Regeln und Fehlalarme.
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const EXT = `${HILFE.WURZEL}/extension/`;
const ctx = { TextEncoder, URL };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(`${EXT}core/i18n.js`, 'utf8'), ctx);
vm.runInContext(`AnzeigenCheck.i18n.setze('de', ${fs.readFileSync(`${EXT}_locales/de/messages.json`, 'utf8')});`, ctx);
for (const f of ['selectors.js', 'parser.js', 'verkaeufer.js', 'rules.js']) vm.runInContext(fs.readFileSync(`${EXT}core/${f}`, 'utf8'), ctx);
const { rules: R, verkaeuferListe: V } = ctx.AnzeigenCheck;

let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => { n++; if (JSON.stringify(ist) !== JSON.stringify(soll)) { bad++; console.log('FEHLER', JSON.stringify(name), 'ist', JSON.stringify(ist), 'soll', JSON.stringify(soll)); } };

// ---------- Parser an der Beispielseite ----------
const jetzt = new Date(2026, 10, 28, 16, 0);
const beispielSeite = HILFE.beispiel('verkaeufer1.html', 'die Prüfungen an der echten Bestandsliste');
const beispiel = beispielSeite ? V.lese(beispielSeite, jetzt.getTime()) : null;
if (beispiel) {
  pruefe('Beispiel: 11 Anzeigen', beispiel.anzeigen.length, 11);
  pruefe('Beispiel: privat, vollständig', [beispiel.privat, beispiel.unvollstaendig], [true, false]);
  pruefe('Beispiel: alle mit Preis und Datum', beispiel.anzeigen.every((a) => a.preisCent > 0 && a.datum > 0), true);
  pruefe('Beispiel: keine Neuware ("wie neu, OVP")', beispiel.anzeigen.filter((a) => a.neuware).length, 0);
  pruefe('Beispiel: ID, Preis, Datum, Neuware und Bildadresse (nur zum Hashen)', Object.keys(beispiel.anzeigen[0]).sort().join(), 'adId,bildUrl,datum,geraet,neuware,preisCent,saetze');
  pruefe('Beispiel: alle Vorschaubilder in Hash-Größe', beispiel.anzeigen.every((a) => /^https:\/\/img\.kleinanzeigen\.de\/api\/v1\/prod-ads\/images\/[0-9a-f]{2}\/[0-9a-f-]{36}\?rule=\$_59\.AUTO$/.test(a.bildUrl)), true);
  pruefe('Beispiel: jede Anzeige ihr eigenes Bild', new Set(beispiel.anzeigen.map((a) => a.bildUrl)).size, 11);
}
const ohneBild = '<div class="userprofile"></div><article class="aditem" data-adid="3500000001"><div class="aditem-image"><div class="imagebox srpimagebox"></div></div><a class="ellipsis">x</a></article><article class="aditem" data-adid="3500000002"><div class="imagebox"><img src="https://img.kleinanzeigen.de/api/v1/prod-ads/images/aa/b?rule=$_2.AUTO"></div></article>';
pruefe('ohne Foto: kein Bild vom Nachbarn', V.lese(ohneBild, 0).anzeigen.map((a) => a.bildUrl), [null, 'https://img.kleinanzeigen.de/api/v1/prod-ads/images/aa/b?rule=$_59.AUTO']);
pruefe('keine Bestandsliste', V.lese('<html><body>Bitte bestätigen</body></html>'), null);
pruefe('Datum Heute', V.datumAus('Heute, 15:54', jetzt.getTime()), new Date(2026, 10, 28, 15, 54).getTime());
pruefe('Datum Gestern', V.datumAus('Gestern, 08:05', jetzt.getTime()), new Date(2026, 10, 27, 8, 5).getTime());
pruefe('Datum absolut', V.datumAus('24.11.2026', jetzt.getTime()), new Date(2026, 10, 24, 12).getTime());
pruefe('Datum fehlt', V.datumAus('', jetzt.getTime()), null);

// ---------- Neuware ----------
for (const t of ['iPhone 15 Pro NEU OVP', 'PS5 neu und versiegelt', 'Dyson V15 - Neu', 'MacBook Air M3 originalverpackt', 'Samsung TV ungeöffnet', 'Lego 42143 sealed', 'Neuware! Bosch Akkuschrauber', 'Nagelneu: AirPods Pro'])
  pruefe(`Neuware: ${t}`, V.istNeuware(t), true);
for (const t of ['Controller wie neu, OVP', 'Sofa neu bezogen', 'Fahrrad fast neu', 'Jacke neuwertig', 'Konsole ohne OVP', 'Kein OVP vorhanden', 'Neuer Akku eingebaut', 'NP 900 €, gebraucht', 'Neupreis 1200 €', 'Gebraucht, mit OVP', 'Schrank neu lackiert', 'Ganz normal benutzt']) pruefe(`keine Neuware: ${t}`, V.istNeuware(t), false);

// ---------- Regeln ----------
const T = 24 * 60 * 60 * 1000;
const heute = jetzt.getTime();
const anz = (preisEuro, tageAlt, neuware = false, id = String(3500000000 + Math.floor(Math.random() * 1e6))) =>
  ({ adId: id, preisCent: preisEuro === null ? null : preisEuro * 100, datum: tageAlt === null ? null : heute - tageAlt * T, neuware });
const liste = (anzeigen, x = {}) => ({ zeit: heute, anzeigen, unvollstaendig: false, privat: true, ...x });
const basis = { anzeigenId: '3584000000', titel: 'x', beschreibung: 'Top', bilder: ['a', 'b'], abzeichen: ['Freundlich'], sicherBezahlen: false };
const verk = (v = {}) => ({ aktivSeit: '2015-01-01', gewerblich: false, anzeigenOnline: null, ...v });
const bewerte = (l, v = {}, ad = {}) => R.bewerte({ ...basis, ...ad, verkaeufer: verk(v) }, { jetzt, treffer: { imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0, verkaeuferListe: l } });
const ids = (r) => [...r.gruende].map((g) => g.id).filter((id) => id.startsWith('verkaeufer')).join();

// Plötzlich viele neue Anzeigen
pruefe('gehackt: 4 teure neue, nichts davor', ids(bewerte(liste([anz(600, 0), anz(450, 0), anz(800, 1), anz(300, 2)]), { anzeigenOnline: 4 })), 'verkaeufer-ploetzlich');
const p = [...bewerte(liste([anz(600, 0), anz(450, 0), anz(800, 1)])).gruende].find((g) => g.id === 'verkaeufer-ploetzlich');
pruefe('gehackt: Punkte und Text', [p.punkte, p.text], [15, 'Plötzlich viele neue Anzeigen – mögliches gehacktes Konto']);
pruefe('gehackt: eine ältere Anzeige ist erlaubt', ids(bewerte(liste([anz(600, 0), anz(450, 0), anz(800, 1), anz(20, 40)]))), 'verkaeufer-ploetzlich');
pruefe('nicht: zwei ältere Anzeigen', ids(bewerte(liste([anz(600, 0), anz(450, 0), anz(800, 1), anz(20, 40), anz(30, 90)]))), '');
pruefe('nicht: ältere laut "Anzeigen online"', ids(bewerte(liste([anz(600, 0), anz(450, 0), anz(800, 1)]), { anzeigenOnline: 12 })), '');
pruefe('nicht: nur 2 teure neue', ids(bewerte(liste([anz(600, 0), anz(450, 0), anz(50, 0)]))), '');
pruefe('nicht: älter als 3 Tage', ids(bewerte(liste([anz(600, 3), anz(450, 3), anz(800, 4)]))), '');
pruefe('Grenze: vorgestern zählt', ids(bewerte(liste([anz(600, 0), anz(450, 1), { ...anz(800, 0), datum: new Date(2026, 10, 26, 0, 1).getTime() }]))), 'verkaeufer-ploetzlich');
pruefe('nicht: Konto jünger als 1 Jahr', ids(bewerte(liste([anz(600, 0), anz(450, 0), anz(800, 1)]), { aktivSeit: '2026-03-01' })), '');
pruefe('nicht: Kontoalter unbekannt', ids(bewerte(liste([anz(600, 0), anz(450, 0), anz(800, 1)]), { aktivSeit: null })), '');
pruefe('nicht: unvollständige Liste ohne Gesamtzahl', ids(bewerte(liste([anz(600, 0), anz(450, 0), anz(800, 1)], { unvollstaendig: true }))), '');
pruefe('genau 100 € zählt', ids(bewerte(liste([anz(100, 0), anz(100, 0), anz(100, 0)]))), 'verkaeufer-ploetzlich');
pruefe('nicht: ohne Preis (VB)', ids(bewerte(liste([anz(null, 0), anz(null, 0), anz(null, 0)]))), '');
const etabliert = bewerte(liste([anz(600, 0), anz(450, 0), anz(800, 1)]), {}, { abzeichen: ['Freundlich', 'Zuverlässig'] });
pruefe('Etabliert-Bonus entfällt', [...etabliert.gruende].some((g) => g.id === 'etablierter-verkaeufer'), false);

// Fehlalarm: Kellerräumung
if (beispiel) pruefe('Keller: die echte Beispielseite', ids(bewerte(beispiel, { anzeigenOnline: 11 })), '');
const keller = liste(Array.from({ length: 25 }, (_, i) => anz(5 + i * 3, i % 2)));
pruefe('Keller: 25 günstige Gebrauchtartikel heute/gestern', ids(bewerte(keller, { anzeigenOnline: 25 })), '');
pruefe('Keller: 40 Anzeigen, Liste unvollständig', ids(bewerte({ ...keller, unvollstaendig: true }, { anzeigenOnline: 40 })), '');
pruefe('Keller: viele billige + 2 teurere', ids(bewerte(liste([...keller.anzeigen, anz(150, 0), anz(220, 1)]), { anzeigenOnline: 27 })), '');
pruefe('Keller: günstige "NEU OVP"-Kleinteile', ids(bewerte(liste(Array.from({ length: 10 }, () => anz(25, 0, true))))), '');
pruefe('Keller: Möbel mit Abholung, über 100 €, aber Konto aktiv', ids(bewerte(liste([anz(150, 0), anz(200, 0), anz(120, 1), anz(80, 30), anz(60, 60)]), { anzeigenOnline: 5 })), '');

// Neuwaren
pruefe('Neuware: 3 teure Neuwaren privat', ids(bewerte(liste([anz(800, 20, true), anz(950, 10, true), anz(400, 30, true)]))), 'verkaeufer-neuware');
const nw = [...bewerte(liste([anz(800, 20, true), anz(950, 10, true), anz(400, 30, true)])).gruende].find((g) => g.id === 'verkaeufer-neuware');
pruefe('Neuware: Punkte und Text', [nw.punkte, nw.text.replace(/\u00a0/g, ' ')], [10, 'Privatnutzer bietet 3 Neuwaren über 300 € an – evtl. nicht angemeldeter Händler']);
pruefe('Neuware: genau 300 € zählt nicht', ids(bewerte(liste([anz(300, 20, true), anz(300, 10, true), anz(300, 30, true)]))), '');
pruefe('Neuware: nur 2', ids(bewerte(liste([anz(800, 20, true), anz(950, 10, true), anz(400, 30, false)]))), '');
pruefe('Neuware: gewerblich', ids(bewerte(liste([anz(800, 20, true), anz(950, 10, true), anz(400, 30, true)]), { gewerblich: true })), '');
pruefe('Neuware: Art aus Liste, wenn unbekannt', ids(bewerte(liste([anz(800, 20, true), anz(950, 10, true), anz(400, 30, true)]), { gewerblich: null })), 'verkaeufer-neuware');
pruefe('beide Regeln', ids(bewerte(liste([anz(800, 0, true), anz(950, 0, true), anz(400, 1, true)]))), 'verkaeufer-ploetzlich,verkaeufer-neuware');
pruefe('ohne Liste: keine Verkäuferregeln', ids(R.bewerte({ ...basis, verkaeufer: verk() }, { jetzt })), '');

// ---------- Foto-Abgleich der Vorschaubilder ----------
const H = ['1111111111111111', '2222222222222222', '3333333333333333'];
const eigeneId = '3584000000';
const mitFoto = (id, hash, preis = 50) => ({ ...anz(preis, 20, false, id), fotoHash: hash });
const t = (adId, ref, hashes, x = {}) => ({ adId, sameSeller: false, distance: 0, sellerRef: ref, photos: hashes, ...x });
const mitAbgleich = (anzeigen, treffer) => liste(anzeigen, { fotoAbgleich: { status: 'fertig', verglichen: 3, treffer } });
const alte = mitFoto('3584000010', H[0]); // neuer als die Treffer 35000…
const art = (l) => R.listenFotos({ anzeigenId: eigeneId }, l).map((x) => x.adId + ':' + x.art).join();
const foto = (r) => [...r.gruende].filter((g) => /foto/.test(g.id) && g.id !== 'ein-foto').map((g) => g.id + ':' + g.punkte).join();

const eins = mitAbgleich([alte], [t('3500000001', 1, [H[0]])]);
pruefe('Liste: ein fremder Verkäufer −35', foto(bewerte(eins)), 'foto-fremder-verkaeufer:35');
pruefe('Liste: Eintrag fürs Panel', R.listenFotos({ anzeigenId: eigeneId }, eins), [{ adId: '3584000010', preisCent: 5000, art: 'fremd', andere: ['3500000001'] }]);
const grund = [...bewerte(eins).gruende].find((g) => g.id === 'foto-fremder-verkaeufer');
pruefe('Liste: Text nennt beide Anzeigen', grund.text, 'Foto aus Anzeige 3584000010 dieses Verkäufers nutzt auch ein anderer Verkäufer (Anzeige 3500000001)');
const hersteller = mitAbgleich([alte], [t('3500000001', 1, [H[0]]), t('3500000002', 2, [H[0]])]);
pruefe('Liste: Herstellerfoto −5', foto(bewerte(hersteller)), 'herstellerfoto:5');
const original = mitAbgleich([alte], [t('3590000001', 1, [H[0]])]);
pruefe('Liste: eigene Anzeige ist älter −15', foto(bewerte(original)), 'foto-original:15');
pruefe('Liste: gleiches Foto in älterer eigener Anzeige → Original', art(mitAbgleich([mitFoto('3584000050', H[0]), mitFoto('3500000000', H[0])], [t('3550000000', 1, [H[0]])])), '3584000050:original');
pruefe('Liste: geöffnete Anzeige zählt beim Alter mit', art(mitAbgleich([mitFoto(eigeneId, H[0]), mitFoto('3590000000', H[0])], [t('3585000000', 1, [H[0]])])), '3590000000:original');
const dreimal = mitAbgleich([alte, mitFoto('3584000011', H[1]), mitFoto('3584000012', H[2])],
  [t('3500000001', 1, [H[0]]), t('3500000002', 1, [H[1]]), t('3500000003', 3, [H[2]])]);
pruefe('Liste: drei Treffer zählen nur einmal', foto(bewerte(dreimal)), 'foto-fremder-verkaeufer:35');
pruefe('Liste: alle drei im Panel', art(dreimal), '3584000010:fremd,3584000011:fremd,3584000012:fremd');
const gemischt = mitAbgleich([alte, mitFoto('3584000011', H[1])], [t('3500000001', 1, [H[0]]), t('3500000002', 2, [H[0]]), t('3500000003', 3, [H[1]])]);
pruefe('Liste: schwerste Einstufung zuerst', art(gemischt), '3584000011:fremd,3584000010:hersteller');
pruefe('Liste: nur die schwerste zählt', foto(bewerte(gemischt)), 'foto-fremder-verkaeufer:35');
pruefe('Liste: selber Verkäufer zählt nicht', foto(bewerte(mitAbgleich([alte], [t('3500000001', 1, [H[0]], { sameSeller: true })]))), '');
pruefe('Liste: Treffer aus der eigenen Liste zählt nicht', art(mitAbgleich([alte, mitFoto('3500000001', H[1])], [t('3500000001', 1, [H[0]])])), '');
pruefe('Liste: nur die geöffnete Anzeige → Sache des Hauptfotos', art(mitAbgleich([mitFoto(eigeneId, H[0])], [t('3500000001', 1, [H[0]])])), '');
pruefe('Liste: Hash gehört zu keiner Anzeige', art(mitAbgleich([alte], [t('3500000001', 1, [H[2]])])), '');
pruefe('Liste: Abgleich aus', foto(bewerte(liste([alte], { fotoAbgleich: { status: 'aus' } }))), '');
// Zusammenspiel mit dem Hauptfoto: je Anzeige eine Foto-Regel
const mitHaupt = (haupt, l) => R.bewerte({ ...basis, verkaeufer: verk() }, { jetzt, treffer: { imageMatches: haupt, textMatches: [], priceMedian: null, priceCount: 0, verkaeuferListe: l } });
const hauptFremd = [t('3500000009', 9, ['aaaaaaaaaaaaaaaa'])];
const hauptHersteller = [t('3500000007', 7, ['aaaaaaaaaaaaaaaa']), t('3500000008', 8, ['aaaaaaaaaaaaaaaa'])];
pruefe('Haupt + Liste fremd: nur einmal 35', foto(mitHaupt(hauptFremd, eins)), 'foto-fremder-verkaeufer:35');
pruefe('Haupt + Liste fremd: Text des Hauptfotos', [...mitHaupt(hauptFremd, eins).gruende].find((g) => g.id === 'foto-fremder-verkaeufer').text.includes('dieses Verkäufers nutzt'), false);
pruefe('Haupt Hersteller + Liste fremd: 35', foto(mitHaupt(hauptHersteller, eins)), 'foto-fremder-verkaeufer:35');
pruefe('Haupt fremd + Liste Hersteller: 35', foto(mitHaupt(hauptFremd, hersteller)), 'foto-fremder-verkaeufer:35');
pruefe('Haupt Hersteller + Liste Hersteller: einmal 5', foto(mitHaupt(hauptHersteller, hersteller)), 'herstellerfoto:5');
pruefe('Haupt Original + Liste Hersteller: 15', foto(mitHaupt([t('3590000009', 9, ['aaaaaaaaaaaaaaaa'])], hersteller)), 'foto-original:15');
// Entlastungen entfallen wie beim Hauptfoto
const gut = { abzeichen: ['Freundlich', 'Zuverlässig'], sicherBezahlen: true, versandMoeglich: true };
const entlastet = (r) => [...r.gruende].filter((g) => g.punkte < 0).map((g) => g.id).sort().join();
pruefe('Liste 35: keine Entlastungen', entlastet(bewerte(eins, { gewerblich: true, impressum: true }, gut)), '');
pruefe('Liste Hersteller: Entlastungen bleiben', entlastet(bewerte(hersteller, { gewerblich: true, impressum: true }, gut)), 'abholung-sicher-bezahlen,etablierter-verkaeufer,gewerblich-impressum');

// Englisch
vm.runInContext(`AnzeigenCheck.i18n.setze('en', ${fs.readFileSync(`${EXT}_locales/en/messages.json`, 'utf8')});`, ctx);
const en = [...bewerte(liste([anz(800, 0, true), anz(950, 0, true), anz(400, 1, true)])).gruende].filter((g) => g.id.startsWith('verkaeufer')).map((g) => g.text.replace(/\u00a0/g, ' '));
pruefe('englisch', en, ['Suddenly many new listings – possibly hacked account', 'Private seller offers 3 new items over €300 – possibly an unregistered dealer']);
pruefe('englisch: Listenfoto', [...bewerte(eins).gruende].find((g) => g.id === 'foto-fremder-verkaeufer').text, 'Photo from the seller’s listing 3584000010 is also used by another seller (listing 3500000001)');
console.log(n - bad, '/', n, 'bestanden');
process.exitCode = bad ? 1 : 0;
