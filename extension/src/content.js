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
      abgleichGeplant: false, abgleich: null,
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

  const punkteText = (punkte) => (punkte > 0 ? `+${punkte}` : punkte < 0 ? `−${-punkte}` : 'Info');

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

  function zeigePanel(ergebnis, abgleich) {
    const lampen = ['rot', 'gelb', 'gruen'].map((farbe) =>
      h('span', { class: `ac-lampe ac-lampe-${farbe}${farbe === ergebnis.ampel ? ' ac-an' : ''}` }));

    const liste = ergebnis.gruende.length
      ? h('ul', { class: 'ac-gruende' }, ...ergebnis.gruende.map((g) =>
        h('li', { class: g.punkte > 0 ? 'ac-plus' : g.punkte < 0 ? 'ac-minus' : 'ac-info' },
          h('span', { class: 'ac-punkte' }, punkteText(g.punkte)),
          h('span', {}, g.text))))
      : h('p', { class: 'ac-leer' }, 'Keine Auffälligkeiten gefunden.');

    const panel = panelGeruest(ergebnis.ampel, `${ergebnis.score}/100`, [
      h('div', { class: 'ac-ampelzeile' },
        h('div', { class: 'ac-ampel', 'aria-hidden': 'true' }, ...lampen),
        h('div', {},
          h('strong', { class: 'ac-urteil' }, ergebnis.ampelText),
          h('span', { class: 'ac-score' }, `Risiko-Score: ${ergebnis.score} von 100`))),
      liste,
      ergebnis.fehlend.length
        ? h('p', { class: 'ac-fehlend' }, `Nicht gefunden, daher nicht bewertet: ${ergebnis.fehlend.join(', ')}.`)
        : null,
      abgleichZeile(abgleich),
      h('p', { class: 'ac-hinweis' }, 'Automatische Einschätzung – kein Beweis.'),
    ]);
    entferne(PANEL_ID);
    document.body.append(panel);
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

    const ergebnis = AC.rules.bewerte(daten, { treffer: zustand.abgleich?.treffer ?? null });
    const signatur = JSON.stringify([ergebnis, zustand.abgleich]);
    const bilderSignatur = JSON.stringify(daten.bilder);
    const panelGeaendert = signatur !== zustand.signatur;
    const bilderGeaendert = bilderSignatur !== zustand.bilderSignatur;
    Object.assign(zustand, { titel: daten.titel, daten, ergebnis, signatur, bilderSignatur });

    // Neu zeichnen nur bei Änderungen oder wenn die Seite unsere Elemente entfernt hat
    if (panelGeaendert || !document.getElementById(PANEL_ID)) zeigePanel(ergebnis, zustand.abgleich);
    if (bilderGeaendert || !document.getElementById(LEISTE_ID)) zeigeBilderleiste(daten.bilder);

    if (!zustand.abgleichGeplant) {
      zustand.abgleichGeplant = true;
      const ziel = zustand;
      setTimeout(() => gleicheAb(ziel), ABGLEICH_VERZOEGERUNG_MS);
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
      const bilder = ziel.daten.bilder?.map((url) => AC.parser.bildUrlMitRegel(url, AC.selectors.bild.hashRegel)) ?? null;
      antwort = await api.runtime.sendMessage({ typ: 'ac:pruefen', anzeige: { ...ziel.daten, bilder } });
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
    setInterval(() => {
      const urlGewechselt = location.href !== letzteUrl;
      letzteUrl = location.href;
      if (urlGewechselt || (zustand.anzeigenId && !zustand.ergebnis)) plane();
    }, 1000);

    plane();
  }

  start();
})();
