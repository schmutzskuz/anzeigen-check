/**
 * Mehrsprachigkeit mit eigenem Loader. Die Texte stehen wie üblich in _locales/<sprache>/messages.json,
 * geladen werden sie aber selbst, damit sich die Sprache in den Einstellungen umstellen lässt
 * (chrome.i18n folgt immer der Browsersprache).
 *
 * Einstellung "sprache": 'auto' (Browsersprache), 'en' oder 'de'. Englisch ist die Rückfallsprache.
 * Erkennungsregeln und Suchwörter bleiben deutsch, weil die Anzeigen deutsch sind.
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});
  const api = globalThis.browser ?? globalThis.chrome;

  const SPRACHEN = ['en', 'de'];
  const STANDARD = 'en';
  const FORMAT = { de: 'de-DE', en: 'en-GB' };

  let sprache = STANDARD;
  let tabelle = {};

  /** 'auto' → Browsersprache, sonst die gewählte Sprache; Unbekanntes → Englisch. */
  function ermittle(einstellung) {
    if (SPRACHEN.includes(einstellung)) return einstellung;
    const ui = String(api?.i18n?.getUILanguage?.() || globalThis.navigator?.language || STANDARD).toLowerCase();
    return SPRACHEN.find((s) => ui === s || ui.startsWith(`${s}-`)) || STANDARD;
  }

  /** Setzt eine bereits geladene Tabelle (auch für Tests ohne Browser). */
  function setze(neueSprache, messages) {
    sprache = SPRACHEN.includes(neueSprache) ? neueSprache : STANDARD;
    // Platzhalternamen sind wie bei chrome.i18n unabhängig von Groß-/Kleinschreibung
    tabelle = Object.fromEntries(Object.entries(messages || {}).map(([schluessel, eintrag]) => [schluessel, {
      message: String(eintrag.message ?? ''),
      placeholders: Object.fromEntries(Object.entries(eintrag.placeholders || {})
        .map(([name, p]) => [name.toLowerCase(), String(p.content ?? '')])),
    }]));
  }

  /**
   * Lädt die Texte zur gespeicherten (oder übergebenen) Einstellung.
   * @returns {Promise<string>} die verwendete Sprache
   */
  async function laden(einstellung) {
    // Erweiterung: chrome.storage und Dateien der Erweiterung; die App setzt AC.i18nQuelle
    const quelle = AC.i18nQuelle ?? {
      sprache: async () => (await api.storage.local.get('sprache')).sprache,
      url: (ziel) => api.runtime.getURL(`_locales/${ziel}/messages.json`),
    };
    let wahl = einstellung;
    if (wahl === undefined) {
      try {
        wahl = await quelle.sprache();
      } catch {
        wahl = 'auto';
      }
    }
    const ziel = ermittle(wahl);
    try {
      const antwort = await fetch(quelle.url(ziel));
      setze(ziel, await antwort.json());
    } catch {
      setze(ziel, {});
    }
    return ziel;
  }

  /**
   * Text zum Schlüssel; $1 … $9 werden durch die Werte ersetzt (wie chrome.i18n.getMessage).
   * Fehlt der Schlüssel in der geladenen Tabelle, hilft chrome.i18n aus, zuletzt der Schlüssel selbst.
   */
  function t(schluessel, werte = []) {
    const liste = [].concat(werte).map((w) => String(w ?? ''));
    const eintrag = tabelle[schluessel];
    if (!eintrag) return api?.i18n?.getMessage?.(schluessel, liste) || schluessel;
    const mitPlatzhaltern = eintrag.message.replace(/\$([a-z0-9_@]+)\$/gi, (ganz, name) => eintrag.placeholders[name.toLowerCase()] ?? ganz);
    return mitPlatzhaltern.replace(/\$(\$|[1-9])/g, (_, zeichen) => (zeichen === '$' ? '$' : liste[Number(zeichen) - 1] ?? ''));
  }

  /** Ersetzt Texte in HTML-Seiten: data-i18n (Inhalt), data-i18n-title, data-i18n-placeholder. */
  function uebersetzeSeite(wurzel = document) {
    wurzel.documentElement?.setAttribute('lang', sprache);
    for (const el of wurzel.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
    for (const el of wurzel.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
    for (const el of wurzel.querySelectorAll('[data-i18n-placeholder]')) el.placeholder = t(el.dataset.i18nPlaceholder);
  }

  const datum = (wert) => new Date(wert).toLocaleDateString(FORMAT[sprache], { day: '2-digit', month: '2-digit', year: 'numeric' });

  /** "2018-04-30" → 30.04.2018 bzw. 30/04/2018 */
  const isoDatum = (iso) => {
    const [jahr, monat, tag] = String(iso).split('-').map(Number);
    return datum(Date.UTC(jahr, monat - 1, tag, 12));
  };

  const euro = (cent) => (cent / 100).toLocaleString(FORMAT[sprache], {
    style: 'currency', currency: 'EUR', minimumFractionDigits: cent % 100 ? 2 : 0,
  });

  AC.i18n = {
    SPRACHEN, ermittle, setze, laden, t, uebersetzeSeite, datum, isoDatum, euro,
    get sprache() { return sprache; },
  };
})();
