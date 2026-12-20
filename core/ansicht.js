/**
 * Darstellung des Ergebnisses (Panel), gemeinsam für Erweiterung und App:
 * Kopf mit Status-Icon, Score und Urteil, Gründe, Preisvergleich, weitere Anzeigen,
 * Datenbank-Abgleich und die Buttons zur Rückwärts-Bildersuche. Alle Texte kommen über
 * AnzeigenCheck.i18n. Fremde Daten landen nur als Text im DOM, Links und Bilder nur an
 * erlaubte Adressen (siehe docs/SICHERHEIT.md).
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});
  const t = (schluessel, werte) => AC.i18n.t(schluessel, werte);

  const PANEL_ID = 'ac-panel';
  const LEISTE_ID = 'ac-bildersuche';
  const SICHTBARE_ANGEBOTE = 3;

  const BILDSUCHEN = [
    { name: 'Lens', titel: 'bildsucheLens', url: (b) => `https://lens.google.com/uploadbyurl?url=${b}` },
    { name: 'TinEye', titel: 'bildsucheTineye', url: (b) => `https://tineye.com/search?url=${b}` },
    { name: 'Bing', titel: 'bildsucheBing', url: (b) => `https://www.bing.com/images/search?view=detailv2&iss=sbi&q=imgurl:${b}` },
  ];

  // Erlaubte Ziele für Links und Bilder im Panel; alles andere (javascript:, data:, fremde Hosts) fällt weg
  const ERLAUBTE_LINKS = [
    /^https:\/\/www\.kleinanzeigen\.de\//,
    /^https:\/\/lens\.google\.com\/uploadbyurl\?url=/,
    /^https:\/\/tineye\.com\/search\?url=/,
    /^https:\/\/www\.bing\.com\/images\/search\?/,
  ];
  const sichererLink = (url) => (typeof url === 'string' && ERLAUBTE_LINKS.some((m) => m.test(url)) ? url : null);

  // Angezeigt wird aus Sicht des Vertrauens-Scores: Risikopunkte ziehen ab
  const punkteText = (risiko) => (risiko > 0 ? `−${risiko}` : risiko < 0 ? `+${-risiko}` : t('info'));
  const grundArt = (risiko) => (risiko > 0 ? 'ac-risiko' : risiko < 0 ? 'ac-entlastung' : 'ac-info');

  /** Fehler/Meldungen kommen als { schluessel, werte } (übersetzbar) oder { text } (z. B. vom Server). */
  const meldungText = (m) => (m?.schluessel ? t(m.schluessel, m.werte) : m?.text ?? t('erweiterungNeu'));

  /**
   * @param eigeneBilder () → Adresspräfix der eigenen Bilder (Icons) oder null
   * @param aktionen     { suchen(), verkaeufer(), einstellungen(), melde(urteil, kommentar), meldeFormular(offen) } für die Buttons
   * @param einklappbar  Kopf klappt das Panel ein und aus (Erweiterung); in der App immer offen
   * @param eingeklappt  { lies(), setze(wert) } gemerkter Zustand des ganzen Panels
   * @param neuHinweis   optional { lies() → { version, punkte[], offen } | null, ansehen(), weg() }:
   *                     einmaliger Hinweis "Neu in Version X" nach einem Update (Erweiterung)
   * @param dunkel       optional () → true für das dunkle Farbschema (Einstellung "Darstellung")
   * @param app          true nur in der App: Ergebnis im App-Aufbau (Kopf mit Urteil und Score zum
   *                     Verschieben in die Kopfleiste, Karten, zweispaltige Zeilen). Die Erweiterung setzt es nie;
   *                     ihr Panel (Klasse ac-erw) hat einen eigenen Kopf, Stile in extension/src/panel.css.
   */
  function erzeuge({ eigeneBilder, aktionen, einklappbar = true, eingeklappt, neuHinweis = null, dunkel = () => false, app = false }) {
    const schema = () => (dunkel() ? ' ac-dunkel' : '');
    function sicheresBild(url) {
      if (typeof url !== 'string') return null;
      const eigene = eigeneBilder();
      return /^https:\/\/img\.kleinanzeigen\.de\//.test(url) || (eigene && url.startsWith(eigene)) ? url : null;
    }

    /**
     * Kleiner DOM-Helfer. Texte landen immer als Textknoten im DOM, nie als HTML.
     * href und src gehen nur an erlaubte Adressen, sonst entfällt das Attribut.
     */
    function h(tag, attribute = {}, ...kinder) {
      const element = document.createElement(tag);
      for (const [name, roh] of Object.entries(attribute)) {
        const wert = name === 'href' ? sichererLink(roh) : name === 'src' ? sicheresBild(roh) : roh;
        if (wert === null || wert === undefined || /^on/i.test(name)) continue;
        element.setAttribute(name, String(wert));
      }
      element.append(...kinder.filter((k) => k !== null && k !== false && k !== undefined));
      return element;
    }

    /** Gleiche Bewertung in App und Erweiterung, auch ohne Farbwahrnehmung verständlich. */
    function bewertung(zahl, urteil, titel, scoreText) {
      return h('div', { class: 'ac-kopf' },
        h('div', { class: 'ac-kopf-rechts', 'aria-hidden': scoreText ? 'true' : null },
          h('span', { class: 'ac-zahl' }, zahl),
          zahl !== '?' ? h('span', { class: 'ac-von' }, '/100') : null),
        h('div', { class: 'ac-kopf-links' },
          h('span', { class: 'ac-score-label', 'aria-hidden': 'true' }, t('scoreLabel')),
          urteil ? h('span', { class: 'ac-urteil' }, urteil) : null),
        scoreText ? h('span', { class: 'ac-sr' }, scoreText) : null,
        titel ? h('span', { class: 'ac-titel', title: titel }, titel) : null);
    }

    /** Die Marke im Panel folgt wie das Symbol in der Werkzeugleiste dem aktuellen Status. */
    function panelGeruest({ ampel, zahl, urteil, scoreText, titel }, inhalt) {
      const knopf = einklappbar ? h('button', { type: 'button', class: 'ac-einklappen' }) : null;
      const optionen = knopfMit('ac-optionen', '', () => aktionen.einstellungen());
      optionen.setAttribute('aria-label', t('einstellungen'));
      optionen.title = t('einstellungen');
      optionen.append(symbol(ZAHNRAD));
      const basis = eigeneBilder();
      const status = ['gruen', 'gelb', 'rot'].includes(ampel) ? ampel : 'neutral';
      const kopf = h('div', { class: 'ac-erw-kopf' },
        h('div', { class: 'ac-marke' },
          basis ? h('img', { src: basis + status + '-48.png', alt: '', width: 26, height: 26 }) : null,
          h('span', { class: 'ac-marke-name' }, t('appName')), optionen, knopf),
        bewertung(zahl, urteil, titel, scoreText));
      const panel = h('aside', { id: PANEL_ID, class: `ac-erw ac-${ampel}${schema()}`, 'aria-label': t('appName'), lang: AC.i18n.sprache },
        kopf,
        h('div', { class: 'ac-inhalt' }, ...inhalt));
      if (!einklappbar) return panel;

      const anwenden = () => {
        const zu = eingeklappt.lies();
        panel.classList.toggle('ac-eingeklappt', zu);
        knopf.setAttribute('aria-expanded', String(!zu));
        knopf.setAttribute('aria-label', t(zu ? 'ausklappen' : 'einklappen'));
        knopf.title = t(zu ? 'ausklappen' : 'einklappen');
        // Pfeil nach oben = einklappen, nach unten = ausklappen
        knopf.replaceChildren(symbol(zu ? PFEIL_AUF : PFEIL_ZU));
      };
      knopf.addEventListener('click', () => {
        eingeklappt.setze(!eingeklappt.lies());
        anwenden();
      });
      anwenden();
      return panel;
    }

    /** Abschnitt mit kleiner grauer Überschrift. */
    const abschnitt = (klasse, ueberschrift, ...inhalt) =>
      h('section', { class: `ac-abschnitt ${klasse}` }, h('h3', {}, ueberschrift), ...inhalt);

    /**
     * Einklappbarer Abschnitt: zugeklappt nur eine Zeile (Kurzfassung), aufgeklappt der Inhalt.
     * Startet immer zugeklappt; auf/zu gilt nur für die offene Anzeige (liegt in deren Zustand).
     * @param art 'suche' | 'verkaeufer' | 'datenbank' (Schlüssel in zustand.klapp)
     * @param zeile [Bezeichnung, kurzer Wert] – zweispaltige Zeile (App und Erweiterung)
     */
    function klappAbschnitt(zustand, art, klasse, [name, wert], ...inhalt) {
      const bereich = h('details', { class: `ac-abschnitt ac-klapp ${klasse}` },
        h('summary', {}, h('span', { class: 'ac-zeile-name' }, name), h('span', { class: 'ac-zeile-wert' }, wert)),
        h('div', { class: 'ac-klapp-inhalt' }, ...inhalt));
      bereich.open = zustand.klapp?.[art] === true;
      bereich.addEventListener('toggle', () => {
        zustand.klapp = { ...zustand.klapp, [art]: bereich.open };
      });
      return bereich;
    }

    /** Abschnitt zum Stand des Datenbank-Abgleichs. */
    function abgleichAbschnitt(abgleich, zustand = null) {
      if (!abgleich) return null;
      const einstellungen = h('button', { type: 'button', class: 'ac-link' }, t('einstellungen'));
      einstellungen.addEventListener('click', () => aktionen.einstellungen());

      let text;
      if (abgleich.status === 'laeuft') text = t('abgleichLaeuft');
      else if (abgleich.status === 'aus') text = t('abgleichAus');
      else if (abgleich.status === 'fehler') text = t('abgleichFehler', meldungText(abgleich.fehler));
      else {
        const { imageMatches, textMatches, priceCount } = abgleich.treffer;
        const anzahl = new Set([...imageMatches, ...textMatches].map((x) => x.adId)).size;
        const beschreibung = anzahl === 0 ? t('abgleichKeine') : anzahl === 1 ? t('abgleichEine') : t('abgleichMehrere', anzahl);
        text = t('abgleichErgebnis', [beschreibung, priceCount]);
        if (abgleich.fehlendeFotos) text += ` ${t('nichtVerglicheneFotos', abgleich.fehlendeFotos)}`;
        // Kleinanzeigen schränkt Abrufe ein: geprüft wurde nur mit den vorhandenen Fotos
        if (abgleich.gesperrt) text += ` ${t('fehlerKleinanzeigenSperre', String(abgleich.gesperrt))}`;
      }
      return klappAbschnitt(zustand, 'datenbank', `ac-abgleich ac-abgleich-${abgleich.status}`,
        [t('abschnittDatenbank'), abgleichWert(abgleich)], h('p', {}, text, ' ', einstellungen));
    }

    // Kurze Werte der zweispaltigen Zeilen: in der App aus app/texte (appWert…), in der Erweiterung aus
    // core/_locales (wert…), gleicher Wortlaut
    const wert = (name, werte) => t(`${app ? 'appWert' : 'wert'}${name}`, werte);

    /** Kurzer Wert der Zeile "Datenbank". */
    function abgleichWert(abgleich) {
      if (abgleich.status === 'laeuft') return wert('Laeuft');
      if (abgleich.status === 'aus') return wert('Aus');
      if (abgleich.status === 'fehler') return wert('Fehler');
      const { imageMatches, textMatches } = abgleich.treffer;
      const anzahl = new Set([...imageMatches, ...textMatches].map((x) => x.adId)).size;
      return anzahl ? wert('Treffer', anzahl) : wert('KeineTreffer');
    }

    /** Ein Eintrag der Liste "Ähnliche Anzeigen". */
    function suchEintrag(treffer) {
      const merkmale = [
        treffer.gleichesFoto && h('strong', {}, t('merkmalFoto')),
        treffer.aehnlicherTitel && t('merkmalTitel'),
        treffer.gleicherVerkaeufer && t('merkmalVerkaeufer'),
      ].filter(Boolean).flatMap((m, i) => (i ? [' · ', m] : [m]));
      const titel = treffer.link
        ? h('a', { href: treffer.link, target: '_blank', rel: 'noopener noreferrer' }, treffer.titel)
        : h('span', {}, treffer.titel);
      return h('li', {},
        treffer.vorschauUrl ? h('img', { src: treffer.vorschauUrl, alt: '', loading: 'lazy' }) : null,
        h('div', {}, titel,
          h('span', { class: 'ac-eckdaten' }, [treffer.preis, treffer.ort].filter(Boolean).join(' · ')),
          h('span', { class: 'ac-merkmale' }, ...merkmale)));
    }

    /** Ein Vergleichsangebot: aus der Suche mit Link, aus der Datenbank nur Nummer und Preis. */
    function angebotEintrag(angebot) {
      const titel = angebot.link
        ? h('a', { href: angebot.link, target: '_blank', rel: 'noopener noreferrer' }, angebot.titel)
        : h('span', {}, angebot.titel || t('anzeigeNummer', angebot.adId));
      const preis = angebot.preis || AC.i18n.euro(angebot.cent);
      return h('li', {},
        angebot.vorschauUrl ? h('img', { src: angebot.vorschauUrl, alt: '', loading: 'lazy' }) : null,
        h('div', {}, titel,
          h('span', { class: 'ac-eckdaten' }, [preis, angebot.ort].filter(Boolean).join(' · ')),
          h('span', { class: 'ac-merkmale' }, t(angebot.ausDatenbank ? 'merkmalDatenbank' : 'merkmalVergleichspreis'))));
    }

    /** Die für den Preisvergleich genutzten Angebote: 3 sichtbar, der Rest einklappbar. */
    function angebotListe(preis) {
      const angebote = preis?.angebote ?? [];
      if (!angebote.length) return null;
      const erste = angebote.slice(0, SICHTBARE_ANGEBOTE);
      const rest = angebote.slice(SICHTBARE_ANGEBOTE);
      return h('div', { class: 'ac-angebote' },
        h('ul', { class: 'ac-treffer' }, ...erste.map(angebotEintrag)),
        rest.length
          ? h('details', { class: 'ac-mehr' },
            h('summary', {}, t('alleAngebote', angebote.length)),
            h('ul', { class: 'ac-treffer' }, ...rest.map(angebotEintrag)))
          : null);
    }

    function preisZeile({ median, anzahl, ausDatenbank = 0 }) {
      const benoetigt = AC.rules.GRENZEN.preisMinVergleichswerte;
      if (anzahl < benoetigt) return t('preisZuWenige', [anzahl, benoetigt]);
      return ausDatenbank > 0
        ? t('preisMedianMitDatenbank', [AC.i18n.euro(median), anzahl, ausDatenbank])
        : t('preisMedian', [AC.i18n.euro(median), anzahl]);
    }

    /** Kurzer Wert der Zeile "Preisvergleich". */
    function sucheWert(suche, preisBasis, preis, unsicher) {
      const benoetigt = AC.rules.GRENZEN.preisMinVergleichswerte;
      if (preisBasis?.art === 'foto') return wert('PreisFoto', [AC.i18n.euro(preisBasis.median), preisBasis.anzahl]);
      if (preisBasis?.art === 'datenbank') return wert('Preis', [AC.i18n.euro(preisBasis.median), preisBasis.anzahl]);
      if (suche?.status === 'laeuft') return wert('Laeuft');
      // Automatische Suche wartet nur auf den Mindestabstand: kein Fehler
      if (suche?.status === 'meldung' && suche.meldung?.schluessel === 'wartenAuto') return wert('Wartet');
      if (suche?.status === 'meldung') return t(suche.meldung?.schluessel === 'wartenHand' ? 'preisPause' : 'preisNichtVerfuegbar');
      if (unsicher) return wert('Unsicher');
      if (preis?.anzahl >= benoetigt) {
        return wert(preis.vonAnderen ? 'PreisAndere' : 'Preis', [AC.i18n.euro(preis.median), preis.anzahl]);
      }
      const anzahl = preis?.anzahl ?? 0;
      if (anzahl) return anzahl === 1 ? t('wertZuWenigeEins') : wert('ZuWenige', anzahl);
      if (suche?.status === 'fertig') return t('preisKeineAngebote');
      return wert('Offen');
    }

    /**
     * Abschnitt mit Button bzw. Ergebnis der Suche nach ähnlichen Anzeigen.
     * @param preis Vergleichspreise aus Suche und Datenbank (vereintePreise)
     */
    function suchAbschnitt(zustand, suche, preisBasis, preis, unsicher = false) {
      const variante = zustand.daten
        ? AC.suche.varianteAusBeschreibung(zustand.daten.titel, zustand.daten.beschreibung)?.text : null;
      const varianteZeile = variante ? h('p', { class: 'ac-eckdaten' }, t('varianteErkannt', variante)) : null;
      const preisAbsatz = preisBasis?.art === 'foto'
        ? h('p', { class: 'ac-eckdaten' }, t('preisMedianFoto', [AC.i18n.euro(preisBasis.median), preisBasis.anzahl]))
        : preisBasis?.art === 'datenbank' ? h('p', { class: 'ac-eckdaten' }, preisZeile({ ...preisBasis, ausDatenbank: preisBasis.anzahl }))
          : preis ? h('p', { class: 'ac-eckdaten' }, preisZeile(preis)) : null;
      const knopf = (text, gesperrt = false) => {
        const element = h('button', { type: 'button', class: 'ac-suchen' }, text);
        element.disabled = gesperrt;
        element.addEventListener('click', () => aktionen.suchen());
        return element;
      };
      const zeile = [t(app ? 'appZeilePreis' : 'zeilePreis'), sucheWert(suche, preisBasis, preis, unsicher)];
      const teil = (...inhalt) => klappAbschnitt(zustand, 'suche', 'ac-suche', zeile, ...inhalt);

      // Vor der Suche: Variante und ggf. Preise aus der Datenbank
      if (!suche) return teil(varianteZeile, preisAbsatz, preisBasis?.art === 'foto' ? null : angebotListe(preis), knopf(t('sucheKnopf')));
      if (suche.status === 'laeuft') {
        return teil(
          suche.automatisch ? h('p', { class: 'ac-meldung' }, t('sucheAutoStart')) : null,
          varianteZeile, preisAbsatz, knopf(t('sucheLaeuft'), true));
      }
      if (suche.status === 'meldung') {
        return teil(h('p', { class: 'ac-meldung' }, meldungText(suche.meldung)), varianteZeile, preisAbsatz, knopf(t('sucheKnopf')));
      }

      const d = suche.daten;
      // Marktpreis anderer Nutzer: keine eigene Liste; auf Klick wird selbst gesucht
      if (d.marktVonAnderen) {
        return teil(
          h('p', { class: 'ac-eckdaten' }, t('marktVonAnderen', Math.max(1, Math.round((d.marktAlterSekunden ?? 0) / 3600)))),
          varianteZeile, preisAbsatz, knopf(t('sucheKnopf')));
      }
      const hinweise = [
        !d.fotosVerglichen && t('fotosNichtVerglichen'),
        d.fotosVerglichen && d.fehlendeFotos > 0 && t('nichtVerglicheneFotos', d.fehlendeFotos),
        !d.verkaeuferBekannt && t('verkaeuferUnbekannt'),
        d.treffer.some((x) => x.aehnlicherTitel && !x.gleichesFoto) && t('titelHinweis'),
      ].filter(Boolean);
      return teil(
        d.automatisch ? h('p', { class: 'ac-eckdaten' }, t('sucheAutomatisch')) : null,
        h('p', { class: 'ac-eckdaten' }, t('sucheZusammenfassung', [d.woerter.join(' '), AC.i18n.datum(d.zeit), d.geprueft])),
        // Gerät in untypischer Kategorie: gesucht wurde in der passenden Gerätekategorie
        d.geraeteKategorie ? h('p', { class: 'ac-eckdaten' }, t('sucheGeraeteKategorie', t(`kategorie_${d.geraeteKategorie}`))) : null,
        d.treffer.length ? h('ul', { class: 'ac-treffer' }, ...d.treffer.map(suchEintrag)) : null,
        // Ohne Treffer und ohne Vergleichsangebote: kurze Meldung
        !d.treffer.length && !(preisBasis?.art !== 'foto' && preis?.angebote?.length) ? h('p', {}, t('sucheKeineTreffer')) : null,
        varianteZeile,
        // Gleiches Foto hat Vorrang vor dem Titelvergleich; dann steht hier die Basis
        preisAbsatz,
        preisBasis?.art === 'foto' ? null : angebotListe(preis),
        ...hinweise.map((text) => h('p', { class: 'ac-meldung' }, text)));
    }

    /** Stand und Treffer des Foto-Abgleichs zu den weiteren Anzeigen. */
    function listenFotoZeilen(daten, liste) {
      const abgleich = liste.fotoAbgleich;
      if (!abgleich) return [];
      const zeile = (klasse, text) => h('p', { class: klasse }, text);
      const fehlend = liste.fehlendeBilder ? zeile('ac-meldung', t('listenFotoFehlend', liste.fehlendeBilder)) : null;
      if (abgleich.status === 'aus') return [zeile('ac-eckdaten', t('listenFotoAus'))];
      if (abgleich.status === 'ohneVerkaeufer') return [zeile('ac-meldung', t('fehlerVerkaeufer'))];
      if (abgleich.status === 'ohneFotos') return [zeile('ac-eckdaten', t('listenFotoOhne')), fehlend];
      if (abgleich.status === 'fehler') return [zeile('ac-meldung', t('listenFotoFehler', meldungText(abgleich.fehler)))];

      const treffer = AC.rules.listenFotos(daten, liste);
      const text = { fremd: 'listenZeileFremd', original: 'listenZeileOriginal', hersteller: 'listenZeileHersteller' };
      return [
        zeile('ac-eckdaten', t(treffer.length ? 'listenFotoGeprueft' : 'listenFotoKeine', abgleich.verglichen)),
        treffer.length ? h('ul', { class: 'ac-listenfotos' }, ...treffer.map((x) => h('li', {},
          t(text[x.art], [x.preisCent > 0 ? `${x.adId} (${AC.i18n.euro(x.preisCent)})` : x.adId, x.andere.slice(0, 3).join(', ')])))) : null,
        fehlend,
      ];
    }

    /** Einklappbarer Abschnitt "Weitere Anzeigen (X)" mit kurzer Zusammenfassung. */
    function verkaeuferAbschnitt(zustand) {
      const { daten, verkaeufer } = zustand;
      if (!daten.verkaeufer?.id) return null;
      const liste = verkaeufer?.status === 'fertig' ? verkaeufer.daten : null;
      const online = daten.verkaeufer.anzeigenOnline;
      const anzahl = liste && !(liste.unvollstaendig && typeof online === 'number') ? liste.anzeigen.length : online;
      const ueberschrift = typeof anzahl === 'number' ? t('weitereAnzeigen', anzahl) : t('weitereAnzeigenOhneZahl');

      const knopf = (text, gesperrt = false) => {
        const element = h('button', { type: 'button', class: 'ac-suchen' }, text);
        element.disabled = gesperrt;
        element.addEventListener('click', () => aktionen.verkaeufer());
        return element;
      };
      let inhalt;
      if (!verkaeufer) inhalt = [knopf(t('verkaeuferKnopf'))];
      else if (verkaeufer.status === 'laeuft') {
        inhalt = [verkaeufer.automatisch ? h('p', { class: 'ac-meldung' }, t('verkaeuferAutoStart')) : null, knopf(t('verkaeuferLaeuft'), true)];
      } else if (verkaeufer.status === 'meldung') {
        inhalt = [h('p', { class: 'ac-meldung' }, meldungText(verkaeufer.meldung)), knopf(t('verkaeuferKnopf'))];
      } else {
        const g = AC.rules.GRENZEN;
        const kz = AC.verkaeuferListe.auswerten(liste, Date.now(), {
          neuTage: g.verkaeuferNeuTage, auffaelligAbCent: g.verkaeuferAuffaelligAbCent, neuwareAbCent: g.neuwareAbCent,
        });
        inhalt = [
          liste.automatisch ? h('p', { class: 'ac-eckdaten' }, t('verkaeuferAutomatisch')) : null,
          h('p', {}, t('verkaeuferZusammenfassung', [kz.anzahl, AC.i18n.datum(liste.zeit), kz.neu, kz.neuAuffaellig, AC.i18n.euro(g.verkaeuferAuffaelligAbCent)])),
          kz.preisMin !== null ? h('p', { class: 'ac-eckdaten' }, t('verkaeuferPreise', [AC.i18n.euro(kz.preisMin), AC.i18n.euro(kz.preisMax)])) : null,
          h('p', { class: 'ac-eckdaten' }, t('verkaeuferNeuwareZahl', [kz.neuwareTeuer, AC.i18n.euro(g.neuwareAbCent)])),
          liste.unvollstaendig ? h('p', { class: 'ac-eckdaten' }, t('verkaeuferUnvollstaendig', kz.anzahl)) : null,
          ...listenFotoZeilen(daten, liste),
        ];
      }

      // Gezählt werden die anderen Anzeigen (ohne die geöffnete)
      const weitere = liste ? liste.anzeigen.filter((a) => String(a.adId) !== String(daten.anzeigenId)).length : 0;
      const kurz = liste ? (weitere > 0 ? wert('Geprueft', weitere) : wert('Keine'))
        : verkaeufer?.status === 'laeuft' ? wert('Laeuft')
          : verkaeufer?.status === 'meldung' ? wert('Fehler') : wert('NichtGeprueft');
      return klappAbschnitt(zustand, 'verkaeufer', 'ac-verkaeufer', [ueberschrift, kurz],
        h('div', { class: 'ac-verkaeufer-inhalt' }, ...inhalt));
    }

    const URTEILE_FALSCH = [['zu_streng', 'meldenZuStreng'], ['zu_mild', 'meldenZuMild'], ['sonstiges', 'meldenSonstiges']];
    const MAX_KOMMENTAR = 300;
    // Beim Neuzeichnen während des Tippens Fokus und Cursor im Kommentarfeld erhalten
    let fokusMerker = null;

    /** Knopf, der nur über die Aktion wirkt (Texte als Textknoten). */
    function knopfMit(klasse, text, aktion, gesperrt = false) {
      const element = h('button', { type: 'button', class: klasse }, text);
      element.disabled = gesperrt;
      element.addEventListener('click', aktion);
      return element;
    }

    /** Auswahl, Kommentar und "Senden" zu "Falsch bewertet". */
    function meldeEingabe(zustand, r) {
      const sendet = r.status === 'sendet';
      // Im Browser auch vor „Passt“ die manuelle Prüfung der Momentaufnahme bestätigen.
      const hinweis = app ? null : h('p', { class: 'ac-melde-hinweis' }, t('feedbackLesen'));
      const abbrechen = knopfMit('ac-link', t('meldenAbbrechen'), () => aktionen.meldeFormular(false), sendet);
      if (!app && r.positiv) {
        const senden = knopfMit('ac-suchen', t(sendet ? 'meldenSendet' : 'meldenSenden'), e => {
          if (e.isTrusted) aktionen.melde('passt');
        }, sendet);
        return h('div', { class: 'ac-melde-formular' },
          h('p', { class: 'ac-melde-art' }, t('meldenPasst')), hinweis,
          h('div', { class: 'ac-melde-knoepfe' }, senden, abbrechen));
      }
      const kommentar = h('textarea', {
        class: 'ac-melde-text', rows: '3', maxlength: String(MAX_KOMMENTAR), 'aria-label': t('meldenKommentarLabel'),
      });
      kommentar.value = r.kommentar ?? '';
      kommentar.disabled = sendet;
      const zaehler = h('span', { class: 'ac-melde-zaehler', 'aria-hidden': 'true' }, `${kommentar.value.length}/${MAX_KOMMENTAR}`);
      kommentar.addEventListener('input', () => {
        r.kommentar = kommentar.value.slice(0, MAX_KOMMENTAR);
        zaehler.textContent = `${r.kommentar.length}/${MAX_KOMMENTAR}`;
      });
      const fehlerZeile = h('p', { class: 'ac-meldung', role: 'alert' });
      fehlerZeile.hidden = r.status !== 'fehler';
      if (r.status === 'fehler') fehlerZeile.textContent = t('meldenFehler', meldungText(r.fehler));
      const name = `ac-melde-art-${zustand.anzeigenId}`;
      const auswahl = h('div', { class: 'ac-melde-auswahl', role: 'radiogroup', 'aria-label': t('meldenArtLabel') },
        ...URTEILE_FALSCH.map(([wert, schluessel]) => {
          const knopf = h('input', { type: 'radio', name, value: wert });
          knopf.checked = r.auswahl === wert;
          knopf.disabled = sendet;
          knopf.addEventListener('change', () => {
            r.auswahl = wert;
            fehlerZeile.hidden = true;
          });
          return h('label', {}, knopf, ' ', t(schluessel));
        }));
      const senden = knopfMit('ac-suchen', t(sendet ? 'meldenSendet' : 'meldenSenden'), e => {
        if (!app && !e.isTrusted) return;
        if (!r.auswahl) {
          fehlerZeile.textContent = t('meldenAuswahlFehlt');
          fehlerZeile.hidden = false;
          return;
        }
        aktionen.melde(r.auswahl, r.kommentar ?? '');
      }, sendet);
      return h('div', { class: 'ac-melde-formular' },
        h('p', { class: 'ac-melde-art' }, t('meldenArtLabel')),
        auswahl,
        h('label', { class: 'ac-melde-label' }, t('meldenKommentarLabel')),
        kommentar,
        zaehler,
        hinweis,
        fehlerZeile,
        h('div', { class: 'ac-melde-knoepfe' }, senden, abbrechen));
    }

    /** Symbol als Inline-SVG (nur Schmuck; der Knopf trägt das aria-label). */
    function symbol(pfad) {
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      for (const [name, wert] of Object.entries({
        viewBox: '0 0 24 24', width: '22', height: '22', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.6',
        'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false',
      })) svg.setAttribute(name, wert);
      const linie = document.createElementNS(ns, 'path');
      linie.setAttribute('d', pfad);
      svg.append(linie);
      return svg;
    }
    const ZAHNRAD = 'M10 2h4l.6 2.4 2 .9 2.2-1.1 2.4 3.6-1.7 1.8v4.8l1.7 1.8-2.4 3.6-2.2-1.1-2 .9L14 22h-4l-.6-2.4-2-.9-2.2 1.1-2.4-3.6 1.7-1.8V9.6L2.8 7.8l2.4-3.6 2.2 1.1 2-.9Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z';
    const HAKEN = 'M5 12.5l4.5 4.5L19 7.5';
    const KREUZ = 'M6.5 6.5l11 11M17.5 6.5l-11 11';
    const PFEIL_ZU = 'M6 15l6-6 6 6';
    const PFEIL_AUF = 'M6 9l6 6 6-6';

    /** Quadratischer Rückmelde-Knopf nur mit Symbol (App und Erweiterung). */
    function symbolKnopf(art, pfad, text, aktion, gesperrt) {
      const element = knopfMit(`ac-symbol-knopf ac-melde-${art}`, '', aktion, gesperrt);
      element.setAttribute('aria-label', text);
      element.title = text;
      element.append(symbol(pfad));
      return element;
    }

    /**
     * Rückmeldung in zwei Teilen – die Zeile "Stimmt die Einschätzung?" mit Haken und X  und darunter im Inhalt Formular, Fehler bzw. Dank. Der Hinweis
     * zum Mitsenden steht nur im aufgeklappten Formular. Ohne Server nicht angezeigt.
     * @returns [zeile | null, rest | null]
     */
    function meldenApp(zustand) {
      if (zustand.abgleich?.status === 'aus' || typeof aktionen.melde !== 'function') return [null, null];
      const r = zustand.rueckmeldung;
      if (r?.status === 'gesendet') {
        return [null, h('section', { class: 'ac-melden ac-karte', 'aria-label': t('abschnittRueckmeldung') },
          h('div', { class: 'ac-melde-danke' },
            h('p', { role: 'status' }, t('meldenDanke')),
            knopfMit('ac-link', t('meldenAendern'), () => aktionen.meldeFormular(true))))];
      }
      const sendet = r?.status === 'sendet';
      const offen = r?.status === 'formular' || (['fehler', 'sendet'].includes(r?.status) && r.verdict !== 'passt');
      const positiv = !app && offen && r.positiv;
      const passt = symbolKnopf('passt', HAKEN, t(sendet && r.verdict === 'passt' ? 'meldenSendet' : 'meldenPasst'), () => app ? aktionen.melde('passt') : aktionen.meldeFormular(!positiv, true), sendet);
      if (!app) passt.setAttribute('aria-expanded', String(Boolean(positiv)));
      const falsch = symbolKnopf('falsch', KREUZ, t('meldenFalsch'), () => aktionen.meldeFormular(!offen || positiv), sendet);
      falsch.setAttribute('aria-expanded', String(offen && !positiv));
      const zeile = h('section', { class: 'ac-melde-zeile', 'aria-label': t('abschnittRueckmeldung') },
        h('p', { class: 'ac-melde-frage' }, t('meldenFrage')),
        h('div', { class: 'ac-melde-knoepfe' }, passt, falsch));
      const fehler = !offen && r?.status === 'fehler' ? h('p', { class: 'ac-meldung', role: 'alert' }, t('meldenFehler', meldungText(r.fehler))) : null;
      const rest = fehler || offen
        ? h('section', { class: 'ac-melden ac-karte', 'aria-label': t('abschnittRueckmeldung') },
          fehler, offen ? meldeEingabe(zustand, r) : null, app && offen ? h('p', { class: 'ac-melde-hinweis' }, t('meldenHinweis')) : null)
        : null;
      return [zeile, rest];
    }

    /** Merkt Fokus und Cursor im Kommentarfeld des angezeigten Panels. */
    function merkeFokus() {
      const feld = document.activeElement;
      fokusMerker = feld?.matches?.(`#${PANEL_ID} .ac-melde-text`)
        ? { anfang: feld.selectionStart, ende: feld.selectionEnd } : null;
    }

    /** Nach dem Einfügen eines neu gezeichneten Panels: Fokus im Kommentarfeld wiederherstellen. */
    function nachEinfuegen(panelElement) {
      if (!fokusMerker) return;
      const feld = panelElement.querySelector('.ac-melde-text');
      if (feld && !feld.disabled) {
        feld.focus({ preventScroll: true });
        feld.setSelectionRange(fokusMerker.anfang, fokusMerker.ende);
      }
      fokusMerker = null;
    }

    /**
     * Link(s) zu den Gegen-Anzeigen eines Grundes (gleiches Foto, gleicher Text oder Satz): öffnet
     * die andere Anzeige auf kleinanzeigen.de in einem neuen Tab (App: extern, siehe app.js).
     * Nichts, solange die Nummer nicht bekannt ist. Nur geprüfte Nummern landen in der Adresse.
     */
    function andereAnzeigen(grund) {
      const ids = [...new Set((grund.anzeigen ?? []).map((a) => String(a?.adId ?? '')).filter((id) => /^\d{6,20}$/.test(id)))].slice(0, 3);
      if (!ids.length) return null;
      const link = (id, text) => h('a', {
        class: 'ac-grund-link', href: `https://www.kleinanzeigen.de/s-anzeige/${id}`, target: '_blank', rel: 'noopener noreferrer', title: t('anzeigeNummer', id),
      }, text);
      return h('span', { class: 'ac-grund-links' }, ...(ids.length === 1
        ? [link(ids[0], t('andereAnzeigeAnsehen'))]
        : [t('andereAnzeigenAnsehen'), ' ', ...ids.flatMap((id, i) => [i ? ' · ' : null, link(id, String(i + 1))])]));
    }

    /**
     * Einmaliger, dezenter Hinweis nach einem Update: eine graue Zeile "Neu in Version X – ansehen"
     * mit ×; "ansehen" klappt die Punkte im Panel auf. Ansehen oder Wegklicken beendet den Hinweis.
     */
    function neuAbschnitt() {
      const neu = neuHinweis?.lies?.();
      if (!neu || !Array.isArray(neu.punkte) || !neu.punkte.length) return null;
      const weg = knopfMit('ac-neu-weg', '×', () => neuHinweis.weg());
      weg.setAttribute('aria-label', t('neuAusblenden'));
      weg.title = t('neuAusblenden');
      if (!neu.offen) {
        return h('section', { class: 'ac-neu', 'aria-label': t('neuInVersion', neu.version) },
          h('p', { class: 'ac-neu-zeile' },
            h('span', {}, t('neuInVersion', neu.version), ' – '),
            knopfMit('ac-link', t('neuAnsehen'), () => neuHinweis.ansehen())),
          weg);
      }
      return h('section', { class: 'ac-neu ac-neu-offen', 'aria-label': t('neuInVersion', neu.version) },
        h('div', { class: 'ac-neu-text' },
          h('h3', {}, t('neuInVersion', neu.version)),
          h('ul', { class: 'ac-neu-liste' }, ...neu.punkte.map((punkt) => h('li', {}, String(punkt))))),
        weg);
    }

    /** Liste der Gründe (Text, Links zu Gegen-Anzeigen, Punkte). */
    const gruendeListe = (ergebnis) => (ergebnis.gruende.length
      ? h('ul', { class: 'ac-gruende' }, ...ergebnis.gruende.map((g) =>
        h('li', { class: grundArt(g.punkte) },
          h('span', { class: 'ac-grund' }, g.text, andereAnzeigen(g)),
          h('span', { class: 'ac-punkte' }, punkteText(g.punkte)))))
      : h('p', { class: 'ac-leer' }, t('keineAuffaelligkeiten')));

    /** "Was jetzt?": bis zu 3 Tipps bei Gelb und Rot (core/tipps.js), sonst nichts. */
    function tippsAbschnitt(ergebnis, klasse = '') {
      const tipps = AC.tipps?.fuer(ergebnis) ?? [];
      if (!tipps.length) return null;
      return abschnitt(`ac-tipps-abschnitt${klasse}`, t('abschnittWasJetzt'),
        h('ul', { class: 'ac-tipps' }, ...tipps.map((schluessel) => h('li', {}, t(schluessel)))));
    }

    /** Nur die kompakte Bewertung wandert in die Kopfleiste. */
    function panelApp(zustand) {
      const { ergebnis, abgleich, suche } = zustand;
      merkeFokus();
      const [meldeZeile, meldeRest] = meldenApp(zustand);
      const kopf = bewertung(String(ergebnis.vertrauen), ergebnis.ampelText, zustand.titel, t('vertrauensScore', ergebnis.vertrauen));
      const zeilen = [
        suchAbschnitt(zustand, suche, ergebnis.preisBasis, AC.ablauf.vereintePreise(zustand), ergebnis.gruende.some((g) => g.id === 'preis-unsicher')),
        verkaeuferAbschnitt(zustand),
        abgleichAbschnitt(abgleich, zustand),
      ].filter(Boolean);
      const meldeHinweis = meldeZeile && !meldeRest ? h('p', { class: 'ac-melde-hinweis' }, t('meldenHinweis')) : null;
      return h('aside', { id: PANEL_ID, class: `ac-app ac-${ergebnis.ampel}${schema()}`, 'aria-label': t('appName'), lang: AC.i18n.sprache },
        kopf,
        h('div', { class: 'ac-inhalt' },
          meldeZeile, meldeHinweis, meldeRest,
          h('section', { class: 'ac-abschnitt ac-karte ac-gruende-abschnitt' },
            h('h3', {}, t('abschnittGruende')),
            gruendeListe(ergebnis),
            ergebnis.fehlend.length ? h('p', { class: 'ac-fehlend' }, t('fehlendText', ergebnis.fehlend.join(', '))) : null),
          zeilen.length ? h('div', { class: 'ac-karte ac-zeilen' }, ...zeilen) : null,
          tippsAbschnitt(ergebnis, ' ac-karte'),
          h('p', { class: 'ac-hinweis' }, t('hinweisKeinBeweis'))));
    }

    /**
     * Das ganze Panel zum Zustand einer Anzeige (zustand.ergebnis muss gesetzt sein).
     * Gründe, Prüfdetails, Tipps und Rückmeldung wie in der App.
     */
    function panel(zustand) {
      if (app) return panelApp(zustand);
      const { ergebnis, abgleich, suche } = zustand;
      merkeFokus();
      const [meldeZeile, meldeRest] = meldenApp(zustand);
      const zeilen = [
        suchAbschnitt(zustand, suche, ergebnis.preisBasis, AC.ablauf.vereintePreise(zustand), ergebnis.gruende.some((g) => g.id === 'preis-unsicher')),
        verkaeuferAbschnitt(zustand),
        abgleichAbschnitt(abgleich, zustand),
      ].filter(Boolean);

      return panelGeruest({
        ampel: ergebnis.ampel,
        zahl: String(ergebnis.vertrauen),
        urteil: ergebnis.ampelText,
        scoreText: t('vertrauensScore', ergebnis.vertrauen),
        titel: zustand.titel,
      }, [
        meldeZeile, meldeRest,
        neuAbschnitt(),
        h('section', { class: 'ac-abschnitt ac-karte ac-gruende-abschnitt' },
          // Überschrift nur für Screenreader; sichtbar spricht die Karte für sich
          h('h3', { class: 'ac-sr' }, t('abschnittGruende')),
          gruendeListe(ergebnis),
          ergebnis.fehlend.length ? h('p', { class: 'ac-fehlend' }, t('fehlendText', ergebnis.fehlend.join(', '))) : null),
        zeilen.length ? h('div', { class: 'ac-karte ac-zeilen' }, ...zeilen) : null,
        tippsAbschnitt(ergebnis, ' ac-karte'),
        AC.teilen.aktion(() => AC.teilen.anzeige(ergebnis), null, true),
        h('p', { class: 'ac-hinweis' }, t('hinweisKeinBeweis')),
      ]);
    }

    /** Panel mit Fragezeichen, wenn sich die Anzeige nicht lesen ließ (Kopf neutral). */
    const lesefehler = (text = t('lesefehler')) => panelGeruest({ ampel: 'unbekannt', zahl: '?' },
      [h('section', { class: 'ac-karte' }, h('p', { class: 'ac-leer' }, text))]);

    /** Abschnitt mit den Fotos der Anzeige und Buttons zur Rückwärts-Bildersuche. */
    function bilderleiste(bilder) {
      const karten = bilder.map((bildUrl, i) => {
        const kodiert = encodeURIComponent(bildUrl);
        const name = t('fotoNr', i + 1);
        return h('figure', { class: 'ac-karte' },
          h('img', { src: AC.parser.bildUrlMitRegel(bildUrl, AC.selectors.bild.vorschauRegel), alt: name, loading: 'lazy' }),
          h('figcaption', {}, name),
          h('div', { class: 'ac-knoepfe' }, ...BILDSUCHEN.map((suche) =>
            h('a', {
              href: suche.url(kodiert),
              target: '_blank',
              rel: 'noopener noreferrer',
              title: `${name}: ${t(suche.titel)}`,
            }, suche.name))));
      });
      return h('section', { id: LEISTE_ID, class: schema().trim() || null, lang: AC.i18n.sprache },
        h('h2', {}, t('bildersucheUeberschrift')),
        h('div', { class: 'ac-raster' }, ...karten));
    }

    return { h, panel, lesefehler, bilderleiste, sicheresBild, nachEinfuegen };
  }

  AC.ansicht = { erzeuge, PANEL_ID, LEISTE_ID, sichererLink, meldungText };
})();
