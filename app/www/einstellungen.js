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
    teilen: false,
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

  // Ein altes Ja war die Voreinstellung. Nur ein ausdrückliches Nein übernehmen.
  let gesperrt = false;
  function vergleichOffen(werte) {
    return typeof werte.vergleichTeilen !== 'boolean' && werte.teilen !== false;
  }

  async function waehleVergleich(ja) {
    gesperrt = true;
    try {
      await AC.speicher.set({ vergleichTeilen: ja, teilen: false });
      gesperrt = !ja;
    } catch (fehler) {
      // Bei einem fehlgeschlagenen Widerruf auch den alten Eintrag zu entfernen versuchen.
      if (!ja) await AC.speicher.remove('vergleichTeilen');
      throw fehler;
    }
  }

  async function lade() {
    const gespeichert = await AC.speicher.get(['vergleichTeilen', 'teilen', 'autoSuche', 'sprache', 'darstellung']);
    // Server-Adresse fest eingebaut (gespeicherte Werte zählen nicht)
    return { ...STANDARD, ...gespeichert, teilen: !gesperrt && gespeichert.vergleichTeilen === true, backendUrl: SERVER };
  }

  const speichere = (werte) => AC.speicher.set(werte);

  AC.einstellungen = { STANDARD, SERVER, normalisiereUrl, lade, speichere, vergleichOffen, waehleVergleich };
})();
