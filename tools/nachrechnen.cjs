/**
 * Rechnet eine Rückmeldung aus ihrer Momentaufnahme mit den aktuellen Regeln (core/rules.js) nach.
 * Genutzt von tools/meldungen.mjs und tests/node/meldungsfaelle.cjs.
 *
 * Seit Erweiterung 1.2.0 stehen die Gegen-Anzeigen der Foto-, Text- und Satz-Gründe in der
 * Momentaufnahme (snapshot.treffer: Anzeigen-ID, Art, bei Fotos der Abstand und seit Erweiterung 1.6.0 /
 * App 1.7.0 die Bit-Wechsel des eigenen Fotos). Daraus werden die
 * Treffer für die Regeln nachgebaut, so greifen auch neue Grenzen (z. B. Foto-Abstand unter 30 €);
 * fällt ein Treffer dadurch weg, steht das in trefferWeg. Ältere Meldungen ohne snapshot.treffer
 * werden ohne Treffer nachgerechnet (ohneTreffer). Treffer der Verkäuferliste stehen nie in der
 * Momentaufnahme (NICHT_NACHRECHENBAR); der Preisvergleich über den Titel lässt sich nachrechnen.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WURZEL = path.resolve(__dirname, '..');
const KERN = ['selectors.js', 'parser.js', 'verkaeufer.js', 'hash-text.js', 'hash-image.js', 'suche.js', 'rules.js'];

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
    zustand: a.zustand ?? null,
  };
}

const FOTO_ARTEN = ['foto-fremder-verkaeufer', 'foto-original', 'herstellerfoto', 'foto-gleicher-verkaeufer'];
const TEXT_ARTEN = ['text-fremder-verkaeufer', 'textbaustein', 'text-gleicher-verkaeufer'];
const istId = (x) => /^\d{6,20}$/.test(String(x ?? ''));

/**
 * Treffer für rules.bewerte aus snapshot.treffer. Bekannt sind nur Anzeigen-ID, Art und (bei Fotos)
 * Abstand, deshalb: alle Fotos gelten als dasselbe eigene Foto; "fremder Verkäufer"/"Original" =
 * ein Verkäufer, "Herstellerfoto" = je Anzeige ein Verkäufer. Wie viele Sätze ein Textbaustein
 * hatte, steht nur in den gemeldeten Punkten (+25 = mehrere).
 * Ein "Original"-Treffer mit älterer Gegen-Anzeige kann nicht vom eigenen Foto stammen (dann wäre die
 * Gegen-Anzeige das Original), sondern nur aus der Verkäuferliste: Er wird nicht nachgebaut und zählt
 * als nicht nachrechenbar.
 * @returns {{imageMatches, textMatches, satzTreffer, arten: Set<string>}|null} null ohne snapshot.treffer
 */
/** "Original"-Treffer, dessen Gegen-Anzeige älter ist: stammt aus der Verkäuferliste */
const ausVerkaeuferliste = (x, eigeneId) => x.art === 'foto-original' && istId(eigeneId) && BigInt(x.adId) < BigInt(eigeneId);

/**
 * Foto-Grenze für einen Treffer aus der Momentaufnahme: mit "wechsel" (ab Erweiterung 1.6.0 / App 1.7.0)
 * nach der Bildstruktur des eigenen Fotos, sonst die allgemeine Grenze. Die Struktur des fremden Fotos
 * ist unbekannt; das prüft im Betrieb das Backend.
 */
const fotoGrenze = (x, bildHash) => (Number.isInteger(x?.wechsel) ? bildHash.grenzeFuerWechsel(x.wechsel) : bildHash.MAX_ABSTAND);
const ueberGrenze = (x, bildHash) => Boolean(bildHash) && Number.isInteger(x?.distanz) && x.distanz > fotoGrenze(x, bildHash);

