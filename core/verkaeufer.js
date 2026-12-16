/**
 * "Weitere Anzeigen des Verkäufers": liest die Bestandsliste (alle Anzeigen eines Verkäufers)
 * ohne DOM, weil der Service Worker keinen DOMParser hat. Gespeichert und weitergegeben werden
 * nur wenige Merkmale je Anzeige (ID, Preis, Datum, Neuware ja/nein, Gerät ja/nein, Hash des Vorschaubilds,
 * Satz-Hashes des Textauszugs) –
 * keine Titel, Texte oder Bildadressen.
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});

  const TAG_MS = 24 * 60 * 60 * 1000;

  // Neuware: "NEU", "OVP", "versiegelt" … – aber nicht "wie neu", "neu bezogen", "ohne OVP"
  const NEUWARE = /(?<!\p{L})(neu|neuware|brandneu|nagelneu|fabrikneu|ovp|originalverpackt|versiegelt|eingeschweißt|eingeschweisst|sealed|ungeöffnet|ungeoeffnet|unbenutzt)(?!\p{L})/giu;
  const NICHT_NEU_DAVOR = /(?:wie|fast|nahezu|quasi|praktisch|so\s+gut\s+wie|neuwertig|zustand\s+wie|kein\p{L}*|ohne|nicht|nie)\s*[:\-–]?\s*$/iu;
  const NICHT_NEU_DANACH = /^\s*(?:bezogen|lackiert|gepolstert|aufbereitet|aufgebaut|gestrichen|beschichtet|bespannt|bereift|verpackt\s+wie|gemacht|eingestellt|überholt|ueberholt)(?!\p{L})/iu;
  // Ausdrücklich gebraucht: dann bedeutet "OVP" nur "mit Originalverpackung"
  const GEBRAUCHT = /(?<!\p{L})(?:(?:wie|fast|nahezu|quasi|praktisch|so\s+gut\s+wie)\s+neu|neuwertig\p{L}*|gebraucht\p{L}*|bespielt|getragen|(?<!un)benutzt|gebrauchsspuren)(?!\p{L})/iu;

  const ZEICHEN = { quot: '"', amp: '&', lt: '<', gt: '>', apos: "'", nbsp: ' ' };
  const entschluessele = (text) => String(text ?? '').replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (ganz, code) => {
    if (code[0] !== '#') return ZEICHEN[code.toLowerCase()] ?? ganz;
    return String.fromCodePoint(code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1)));
  });
  const sauber = (text) => entschluessele(text).replace(/\s+/g, ' ').trim();

  /** Wird der Artikel als Neuware angeboten? */
  function istNeuware(text) {
    text = String(text ?? '');
    if (GEBRAUCHT.test(text)) return false;
    for (const treffer of text.matchAll(NEUWARE)) {
      const davor = text.slice(Math.max(0, treffer.index - 25), treffer.index);
      const danach = text.slice(treffer.index + treffer[0].length, treffer.index + treffer[0].length + 25);
      if (!NICHT_NEU_DAVOR.test(davor) && !NICHT_NEU_DANACH.test(danach)) return true;
    }
    return false;
  }

  // Ausdrücklich gebraucht im Text: "gebraucht", "benutzt", "Gebrauchsspuren" – nicht "unbenutzt",
  // "nie benutzt", "keine Gebrauchsspuren", "ohne Gebrauchsspuren"
  const GEBRAUCHT_WORT = /(?<!\p{L})(?:gebraucht\p{L}*|benutzt\p{L}*|gebrauchsspur\p{L}*)(?!\p{L})/giu;
  const NICHT_GEBRAUCHT_DAVOR = /(?:nicht|nie|niemals|kein\p{L}*|ohne)\s+(?:\p{L}+\s+)?$/iu;
  const ZUSTAND_GEBRAUCHT = new Set(['sehr_gut', 'gut', 'in_ordnung']);

  /** Steht im Text ausdrücklich, dass die Ware gebraucht ist (nicht verneint)? */
  function istAusdruecklichGebraucht(text) {
    text = String(text ?? '');
    for (const treffer of text.matchAll(GEBRAUCHT_WORT)) {
      if (!NICHT_GEBRAUCHT_DAVOR.test(text.slice(Math.max(0, treffer.index - 25), treffer.index))) return true;
    }
    return false;
  }

  /**
   * Zustand der eigenen Anzeige für den Preisvergleich:
   * 'neu' (Zustand "Neu" oder Neuware im Text), 'gebraucht' (Zustand "Sehr Gut"/"Gut"/"In Ordnung" oder
   * ausdrücklich gebraucht im Text), sonst 'unbekannt'.
   * @param {{titel?:string, beschreibung?:string, zustand?:string|null}} ad
   */
  function zustandsArt(ad) {
    const text = [ad?.titel, ad?.beschreibung].filter(Boolean).join('\n');
    if (ad?.zustand === 'neu' || istNeuware(text)) return 'neu';
    if (ZUSTAND_GEBRAUCHT.has(ad?.zustand) || istAusdruecklichGebraucht(text)) return 'gebraucht';
    return 'unbekannt';
  }

  /**
   * "Heute, 15:54" / "Gestern, 12:00" / "26.11.2026" → Zeitpunkt (ms), sonst null.
   * Datumsangaben ohne Uhrzeit gelten als Mittag.
   */
  function datumAus(text, jetzt) {
    const t = sauber(text);
    let treffer = t.match(/^(Heute|Gestern)(?:,\s*(\d{1,2}):(\d{2}))?/i);
    if (treffer) {
      const d = new Date(jetzt);
      if (/gestern/i.test(treffer[1])) d.setDate(d.getDate() - 1);
      d.setHours(treffer[2] ? Number(treffer[2]) : 12, treffer[3] ? Number(treffer[3]) : 0, 0, 0);
      return d.getTime();
    }
    treffer = t.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
    return treffer ? new Date(Number(treffer[3]), Number(treffer[2]) - 1, Number(treffer[1]), 12).getTime() : null;
  }

  /** "1.299 € VB" → 129900; "VB", "Zu verschenken" → null */
  function preisAus(text) {
    const t = sauber(text);
    if (!/\d/.test(t)) return null;
    return AC.parser?.euroTextZuCent ? AC.parser.euroTextZuCent(t) : null;
  }

  /**
   * Liest die erste Seite der Bestandsliste.
   * @returns {object|null} null, wenn die Seite nicht als Bestandsliste erkennbar ist
   */
  function lese(html, jetzt = Date.now()) {
    const s = AC.selectors.verkaeuferListe;
    const text = String(html);
    if (!s.seiteErkannt.test(text) && !s.anzeige.test(text)) return null;
    s.anzeige.lastIndex = 0;
    const anzeigen = [...text.matchAll(s.anzeige)].map(([block, adId]) => {
      const titel = sauber((block.match(s.titel) || [])[1]);
      const beschreibung = sauber((block.match(s.beschreibung) || [])[1]);
      const bild = (block.match(s.bild) || [])[1];
      return {
        adId,
        preisCent: preisAus((block.match(s.preis) || [])[1]),
        datum: datumAus((block.match(s.datum) || [])[1], jetzt),
        neuware: istNeuware(`${titel}\n${beschreibung}`),
        // Konsole, Handy, Notebook … (aus dem Titel; der Titel selbst wird nicht gespeichert).
        // Die Kategorie ist hier unbekannt: Konsolen brauchen wie in "Videospiele" einen Hinweis
        // auf die Hardware, damit Spiele ("Zelda … Nintendo Switch") nicht als Gerät zählen.
        geraet: Boolean(AC.suche?.geraeteTyp?.(titel, AC.selectors.kategorien?.videospiele)),
        // Satz-Hashes aus dem Textauszug (abgeschnitten: der letzte Satz zählt nicht)
        saetze: (AC.textHash?.saetze?.(entschluessele((block.match(s.beschreibung) || [])[1]), { abgeschnitten: true, titel }) ?? []).map((x) => x.hash).slice(0, 8),
        // nur zum Hashen, in derselben Größe wie bei den eigenen Fotos; wird nicht gespeichert
        bildUrl: bild ? AC.parser?.bildUrlMitRegel(sauber(bild), AC.selectors.bild.hashRegel) ?? null : null,
      };
    });
    return {
      zeit: jetzt,
      anzeigen,
      // Weitere Seiten gibt es nur bei mehr Anzeigen, als auf eine Seite passen
      unvollstaendig: s.weitereSeiten.test(text),
      privat: s.privat.test(text) ? true : s.gewerblich.test(text) ? false : null,
    };
  }

  /**
   * Kennzahlen für Regeln und Panel.
   * @param {object} liste Ergebnis von lese()
   * @param {number} jetzt
   * @param {object} grenzen { neuTage, auffaelligAbCent, neuwareAbCent }
   */
  function auswerten(liste, jetzt, grenzen) {
    const heute = new Date(jetzt);
    heute.setHours(0, 0, 0, 0);
    // "In den letzten 3 Tagen": heute und die zwei Tage davor
    const grenze = heute.getTime() - (grenzen.neuTage - 1) * TAG_MS;
    const neu = liste.anzeigen.filter((a) => a.datum !== null && a.datum >= grenze);
    const preise = liste.anzeigen.map((a) => a.preisCent).filter((p) => p > 0);
    return {
      anzahl: liste.anzeigen.length,
      neu: neu.length,
      // Günstige Artikel (Kellerräumung) zählen nicht als auffällig
      neuAuffaellig: neu.filter((a) => a.preisCent >= grenzen.auffaelligAbCent).length,
      neuwareTeuer: liste.anzeigen.filter((a) => a.neuware && a.preisCent > grenzen.neuwareAbCent).length,
      preisMin: preise.length ? Math.min(...preise) : null,
      preisMax: preise.length ? Math.max(...preise) : null,
    };
  }

  AC.verkaeuferListe = { lese, auswerten, istNeuware, istAusdruecklichGebraucht, zustandsArt, datumAus };
})();
