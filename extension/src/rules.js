/**
 * Bewertungsregeln: AdData → Risikopunkte, Vertrauens-Score, Ampel und Begründungen.
 * Reine Funktionen ohne DOM- oder Browser-Zugriff.
 *
 * Gerechnet wird mit Risikopunkten (positiv = verdächtig, negativ = entlastend).
 * Angezeigt wird der Vertrauens-Score = 100 − Risiko (100 = unauffällig); Panel
 * und Popup drehen dafür auch das Vorzeichen jedes Grundes um.
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});

  /* ---------- Stellschrauben ---------- */

  const PUNKTE = {
    kontoSehrNeu: 20,          // jünger als 30 Tage
    kontoNeu: 8,               // jünger als 6 Monate
    keineAbzeichen: 10,
    kontaktImText: 15,
    formulierungJe: 5,
    formulierungMax: 20,
    nurEinFoto: 5,
    preisAuffaellig: 20,
    gleichesFoto: 35,          // genau ein anderer Verkäufer nutzt dasselbe Foto
    herstellerfoto: 5,         // zwei oder mehr andere Verkäufer nutzen es
    fotoOriginal: 15,          // ein anderer Verkäufer, aber diese Anzeige war zuerst da
    gleicherText: 25,
    gewerblichMitImpressum: -10,
    abholungUndSicherBezahlen: -10,
    etablierterVerkaeufer: -10,
  };

  const GRENZEN = {
    kontoSehrNeuTage: 30,
    kontoNeuMonate: 6,
    preisAnteilVomMedian: 0.5,
    preisMinVergleichswerte: 5,
    herstellerfotoAbVerkaeufern: 2,
    etabliertJahre: 2,
    etabliertAbzeichen: 2,
    // Ampel, bezogen auf den Vertrauens-Score: dazwischen gelb
    ampelGruenAb: 70,
    ampelRotBis: 40,
  };

  // Schlechte Bewertungsstufe ("Na ja Zufriedenheit") spricht nicht für den Verkäufer
  const NEGATIVES_ABZEICHEN = /\bna\s?ja\b/i;

  /* ---------- Textmuster ---------- */

  const KONTAKT_MUSTER = [
    {
      name: 'Telefonnummer',
      muster: [
        // International: +49 …, 0049 …
        /(?:\+\d{2}|(?<![\d.,])00(?:49|43|41))(?:[\s/\-.()]{0,3}\d){7,12}/,
        // Mobilfunk: 015x, 016x, 017x
        /(?<![\d.,])01[5-7]\d(?:[\s/\-.()]{0,2}\d){6,9}/,
        // Festnetz: Vorwahl und Rufnummer, getrennt durch / - oder Leerzeichen
        /(?<![\d.,])0[2-9]\d{1,3}\s?[/-]\s?\d{4,}(?![.\d])/,
        /(?<![\d.,])0[2-9]\d{1,3} \d{5,8}(?![.\d])/,
      ],
    },
    { name: 'E-Mail-Adresse', muster: [/[\w.+-]+\s?(?:@|\(at\)|\[at\]|\{at\})\s?[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/i] },
    { name: 'WhatsApp', muster: [/whats\s?-?app|\bwa\.me\//i] },
    { name: 'Telegram', muster: [/\btelegram\b|\bt\.me\//i] },
    {
      // "Signal" ist auch ein normales Wort, deshalb nur mit eindeutigem Zusammenhang
      name: 'Signal',
      muster: [
        /\b(?:per|via|bei)\s+signal\b/i,
        /(?<!\p{L})über\s+signal\b/iu,
        /\bsignal[\s-]?(?:messenger|app|nummer)\b/i,
        /\bsignal\s*(?::\s*\+?\d|schreiben|erreichbar|kontaktieren)/i,
      ],
    },
  ];

  const VERDAECHTIGE_FORMULIERUNGEN = [
    { name: 'nur Versand', muster: [/(?<!nicht\s)\b(?:nur|ausschlie(?:ß|ss)lich)\s+(?:noch\s+)?(?:(?:per|als)\s+)?versand\b/i] },
    { name: 'keine Abholung', muster: [/\bkeine?\s+(?:selbst)?abholung\b/i, /\babholung\s+(?:ist\s+)?(?:leider\s+)?nicht\s+möglich/i] },
    { name: 'nur Überweisung', muster: [/\b(?:nur|ausschlie(?:ß|ss)lich)\s+(?:(?:per|gegen)\s+)?(?:vorab[\s-]?|bank[\s-]?)?(?:über|ueber)weisung/i] },
    {
      name: 'Freunde und Familie',
      muster: [/freunde\s*(?:und|&|\+|u\.)\s*familie/i, /friends?\s*(?:and|&|\+|n)\s*family/i, /pay\s?pal[\s-]*freunde/i, /\bf\s?&\s?f\b/i, /\bper\s+freunde\b/i],
    },
    { name: 'bin im Ausland', muster: [/\b(?:bin|befinde\s+mich|lebe|arbeite|wohne)\b[^.!?\n]{0,30}\bim\s+ausland\b/i] },
    { name: 'auf Montage', muster: [/\bauf\s+montage\b/i] },
    { name: 'Umzug ins Ausland', muster: [/\bumzug[s]?\s+ins\s+ausland\b/i, /\bziehe[n]?\b[^.!?\n]{0,20}\bins\s+ausland\b/i] },
    { name: 'Erbschaft', muster: [/\berbschaft/i] },
    {
      // "27 Zoll" (Maßeinheit) darf nicht anschlagen
      name: 'Zoll',
      muster: [
        /\bzoll(?:amt|gebühr|behörde|abfertigung|kontrolle)/i,
        /(?<!(?:\d|["½¼¾(]|\bin|\bpro|\bein|\bzwei|\bdrei|\bhalb|diagonale)[\s\-–:,]{0,3})\bzoll\b(?![\s:\-–]{0,3}(?:\d|display|bildschirm|monitor|felge|gewinde))/i,
      ],
    },
    { name: 'Spedition', muster: [/\bspedition/i] },
  ];

  const AMPEL_TEXT = { gruen: 'Unauffällig', gelb: 'Vorsicht', rot: 'Hohes Risiko' };

  /* ---------- Hilfsfunktionen ---------- */

  const passt = (text, eintrag) => eintrag.muster.some((muster) => muster.test(text));

  const findeKontakte = (text) => KONTAKT_MUSTER.filter((e) => passt(text, e)).map((e) => e.name);

  const findeFormulierungen = (text) => VERDAECHTIGE_FORMULIERUNGEN.filter((e) => passt(text, e)).map((e) => e.name);

  const datumDeutsch = (iso) => iso.split('-').reverse().join('.');

  /** Prüft das Kontoalter. Liefert 'sehrNeu', 'neu' oder null. */
  function kontoAlter(aktivSeit, jetzt) {
    const [jahr, monat, tag] = aktivSeit.split('-').map(Number);
    const start = Date.UTC(jahr, monat - 1, tag);
    const heute = Date.UTC(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
    if ((heute - start) / 86400000 < GRENZEN.kontoSehrNeuTage) return 'sehrNeu';
    const grenze = Date.UTC(jetzt.getFullYear(), jetzt.getMonth() - GRENZEN.kontoNeuMonate, jetzt.getDate());
    return start > grenze ? 'neu' : null;
  }

  /** Ist das Konto älter als die für "etabliert" nötige Zahl von Jahren? */
  function kontoEtabliert(aktivSeit, jetzt) {
    const [jahr, monat, tag] = aktivSeit.split('-').map(Number);
    const grenze = Date.UTC(jetzt.getFullYear() - GRENZEN.etabliertJahre, jetzt.getMonth(), jetzt.getDate());
    return Date.UTC(jahr, monat - 1, tag) < grenze;
  }

  const ampelFuer = (vertrauen) => (vertrauen >= GRENZEN.ampelGruenAb ? 'gruen'
    : vertrauen <= GRENZEN.ampelRotBis ? 'rot' : 'gelb');

  /* ---------- Bewertung ---------- */

  /**
   * @param {object} ad AdData aus parser.js
   * @param {object} [optionen]
   * @param {Date} [optionen.jetzt]
   * @param {object|null} [optionen.treffer] Vergleichsdaten aus Datenbank und Suche:
   *   { imageMatches, textMatches, priceMedian, priceCount }, ohne Vergleich null.
   *   Foto-Treffer: { adId, sameSeller, quelle?: 'db'|'suche', sellerRef?, photos?: string[], selfFirst? };
   *   sellerRef unterscheidet Verkäufer innerhalb einer Quelle, photos sind die eigenen Foto-Hashes.
   *   selfFirst (Datenbank kennt die geprüfte Anzeige länger) zählt nur, wenn sich die
   *   Anzeigen-IDs nicht vergleichen lassen.
   * @returns {{risiko:number, vertrauen:number, ampel:string, ampelText:string,
   *   gruende:object[], fehlend:string[]}} Die Punkte in gruende sind Risikopunkte.
   */
  function bewerte(ad, { jetzt = new Date(), treffer = null } = {}) {
    const gruende = [];
    const regel = (id, punkte, text) => gruende.push({ id, punkte, text });
    const verkaeufer = ad.verkaeufer || {};
    const volltext = [ad.titel, ad.beschreibung].filter(Boolean).join('\n');

    // Kontoalter
    if (verkaeufer.aktivSeit) {
      const alter = kontoAlter(verkaeufer.aktivSeit, jetzt);
      const seit = datumDeutsch(verkaeufer.aktivSeit);
      if (alter === 'sehrNeu') regel('konto-sehr-neu', PUNKTE.kontoSehrNeu, `Konto ist jünger als 30 Tage (aktiv seit ${seit}).`);
      else if (alter === 'neu') regel('konto-neu', PUNKTE.kontoNeu, `Konto ist jünger als 6 Monate (aktiv seit ${seit}).`);
    }

    // Abzeichen / Bewertungen
    if (Array.isArray(ad.abzeichen) && ad.abzeichen.length === 0 && !(verkaeufer.bewertungen > 0)) {
      regel('keine-abzeichen', PUNKTE.keineAbzeichen, 'Der Anbieter hat keine Abzeichen und keine Bewertungen.');
    }

    // Kontaktdaten im Text
    const kontakte = findeKontakte(volltext);
    if (kontakte.length) {
      regel('kontakt-im-text', PUNKTE.kontaktImText,
        `Kontakt außerhalb der Plattform im Text: ${kontakte.join(', ')}.`);
    }

    // Verdächtige Formulierungen
    const formulierungen = findeFormulierungen(volltext);
    if (formulierungen.length) {
      regel('formulierungen', Math.min(formulierungen.length * PUNKTE.formulierungJe, PUNKTE.formulierungMax),
        `Verdächtige Formulierungen: ${formulierungen.map((f) => `„${f}“`).join(', ')}.`);
    }

    // Fotos
    if (ad.bilder?.length === 1) regel('ein-foto', PUNKTE.nurEinFoto, 'Die Anzeige hat nur ein Foto.');

    if (treffer) bewerteTreffer(ad, treffer, regel);

    // Entlastendes. Nutzt genau ein anderer Verkäufer dasselbe Foto (volle Punktzahl),
    // entlastet nichts: weder Impressum noch "Etablierter Verkäufer" noch Abholung mit
    // "Sicher bezahlen". Beim Herstellerfoto und beim mutmaßlichen Original bleibt alles.
    const fremdesFoto = gruende.some((g) => g.id === 'foto-fremder-verkaeufer');
    if (verkaeufer.gewerblich === true && verkaeufer.impressum === true && !fremdesFoto) {
      regel('gewerblich-impressum', PUNKTE.gewerblichMitImpressum, 'Gewerblicher Anbieter mit Impressum.');
    }
    const abholungAusgeschlossen = formulierungen.includes('nur Versand') || formulierungen.includes('keine Abholung');
    const abholungMoeglich = (ad.nurAbholung === true || ad.versandMoeglich === true) && !abholungAusgeschlossen;
    const abzeichen = (ad.abzeichen || []).filter((a) => !NEGATIVES_ABZEICHEN.test(a));
    if (verkaeufer.aktivSeit && kontoEtabliert(verkaeufer.aktivSeit, jetzt)
      && abzeichen.length >= GRENZEN.etabliertAbzeichen && !fremdesFoto) {
      regel('etablierter-verkaeufer', PUNKTE.etablierterVerkaeufer,
        `Etablierter Verkäufer: Konto älter als ${GRENZEN.etabliertJahre} Jahre und ${abzeichen.length} Abzeichen.`);
    }
    if (abholungMoeglich && ad.sicherBezahlen === true && !fremdesFoto) {
      regel('abholung-sicher-bezahlen', PUNKTE.abholungUndSicherBezahlen, 'Abholung möglich und „Sicher bezahlen“ wird angeboten.');
    }

    const summe = gruende.reduce((s, g) => s + g.punkte, 0);
    const risiko = Math.max(0, Math.min(100, summe));
    const vertrauen = 100 - risiko;
    const ampel = ampelFuer(vertrauen);

    // Belastendes zuerst, dann reine Hinweise, dann Entlastendes
    const rang = (g) => (g.punkte > 0 ? 0 : g.punkte === 0 ? 1 : 2);
    gruende.sort((a, b) => rang(a) - rang(b) || b.punkte - a.punkte);

    const fehlend = [
      !verkaeufer.aktivSeit && 'Kontoalter',
      ad.abzeichen == null && 'Abzeichen',
      ad.beschreibung == null && 'Beschreibung',
      ad.bilder == null && 'Fotos',
    ].filter(Boolean);

    return { risiko, vertrauen, ampel, ampelText: AMPEL_TEXT[ampel], gruende, fehlend };
  }

  const alsAnzeigenId = (wert) => (/^\d+$/.test(String(wert ?? '')) ? BigInt(wert) : null);

  /**
   * Wurde die Treffer-Anzeige später eingestellt als die geprüfte? Kleinanzeigen vergibt
   * die Anzeigen-IDs fortlaufend: niedrigere ID = ältere Anzeige (Hochschieben ändert
   * die ID nicht). Nur ohne vergleichbare IDs gilt, was die Datenbank zuerst gesehen hat.
   */
  function istNeuer(treffer, eigeneId) {
    const eigene = alsAnzeigenId(eigeneId);
    const andere = alsAnzeigenId(treffer.adId);
    return eigene !== null && andere !== null ? andere > eigene : treffer.selfFirst === true;
  }

  /**
   * Teilt Foto-Treffer bei fremden Verkäufern danach, wie viele andere Verkäufer dasselbe
   * Foto nutzen. Datenbank und Suche kennen Verkäufer unter verschiedenen Kennungen,
   * deshalb gilt je Foto die höhere Zahl einer Quelle – gezählt wird nur, was sicher ist.
   * Ein Foto mit nur einem anderen Verkäufer gilt als "Original hier", wenn jede bekannte
   * Anzeige mit diesem Foto später eingestellt wurde als die geprüfte.
   * @returns {{fremd: object[], original: object[], hersteller: boolean}} fremd und
   *   original = Treffer zu Fotos mit genau einem anderen Verkäufer
   */
  function werteFotos(fremde, eigeneId) {
    const neuere = new Set(fremde.filter((t) => istNeuer(t, eigeneId)).map((t) => String(t.adId)));
    const fotos = new Map(); // eigenes Foto → { treffer, verkaeufer je Quelle }
    for (const t of fremde) {
      for (const foto of t.photos?.length ? t.photos : ['?']) {
        if (!fotos.has(foto)) fotos.set(foto, { treffer: [], quellen: new Map() });
        const eintrag = fotos.get(foto);
        eintrag.treffer.push(t);
        const quelle = t.quelle || 'db';
        if (!eintrag.quellen.has(quelle)) eintrag.quellen.set(quelle, new Set());
        if (t.sellerRef != null) eintrag.quellen.get(quelle).add(t.sellerRef);
      }
    }
    const fremd = [];
    const original = [];
    let hersteller = false;
    for (const { treffer, quellen } of fotos.values()) {
      const anzahl = Math.max(...[...quellen.values()].map((verkaeufer) => verkaeufer.size));
      if (anzahl >= GRENZEN.herstellerfotoAbVerkaeufern) hersteller = true;
      else if (treffer.every((t) => neuere.has(String(t.adId)))) original.push(...treffer);
      else fremd.push(...treffer);
    }
    return { fremd, original, hersteller };
  }

  /** Regeln, die Vergleichsdaten aus Datenbank oder Suche brauchen. */
  function bewerteTreffer(ad, treffer, regel) {
    const andereAnzeigen = (liste) => (liste || []).filter((t) => String(t.adId) !== String(ad.anzeigenId));
    const ids = (liste) => [...new Set(liste.map((t) => t.adId))].slice(0, 3).join(', ');

    const preisVergleichbar = ad.preisCent != null && ad.preisTyp !== 'zu_verschenken'
      && treffer.priceCount >= GRENZEN.preisMinVergleichswerte && treffer.priceMedian > 0;
    if (preisVergleichbar && ad.preisCent < treffer.priceMedian * GRENZEN.preisAnteilVomMedian) {
      const median = (treffer.priceMedian / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
      regel('preis-auffaellig', PUNKTE.preisAuffaellig,
        `Preis liegt unter der Hälfte vergleichbarer Anzeigen (Median ${median}, ${treffer.priceCount} Vergleichswerte).`);
    }

    const fotos = andereAnzeigen(treffer.imageMatches);
    const fremdeFotos = fotos.filter((t) => !t.sameSeller);
    if (fremdeFotos.length) {
      const { fremd, original, hersteller } = werteFotos(fremdeFotos, ad.anzeigenId);
      // Es zählt nur die schwerste Einstufung: Nutzt auch nur eines der Fotos genau ein
      // anderer Verkäufer, ohne dass diese Anzeige zuerst da war, zählt das voll
      if (fremd.length) {
        regel('foto-fremder-verkaeufer', PUNKTE.gleichesFoto,
          `Gleiches Foto in Anzeige eines anderen Verkäufers (ID ${ids(fremd)}).`);
      } else if (original.length) {
        regel('foto-original', PUNKTE.fotoOriginal,
          'Foto taucht bei einem neueren Angebot auf – evtl. ist diese Anzeige das Original');
      } else if (hersteller) {
        regel('herstellerfoto', PUNKTE.herstellerfoto, 'Herstellerfoto, wird von mehreren Anbietern genutzt');
      }
    }

    const texte = andereAnzeigen(treffer.textMatches);
    const fremdeTexte = texte.filter((t) => !t.sameSeller);
    if (fremdeTexte.length) {
      regel('text-fremder-verkaeufer', PUNKTE.gleicherText,
        `Fast gleicher Beschreibungstext in Anzeige eines anderen Verkäufers (ID ${ids(fremdeTexte)}).`);
    }

    for (const [id, liste, was] of [['foto', fotos, 'Gleiches Foto'], ['text', texte, 'Gleicher Text']]) {
      const eigene = liste.filter((t) => t.sameSeller);
      if (eigene.length) {
        regel(`${id}-gleicher-verkaeufer`, 0, `Hinweis: ${was} in weiterer Anzeige desselben Verkäufers (ID ${ids(eigene)}).`);
      }
    }
  }

  AC.rules = { bewerte, findeKontakte, findeFormulierungen, PUNKTE, GRENZEN };
})();
