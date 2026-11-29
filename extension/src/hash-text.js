/**
 * SimHash (64 Bit) über Wort-3-Gramme mit FNV-1a-64 als Basis-Hash.
 * Ab welcher Hamming-Distanz Texte als gleich gelten, steht im Backend (Matcher.php).
 *
 * In Titeln bleiben Zahlen erhalten, damit "iPhone 12" und "iPhone 15" beim
 * Preisvergleich verschieden sind. Aus Beschreibungen werden sie entfernt, damit
 * eine Kopie mit geändertem Preis oder Datum trotzdem erkannt wird.
 *
 * Beschreibungen werden außerdem von Floskeln befreit ("Privatverkauf, keine
 * Garantie" …), sonst sehen sich verschiedene Artikel mit gleichem Standardsatz
 * zum Verwechseln ähnlich.
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});

  const FNV_START = 0xcbf29ce484222325n;
  const FNV_PRIMZAHL = 0x100000001b3n;
  const MASKE_64 = 0xffffffffffffffffn;
  const GRAMM_LAENGE = 3;
  // Kürzere Beschreibungen ("voll funktionsfähig") sind zu allgemein für einen Vergleich
  const MIN_WOERTER_BESCHREIBUNG = 15;

  /* ---------- Floskeln ---------- */
  // Alle Muster arbeiten auf normalisiertem Text: Kleinbuchstaben, ae/oe/ue/ss,
  // ohne Zahlen und Satzzeichen ("Nichtraucher-Haushalt" → "nichtraucher haushalt").
  // Änderungen hier verändern die Hashes: Alte Einträge in der Datenbank passen dann schlechter.

  // Worauf man bei einem Privatverkauf verzichtet
  const RECHT = '(?:garantie|gewaehrleistung|ruecknahme|rueckgabe|umtausch|(?:rueck)?erstattung'
    + '|sachmae?ngelhaftung|sachmangelhaftung|haftung|reklamation(?:en)?)(?:s?(?:rechte?s?|anspruch|ansprueche))?';
  const VERNEINUNG = '(?:keine?[mnrs]?|ohne|ausschluss)(?: (?:von|der|des|die|jede[rmns]?|jegliche[rmns]?|saemtliche[rmns]?|weitere[rmns]?))?';
  const VERBINDER = '(?: (?:und|oder|noch|sowie|bzw|auch))?';

  const FLOSKELN = [
    // Privatverkauf
    '(?:reine[rn]? )?privat ?(?:verkauf|angebot)(?:s|es)?',
    'privater verkauf',
    '(?:verkauf )?von privat(?: an privat)?',
    '(?:nach |laut |aufgrund (?:des )?)?(?:neue[mnrs]? )?eu rechts?',
    // keine Garantie / Gewährleistung / Rücknahme
    `(?:unter )?${VERNEINUNG} ${RECHT}(?:${VERBINDER}(?: ${VERNEINUNG})? ${RECHT})*(?: (?:ausgeschlossen|moeglich))?`,
    `${RECHT}(?:${VERBINDER} ${RECHT})*(?: (?:ist|sind|wird|werden))?(?: (?:leider|daher|somit))? (?:ausgeschlossen|nicht moeglich)`,
    // Haushalt
    '(?:(?:aus|in) (?:einem |unserem |meinem )?)?(?:(?:(?:haus)?tierfrei(?:e[mnrs]?)?|rauchfrei(?:e[mnrs]?)?|nicht ?raucher|(?:haus)?tier|hunde|katzen)(?: und)? ?)+haushalt(?:es|s)?',
    '(?:(?:haus)?tierfrei|rauchfrei)(?:e[mnrs]?)?',
    'nicht ?raucher',
    'keine (?:haus)?tiere(?: im haushalt)?',
    // Versand und Abholung
    '(?:der )?versand(?:kosten)? (?:erfolgt |geht |gehen )?(?:auf kosten|zu lasten) (?:des |der )?kaeufer(?:s|in)?',
    '(?:die )?versandkosten (?:traegt|uebernimmt|zahlt|bezahlt) (?:der |die )?kaeufer(?:in)?',
    '(?:der |die )?kaeufer(?:in)? (?:traegt|uebernimmt|zahlt|bezahlt) (?:die )?versand(?:kosten)?',
    '(?:zzgl|zuzueglich|plus) (?:der )?versand(?:kosten)?',
    '(?:(?:ein )?(?:versicherter )?versand(?: ist| waere)?(?: auch| gerne| ebenfalls)* )?gegen (?:aufpreis|(?:versand)?kostenuebernahme|uebernahme der (?:versand)?kosten)(?: moeglich)?',
    '(?:(?:auch )?(?:ein )?(?:versicherter )?versand(?: ist| waere)?(?: auch| gerne| ebenfalls)* moeglich)',
    '(?:nur )?(?:an )?selbst ?abhol(?:ung|er)(?: bevorzugt| moeglich)?',
    '(?:nur )?abholung(?: ist| waere)?(?: auch| gerne)? (?:bevorzugt|moeglich|erwuenscht)',
    'nur abholung',
    'bar(?:zahlung)? bei abholung',
    // Schlussformeln
    'bei (?:weiteren )?(?:fragen|interesse)(?: (?:einfach|bitte|gerne|gern))*(?: (?:melden|schreiben|anschreiben|fragen))?',
    '(?:der )?preis ist verhandelbar|verhandlungsbasis|festpreis',
    '(?:schaut|schauen sie)(?: (?:auch|gerne|gern|mal))*(?: (?:in|bei))? meine (?:anderen|weiteren) anzeigen(?: (?:an|rein|vorbei))?',
    '(?:siehe|wie auf den) (?:fotos|bildern?)(?: (?:zu sehen|ersichtlich))?',
  ].map((muster) => new RegExp(`\\b(?:${muster})\\b`, 'g'));

  // Bleiben in einem Satz mit Floskel nur solche Wörter übrig, fällt der ganze Satz weg
  const FUELLWOERTER = new Set(('aber als also am an artikel auch auf aufgrund aus ausgeschlossen ausschluss bei beim '
    + 'beachten bitte da daher damit dar darauf das dass dem den der des deshalb die dies diese dieser dieses du '
    + 'ein eine einem einen einer erfolgt es fuer gegen gekauft gelten gern gerne gesetzlich gesetzlichen gilt '
    + 'handelt hier hin ich ihr im in ist jede jeder jegliche jeglicher kauf kein keine keinen leider man mein '
    + 'meine meinem mit moeglich muss natuerlich neu neuen nicht noch nur oder ohne sich sie sind so somit sowie '
    + 'stammt kommt um und uns unser unserem verkauf verkaufe verkauft von vom wegen weise wir wird werden ware '
    + 'wie zu zum zur').split(' '));

  const UMLAUTE = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };
  const encoder = new TextEncoder();

  /** Kleinbuchstaben, Umlaute ausgeschrieben, ohne Satzzeichen und (außer bei Titeln) ohne Zahlen. */
  function normalisiere(text, { zahlenBehalten = false } = {}) {
    return String(text ?? '')
      .normalize('NFC')
      .toLowerCase()
      .replace(/[äöüß]/g, (zeichen) => UMLAUTE[zeichen])
      .normalize('NFD')
      .replace(/\p{M}+/gu, '')
      .replace(zahlenBehalten ? /[^\p{L}\p{Nd}]+/gu : /[^\p{L}]+/gu, ' ')
      .trim();
  }

  /** Entfernt die Floskeln aus einem normalisierten Satz. */
  function ohneFloskelnImSatz(satz) {
    let rest = satz;
    for (const muster of FLOSKELN) rest = rest.replace(muster, ' ');
    if (rest === satz) return satz;
    const woerter = rest.split(' ').filter(Boolean);
    return woerter.every((wort) => FUELLWOERTER.has(wort)) ? '' : woerter.join(' ');
  }

  /** @returns {string} normalisierte Beschreibung ohne Floskeln */
  function ohneFloskeln(text) {
    return String(text ?? '')
      // Der Punkt einer Abkürzung ("zzgl. Versand") beendet keinen Satz
      .replace(/\b(zzgl|inkl|exkl|bzw|evtl|ggf|ca)\./gi, '$1 ')
      .split(/[.!?;•*|\n\r]+/)
      .map((satz) => ohneFloskelnImSatz(normalisiere(satz)))
      .filter(Boolean)
      .join(' ');
  }

  function fnv1a64(text) {
    let hash = FNV_START;
    for (const byte of encoder.encode(text)) {
      hash = ((hash ^ BigInt(byte)) * FNV_PRIMZAHL) & MASKE_64;
    }
    return hash;
  }

  /** Wort-3-Gramme; sehr kurze Texte bilden ein einziges Gramm. */
  function gramme(woerter) {
    if (woerter.length <= GRAMM_LAENGE) return woerter.length ? [woerter.join(' ')] : [];
    return woerter.slice(0, woerter.length - GRAMM_LAENGE + 1)
      .map((_, i) => woerter.slice(i, i + GRAMM_LAENGE).join(' '));
  }

  /** @returns {string|null} 16-stelliger Hex-String, null bei leerem oder zu kurzem Text */
  function simHash(text, { minWoerter = 1, zahlenBehalten = false } = {}) {
    const normal = normalisiere(text, { zahlenBehalten });
    const woerter = normal ? normal.split(' ') : [];
    if (woerter.length < minWoerter) return null;
    const stimmen = new Int32Array(64);
    for (const gramm of gramme(woerter)) {
      let hash = fnv1a64(gramm);
      for (let bit = 0; bit < 64; bit++, hash >>= 1n) stimmen[bit] += hash & 1n ? 1 : -1;
    }
    let ergebnis = 0n;
    for (let bit = 0; bit < 64; bit++) {
      if (stimmen[bit] > 0) ergebnis |= 1n << BigInt(bit);
    }
    return ergebnis.toString(16).padStart(16, '0');
  }

  // Titelwörter einzeln: für den Preisvergleich über eine Variante ("alle Wörter von
  // 'switch 2 zelda edition' im Titel"). Vorsilbe, damit die Werte nicht mit anderen Hashes übereinstimmen.
  const MAX_TITELWOERTER = 20;
  const wortHash = (wort) => fnv1a64(`w:${wort}`).toString(16).padStart(16, '0');

  /** Hashes der normalisierten Wörter (mit Zahlen), ohne Doppelte, höchstens 20. */
  function wortHashes(text) {
    const woerter = normalisiere(text, { zahlenBehalten: true }).split(' ').filter(Boolean);
    return [...new Set(woerter)].slice(0, MAX_TITELWOERTER).map(wortHash);
  }

  /* ---------- Satz-Fingerabdrücke ---------- */

  // Kürzere Sätze ("Bei Fragen gerne melden") stehen in zu vielen Anzeigen
  const MIN_SATZ_WOERTER = 8;
  const MAX_SAETZE = 30;

  /**
   * Zerlegt einen Text in Sätze und bildet je Satz einen Hash (normalisiert, ohne Zahlen und
   * Floskeln, mindestens 8 Wörter). Der Satz selbst bleibt im Browser (Anzeige im Panel).
   * @param {boolean} [optionen.abgeschnitten] Auszug, der mitten im Satz endet ("…"): Der letzte,
   *   unvollständige Satz zählt nicht
   * @returns {{hash:string, satz:string}[]} ohne Doppelte, höchstens 30
   */
  // Steckbrief-Zeilen "Bezeichnung: Wert" sind Produktangaben, keine Textbausteine
  const STECKBRIEF = /^[-–•*·✓✔✅➤►▶]?\s*([\p{L}][\p{L} ./&()-]{0,30}?)\s*:\s*(\S.*)$/u;
  const STECKBRIEF_BEZEICHNUNGEN = new Set(('titel name produkt artikel plattform system konsole zustand farbe groesse '
    + 'modell marke hersteller typ speicher speicherplatz kapazitaet lieferumfang inhalt zubehoer version edition '
    + 'genre sprache sprachen altersfreigabe usk pegi fsk erscheinungsjahr baujahr jahrgang region akku akkukapazitaet '
    + 'display bildschirm prozessor cpu grafikkarte gpu ram arbeitsspeicher festplatte ssd hdd gewicht masse abmessungen '
    + 'material laenge breite hoehe leistung anschluesse anschluss betriebssystem garantie rechnung ean isbn autor verlag '
    + 'format laufzeit spieler kategorie').split(' '));
  // Aufzählungspunkte unter 12 Wörtern ("- OVP vorhanden", "• 2 Controller")
  const AUFZAEHLUNG = /^\s*(?:[-–•*·✓✔✅➤►▶]|\d{1,2}[.)])\s+/u;
  const MAX_AUFZAEHLUNG_WOERTER = 12;

  /** Steckbrief-Zeile: bekannte Bezeichnung oder kurze Angabe (unter 12 Wörtern) hinter höchstens 3 Wörtern. */
  function istSteckbrief(zeile) {
    const treffer = zeile.match(STECKBRIEF);
    if (!treffer) return false;
    const bezeichnung = normalisiere(treffer[1]);
    if (!bezeichnung || bezeichnung.split(' ').length > 3) return false;
    return bezeichnung.split(' ').some((wort) => STECKBRIEF_BEZEICHNUNGEN.has(wort))
      || normalisiere(treffer[2]).split(' ').filter(Boolean).length < MAX_AUFZAEHLUNG_WOERTER;
  }

  /**
   * @param {string} [optionen.titel] Titel der Anzeige: Seine Wörter zählen nicht (Produktangaben
   *   wie "The Legend of Zelda: Tears of the Kingdom" sind kein Textbaustein) und fehlen im Hash
   */
  function saetze(text, { abgeschnitten = false, titel = '' } = {}) {
    let roh = String(text ?? '')
      .replace(/<br\s*\/?>/gi, '\n')
      // Der Punkt einer Abkürzung ("zzgl. Versand", "ca. 2 Jahre") beendet keinen Satz
      .replace(/\b(zzgl|inkl|exkl|bzw|evtl|ggf|ca|z\.b|u\.a|usw|etc|bspw|ggü|nr|str)\./gi, '$1 ');
    if (abgeschnitten) {
      roh = roh.replace(/(?:\.{2,}|…)\s*$/, '');
      const ende = Math.max(roh.lastIndexOf('.'), roh.lastIndexOf('!'), roh.lastIndexOf('?'), roh.lastIndexOf('\n'));
      roh = ende >= 0 ? roh.slice(0, ende + 1) : '';
    }
    const titelWoerter = new Set(normalisiere(titel).split(' ').filter(Boolean));
    const gesehen = new Set();
    const ergebnis = [];
    for (const zeile of roh.split(/[\n\r]+/)) {
      if (!zeile.trim() || istSteckbrief(zeile.trim())) continue;
      // Kurze Aufzählungspunkte sind meist Ausstattungsangaben
      if (AUFZAEHLUNG.test(zeile) && normalisiere(zeile).split(' ').filter(Boolean).length < MAX_AUFZAEHLUNG_WOERTER) continue;
      for (const teil of zeile.split(/(?<=[.!?])\s+|[•*|;]+/)) {
        const satz = teil.replace(/\s+/g, ' ').trim();
        // Wörter des Titels fallen weg, danach müssen noch 8 Wörter übrig sein
        const woerter = ohneFloskelnImSatz(normalisiere(satz)).split(' ').filter((wort) => wort && !titelWoerter.has(wort));
        if (woerter.length < MIN_SATZ_WOERTER) continue;
        const hash = fnv1a64(`s:${woerter.join(' ')}`).toString(16).padStart(16, '0');
        if (gesehen.has(hash)) continue;
        gesehen.add(hash);
        ergebnis.push({ hash, satz });
        if (ergebnis.length >= MAX_SAETZE) return ergebnis;
      }
    }
    return ergebnis;
  }

  AC.textHash = {
    saetze,
    normalisiere,
    fnv1a64,
    simHash,
    wortHash: (wort) => wortHash(normalisiere(wort, { zahlenBehalten: true })),
    wortHashes,
    titelHash: (titel) => simHash(titel, { zahlenBehalten: true }),
    ohneFloskeln,
    // Verglichen wird nur, wenn nach dem Filtern noch genug Text übrig ist
    beschreibungsHash: (beschreibung) => simHash(ohneFloskeln(beschreibung), { minWoerter: MIN_WOERTER_BESCHREIBUNG }),
  };
})();
