/**
 * Content Script: liest die geöffnete Anzeige, blendet das Panel und die Buttons
 * zur Rückwärts-Bildersuche ein und reagiert auf SPA-Navigation.
 */
(() => {
  'use strict';
  const AC = globalThis.AnzeigenCheck;
  const api = globalThis.browser ?? globalThis.chrome;

  const PANEL_ID = 'ac-panel';
  const LEISTE_ID = 'ac-bildersuche';
  const SPEICHER_EINGEKLAPPT = 'panelEingeklappt';
  const DROSSELUNG_MS = 400;
  const LESE_TIMEOUT_MS = 6000;
  // Kurz warten, bis die Seite vollständig gelesen ist, bevor der Server gefragt wird
  const ABGLEICH_VERZOEGERUNG_MS = 1500;

  const BILDSUCHEN = [
    { name: 'Lens', titel: 'Mit Google Lens suchen', url: (b) => `https://lens.google.com/uploadbyurl?url=${b}` },
    { name: 'TinEye', titel: 'Mit TinEye suchen', url: (b) => `https://tineye.com/search?url=${b}` },
    { name: 'Bing', titel: 'Mit der Bing-Bildersuche suchen', url: (b) => `https://www.bing.com/images/search?view=detailv2&iss=sbi&q=imgurl:${b}` },
  ];

  let eingeklappt = false;
  let geplant = false;
  let letzteUrl = location.href;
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

  /* ---------- Panel ---------- */

  function panelGeruest(ampel, kurzText, inhalt) {
    const pfeil = h('span', { class: 'ac-pfeil', 'aria-hidden': 'true' });
    const kopf = h('button', { type: 'button', class: 'ac-kopf' },
      h('span', { class: 'ac-licht', 'aria-hidden': 'true' }),
      h('span', { class: 'ac-name' }, 'Anzeigen-Check'),
      h('span', { class: 'ac-kurz' }, kurzText),
      pfeil);
    const panel = h('aside', { id: PANEL_ID, class: `ac-${ampel}`, 'aria-label': 'Anzeigen-Check' },
      kopf, h('div', { class: 'ac-inhalt' }, ...inhalt));

    const anwenden = () => {
      panel.classList.toggle('ac-eingeklappt', eingeklappt);
      kopf.setAttribute('aria-expanded', String(!eingeklappt));
      kopf.title = eingeklappt ? 'Ausklappen' : 'Einklappen';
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
  const punkteText = (risiko) => (risiko > 0 ? `−${risiko}` : risiko < 0 ? `+${-risiko}` : 'Info');
  const grundArt = (risiko) => (risiko > 0 ? 'ac-risiko' : risiko < 0 ? 'ac-entlastung' : 'ac-info');

  /** Zeile zum Stand des Datenbank-Abgleichs. */
  function abgleichZeile(abgleich) {
    if (!abgleich) return null;
    const einstellungen = h('button', { type: 'button', class: 'ac-link' }, 'Einstellungen');
    einstellungen.addEventListener('click', () => {
      api.runtime.sendMessage({ typ: 'ac:einstellungen' }).catch(() => {});
    });

    let text;
    if (abgleich.status === 'laeuft') text = 'Datenbank-Abgleich läuft …';
    else if (abgleich.status === 'aus') text = 'Datenbank-Abgleich ist ausgeschaltet.';
    else if (abgleich.status === 'fehler') text = `Datenbank-Abgleich nicht möglich: ${abgleich.fehler}`;
    else {
      const { imageMatches, textMatches, priceCount } = abgleich.treffer;
      const treffer = new Set([...imageMatches, ...textMatches].map((t) => t.adId)).size;
      const anzahl = treffer === 0 ? 'keine Anzeige mit gleichem Foto oder Text bekannt'
        : treffer === 1 ? '1 Anzeige mit gleichem Foto oder Text' : `${treffer} Anzeigen mit gleichem Foto oder Text`;
      text = `Datenbank-Abgleich: ${anzahl}, ${priceCount} Vergleichspreise.`;
      if (abgleich.fehlendeFotos) text += ` Nicht verglichene Fotos: ${abgleich.fehlendeFotos}.`;
    }
    return h('p', { class: `ac-abgleich ac-abgleich-${abgleich.status}` }, text, ' ', einstellungen);
  }

  /** Ein Eintrag der Liste "Ähnliche Anzeigen". */
  function suchEintrag(t) {
    const merkmale = [
      t.gleichesFoto && h('span', { class: 'ac-marke ac-marke-foto' }, 'gleiches Foto'),
      t.aehnlicherTitel && h('span', { class: 'ac-marke' }, 'ähnlicher Titel'),
      t.gleicherVerkaeufer && h('span', { class: 'ac-marke' }, 'selber Verkäufer'),
    ];
    const titel = t.link
      ? h('a', { href: t.link, target: '_blank', rel: 'noopener noreferrer' }, t.titel)
      : h('span', {}, t.titel);
    return h('li', {},
      t.vorschauUrl ? h('img', { src: t.vorschauUrl, alt: '', loading: 'lazy' }) : null,
      h('div', {}, titel,
        h('span', { class: 'ac-eckdaten' }, [t.preis, t.ort].filter(Boolean).join(' · ')),
        h('span', { class: 'ac-marken' }, ...merkmale.filter(Boolean))));
  }

  function preisZeile({ median, anzahl }) {
    const benoetigt = AC.rules.GRENZEN.preisMinVergleichswerte;
    if (anzahl < benoetigt) return `Preisvergleich: nur ${anzahl} vergleichbare Preise, nötig sind ${benoetigt}.`;
    return `Preisvergleich: Median ${AC.rules.euro(median)} aus ${anzahl} vergleichbaren Angeboten.`;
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

    if (!suche) return abschnitt(knopf('Ähnliche Anzeigen suchen'));
    if (suche.status === 'laeuft') {
      return abschnitt(
        suche.automatisch ? h('p', { class: 'ac-meldung' }, 'Warnsignal gefunden – die Suche startet von selbst.') : null,
        knopf('Suche läuft …', true));
    }
    if (suche.status === 'meldung') {
      return abschnitt(h('p', { class: 'ac-meldung' }, suche.text), knopf('Ähnliche Anzeigen suchen'));
    }

    const d = suche.daten;
    const hinweise = [
      !d.fotosVerglichen && 'Fotos konnten nicht verglichen werden.',
      d.fotosVerglichen && d.fehlendeFotos > 0 && `Nicht verglichene Fotos: ${d.fehlendeFotos}.`,
      !d.verkaeuferBekannt && 'Verkäufer nicht lesbar – Treffer können von ihm selbst stammen.',
      d.treffer.some((t) => t.aehnlicherTitel && !t.gleichesFoto)
        && 'Ähnliche Titel sind bei gängigen Artikeln normal. Aussagekräftiger ist ein gleiches Foto.',
    ].filter(Boolean);
    return abschnitt(
      h('h3', {}, 'Ähnliche Anzeigen'),
      d.automatisch ? h('p', { class: 'ac-eckdaten' }, 'Wegen eines Warnsignals automatisch gesucht.') : null,
      h('p', { class: 'ac-eckdaten' },
        `Gesucht nach „${d.woerter.join(' ')}“ am ${new Date(d.zeit).toLocaleDateString('de-DE')}, `
        + `${d.geprueft} Ergebnisse geprüft.`),
      d.treffer.length
        ? h('ul', { class: 'ac-treffer' }, ...d.treffer.map(suchEintrag))
        : h('p', {}, 'Keine Anzeige mit gleichem Foto oder sehr ähnlichem Titel gefunden.'),
      // Ältere gespeicherte Ergebnisse haben noch keinen Preisvergleich
      d.preisvergleich ? h('p', { class: 'ac-eckdaten' }, preisZeile(d.preisvergleich)) : null,
      ...hinweise.map((text) => h('p', { class: 'ac-meldung' }, text)));
  }

  function zeigePanel(ergebnis, abgleich, suche) {
    const lampen = ['rot', 'gelb', 'gruen'].map((farbe) =>
      h('span', { class: `ac-lampe ac-lampe-${farbe}${farbe === ergebnis.ampel ? ' ac-an' : ''}` }));

    const liste = ergebnis.gruende.length
      ? h('ul', { class: 'ac-gruende' }, ...ergebnis.gruende.map((g) =>
        h('li', { class: grundArt(g.punkte) },
          h('span', { class: 'ac-punkte' }, punkteText(g.punkte)),
          h('span', {}, g.text))))
      : h('p', { class: 'ac-leer' }, 'Keine Auffälligkeiten gefunden.');

    const panel = panelGeruest(ergebnis.ampel, `${ergebnis.vertrauen}/100`, [
      h('div', { class: 'ac-ampelzeile' },
        h('div', { class: 'ac-ampel', 'aria-hidden': 'true' }, ...lampen),
        h('div', {},
          h('strong', { class: 'ac-urteil' }, ergebnis.ampelText),
          h('span', { class: 'ac-score' }, `Vertrauens-Score: ${ergebnis.vertrauen} von 100`))),
      liste,
      ergebnis.fehlend.length
        ? h('p', { class: 'ac-fehlend' }, `Nicht gefunden, daher nicht bewertet: ${ergebnis.fehlend.join(', ')}.`)
        : null,
      suchAbschnitt(suche),
      abgleichZeile(abgleich),
      h('p', { class: 'ac-hinweis' }, 'Automatische Einschätzung – kein Beweis.'),
    ]);
    // Beim Neuzeichnen nicht nach oben springen
    const gescrollt = document.querySelector(`#${PANEL_ID} .ac-inhalt`)?.scrollTop ?? 0;
    entferne(PANEL_ID);
    document.body.append(panel);
    panel.querySelector('.ac-inhalt').scrollTop = gescrollt;
  }

  function zeigeLesefehler() {
    if (document.getElementById(PANEL_ID)) return;
    document.body.append(panelGeruest('unbekannt', '?', [
      h('p', { class: 'ac-leer' }, 'Die Anzeige konnte nicht gelesen werden. Lade die Seite neu. '
        + 'Hilft das nicht, hat Kleinanzeigen vermutlich den Seitenaufbau geändert.'),
    ]));
  }

  /* ---------- Rückwärts-Bildersuche ---------- */

  function zeigeBilderleiste(bilder) {
    entferne(LEISTE_ID);
    const anker = document.querySelector(AC.selectors.bildersucheAnker);
    if (!bilder || !anker) return;

    const karten = bilder.map((bildUrl, i) => {
      const kodiert = encodeURIComponent(bildUrl);
      return h('figure', { class: 'ac-karte' },
        h('img', {
          src: AC.parser.bildUrlMitRegel(bildUrl, AC.selectors.bild.vorschauRegel),
          alt: `Foto ${i + 1}`,
          loading: 'lazy',
        }),
        h('figcaption', {}, `Foto ${i + 1}`),
        h('div', { class: 'ac-knoepfe' }, ...BILDSUCHEN.map((suche) =>
          h('a', {
            href: suche.url(kodiert),
            target: '_blank',
            rel: 'noopener noreferrer',
            title: `Foto ${i + 1}: ${suche.titel}`,
          }, suche.name))));
    });

    anker.before(h('section', { id: LEISTE_ID },
      h('h2', {}, 'Fotos rückwärts suchen'),
      h('div', { class: 'ac-raster' }, ...karten)));
  }

  /* ---------- Ablauf ---------- */

  function aktualisiere() {
    const anzeigenId = AC.parser.anzeigenIdAusUrl(location.href);
    if (anzeigenId !== zustand.anzeigenId) {
      entferneAlles();
      zustand = leererZustand(anzeigenId);
    }
    if (!anzeigenId) return;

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
      ? suche.daten.treffer.filter((t) => t.gleichesFoto)
        .map((t) => ({
          adId: t.adId, sameSeller: t.gleicherVerkaeufer, distance: t.distanz,
          quelle: 'suche', sellerRef: t.verkaeufer, photos: t.fotos,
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
      const text = automatisch
        ? `Warnsignal gefunden – die Suche startet in ${antwort.wartenSekunden} Sekunden.`
        : `Bitte noch ${antwort.wartenSekunden} Sekunden warten, dann erneut klicken.`;
      ziel.suche = { status: 'meldung', text };
    } else {
      ziel.suche = { status: 'meldung', text: antwort?.fehler || 'Erweiterung wurde neu geladen – bitte Seite neu laden.' };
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
    else ziel.abgleich = { status: 'fehler', fehler: antwort?.fehler || 'Erweiterung wurde neu geladen – bitte Seite neu laden.' };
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

    // SPA-Navigation: DOM-Änderungen, Zurück/Vor und als Sicherheitsnetz ein URL-Vergleich
    new MutationObserver(plane).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    window.addEventListener('popstate', plane);
    document.addEventListener('visibilitychange', () => starteAutoSuche(zustand));
    setInterval(() => {
      const urlGewechselt = location.href !== letzteUrl;
      letzteUrl = location.href;
      if (urlGewechselt || (zustand.anzeigenId && !zustand.ergebnis)) plane();
    }, 1000);

    plane();
  }

  start();
})();
