/**
 * Android-App: nimmt einen Link aus "Teilen → TagCheck" oder dem Eingabefeld an, lädt die
 * Anzeige direkt vom Handy (netz.js), liest sie mit demselben Parser wie die Erweiterung und
 * zeigt dasselbe Panel. Preisvergleich, Verkäuferliste, Datenbank-Abgleich und Sätze laufen über
 * den gemeinsamen Dienst (core/dienst.js) mit denselben Sperren und Zwischenspeichern.
 */
(() => {
  'use strict';
  const AC = globalThis.AnzeigenCheck;
  const t = (schluessel, werte) => AC.i18n.t(schluessel, werte);
  const cap = globalThis.capacitorExports;
  const App = cap?.registerPlugin('App');
  const TagCheck = cap?.registerPlugin('TagCheck');

  const DROSSELUNG_MS = 150;
  const STATUS = { gruen: 'gruen', gelb: 'gelb', rot: 'rot' };
  // Einstellungen bleiben beim Leeren des Zwischenspeichers erhalten
  const BLEIBT = new Set(['vergleichTeilen', 'teilen', 'autoSuche', 'sprache', 'darstellung', 'einfuehrungGesehen', 'updatePruefung', 'neuGesehen',
    // Schutz vor Sperren bei Kleinanzeigen: Pause und Abrufzähler bleiben auch nach dem Leeren
    'kleinanzeigenSperre', 'kleinanzeigenAbrufe',
    // Der Verlauf wird getrennt und nur nach Bestätigung geleert.
    ...AC.verlauf.SCHLUESSEL]);
  // Neue Version: beim Start und beim Zurückkehren in die App nachsehen, aber höchstens einmal pro
  // Stunde abrufen; Download nur von den Releases dieses Projekts
  const UPDATE_ABSTAND_MS = 60 * 60 * 1000;
  // Rückfall, falls app-version.json keine erlaubte Adresse nennt: Übersicht der Releases
  const DOWNLOAD_URL = 'https://github.com/schmutzskuz/anzeigen-check/releases/latest';
  // Ausschließlich die passende APK im eigenen Release zulassen, auch aus dem lokalen Cache.
  function downloadZiel(stand) {
    const version = stand.versionName;
    const erwartet = `https://github.com/schmutzskuz/anzeigen-check/releases/download/app-v${version}/tagcheck-${version}.apk`;
    return stand.download === erwartet ? erwartet : DOWNLOAD_URL;
  }
  const KONTAKT = 'mailto:info@tagcheck.info';

  const $ = (id) => document.getElementById(id);
  let zustand = AC.ablauf.leererZustand(null);
  let ladeNummer = 0;
  let geplant = false;
  let ansichtJetzt = 'start';
  let ansichtVorher = 'start';
  let dienst = null;
  let appVersion = '';
  const verlauf = AC.verlauf.erzeuge(AC.speicher, zeichneVerlauf);
  let merkeErgebnis = null;
  let verlaufId = null;
  // Einstellung "Darstellung" ('system' | 'hell' | 'dunkel')
  let darstellung = 'system';

  /* ---------- Plattform: Dienst, Ablauf, Darstellung ---------- */

  const sende = async (nachricht) => (await dienst?.bearbeite(nachricht)) ?? null;

  const ablauf = AC.ablauf.erzeuge({
    sende,
    plane: () => plane(),
    gueltig: (ziel) => ziel === zustand,
    sichtbar: () => document.visibilityState === 'visible',
    autoSucheErlaubt: async () => (await AC.einstellungen.lade()).autoSuche !== false,
  });

  const eigeneBilder = () => new URL('icons/', location.href).href;
  const ansicht = AC.ansicht.erzeuge({
    // Auf dem Handy das große Icon, damit es auch bei hoher Pixeldichte scharf ist
    statusBild: (ampel) => new URL(`icons/${STATUS[ampel] || 'neutral'}-128.png`, location.href).href,
    eigeneBilder,
    aktionen: {
      suchen: () => ablauf.sucheAehnliche(zustand),
      verkaeufer: () => ablauf.pruefeVerkaeufer(zustand),
      melde: (urteil, kommentar) => ablauf.melde(zustand, urteil, kommentar),
      meldeFormular: (offen) => ablauf.meldeFormular(zustand, offen),
      einstellungen: () => zeige('einstellungen'),
    },
    einklappbar: false,
    eingeklappt: { lies: () => false, setze: () => {} },
    dunkel: () => AC.darstellung.istDunkel(darstellung),
    // App-Aufbau: Score und Urteil wandern in die Kopfleiste (siehe zeigeErgebnisKopf)
    app: true,
  });

  /* ---------- Kopf und Fußleiste ---------- */

  /**
   * Farbe der Kopfleiste: Ampelstufe des Ergebnisses bzw. der Link-Prüfung ('rot' | 'gelb' | 'gruen' | 'grau'),
   * leer = neutral dunkelblau (Start, Laden, Fehler, Einstellungen).
   */
  function setzeStufe(stufe) {
    if (stufe) document.body.dataset.stufe = stufe;
    else delete document.body.dataset.stufe;
  }

  /** Inhalt unter der ersten Kopfzeile (Urteil, Score, Titel) – leer blendet den Bereich aus. */
  function zeigeErgebnisKopf(...teile) {
    $('ergebnis-kopf').replaceChildren(...teile);
    $('ergebnis-kopf').hidden = !teile.length;
  }

  /** Kopf ohne Ergebnis: neutral, nur die erste Zeile; keine Fußleiste. */
  function kopfNeutral() {
    setzeStufe('');
    zeigeErgebnisKopf();
    $('fussleiste').hidden = true;
  }

  /* ---------- Ansichten ---------- */

  function zeige(name) {
    if (name === 'chat' && !chat) return;
    if ($('verlauf-dialog').open) schliesseFrage();
    if (ansichtJetzt === 'chat' && name !== 'chat') leereChat();
    if (name !== ansichtJetzt) ansichtVorher = ansichtJetzt;
    ansichtJetzt = name;
    for (const art of ['start', 'ergebnis', 'link', 'chat', 'verlauf', 'verlaufdetail', 'einstellungen']) $(`ansicht-${art}`).hidden = art !== name;
    // Auch ein verfügbares Update darf den Score nicht von der Rückmeldung trennen.
    const hinweis = $('update-hinweis');
    if (name === 'ergebnis') $('ergebnis').after(hinweis);
    else if (hinweis.parentElement === $('ansicht-ergebnis')) document.querySelector('main').prepend(hinweis);
    $('zurueck').hidden = name === 'start';
    // Farbiger Kopf und Fußleiste nur beim Ergebnis bzw. bei der Link-Prüfung
    if (name === 'ergebnis' && zustand.ergebnis) {
      setzeStufe(zustand.ergebnis.ampel);
      zustand.signatur = null;
      plane();
    } else if (name === 'link' && letzteLinkpruefung) zeigeLinkErgebnis(letzteLinkpruefung);
    else kopfNeutral();
    $('zu-einstellungen').hidden = name === 'einstellungen';
    if (name === 'einstellungen') fuelleEinstellungen();
    zeichneVerlauf();
    window.scrollTo(0, 0);
  }

  function zurueck() {
    if (vergleichDialog.open) {
      waehleVergleich(false);
      return true;
    }
    if (importChat?.zurueck()) return true;
    if ($('verlauf-dialog').open) {
      schliesseFrage();
      return true;
    }
    if (!$('neu-fenster').hidden) {
      schliesseNeuFenster();
      return true;
    }
    if (!$('einfuehrung').hidden) return zurueckInEinfuehrung();
    if (ansichtJetzt === 'einstellungen') zeige(ansichtVorher === 'einstellungen' ? 'start' : ansichtVorher);
    else if (ansichtJetzt === 'verlaufdetail') zeige('verlauf');
    else if (['ergebnis', 'link', 'chat', 'verlauf'].includes(ansichtJetzt)) zeige('start');
    else return false;
    return true;
  }

  /* ---------- Einführung ---------- */

  const bahn = $('intro-bahn');
  const introSeiten = bahn.querySelectorAll('.intro-seite');
  let introSeite = 0;
  let erststart = false;
  // Beim ersten Start geteilter Text: erst prüfen, wenn die Einführung (mit dem Datenhinweis) zu ist
  let wartenderText = null;

  function zeigeEinfuehrung(beimErststart = false) {
    erststart = beimErststart;
    $('einfuehrung').hidden = false;
    document.body.classList.add('intro-offen');
    for (const el of document.querySelectorAll('body > header, body > main, body > footer')) el.inert = true;
    $('intro-wartet').hidden = true;
    bahn.scrollLeft = 0;
    setzeIntroSeite(0);
  }

  function setzeIntroSeite(nummer) {
    introSeite = Math.max(0, Math.min(introSeiten.length - 1, nummer));
    document.querySelectorAll('.punkte span').forEach((punkt, i) => punkt.classList.toggle('aktiv', i === introSeite));
    introSeiten.forEach((seite, i) => seite.setAttribute('aria-hidden', String(i !== introSeite)));
    $('intro-weiter').textContent = t(introSeite === introSeiten.length - 1 ? 'introLos' : 'introWeiter');
  }

  const geheZuIntroSeite = (nummer) => bahn.scrollTo({ left: nummer * bahn.clientWidth, behavior: 'smooth' });

  function schliesseEinfuehrung() {
    $('einfuehrung').hidden = true;
    document.body.classList.remove('intro-offen');
    for (const el of document.querySelectorAll('body > header, body > main, body > footer')) el.inert = false;
    erststart = false;
    AC.speicher.set({ einfuehrungGesehen: true }).catch(() => {});
    bieteVergleichAn();
  }

  const vergleichDialog = $('vergleich-dialog');
  let vergleichOffen = false;
  function zeigeVergleich() {
    $('vergleich-fehler').hidden = true;
    vergleichDialog.showModal();
    vergleichDialog.scrollTop = 0;
  }

  function bieteVergleichAn() {
    if (!$('einfuehrung').hidden || !$('neu-fenster').hidden || vergleichDialog.open) return;
    if (vergleichOffen) {
      vergleichOffen = false;
      zeigeVergleich();
      return;
    }
    const text = wartenderText;
    wartenderText = null;
    if (text !== null) uebernehme(text);
  }

  async function waehleVergleich(ja) {
    if ($('teilen').disabled) return;
    $('teilen').disabled = $('vergleich-ja').disabled = $('vergleich-nein').disabled = true;
    $('teilen').checked = false;
    try {
      await AC.einstellungen.waehleVergleich(ja);
      $('teilen').checked = ja;
      $('einstellungen-status').textContent = t('gespeichert');
    } catch {
      const fehler = vergleichDialog.open ? $('vergleich-fehler') : $('einstellungen-status');
      fehler.hidden = false;
      fehler.textContent = t('freigabeFehler');
      if (ja) return;
    } finally {
      $('teilen').disabled = $('vergleich-ja').disabled = $('vergleich-nein').disabled = false;
    }
    if (vergleichDialog.open) vergleichDialog.close();
    bieteVergleichAn();
  }
  $('vergleich-ja').addEventListener('click', () => waehleVergleich(true));
  $('vergleich-nein').addEventListener('click', () => waehleVergleich(false));
  vergleichDialog.addEventListener('cancel', ereignis => {
    ereignis.preventDefault();
    waehleVergleich(false);
  });

  /** Zurück-Taste: eine Seite zurück; auf der ersten Seite schließen bzw. beim ersten Start die App. */
  function zurueckInEinfuehrung() {
    if (introSeite > 0) geheZuIntroSeite(introSeite - 1);
    else if (erststart) return false;
    else schliesseEinfuehrung();
    return true;
  }

  /** Geteilter Text aus einer anderen App. */
  function empfange(text) {
    if (vergleichDialog.open || (vergleichOffen && $('einfuehrung').hidden)) {
      wartenderText = text;
      return;
    }
    if (!$('einfuehrung').hidden) {
      if (erststart) {
        wartenderText = text;
        $('intro-wartet').hidden = false;
        return;
      }
      schliesseEinfuehrung();
    }
    uebernehme(text);
  }

  /* ---------- Chat und geteilte Inhalte ---------- */

  const nativTeilen = TagCheck ? (text) => TagCheck.teileErgebnis({ text }) : null;
  // Ausschließlich die Test-App und der getrennte Android-Kandidat laden die Chatmodule.
  const chat = AC.chatansicht?.erzeuge($('chat'), nativTeilen);
  const importChat = chat && AC.chatbilder.erzeuge(chat, cap.registerPlugin('ChatBilder'), () => ansichtJetzt === 'chat');

  function leereChat() {
    importChat.leere();
    chat.zuruecksetzen();
  }

  function uebernehme(roh) {
    const text = String(roh ?? '').trim();
    if (!text) return;
    // Titel, Betreff und Begleittext sind keine Chatfreigabe. Nur den validierten
    // Anzeigenpfad abrufen. Mehrere verschiedene Ziele bleiben in der lokalen Linkprüfung.
    const links = AC.linkpruefung.findeAdressen(text);
    if (links.length === 1 && text.length <= 20000 && /^https?:\/\//i.test(links[0])) {
      const fund = findeAnzeige(links[0]);
      if (fund) return pruefe(fund.url);
    }
    if (links.length && pruefeLink(text)) return;
    zeige('start');
    // Eine reine Zahl kann auch eine Telefonnummer sein. Kein automatischer Abruf.
    if (/^\d{8,12}$/.test(text)) {
      $('link').value = text;
      zeigeEingabe('eingabe');
    }
  }

  if (chat) {
    $('zu-chat').disabled = false;
    $('zu-chat').addEventListener('click', () => {
      ++ladeNummer;
      leereChat();
      zeige('chat');
      chat.feld.focus({ preventScroll: true });
      importChat.angebot();
    });
  }

  bahn.addEventListener('scroll', () => {
    const nummer = Math.round(bahn.scrollLeft / (bahn.clientWidth || 1));
    if (nummer !== introSeite) setzeIntroSeite(nummer);
  }, { passive: true });
  window.addEventListener('resize', () => { bahn.scrollLeft = introSeite * bahn.clientWidth; });
  $('intro-weiter').addEventListener('click', () => {
    if (introSeite < introSeiten.length - 1) geheZuIntroSeite(introSeite + 1);
    else schliesseEinfuehrung();
  });
  $('intro-ueberspringen').addEventListener('click', schliesseEinfuehrung);
  $('hilfe').addEventListener('click', () => zeigeEinfuehrung(false));

  /* ---------- Link erkennen ---------- */

  /**
   * Findet die Anzeige in einem geteilten Text oder einer Eingabe: Link auf kleinanzeigen.de
   * (mit oder ohne www, auch die alte Adresse ebay-kleinanzeigen.de) oder nur die Anzeigennummer.
   * @returns {{ id, url }|null}
   */
  function findeAnzeige(eingabe) {
    const text = String(eingabe ?? '');
    for (const roh of text.match(/https?:\/\/[^\s<>"'„“]+/gi) || []) {
      let adresse;
      try {
        adresse = new URL(roh);
      } catch {
        continue;
      }
      if (adresse.username || adresse.password || adresse.port || !/^(?:(?:www|m)\.)?(?:ebay-)?kleinanzeigen\.de$/i.test(adresse.hostname)) continue;
      const url = `https://www.kleinanzeigen.de${adresse.pathname}`;
      const id = AC.parser.anzeigenIdAusUrl(url);
      if (id) return { id, url };
    }
    // Nur die Nummer (z. B. "Anzeigennr.: 3123456789")
    const nummer = text.trim().match(/^(?:(?:anzeige(?:n(?:nr|nummer))?|id)\.?\s*:?\s*)?(\d{8,12})$/i);
    if (nummer) return { id: nummer[1], url: `https://www.kleinanzeigen.de/s-anzeige/${nummer[1]}` };
    return null;
  }

  /* ---------- Anzeige laden und prüfen ---------- */

  /** Meldung statt Ergebnis (Laden, Fehler); wird bei einem Sprachwechsel neu übersetzt. */
  function zeigeMeldung(schluessel, werte) {
    zustand.meldung = { schluessel, werte };
    $('ergebnis').replaceChildren(ansicht.lesefehler(t(schluessel, werte)));
    $('anzeige-teilen').replaceChildren();
    $('bilder').replaceChildren();
    kopfNeutral();
  }

  /* ---------- Link aus dem Chat prüfen ---------- */

  // Stufe der Link-Prüfung → Farbe des Kopfes
  const LINK_FARBE = { falsch: 'rot', kurz: 'gelb', fremd: 'grau', paypal: 'gruen', echt: 'gruen' };
  const LINK_STUFE = { falsch: 'linkStufeFalsch', kurz: 'linkStufeKurz', fremd: 'linkStufeFremd', paypal: 'linkStufePaypal', echt: 'linkStufeEcht' };
  let letzteLinkpruefung = null;

  /** Element mit Text (nur textContent, nie HTML). */
  function el(tag, klasse, ...kinder) {
    const element = document.createElement(tag);
    if (klasse) element.className = klasse;
    for (const kind of kinder) {
      if (kind === null || kind === undefined || kind === false) continue;
      element.append(typeof kind === 'string' ? document.createTextNode(kind) : kind);
    }
    return element;
  }

  /** Symbol im Kopf der Link-Prüfung (Haken, Ausrufezeichen, Fragezeichen). */
  function linkSymbol(stufe) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    for (const [name, wert] of Object.entries({ viewBox: '0 0 48 48', width: '52', height: '52', fill: 'none', stroke: 'currentColor',
      'stroke-width': '3.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' })) svg.setAttribute(name, wert);
    const pfade = {
      gruen: ['M24 4a20 20 0 1 0 0 40a20 20 0 1 0 0-40', 'M15 24.5l6 6L33.5 18'],
      rot: ['M24 5L44 41H4Z', 'M24 18v11', 'M24 35v.5'],
      gelb: ['M24 4a20 20 0 1 0 0 40a20 20 0 1 0 0-40', 'M18.5 18.5a5.5 5.5 0 1 1 7.5 5.1c-1.3.6-2 1.6-2 3v1.4', 'M24 34v.5'],
      grau: ['M24 4a20 20 0 1 0 0 40a20 20 0 1 0 0-40', 'M24 22v12', 'M24 15v.5'],
    }[stufe];
    for (const d of pfade) {
      const pfad = document.createElementNS(ns, 'path');
      pfad.setAttribute('d', d);
      svg.append(pfad);
    }
    return svg;
  }

  /** Adresse als Text, der Host hervorgehoben (nie anklickbar). */
  function adressZeile(a) {
    const start = a.hostImText ? a.adresse.indexOf(a.hostImText) : -1;
    const zeile = el('p', 'link-adresse');
    if (start < 0) zeile.append(document.createTextNode(a.adresse));
    else {
      zeile.append(document.createTextNode(a.adresse.slice(0, start)), el('strong', 'link-host', a.hostImText),
        document.createTextNode(a.adresse.slice(start + a.hostImText.length)));
    }
    return zeile;
  }

  /** Erklärung zu einer Adresse. */
  function linkTexte(a) {
    switch (a.grund) {
      case 'echt': return [t('linkGrundEcht')];
      case 'paypal': return [t('linkGrundPaypal')];
      case 'marke': return [t('linkFalschWarnung'), t('linkGrundMarke', a.marke)];
      case 'tippfehler': return [t('linkFalschWarnung'), t('linkGrundTippfehler')];
      case 'punycode': return [t('linkFalschWarnung'), t('linkGrundPunycode')];
      case 'at': return [t('linkFalschWarnung'), t('linkGrundAt', a.host)];
      case 'kurzlink': return [t('linkGrundKurzlink')];
      case 'ip': return [t('linkGrundIp')];
      default: return [t('linkGrundFremd')];
    }
  }

  /** Zeigt das Ergebnis der Link-Prüfung: farbiger Kopf nach der schlimmsten Adresse, je Adresse eine Karte. */
  function zeigeLinkErgebnis(pruefung) {
    letzteLinkpruefung = pruefung;
    const farbe = LINK_FARBE[pruefung.schlimmste] || 'grau';
    setzeStufe(farbe);
    $('fussleiste').hidden = true;
    const anzahl = pruefung.adressen.length;
    zeigeErgebnisKopf(el('div', 'ac-kopf link-kopf',
      el('div', 'ac-kopf-links',
        el('span', 'ac-urteil', t(LINK_STUFE[pruefung.schlimmste])),
        el('span', 'ac-titel', anzahl > 1 ? t('appLinkMehrere', anzahl) : t('appLinkUntertitel'))),
      el('div', 'ac-kopf-rechts', linkSymbol(farbe))));
    $('link-ergebnis').replaceChildren(...pruefung.adressen.map((a) => {
      const anders = a.host !== a.hostImText.toLowerCase().replace(/\.$/, '');
      return el('section', `karte link-karte link-${LINK_FARBE[a.stufe]}`,
        el('p', 'link-stufe', t(LINK_STUFE[a.stufe])),
        adressZeile(a),
        // Punycode bzw. @-Trick: die tatsächliche Seite zusätzlich nennen
        anders ? el('p', 'link-echter-host', '→ ', el('code', '', a.host)) : null,
        ...linkTexte(a).map((text, i) => el('p', i === 0 && a.stufe === 'falsch' ? 'link-warnung' : 'link-text', text)));
    }));
  }

  /** Prüft die Adressen in einem Text. @returns true, wenn mindestens eine Adresse gefunden wurde */
  function pruefeLink(text) {
    const pruefung = AC.linkpruefung.pruefe(text);
    if (!pruefung.adressen.length) return false;
    ++ladeNummer;
    letzteLinkpruefung = pruefung;
    zeige('link');
    return true;
  }

  async function pruefe(eingabe) {
    const fund = findeAnzeige(eingabe);
    // Kein Anzeigenlink, aber eine andere Adresse (z. B. aus dem Chat): Link-Prüfung statt Fehlermeldung
    if (!fund && pruefeLink(eingabe)) return;
    if (!fund) {
      zeige('start');
      $('link').value = String(eingabe ?? '').trim().slice(0, 500);
      zeigeEingabe('eingabe');
      $('eingabe-fehler').textContent = t('appKeinLink');
      $('eingabe-fehler').hidden = false;
      return;
    }
    $('eingabe-fehler').hidden = true;
    const nummer = ++ladeNummer;
    merkeErgebnis = verlauf.beginne(fund.id);
    zustand = AC.ablauf.leererZustand(fund.id);
    zeige('ergebnis');
    zeigeMeldung('appLaedt');

    let antwort;
    try {
      // Über den Dienst: nacheinander, höchstens 10 Seiten je Minute, nie während einer Sperre
      antwort = await dienst.holeAnzeige(fund.url);
    } catch (fehler) {
      console.warn('[TagCheck]', fehler?.message ?? fehler);
      const m = fehler?.meldung;
      if (nummer === ladeNummer) zeigeMeldung(m?.schluessel || 'fehlerKleinanzeigenNichtErreichbar', m?.werte);
      return;
    }
    if (nummer !== ladeNummer) return;
    if (antwort.status === 404 || antwort.status === 410) return zeigeMeldung('appAnzeigeWeg');
    if (!antwort.ok) return zeigeMeldung('appAnzeigeFehler', antwort.status);

    const url = antwort.url || fund.url;
    const doc = new DOMParser().parseFromString(antwort.daten, 'text/html');
    const daten = AC.parser.leseAnzeige(doc, url);
    // Eine gelöschte Anzeige leitet oft auf eine Übersichtsseite um
    if (!daten) return zeigeMeldung(AC.parser.anzeigenIdAusUrl(url) ? 'appLesefehler' : 'appAnzeigeWeg');

    zustand = AC.ablauf.leererZustand(daten.anzeigenId);
    if (daten.anzeigenId !== fund.id) merkeErgebnis = null;
    zustand.daten = daten;
    zustand.link = daten.url || url;
    aktualisiere();
  }

  /** Bewertet mit allem, was bisher bekannt ist, und zeichnet bei Änderungen neu. */
  function aktualisiere() {
    const daten = zustand.daten;
    if (!daten) return;
    const ergebnis = AC.ablauf.bewerte(zustand);
    const signatur = JSON.stringify([ergebnis, zustand.abgleich, zustand.suche, zustand.verkaeufer, daten.titel, AC.i18n.sprache, AC.ablauf.meldungsSignatur(zustand)]);
    Object.assign(zustand, { titel: daten.titel, ergebnis });
    if (signatur !== zustand.signatur) {
      zustand.signatur = signatur;
      merkeErgebnis?.(daten.titel, ergebnis);
      const neu = ansicht.panel(zustand);
      $('ergebnis').replaceChildren(neu);
      $('anzeige-teilen').replaceChildren(AC.teilen.aktion(() => AC.teilen.anzeige(ergebnis), nativTeilen));
      // Urteil, Score und Titel in die feste Kopfleiste verschieben (nicht doppelt bauen)
      if (ansichtJetzt === 'ergebnis') {
        zeigeErgebnisKopf(...neu.querySelectorAll(':scope > .ac-kopf'));
        setzeStufe(ergebnis.ampel);
        $('fussleiste').hidden = false;
      }
      ansicht.nachEinfuegen(neu);
    }
    if (zustand.bilderSprache !== AC.i18n.sprache) {
      zustand.bilderSprache = AC.i18n.sprache;
      $('bilder').replaceChildren(...(daten.bilder?.length ? [ansicht.bilderleiste(daten.bilder)] : []));
    }
    // Produktbild prüfen und einmalig Abgleich, Sätze, Suche und Verkäuferliste anstoßen
    ablauf.nachLesen(zustand);
  }

  function plane() {
    if (geplant) return;
    geplant = true;
    setTimeout(() => {
      geplant = false;
      try {
        aktualisiere();
      } catch (fehler) {
        console.warn('[TagCheck]', fehler);
      }
    }, DROSSELUNG_MS);
  }

  /** Alles neu zeichnen (nach einem Sprachwechsel). */
  function neuZeichnen() {
    if (!zustand.daten && zustand.meldung) zeigeMeldung(zustand.meldung.schluessel, zustand.meldung.werte);
    if (ansichtJetzt === 'link' && letzteLinkpruefung) zeigeLinkErgebnis(letzteLinkpruefung);
    zustand.signatur = null;
    zustand.bilderSprache = null;
    plane();
  }

  /* ---------- Links ---------- */

  /** Links öffnen im Browser, Mailprogramm bzw. in der Kleinanzeigen-App, nie in der App selbst. */
  function oeffneExtern(url) {
    if (typeof url !== 'string' || !(url.startsWith('https://') || url === KONTAKT)) return;
    if (TagCheck) TagCheck.oeffne({ url }).catch((fehler) => console.warn('[TagCheck]', fehler));
    else window.open(url, '_blank', 'noopener');
  }

  document.addEventListener('click', (ereignis) => {
    const link = ereignis.target.closest?.('a[href]');
    if (!link) return;
    ereignis.preventDefault();
    oeffneExtern(link.href);
  });

  /* ---------- Lokaler Anzeigenverlauf ---------- */

  function verlaufZeile(e, knopf) {
    const farbe = { gruen: 'ampelGruen', gelb: 'ampelGelb', rot: 'ampelRot' };
    const datum = new Date(e.zeit).toLocaleString(AC.i18n.sprache === 'de' ? 'de-DE' : 'en-GB',
      { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const zeile = el(knopf ? 'button' : 'div', knopf ? 'karte verlauf-eintrag' : 'verlauf-eintrag',
      el('span', 'verlauf-titel', e.titel || t('appVerlaufNummer', e.id)),
      el('span', 'verlauf-urteil ' + e.ampel, el('strong', '', e.vertrauen + '/100'), t(farbe[e.ampel])),
      el('span', 'verlauf-datum', t('appVerlaufDatum', datum)));
    if (knopf) {
      zeile.type = 'button';
      zeile.addEventListener('click', () => {
        verlaufId = e.id;
        zeige('verlaufdetail');
      });
    }
    return zeile;
  }

  function zeichneVerlauf() {
    const { aktiv, liste, fehler } = verlauf;
    $('verlauf-aktiv').checked = aktiv;
    $('leeren').textContent = t(aktiv ? 'appVerlaufCache' : 'cacheLeeren');
    $('verlauf-liste').replaceChildren();
    $('verlauf-detail').replaceChildren();
    if (ansichtJetzt === 'verlaufdetail') {
      const e = liste.find((eintrag) => eintrag.id === verlaufId);
      if (!e) return zeige('verlauf');
      $('verlauf-detail').append(verlaufZeile(e, false));
      if (e.gruende.length) $('verlauf-detail').append(el('ul', '', ...e.gruende.map((id) => el('li', '', t(id)))));
      $('verlauf-detail').append(el('p', 'hinweis', t('appVerlaufHinweis')), el('p', 'hinweis', t('hinweisKeinBeweis')));
    } else if (ansichtJetzt === 'verlauf') {
      $('verlauf-status').textContent = t(fehler ? 'appVerlaufFehler' : aktiv ? 'appVerlaufLokal' : 'appVerlaufAus');
      $('verlauf-daten').hidden = $('verlauf-ein').hidden = aktiv || fehler;
      $('verlauf-laden').hidden = !fehler;
      $('verlauf-leer').hidden = !aktiv || fehler || liste.length > 0;
      $('verlauf-alle').hidden = !liste.length;
      $('verlauf-liste').replaceChildren(...liste.map((e) => el('li', '', verlaufZeile(e, true))));
    }
  }

  function schliesseFrage() {
    $('verlauf-dialog').close();
    $('verlauf-bestaetigen').onclick = null;
  }

  function frageVorLoeschen(frage, knopf, aktion) {
    $('verlauf-frage').textContent = t(frage);
    $('verlauf-bestaetigen').textContent = t(knopf);
    $('verlauf-bestaetigen').onclick = () => {
      schliesseFrage();
      aktion();
    };
    $('verlauf-dialog').showModal();
  }

  async function schalteVerlauf(an) {
    const ok = await verlauf.schalte(an);
    $('einstellungen-status').textContent = t(ok ? 'gespeichert' : 'appVerlaufFehler');
  }

  $('verlauf-abbrechen').addEventListener('click', schliesseFrage);
  $('zu-verlauf').addEventListener('click', async () => {
    await verlauf.lade();
    if (ansichtJetzt === 'start') zeige('verlauf');
  });
  $('verlauf-laden').addEventListener('click', () => verlauf.lade());
  $('verlauf-ein').addEventListener('click', () => schalteVerlauf(true));
  $('verlauf-aktiv').addEventListener('change', () => {
    if ($('verlauf-aktiv').checked) return schalteVerlauf(true);
    $('verlauf-aktiv').checked = true;
    frageVorLoeschen('appVerlaufAusFrage', 'appVerlaufAbschalten', () => schalteVerlauf(false));
  });
  $('verlauf-alle').addEventListener('click', () =>
    frageVorLoeschen('appVerlaufAlleFrage', 'appVerlaufAlle', () => verlauf.loesche()));
  $('verlauf-entfernen').addEventListener('click', () =>
    frageVorLoeschen('appVerlaufFrage', 'appVerlaufEinzeln', () => verlauf.loesche(verlaufId)));
  $('verlauf-neu').addEventListener('click', () => {
    // Ausschließlich die geprüfte ID durch den regulären Anzeigenablauf schicken.
    if (verlauf.liste.some((e) => e.id === verlaufId)) pruefe('https://www.kleinanzeigen.de/s-anzeige/' + verlaufId);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') verlauf.lade();
  });

  /* ---------- Einstellungen ---------- */

  async function fuelleEinstellungen() {
    const werte = await AC.einstellungen.lade();
    $('sprache').value = AC.i18n.SPRACHEN.includes(werte.sprache) ? werte.sprache : 'auto';
    $('autosuche').checked = werte.autoSuche !== false;
    $('teilen').checked = werte.teilen === true;
    darstellung = AC.darstellung.gueltig(werte.darstellung);
    $('darstellung').value = darstellung;
    $('server').textContent = AC.einstellungen.SERVER;
    fuelleNeuListe();
    $('einstellungen-status').textContent = verlauf.fehler ? t('appVerlaufFehler') : '';
  }

  async function speichere(werte) {
    await AC.einstellungen.speichere(werte);
    $('einstellungen-status').textContent = t('gespeichert');
  }

  $('autosuche').addEventListener('change', () => speichere({ autoSuche: $('autosuche').checked }));
  $('teilen').addEventListener('change', () => {
    if (!$('teilen').checked) return waehleVergleich(false);
    $('teilen').checked = false;
    zeigeVergleich();
  });
  $('sprache').addEventListener('change', async () => {
    const sprache = $('sprache').value;
    await speichere({ sprache });
    await AC.i18n.laden(sprache);
    uebersetze();
    $('einstellungen-status').textContent = t('gespeichert');
    neuZeichnen();
  });
  $('darstellung').addEventListener('change', async () => {
    darstellung = AC.darstellung.gueltig($('darstellung').value);
    wendeDarstellungAn();
    await speichere({ darstellung });
  });
  async function leereDaten() {
    try {
      if ((verlauf.aktiv || verlauf.fehler) && !await verlauf.loesche()) throw new Error();
      const alles = await AC.speicher.get(null);
      const weg = Object.keys(alles).filter((schluessel) => !BLEIBT.has(schluessel));
      if (weg.length) await AC.speicher.remove(weg);
      $('einstellungen-status').textContent = verlauf.aktiv ? t('appVerlaufGeleert') : t('cacheGeleert', weg.length);
    } catch {
      $('einstellungen-status').textContent = t('appLeerenFehler');
    }
  }
  $('leeren').addEventListener('click', () => {
    if (verlauf.aktiv || verlauf.fehler) frageVorLoeschen('appVerlaufCacheFrage', 'appVerlaufCache', leereDaten);
    else leereDaten();
  });

  /* ---------- Darstellung (hell/dunkel) ---------- */

  /** Seite und Panel im gewählten Schema; das Panel wird dafür neu gezeichnet. */
  function wendeDarstellungAn() {
    AC.darstellung.wendeAn(darstellung);
    neuZeichnen();
  }
  AC.darstellung.beobachteSystem(() => {
    if (darstellung === 'system') wendeDarstellungAn();
  });

  /* ---------- Was ist neu ---------- */

  /** Einträge der eingestellten Sprache: [{ version, datum (TT.MM.JJJJ), punkte[] }], neueste zuerst. */
  const neuigkeiten = () => AC.neuigkeiten?.[AC.i18n.sprache === 'de' ? 'de' : 'en'] ?? [];

  /** "05.12.2026" → "5. Dezember 2026" bzw. "5 December 2026". */
  function datumText(datum) {
    const [tag, monat, jahr] = String(datum).split('.').map((x) => Number.parseInt(x, 10));
    if (!jahr) return String(datum ?? '');
    return new Date(Date.UTC(jahr, monat - 1, tag)).toLocaleDateString(AC.i18n.sprache === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  }

  const punkteListe = (punkte) => punkte.map((punkt) => {
    const li = document.createElement('li');
    li.textContent = String(punkt);
    return li;
  });

  /** Einstellungen: die letzten Versionen zum Nachlesen. */
  function fuelleNeuListe() {
    const bloecke = neuigkeiten().flatMap((eintrag) => {
      const kopf = document.createElement('p');
      kopf.className = 'neu-version';
      kopf.textContent = t('appNeuVersion', [eintrag.version, datumText(eintrag.datum)]);
      const liste = document.createElement('ul');
      liste.append(...punkteListe(eintrag.punkte));
      return [kopf, liste];
    });
    $('neu-eintraege').replaceChildren(...bloecke);
    $('neu-liste').hidden = !bloecke.length;
  }

  let neuVersion = null;

  /** Fenster mit den Neuerungen der installierten Version. */
  function zeigeNeuFenster(version) {
    const eintrag = neuigkeiten().find((e) => e.version === version);
    if (!eintrag) return false;
    neuVersion = version;
    $('neu-titel').textContent = t('appNeuTitel', version);
    $('neu-punkte').replaceChildren(...punkteListe(eintrag.punkte));
    $('neu-fenster').hidden = false;
    document.body.classList.add('neu-offen');
    for (const el of document.querySelectorAll('body > header, body > main, body > footer')) el.inert = true;
    $('neu-ok').focus();
    return true;
  }

  function schliesseNeuFenster() {
    $('neu-fenster').hidden = true;
    document.body.classList.remove('neu-offen');
    for (const el of document.querySelectorAll('body > header, body > main, body > footer')) el.inert = false;
    if (neuVersion) AC.speicher.set({ neuGesehen: neuVersion }).catch(() => {});
    neuVersion = null;
    bieteVergleichAn();
  }
  $('neu-ok').addEventListener('click', schliesseNeuFenster);

  /**
   * Einmal pro Version nach einem Update: Wer die Einführung schon kennt, hatte eine ältere Version.
   * Bei der ersten Installation (Einführung noch nicht gesehen) nur merken, kein Fenster.
   */
  function pruefeNeuigkeiten(version, gemerkt) {
    if (!version || gemerkt.neuGesehen === version) return;
    if (!gemerkt.einfuehrungGesehen || !zeigeNeuFenster(version)) AC.speicher.set({ neuGesehen: version }).catch(() => {});
  }

  /* ---------- Start ---------- */

  function uebersetze() {
    AC.i18n.uebersetzeSeite(document);
    zeichneVerlauf();
    $('zurueck').setAttribute('aria-label', t('appZurueck'));
    $('zu-einstellungen').setAttribute('aria-label', t('einstellungen'));
    $('hilfe').setAttribute('aria-label', t('introHilfe'));
    $('einfuehrung').setAttribute('aria-label', t('introTitel'));
    setzeIntroSeite(introSeite);
    $('version').textContent = t('appVersion', appVersion);
    if (!$('ansicht-einstellungen').hidden) fuelleNeuListe();
    if (neuVersion) {
      $('neu-titel').textContent = t('appNeuTitel', neuVersion);
      $('neu-punkte').replaceChildren(...punkteListe(neuigkeiten().find((e) => e.version === neuVersion)?.punkte ?? []));
    }
    if (updateVersion) $('update-text').textContent = t('updateVerfuegbar', updateVersion);
  }

  // Die beiden Eingaben teilen sich den Platz. Beim Wechsel bleibt der Entwurf erhalten.
  const eingaben = [$('zu-anzeige'), $('zu-link')];
  function zeigeEingabe(id) {
    for (const knopf of eingaben) {
      const formular = $(knopf.getAttribute('aria-controls'));
      formular.hidden = formular.id !== id;
      knopf.setAttribute('aria-expanded', String(!formular.hidden));
    }
    if (id) $(id).querySelector('textarea').focus();
  }
  for (const knopf of eingaben) {
    knopf.addEventListener('click', () => {
      const id = knopf.getAttribute('aria-controls');
      zeigeEingabe($(id).hidden ? id : null);
    });
  }

  $('eingabe').addEventListener('submit', (ereignis) => {
    ereignis.preventDefault();
    pruefe($('link').value);
  });
  $('link').addEventListener('input', () => { $('eingabe-fehler').hidden = true; });
  $('linkform').addEventListener('submit', (ereignis) => {
    ereignis.preventDefault();
    if (pruefeLink($('chatlink').value)) return;
    zeigeEingabe('linkform');
    $('link-fehler').textContent = t('appLinkKeiner');
    $('link-fehler').hidden = false;
  });
  $('chatlink').addEventListener('input', () => { $('link-fehler').hidden = true; });
  $('link-neu').addEventListener('click', () => {
    $('chatlink').value = '';
    letzteLinkpruefung = null;
    zeige('start');
    zeigeEingabe('linkform');
  });
  $('zu-einstellungen').addEventListener('click', () => zeige('einstellungen'));
  $('zurueck').addEventListener('click', zurueck);
  $('neue-pruefung').addEventListener('click', () => {
    $('link').value = '';
    zeige('start');
    zeigeEingabe('eingabe');
  });
  $('anzeige-oeffnen').addEventListener('click', () => oeffneExtern(zustand.link));
  document.addEventListener('visibilitychange', () => ablauf.beiSichtbarkeit(zustand));

  /* ---------- Neue Version ---------- */

  /** Ist versionName a neuer als b? (1.10.0 > 1.9.3) */
  function istNeuer(a, b) {
    const teile = (v) => String(v).split('.').map((x) => Number.parseInt(x, 10) || 0);
    const [x, y] = [teile(a), teile(b)];
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
    }
    return false;
  }

  /**
   * Vergleicht die eigene Version mit https://tagcheck.info/app-version.json und zeigt bei einer
   * neueren den Hinweis "Update verfügbar". Abgerufen wird höchstens einmal pro Stunde, auch beim
   * Zurückkehren in die App (Android lässt sie oft im Hintergrund weiterlaufen); dazwischen gilt
   * der zuletzt gelesene Stand. Fehler bleiben still, dann zählt der gemerkte Stand.
   */
  let updateLaeuft = false;
  /**
   * Kommt die App aus dem Google Play Store (Installer-Paket com.android.vending), aktualisiert Play sie
   * selbst: Dann gibt es weder den Hinweis noch den Abruf der Versionsdatei. Bei GitHub-Installationen
   * (Browser, Dateimanager: anderer oder kein Installer) bleibt alles wie bisher.
   */
  async function ausPlayStore() {
    const antwort = await TagCheck?.installer?.().catch(() => null);
    return antwort?.paket === 'com.android.vending';
  }

  async function pruefeUpdate() {
    if (updateLaeuft || !appVersion) return;
    updateLaeuft = true;
    try {
      if (await ausPlayStore()) {
        $('update-hinweis').hidden = true;
        return;
      }
      await pruefeUpdateJetzt(appVersion, appBuild);
    } finally {
      updateLaeuft = false;
    }
  }

  async function pruefeUpdateJetzt(eigeneVersion, eigenerCode) {
    let stand = (await AC.speicher.get('updatePruefung').catch(() => ({}))).updatePruefung;
    const alter = Date.now() - (stand?.zeit ?? 0);
    if (!stand || !(alter >= 0 && alter < UPDATE_ABSTAND_MS)) {
      try {
        const antwort = await AC.netz.holen(AC.netz.UPDATE_URL, { art: 'json', timeoutMs: 10000 });
        const d = antwort.ok && antwort.daten && typeof antwort.daten === 'object' ? antwort.daten : null;
        if (!d || !/^\d+\.\d+\.\d+$/.test(d.versionName ?? '') || !Number.isInteger(d.versionCode)) throw new Error(`Versionsdatei ungültig (HTTP ${antwort.status})`);
        stand = {
          zeit: Date.now(), versionName: d.versionName, versionCode: d.versionCode,
          download: downloadZiel(d),
        };
        await AC.speicher.set({ updatePruefung: stand }).catch(() => {});
      } catch (fehler) {
        console.warn('[TagCheck] Update-Prüfung:', fehler?.message ?? fehler);
        if (!stand?.versionName) return;
      }
    }
    if (typeof stand.versionName !== 'string' || !/^\d+\.\d+\.\d+$/.test(stand.versionName) || !Number.isInteger(stand.versionCode)) return;
    const neuer = Number.isInteger(eigenerCode) ? stand.versionCode > eigenerCode : istNeuer(stand.versionName, eigeneVersion);
    if (!neuer || !istNeuer(stand.versionName, eigeneVersion)) return;
    updateVersion = stand.versionName;
    $('update-link').setAttribute('href', downloadZiel(stand));
    $('update-text').textContent = t('updateVerfuegbar', stand.versionName);
    $('update-hinweis').hidden = false;
  }
  let updateVersion = null;
  let appBuild = null;
  // Android hält die App oft im Hintergrund: beim Zurückkehren erneut nachsehen
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') pruefeUpdate();
  });

  async function start() {
    AC.i18nQuelle = {
      sprache: async () => (await AC.speicher.get('sprache')).sprache,
      url: (ziel) => `_locales/${ziel}/messages.json`,
    };
    // Darstellung vor allem anderen, damit nichts hell aufblitzt
    darstellung = AC.darstellung.gueltig((await AC.speicher.get('darstellung').catch(() => ({}))).darstellung);
    AC.darstellung.wendeAn(darstellung);
    const [info, gemerkt] = await Promise.all([
      App ? App.getInfo().catch(() => null) : null,
      AC.speicher.get(['einfuehrungGesehen', 'neuGesehen', 'vergleichTeilen', 'teilen']).catch(() => ({})),
      AC.i18n.laden(),
      verlauf.lade(),
    ]);
    const version = info?.version ?? '0.0.0';
    // Gespeicherte Such- und Prüfergebnisse gelten nur für dieselbe App-Version
    dienst = AC.dienst.erzeuge({ speicher: AC.speicher, holen: AC.netz.holen, stand: `app-${version}`, client: 'android', version });
    AC.ideen.erzeuge($('ideen'), daten => dienst.sendeIdee(daten));
    appVersion = version;
    uebersetze();
    zeige('start');
    if (!gemerkt?.einfuehrungGesehen) zeigeEinfuehrung(true);
    pruefeNeuigkeiten(AC.appFassung?.version || version, gemerkt ?? {});
    vergleichOffen = AC.einstellungen.vergleichOffen(gemerkt ?? {});
    bieteVergleichAn();
    appBuild = Number.parseInt(info?.build, 10) || null;
    pruefeUpdate();
    importChat?.start();

    // Zurück-Taste von Android: erst zur vorigen Ansicht, auf der Startseite App schließen
    App?.addListener('backButton', () => {
      if (!zurueck()) App.exitApp();
    });
    // "Teilen → TagCheck": Text beim Start und während die App läuft
    if (TagCheck) {
      TagCheck.addListener('geteilt', (ereignis) => empfange(ereignis?.text));
      const geteilt = await TagCheck.geteilterText().catch(() => null);
      if (geteilt?.text) empfange(geteilt.text);
    }
  }

  start();
})();
