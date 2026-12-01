/**
 * Rechnet eine Rückmeldung aus ihrer Momentaufnahme mit den aktuellen Regeln (core/rules.js) nach.
 * Genutzt von tools/meldungen.mjs und tests/node/meldungsfaelle.cjs.
 *
 * Nicht in der Momentaufnahme stehen Treffer aus Datenbank, Suche (Fotos) und Verkäuferliste.
 * Gründe, die nur daraus entstehen, lassen sich nicht nachrechnen (NICHT_NACHRECHENBAR); der
 * Preisvergleich über den Titel (Median, Anzahl, Kategorie) dagegen schon.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WURZEL = path.resolve(__dirname, '..');
const KERN = ['selectors.js', 'parser.js', 'verkaeufer.js', 'hash-text.js', 'suche.js', 'rules.js'];

/** Gründe aus Datenbank-, Foto-, Satz- und Verkäuferlisten-Treffern */
const NICHT_NACHRECHENBAR = new Set([
  'foto-fremder-verkaeufer', 'foto-original', 'herstellerfoto', 'text-fremder-verkaeufer', 'textbaustein',
  'verkaeufer-neuware', 'verkaeufer-ploetzlich', 'neues-konto-geraete',
]);

let kontext = null;

/** Lädt den gemeinsamen Kern einmal in eine eigene Umgebung (Texte deutsch). */
function kern() {
  if (kontext) return kontext.AnzeigenCheck;
  kontext = { TextEncoder, URL, console };
  vm.createContext(kontext);
  vm.runInContext(fs.readFileSync(path.join(WURZEL, 'core', 'i18n.js'), 'utf8'), kontext);
  const texte = fs.readFileSync(path.join(WURZEL, 'core', '_locales', 'de', 'messages.json'), 'utf8');
  vm.runInContext(`AnzeigenCheck.i18n.setze('de', ${texte});`, kontext);
  for (const datei of KERN) vm.runInContext(fs.readFileSync(path.join(WURZEL, 'core', datei), 'utf8'), kontext);
  return kontext.AnzeigenCheck;
}

/** Anzeige im Format des Parsers aus der Momentaufnahme (Verkäufername nur als "allgemein ja/nein"). */
function anzeigeAus(adId, snapshot) {
  const a = snapshot?.anzeige ?? {};
  const k = snapshot?.konto ?? {};
  return {
    anzeigenId: String(adId),
    titel: a.titel ?? '',
    preisCent: a.preisCent ?? null,
    preisTyp: a.preisTyp ?? null,
    preisVorherCent: a.preisVorherCent ?? null,
    eingestellt: a.eingestellt ?? null,
    beschreibung: a.beschreibung ?? '',
    // Nur die Anzahl zählt für die Regeln; Bildadressen gibt es in der Momentaufnahme nicht
    bilder: Array.from({ length: a.bilderAnzahl ?? 0 }, (_, i) => `foto-${i + 1}`),
    kategorie: a.kategorie ?? null,
    kategorieId: a.kategorieId ?? null,
    verkaeufer: {
      id: null,
      // Stellvertreter: "Privat" gilt als allgemeiner Name, Initialen nicht
      name: k.allgemeinerName ? 'Privat' : 'M.K.',
      gewerblich: k.gewerblich ?? null,
      impressum: k.impressum ?? null,
      aktivSeit: k.aktivSeit ?? null,
      anzeigenOnline: k.anzeigenOnline ?? null,
      bewertungen: k.bewertungen ?? null,
    },
    abzeichen: a.abzeichen ?? null,
    versandMoeglich: a.versandMoeglich ?? null,
    nurAbholung: a.nurAbholung ?? null,
    sicherBezahlen: a.sicherBezahlen ?? null,
  };
}

/**
 * @param meldung { adId, snapshot, updatedAt|createdAt, reasons? }
 * @returns { vertrauen, ampel, gruende: [{id, punkte}], abweichungen, nichtNachrechenbar }
 */
function nachrechnen(meldung) {
  const AC = kern();
  const snapshot = meldung.snapshot ?? {};
  const preis = snapshot.preis;
  const treffer = preis && Number.isInteger(preis.median) && preis.anzahl > 0
    ? {
      imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0,
      suchPreis: { median: preis.median, anzahl: preis.anzahl, kategorie: preis.kategorie ?? null, vonAnderen: preis.vonAnderen === true },
    }
    : null;
  const jetzt = new Date(meldung.updatedAt ?? meldung.createdAt ?? Date.now());
  const ergebnis = AC.rules.bewerte(anzeigeAus(meldung.adId, snapshot), {
    jetzt, treffer, produktbild: snapshot.anzeige?.produktbild ?? null,
  });
  const gruende = [...ergebnis.gruende].map((g) => ({ id: g.id, punkte: g.punkte }));
  const gemeldet = Array.isArray(meldung.reasons) ? meldung.reasons : [];
  const schluessel = (g) => `${g.id}:${g.punkte}`;
  const jetztSet = new Set(gruende.map(schluessel));
  const vorherSet = new Set(gemeldet.map(schluessel));
  return {
    vertrauen: ergebnis.vertrauen,
    ampel: ergebnis.ampel,
    gruende,
    abweichungen: {
      weggefallen: gemeldet.filter((g) => !jetztSet.has(schluessel(g))),
      neu: gruende.filter((g) => !vorherSet.has(schluessel(g))),
    },
    nichtNachrechenbar: gemeldet.filter((g) => NICHT_NACHRECHENBAR.has(g.id)).map((g) => g.id),
  };
}

module.exports = { nachrechnen, anzeigeAus, NICHT_NACHRECHENBAR };
