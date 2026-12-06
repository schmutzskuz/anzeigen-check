/**
 * Einstellungen der App (gleiche Schnittstelle wie extension/src/einstellungen.js, damit der
 * gemeinsame Dienst sie lesen kann). Die Server-Adresse ist fest eingebaut wie in der Store-Fassung.
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});

  const SERVER = 'https://api.tagcheck.info';

  const STANDARD = Object.freeze({
    backendUrl: SERVER,
    teilen: true, // anonyme Hashes in der Datenbank speichern
    autoSuche: true, // Preisvergleich bei jeder Anzeige von selbst
    sprache: 'auto', // 'auto' (Gerätesprache), 'en' oder 'de'
    darstellung: 'system', // 'system' (wie das Handy), 'hell' oder 'dunkel'
  });

  /** Wie in der Erweiterung: '' = abgeschaltet, null = ungültig, sonst Adresse ohne /api.php. */
  function normalisiereUrl(eingabe) {
    const text = String(eingabe ?? '').trim();
    if (!text) return '';
    try {
      const url = new URL(text);
      if (url.protocol !== 'https:') return null;
      return url.origin + url.pathname.replace(/\/api\.php\/*$/i, '').replace(/\/+$/, '');
    } catch {
      return null;
    }
  }

  async function lade() {
    const gespeichert = await AC.speicher.get(['teilen', 'autoSuche', 'sprache', 'darstellung']);
    // Server-Adresse fest eingebaut (gespeicherte Werte zählen nicht)
    return { ...STANDARD, ...gespeichert, backendUrl: SERVER };
  }

  const speichere = (werte) => AC.speicher.set(werte);

  AC.einstellungen = { STANDARD, SERVER, normalisiereUrl, lade, speichere };
})();
