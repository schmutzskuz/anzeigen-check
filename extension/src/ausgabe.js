/**
 * Welche Fassung der Erweiterung das ist. Im Ordner extension/ die Entwicklerfassung (Server-Adresse
 * in den Einstellungen änderbar, Kennung sichtbar). build.mjs ersetzt diese Datei in der
 * Store-Fassung (dist/store/…) durch eine mit store: true und fest eingebauter Server-Adresse.
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});
  AC.ausgabe = Object.freeze({
    store: false,
    // Fest eingebaute Server-Adresse (nur Store-Fassung); null = aus den Einstellungen
    backendUrl: null,
    datenschutzUrl: 'https://check.qrwa.de/datenschutz.html',
  });
})();
