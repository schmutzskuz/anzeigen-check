/**
 * Hintergrundskript (Chrome: Service Worker, Firefox: Event-Page).
 * Die eigentliche Arbeit – Fotos laden, Hashes bilden, Backend fragen, auf Kleinanzeigen suchen,
 * weitere Anzeigen des Verkäufers abrufen – macht der gemeinsame Dienst in core/dienst.js
 * (dieselbe Datei nutzt die App). Hier stehen nur die Anbindung an den Browser:
 * Abrufe per fetch (Kleinanzeigen mit den Cookies des Nutzers), Sitzungsspeicher,
 * das Status-Icon in der Werkzeugleiste und die Prüfung der Absender.
 */
'use strict';

// Chrome lädt nur diese Datei. Für Firefox trägt build.mjs die hier genannten Dateien
// als background.scripts ins Manifest ein – neue Abhängigkeiten also nur hier ergänzen.
if (typeof importScripts === 'function') {
  importScripts('ausgabe.js', '../core/selectors.js', '../core/parser.js', 'einstellungen.js', 'sitzung.js', '../core/hash-image.js',
    '../core/hash-text.js', '../core/suche.js', '../core/verkaeufer.js', '../core/dienst.js');
}

(() => {
  const AC = globalThis.AnzeigenCheck;
  const api = globalThis.browser ?? globalThis.chrome;
  const firefox = api.runtime.getURL('').startsWith('moz-extension:');
  const optionen = api.runtime.getURL('options/options.html');
  async function erlaubt() {
    await AC.sitzung.bereit();
    return firefox || (await api.storage.local.get('anzeigenFreigabe')).anzeigenFreigabe === true;
  }

  /**
   * Abruf für den Dienst. Text und Bild werden nur bei Erfolg gelesen, JSON immer
   * (der Server schickt auch bei Fehlern { ok: false, error }).
   */
  async function holen(signal, url, { methode = 'GET', json, art = 'text', cookies = false, timeoutMs }) {
    // Auch nach Wartezeiten in der Abrufschlange die aktuelle Entscheidung prüfen.
    if (!await erlaubt() || (json?.share && !(await AC.einstellungen.lade()).teilen)) throw Error('Freigabe fehlt');
    signal.throwIfAborted();
    const antwort = await fetch(url, {
      method: methode,
      ...(json !== undefined ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(json) } : {}),
      // Kleinanzeigen im Browser des Nutzers mit seinen Cookies, Backend und Bilder ohne
      credentials: cookies ? 'include' : 'omit',
      cache: 'no-store',
      signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
    });
    let daten = null;
    if (art === 'json') daten = await antwort.json().catch(() => null);
    else if (antwort.ok) daten = art === 'blob' ? await antwort.blob() : await antwort.text();
    return { ok: antwort.ok, status: antwort.status, daten };
  }

  let lauf = new AbortController();
  function neuerDienst(signal) {
    return AC.dienst.erzeuge({
      speicher: AC.sitzung.speicher(signal),
      holen: (url, opts) => holen(signal, url, opts),
      stand: api.runtime.getManifest().version,
      // Für Rückmeldungen: Firefox erkennt man an der Adresse der Erweiterung, Edge zählt als Chrome
      client: firefox ? 'firefox' : 'chrome',
      version: api.runtime.getManifest().version,
    });
  }
  let dienst = neuerDienst(lauf.signal);
  AC.sitzung.bereit().catch(() => {}); // beim nächsten Auftrag erneut versuchen
  api.storage.onChanged.addListener((aenderung, bereich) => {
    if (bereich !== 'local' || !['anzeigenFreigabe', 'vergleichTeilen'].some(k =>
      k in aenderung && (aenderung[k].oldValue === true) !== (aenderung[k].newValue === true))) return;
    lauf.abort();
    lauf = new AbortController();
    dienst = neuerDienst(lauf.signal);
    AC.sitzung.leeren().catch(() => {});
  });

  /* ---------- Nach einem Update: einmaliger Hinweis "Neu in Version X" im Panel ---------- */

  // Nicht bei der Erstinstallation; das Content Script zeigt den Hinweis, bis er angesehen oder
  // weggeklickt wurde (dann löscht es den Eintrag)
  api.runtime.onInstalled.addListener(({ reason, previousVersion }) => {
    const version = api.runtime.getManifest().version;
    if (reason === 'update' && previousVersion !== version) api.storage.local.set({ neuHinweis: version }).catch(() => {});
    if (reason === 'install' || (reason === 'update' && previousVersion !== version)) {
      AC.einstellungen.lade().then(w => {
        const pruefungOffen = !firefox && typeof w.anzeigenFreigabe !== 'boolean';
        if (pruefungOffen || ((firefox || w.anzeigenFreigabe === true) && w.vergleichOffen)) {
          return api.runtime.openOptionsPage();
        }
      }).catch(() => {});
    }
  });

  /* ---------- Symbol in der Werkzeugleiste ---------- */

  const STATUS_ICONS = ['gruen', 'gelb', 'rot', 'neutral'];
  const iconPfade = (status) => Object.fromEntries([16, 32, 48, 128].map((g) => [g, `/icons/${status}-${g}.png`]));

  function setzeStatusIcon(tabId, status) {
    const sicher = STATUS_ICONS.includes(status) ? status : 'neutral';
    api.action.setIcon({ tabId, path: iconPfade(sicher) }).catch(() => {});
  }

  // Bei jedem Seitenaufruf zurück auf neutral; auf Kleinanzeigen setzt das Content Script den Status
  api.tabs.onUpdated.addListener((tabId, aenderung) => {
    if (aenderung.status === 'loading') setzeStatusIcon(tabId, 'neutral');
  });

  /**
   * Nur eigene Content Scripts auf Kleinanzeigen und eigene Seiten (Popup, Einstellungen) dürfen
   * Aufträge schicken. Webseiten erreichen den Background ohnehin nicht (kein externally_connectable).
   */
  function absenderErlaubt(absender) {
    if (absender?.id !== api.runtime.id) return false;
    const url = typeof absender.url === 'string' ? absender.url : '';
    return url.startsWith('https://www.kleinanzeigen.de/') || url.startsWith(api.runtime.getURL(''));
  }

  // Nur Firefox nutzt die optionale Dateneinwilligung. Den aktuellen Stand unmittelbar
  // vor jeder freiwilligen Meldung prüfen, auch nach Entzug in der Add-on-Verwaltung.
  async function rueckmeldung(nachricht, dienst) {
    const idee = nachricht.typ === 'ac:idee';
    if (api.runtime.getURL('').startsWith('moz-extension:')) {
      let erlaubt;
      try {
        erlaubt = (await api.permissions.getAll()).data_collection;
      } catch {
        // Ohne überprüfbare Einwilligung keine freiwilligen Daten übertragen.
      }
      if (!idee && !erlaubt?.includes('technicalAndInteraction')) {
        return { ok: false, fehler: { schluessel: 'feedbackTechnikFehlt' } };
      }
      if ((idee || nachricht.meldung?.comment) && !erlaubt?.includes('personalCommunications')) {
        return { ok: false, fehler: { schluessel: 'feedbackTextFehlt' } };
      }
    }
    return idee ? dienst.sendeIdee(nachricht.daten) : dienst.bearbeite(nachricht);
  }

  // Einmalige Übergabe im Arbeitsspeicher. Erst die Ziel-ID reservieren, dann
  // navigieren. Der Hintergrund führt das auch nach Schließen des Popups zu Ende.
  const uebergaben = new Map();
  function entnehme(id) {
    const eintrag = uebergaben.get(id);
    if (!eintrag) return null;
    uebergaben.delete(id);
    clearTimeout(eintrag.timer);
    return Date.now() < eintrag.frist ? eintrag.befund : null;
  }
  api.tabs.onRemoved.addListener(entnehme);
  const ziel = api.runtime.getURL('chat/chat.html');
  async function oeffneDetails(befund) {
    const { id } = await api.tabs.create({ active: false, url: 'about:blank' });
    if (!Number.isInteger(id)) return false;
    uebergaben.set(id, { befund, frist: Date.now() + 15000, timer: setTimeout(entnehme, 15000, id) });
    try {
      await api.tabs.update(id, { url: ziel + '#details', active: true });
      return true;
    } catch {
      entnehme(id);
      return false;
    }
  }

  api.runtime.onMessage.addListener((nachricht, absender, antworte) => {
    if (!absenderErlaubt(absender) || !nachricht || typeof nachricht !== 'object') return false;
    if (nachricht.typ === 'ac:chat-details') {
      if (absender.url !== api.runtime.getURL('popup/popup.html')) return false;
      oeffneDetails(nachricht.befund).then(antworte, () => antworte(false));
      return true;
    }
    if (nachricht.typ === 'ac:chat-abholen') {
      if (absender.url !== ziel + '#details' && absender.url !== ziel) return false;
      antworte(entnehme(absender.tab?.id));
      return false;
    }
    if (nachricht.typ === 'ac:cache-leeren' && absender.url === optionen) {
      AC.sitzung.leeren().then(antworte, () => antworte(null));
      return true;
    }
    if (nachricht.typ === 'ac:freigabe') {
      erlaubt().then(antworte, () => antworte(false));
      return true;
    }
    if (nachricht.typ === 'ac:idee' && absender.url !== api.runtime.getURL('popup/popup.html')) return false;
    if (nachricht.typ !== 'ac:status-icon' && nachricht.typ !== 'ac:einstellungen') {
      const aktuell = dienst;
      erlaubt().then(ok => {
        if (!ok || dienst !== aktuell) return { ok: false };
        return nachricht.typ === 'ac:idee' || nachricht.typ === 'ac:melden'
          ? rueckmeldung(nachricht, aktuell) : aktuell.bearbeite(nachricht);
      }).then(wert => antworte(aktuell === dienst ? wert : { ok: false }), () => antworte({ ok: false }));
      return true;
    }
    // Status-Icon in der Werkzeugleiste, nur für den Tab, aus dem die Meldung kommt
    if (nachricht?.typ === 'ac:status-icon' && absender.tab?.id !== undefined) {
      setzeStatusIcon(absender.tab.id, nachricht.status);
      return false;
    }
    // Content Scripts dürfen die Einstellungsseite nicht selbst öffnen
    if (nachricht?.typ === 'ac:einstellungen') api.runtime.openOptionsPage();
    return false;
  });
})();