function trefferAus(snapshotTreffer, gemeldet, PUNKTE, eigeneId = null, bildHash = null) {
  if (!snapshotTreffer || typeof snapshotTreffer !== 'object') return null;
  const fotos = (Array.isArray(snapshotTreffer.fotos) ? snapshotTreffer.fotos : [])
    .filter((x) => istId(x?.adId) && FOTO_ARTEN.includes(x.art) && !ausVerkaeuferliste(x, eigeneId));
  const texte = (Array.isArray(snapshotTreffer.texte) ? snapshotTreffer.texte : []).filter((x) => istId(x?.adId) && TEXT_ARTEN.includes(x.art));
  const imageMatches = fotos.map((x, i) => ({
    adId: String(x.adId), sameSeller: x.art === 'foto-gleicher-verkaeufer',
    ...(Number.isInteger(x.distanz) ? { distance: x.distanz } : {}),
    quelle: 'db', sellerRef: x.art === 'herstellerfoto' ? i + 1 : 1, photos: ['foto-1'],
    // Über der Foto-Grenze: wie das Backend als "simple" markieren, zählt dann nicht
    ...(ueberGrenze(x, bildHash) ? { simple: true } : {}),
  }));
  const textMatches = texte.filter((x) => x.art !== 'textbaustein')
    .map((x) => ({ adId: String(x.adId), sameSeller: x.art === 'text-gleicher-verkaeufer', distance: 0 }));
  const bausteinIds = texte.filter((x) => x.art === 'textbaustein').map((x) => String(x.adId));
  const bausteinPunkte = gemeldet.find((g) => g.id === 'textbaustein')?.punkte;
  const saetze = !bausteinIds.length ? 0 : bausteinPunkte >= PUNKTE.textbausteine ? 2 : 1;
  const satzTreffer = Array.from({ length: saetze }, (_, i) => ({ hash: `satz-${i + 1}`, sellers: 1, adIds: bausteinIds, satz: '(Satz aus der Meldung)' }));
  return { imageMatches, textMatches, satzTreffer, arten: new Set([...fotos, ...texte].map((x) => x.art)) };
}

/**
 * Warum Treffer mit den aktuellen Regeln wegfallen, als kurze Texte.
 * Ein Foto-Treffer über der Grenze für günstige Artikel wird mit Preisgrenze und Abstand genannt.
 */
function trefferWegfall(snapshotTreffer, ad, gruendeJetzt, AC) {
  const G = AC.rules.GRENZEN;
  const ids = new Set(gruendeJetzt.map((g) => g.id));
  const billig = ad.preisCent > 0 && ad.preisCent < G.billigFotoUnterCent;
  const grenze = `unter ${(G.billigFotoUnterCent / 100).toLocaleString('de-DE')} €`;
  const weg = [];
  for (const x of Array.isArray(snapshotTreffer?.fotos) ? snapshotTreffer.fotos : []) {
    if (!istId(x?.adId) || !FOTO_ARTEN.includes(x.art) || ausVerkaeuferliste(x, ad.anzeigenId)) continue;
    const abstand = Number.isInteger(x.distanz) ? x.distanz : null;
    if (billig && abstand !== null && abstand > G.billigFotoMaxDistanz) weg.push(`Foto-Treffer fällt weg (${grenze}, Abstand ${abstand})`);
    else if (ueberGrenze(x, AC.bildHash)) {
      const struktur = Number.isInteger(x.wechsel) ? `, ${x.wechsel} Bit-Wechsel` : '';
      weg.push(`Foto-Treffer fällt weg (Abstand ${abstand}, Grenze ${fotoGrenze(x, AC.bildHash)}${struktur})`);
    }
    else if (!ids.has(x.art) && x.art !== 'foto-gleicher-verkaeufer') weg.push(`Foto-Treffer fällt weg (Abstand ${abstand ?? '?'})`);
  }
  for (const x of Array.isArray(snapshotTreffer?.texte) ? snapshotTreffer.texte : []) {
    if (istId(x?.adId) && TEXT_ARTEN.includes(x.art) && x.art !== 'text-gleicher-verkaeufer' && !ids.has(x.art)) weg.push(`Text-Treffer fällt weg (${x.art})`);
  }
  return [...new Set(weg)];
}

