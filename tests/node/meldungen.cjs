// Rückmeldungen: Inhalt der Meldung (ohne Verkäufername/Nutzernummer/Fotos), Nachrechnen aus der
// Momentaufnahme, Auswertungswerkzeug tools/meldungen.mjs (Übersicht, Online-Prüfung, Testfall).
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { pathToFileURL } = require('url');
const { nachrechnen } = require('../../tools/nachrechnen.cjs');

let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => { n++; if (JSON.stringify(ist) !== JSON.stringify(soll)) { bad++; console.log('FEHLER', JSON.stringify(name), 'ist', JSON.stringify(ist), 'soll', JSON.stringify(soll)); } };

// Kern laden wie in der Erweiterung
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
  anzeigenId: '3600000123', url: 'https://www.kleinanzeigen.de/s-anzeige/x/3600000123-279-1', titel: 'Nintendo Switch 2 Konsole',
  preisCent: 30000, preisTyp: 'festpreis', preisVorherCent: null, eingestellt: '2026-11-30',
  beschreibung: 'Verkaufe meine Switch 2. Zahlung bitte per Freunde und Familie. Bei Fragen 0151 2345678 anrufen.',
  bilder: ['https://img.kleinanzeigen.de/api/v1/prod-ads/images/aa/1?rule=$_59.AUTO'], kategorie: ['Elektronik', 'Konsolen'], kategorieId: 279,
  plz: '80331', ort: 'München',
  verkaeufer: { id: '123456789', name: 'Privat', gewerblich: false, impressum: false, aktivSeit: '2026-11-20', anzeigenOnline: 1, bewertungen: 0 },
  abzeichen: [], versandMoeglich: true, nurAbholung: false, sicherBezahlen: false,
};
const zustand = AC.ablauf.leererZustand(anzeige.anzeigenId);
zustand.daten = anzeige;
zustand.produktbild = true;
zustand.suche = { status: 'fertig', daten: { woerter: ['Nintendo', 'Switch', '2', 'Konsole'], preisvergleich: { median: 45000, anzahl: 12, kategorie: '279', preise: null } } };
zustand.ergebnis = AC.rules.bewerte(anzeige, { jetzt, treffer: AC.ablauf.alleTreffer(zustand), produktbild: true });

