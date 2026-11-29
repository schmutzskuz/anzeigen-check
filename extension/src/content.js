/**
 * Content Script: liest die geöffnete Anzeige, blendet das Panel und die Buttons
 * zur Rückwärts-Bildersuche ein, meldet den Status für das Symbol in der Werkzeugleiste
 * und reagiert auf SPA-Navigation. Alle Texte kommen über AnzeigenCheck.i18n.
 *
 * Wird die Erweiterung neu geladen oder aktualisiert, bleibt dieses Skript in offenen Tabs
 * ohne Verbindung zur Erweiterung zurück ("verwaister Kontext"): chrome.runtime.id fehlt
 * und chrome.storage ist undefined. Vor jedem chrome.*-Aufruf wird das geprüft; dann
 * beendet sich das Skript still und entfernt Panel und Bildersuche.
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
  // Die automatische Verkäuferliste startet so viel später, damit der Preisvergleich zuerst sucht
  const VERKAEUFER_NACHLAUF_MS = 2000;

  const BILDSUCHEN = [
    { name: 'Lens', titel: 'bildsucheLens', url: (b) => `https://lens.google.com/uploadbyurl?url=${b}` },
    { name: 'TinEye', titel: 'bildsucheTineye', url: (b) => `https://tineye.com/search?url=${b}` },
    { name: 'Bing', titel: 'bildsucheBing', url: (b) => `https://www.bing.com/images/search?view=detailv2&iss=sbi&q=imgurl:${b}` },
  ];

  // Ampel → Dateiname der Status-Icons in extension/icons
  const STATUS = { gruen: 'gruen', gelb: 'gelb', rot: 'rot' };

  let eingeklappt = false;
  let geplant = false;
  let beendet = false;
  let beobachter = null;
  let intervall = null;
  let letzteUrl = location.href;
  let letzterStatus = null;
  let zustand = leererZustand(null);

  function leererZustand(anzeigenId) {
    return {
      anzeigenId, titel: null, daten: null, ergebnis: null, signatur: null, wartetSeit: Date.now(),
      abgleichGeplant: false, abgleich: null, suche: null, autoOffen: false,
      verkaeufer: null, verkaeuferAutoOffen: false,
    };
  }

  /* ---------- Verbindung zur Erweiterung ---------- */

  /** Besteht die Verbindung zur Erweiterung noch? */
  function kontextGueltig() {
    try {
      return Boolean(api?.runtime?.id);
    } catch {
      return false;
    }
  }

  /** Verwaister Kontext: alles abbauen, ohne Fehler zu werfen. */
  function beende() {
    if (beendet) return;
    beendet = true;
    beobachter?.disconnect();
    clearInterval(intervall);
    window.removeEventListener('popstate', plane);
    document.removeEventListener('visibilitychange', beiSichtbarkeit);
    entferneAlles();
  }

  /** Führt einen chrome.*-Aufruf nur bei gültigem Kontext aus; sonst Ersatzwert und Ende. */
  function mitApi(aufruf, ersatz = null) {
    if (beendet || !kontextGueltig()) {
      beende();
      return ersatz;
    }
    try {
      return aufruf();
    } catch {
      if (!kontextGueltig()) beende();
      return ersatz;
    }
  }

  /** Nachricht an den Hintergrunddienst; null bei Fehlern oder verwaistem Kontext. */
  async function sende(nachricht) {
    try {
      return (await mitApi(() => api.runtime.sendMessage(nachricht))) ?? null;
    } catch {
      if (!kontextGueltig()) beende();
      return null;
    }
  }

  const statusBild = (ampel, groesse) => mitApi(() => api.runtime.getURL(`icons/${STATUS[ampel] || 'neutral'}-${groesse}.png`), '');

  /* ---------- DOM ---------- */

  // Erlaubte Ziele für Links und Bilder im Panel; alles andere (javascript:, data:, fremde Hosts) fällt weg
  const ERLAUBTE_LINKS = [
    /^https:\/\/www\.kleinanzeigen\.de\//,
    /^https:\/\/lens\.google\.com\/uploadbyurl\?url=/,
    /^https:\/\/tineye\.com\/search\?url=/,
    /^https:\/\/www\.bing\.com\/images\/search\?/,
  ];
  const eigeneBilder = () => mitApi(() => api.runtime.getURL('icons/'), null);
  const sichererLink = (url) => (typeof url === 'string' && ERLAUBTE_LINKS.some((m) => m.test(url)) ? url : null);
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
    sende({ typ: 'ac:status-icon', status });
  }

  /* ---------- Panel ---------- */

  /**
   * Gerüst: Kopf mit großem Status-Icon, Score und Urteil (zugleich Ein-/Ausklappen),
   * darunter der Inhalt in Abschnitten.
   */
  function panelGeruest({ ampel, zahl, urteil, scoreText, titel }, inhalt) {
    const pfeil = h('span', { class: 'ac-pfeil', 'aria-hidden': 'true' });
    const kopf = h('button', { type: 'button', class: 'ac-kopf' },
      h('img', { class: 'ac-status', src: statusBild(ampel, 32), width: '32', height: '32', alt: '' }),
      h('span', { class: 'ac-wert' },
        h('span', { class: 'ac-zahlzeile' },
          h('span', { class: 'ac-zahl' }, zahl),
          zahl !== '?' ? h('span', { class: 'ac-von' }, '/100') : null),
        urteil ? h('span', { class: 'ac-urteil' }, urteil) : null,
        // Für Screenreader: "Vertrauens-Score: 40 von 100"
        scoreText ? h('span', { class: 'ac-sr' }, scoreText) : null),
      pfeil);
    const panel = h('aside', { id: PANEL_ID, class: `ac-${ampel}`, 'aria-label': t('appName'), lang: AC.i18n.sprache },
      kopf,
      h('div', { class: 'ac-inhalt' },
        titel ? h('p', { class: 'ac-titel' }, titel) : null,
        ...inhalt));

    const anwenden = () => {
      panel.classList.toggle('ac-eingeklappt', eingeklappt);
      kopf.setAttribute('aria-expanded', String(!eingeklappt));
      kopf.title = t(eingeklappt ? 'ausklappen' : 'einklappen');
      pfeil.textContent = eingeklappt ? '▾' : '▴';
    };
    kopf.addEventListener('click', () => {
      eingeklappt = !eingeklappt;
      anwenden();
      mitApi(() => api.storage.local.set({ [SPEICHER_EINGEKLAPPT]: eingeklappt }).catch(() => {}));
    });
    anwenden();
    return panel;
  }

  /** Abschnitt mit kleiner grauer Überschrift. */
  const abschnitt = (klasse, ueberschrift, ...inhalt) =>
    h('section', { class: `ac-abschnitt ${klasse}` }, h('h3', {}, ueberschrift), ...inhalt);

  // Klappzustand von "Ähnliche Anzeigen" und "Weitere Anzeigen": Standard zu, gemerkt im Browser
  let klappzustand = { suche: false, verkaeufer: false };

  /** Gemerkten Klappzustand laden (beim Start). */
  function ladeKlappzustand() {
    Promise.resolve(mitApi(() => api.storage.local.get('klappzustand')))
      .then((werte) => {
        if (beendet || !werte?.klappzustand || typeof werte.klappzustand !== 'object') return;
        klappzustand = { ...klappzustand, ...werte.klappzustand };
        neuZeichnen();
      })
      .catch(() => {});
  }

  /**
   * Einklappbarer Abschnitt: zugeklappt nur eine Zeile (Kurzfassung), aufgeklappt der Inhalt.
   * @param art 'suche' | 'verkaeufer' (Schlüssel im Klappzustand)
   * @param status 'ok' (grün: hat geklappt) oder 'grau' (nicht möglich bzw. nur Information)
   */
  function klappAbschnitt(art, klasse, kurzzeile, status, ...inhalt) {
    const bereich = h('details', { class: `ac-abschnitt ac-klapp ${klasse}` },
      h('summary', {}, h('span', { class: `ac-kurz ac-kurz-${status}` }, kurzzeile)),
      h('div', { class: 'ac-klapp-inhalt' }, ...inhalt));
    bereich.open = klappzustand[art] === true;
    bereich.addEventListener('toggle', () => {
      if (klappzustand[art] === bereich.open) return;
      klappzustand = { ...klappzustand, [art]: bereich.open };
      Promise.resolve(mitApi(() => api.storage.local.set({ klappzustand }))).catch(() => {});
    });
    return bereich;
  }

  // Angezeigt wird aus Sicht des Vertrauens-Scores: Risikopunkte ziehen ab
  const punkteText = (risiko) => (risiko > 0 ? `−${risiko}` : risiko < 0 ? `+${-risiko}` : t('info'));
  const grundArt = (risiko) => (risiko > 0 ? 'ac-risiko' : risiko < 0 ? 'ac-entlastung' : 'ac-info');

  /** Abschnitt zum Stand des Datenbank-Abgleichs. */
  function abgleichAbschnitt(abgleich) {
    if (!abgleich) return null;
    const einstellungen = h('button', { type: 'button', class: 'ac-link' }, t('einstellungen'));
    einstellungen.addEventListener('click', () => sende({ typ: 'ac:einstellungen' }));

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
    return abschnitt(`ac-abgleich ac-abgleich-${abgleich.status}`, t('abschnittDatenbank'),
      h('p', {}, text, ' ', einstellungen));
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

  const SICHTBARE_ANGEBOTE = 3;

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

  /**
   * Abschnitt mit Button bzw. Ergebnis der Suche nach ähnlichen Anzeigen.
   * @param preis Vergleichspreise aus Suche und Datenbank (vereintePreise)
   */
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

  function suchAbschnitt(suche, preisBasis, preis, unsicher = false) {
    const variante = zustand.daten
      ? AC.suche.varianteAusBeschreibung(zustand.daten.titel, zustand.daten.beschreibung)?.text : null;
    const varianteZeile = variante ? h('p', { class: 'ac-eckdaten' }, t('varianteErkannt', variante)) : null;
    const preisAbsatz = preisBasis?.art === 'foto'
      ? h('p', { class: 'ac-eckdaten' }, t('preisMedianFoto', [AC.i18n.euro(preisBasis.median), preisBasis.anzahl]))
      : preis ? h('p', { class: 'ac-eckdaten' }, preisZeile(preis)) : null;
    const knopf = (text, gesperrt = false) => {
      const element = h('button', { type: 'button', class: 'ac-suchen' }, text);
      element.disabled = gesperrt;
      element.addEventListener('click', () => sucheAehnliche(zustand));
      return element;
    };
    const [kurz, status] = sucheKurz(suche, preisBasis, preis, unsicher);
    const teil = (...inhalt) => klappAbschnitt('suche', 'ac-suche', kurz, status, ...inhalt);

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
  function verkaeuferAbschnitt(daten, verkaeufer) {
    if (!daten.verkaeufer?.id) return null;
    const liste = verkaeufer?.status === 'fertig' ? verkaeufer.daten : null;
    const online = daten.verkaeufer.anzeigenOnline;
    const anzahl = liste && !(liste.unvollstaendig && typeof online === 'number') ? liste.anzeigen.length : online;
    const ueberschrift = typeof anzahl === 'number' ? t('weitereAnzeigen', anzahl) : t('weitereAnzeigenOhneZahl');

    const knopf = (text, gesperrt = false) => {
      const element = h('button', { type: 'button', class: 'ac-suchen' }, text);
      element.disabled = gesperrt;
      element.addEventListener('click', () => pruefeVerkaeufer(zustand));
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
    return klappAbschnitt('verkaeufer', 'ac-verkaeufer', kurz, 'grau', h('div', { class: 'ac-verkaeufer-inhalt' }, ...inhalt));
  }

  function zeigePanel(ergebnis, abgleich, suche) {
    const liste = ergebnis.gruende.length
      ? h('ul', { class: 'ac-gruende' }, ...ergebnis.gruende.map((g) =>
        h('li', { class: grundArt(g.punkte) },
          h('span', { class: 'ac-grund' }, g.text),
          h('span', { class: 'ac-punkte' }, punkteText(g.punkte)))))
      : h('p', { class: 'ac-leer' }, t('keineAuffaelligkeiten'));

    const panel = panelGeruest({
      ampel: ergebnis.ampel,
      zahl: String(ergebnis.vertrauen),
      urteil: ergebnis.ampelText,
      scoreText: t('vertrauensScore', ergebnis.vertrauen),
      titel: zustand.titel,
    }, [
      abschnitt('ac-gruende-abschnitt', t('abschnittGruende'),
        liste,
        ergebnis.fehlend.length ? h('p', { class: 'ac-fehlend' }, t('fehlendText', ergebnis.fehlend.join(', '))) : null),
      suchAbschnitt(suche, ergebnis.preisBasis, vereintePreise(zustand), ergebnis.gruende.some((g) => g.id === 'preis-unsicher')),
      verkaeuferAbschnitt(zustand.daten, zustand.verkaeufer),
      abgleichAbschnitt(abgleich),
      h('p', { class: 'ac-hinweis' }, `${t('appName')} · ${t('hinweisKeinBeweis')}`),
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
    document.body.append(panelGeruest({ ampel: 'unbekannt', zahl: '?' }, [h('p', { class: 'ac-leer' }, t('lesefehler'))]));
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

    const ergebnis = AC.rules.bewerte(daten, { treffer: alleTreffer(zustand), produktbild: zustand.produktbild });
    const signatur = JSON.stringify([ergebnis, zustand.abgleich, zustand.suche, zustand.verkaeufer, daten.titel]);
    const bilderSignatur = JSON.stringify(daten.bilder);
    const panelGeaendert = signatur !== zustand.signatur;
    const bilderGeaendert = bilderSignatur !== zustand.bilderSignatur;
    Object.assign(zustand, { titel: daten.titel, daten, ergebnis, signatur, bilderSignatur });

    // Neu zeichnen nur bei Änderungen oder wenn die Seite unsere Elemente entfernt hat
    if (panelGeaendert || !document.getElementById(PANEL_ID)) zeigePanel(ergebnis, zustand.abgleich, zustand.suche);
    if (bilderGeaendert || !document.getElementById(LEISTE_ID)) zeigeBilderleiste(daten.bilder);

    // Nur ein Foto bei teurem Artikel: prüfen, ob es ein Produktbild ist
    if (zustand.produktbild === undefined && daten.bilder?.length === 1 && daten.preisCent > AC.rules.GRENZEN.teuerAbCent) {
      zustand.produktbild = null;
      pruefeProduktbild(zustand, daten.bilder[0]);
    }

    if (!zustand.abgleichGeplant) {
      zustand.abgleichGeplant = true;
      const ziel = zustand;
      setTimeout(() => gleicheAb(ziel), ABGLEICH_VERZOEGERUNG_MS);
      setTimeout(() => gleicheSaetzeAb(ziel), ABGLEICH_VERZOEGERUNG_MS);
      setTimeout(() => ladeSuche(ziel), ABGLEICH_VERZOEGERUNG_MS);
      // Die Verkäuferliste etwas später: Der Preisvergleich soll den Mindestabstand zuerst bekommen
      setTimeout(() => ladeVerkaeufer(ziel), ABGLEICH_VERZOEGERUNG_MS + VERKAEUFER_NACHLAUF_MS);
    }
  }

  /** Fragt den Hintergrunddienst, ob das (einzige) Foto ein Produktbild ist. */
  async function pruefeProduktbild(ziel, url) {
    const antwort = await sende({ typ: 'ac:produktbild', url: AC.parser.bildUrlMitRegel(url, AC.selectors.bild.hashRegel) });
    if (beendet || ziel !== zustand || !antwort?.ok) return;
    ziel.produktbild = antwort.produktbild === true;
    plane();
  }

  /** Treffer aus Datenbank-Abgleich und Suche für die Bewertung zusammenführen. */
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
    if (!angebote.size) return null;
    const { median, anzahl, eintraege } = AC.suche.bereinigeAngebote([...angebote.values()]);
    // kategorie: Die Datenbank vergleicht nur innerhalb derselben Kategorie
    return {
      median, anzahl, angebote: eintraege, kategorie: pv ? pv.kategorie : 'datenbank',
      ausDatenbank: eintraege.filter((e) => e.ausDatenbank).length,
    };
  }

  /** Satz-Treffer mit dem Satz aus der eigenen Anzeige (für den Grund im Panel). */
  function satzTreffer({ saetze, daten }) {
    if (!saetze?.length || !daten) return [];
    const eigene = new Map(AC.textHash.saetze(daten.beschreibung, { titel: daten.titel }).map((s) => [s.hash, s.satz]));
    return saetze.filter((s) => eigene.has(s.hash)).map((s) => ({ ...s, satz: eigene.get(s.hash) }));
  }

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
    if (beendet || ziel !== zustand || !ziel.daten || ziel.suche?.status === 'laeuft') return null;
    if (!nurGespeichert) {
      ziel.suche = { status: 'laeuft', automatisch };
      plane();
    }

    const antwort = await sende({ typ: 'ac:suchen', anzeige: fuerHintergrund(ziel.daten), nurGespeichert, automatisch });
    if (beendet || ziel !== zustand) return null;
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
    if (beendet || ziel !== zustand || !antwort?.keine) return;
    // Der Preisvergleich läuft bei jeder Anzeige von selbst (abschaltbar in den Einstellungen)
    ziel.autoOffen = true;
    starteAutoSuche(ziel);
  }

  /** Ist die automatische Suche in den Einstellungen eingeschaltet (Standard: ja)? */
  async function autoSucheErlaubt() {
    try {
      const werte = await mitApi(() => api.storage.local.get('autoSuche'));
      return Boolean(werte) && werte.autoSuche !== false;
    } catch {
      return false;
    }
  }

  async function starteAutoSuche(ziel) {
    const erlaubt = await autoSucheErlaubt();
    // Nur für die Anzeige, die gerade sichtbar ist: Tabs im Hintergrund warten
    if (!erlaubt || beendet || ziel !== zustand || !ziel.autoOffen || document.visibilityState !== 'visible') return;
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
    if (beendet || ziel !== zustand || !ziel.daten?.verkaeufer?.id) return null;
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
    if (beendet || ziel !== zustand) return null;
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
    if (beendet || ziel !== zustand || !antwort?.keine) return;
    ziel.verkaeuferAutoOffen = AC.rules.bewerte(ziel.daten).warnsignal;
    starteAutoVerkaeufer(ziel);
  }

  async function starteAutoVerkaeufer(ziel) {
    const erlaubt = await autoSucheErlaubt();
    if (!erlaubt || beendet || ziel !== zustand || !ziel.verkaeuferAutoOffen || document.visibilityState !== 'visible') return;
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

  const beiSichtbarkeit = () => {
    starteAutoSuche(zustand);
    starteAutoVerkaeufer(zustand);
  };

  /** Fragt einmal pro geöffneter Anzeige den Hintergrunddienst nach Treffern. */
  /**
   * Satz-Fingerabdrücke abgleichen: beim Öffnen und erneut nach Suche bzw. Verkäuferliste,
   * deren Textauszüge dann mitgespeichert werden.
   */
  async function gleicheSaetzeAb(ziel) {
    if (beendet || ziel !== zustand || !ziel.daten) return;
    const antwort = await sende({ typ: 'ac:saetze', anzeige: fuerHintergrund(ziel.daten) });
    if (beendet || ziel !== zustand || !antwort?.ok) return;
    ziel.saetze = antwort.daten?.sentenceMatches ?? [];
    plane();
  }

  async function gleicheAb(ziel) {
    // Inzwischen eine andere Anzeige geöffnet?
    if (beendet || ziel !== zustand) return;
    ziel.abgleich = { status: 'laeuft' };
    plane();

    const antwort = await sende({ typ: 'ac:pruefen', anzeige: fuerHintergrund(ziel.daten) });
    if (beendet || ziel !== zustand) return;
    if (antwort?.ok) ziel.abgleich = { status: 'fertig', treffer: antwort.daten, fehlendeFotos: antwort.fehlendeFotos };
    else if (antwort?.aus) ziel.abgleich = { status: 'aus' };
    else ziel.abgleich = { status: 'fehler', fehler: antwort?.fehler ?? null };
    plane();
  }

  /** Fasst viele DOM-Änderungen zu höchstens einem Durchlauf pro Intervall zusammen. */
  function plane() {
    if (geplant || beendet) return;
    geplant = true;
    setTimeout(() => {
      geplant = false;
      if (!kontextGueltig()) {
        beende();
        return;
      }
      try {
        aktualisiere();
      } catch (fehler) {
        console.warn('[TagCheck]', fehler);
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

  async function start() {
    if (!kontextGueltig()) return;
    try {
      const gespeichert = await api.storage.local.get(SPEICHER_EINGEKLAPPT);
      eingeklappt = gespeichert[SPEICHER_EINGEKLAPPT] === true;
    } catch {
      eingeklappt = false;
    }
    await AC.i18n.laden();
    if (!kontextGueltig()) return;

    // Für das Popup in der Werkzeugleiste
    api.runtime.onMessage.addListener((nachricht, _absender, antworte) => {
      if (nachricht?.typ !== 'ac:status') return false;
      antworte({ anzeigenId: zustand.anzeigenId, titel: zustand.titel, ergebnis: zustand.ergebnis });
      return false;
    });

    // Sprachwechsel in den Einstellungen sofort übernehmen
    api.storage.onChanged.addListener((aenderungen, bereich) => {
      if (beendet || bereich !== 'local' || !('sprache' in aenderungen)) return;
      AC.i18n.laden(aenderungen.sprache.newValue).then(neuZeichnen);
    });

    ladeKlappzustand();

    // SPA-Navigation: DOM-Änderungen, Zurück/Vor und als Sicherheitsnetz ein URL-Vergleich
    beobachter = new MutationObserver(plane);
    beobachter.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    window.addEventListener('popstate', plane);
    document.addEventListener('visibilitychange', beiSichtbarkeit);
    intervall = setInterval(() => {
      if (!kontextGueltig()) {
        beende();
        return;
      }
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
