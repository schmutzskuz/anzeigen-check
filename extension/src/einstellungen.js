/** Einstellungen der Erweiterung, gemeinsam genutzt von Service Worker und Optionsseite. */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});
  const api = globalThis.browser ?? globalThis.chrome;

  const STANDARD = Object.freeze({
    backendUrl: 'https://api.tagcheck.info', // leer = kein Datenbank-Abgleich
    vergleichTeilen: false, // Nur eine neue ausdrückliche Auswahl gilt.
    anzeigenFreigabe: null,
    autoSuche: true, // bei Warnsignalen von selbst nach ähnlichen Anzeigen suchen
    sprache: 'auto', // 'auto' (Browsersprache), 'en' oder 'de'
    darstellung: 'system', // 'system' (wie Browser/Betriebssystem), 'hell' oder 'dunkel'
  });
  // Frühere Standardadresse (bis 1.0.3): gespeicherte Werte zeigen auf denselben Server, sie werden
  // beim Laden auf die neue Adresse umgestellt
  const FRUEHERER_STANDARD = 'https://check.qrwa.de';

  /**
   * "https://example.de/api.php/" → "https://example.de"
   * @returns {string|null} '' = abgeschaltet, null = ungültig (nur https, http nur lokal)
   */
  function normalisiereUrl(eingabe) {
    const text = String(eingabe ?? '').trim();
    if (!text) return '';
    try {
      const url = new URL(text);
      const lokal = ['localhost', '127.0.0.1'].includes(url.hostname);
      if (url.protocol !== 'https:' && !(url.protocol === 'http:' && lokal)) return null;
      return url.origin + url.pathname.replace(/\/api\.php\/*$/i, '').replace(/\/+$/, '');
    } catch {
      return null;
    }
  }

  async function lade() {
    const gespeichert = await api.storage.local.get([...Object.keys(STANDARD), 'teilen']);
    const werte = { ...STANDARD, ...gespeichert };
    werte.vergleichOffen = typeof gespeichert.vergleichTeilen !== 'boolean' && gespeichert.teilen !== false;
    werte.teilen = werte.vergleichTeilen === true;
    if (normalisiereUrl(werte.backendUrl) === FRUEHERER_STANDARD) werte.backendUrl = STANDARD.backendUrl;
    // Store-Fassung: Server-Adresse fest eingebaut (gespeicherte Werte zählen nicht)
    if (AC.ausgabe?.store && AC.ausgabe.backendUrl) werte.backendUrl = AC.ausgabe.backendUrl;
    return werte;
  }

  const speichere = (werte) => api.storage.local.set(werte);

  AC.einstellungen = { STANDARD, normalisiereUrl, lade, speichere };
})();
