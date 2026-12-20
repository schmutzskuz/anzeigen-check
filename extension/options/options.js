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
      teilen: element('teilen').checked,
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
    const antwort = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(TIMEOUT_MS), ...optionen });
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
    status(t('testeVerbindung'));
    try {
      const health = await holeJson(`${url}/api.php?action=health`);
      // Probeanfrage, die nichts speichert: prüft auch den Weg, den die Anzeigenprüfung nimmt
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
      element('testen').disabled = false;
    }
  }

  async function leeren() {
    const alles = await api.storage.local.get(null);
    const eintraege = Object.keys(alles).filter((k) => /^(check|suche|autosuche|verkaeufer|autoverkaeufer|saetze|anfrage):/.test(k));
    await api.storage.local.remove(eintraege);
    status(t('cacheGeleert', eintraege.length), 'gut');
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
    element('teilen').checked = werte.teilen !== false;
    element('autosuche').checked = werte.autoSuche !== false;
    await pruefeBildRecht();
    await feedbackRechte();
  }

  start();
})();
