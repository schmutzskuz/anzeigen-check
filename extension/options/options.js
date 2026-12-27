/** Einstellungsseite: Sprache, Server-Adresse, Datenteilung, automatische Suche, Verbindungstest. */
(() => {
  'use strict';
  const { einstellungen, i18n, darstellung } = globalThis.AnzeigenCheck;
  const api = globalThis.browser ?? globalThis.chrome;
  const t = (schluessel, werte) => i18n.t(schluessel, werte);
  const element = (id) => document.getElementById(id);
  const BILD_RECHT = { origins: ['https://www.kleinanzeigen.de/*', 'https://img.kleinanzeigen.de/*'] };
  const TIMEOUT_MS = 15000;

  // Kennung so, wie der Browser sie als "Origin" an den Server schickt
  const eigeneOrigin = api.runtime.getURL('').replace(/\/$/, '');
  const firefox = eigeneOrigin.startsWith('moz-extension:');
  let test;
  async function aktualisiereFreigabe() {
    const werte = await einstellungen.lade();
    const aktiv = firefox || werte.anzeigenFreigabe === true;
    element('freigabe').hidden = firefox;
    element('erlauben').hidden = aktiv;
    element('ablehnen').hidden = !firefox && werte.anzeigenFreigabe === false;
    element('ablehnen').dataset.i18n = aktiv ? 'anzeigenWiderruf' : 'anzeigenAblehnen';
    element('entscheidung').dataset.i18n = aktiv ? 'anzeigenAktiv' :
      werte.anzeigenFreigabe === false ? 'anzeigenPausiert' : 'anzeigenOffen';
    for (const id of ['ablehnen', 'entscheidung']) element(id).textContent = t(element(id).dataset.i18n);
    element('vergleich').hidden = !aktiv;
    const meldung = element('vergleich-status');
    meldung.dataset.i18n = werte.teilen ? 'vergleichAn' : 'vergleichAus';
    meldung.textContent = t(meldung.dataset.i18n);
    element('vergleich-nein').dataset.i18n = werte.teilen ? 'vergleichStop' : 'vergleichNein';
    element('vergleich-nein').textContent = t(element('vergleich-nein').dataset.i18n);
    element('vergleich-ja').disabled = werte.teilen;
    element('testen').disabled = !aktiv;
    if (!aktiv) test?.abort();
  }

  async function entscheide(ja) {
    try {
      const bisher = await einstellungen.lade();
      await einstellungen.speichere(!ja && bisher.teilen
        ? { anzeigenFreigabe: false, vergleichTeilen: false } : { anzeigenFreigabe: ja });
      await aktualisiereFreigabe();
      if (ja && bisher.vergleichOffen) element('vergleich-titel').focus();
    } catch {
      element('entscheidung').textContent = t('freigabeFehler');
    }
  }

  async function vergleich(ja) {
    element('vergleich-ja').disabled = element('vergleich-nein').disabled = true;
    try {
      if (ja && !firefox && (await einstellungen.lade()).anzeigenFreigabe !== true) throw Error();
      try {
        await einstellungen.speichere({ vergleichTeilen: ja });
      } catch (fehler) {
        if (!ja) await api.storage.local.remove('vergleichTeilen');
        throw fehler;
      }
      await aktualisiereFreigabe();
    } catch {
      await aktualisiereFreigabe().catch(() => {});
      element('vergleich-status').textContent = t('freigabeFehler');
    } finally {
      element('vergleich-nein').disabled = false;
    }
  }

  function status(text, art = '') {
    element('status').textContent = text;
    element('status').className = art;
  }

  /** Liest die eingegebene Adresse; meldet ungültige Eingaben und liefert dann null. */
  function eingegebeneUrl() {
    const url = einstellungen.normalisiereUrl(element('backend').value);
    if (url === null) status(t('urlUngueltig'), 'schlecht');
    return url;
  }

  async function speichern(ereignis) {
    ereignis.preventDefault();
    const backendUrl = eingegebeneUrl();
    if (backendUrl === null) return;
    await einstellungen.speichere({
      backendUrl,
      autoSuche: element('autosuche').checked,
      sprache: element('sprache').value,
      darstellung: darstellung.gueltig(element('darstellung').value),
    });
    element('backend').value = backendUrl;
    status(t('gespeichert'), 'gut');
  }

  /** Die Sprache gilt sofort, auch in geöffneten Anzeigen. */
  async function spracheWechseln() {
    const sprache = element('sprache').value;
    await einstellungen.speichere({ sprache });
    await i18n.laden(sprache);
    i18n.uebersetzeSeite();
    status('');
  }

  /** Die Darstellung gilt sofort: hier, im Popup und in geöffneten Anzeigen. */
  async function darstellungWechseln() {
    const wert = darstellung.gueltig(element('darstellung').value);
    await einstellungen.speichere({ darstellung: wert });
    darstellung.wendeAn(wert);
    status(t('gespeichert'), 'gut');
  }

  async function holeJson(url, optionen) {
    if (!await api.runtime.sendMessage({ typ: 'ac:freigabe' })) throw new Error(t('anzeigenPausiert'));
    const antwort = await fetch(url, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.any([test.signal, AbortSignal.timeout(TIMEOUT_MS)]), ...optionen });
    const json = await antwort.json().catch(() => null);
    // Antworten des Servers nur als kurzer Text (ohne Steuerzeichen), nie als HTML
    const kurz = (wert) => (typeof wert === 'string' ? wert.replace(/[\p{C}]/gu, ' ').trim().slice(0, 200) : '');
    if (!antwort.ok || json?.ok !== true) throw new Error(kurz(json?.error) || `HTTP ${antwort.status}`);
    return { ...json, version: /^[\w.+-]{1,20}$/.test(json.version ?? '') ? json.version : '?' };
  }

  async function testen() {
    const url = eingegebeneUrl();
    if (url === null) return;
    if (!url) {
      status(t('keineAdresse'), 'schlecht');
      return;
    }
    element('testen').disabled = true;
    test = new AbortController();
    status(t('testeVerbindung'));
    try {
      const health = await holeJson(`${url}/api.php?action=health`);
      // Die Probeanfrage teilt keine Anzeige. Serverseitige Abrufzähler gelten weiterhin.
      await holeJson(`${url}/api.php?action=check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: 'kleinanzeigen', adId: '100000', sellerHash: '0'.repeat(64),
          titleHash: null, descHash: null, priceCents: null, category: null, plz2: null,
          imageHashes: [], share: false,
        }),
      });
      status(t('verbindungOk', health.version), 'gut');
    } catch (fehler) {
      status(fehler instanceof TypeError || fehler.name === 'TimeoutError'
        ? t('keineVerbindung', eigeneOrigin)
        : t('serverMeldet', fehler.message), 'schlecht');
    } finally {
      element('testen').disabled = element('vergleich').hidden;
    }
  }

  async function leeren() {
    const zahl = await api.runtime.sendMessage({ typ: 'ac:cache-leeren' }).catch(() => null);
    if (Number.isInteger(zahl)) status(t('cacheGeleert', zahl), 'gut');
    else status(t('freigabeFehler'), 'schlecht');
  }

  async function pruefeBildRecht() {
    element('bildrecht').hidden = await api.permissions.contains(BILD_RECHT);
  }

  async function feedbackRechte() {
    if (!eigeneOrigin.startsWith('moz-extension:')) return;
    const bereich = element('feedback-rechte');
    const felder = [...bereich.querySelectorAll('input')];
    const hinweis = element('feedback-status');
    async function aktualisiere() {
      const rechte = await api.permissions.getAll().catch(() => null);
      const typen = rechte?.data_collection;
      for (const feld of felder) {
        feld.checked = typen?.includes(feld.id) ?? false;
        feld.disabled = !typen;
      }
      if (!typen) hinweis.textContent = t('feedbackRechteFehler');
    }
    for (const feld of felder) {
      feld.addEventListener('change', async () => {
        const anfrage = { data_collection: [feld.id] };
        hinweis.textContent = '';
        feld.disabled = true;
        try {
          if (feld.checked) await api.permissions.request(anfrage);
          else await api.permissions.remove(anfrage);
        } catch {
          hinweis.textContent = t('feedbackRechteFehler');
        }
        await aktualisiere();
      });
    }
    await aktualisiere();
    bereich.hidden = false;
    window.addEventListener('focus', aktualisiere);
  }

  async function start() {
    const werte = await einstellungen.lade();
    darstellung.wendeAn(werte.darstellung);
    darstellung.beobachteSystem(() => darstellung.wendeAn(element('darstellung').value));
    await i18n.laden(werte.sprache);
    i18n.uebersetzeSeite();

    element('origin').textContent = eigeneOrigin;
    const { ausgabe } = globalThis.AnzeigenCheck;
    element('datenschutz').href = ausgabe.datenschutzUrl;
    element('mehr-datenschutz').href = ausgabe.datenschutzUrl;
    element('vergleich-datenschutz').href = ausgabe.datenschutzUrl;
    element('vergleich-ja').addEventListener('click', () => vergleich(true));
    element('vergleich-nein').addEventListener('click', () => vergleich(false));
    element('erlauben').addEventListener('click', () => entscheide(true));
    element('ablehnen').addEventListener('click', () => entscheide(false));
    api.storage.onChanged.addListener((felder, art) => {
      if (art === 'local' && ('anzeigenFreigabe' in felder || 'vergleichTeilen' in felder)) aktualisiereFreigabe();
    });
    // Store-Fassung: Server fest eingebaut, keine Kennung nötig (sie steht beim Server)
    if (ausgabe.store) {
      element('backend').readOnly = true;
      element('backendhilfe').dataset.i18n = 'backendFest';
      element('backendhilfe').textContent = t('backendFest');
      element('kennung').hidden = true;
    }
    element('formular').noValidate = true;
    element('formular').addEventListener('submit', speichern);
    element('sprache').addEventListener('change', spracheWechseln);
    element('darstellung').addEventListener('change', darstellungWechseln);
    element('testen').addEventListener('click', testen);
    element('leeren').addEventListener('click', leeren);
    element('kopieren').addEventListener('click', async () => {
      await navigator.clipboard.writeText(eigeneOrigin);
      status(t('kennungKopiert'), 'gut');
    });
    element('bildrecht-erlauben').addEventListener('click', async () => {
      await api.permissions.request(BILD_RECHT);
      await pruefeBildRecht();
    });

    element('sprache').value = i18n.SPRACHEN.includes(werte.sprache) ? werte.sprache : 'auto';
    element('darstellung').value = darstellung.gueltig(werte.darstellung);
    element('backend').value = werte.backendUrl;
    await aktualisiereFreigabe();
    element('autosuche').checked = werte.autoSuche !== false;
    await pruefeBildRecht();
    await feedbackRechte();
  }

  start();
})();
