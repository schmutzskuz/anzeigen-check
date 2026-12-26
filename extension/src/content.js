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
  let letzteUrl = '';
  let freigegeben = false;
  let stand = 0;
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
    gueltig: (ziel) => freigegeben && !beendet && ziel === zustand,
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

  // Nur direkte Zeilen und neutrale Gruppen. Auch ein Fremdknoten belegt
  // eine Position, damit ein Abbruch der richtigen Zeile zugeordnet wird.
  function* chatZeilen(container, s, tiefe = 0) {
    for (const kind of container.childNodes) {
      if (kind.nodeType === Node.COMMENT_NODE ||
          (kind.nodeType === Node.TEXT_NODE && !kind.textContent.trim())) continue;
      if (kind.nodeType === Node.ELEMENT_NODE && !kind.matches(s.zeile) &&
          tiefe < 5 && kind.matches(s.gruppe) && kind.childElementCount && !kind.matches(s.liste)) {
        yield* chatZeilen(kind, s, tiefe + 1);
      } else yield kind;
    }
  }

  // Keine Geschwister oder freien Texte neben den bekannten Bestandteilen.
  function aufbau(el, ...typen) {
    return el.children.length === typen.length &&
      typen.every((typ, i) => el.children[i].localName === typ) &&
      ![...el.childNodes].some(k => k.nodeType === Node.TEXT_NODE && k.textContent.trim());
  }

  function kartenFehler(el, s) {
    if (el.localName !== 'li') return 'eintrag';
    const aktionen = el.querySelectorAll(s.interaktiv);
    // Neutrale Einzelhüllen ändern die Bedeutung der Karte nicht.
    while (aufbau(el, 'div') && el.firstElementChild.matches(s.gruppe)) el = el.firstElementChild;
    if (!aufbau(el, 'section')) return 'rahmen';
    const karte = el.firstElementChild;
    const offen = karte.matches(s.sterne);
    if ((!offen && !karte.matches(s.bewertung)) || !aufbau(karte, 'div', 'div')) return 'rahmen';
    const [inhalt, fuss] = karte.children;
    if (!aufbau(inhalt, 'div') || !aufbau(fuss, 'p')) return 'aufbau';
    const block = inhalt.firstElementChild;
    if (!aufbau(block, 'p', offen ? 'button' : 'p')) return 'aufbau';
    const zeilen = [...karte.querySelectorAll('p')];
    if (zeilen.some(p => p.childElementCount || !p.textContent.trim())) return 'absatz';
    if (!offen) return aktionen.length ? 'aktion' : null;
    // Ein einziger Bewertungsbutton mit genau fünf fest definierten Symbolen.
    const knopf = block.lastElementChild;
    if (aktionen.length !== 1 || aktionen[0] !== knopf) return 'aktion';
    const stimmt = aufbau(knopf, 'span', 'span', 'span', 'span', 'span') &&
      [...knopf.children].every(span => aufbau(span, 'svg') &&
        span.firstElementChild.matches(s.stern) && aufbau(span.firstElementChild, 'path') &&
        aufbau(span.firstElementChild.firstElementChild));
    return stimmt ? null : 'symbole';
  }

  // Nur Merkmale derselben Karte verbinden. Die Transaktions-ID wird in
  // einer Unterhaltung mehrfach verwendet. Keine Beträge oder Kartentexte übernehmen.
  function zahlungsart(el, s, sichtbar) {
    const z = s.zahlung;
    const interaktiv = s.interaktiv + ',' + s.weitereAktion;
    if (!el.matches(z.zeile) || el.matches(interaktiv) ||
        el.querySelector([s.system, s.bewertung, s.sterne, s.anhang].join(','))) return null;
    const einzeln = selektor => {
      const treffer = el.querySelectorAll(selektor);
      return treffer.length === 1 ? treffer[0] : null;
    };
    const karte = einzeln(z.karte), zusatz = einzeln(z.transaktionen);
    if (!karte || !zusatz || !sichtbar(karte)) return null;
    // In den gekürzten Referenzen können Zwischenebenen fehlen. Nur die
    // zwei bekannten Zweige zulassen, ohne deren interne Tiefe festzulegen.
    let rahmen = el;
    while (aufbau(rahmen, 'div') && rahmen.firstElementChild.matches(s.gruppe)) rahmen = rahmen.firstElementChild;
    if (karte.parentElement !== rahmen || zusatz.parentElement !== rahmen ||
        !aufbau(rahmen, 'section', 'div')) return null;
    const kopf = einzeln(z.kopf + ',' + z.erweitert);
    const inhalt = einzeln(z.inhalt);
    const innerhalb = (block, kind) => kind && block.contains(kind) && sichtbar(kind);
    if (!innerhalb(karte, kopf) || !innerhalb(karte, inhalt)) return null;
    const text = knoten => knoten.innerText?.trim().replace(/\s+/gu, ' ') || '';
    const aktionen = el.querySelectorAll(interaktiv);
    if (kopf.matches(z.erweitert)) {
      const titel = einzeln(z.titel), preis = einzeln(z.preis);
      if (aktionen.length || !innerhalb(kopf, titel) || !innerhalb(kopf, preis) ||
          text(titel) !== z.anfrage || !text(preis) || !text(inhalt)) return null;
      return 'Anfrage';
    }
    const [knopf] = aktionen;
    if (text(kopf) !== z.abgelehnt || !z.preisabsage.test(text(inhalt)) ||
        aktionen.length !== 1 || knopf.localName !== 'button' || !innerhalb(karte, knopf) ||
        text(knopf) !== z.vorschlag || !karte.contains(einzeln(z.symbol))) return null;
    return 'PreisAbgelehnt';
  }

  // Nur diese konkrete Taste darf die Aktionsprüfung passieren. Nie anklicken
  // und weder den Hinweis noch die Beschriftung als Nachricht übernehmen.
  function warumTaste(block, s, sichtbar) {
    const h = s.sicherheit;
    if (!block.matches(h.block) || block.attributes.length !== 1 || !sichtbar(block) || block.shadowRoot) return null;
    const teile = [...block.childNodes].filter(k => k.nodeType === Node.ELEMENT_NODE ||
      (k.nodeType === Node.TEXT_NODE && k.data.trim()));
    const [symbol, meldung, taste] = teile;
    if (teile.length !== 3 || !symbol.matches?.(h.symbol) || symbol.textContent.trim() ||
        symbol.querySelector(h.fremdImSymbol) ||
        meldung.nodeType !== Node.TEXT_NODE || meldung.data.trim().replace(/\s+/gu, ' ') !== h.meldung ||
        !taste.matches?.(h.taste) || taste.attributes.length !== 3 || taste.shadowRoot ||
        !sichtbar(taste) || taste.childElementCount || taste.textContent.trim() !== h.frage) return null;
    return taste;
  }

  // Nur die geschlossene Schutzkarte erkennen. Keine Bildquelle lesen,
  // dem Hilfelink nicht folgen und die Anzeige des Bildes niemals auslösen.
  function bildschutz(huelle, s, sichtbar) {
    const b = s.bildschutz;
    if (!aufbau(huelle, 'div')) return null;
    const karte = huelle.firstElementChild;
    if (!karte.matches(b.marke) || !aufbau(karte, 'div')) return null;
    const block = karte.firstElementChild;
    if (!block.matches(b.inhalt) || !aufbau(block, 'h3', 'p', 'button')) return null;
    const [titel, absatz, taste] = block.children;
    const link = absatz.firstElementChild;
    // Die Beschriftung steht direkt in der Taste oder unter genau den
    // beiden belegten Rahmen. Auf jeder Ebene nur ein einziges Kindelement.
    let traeger = taste;
    if (taste.firstElementChild?.localName === 'div') {
      for (const muster of b.tastenrahmen) {
        if (!aufbau(traeger, 'div')) return null;
        traeger = traeger.firstElementChild;
        if (!traeger.matches(muster) || traeger.shadowRoot || !sichtbar(traeger)) return null;
      }
    }
    if (!taste.matches(b.taste) || !aufbau(traeger, 'span')) return null;
    const beschriftung = traeger.firstElementChild;
    // Abstand vor dem Link und generierte JSX-Klassen sind keine Erkennungsmerkmale.
    const wortlaut = el => el.textContent.trim().replace(/\s+/gu, ' ');
    const teile = [...absatz.childNodes].filter(k => k === link || (k.nodeType === Node.TEXT_NODE && k.data.trim()));
    if (titel.childElementCount || wortlaut(titel) !== b.titel ||
        absatz.childElementCount !== 1 || !link.matches(b.link) || link.childElementCount ||
        wortlaut(link) !== b.mehr || teile.at(-1) !== link ||
        teile.slice(0, -1).map(wortlaut).join(' ') !== b.text ||
        beschriftung.childElementCount || wortlaut(beschriftung) !== b.anzeigen ||
        [karte, block, titel, absatz, link, taste, beschriftung].some(el => el.shadowRoot || !sichtbar(el))) {
      return null;
    }
    return { link, taste };
  }

  // Vor der eigentlichen Eingangsblase nur eine leere Hülle oder die
  // bestätigte Bildschutzkarte zulassen. Leerer sichtbarer Text genügt nicht.
  function nachrichtenblase(blasen, s, sichtbar) {
    if (blasen.length === 1) return { blase: blasen[0] };
    const [erste, folge] = blasen;
    if (blasen.length !== 2 || erste.dataset.testid !== 'INBOUND' ||
        !folge.matches(s.folgeEingang) || erste.nextElementSibling !== folge ||
        erste.parentElement.firstElementChild !== erste || !sichtbar(erste) || erste.shadowRoot ||
        !s.eingangshuelle.every(name => erste.classList.contains(name))) return null;
    const rahmen = erste.parentElement;
    const zeit = rahmen.lastElementChild;
    if (!zeit.matches(s.zeitEingang)) return null;
    let warum;
    if (aufbau(rahmen, 'div', 'div', 'div', 'div')) {
      warum = warumTaste(folge.nextElementSibling, s, sichtbar);
      if (!warum || !sichtbar(zeit) || zeit.childElementCount || !zeit.textContent.trim()) return null;
    } else if (!aufbau(rahmen, 'div', 'div', 'div')) return null;
    if (erste.childElementCount) {
      const bild = bildschutz(erste, s, sichtbar);
      if (!bild || warum || !sichtbar(zeit) || zeit.childElementCount || !zeit.textContent.trim()) return null;
      return { blase: folge, bild };
    }
    // Die bisherige leere Hülle darf weiterhin keinerlei Zusatzinhalt tragen.
    if (erste.attributes.length !== 2 || erste.classList.length !== s.eingangshuelle.length ||
        [...erste.childNodes].some(k => k.nodeType !== Node.TEXT_NODE || /[^\t\n\r ]/.test(k.data))) return null;
    for (const pseudo of [null, '::before', '::after']) {
      const stil = getComputedStyle(erste, pseudo);
      if (stil.backgroundImage !== 'none' || !['none', 'normal'].includes(stil.content)) return null;
    }
    return { blase: folge, warum };
  }

  function systemzeile(el, s) {
    if (el.matches(s.interaktiv) || el.querySelector(s.interaktiv) || el.querySelector(s.anhang)) return null;
    const text = el.innerText.trim().replace(/\s+/gu, ' ');
    if (s.datum.test(text)) return 'info';
    if (!el.matches(s.system) && !el.querySelector(s.system)) return null;
    if (s.geloescht.test(text)) return 'luecke';
    return s.hinweis.test(text) ? 'info' : null;
  }

  // Ausschließlich auf Anfrage aus Popup oder Chat-Tab. Keine Referenz auf
  // die Liste behalten, keine Seitenwechsel, Netzabrufe oder Nachladeversuche.
  function unterhaltung(diagnose) {
    const s = AC.selectors.unterhaltung;
    const sichtbar = el => !el.closest(s.verborgen) && el.checkVisibility({
      checkOpacity: true, checkVisibilityCSS: true,
    });
    let position = 0;
    function stopp(fehler, grund, el) {
      if (diagnose && AC.chatdiagnose) {
        return { fehler, diagnose: AC.chatdiagnose.befund(grund, position, el, s, sichtbar) };
      }
      return { fehler };
    }
    const listen = [...document.querySelectorAll(s.liste)].filter(sichtbar);
    if (!listen.length) return stopp(document.readyState === 'loading' ? 'Laedt' : 'KeinChat', 'keineListe');
    if (listen.length !== 1) return stopp('Mehrere', 'mehrereListen');
    const [liste] = listen;
    if ((!liste.childElementCount && document.readyState !== 'complete') || liste.closest(s.laedt) || liste.querySelector(s.laedt)) {
      return stopp('Laedt', 'laedt');
    }

    const nachrichten = [], zahlungen = [];
    const gesehen = new Map();
    let laenge = 0, luecke = false;
    // Sichtbarkeit im Layout prüfen, ohne den Scrollausschnitt abzufragen.
    for (const eintrag of chatZeilen(liste, s)) {
      position++;
      if (eintrag.nodeType !== Node.ELEMENT_NODE || !eintrag.matches(s.zeile)) return stopp('Struktur', 'knoten', eintrag);
      if (!sichtbar(eintrag)) return stopp('Struktur', 'verdeckt', eintrag);
      if (eintrag.querySelector(s.verschachtelt)) return stopp('Struktur', 'verschachtelt', eintrag);
      const blasen = eintrag.querySelectorAll(s.richtung);
      const texte = eintrag.querySelectorAll(s.text);
      const schutz = eintrag.querySelectorAll(s.bildschutz.marke);
      if (schutz.length && (schutz.length !== 1 || blasen.length !== 2 || !blasen[0].contains(schutz[0]))) {
        return stopp('Anhang', 'anhang', eintrag);
      }
      if (eintrag.querySelector(s.zahlung.inhalt) || eintrag.querySelector(s.zahlung.transaktionen)) {
        if (blasen.length || texte.length) return stopp('Struktur', 'gemischt', eintrag);
        const art = zahlungsart(eintrag, s, sichtbar);
        if (!art) return stopp('Unbekannt', 'zahlung', eintrag);
        if (zahlungen.length >= 500) return stopp('AnzahlLimit', 'anzahl', eintrag);
        zahlungen.push({ nach: nachrichten.length, art });
        continue;
      }
      if (eintrag.querySelector(s.bewertung) || eintrag.querySelector(s.sterne)) {
        if (blasen.length || texte.length) return stopp('Struktur', 'gemischt', eintrag);
        const grund = kartenFehler(eintrag, s);
        if (grund) return stopp('Unbekannt', grund, eintrag);
        continue;
      }
      if (!blasen.length && !texte.length) {
        const art = systemzeile(eintrag, s);
        if (!art) return stopp('Unbekannt', 'karte', eintrag);
        if (art === 'luecke') luecke = true;
        continue;
      }
      if (!eintrag.matches(s.eintrag)) return stopp('Struktur', 'eintrag', eintrag);
      const { blase, warum, bild } = nachrichtenblase(blasen, s, sichtbar) || {};
      if (schutz.length && !bild) return stopp('Anhang', 'anhang', eintrag);
      if (!blase) return stopp('Rolle', 'richtung', eintrag);
      if (eintrag.matches(s.system) || eintrag.querySelector(s.system)) {
        return stopp('Struktur', 'gemischt', eintrag);
      }
      if (eintrag.querySelector(s.anhang)) return stopp('Anhang', 'anhang', eintrag);
      // Ausschließlich die bereits geprüften Bedienelemente in ihrer Position zulassen.
      if (warum || bild) {
        const zeile = eintrag.firstElementChild;
        const profil = zeile.firstElementChild;
        const profilLink = profil?.firstElementChild;
        const leeresProfil = bild && profil?.matches(s.bildschutz.profil) && aufbau(profil);
        if (!aufbau(eintrag, 'div') || !aufbau(zeile, 'div', 'div') ||
            zeile.lastElementChild !== blase.parentElement ||
            (!leeresProfil && (!aufbau(profil, 'a') || !profilLink.matches(s.profil)))) {
          return stopp('Struktur', 'blase', eintrag);
        }
        const aktionen = s.interaktiv + ',' + s.weitereAktion;
        if (eintrag.matches(aktionen) || [...eintrag.querySelectorAll(aktionen)].some(el =>
          el !== warum && el !== profilLink && el !== bild?.link && el !== bild?.taste)) {
          return stopp('Struktur', 'aktion', eintrag);
        }
      } else if ([...eintrag.querySelectorAll(s.interaktiv)].some(el =>
        blase.contains(el) || !el.matches(s.profil) || blase.dataset.testid !== 'INBOUND')) {
        return stopp('Struktur', 'aktion', eintrag);
      }
      if (texte.length !== 1) return stopp('Struktur', 'textzahl', eintrag);
      if (texte[0].parentElement !== blase || !aufbau(blase, 'div')) return stopp('Struktur', 'blase', eintrag);
      if (!sichtbar(texte[0])) return stopp('Struktur', 'textVerdeckt', eintrag);
      if ([...texte[0].children].some(el => el.tagName !== 'BR')) return stopp('Struktur', 'textinhalt', eintrag);
      // Nur den gerenderten Nachrichtentext, nie Avatar, Datum, IDs oder HTML übernehmen.
      const text = texte[0].innerText.trim();
      if (!text) return stopp('LeerImport', 'leer', eintrag);
      const von = blase.dataset.testid === 'OUTBOUND' ? 'ich' : 'andere';
      const nachricht = { von, text, luecke };
      if (warum) nachricht.plattformHinweis = true;
      if (bild) nachricht.bildanhang = true;
      const id = eintrag.dataset.testid;
      if (s.nachrichtenId.test(id)) {
        const alt = gesehen.get(id);
        if (alt) {
          if (alt.text !== text || alt.von !== von || alt.plattformHinweis !== nachricht.plattformHinweis ||
              alt.bildanhang !== nachricht.bildanhang) {
            return stopp('Widerspruch', 'kopie', eintrag);
          }
          continue;
        }
        gesehen.set(id, nachricht);
      }
      laenge += text.length + (nachrichten.length ? 1 : 0);
      if (nachrichten.length >= 500) return stopp('AnzahlLimit', 'anzahl', eintrag);
      if (laenge > 48000) return stopp('Grenze', 'laenge', eintrag);
      nachrichten.push(nachricht);
      luecke = false;
    }
    if (!nachrichten.length) return stopp('LeerImport', 'keineTexte');
    return zahlungen.length ? { nachrichten, zahlungen } : { nachrichten };
  }

  /* ---------- Ablauf ---------- */

  function aktualisiere() {
    if (!freigegeben) return;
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

  async function freigabeLaden() {
    const aktuell = ++stand;
    freigegeben = false;
    beobachter?.disconnect();
    zustand = AC.ablauf.leererZustand(null);
    letzteUrl = '';
    if (letzterStatus) {
      entferneAlles();
      meldeStatus(null);
    }
    const erlaubt = await sende({ typ: 'ac:freigabe' });
    if (aktuell !== stand || beendet || erlaubt !== true) return;
    freigegeben = true;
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
        try { antworte(unterhaltung(nachricht.diagnose === true)); } catch { antworte({ fehler: 'Struktur' }); }
        return false;
      }
      if (nachricht?.typ !== 'ac:status') return false;
      antworte({ anzeigenId: zustand.anzeigenId, titel: zustand.titel, ergebnis: zustand.ergebnis });
      return false;
    });

    // Sprachwechsel in den Einstellungen sofort übernehmen
    api.storage.onChanged.addListener((aenderungen, bereich) => {
      if (beendet || bereich !== 'local') return;
      if (['anzeigenFreigabe', 'vergleichTeilen'].some(k => k in aenderungen &&
          (aenderungen[k].newValue === true) !== (aenderungen[k].oldValue === true))) freigabeLaden();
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
      if (!freigegeben) return;
      const urlGewechselt = location.href !== letzteUrl;
      letzteUrl = location.href;
      // Nach einem Seitenwechsel das Symbol in der Werkzeugleiste in jedem Fall neu setzen
      if (urlGewechselt) letzterStatus = null;
      if (urlGewechselt || (zustand.anzeigenId && !zustand.ergebnis)) plane();
    }, 1000);

    freigabeLaden();
  }

  start();
})();
