/**
 * Content Script: liest die geöffnete Anzeige, blendet das Panel und die Buttons
 * zur Rückwärts-Bildersuche ein, meldet den Status für das Symbol in der Werkzeugleiste
 * und reagiert auf SPA-Navigation. Alle Texte kommen über AnzeigenCheck.i18n.
 */
(() => {
  'use strict';
  const AC = globalThis.AnzeigenCheck;
  const api = globalThis.browser ?? globalThis.chrome;
  const t = (schluessel, werte) => AC.i18n.t(schluessel, werte);

  const PANEL_ID = 'ac-panel';
  const LEISTE_ID = 'ac-bildersuche';
  const SPEICHER_EINGEKLAPPT = 'panelEingeklappt';
  const DROSSELUNG_MS = 400;
  const LESE_TIMEOUT_MS = 6000;
  // Kurz warten, bis die Seite vollständig gelesen ist, bevor der Server gefragt wird
  const ABGLEICH_VERZOEGERUNG_MS = 1500;

  const BILDSUCHEN = [
    { name: 'Lens', titel: 'bildsucheLens', url: (b) => `https://lens.google.com/uploadbyurl?url=${b}` },
    { name: 'TinEye', titel: 'bildsucheTineye', url: (b) => `https://tineye.com/search?url=${b}` },
    { name: 'Bing', titel: 'bildsucheBing', url: (b) => `https://www.bing.com/images/search?view=detailv2&iss=sbi&q=imgurl:${b}` },
  ];

  // Ampel → Dateiname der Status-Icons in extension/icons
  const STATUS = { gruen: 'gruen', gelb: 'gelb', rot: 'rot' };
  const statusBild = (ampel, groesse) => api.runtime.getURL(`icons/${STATUS[ampel] || 'neutral'}-${groesse}.png`);

  let eingeklappt = false;
  let geplant = false;
  let letzteUrl = location.href;
  let letzterStatus = null;
  let zustand = leererZustand(null);

  function leererZustand(anzeigenId) {
    return {
      anzeigenId, titel: null, daten: null, ergebnis: null, signatur: null, wartetSeit: Date.now(),
      abgleichGeplant: false, abgleich: null, suche: null, autoOffen: false,
    };
  }

  /** Kleiner DOM-Helfer. Texte landen immer als Textknoten im DOM, nie als HTML. */
  function h(tag, attribute = {}, ...kinder) {
    const element = document.createElement(tag);
    for (const [name, wert] of Object.entries(attribute)) element.setAttribute(name, wert);
    element.append(...kinder.filter((k) => k !== null && k !== false && k !== undefined));
    return element;
  }

  const entferne = (id) => document.getElementById(id)?.remove();

  function entferneAlles() {
    entferne(PANEL_ID);
    entferne(LEISTE_ID);
  }

  /** Fehler/Meldungen kommen als { schluessel, werte } (übersetzbar) oder { text } (z. B. vom Server). */
  const meldungText = (m) => (m?.schluessel ? t(m.schluessel, m.werte) : m?.text ?? t('erweiterungNeu'));

  /** Setzt das Symbol in der Werkzeugleiste für diesen Tab (nur bei Änderungen). */
  function meldeStatus(ampel) {
    const status = STATUS[ampel] || 'neutral';
    if (status === letzterStatus) return;
    letzterStatus = status;
    api.runtime.sendMessage({ typ: 'ac:status-icon', status }).catch(() => {});
  }

  /* ---------- Panel ---------- */

  function panelGeruest(ampel, kurzText, inhalt) {
    const pfeil = h('span', { class: 'ac-pfeil', 'aria-hidden': 'true' });
    const kopf = h('button', { type: 'button', class: 'ac-kopf' },
      h('img', { class: 'ac-status', src: statusBild(ampel, 32), width: '16', height: '16', alt: '' }),
      h('span', { class: 'ac-name' }, t('appName')),
      h('span', { class: 'ac-kurz' }, kurzText),
      pfeil);
    const panel = h('aside', { id: PANEL_ID, class: `ac-${ampel}`, 'aria-label': t('appName'), lang: AC.i18n.sprache },
      kopf, h('div', { class: 'ac-inhalt' }, ...inhalt));

    const anwenden = () => {
      panel.classList.toggle('ac-eingeklappt', eingeklappt);
      kopf.setAttribute('aria-expanded', String(!eingeklappt));
      kopf.title = t(eingeklappt ? 'ausklappen' : 'einklappen');
      pfeil.textContent = eingeklappt ? '▾' : '▴';
    };
    kopf.addEventListener('click', () => {
      eingeklappt = !eingeklappt;
      anwenden();
      api.storage.local.set({ [SPEICHER_EINGEKLAPPT]: eingeklappt }).catch(() => {});
    });
    anwenden();
    return panel;
  }

  // Angezeigt wird aus Sicht des Vertrauens-Scores: Risikopunkte ziehen ab
  const punkteText = (risiko) => (risiko > 0 ? `−${risiko}` : risiko < 0 ? `+${-risiko}` : t('info'));
  const grundArt = (risiko) => (risiko > 0 ? 'ac-risiko' : risiko < 0 ? 'ac-entlastung' : 'ac-info');

  /** Zeile zum Stand des Datenbank-Abgleichs. */
  function abgleichZeile(abgleich) {
    if (!abgleich) return null;
    const einstellungen = h('button', { type: 'button', class: 'ac-link' }, t('einstellungen'));
    einstellungen.addEventListener('click', () => {
      api.runtime.sendMessage({ typ: 'ac:einstellungen' }).catch(() => {});
    });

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
    }
    return h('p', { class: `ac-abgleich ac-abgleich-${abgleich.status}` }, text, ' ', einstellungen);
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

  function preisZeile({ median, anzahl }) {
    const benoetigt = AC.rules.GRENZEN.preisMinVergleichswerte;
    if (anzahl < benoetigt) return t('preisZuWenige', [anzahl, benoetigt]);
    return t('preisMedian', [AC.i18n.euro(median), anzahl]);
  }

  /** Abschnitt mit Button bzw. Ergebnis der Suche nach ähnlichen Anzeigen. */
  function suchAbschnitt(suche) {
    const knopf = (text, gesperrt = false) => {
      const element = h('button', { type: 'button', class: 'ac-suchen' }, text);
      element.disabled = gesperrt;
      element.addEventListener('click', () => sucheAehnliche(zustand));
      return element;
    };
    const abschnitt = (...inhalt) => h('div', { class: 'ac-suche' }, ...inhalt);

    if (!suche) return abschnitt(knopf(t('sucheKnopf')));
    if (suche.status === 'laeuft') {
      return abschnitt(
        suche.automatisch ? h('p', { class: 'ac-meldung' }, t('sucheAutoStart')) : null,
        knopf(t('sucheLaeuft'), true));
    }
    if (suche.status === 'meldung') {
      return abschnitt(h('p', { class: 'ac-meldung' }, meldungText(suche.meldung)), knopf(t('sucheKnopf')));
    }

    const d = suche.daten;
    const hinweise = [
      !d.fotosVerglichen && t('fotosNichtVerglichen'),
      d.fotosVerglichen && d.fehlendeFotos > 0 && t('nichtVerglicheneFotos', d.fehlendeFotos),
      !d.verkaeuferBekannt && t('verkaeuferUnbekannt'),
      d.treffer.some((x) => x.aehnlicherTitel && !x.gleichesFoto) && t('titelHinweis'),
    ].filter(Boolean);
    return abschnitt(
      h('h3', {}, t('sucheUeberschrift')),
      d.automatisch ? h('p', { class: 'ac-eckdaten' }, t('sucheAutomatisch')) : null,
      h('p', { class: 'ac-eckdaten' }, t('sucheZusammenfassung', [d.woerter.join(' '), AC.i18n.datum(d.zeit), d.geprueft])),
      d.treffer.length
        ? h('ul', { class: 'ac-treffer' }, ...d.treffer.map(suchEintrag))
        : h('p', {}, t('sucheKeineTreffer')),
      // Ältere gespeicherte Ergebnisse haben noch keinen Preisvergleich
      d.preisvergleich ? h('p', { class: 'ac-eckdaten' }, preisZeile(d.preisvergleich)) : null,
      ...hinweise.map((text) => h('p', { class: 'ac-meldung' }, text)));
  }

  function zeigePanel(ergebnis, abgleich, suche) {
    const liste = ergebnis.gruende.length
      ? h('ul', { class: 'ac-gruende' }, ...ergebnis.gruende.map((g) =>
        h('li', { class: grundArt(g.punkte) },
          h('span', { class: 'ac-punkte' }, punkteText(g.punkte)),
          h('span', {}, g.text))))
      : h('p', { class: 'ac-leer' }, t('keineAuffaelligkeiten'));

    const panel = panelGeruest(ergebnis.ampel, `${ergebnis.vertrauen}/100`, [
      h('p', { class: 'ac-urteil' },
        h('strong', {}, ergebnis.ampelText),
        h('span', { class: 'ac-score' }, t('vertrauensScore', ergebnis.vertrauen))),
      liste,
      ergebnis.fehlend.length ? h('p', { class: 'ac-fehlend' }, t('fehlendText', ergebnis.fehlend.join(', '))) : null,
      suchAbschnitt(suche),
      abgleichZeile(abgleich),
      h('p', { class: 'ac-hinweis' }, t('hinweisKeinBeweis')),
    ]);
    // Beim Neuzeichnen nicht nach oben springen
    const gescrollt = document.querySelector(`#${PANEL_ID} .ac-inhalt`)?.scrollTop ?? 0;
    entferne(PANEL_ID);
    document.body.append(panel);
    panel.querySelector('.ac-inhalt').scrollTop = gescrollt;
    meldeStatus(ergebnis.ampel);
  }

  function zeigeLesefehler() {
    if (document.getElementById(PANEL_ID)) return;
    document.body.append(panelGeruest('unbekannt', '?', [h('p', { class: 'ac-leer' }, t('lesefehler'))]));
    meldeStatus(null);
  }

  /* ---------- Rückwärts-Bildersuche ---------- */

  function zeigeBilderleiste(bilder) {
    entferne(LEISTE_ID);
    const anker = document.querySelector(AC.selectors.bildersucheAnker);
    if (!bilder || !anker) return;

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

    anker.before(h('section', { id: LEISTE_ID, lang: AC.i18n.sprache },
      h('h2', {}, t('bildersucheUeberschrift')),
      h('div', { class: 'ac-raster' }, ...karten)));
  }

  /* ---------- Ablauf ---------- */

  function aktualisiere() {
    const anzeigenId = AC.parser.anzeigenIdAusUrl(location.href);
    if (anzeigenId !== zustand.anzeigenId) {
      entferneAlles();
      zustand = leererZustand(anzeigenId);
    }
    if (!anzeigenId) {
      meldeStatus(null);
      return;
    }

    const daten = AC.parser.leseAnzeige(document, location.href);
    if (!daten) {
      if (!zustand.ergebnis && Date.now() - zustand.wartetSeit > LESE_TIMEOUT_MS) zeigeLesefehler();
      return;
    }

    const ergebnis = AC.rules.bewerte(daten, { treffer: alleTreffer(zustand) });
    const signatur = JSON.stringify([ergebnis, zustand.abgleich, zustand.suche]);
    const bilderSignatur = JSON.stringify(daten.bilder);
    const panelGeaendert = signatur !== zustand.signatur;
    const bilderGeaendert = bilderSignatur !== zustand.bilderSignatur;
    Object.assign(zustand, { titel: daten.titel, daten, ergebnis, signatur, bilderSignatur });

    // Neu zeichnen nur bei Änderungen oder wenn die Seite unsere Elemente entfernt hat
    if (panelGeaendert || !document.getElementById(PANEL_ID)) zeigePanel(ergebnis, zustand.abgleich, zustand.suche);
    if (bilderGeaendert || !document.getElementById(LEISTE_ID)) zeigeBilderleiste(daten.bilder);

    if (!zustand.abgleichGeplant) {
      zustand.abgleichGeplant = true;
      const ziel = zustand;
      setTimeout(() => gleicheAb(ziel), ABGLEICH_VERZOEGERUNG_MS);
      setTimeout(() => ladeSuche(ziel), ABGLEICH_VERZOEGERUNG_MS);
    }
  }

  /** Treffer aus Datenbank-Abgleich und Suche für die Bewertung zusammenführen. */
  function alleTreffer({ abgleich, suche }) {
    const datenbank = abgleich?.treffer;
    // Ohne bekannten Verkäufer könnte ein Treffer von ihm selbst stammen, dann zählt er nicht
    const fotos = suche?.daten?.verkaeuferBekannt
      ? suche.daten.treffer.filter((x) => x.gleichesFoto)
        .map((x) => ({
          adId: x.adId, sameSeller: x.gleicherVerkaeufer, distance: x.distanz,
          quelle: 'suche', sellerRef: x.verkaeufer, photos: x.fotos,
        }))
      : [];
    const suchPreis = suche?.daten?.preisvergleich?.anzahl ? suche.daten.preisvergleich : null;
    if (!datenbank && !fotos.length && !suchPreis) return null;
    return {
      textMatches: [], priceMedian: null, priceCount: 0, ...datenbank,
      imageMatches: [...(datenbank?.imageMatches ?? []), ...fotos],
      suchPreis,
    };
  }

  /** Anzeigendaten für den Hintergrunddienst, mit der Bildgröße zum Hashen. */
  const fuerHintergrund = (daten) => ({
    ...daten,
    bilder: daten.bilder?.map((url) => AC.parser.bildUrlMitRegel(url, AC.selectors.bild.hashRegel)) ?? null,
  });

  /**
   * Suche nach ähnlichen Anzeigen: auf Klick, automatisch bei einem Warnsignal oder
   * nur, um ein gespeichertes Ergebnis zu holen.
   * @returns die Antwort des Hintergrunddienstes
   */
  async function sucheAehnliche(ziel, { nurGespeichert = false, automatisch = false } = {}) {
    if (ziel !== zustand || !ziel.daten || ziel.suche?.status === 'laeuft') return null;
    if (!nurGespeichert) {
      ziel.suche = { status: 'laeuft', automatisch };
      plane();
    }

    let antwort;
    try {
      antwort = await api.runtime.sendMessage({
        typ: 'ac:suchen', anzeige: fuerHintergrund(ziel.daten), nurGespeichert, automatisch,
      });
    } catch {
      antwort = null;
    }
    if (ziel !== zustand) return null;
    if (antwort?.ok) ziel.suche = { status: 'fertig', daten: antwort.daten };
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

  /** Beim Öffnen: Gespeichertes anzeigen, sonst bei einem Warnsignal einmal selbst suchen. */
  async function ladeSuche(ziel) {
    const antwort = await sucheAehnliche(ziel, { nurGespeichert: true });
    if (ziel !== zustand || !antwort?.keine) return;
    ziel.autoOffen = AC.rules.bewerte(ziel.daten).warnsignal;
    starteAutoSuche(ziel);
  }

  /** Ist die automatische Suche in den Einstellungen eingeschaltet (Standard: ja)? */
  async function autoSucheErlaubt() {
    try {
      return (await api.storage.local.get('autoSuche')).autoSuche !== false;
    } catch {
      return false;
    }
  }

  async function starteAutoSuche(ziel) {
    const erlaubt = await autoSucheErlaubt();
    // Nur für die Anzeige, die gerade sichtbar ist: Tabs im Hintergrund warten
    if (!erlaubt || ziel !== zustand || !ziel.autoOffen || document.visibilityState !== 'visible') return;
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

  /** Fragt einmal pro geöffneter Anzeige den Hintergrunddienst nach Treffern. */
  async function gleicheAb(ziel) {
    // Inzwischen eine andere Anzeige geöffnet?
    if (ziel !== zustand) return;
    ziel.abgleich = { status: 'laeuft' };
    plane();

    let antwort;
    try {
      antwort = await api.runtime.sendMessage({ typ: 'ac:pruefen', anzeige: fuerHintergrund(ziel.daten) });
    } catch {
      antwort = null;
    }
    if (ziel !== zustand) return;
    if (antwort?.ok) ziel.abgleich = { status: 'fertig', treffer: antwort.daten, fehlendeFotos: antwort.fehlendeFotos };
    else if (antwort?.aus) ziel.abgleich = { status: 'aus' };
    else ziel.abgleich = { status: 'fehler', fehler: antwort?.fehler ?? null };
    plane();
  }

  /** Fasst viele DOM-Änderungen zu höchstens einem Durchlauf pro Intervall zusammen. */
  function plane() {
    if (geplant) return;
    geplant = true;
    setTimeout(() => {
      geplant = false;
      try {
        aktualisiere();
      } catch (fehler) {
        console.warn('[Anzeigen-Check]', fehler);
      }
    }, DROSSELUNG_MS);
  }

  /** Alles neu zeichnen (z. B. nach einem Sprachwechsel). */
  function neuZeichnen() {
    zustand.signatur = null;
    zustand.bilderSignatur = null;
    if (!zustand.ergebnis) entferne(PANEL_ID);
    plane();
  }

  // Für das Popup in der Werkzeugleiste
  api.runtime.onMessage.addListener((nachricht, _absender, antworte) => {
    if (nachricht?.typ !== 'ac:status') return false;
    antworte({ anzeigenId: zustand.anzeigenId, titel: zustand.titel, ergebnis: zustand.ergebnis });
    return false;
  });

  async function start() {
    try {
      const gespeichert = await api.storage.local.get(SPEICHER_EINGEKLAPPT);
      eingeklappt = gespeichert[SPEICHER_EINGEKLAPPT] === true;
    } catch {
      eingeklappt = false;
    }
    await AC.i18n.laden();

    // Sprachwechsel in den Einstellungen sofort übernehmen
    api.storage.onChanged.addListener((aenderungen, bereich) => {
      if (bereich !== 'local' || !('sprache' in aenderungen)) return;
      AC.i18n.laden(aenderungen.sprache.newValue).then(neuZeichnen);
    });

    // SPA-Navigation: DOM-Änderungen, Zurück/Vor und als Sicherheitsnetz ein URL-Vergleich
    new MutationObserver(plane).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    window.addEventListener('popstate', plane);
    document.addEventListener('visibilitychange', () => starteAutoSuche(zustand));
    setInterval(() => {
      const urlGewechselt = location.href !== letzteUrl;
      letzteUrl = location.href;
      // Nach einem Seitenwechsel das Symbol in der Werkzeugleiste in jedem Fall neu setzen
      if (urlGewechselt) letzterStatus = null;
      if (urlGewechselt || (zustand.anzeigenId && !zustand.ergebnis)) plane();
    }, 1000);

    plane();
  }

  start();
})();
