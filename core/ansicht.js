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
   * @param statusBild   (ampel, groesse) → Adresse des Status-Icons
   * @param eigeneBilder () → Adresspräfix der eigenen Bilder (Icons) oder null
   * @param aktionen     { suchen(), verkaeufer(), einstellungen(), melde(urteil, kommentar), meldeFormular(offen) } für die Buttons
   * @param einklappbar  Kopf klappt das Panel ein und aus (Erweiterung); in der App immer offen
   * @param eingeklappt  { lies(), setze(wert) } gemerkter Zustand des ganzen Panels
   * @param neuHinweis   optional { lies() → { version, punkte[], offen } | null, ansehen(), weg() }:
   *                     einmaliger Hinweis "Neu in Version X" nach einem Update (Erweiterung)
   * @param dunkel       optional () → true für das dunkle Farbschema (Einstellung "Darstellung")
   * @param app          true nur in der App: Ergebnis im App-Aufbau (Kopf mit Urteil, Score und Rückmeldung zum
   *                     Verschieben in die Kopfleiste, Karten, zweispaltige Zeilen). Die Erweiterung setzt es nie.
   */
  function erzeuge({ statusBild, eigeneBilder, aktionen, einklappbar = true, eingeklappt, neuHinweis = null, dunkel = () => false, app = false }) {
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

    /**
     * Gerüst: Kopf mit großem Status-Icon, Score und Urteil (zugleich Ein-/Ausklappen),
     * darunter der Inhalt in Abschnitten.
     */
    function panelGeruest({ ampel, zahl, urteil, scoreText, titel }, inhalt) {
      const pfeil = einklappbar ? h('span', { class: 'ac-pfeil', 'aria-hidden': 'true' }) : null;
      const kopf = h(einklappbar ? 'button' : 'div', einklappbar ? { type: 'button', class: 'ac-kopf' } : { class: 'ac-kopf' },
        h('img', { class: 'ac-status', src: statusBild(ampel, 32), width: '32', height: '32', alt: '' }),
        h('span', { class: 'ac-wert' },
          h('span', { class: 'ac-zahlzeile' },
            h('span', { class: 'ac-zahl' }, zahl),
            zahl !== '?' ? h('span', { class: 'ac-von' }, '/100') : null),
          urteil ? h('span', { class: 'ac-urteil' }, urteil) : null,
          // Für Screenreader: "Vertrauens-Score: 40 von 100"
          scoreText ? h('span', { class: 'ac-sr' }, scoreText) : null),
        pfeil);
      const panel = h('aside', { id: PANEL_ID, class: `ac-${ampel}${schema()}`, 'aria-label': t('appName'), lang: AC.i18n.sprache },
        kopf,
        h('div', { class: 'ac-inhalt' },
          titel ? h('p', { class: 'ac-titel' }, titel) : null,
          ...inhalt));
      if (!einklappbar) return panel;

      const anwenden = () => {
        const zu = eingeklappt.lies();
        panel.classList.toggle('ac-eingeklappt', zu);
        kopf.setAttribute('aria-expanded', String(!zu));
        kopf.title = t(zu ? 'ausklappen' : 'einklappen');
        pfeil.textContent = zu ? '▾' : '▴';
      };
      kopf.addEventListener('click', () => {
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
     * @param art 'suche' | 'verkaeufer' (Schlüssel in zustand.klapp)
     * @param status 'ok' (grün: hat geklappt) oder 'grau' (nicht möglich bzw. nur Information)
     */
    function klappAbschnitt(zustand, art, klasse, kurzzeile, status, ...inhalt) {
      // App: zweispaltige Zeile [Bezeichnung, Wert]; Erweiterung: eine Kurzzeile
      const kurz = Array.isArray(kurzzeile)
        ? [h('span', { class: 'ac-zeile-name' }, kurzzeile[0]), h('span', { class: 'ac-zeile-wert' }, kurzzeile[1])]
        : [h('span', { class: `ac-kurz ac-kurz-${status}` }, kurzzeile)];
      const bereich = h('details', { class: `ac-abschnitt ac-klapp ${klasse}` },
        h('summary', {}, ...kurz),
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
      if (app && zustand) {
        return klappAbschnitt(zustand, 'datenbank', `ac-abgleich ac-abgleich-${abgleich.status}`,
          [t('abschnittDatenbank'), abgleichWertApp(abgleich)], 'grau', h('p', {}, text, ' ', einstellungen));
      }
      return abschnitt(`ac-abgleich ac-abgleich-${abgleich.status}`, t('abschnittDatenbank'),
        h('p', {}, text, ' ', einstellungen));
    }

    /** App: kurzer Wert der Zeile "Datenbank". */
    function abgleichWertApp(abgleich) {
      if (abgleich.status === 'laeuft') return t('appWertLaeuft');
      if (abgleich.status === 'aus') return t('appWertAus');
      if (abgleich.status === 'fehler') return t('appWertFehler');
      const { imageMatches, textMatches } = abgleich.treffer;
      const anzahl = new Set([...imageMatches, ...textMatches].map((x) => x.adId)).size;
      return anzahl ? t('appWertTreffer', anzahl) : t('appWertKeineTreffer');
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

    /** Kurzzeile "Ähnliche Anzeigen": [Text, 'ok' | 'grau']. Farbe zeigt nur, ob der Vergleich geklappt hat. */
    function sucheKurz(suche, preisBasis, preis, unsicher) {
      const benoetigt = AC.rules.GRENZEN.preisMinVergleichswerte;
      if (preisBasis?.art === 'foto') {
        return [t('kurzPreisFoto', [AC.i18n.euro(preisBasis.median), preisBasis.anzahl]), 'ok'];
      }
      if (suche?.status === 'laeuft') return [t('kurzPreisLaeuft'), 'grau'];
      // Automatische Suche wartet nur auf den Mindestabstand: kein Fehler
      if (suche?.status === 'meldung' && suche.meldung?.schluessel === 'wartenAuto') return [t('kurzPreisWartet'), 'grau'];
      if (suche?.status === 'meldung') return [t('kurzPreisMeldung', meldungText(suche.meldung)), 'grau'];
      if (unsicher) return [t('kurzPreisUnsicher'), 'grau'];
      if (preis?.anzahl >= benoetigt) {
        return [t(preis.vonAnderen ? 'kurzPreisAndere' : 'kurzPreisOk', [AC.i18n.euro(preis.median), preis.anzahl]), 'ok'];
      }
      if (suche?.status === 'fertig' || preis) return [t('kurzPreisZuWenige', [preis?.anzahl ?? 0]), 'grau'];
      return [t('kurzPreisOffen'), 'grau'];
    }

    /** App: kurzer Wert der Zeile "Preisvergleich" (gleiche Fälle wie sucheKurz). */
    function sucheWertApp(suche, preisBasis, preis, unsicher) {
      const benoetigt = AC.rules.GRENZEN.preisMinVergleichswerte;
      if (preisBasis?.art === 'foto') return t('appWertPreisFoto', [AC.i18n.euro(preisBasis.median), preisBasis.anzahl]);
      if (suche?.status === 'laeuft') return t('appWertLaeuft');
      if (suche?.status === 'meldung' && suche.meldung?.schluessel === 'wartenAuto') return t('appWertWartet');
      if (suche?.status === 'meldung') return t('appWertFehler');
      if (unsicher) return t('appWertUnsicher');
      if (preis?.anzahl >= benoetigt) {
        return t(preis.vonAnderen ? 'appWertPreisAndere' : 'appWertPreis', [AC.i18n.euro(preis.median), preis.anzahl]);
      }
      if (suche?.status === 'fertig' || preis) return t('appWertZuWenige', preis?.anzahl ?? 0);
      return t('appWertOffen');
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
        : preis ? h('p', { class: 'ac-eckdaten' }, preisZeile(preis)) : null;
      const knopf = (text, gesperrt = false) => {
        const element = h('button', { type: 'button', class: 'ac-suchen' }, text);
        element.disabled = gesperrt;
        element.addEventListener('click', () => aktionen.suchen());
        return element;
      };
      const [kurz, status] = sucheKurz(suche, preisBasis, preis, unsicher);
      const zeile = app ? [t('appZeilePreis'), sucheWertApp(suche, preisBasis, preis, unsicher)] : kurz;
      const teil = (...inhalt) => klappAbschnitt(zustand, 'suche', 'ac-suche', zeile, status, ...inhalt);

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
      const kurz = liste ? (weitere > 1 ? t('kurzVerkaeuferGeprueft', weitere) : weitere === 1 ? t('kurzVerkaeuferEine') : t('kurzVerkaeuferKeine'))
        : verkaeufer?.status === 'laeuft' ? t('kurzVerkaeuferLaeuft')
          : verkaeufer?.status === 'meldung' ? t('kurzPreisMeldung', meldungText(verkaeufer.meldung))
            : t('kurzVerkaeuferOffen', ueberschrift);
      const wert = liste ? (weitere > 0 ? t('appWertGeprueft', weitere) : t('appWertKeine'))
        : verkaeufer?.status === 'laeuft' ? t('appWertLaeuft')
          : verkaeufer?.status === 'meldung' ? t('appWertFehler') : t('appWertNichtGeprueft');
      return klappAbschnitt(zustand, 'verkaeufer', 'ac-verkaeufer', app ? [ueberschrift, wert] : kurz, 'grau',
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

    /** Knopf der Rückmeldezeile; das Zeichen davor ist nur Schmuck (Screenreader lesen den Text). */
    function meldeKnopf(art, zeichen, text, aktion, gesperrt) {
      const element = knopfMit(`ac-melde-knopf ac-melde-${art}`, '', aktion, gesperrt);
      element.append(h('span', { 'aria-hidden': 'true' }, `${zeichen} `), text);
      return element;
    }

    /** Auswahl, Kommentar und "Senden" zu "Falsch bewertet". */
    function meldeEingabe(zustand, r) {
      const sendet = r.status === 'sendet';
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
      const senden = knopfMit('ac-suchen', t(sendet ? 'meldenSendet' : 'meldenSenden'), () => {
        if (!r.auswahl) {
          fehlerZeile.textContent = t('meldenAuswahlFehlt');
          fehlerZeile.hidden = false;
          return;
        }
        aktionen.melde(r.auswahl, r.kommentar ?? '');
      }, sendet);
      const abbrechen = knopfMit('ac-link', t('meldenAbbrechen'), () => aktionen.meldeFormular(false), sendet);
      return h('div', { class: 'ac-melde-formular' },
        h('p', { class: 'ac-melde-art' }, t('meldenArtLabel')),
        auswahl,
        h('label', { class: 'ac-melde-label' }, t('meldenKommentarLabel')),
        kommentar,
        zaehler,
        fehlerZeile,
        h('div', { class: 'ac-melde-knoepfe' }, senden, abbrechen));
    }

    /**
     * Rückmeldung direkt unter dem Kopf: "Stimmt die Einschätzung?" mit "Passt" / "Falsch bewertet";
     * "Falsch bewertet" klappt darunter Auswahl und Kommentar auf. Nach dem Senden bleibt der Dank.
     * Ohne Server nicht angezeigt.
     */
    function meldenAbschnitt(zustand) {
      if (zustand.abgleich?.status === 'aus' || typeof aktionen.melde !== 'function') return null;
      const r = zustand.rueckmeldung;
      const bereich = (...inhalt) => h('section', { class: 'ac-melden', 'aria-label': t('abschnittRueckmeldung') }, ...inhalt);

      if (r?.status === 'gesendet') {
        return bereich(h('div', { class: 'ac-melde-danke' },
          h('p', { role: 'status' }, t('meldenDanke')),
          knopfMit('ac-link', t('meldenAendern'), () => aktionen.meldeFormular(true))));
      }
      const sendet = r?.status === 'sendet';
      const sendetPasst = sendet && r.verdict === 'passt';
      const offen = r?.status === 'formular' || (['fehler', 'sendet'].includes(r?.status) && r.verdict !== 'passt');
      const passt = meldeKnopf('passt', '👍', t(sendetPasst ? 'meldenSendet' : 'meldenPasst'), () => aktionen.melde('passt'), sendet);
      const falsch = meldeKnopf('falsch', '👎', t('meldenFalsch'), () => aktionen.meldeFormular(!offen), sendet);
      falsch.setAttribute('aria-expanded', String(offen));
      return bereich(
        h('p', { class: 'ac-melde-frage' }, t('meldenFrage')),
        h('div', { class: 'ac-melde-knoepfe' }, passt, falsch),
        !offen && r?.status === 'fehler' ? h('p', { class: 'ac-meldung', role: 'alert' }, t('meldenFehler', meldungText(r.fehler))) : null,
        offen ? meldeEingabe(zustand, r) : null,
        h('p', { class: 'ac-melde-hinweis' }, t('meldenHinweis')));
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
    const HAKEN = 'M5 12.5l4.5 4.5L19 7.5';
    const KREUZ = 'M6.5 6.5l11 11M17.5 6.5l-11 11';

    /** App: quadratischer Rückmelde-Knopf nur mit Symbol. */
    function symbolKnopf(art, pfad, text, aktion, gesperrt) {
      const element = knopfMit(`ac-symbol-knopf ac-melde-${art}`, '', aktion, gesperrt);
      element.setAttribute('aria-label', text);
      element.title = text;
      element.append(symbol(pfad));
      return element;
    }

    /**
     * App: Rückmeldung in zwei Teilen – die Zeile "Stimmt die Einschätzung?" mit Haken und X (kommt in den
     * Kopf) und darunter im Inhalt Formular, Fehler bzw. Dank. Verhalten wie meldenAbschnitt.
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
      const passt = symbolKnopf('passt', HAKEN, t(sendet && r.verdict === 'passt' ? 'meldenSendet' : 'meldenPasst'), () => aktionen.melde('passt'), sendet);
      const falsch = symbolKnopf('falsch', KREUZ, t('meldenFalsch'), () => aktionen.meldeFormular(!offen), sendet);
      falsch.setAttribute('aria-expanded', String(offen));
      const zeile = h('section', { class: 'ac-melde-zeile', 'aria-label': t('abschnittRueckmeldung') },
        h('p', { class: 'ac-melde-frage' }, t('meldenFrage')),
        h('div', { class: 'ac-melde-knoepfe' }, passt, falsch));
      const fehler = !offen && r?.status === 'fehler' ? h('p', { class: 'ac-meldung', role: 'alert' }, t('meldenFehler', meldungText(r.fehler))) : null;
      const rest = fehler || offen
        ? h('section', { class: 'ac-melden ac-karte', 'aria-label': t('abschnittRueckmeldung') },
          fehler, offen ? meldeEingabe(zustand, r) : null, offen ? h('p', { class: 'ac-melde-hinweis' }, t('meldenHinweis')) : null)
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

    /**
     * App-Aufbau: Kopf (Urteil, Titel, Score) und Rückmeldezeile stehen vorn im Panel; app.js verschiebt sie in
     * die Kopfleiste. Danach Karten: Gründe, "Was jetzt?", Zeilen für Preisvergleich, weitere Anzeigen und Datenbank.
     */
    function panelApp(zustand) {
      const { ergebnis, abgleich, suche } = zustand;
      merkeFokus();
      const [meldeZeile, meldeRest] = meldenApp(zustand);
      const kopf = h('div', { class: 'ac-kopf ac-app-kopf' },
        h('div', { class: 'ac-kopf-links' },
          h('span', { class: 'ac-urteil' }, ergebnis.ampelText),
          zustand.titel ? h('span', { class: 'ac-titel' }, zustand.titel) : null),
        h('div', { class: 'ac-kopf-rechts', 'aria-hidden': 'true' },
          h('span', { class: 'ac-zahl' }, String(ergebnis.vertrauen)),
          h('span', { class: 'ac-von' }, '/100')),
        h('span', { class: 'ac-sr' }, t('vertrauensScore', ergebnis.vertrauen)));
      const zeilen = [
        suchAbschnitt(zustand, suche, ergebnis.preisBasis, AC.ablauf.vereintePreise(zustand), ergebnis.gruende.some((g) => g.id === 'preis-unsicher')),
        verkaeuferAbschnitt(zustand),
        abgleichAbschnitt(abgleich, zustand),
      ].filter(Boolean);
      const meldeHinweis = meldeZeile && !meldeRest ? h('p', { class: 'ac-melde-hinweis' }, t('meldenHinweis')) : null;
      return h('aside', { id: PANEL_ID, class: `ac-app ac-${ergebnis.ampel}${schema()}`, 'aria-label': t('appName'), lang: AC.i18n.sprache },
        kopf,
        meldeZeile,
        h('div', { class: 'ac-inhalt' },
          meldeRest,
          h('section', { class: 'ac-abschnitt ac-karte ac-gruende-abschnitt' },
            h('h3', {}, t('abschnittGruende')),
            gruendeListe(ergebnis),
            ergebnis.fehlend.length ? h('p', { class: 'ac-fehlend' }, t('fehlendText', ergebnis.fehlend.join(', '))) : null),
          tippsAbschnitt(ergebnis, ' ac-karte'),
          zeilen.length ? h('div', { class: 'ac-karte ac-zeilen' }, ...zeilen) : null,
          h('p', { class: 'ac-hinweis' }, t('hinweisKeinBeweis')),
          meldeHinweis));
    }

    /** Das ganze Panel zum Zustand einer Anzeige (zustand.ergebnis muss gesetzt sein). */
    function panel(zustand) {
      if (app) return panelApp(zustand);
      const { ergebnis, abgleich, suche } = zustand;
      merkeFokus();
      const liste = gruendeListe(ergebnis);

      return panelGeruest({
        ampel: ergebnis.ampel,
        zahl: String(ergebnis.vertrauen),
        urteil: ergebnis.ampelText,
        scoreText: t('vertrauensScore', ergebnis.vertrauen),
        titel: zustand.titel,
      }, [
        neuAbschnitt(),
        meldenAbschnitt(zustand),
        abschnitt('ac-gruende-abschnitt', t('abschnittGruende'),
          liste,
          ergebnis.fehlend.length ? h('p', { class: 'ac-fehlend' }, t('fehlendText', ergebnis.fehlend.join(', '))) : null),
        tippsAbschnitt(ergebnis),
        suchAbschnitt(zustand, suche, ergebnis.preisBasis, AC.ablauf.vereintePreise(zustand), ergebnis.gruende.some((g) => g.id === 'preis-unsicher')),
        verkaeuferAbschnitt(zustand),
        abgleichAbschnitt(abgleich),
        h('p', { class: 'ac-hinweis' }, `${t('appName')} · ${t('hinweisKeinBeweis')}`),
      ]);
    }

    /** Panel mit Fragezeichen, wenn sich die Anzeige nicht lesen ließ. */
    const lesefehler = (text = t('lesefehler')) => panelGeruest({ ampel: 'unbekannt', zahl: '?' }, [h('p', { class: 'ac-leer' }, text)]);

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
