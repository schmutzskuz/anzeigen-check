/** Einstellungsseite: Server-Adresse, Datenteilung, automatische Suche, Verbindungstest. */
(() => {
  'use strict';
  const { einstellungen } = globalThis.AnzeigenCheck;
  const api = globalThis.browser ?? globalThis.chrome;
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
    if (url === null) status('Ungültige Adresse. Sie muss mit https:// beginnen.', 'schlecht');
    return url;
  }

  async function speichern(ereignis) {
    ereignis.preventDefault();
    const backendUrl = eingegebeneUrl();
    if (backendUrl === null) return;
    await einstellungen.speichere({
      backendUrl, teilen: element('teilen').checked, autoSuche: element('autosuche').checked,
    });
    element('backend').value = backendUrl;
    status('Gespeichert. Gilt für Anzeigen, die du ab jetzt öffnest oder neu lädst.', 'gut');
  }

  async function holeJson(url, optionen) {
    const antwort = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(TIMEOUT_MS), ...optionen });
    const json = await antwort.json().catch(() => null);
    if (!antwort.ok || !json?.ok) throw new Error(json?.error || `HTTP ${antwort.status}`);
    return json;
  }

  async function testen() {
    const url = eingegebeneUrl();
    if (url === null) return;
    if (!url) {
      status('Es ist keine Server-Adresse eingetragen.', 'schlecht');
      return;
    }
    element('testen').disabled = true;
    status('Teste Verbindung …');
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
      status(`Verbindung in Ordnung (Server-Version ${health.version}).`, 'gut');
    } catch (fehler) {
      status(fehler instanceof TypeError || fehler.name === 'TimeoutError'
        ? `Keine Verbindung. Prüfe die Adresse und ob ${eigeneOrigin} in der config.php unter allowed_origins steht.`
        : `Server meldet: ${fehler.message}`, 'schlecht');
    } finally {
      element('testen').disabled = false;
    }
  }

  async function leeren() {
    const alles = await api.storage.local.get(null);
    const eintraege = Object.keys(alles).filter((k) => /^(check|suche|autosuche):/.test(k));
    await api.storage.local.remove(eintraege);
    status(`Zwischenspeicher geleert (${eintraege.length} Einträge).`, 'gut');
  }

  async function pruefeBildRecht() {
    element('bildrecht').hidden = await api.permissions.contains(BILD_RECHT);
  }

  async function start() {
    element('origin').textContent = eigeneOrigin;
    element('formular').noValidate = true;
    element('formular').addEventListener('submit', speichern);
    element('testen').addEventListener('click', testen);
    element('leeren').addEventListener('click', leeren);
    element('kopieren').addEventListener('click', async () => {
      await navigator.clipboard.writeText(eigeneOrigin);
      status('Kennung kopiert.', 'gut');
    });
    element('bildrecht-erlauben').addEventListener('click', async () => {
      await api.permissions.request(BILD_RECHT);
      await pruefeBildRecht();
    });

    const werte = await einstellungen.lade();
    element('backend').value = werte.backendUrl;
    element('teilen').checked = werte.teilen !== false;
    element('autosuche').checked = werte.autoSuche !== false;
    await pruefeBildRecht();
  }

  start();
})();
