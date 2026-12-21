/** Freiwilliges Teilen. Nur Score, Stufe und bekannte Kurztexte verlassen die Ansicht. */
(() => {
  'use strict';
  const AC = globalThis.AnzeigenCheck;
  const t = (id, wert) => AC.i18n.t(id, wert);
  const AMPEL = new Map([['gruen', 'ampelGruen'], ['gelb', 'ampelGelb'], ['rot', 'ampelRot']]);

  // Die angezeigten Langtexte enthalten z. B. Zitate, Namen, Links und Anzeigen-IDs.
  // Deshalb nie grund.text übernehmen, auch nicht als Rückfall bei neuen Regeln.
  const REGELN = new Map([
    ['konto-sehr-neu', 'teilenSehrNeu'],
    ['konto-neu', 'teilenNeu'],
    ['keine-abzeichen', 'keineAbzeichen'],
    ['schlechte-bewertung', 'schlechteBewertung'],
    ['kontakt-im-text', 'teilenKontakt'],
    ['vorkasse', 'teilenVorkasse'],
    ['zeitdruck', 'teilenZeitdruck'],
    ['mitleid', 'teilenMitleid'],
    ['link-im-text', 'teilenLink'],
    ['uebersetzung', 'teilenUebersetzung'],
    ['schreibweise', 'schreibweise'],
    ['freunde-familie', 'teilenFreunde'],
    ['formulierungen', 'teilenFormulierung'],
    ['abhol-versand-muster', 'teilenAbholung'],
    ['abhol-versand-zeitdruck', 'teilenZeitdruck'],
    ['ein-foto', 'einFoto'],
    ['nur-herstellerfoto', 'teilenProduktfoto'],
    ['allgemeiner-name', 'teilenName'],
    ['viele-anzeigen-privat', 'teilenPrivat'],
    ['preis-auffaellig', 'teilenPreis'],
    ['preis-guenstig-abholung', 'preisGuenstigAbholung'],
    ['preis-unsicher', 'preisUnsicher'],
    ['preis-nur-neuware', 'preisNurNeuware'],
    ['gehacktes-konto', 'teilenKonto'],
    ['gewerblich-impressum', 'gewerblichImpressum'],
    ['etablierter-verkaeufer', 'teilenEtabliert'],
    ['abholung-sicher-bezahlen', 'abholungSicherBezahlen'],
    ['lange-online', 'teilenLange'],
    ['preis-gesenkt', 'teilenGesenkterPreis'],
    ['viele-eigene-fotos', 'teilenFotos'],
    ['deckel-kombi', 'teilenKombi'],
    ['deckel-preis-extrem', 'teilenExtrem'],
    ['deckel-jung-teuer', 'teilenJungTeuer'],
    ['preis-wiederverkaeufer', 'teilenSchutz'],
    ['deckel-neuware-altes-konto', 'teilenNeuwareAlt'],
    ['deckel-freunde-familie', 'teilenFreunde'],
    ['verkaeufer-ploetzlich', 'verkaeuferPloetzlich'],
    ['verkaeufer-neuware', 'teilenNeuware'],
    ['neues-konto-geraete', 'teilenGeraete'],
    ['foto-fremder-verkaeufer', 'teilenFremdesFoto'],
    ['foto-original', 'teilenNeueresFoto'],
    ['herstellerfoto', 'herstellerfoto'],
    ['text-fremder-verkaeufer', 'teilenFremderText'],
    ['textbaustein', 'teilenTextbaustein'],
    ['foto-gleicher-verkaeufer', 'teilenEigenesFoto'],
    ['text-gleicher-verkaeufer', 'teilenEigenerText'],
  ]);

  function zusammenfassung(kopf, schluessel) {
    const auswahl = [...new Set(schluessel.filter(Boolean))].slice(0, 3);
    return [kopf, ...auswahl.map((id) => '• ' + t(id)), '', 'https://tagcheck.info/', t('teilenHinweis')].join('\n');
  }

  // Für Teilen und lokale Wiederanzeige nur freigegebene Übersetzungsschlüssel.
  const KURZTEXTE = new Set(REGELN.values());
  const istKurztext = (id) => KURZTEXTE.has(id);
  function grundSchluessel(gruende) {
    // Gleiche Priorität wie im Panel: höchste Risikopunkte zuerst, dann Hinweise
    // und Entlastungen. Nur auf der gefilterten Kopie sortieren.
    const rang = (g) => g.punkte > 0 ? 0 : g.punkte === 0 ? 1 : 2;
    const auswahl = gruende.filter((g) => REGELN.has(g?.id) && Number.isFinite(g.punkte))
      .sort((a, b) => rang(a) - rang(b) || b.punkte - a.punkte);
    return [...new Set(auswahl.map((g) => REGELN.get(g.id)))].slice(0, 3);
  }

  function anzeige(ergebnis) {
    const { vertrauen, ampel, gruende } = ergebnis ?? {};
    if (!Number.isInteger(vertrauen) || vertrauen < 0 || vertrauen > 100 || !AMPEL.has(ampel) || !Array.isArray(gruende)) return '';
    const kopf = 'TagCheck – ' + t('teilenScore', vertrauen) + ' · ' + t(AMPEL.get(ampel));
    return zusammenfassung(kopf, grundSchluessel(gruende));
  }

  const CHAT_STUFEN = new Set(['Neutral', 'Vorsicht', 'Hoch']);
  const CHAT_SIGNALE = new Set(['Phishing', 'Daten', 'Freigabe', 'Kurier', 'Rueckzahlung', 'Zahlungslink',
    'Beleg', 'Freunde', 'Vorkasse', 'Bank', 'Schutz', 'Druck', 'Kontakt', 'Kurzlink']);

  function chatSignale(gruende) {
    return [...CHAT_SIGNALE].filter(id => gruende.includes(id))
      .map(id => id === 'Freunde' ? 'teilenFreunde' : 'teilenChat' + id);
  }

  function chat(ergebnis) {
    const { stufe, gruende } = ergebnis ?? {};
    if (!CHAT_STUFEN.has(stufe) || !Array.isArray(gruende)) return '';
    // Bei mehreren Warnungen konkrete Gefahren vor allgemeineren Hinweisen nennen.
    return zusammenfassung('Chat – ' + t(AC.chatpruefung.ergebnisTitel(ergebnis)), chatSignale(gruende));
  }

  /** Erst beim Klick formatieren. Bei gesperrter Zwischenablage nur den sicheren Klartext anbieten. */
  function aktion(erstelleText, nativ, imSeitenpanel = false) {
    const bereich = document.createElement('div');
    bereich.className = 'teilaktion';
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = 'zweit';
    knopf.dataset.i18n = nativ ? 'teilenTeilen' : 'teilenKopieren';
    knopf.textContent = t(knopf.dataset.i18n);
    const status = document.createElement('div');
    status.setAttribute('role', 'status');
    bereich.append(knopf, status);

    knopf.addEventListener('click', async (ereignis) => {
      // Die offene Webseite darf keine Kopie über einen simulierten Klick auslösen.
      if (imSeitenpanel && !ereignis.isTrusted) return;
      const text = erstelleText();
      if (!text) {
        status.textContent = t('teilenFehler');
        return;
      }
      knopf.disabled = true;
      status.replaceChildren();
      try {
        if (nativ) {
          // Der Dialog bestätigt keine Zustellung. Ein Abbruch kopiert nichts.
          await nativ(text);
        } else {
          await navigator.clipboard.writeText(text);
          status.textContent = t('teilenKopiert');
        }
      } catch {
        if (!bereich.isConnected) return;
        const label = document.createElement('label');
        label.textContent = t('teilenManuell');
        const feld = document.createElement('textarea');
        feld.readOnly = true;
        feld.spellcheck = false;
        feld.rows = 6;
        feld.value = text;
        label.append(feld);
        status.append(label);
        feld.focus();
        feld.select();
      } finally {
        knopf.disabled = false;
      }
    });
    return bereich;
  }

  AC.teilen = { anzeige, chat, chatSignale, aktion, grundSchluessel, istKurztext };
})();
