/**
 * Ablauf einer Prüfung, gemeinsam für Erweiterung (Content Script) und App:
 * Zustand je geöffneter Anzeige, Datenbank-Abgleich, Satz-Fingerabdrücke, Preisvergleich
 * und weitere Anzeigen des Verkäufers – jeweils auf Klick, automatisch oder aus dem Speicher.
 * Die eigentliche Arbeit macht der Hintergrunddienst (core/dienst.js); erreicht wird er über
 * sende(nachricht): in der Erweiterung per Nachricht an den Service Worker, in der App direkt.
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});

  // Kurz warten, bis die Seite vollständig gelesen ist, bevor der Server gefragt wird
  const ABGLEICH_VERZOEGERUNG_MS = 1500;
  // Die automatische Verkäuferliste startet so viel später, damit der Preisvergleich zuerst sucht
  const VERKAEUFER_NACHLAUF_MS = 2000;

  function leererZustand(anzeigenId) {
    return {
      anzeigenId, titel: null, daten: null, ergebnis: null, signatur: null, wartetSeit: Date.now(),
      abgleichGeplant: false, abgleich: null, suche: null, autoOffen: false,
      verkaeufer: null, verkaeuferAutoOffen: false,
    };
  }

  /* ---------- Auswertung (ohne Seiteneffekte) ---------- */

  /**
   * Vergleichspreise aus der Suche und – bei einer Variante aus der Beschreibung – aus der
   * Datenbank (Anzeigen mit allen Wörtern der Variante im Titel), ohne doppelte Anzeigen.
   * @returns {{median, anzahl, ausDatenbank, kategorie, angebote}|null} angebote: die genutzten
   *   Vergleichsangebote, nach Nähe zum Median sortiert
   */
  function vereintePreise({ abgleich, suche, anzeigenId }) {
    const pv = suche?.daten?.preisvergleich;
    // Marktpreis anderer Nutzer: nur Median und Anzahl, keine einzelnen Angebote
    if (pv?.vonAnderen) return pv.anzahl ? { median: pv.median, anzahl: pv.anzahl, ausDatenbank: 0, angebote: [], kategorie: pv.kategorie, vonAnderen: true } : null;
    const datenbank = abgleich?.treffer?.variantPrices ?? [];
    // Ältere gespeicherte Suchen haben keine Einzelpreise
    if (!Array.isArray(pv?.preise) && !datenbank.length) return pv?.anzahl ? pv : null;
    const angebote = new Map((pv?.preise ?? []).map((p) => [String(p.adId), p]));
    for (const p of datenbank) {
      const id = String(p.adId);
      if (id === String(anzeigenId) || angebote.has(id) || !(p.priceCents > 0)) continue;
      angebote.set(id, { adId: id, cent: p.priceCents, ausDatenbank: true });
    }
    // Gebrauchte Anzeige, vergleichbar wären nur Neuware-Angebote: für die Info-Zeile merken
    const nurNeuware = pv?.nurNeuware === true;
    if (!angebote.size) return nurNeuware ? { median: null, anzahl: 0, angebote: [], kategorie: pv.kategorie, ausDatenbank: 0, nurNeuware } : null;
    const { median, anzahl, eintraege } = AC.suche.bereinigeAngebote([...angebote.values()]);
    // kategorie: Die Datenbank vergleicht nur innerhalb derselben Kategorie
    return {
      median, anzahl, angebote: eintraege, kategorie: pv ? pv.kategorie : 'datenbank',
      ausDatenbank: eintraege.filter((e) => e.ausDatenbank).length, nurNeuware,
    };
  }

  /** Satz-Treffer mit dem Satz aus der eigenen Anzeige (für den Grund im Panel). */
  function satzTreffer({ saetze, daten }) {
    if (!saetze?.length || !daten) return [];
    const eigene = new Map(AC.textHash.saetze(daten.beschreibung, { titel: daten.titel }).map((s) => [s.hash, s.satz]));
    return saetze.filter((s) => eigene.has(s.hash)).map((s) => ({ ...s, satz: eigene.get(s.hash) }));
  }

  /** Treffer aus Datenbank-Abgleich und Suche für die Bewertung zusammenführen. */
  function alleTreffer({ abgleich, suche, verkaeufer, anzeigenId, saetze, daten }) {
    const datenbank = abgleich?.treffer;
    // Ohne bekannten Verkäufer könnte ein Treffer von ihm selbst stammen, dann zählt er nicht
    const fotos = suche?.daten?.verkaeuferBekannt
      ? suche.daten.treffer.filter((x) => x.gleichesFoto)
        .map((x) => ({
          adId: x.adId, sameSeller: x.gleicherVerkaeufer, distance: x.distanz,
          quelle: 'suche', sellerRef: x.verkaeufer, photos: x.fotos,
          // für den Preisvergleich über gleiche Fotos
          titel: x.titel, preisCent: x.preis ? AC.parser.euroTextZuCent(x.preis) : null,
        }))
      : [];
    const suchPreis = vereintePreise({ abgleich, suche, anzeigenId });
    const verkaeuferListe = verkaeufer?.status === 'fertig' ? verkaeufer.daten : null;
    const saetzeGleich = satzTreffer({ saetze, daten });
    if (!datenbank && !fotos.length && !suchPreis && !verkaeuferListe && !saetzeGleich.length) return null;
    return {
      satzTreffer: saetzeGleich,
      textMatches: [], priceMedian: null, priceCount: 0, ...datenbank,
      imageMatches: [...(datenbank?.imageMatches ?? []), ...fotos],
      suchPreis,
      verkaeuferListe,
    };
  }

  /** Bewertung der Anzeige mit allem, was bisher bekannt ist. */
  const bewerte = (zustand) => AC.rules.bewerte(zustand.daten, { treffer: alleTreffer(zustand), produktbild: zustand.produktbild });

  // Gründe, deren Gegen-Anzeigen (nur Anzeigen-IDs) in die Rückmeldung kommen
  const FOTO_GRUENDE = ['foto-fremder-verkaeufer', 'foto-original', 'herstellerfoto', 'foto-gleicher-verkaeufer'];
  const TEXT_GRUENDE = ['text-fremder-verkaeufer', 'textbaustein', 'text-gleicher-verkaeufer'];
  const MAX_TREFFER = 10;

  /**
   * Gegen-Anzeigen der Foto-, Text- und Satz-Gründe für die Rückmeldung: bei Fotos Anzeigen-ID,
   * Hamming-Distanz (oder null), Bit-Wechsel des eigenen Fotos (falls bekannt) und Art, bei Texten und Sätzen Anzeigen-ID und Art (= Grund-ID,
   * z. B. "textbaustein" für einen Satz). Keine Personendaten, nur Nummern.
   * @returns {{fotos: object[], texte: object[]}|null}
   */
  function trefferDetails(gruende) {
    const sammle = (arten, mitDistanz) => gruende.filter((g) => arten.includes(g.id)).flatMap((g) => (g.anzeigen ?? [])
      .filter((a) => /^\d{6,20}$/.test(String(a.adId)))
      .map((a) => ({
        adId: String(a.adId),
        ...(mitDistanz ? { distanz: Number.isInteger(a.distanz) ? a.distanz : null } : {}),
        // Bit-Wechsel des eigenen Fotos (0–56), nur bei Fotos und wenn bekannt
        ...(mitDistanz && Number.isInteger(a.wechsel) ? { wechsel: a.wechsel } : {}),
        art: g.id,
      }))).slice(0, MAX_TREFFER);
    const fotos = sammle(FOTO_GRUENDE, true);
    const texte = sammle(TEXT_GRUENDE, false);
    return fotos.length || texte.length ? { fotos, texte } : null;
  }

  /**
   * Inhalt einer Rückmeldung: Score, Gründe (IDs und Punkte) und eine Momentaufnahme der
   * ausgelesenen Anzeige, damit sich der Fall auch nach Löschung der Anzeige nachrechnen lässt.
   * Nicht enthalten: Verkäufername, Nutzernummer, Fotos und Bildadressen (die Foto-Hashes ergänzt
   * der Dienst). Vom Namen wird nur festgehalten, ob er allgemein ist ("Privat").
   */
  function baueMeldung(zustand, { verdict, comment = '' }) {
    const { daten, ergebnis } = zustand;
    const v = daten.verkaeufer || {};
    const zahl = (wert) => (Number.isInteger(wert) ? wert : null);
    const janein = (wert) => (typeof wert === 'boolean' ? wert : null);
    const preis = vereintePreise(zustand);
    const woerter = zustand.suche?.daten?.woerter;
    const fotoGruppe = ergebnis.preisBasis?.art === 'foto' ? ergebnis.preisBasis : null;
    return {
      verdict,
      comment: String(comment ?? '').slice(0, 300),
      score: ergebnis.vertrauen,
      reasons: ergebnis.gruende.slice(0, 40).map((g) => ({ id: g.id, punkte: g.punkte })),
      snapshot: {
        anzeige: {
          titel: String(daten.titel ?? '').slice(0, 200),
          preisCent: zahl(daten.preisCent),
          preisTyp: daten.preisTyp ?? null,
          preisVorherCent: zahl(daten.preisVorherCent),
          eingestellt: daten.eingestellt ?? null,
          kategorie: Array.isArray(daten.kategorie) ? daten.kategorie.slice(0, 8).map((k) => String(k).slice(0, 80)) : null,
          kategorieId: daten.kategorieId != null ? String(daten.kategorieId) : null,
          beschreibung: String(daten.beschreibung ?? '').slice(0, 6000),
          bilderAnzahl: Math.min(daten.bilder?.length ?? 0, 100),
          fotoHashes: [],
          produktbild: janein(zustand.produktbild),
          abzeichen: Array.isArray(daten.abzeichen) ? daten.abzeichen.slice(0, 10).map((a) => String(a).slice(0, 60)) : null,
          versandMoeglich: janein(daten.versandMoeglich),
          nurAbholung: janein(daten.nurAbholung),
          sicherBezahlen: janein(daten.sicherBezahlen),
          zustand: typeof daten.zustand === 'string' ? daten.zustand : null,
        },
        konto: {
          aktivSeit: v.aktivSeit ?? null,
          gewerblich: janein(v.gewerblich),
          impressum: janein(v.impressum),
          anzeigenOnline: zahl(v.anzeigenOnline),
          bewertungen: zahl(v.bewertungen),
          allgemeinerName: AC.rules.istAllgemeinerName(v.name),
        },
        preis: preis || fotoGruppe ? {
          median: zahl(preis?.median),
          anzahl: zahl(preis?.anzahl) ?? 0,
          kategorie: preis?.kategorie != null ? String(preis.kategorie) : null,
          suchanfrage: Array.isArray(woerter) ? woerter.join(' ').slice(0, 200) : '',
          vonAnderen: preis?.vonAnderen === true,
          fotoMedian: zahl(fotoGruppe?.median),
          fotoAnzahl: zahl(fotoGruppe?.anzahl),
        } : null,
        treffer: trefferDetails(ergebnis.gruende),
      },
    };
  }

  /** Anzeigendaten für den Hintergrunddienst, mit der Bildgröße zum Hashen. */
  const fuerHintergrund = (daten) => ({
    ...daten,
    bilder: daten.bilder?.map((url) => AC.parser.bildUrlMitRegel(url, AC.selectors.bild.hashRegel)) ?? null,
  });

  /* ---------- Ablauf ---------- */

  /**
   * @param sende       async (nachricht) → Antwort des Hintergrunddienstes oder null
   * @param plane       neu bewerten und zeichnen (gedrosselt)
   * @param gueltig     (ziel) → true, solange ziel die angezeigte Anzeige ist und alles läuft
   * @param sichtbar    () → true, wenn die Anzeige gerade sichtbar ist (Tabs im Hintergrund warten)
   * @param autoSucheErlaubt async () → Einstellung "Preisvergleich automatisch durchführen"
   */
  function erzeuge({ sende, plane, gueltig, sichtbar, autoSucheErlaubt }) {
    /** Fragt den Hintergrunddienst, ob das (einzige) Foto ein Produktbild ist. */
    async function pruefeProduktbild(ziel, url) {
      const antwort = await sende({ typ: 'ac:produktbild', url: AC.parser.bildUrlMitRegel(url, AC.selectors.bild.hashRegel) });
      if (!gueltig(ziel) || !antwort?.ok) return;
      ziel.produktbild = antwort.produktbild === true;
      plane();
    }

    /**
     * Suche nach ähnlichen Anzeigen: auf Klick, automatisch bei einem Warnsignal oder
     * nur, um ein gespeichertes Ergebnis zu holen.
     * @returns die Antwort des Hintergrunddienstes
     */
    async function sucheAehnliche(ziel, { nurGespeichert = false, automatisch = false } = {}) {
      if (!gueltig(ziel) || !ziel.daten || ziel.suche?.status === 'laeuft') return null;
      if (!nurGespeichert) {
        ziel.suche = { status: 'laeuft', automatisch };
        plane();
      }

      const antwort = await sende({ typ: 'ac:suchen', anzeige: fuerHintergrund(ziel.daten), nurGespeichert, automatisch });
      if (!gueltig(ziel)) return null;
      if (antwort?.ok) {
        ziel.suche = { status: 'fertig', daten: antwort.daten };
        if (!nurGespeichert) gleicheSaetzeAb(ziel);
      }
      // Die Nachfrage nach Gespeichertem darf eine inzwischen geklickte Suche nicht überschreiben
      else if (nurGespeichert) return antwort;
      else if (antwort?.schonVersucht || antwort?.abgeschaltet) ziel.suche = null;
      else if (antwort?.wartenSekunden) {
        ziel.suche = { status: 'meldung', meldung: { schluessel: automatisch ? 'wartenAuto' : 'wartenHand', werte: [antwort.wartenSekunden] } };
      } else {
        ziel.suche = { status: 'meldung', meldung: antwort?.fehler ?? null };
      }
      plane();
      return antwort;
    }

    /** Beim Öffnen: Gespeichertes anzeigen, sonst einmal selbst suchen (Preisvergleich). */
    async function ladeSuche(ziel) {
      const antwort = await sucheAehnliche(ziel, { nurGespeichert: true });
      if (!gueltig(ziel) || !antwort?.keine) return;
      // Der Preisvergleich läuft bei jeder Anzeige von selbst (abschaltbar in den Einstellungen)
      ziel.autoOffen = true;
      starteAutoSuche(ziel);
    }

    async function starteAutoSuche(ziel) {
      const erlaubt = await autoSucheErlaubt();
      // Nur für die Anzeige, die gerade sichtbar ist: Tabs im Hintergrund warten
      if (!erlaubt || !gueltig(ziel) || !ziel.autoOffen || !sichtbar()) return;
      // Läuft schon eine Suche oder liegt ein Ergebnis vor, ist nichts mehr zu tun
      if (ziel.suche?.status === 'laeuft' || ziel.suche?.status === 'fertig') return;
      ziel.autoOffen = false;
      const antwort = await sucheAehnliche(ziel, { automatisch: true });
      if (antwort?.wartenSekunden) {
        // Mindestabstand noch nicht erreicht: danach erneut versuchen
        ziel.autoOffen = true;
        setTimeout(() => starteAutoSuche(ziel), antwort.wartenSekunden * 1000 + 200);
      }
    }

    /* ---------- Weitere Anzeigen des Verkäufers ---------- */

    /**
     * Ruft die weiteren Anzeigen des Verkäufers ab: auf Klick, automatisch bei einem Warnsignal
     * oder nur, um ein gespeichertes Ergebnis zu holen. Sperren und Cache liegen im Hintergrunddienst.
     */
    async function pruefeVerkaeufer(ziel, { nurGespeichert = false, automatisch = false } = {}) {
      if (!gueltig(ziel) || !ziel.daten?.verkaeufer?.id) return null;
      // Ein wartender automatischer Abruf darf erneut starten, sonst nie zwei gleichzeitig
      if (ziel.verkaeufer?.status === 'laeuft' && !ziel.verkaeuferWartet) return null;
      ziel.verkaeuferWartet = false;
      if (!nurGespeichert) {
        ziel.verkaeufer = { status: 'laeuft', automatisch };
        plane();
      }
      // Nummer und Verkäufer der offenen Anzeige braucht der Foto-Abgleich der Vorschaubilder
      const { anzeigenId, verkaeufer } = ziel.daten;
      const antwort = await sende({ typ: 'ac:verkaeufer', anzeige: { anzeigenId, verkaeufer }, nurGespeichert, automatisch });
      if (!gueltig(ziel)) return null;
      if (antwort?.ok) {
        ziel.verkaeufer = { status: 'fertig', daten: antwort.daten };
        if (!nurGespeichert) gleicheSaetzeAb(ziel);
      }
      else if (nurGespeichert) return antwort;
      else if (antwort?.schonVersucht || antwort?.abgeschaltet) ziel.verkaeufer = null;
      else if (antwort?.wartenSekunden) {
        ziel.verkaeufer = automatisch
          ? { status: 'laeuft', automatisch }
          : { status: 'meldung', meldung: { schluessel: 'wartenHand', werte: [antwort.wartenSekunden] } };
      } else {
        ziel.verkaeufer = { status: 'meldung', meldung: antwort?.fehler ?? null };
      }
      plane();
      return antwort;
    }

    /** Beim Öffnen: Gespeichertes anzeigen, sonst bei einem Warnsignal einmal selbst abrufen. */
    async function ladeVerkaeufer(ziel) {
      const antwort = await pruefeVerkaeufer(ziel, { nurGespeichert: true });
      if (!gueltig(ziel) || !antwort?.keine) return;
      ziel.verkaeuferAutoOffen = AC.rules.bewerte(ziel.daten).warnsignal;
      starteAutoVerkaeufer(ziel);
    }

    async function starteAutoVerkaeufer(ziel) {
      const erlaubt = await autoSucheErlaubt();
      if (!erlaubt || !gueltig(ziel) || !ziel.verkaeuferAutoOffen || !sichtbar()) return;
      if (ziel.verkaeufer?.status === 'fertig' || (ziel.verkaeufer?.status === 'laeuft' && !ziel.verkaeuferWartet)) return;
      ziel.verkaeuferAutoOffen = false;
      // Läuft die Ähnlichkeitssuche gerade, kommt dieser Abruf nach dem Mindestabstand dran
      const antwort = await pruefeVerkaeufer(ziel, { automatisch: true });
      if (antwort?.wartenSekunden) {
        ziel.verkaeuferAutoOffen = true;
        ziel.verkaeuferWartet = true;
        setTimeout(() => starteAutoVerkaeufer(ziel), antwort.wartenSekunden * 1000 + 200);
      }
    }

    /** Wieder sichtbar: wartende automatische Abrufe starten. */
    const beiSichtbarkeit = (ziel) => {
      starteAutoSuche(ziel);
      starteAutoVerkaeufer(ziel);
    };

    /**
     * Satz-Fingerabdrücke abgleichen: beim Öffnen und erneut nach Suche bzw. Verkäuferliste,
     * deren Textauszüge dann mitgespeichert werden.
     */
    async function gleicheSaetzeAb(ziel) {
      if (!gueltig(ziel) || !ziel.daten) return;
      const antwort = await sende({ typ: 'ac:saetze', anzeige: fuerHintergrund(ziel.daten) });
      if (!gueltig(ziel) || !antwort?.ok) return;
      ziel.saetze = antwort.daten?.sentenceMatches ?? [];
      plane();
    }

    /** Fragt einmal pro geöffneter Anzeige den Hintergrunddienst nach Treffern. */
    async function gleicheAb(ziel) {
      // Inzwischen eine andere Anzeige geöffnet?
      if (!gueltig(ziel)) return;
      ziel.abgleich = { status: 'laeuft' };
      plane();

      const antwort = await sende({ typ: 'ac:pruefen', anzeige: fuerHintergrund(ziel.daten) });
      if (!gueltig(ziel)) return;
      if (antwort?.ok) ziel.abgleich = { status: 'fertig', treffer: antwort.daten, fehlendeFotos: antwort.fehlendeFotos, gesperrt: antwort.gesperrt ?? null };
      else if (antwort?.aus) ziel.abgleich = { status: 'aus' };
      else ziel.abgleich = { status: 'fehler', fehler: antwort?.fehler ?? null };
      plane();
    }

    /* ---------- Rückmeldung ---------- */

    /** Formular "Falsch bewertet" öffnen bzw. schließen (ohne zu senden). */
    function meldeFormular(ziel, offen, positiv = false) {
      if (!gueltig(ziel)) return;
      const vorher = ziel.rueckmeldung;
      ziel.rueckmeldung = offen
        ? { status: 'formular', positiv, auswahl: vorher?.auswahl ?? null, kommentar: vorher?.kommentar ?? '', gesendet: vorher?.gesendet ?? vorher?.verdict ?? null }
        : (vorher?.gesendet ? { status: 'gesendet', verdict: vorher.gesendet } : null);
      plane();
    }

    /** Sendet "Passt" bzw. die Auswahl aus dem Formular mit Kommentar. */
    async function melde(ziel, verdict, kommentar = '') {
      if (!gueltig(ziel) || !ziel.daten || !ziel.ergebnis || ziel.rueckmeldung?.status === 'sendet') return;
      const formular = ziel.rueckmeldung?.status === 'formular' || ziel.rueckmeldung?.status === 'fehler' ? ziel.rueckmeldung : null;
      ziel.rueckmeldung = { ...formular, status: 'sendet', verdict };
      plane();
      const meldung = baueMeldung(ziel, { verdict, comment: kommentar });
      const bilder = fuerHintergrund(ziel.daten).bilder;
      const antwort = await sende({ typ: 'ac:melden', anzeige: { anzeigenId: ziel.daten.anzeigenId }, meldung, bilder });
      if (!gueltig(ziel)) return;
      ziel.rueckmeldung = antwort?.ok
        ? { status: 'gesendet', verdict, neu: true }
        : { ...formular, status: 'fehler', verdict, fehler: antwort?.aus ? { schluessel: 'abgleichAus', werte: [] } : antwort?.fehler ?? null };
      plane();
    }

    async function ladeMeldungsStand(ziel) {
      const antwort = await sende({ typ: 'ac:meldung-stand', anzeige: { anzeigenId: ziel.daten.anzeigenId } });
      if (!gueltig(ziel) || !antwort?.ok || !antwort.daten || ziel.rueckmeldung) return;
      ziel.rueckmeldung = { status: 'gesendet', verdict: antwort.daten.verdict };
      plane();
    }

    /**
     * Nach dem Lesen der Anzeige: Produktbild prüfen (nur ein Foto bei teurem Artikel) und
     * einmalig Abgleich, Sätze, Suche und Verkäuferliste anstoßen.
     */
    function nachLesen(ziel) {
      const daten = ziel.daten;
      if (ziel.produktbild === undefined && daten.bilder?.length === 1 && daten.preisCent > AC.rules.GRENZEN.teuerAbCent) {
        ziel.produktbild = null;
        pruefeProduktbild(ziel, daten.bilder[0]);
      }
      if (!ziel.abgleichGeplant) {
        ziel.abgleichGeplant = true;
        setTimeout(() => gleicheAb(ziel), ABGLEICH_VERZOEGERUNG_MS);
        setTimeout(() => gleicheSaetzeAb(ziel), ABGLEICH_VERZOEGERUNG_MS);
        setTimeout(() => ladeSuche(ziel), ABGLEICH_VERZOEGERUNG_MS);
        // Die Verkäuferliste etwas später: Der Preisvergleich soll den Mindestabstand zuerst bekommen
        setTimeout(() => ladeVerkaeufer(ziel), ABGLEICH_VERZOEGERUNG_MS + VERKAEUFER_NACHLAUF_MS);
        ladeMeldungsStand(ziel);
      }
    }

    return { nachLesen, sucheAehnliche, pruefeVerkaeufer, beiSichtbarkeit, melde, meldeFormular };
  }

  /** Teil der Panel-Signatur: Neu zeichnen bei Statuswechsel der Rückmeldung, nicht beim Tippen. */
  const meldungsSignatur = (zustand) => [zustand.rueckmeldung?.status ?? null, zustand.rueckmeldung?.verdict ?? null];

  AC.ablauf = { erzeuge, leererZustand, vereintePreise, satzTreffer, alleTreffer, bewerte, fuerHintergrund, baueMeldung, trefferDetails, meldungsSignatur };
})();