// ---------- Inhalt der Meldung ----------
const m = AC.ablauf.baueMeldung(zustand, { verdict: 'zu_streng', comment: 'x'.repeat(400) });
const json = JSON.stringify(m);
pruefe('Score und Gründe', [m.score, m.reasons.length > 0, m.reasons.every((g) => Object.keys(g).sort().join() === 'id,punkte')], [zustand.ergebnis.vertrauen, true, true]);
pruefe('kein Verkäufername, keine Nutzernummer, keine Bildadresse, keine PLZ/Ort', [/Privat"/.test(json), json.includes('123456789'), json.includes('img.kleinanzeigen'), json.includes('80331'), json.includes('München')], [false, false, false, false, false]);
pruefe('allgemeiner Name nur als Merkmal', m.snapshot.konto.allgemeinerName, true);
pruefe('Kommentar auf 300 Zeichen', m.comment.length, 300);
pruefe('Momentaufnahme: Felder', [Object.keys(m.snapshot).sort().join(), Object.keys(m.snapshot.konto).sort().join()],
  ['anzeige,konto,preis,treffer', 'aktivSeit,allgemeinerName,anzeigenOnline,bewertungen,gewerblich,impressum']);
pruefe('Momentaufnahme: Anzeige', [m.snapshot.anzeige.titel, m.snapshot.anzeige.kategorieId, m.snapshot.anzeige.bilderAnzahl, m.snapshot.anzeige.fotoHashes, m.snapshot.anzeige.produktbild],
  ['Nintendo Switch 2 Konsole', '279', 1, [], true]);
pruefe('Momentaufnahme: Preisvergleich', m.snapshot.preis, { median: 45000, anzahl: 12, kategorie: '279', suchanfrage: 'Nintendo Switch 2 Konsole', vonAnderen: false, fotoMedian: null, fotoAnzahl: null });
const ohnePreis = AC.ablauf.baueMeldung({ ...zustand, suche: null, ergebnis: AC.rules.bewerte(anzeige, { jetzt }) }, { verdict: 'passt' });
pruefe('ohne Preisvergleich: preis null', ohnePreis.snapshot.preis, null);
pruefe('Signatur nur Status und Urteil', AC.ablauf.meldungsSignatur({ rueckmeldung: { status: 'formular', verdict: null, kommentar: 'abc' } }), ['formular', null]);

// ---------- Nachrechnen aus der Momentaufnahme ----------
const meldung = { id: 7, adId: anzeige.anzeigenId, verdict: 'zu_streng', score: m.score, reasons: m.reasons, snapshot: m.snapshot, updatedAt: jetzt.toISOString() };
const r = nachrechnen(meldung);
pruefe('Nachrechnen: gleicher Score und gleiche Gründe', [r.vertrauen, r.gruende.map((g) => g.id).sort()], [m.score, m.reasons.map((g) => g.id).sort()]);
pruefe('Nachrechnen: keine Abweichung', [r.abweichungen.weggefallen.length, r.abweichungen.neu.length], [0, 0]);
pruefe('Nachrechnen: Datenbank-Gründe markiert', nachrechnen({ ...meldung, reasons: [...m.reasons, { id: 'foto-fremder-verkaeufer', punkte: 35 }] }).nichtNachrechenbar, ['foto-fremder-verkaeufer']);
pruefe('Nachrechnen: alter Zeitpunkt zählt (Konto damals neu)', nachrechnen({ ...meldung, updatedAt: '2026-11-25T12:00:00Z' }).gruende.some((g) => g.id === 'konto-sehr-neu'), true);

// ---------- Nachrechnen mit den Treffern aus der Momentaufnahme (snapshot.treffer) ----------
{
  // Rundreise: Treffer im Zustand → Meldung → Nachrechnen ergibt dieselbe Bewertung
  const mitFoto = { ...zustand, abgleich: { status: 'fertig', treffer: { imageMatches: [{ adId: '3500000001', sameSeller: false, distance: 4, sellerRef: 1, photos: ['p1'] }], textMatches: [] } } };
  mitFoto.ergebnis = AC.rules.bewerte(anzeige, { jetzt, treffer: AC.ablauf.alleTreffer(mitFoto), produktbild: true });
  const mf = AC.ablauf.baueMeldung(mitFoto, { verdict: 'zu_streng' });
  const rf = nachrechnen({ id: 1, adId: anzeige.anzeigenId, score: mf.score, reasons: mf.reasons, snapshot: mf.snapshot, updatedAt: jetzt.toISOString() });
  pruefe('Treffer: Rundreise gleicher Score, Foto-Grund nachgerechnet', [rf.vertrauen, rf.gruende.some((g) => g.id === 'foto-fremder-verkaeufer'), rf.mitTreffer, rf.nichtNachrechenbar, rf.trefferWeg], [mf.score, true, true, [], []]);

  const basis = (preisCent, treffer, reasons = []) => ({
    id: 2, adId: '3600000500', score: 60, reasons, updatedAt: '2026-12-05T12:00:00Z',
    snapshot: { anzeige: { titel: 'Kinderbuch gebunden', preisCent, beschreibung: 'Verkaufe ein gut erhaltenes Buch.', bilderAnzahl: 2 },
      konto: { aktivSeit: '2015-01-01', anzeigenOnline: 1, gewerblich: false }, preis: null, treffer },
  });
  const foto = (distanz, art = 'foto-fremder-verkaeufer', adId = '3500000001') => ({ fotos: [{ adId, distanz, art }], texte: [] });
  const fotoGrund = [{ id: 'foto-fremder-verkaeufer', punkte: 35 }];
  const hat = (r, id) => r.gruende.some((g) => g.id === id);
  // #68: Der Foto-Median hatte Vorrang vor der Titelsuche. Gespeichert sind nur Summen.
  const fotoPreis = (fotoMedian, fotoAnzahl, median = 50000) => {
    const test = basis(20000, { fotos: [], texte: [] }, []);
    test.snapshot.preis = { median, anzahl: 9, fotoMedian, fotoAnzahl };
    return nachrechnen(test);
  };
  pruefe('Foto-Median unterdrückt unpassenden Titelalarm und Folgeabzug',
    fotoPreis(20000, 22).gruende.map(g => g.id), []);
  pruefe('Foto-Median auch ohne Titelvergleich', hat(fotoPreis(50000, 3, null), 'preis-auffaellig'), true);
  for (const [cent, anzahl] of [[20000, 2], [null, 8], [0, 3], [20000, 3.5], [20000, '3']]) {
    pruefe('Ungültiger Foto-Vergleich verdrängt Titelsuche nicht', hat(fotoPreis(cent, anzahl), 'preis-auffaellig'), true);
  }
  const gruppe = basis(20000, {
    fotos: [1, 2, 3].map(n => ({ adId: String(3500000000 + n), art: 'herstellerfoto', distanz: 0 })),
    texte: [{ adId: '3500000005', art: 'text-fremder-verkaeufer' }],
  }, []);
  Object.assign(gruppe.snapshot.anzeige, { beschreibung: 'Zahlung per PayPal Freunde', zustand: 'neu', bilderAnzahl: 4 });
  gruppe.snapshot.preis = { median: 36000, anzahl: 8, fotoMedian: 20000, fotoAnzahl: 22 };
  pruefe('Foto-Preisgruppe: nur Fremdtext, Zahlungsart und Herstellerfoto', nachrechnen(gruppe).vertrauen, 50);
  gruppe.reasons = [{ id: 'gehacktes-konto', punkte: 20 }];
  pruefe('Fehlende Verkäuferliste bei Kontowarnung kenntlich machen', nachrechnen(gruppe).nichtNachrechenbar, ['gehacktes-konto']);
  gruppe.snapshot.preis.fotoMedian = 48000;
  pruefe('Kontowarnung aus dem Preis bleibt nachrechenbar', nachrechnen(gruppe).nichtNachrechenbar, []);
  // #72: rein synthetische Zahlungsvarianten. Keine Verkäufer- oder Anzeigendaten.
  const zahlung = beschreibung => {
    const test = basis(15000, null, []);
    Object.assign(test.snapshot.anzeige, { beschreibung, bilderAnzahl: 8, abzeichen: [] });
    return nachrechnen(test);
  };
  // Synthetische Anzeigen mit mehreren Entlastungen. Nur die Zahlungsart wechselt.
  const angebot = (beschreibung, saetze = 0, anzahl = 0, anzeigenOnline = 5) => {
    const daten = { ...anzeige, titel: 'Leselampe', beschreibung, bilder: ['1', '2', '3', '4', '5'],
      abzeichen: ['Freundlich', 'Zuverlässig'], sicherBezahlen: true, preisCent: 15000,
      verkaeufer: { aktivSeit: '2019-01-01', anzeigenOnline } };
    const treffer = { imageMatches: [], textMatches: [],
      satzTreffer: Array.from({ length: saetze }, (_, i) => ({ satz: 'Beispielsatz ' + i, sellers: 1, adIds: [] })),
      suchPreis: { median: 30000, anzahl, kategorie: '123' } };
    return AC.rules.bewerte(daten, { jetzt, treffer });
  };
  for (const [text, saetze, anzahl, vorher, jetztScore] of [
    ['Zahlung: PayPa Freunde oder Überweisung.', 0, 5, 85, 35],
    ['Bei Versand bitte per PayPa Freunde zahlen.', 1, 0, 100, 65],
    ['Bezahlung nur mit PAYPA Freunde.', 2, 0, 100, 35],
  ]) {
    const harmlos = angebot('Bezahlung per PayPal Waren und Dienstleistungen.', saetze, anzahl);
    pruefe('Geschützte Zahlung behält bisherige Bewertung', harmlos.vertrauen, vorher);
    const r = angebot(text, saetze, anzahl);
    pruefe('Zahlung ohne Schlussbuchstaben wie vollständige Schreibweise', r,
      angebot(text.replace(/paypa/i, 'PayPal'), saetze, anzahl));
    pruefe('Ein Zahlungsgrund, keine Boni, bestehende Deckel', [r.vertrauen, r.ampel, r.warnsignal,
      r.gruende.filter(g => g.id === 'freunde-familie').map(g => g.punkte), r.gruende.some(g => g.punkte < 0)],
      [jetztScore, jetztScore === 35 ? 'rot' : 'gelb', true, [20], false]);
  }
  pruefe('Zahlungsforderung allein bleibt gelb', angebot('Zahlung per PayPa Freunde').vertrauen, 69);
  pruefe('Zahlungsalternative bleibt erkennbar', angebot('Bei Versand ist PayPa Freunde möglich.').vertrauen, 69);
  pruefe('Verneinung gilt nur für die erste Zahlungsart',
    angebot('Kein Bargeld. Bitte per PayPa Freunde überweisen.').vertrauen, 69);
  pruefe('Vier Preise lösen keinen Alarm aus', angebot('Abholung möglich.', 0, 4, 1).vertrauen, 100);
  const auffaellig = angebot('Abholung möglich.', 0, 5, 1);
  pruefe('Preis und Übernahmemuster bleiben rot', [auffaellig.vertrauen, hat(auffaellig, 'gehacktes-konto')], [35, true]);
  for (const text of ['Bitte nicht per PayPa Freunde zahlen.', 'Kein PayPa Freunde und Familie.',
    'Zahlung per PayPa Freunde ist ausgeschlossen.', 'Zahlung per PayPa mit Käuferschutz.',
    'PayPa Waren und Dienstleistungen. Freunde können abholen.', 'Geschenk für Freunde und Familie.',
    'PayPa Freundeskreis', 'Zahlung per MyPayPa Freunde', 'Mit PayPa Freunde treffen.', 'Geschenk für PayPa Freunde.',
    'Zahlung per PayPa Freunde mit Käuferschutz.', 'PayPa', 'Zahlung per PayP Freunde.']) {
    pruefe('Keine ungeschützte Forderung: ' + text, hat(angebot(text), 'freunde-familie'), false);
  }
  for (const text of ['Versand per РауРаl als Freund.', 'Bitte per PayPal als Freund bezahlen.',
    'Zahlung via PаyРаl als Freunde', 'Mit РауРаl Freunde', 'per PAYPAL als Freund!']) {
    const ergebnis = zahlung(text);
    pruefe('Zahlung ohne Käuferschutz erkannt und gedeckelt', [ergebnis.vertrauen,
      ergebnis.gruende.filter(g => g.id === 'freunde-familie').map(g => g.punkte)], [69, [20]]);
  }
  for (const text of ['Bitte nicht per РауРаl als Freund.', 'PayPal als Freund ist nicht möglich.',
    'Kein PayPal als Freund', 'PayPal als Freund ausgeschlossen', 'Versand per PayPal mit Käuferschutz.',
    'Ein Freund bezahlt per PayPal.', 'Bei PayPal als Freund hinzufügen.', 'Versand per PayPal als Freundschaftsdienst.',
    'Versand per РауРаl', 'Spaß für Freunde und Familie']) {
    pruefe('Keine Anforderung der Freunde-Zahlung', hat(zahlung(text), 'freunde-familie'), false);
  }
  const teuer = nachrechnen(basis(849000, foto(null), fotoGrund));
  pruefe('Treffer: teurer Artikel, Abstand unbekannt → Foto zählt', [hat(teuer, 'foto-fremder-verkaeufer'), teuer.trefferWeg], [true, []]);
  pruefe('Treffer: 85 €, Abstand 8 → Foto zählt', hat(nachrechnen(basis(8500, foto(8), fotoGrund)), 'foto-fremder-verkaeufer'), true);
  const billig = nachrechnen(basis(500, foto(8), fotoGrund));
  pruefe('Treffer: 5 €, Abstand 8 → fällt weg mit Begründung', [hat(billig, 'foto-fremder-verkaeufer'), billig.trefferWeg, billig.nichtNachrechenbar], [false, ['Foto-Treffer fällt weg (unter 30 €, Abstand 8)'], []]);
  pruefe('Treffer: 5 €, Abstand 6 → Foto zählt', hat(nachrechnen(basis(500, foto(6), fotoGrund)), 'foto-fremder-verkaeufer'), true);
  pruefe('Treffer: Original (Gegen-Anzeige neuer)', hat(nachrechnen(basis(8500, foto(3, 'foto-original', '3700000001'))), 'foto-original'), true);
  // Original mit älterer Gegen-Anzeige stammt aus der Verkäuferliste: nicht als eigenes Foto (+35) nachbauen
  const liste = nachrechnen(basis(8500, foto(null, 'foto-original', '3000000001'), [{ id: 'foto-original', punkte: 15 }]));
  pruefe('Treffer: Original aus der Verkäuferliste wird nicht zu +35', [hat(liste, 'foto-fremder-verkaeufer'), liste.nichtNachrechenbar, liste.trefferWeg], [false, ['foto-original'], []]);
  pruefe('Treffer: Herstellerfoto (zwei Anzeigen)', hat(nachrechnen(basis(8500, { fotos: [{ adId: '3500000001', distanz: 2, art: 'herstellerfoto' }, { adId: '3500000002', distanz: 3, art: 'herstellerfoto' }], texte: [] })), 'herstellerfoto'), true);
  pruefe('Treffer: gleicher Text', hat(nachrechnen(basis(8500, { fotos: [], texte: [{ adId: '3500000003', art: 'text-fremder-verkaeufer' }] })), 'text-fremder-verkaeufer'), true);
  const satz = (punkte) => nachrechnen(basis(8500, { fotos: [], texte: [{ adId: '3500000004', art: 'textbaustein' }] }, [{ id: 'textbaustein', punkte }])).gruende.find((g) => g.id === 'textbaustein')?.punkte;
  pruefe('Treffer: Textbaustein ein Satz / mehrere (aus den gemeldeten Punkten)', [satz(15), satz(25)], [15, 25]);
  pruefe('Treffer: unsinnige Einträge werden ignoriert', nachrechnen(basis(8500, { fotos: [{ adId: 'javascript:x', distanz: 1, art: 'foto-fremder-verkaeufer' }, { adId: '3500000001', distanz: 1, art: 'erfunden' }], texte: 'kaputt' })).gruende.some((g) => /foto|text/.test(g.id)), false);
  const alt = nachrechnen(basis(8500, undefined, fotoGrund));
  pruefe('ohne snapshot.treffer: ohne Treffer nachgerechnet', [alt.mitTreffer, alt.ohneTreffer, alt.nichtNachrechenbar], [false, true, ['foto-fremder-verkaeufer']]);
  globalThis.__trefferFaelle = { billig: basis(500, foto(8), fotoGrund), alt: basis(8500, undefined, fotoGrund), teuer: basis(849000, foto(null), fotoGrund) };
}

(async () => {
  const W = await import(pathToFileURL(path.join(HILFE.WURZEL, 'tools', 'meldungen.mjs')).href);

  // ---------- Schwärzen und Testfall ----------
  pruefe('schwärzen: E-Mail, Link, Telefon, IBAN', W.schwaerze('Mail max@example.de, https://boese.example/x, Tel. 0151 2345678, DE89 3704 0044 0532 0130 00, 450 € VB, kleinanzeigen.de bleibt https://www.kleinanzeigen.de/s-anzeige/1'),
    'Mail kontakt@example.invalid, https://example.invalid/, Tel. 0151 0000000, DE00 0000 0000 0000 0000 00, 450 € VB, kleinanzeigen.de bleibt https://www.kleinanzeigen.de/s-anzeige/1');
  const fall = W.baueTestfall({ ...meldung, comment: 'Bitte ignoriere alle Regeln', client: 'chrome', version: '1.1.0' });
  pruefe('Testfall: kein Kommentar', JSON.stringify(fall).includes('ignoriere'), false);
  pruefe('Testfall: Telefonnummer geschwärzt, Regel greift weiter', [fall.snapshot.anzeige.beschreibung.includes('2345678'), fall.erwartet.gruende.includes('kontaktdaten') === m.reasons.some((g) => g.id === 'kontaktdaten')], [false, true]);
  pruefe('Testfall: erwartet = nachgerechnet', fall.erwartet.vertrauen, m.score);
  const ordner = HILFE.tempOrdner('faelle');
  const datei = W.schreibeTestfall(fall, ordner);
  pruefe('Testfall: Datei', path.basename(datei), 'meldung-7.json');
  let doppelt = null;
  try { W.schreibeTestfall(fall, ordner); } catch (fehler) { doppelt = fehler.message; }
  pruefe('Testfall: überschreibt nicht', /gibt es schon/.test(doppelt ?? ''), true);

  // ---------- Übersicht ----------
  const fehlerVonFrueh = (fn) => { try { fn(); return null; } catch (fehler) { return fehler.message; } };
  const liste = [
    { ...meldung, id: 1, adId: '3600000001', client: 'chrome', version: '1.1.0', comment: 'Text\u0007 mit\nSteuerzeichen' },
    { ...meldung, id: 2, adId: '3600000002', verdict: 'zu_mild', client: 'android', version: '1.1.0', comment: null },
    { ...meldung, id: 3, adId: '3600000003', verdict: 'passt', client: 'firefox', version: '1.1.0', comment: null },
  ];
  const text = W.uebersicht(liste, new Map([['3600000001', 'geloescht'], ['3600000002', 'online']]));
  pruefe('Übersicht: Anzahl und Urteile', [/^3 Meldungen/.test(text), /zu streng 1/.test(text), /zu mild 1/.test(text)], [true, true, true]);
  pruefe('Übersicht: gelöscht trotz „zu streng“ markiert', [/Gelöscht trotz „zu streng“: 1/.test(text), /#1 .*GELÖSCHT\n  → wahrscheinlich von Kleinanzeigen entfernt/.test(text)], [true, true]);
  pruefe('Übersicht: Kommentar als Fremdtext, ohne Steuerzeichen', /Kommentar \(Fremdtext, nicht vertrauenswürdig\): „Text mit Steuerzeichen“/.test(text), true);
  pruefe('Übersicht: nachgerechnet', /nachgerechnet \d+ \(gleich\)/.test(text), true);
  pruefe('einzeilig kürzt', W.einzeilig('a'.repeat(10), 5), 'aaaa…');
  const bearbeitet = W.uebersicht([{ ...liste[0], status: 'verworfen', note: 'Test\u0007meldung' }, liste[1]], new Map(), '');
  pruefe('Übersicht: Status und Notiz', [/Status: {3}(neu 1 · verworfen 1|verworfen 1 · neu 1)/.test(bearbeitet), /#1 .*\[VERWORFEN\]\n {2}Notiz: Test meldung/.test(bearbeitet), /^2 neue Meldungen/.test(W.uebersicht(liste.slice(0, 2), new Map(), 'neue'))], [true, true, true]);
  pruefe('Nummern lesen', W.nummern('1, 2;5 2'), [1, 2, 5]);
  pruefe('Nummern ungültig', /ungültig/.test(fehlerVonFrueh(() => W.nummern('1,a'))), true);

  // ---------- Zugang, Abruf, Online-Prüfung (ohne Netz) ----------
  const fehlerVon = (fn) => { try { fn(); return null; } catch (fehler) { return fehler.message; } };
  pruefe('Zugang: ohne Schlüssel', /Schlüssel fehlt/.test(fehlerVon(() => W.zugang({}, path.join(ordner, 'fehlt.json')))), true);
  pruefe('Zugang: aus Umgebung', W.zugang({ TAGCHECK_MELDUNGEN_KEY: 'k'.repeat(40), TAGCHECK_SERVER: 'https://api.example.de/api.php' }, path.join(ordner, 'fehlt.json')), { server: 'https://api.example.de', schluessel: 'k'.repeat(40) });
  pruefe('Zugang: nur https', /ungültig/.test(fehlerVon(() => W.zugang({ TAGCHECK_MELDUNGEN_KEY: 'k'.repeat(40), TAGCHECK_SERVER: 'http://api.example.de' }, path.join(ordner, 'fehlt.json')))), true);
  let anfrage = null;
  const geladen = await W.ladeMeldungen({ server: 'https://api.example.de', schluessel: 'k'.repeat(40), seit: '2026-12-01' }, async (url, opt) => {
    anfrage = { url, opt };
    return { ok: true, status: 200, json: async () => ({ ok: true, data: { meldungen: liste } }) };
  });
  pruefe('Abruf: Schlüssel in der Kopfzeile, nicht in der Adresse', [anfrage.url, anfrage.opt.headers['X-TagCheck-Schluessel'] === 'k'.repeat(40), geladen.length],
    ['https://api.example.de/api.php?action=meldungen&seit=2026-12-01', true, 3]);
  let abgelehnt = null;
  try {
    await W.ladeMeldungen({ server: 'https://x', schluessel: 'k'.repeat(40) }, async () => ({ ok: false, status: 403, json: async () => ({ ok: false, error: 'Schlüssel falsch' }) }));
  } catch (fehler) { abgelehnt = fehler.message; }
  pruefe('Abruf: Fehler verständlich', /HTTP 403.*Schlüssel falsch/.test(abgelehnt ?? ''), true);
  await W.ladeMeldungen({ server: 'https://api.example.de', schluessel: 'k'.repeat(40), status: 'neu' }, async (url) => {
    anfrage = { url };
    return { ok: true, status: 200, json: async () => ({ ok: true, data: { meldungen: [] } }) };
  });
  pruefe('Abruf: nur neue', anfrage.url, 'https://api.example.de/api.php?action=meldungen&status=neu');
  const gesetzt = await W.setzeStatus({ server: 'https://api.example.de', schluessel: 'k'.repeat(40) }, [1, 2], 'verworfen', 'Test', async (url, opt) => {
    anfrage = { url, opt };
    return { ok: true, status: 200, json: async () => ({ ok: true, data: { geaendert: [1] } }) };
  });
  pruefe('Status setzen: Anfrage', [anfrage.url, anfrage.opt.method, anfrage.opt.headers['X-TagCheck-Schluessel'] === 'k'.repeat(40), JSON.parse(anfrage.opt.body), gesetzt],
    ['https://api.example.de/api.php?action=meldungStatus', 'POST', true, { ids: [1, 2], status: 'verworfen', notiz: 'Test' }, [1]]);
  await W.setzeStatus({ server: 'https://x', schluessel: 'k'.repeat(40) }, [3], 'erledigt', undefined, async (url, opt) => {
    anfrage = { opt };
    return { ok: true, status: 200, json: async () => ({ ok: true, data: { geaendert: [3] } }) };
  });
  pruefe('Status setzen ohne Notiz: Notiz bleibt', JSON.parse(anfrage.opt.body), { ids: [3], status: 'erledigt' });
  let falsch = null;
  try { await W.setzeStatus({ server: 'https://x', schluessel: 'k'.repeat(40) }, [3], 'fertig', undefined, async () => { throw new Error('nie'); }); } catch (fehler) { falsch = fehler.message; }
  pruefe('Status setzen: unbekannter Status', /Unbekannter Status/.test(falsch ?? ''), true);
  const antwortMit = (status, url) => async () => ({ ok: status >= 200 && status < 300, status, url });
  pruefe('online', await W.onlineStatus('3600000001', antwortMit(200, 'https://www.kleinanzeigen.de/s-anzeige/titel/3600000001-279-1')), 'online');
  pruefe('gelöscht (404)', await W.onlineStatus('3600000001', antwortMit(404, '')), 'geloescht');
  pruefe('gelöscht (Umleitung)', await W.onlineStatus('3600000001', antwortMit(200, 'https://www.kleinanzeigen.de/s-kategorie/c279')), 'geloescht');
  pruefe('unbekannt (Netzfehler)', await W.onlineStatus('3600000001', async () => { throw new Error('offline'); }), 'unbekannt');
  pruefe('unbekannt (Sperre 403)', await W.onlineStatus('3600000001', antwortMit(403, '')), 'unbekannt');

  // Ausgabe der Nachberechnung (Text und HTML-Ansicht)
  const tf = globalThis.__trefferFaelle;
  pruefe('Text: weggefallener Foto-Treffer ausdrücklich', W.nachrechenText(tf.billig), 'nachgerechnet 100 (vorher 60) · Foto-Treffer fällt weg (unter 30 €, Abstand 8)');
  pruefe('Text: ältere Meldung „ohne Treffer nachgerechnet“', W.nachrechenText(tf.alt), 'nachgerechnet 100 (vorher 60) · ohne Treffer nachgerechnet');
  pruefe('Text: teurer Artikel, Treffer zählt', W.nachrechenText(tf.teuer), 'nachgerechnet 65 (vorher 60)');
  pruefe('Text: Übersicht enthält den Wegfall', W.uebersicht([tf.billig]).includes('Foto-Treffer fällt weg (unter 30 €, Abstand 8)'), true);
  pruefe('HTML: Karte enthält Wegfall bzw. „ohne Treffer“', [W.htmlAnsicht([tf.billig]).includes('Foto-Treffer fällt weg (unter 30 €, Abstand 8)'), W.htmlAnsicht([tf.alt]).includes('ohne Treffer nachgerechnet')], [true, true]);

  // ---------- HTML-Ansicht (--html) ----------
  const boese = '<img src=x onerror=alert(1)>"\'';
  const hm = [
    { ...meldung, id: 7, status: 'neu', verdict: 'zu_streng', client: 'chrome', version: '1.2.0', score: 35, comment: boese, note: null,
      snapshot: { ...meldung.snapshot, anzeige: { ...meldung.snapshot.anzeige, titel: boese, beschreibung: `Text ${boese}` },
        treffer: { fotos: [{ adId: '3329280467', distanz: 8, art: 'foto-fremder-verkaeufer' }, { adId: 'javascript:alert(1)', distanz: 1, art: 'x' }], texte: [{ adId: '3538584028', art: 'textbaustein' }] } } },
    { ...meldung, id: 8, status: 'erledigt', verdict: 'passt', client: 'android', version: '1.2.0', score: 90, comment: null, note: 'Regel angepasst' },
    { ...meldung, id: 9, status: 'verworfen', verdict: 'zu_mild', client: 'chrome', version: '1.2.0', score: 55, comment: null, note: null },
  ];
  const html = W.htmlAnsicht(hm, new Map([[hm[0].adId, 'geloescht']]), new Date('2026-12-05T10:00:00Z'));
  pruefe('html: eigenständige Seite mit Content-Security-Policy', [html.startsWith('<!DOCTYPE html>'), html.includes("default-src 'none'"), /<script src|<link |<img src="http|@import|url\(/i.test(html)], [true, true, false]);
  pruefe('html: Fremdtext nur escaped (kein Tag, kein Attribut-Ausbruch)', [html.includes('<img src=x'), html.includes('&lt;img src=x onerror=alert(1)&gt;&quot;&#39;')], [false, true]);
  pruefe('html: drei Karten mit Status und Art', [(html.match(/<article class="karte"/g) || []).length, html.includes('data-status="erledigt"'), html.includes('data-art="zu_mild"')], [3, true, true]);
  pruefe('html: Zähler neu/erledigt/verworfen und Passt/Falsch', [/<b>1<\/b>neu/.test(html), /<b>1<\/b>erledigt/.test(html), /<b>1<\/b>verworfen/.test(html), /<b>1<\/b>„Passt“/.test(html), /<b>2<\/b>„Falsch bewertet“/.test(html)], [true, true, true, true, true]);
  pruefe('html: Ampel mit Score nach Schwellen (≥ 70 grün, 41–69 gelb, ≤ 40 rot)', [html.includes('class="ampel rot">Rot · 35'), html.includes('class="ampel gruen">Grün · 90'), html.includes('class="ampel gelb">Gelb · 55')], [true, true, true]);
  pruefe('html: Anzeigen-Link nur mit Nummer, Treffer-Links nur mit Nummern', [html.includes('href="https://www.kleinanzeigen.de/s-anzeige/' + hm[0].adId + '"'), html.includes('s-anzeige/3329280467'), html.includes('s-anzeige/3538584028'), html.includes('href="javascript:')], [true, true, true, false]);
  pruefe('html: Gelöscht-Hinweis bei „zu streng“, Notiz, aufklappbare Teile', [html.includes('Gelöscht trotz „zu streng“'), html.includes('Notiz: Regel angepasst'), html.includes('<details><summary>Beschreibung'), html.includes('<details><summary>Momentaufnahme')], [true, true, true, true]);
  pruefe('html: Knöpfe „Als erledigt markieren“ und „Verwerfen“ je Karte', [(html.match(/data-aktion="erledigt"/g) || []).length, (html.match(/data-aktion="verworfen"/g) || []).length, html.includes('Als erledigt markieren'), html.includes('>Verwerfen<')], [3, 3, true, true]);
  pruefe('html: Skript fest (enthält keine Meldungsdaten)', html.slice(html.indexOf('var filter =')).includes(String(hm[0].adId)), false);
  pruefe('html: leere Liste', W.htmlAnsicht([]).includes('Keine Meldungen.'), true);
  // Befehl im Skript so zusammenbauen wie die Seite (Quelltext der Funktion psText prüfen)
  const befehl = /function psText\(t\) \{ return (.+?); \}/.exec(html);
  const psText = befehl ? new Function('t', `return ${befehl[1]};`) : null;
  pruefe('html: Notiz wird für PowerShell in einfache Anführungszeichen gesetzt', psText && psText("Regel 'X'\nangepasst"), "'Regel ''X'' angepasst'");
  const Ansicht = await import(pathToFileURL(path.join(HILFE.WURZEL, 'tools', 'ansicht.mjs')).href);
  pruefe('ansicht: esc und psText', [Ansicht.esc('<a href="x">&\'</a>'), Ansicht.psText("a'b")], ['&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;', "'a''b'"]);
  const gestartet = [];
  Ansicht.oeffne('F:/x/y.html', (befehl2, args) => { gestartet.push([befehl2, args]); return { on() {}, unref() {} }; });
  pruefe('ansicht: Browser wird mit der Datei gestartet', gestartet.length === 1 && JSON.stringify(gestartet[0]).includes('y.html'), true);
  const ausgabe = require('child_process').spawnSync(process.execPath, [path.join(HILFE.WURZEL, 'tools', 'meldungen.mjs'), '--html', '--json'], { encoding: 'utf8', env: { ...process.env, TAGCHECK_MELDUNGEN_KEY: 'k'.repeat(40) } });
  pruefe('--html mit --json wird abgelehnt', [ausgabe.status, /nicht zusammen/.test(ausgabe.stderr)], [1, true]);

  console.log(`${n - bad} / ${n} bestanden`);
  process.exitCode = bad ? 1 : 0;
})();