/**
 * @param meldung { adId, snapshot, updatedAt|createdAt, reasons? }
 * @returns { vertrauen, ampel, gruende: [{id, punkte}], abweichungen, nichtNachrechenbar,
 *   mitTreffer, ohneTreffer, trefferWeg: string[] }
 *   mitTreffer: snapshot.treffer war vorhanden und wurde genutzt; ohneTreffer: ältere Meldung ohne
 *   snapshot.treffer, deren Foto-/Text-Gründe nicht nachgerechnet werden konnten
 */
function nachrechnen(meldung) {
  const AC = kern();
  const snapshot = meldung.snapshot ?? {};
  const preis = snapshot.preis;
  const gemeldet = Array.isArray(meldung.reasons) ? meldung.reasons : [];
  const ausSnapshot = trefferAus(snapshot.treffer, gemeldet, AC.rules.PUNKTE, meldung.adId, AC.bildHash);
  // Bei einer Foto-Preisgruppe fehlen die Einzelpreise. Keine Gegenanzeigen erfinden.
  const fotoPreisAusMeldung = Number.isInteger(preis?.fotoMedian) && preis.fotoMedian > 0 && preis.fotoMedian <= 2_000_000_000
    && Number.isInteger(preis.fotoAnzahl) && preis.fotoAnzahl >= AC.rules.GRENZEN.fotoPreisMin && preis.fotoAnzahl <= 100_000
    ? { median: preis.fotoMedian, anzahl: preis.fotoAnzahl } : null;
  const suchPreis = preis && Number.isInteger(preis.median) && preis.anzahl > 0
    ? { median: preis.median, anzahl: preis.anzahl, kategorie: preis.kategorie ?? null, vonAnderen: preis.vonAnderen === true }
    : null;
  const mitTrefferListe = ausSnapshot && (ausSnapshot.imageMatches.length || ausSnapshot.textMatches.length || ausSnapshot.satzTreffer.length);
  const treffer = fotoPreisAusMeldung || suchPreis || mitTrefferListe
    ? {
      imageMatches: ausSnapshot?.imageMatches ?? [], textMatches: ausSnapshot?.textMatches ?? [],
      satzTreffer: ausSnapshot?.satzTreffer ?? [], priceMedian: null, priceCount: 0, suchPreis,
    }
    : null;
  const jetzt = new Date(meldung.updatedAt ?? meldung.createdAt ?? Date.now());
  const ad = anzeigeAus(meldung.adId, snapshot);
  const ergebnis = AC.rules.bewerte(ad, {
    jetzt, treffer, fotoPreisAusMeldung, produktbild: snapshot.anzeige?.produktbild ?? null,
  });
  const gruende = [...ergebnis.gruende].map((g) => ({ id: g.id, punkte: g.punkte }));
  const abgedeckt = ausSnapshot?.arten ?? new Set();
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
    // Die zweite Variante von „gehacktes Konto“ braucht die damalige Verkäuferliste.
    nichtNachrechenbar: gemeldet.filter((g) => (NICHT_NACHRECHENBAR.has(g.id) && !abgedeckt.has(g.id))
      || (g.id === 'gehacktes-konto' && !jetztSet.has(schluessel(g)))).map((g) => g.id),
    mitTreffer: Boolean(ausSnapshot),
    ohneTreffer: !ausSnapshot && gemeldet.some((g) => FOTO_ARTEN.includes(g.id) || TEXT_ARTEN.includes(g.id)),
    trefferWeg: ausSnapshot ? trefferWegfall(snapshot.treffer, ad, gruende, AC) : [],
  };
}

module.exports = { nachrechnen, anzeigeAus, trefferAus, NICHT_NACHRECHENBAR };
