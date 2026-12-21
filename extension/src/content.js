/**
 * Content Script: liest die geöffnete Anzeige, blendet das Panel und die Buttons
 * zur Rückwärts-Bildersuche ein, meldet den Status für das Symbol in der Werkzeugleiste
 * und reagiert auf SPA-Navigation. Darstellung (core/ansicht.js) und Ablauf der Prüfung
 * (core/ablauf.js) teilt sich die Erweiterung mit der App; hier steht nur das Seitenspezifische.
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

  const { PANEL_ID, LEISTE_ID } = AC.ansicht;
  const SPEICHER_EINGEKLAPPT = 'panelEingeklappt';
  const DROSSELUNG_MS = 400;
  const LESE_TIMEOUT_MS = 6000;

  // Ampel → Dateiname der Status-Icons in extension/icons
  const STATUS = { gruen: 'gruen', gelb: 'gelb', rot: 'rot' };

  let eingeklappt = false;
  let geplant = false;
  let beendet = false;
  let beobachter = null;
  let intervall = null;
  let letzteUrl = location.href;
  let letzterStatus = null;
  let zustand = AC.ablauf.leererZustand(null);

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

  /** Ist die automatische Suche in den Einstellungen eingeschaltet (Standard: ja)? */
  async function autoSucheErlaubt() {
    try {
      const werte = await mitApi(() => api.storage.local.get('autoSuche'));
      return Boolean(werte) && werte.autoSuche !== false;
    } catch {
      return false;
    }
  }

  /* ---------- Darstellung und Ablauf (gemeinsam mit der App) ---------- */

  const ansicht = AC.ansicht.erzeuge({
    eigeneBilder: () => mitApi(() => api.runtime.getURL('icons/'), null),
    aktionen: {
      suchen: () => ablauf.sucheAehnliche(zustand),
      verkaeufer: () => ablauf.pruefeVerkaeufer(zustand),
      melde: (urteil, kommentar) => ablauf.melde(zustand, urteil, kommentar),
      meldeFormular: (offen, positiv) => ablauf.meldeFormular(zustand, offen, positiv),
      // Content Scripts dürfen die Einstellungsseite nicht selbst öffnen
      einstellungen: () => sende({ typ: 'ac:einstellungen' }),
    },
    dunkel: () => AC.darstellung.istDunkel(darstellung),
    neuHinweis: {
      lies: () => neuHinweisDaten(),
      ansehen: () => beendeNeuHinweis(true),
      weg: () => beendeNeuHinweis(false),
    },
    eingeklappt: {
      lies: () => eingeklappt,
      setze: (wert) => {
        eingeklappt = wert;
        mitApi(() => api.storage.local.set({ [SPEICHER_EINGEKLAPPT]: eingeklappt }).catch(() => {}));
      },
    },
  });

  /* ---------- Hinweis "Neu in Version X" (einmal nach einem Update) ---------- */

  const SPEICHER_NEU = 'neuHinweis';
  // Einstellung "Darstellung" ('system' | 'hell' | 'dunkel')
  let darstellung = 'system';
  // null = kein Hinweis; sonst { version, offen }
  let neu = null;

  /** Version und Punkte für das Panel, in der eingestellten Sprache. */
  function neuHinweisDaten() {
    if (!neu) return null;
    const liste = AC.neuigkeiten?.[AC.i18n.sprache === 'de' ? 'de' : 'en'] ?? [];
    const eintrag = liste.find((e) => e.version === neu.version);
    return eintrag ? { version: neu.version, punkte: eintrag.punkte, offen: neu.offen } : null;
  }

  /** Angesehen (bleibt auf dieser Seite aufgeklappt) oder weggeklickt: kommt nicht wieder. */
  function beendeNeuHinweis(angesehen) {
    neu = angesehen && neu ? { ...neu, offen: true } : null;
    mitApi(() => api.storage.local.remove(SPEICHER_NEU).catch(() => {}));
    neuZeichnen();
  }

  const ablauf = AC.ablauf.erzeuge({
    sende,
    plane: () => plane(),
    gueltig: (ziel) => !beendet && ziel === zustand,
    sichtbar: () => document.visibilityState === 'visible',
    autoSucheErlaubt,
  });

  /* ---------- DOM ---------- */

  const entferne = (id) => document.getElementById(id)?.remove();

  function entferneAlles() {
    entferne(PANEL_ID);
    entferne(LEISTE_ID);
  }

  /** Setzt das Symbol in der Werkzeugleiste für diesen Tab (nur bei Änderungen). */
  function meldeStatus(ampel) {
    const status = STATUS[ampel] || 'neutral';
    if (status === letzterStatus) return;
    letzterStatus = status;
    sende({ typ: 'ac:status-icon', status });
  }

  function zeigePanel() {
    const panel = ansicht.panel(zustand);
    // Beim Neuzeichnen nicht nach oben springen
    const gescrollt = document.querySelector(`#${PANEL_ID} .ac-inhalt`)?.scrollTop ?? 0;
    entferne(PANEL_ID);
    document.body.append(panel);
    panel.querySelector('.ac-inhalt').scrollTop = gescrollt;
    ansicht.nachEinfuegen(panel);
    meldeStatus(zustand.ergebnis.ampel);
  }

  function zeigeLesefehler() {
    if (document.getElementById(PANEL_ID)) return;
    document.body.append(ansicht.lesefehler());
    meldeStatus(null);
  }

  /** Rückwärts-Bildersuche unter den Fotos der Anzeige. */
  function zeigeBilderleiste(bilder) {
    entferne(LEISTE_ID);
    const anker = document.querySelector(AC.selectors.bildersucheAnker);
    if (!bilder || !anker) return;
    anker.before(ansicht.bilderleiste(bilder));
  }

  // Nur neutrale Zwischenebenen auflösen. Unbekannte Geschwister und freier
  // Text dürfen bei einer Suche nach passenden Nachrichten nicht verloren gehen.
  function* chatZeilen(container, s, tiefe = 0) {
    for (const kind of container.childNodes) {
      if (kind.nodeType === Node.COMMENT_NODE ||
          (kind.nodeType === Node.TEXT_NODE && !kind.textContent.trim())) continue;
      if (kind.nodeType !== Node.ELEMENT_NODE) { yield null; return; }
      if (kind.matches(s.zeile)) yield kind;
      else if (tiefe < 5 && kind.matches(s.gruppe) && kind.childElementCount && !kind.matches(s.liste)) {
        yield* chatZeilen(kind, s, tiefe + 1);
      } else { yield null; return; }
    }
  }

  // Nur vollständige, richtungslose Systemtexte. Ein einzelnes Stichwort
  // oder ein beliebiger SYSTEM-Block genügt nicht zum Überspringen.
  function systemzeile(el, s) {
    if (el.querySelector(s.interaktiv)) return null;
    // Die Test-ID der bestätigten Bewertung sitzt auf der section im li.
    // Keine Namens- oder Datumsheuristik. Zusätzliche Inhalte nicht übergehen.
    const karte = el.querySelector(s.bewertung);
    if (karte) {
      const zeilen = karte.querySelectorAll(s.bewertungszeilen);
      const kompakt = text => text.replace(/\s+/gu, '');
      return zeilen.length === 3 && kompakt(el.textContent) ===
        kompakt([...zeilen].map(z => z.textContent).join('')) ? 'info' : null;
    }
    const text = el.innerText.trim().replace(/\s+/gu, ' ');
    if (s.datum.test(text)) return 'info';
    if (!el.matches(s.system) && !el.querySelector(s.system)) return null;
    if (s.geloescht.test(text)) return 'luecke';
    return s.hinweis.test(text) ? 'info' : null;
  }

  // Ausschließlich auf Anfrage aus Popup oder Chat-Tab. Keine Referenz auf
  // die Liste behalten, keine Seitenwechsel, Netzabrufe oder Nachladeversuche.
  function unterhaltung() {
    const s = AC.selectors.unterhaltung;
    const unbekannt = { fehler: 'Unbekannt' };
    const sichtbar = el => !el.closest(s.verborgen) && el.checkVisibility({
      checkOpacity: true, checkVisibilityCSS: true,
    });
    const listen = [...document.querySelectorAll(s.liste)].filter(sichtbar);
    if (!listen.length) return { fehler: document.readyState === 'loading' ? 'Laedt' : 'KeinChat' };
    if (listen.length !== 1) return unbekannt;
    const [liste] = listen;
    if ((!liste.childElementCount && document.readyState !== 'complete') || liste.closest(s.laedt) || liste.querySelector(s.laedt)) {
      return { fehler: 'Laedt' };
    }

    const nachrichten = [];
    const gesehen = new Map();
    let laenge = 0, luecke = false;
    // Sichtbarkeit im Layout prüfen, ohne den Scrollausschnitt abzufragen.
    for (const eintrag of chatZeilen(liste, s)) {
      if (!eintrag || !sichtbar(eintrag) || eintrag.querySelector(s.verschachtelt)) return unbekannt;
      const blasen = eintrag.querySelectorAll(s.richtung);
      const texte = eintrag.querySelectorAll(s.text);
      if (!blasen.length && !texte.length) {
        const art = systemzeile(eintrag, s);
        if (!art) return unbekannt;
        if (art === 'luecke') luecke = true;
        continue;
      }
      if (!eintrag.matches(s.eintrag)) return unbekannt;
      if (blasen.length !== 1) return texte.length ? { fehler: 'Rolle' } : unbekannt;
      if (texte.length !== 1 || texte[0].parentElement !== blasen[0] ||
          !sichtbar(texte[0]) || [...texte[0].children].some(el => el.tagName !== 'BR')) return unbekannt;
      // Nur den gerenderten Nachrichtentext, nie Avatar, Datum, IDs oder HTML übernehmen.
      const text = texte[0].innerText.trim();
      if (!text) return { fehler: 'LeerImport' };
      const von = blasen[0].dataset.testid === 'OUTBOUND' ? 'ich' : 'andere';
      // Nur identische Renderkopien derselben Nachrichten-ID zusammenfassen.
      // Gleicher Wortlaut bei eigener ID bleibt ein weiterer Beitrag.
      const id = eintrag.dataset.testid;
      if (s.nachrichtenId.test(id)) {
        const alt = gesehen.get(id);
        if (alt) {
          if (alt.text !== text || alt.von !== von) return unbekannt;
          continue;
        }
        gesehen.set(id, { text, von });
      }
      laenge += text.length + (nachrichten.length ? 1 : 0);
      if (nachrichten.length >= 500 || laenge > 48000) return { fehler: 'Grenze' };
      nachrichten.push({ von, text, luecke });
      luecke = false;
    }
    return nachrichten.length ? { nachrichten } : { fehler: 'LeerImport' };
  }

  /* ---------- Ablauf ---------- */

  function aktualisiere() {
    const anzeigenId = AC.parser.anzeigenIdAusUrl(location.href);
    if (anzeigenId !== zustand.anzeigenId) {
      // Nur auf Anzeigen Änderungen im DOM beobachten. Für die Navigation
      // reichen andernorts popstate und die bestehende URL-Prüfung.
      beobachter.disconnect();
      if (anzeigenId) beobachter.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
      entferneAlles();
      zustand = AC.ablauf.leererZustand(anzeigenId);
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

    zustand.daten = daten;
    const ergebnis = AC.ablauf.bewerte(zustand);
    const signatur = JSON.stringify([ergebnis, zustand.abgleich, zustand.suche, zustand.verkaeufer, daten.titel, AC.ablauf.meldungsSignatur(zustand)]);
    const bilderSignatur = JSON.stringify(daten.bilder);
    const panelGeaendert = signatur !== zustand.signatur;
    const bilderGeaendert = bilderSignatur !== zustand.bilderSignatur;
    Object.assign(zustand, { titel: daten.titel, daten, ergebnis, signatur, bilderSignatur });

    // Neu zeichnen nur bei Änderungen oder wenn die Seite unsere Elemente entfernt hat
    if (panelGeaendert || !document.getElementById(PANEL_ID)) zeigePanel();
    if (bilderGeaendert || !document.getElementById(LEISTE_ID)) zeigeBilderleiste(daten.bilder);

    // Produktbild prüfen und einmalig Abgleich, Sätze, Suche und Verkäuferliste anstoßen
    ablauf.nachLesen(zustand);
  }

  const beiSichtbarkeit = () => ablauf.beiSichtbarkeit(zustand);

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
    try {
      const version = api.runtime.getManifest().version;
      const gespeichert = await api.storage.local.get([SPEICHER_NEU, 'darstellung']);
      darstellung = AC.darstellung.gueltig(gespeichert.darstellung);
      if (gespeichert[SPEICHER_NEU] === version) neu = { version, offen: false };
      // Ohne Punkte für diese Version (nur Technik) gibt es nichts zu zeigen
      if (neu && !neuHinweisDaten()) beendeNeuHinweis(false);
    } catch {
      neu = null;
    }
    if (!kontextGueltig()) return;

    // Für das Popup in der Werkzeugleiste
    api.runtime.onMessage.addListener((nachricht, absender, antworte) => {
      if (nachricht?.typ === 'ac:unterhaltung') {
        if (window !== window.top || location.origin !== 'https://www.kleinanzeigen.de' ||
            !kontextGueltig() || absender.id !== api.runtime.id ||
            !mitApi(() => ['chat/chat.html', 'popup/popup.html'].some(p => absender.url === api.runtime.getURL(p)))) return false;
        try { antworte(unterhaltung()); } catch { antworte({ fehler: 'Unbekannt' }); }
        return false;
      }
      if (nachricht?.typ !== 'ac:status') return false;
      antworte({ anzeigenId: zustand.anzeigenId, titel: zustand.titel, ergebnis: zustand.ergebnis });
      return false;
    });

    // Sprachwechsel in den Einstellungen sofort übernehmen
    api.storage.onChanged.addListener((aenderungen, bereich) => {
      if (beendet || bereich !== 'local') return;
      if ('sprache' in aenderungen) AC.i18n.laden(aenderungen.sprache.newValue).then(neuZeichnen);
      if ('darstellung' in aenderungen) {
        darstellung = AC.darstellung.gueltig(aenderungen.darstellung.newValue);
        neuZeichnen();
      }
      // In einem anderen Tab angesehen oder weggeklickt: hier auch ausblenden (aufgeklappt bleibt)
      if (SPEICHER_NEU in aenderungen && aenderungen[SPEICHER_NEU].newValue === undefined && neu && !neu.offen) {
        neu = null;
        neuZeichnen();
      }
    });

    // "Wie System": Wechsel zwischen hell und dunkel sofort übernehmen
    AC.darstellung.beobachteSystem(() => {
      if (!beendet && darstellung === 'system') neuZeichnen();
    });

    // SPA-Navigation: DOM-Änderungen, Zurück/Vor und als Sicherheitsnetz ein URL-Vergleich
    beobachter = new MutationObserver(plane);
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
