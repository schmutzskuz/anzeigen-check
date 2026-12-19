// Nur in der getrennten Testfassung, vor dem Start des Dienstes.
(() => {
  'use strict';
  const AC = globalThis.AnzeigenCheck;
  const holen = AC.netz.holen;
  const laden = AC.einstellungen.lade;
  AC.einstellungen.lade = async () => ({ ...await laden(), teilen: false, backendUrl: 'https://test.invalid' });
  AC.netz.holen = async (url, optionen = {}) => {
    const { methode = 'GET', json } = optionen;
    if (methode === 'POST' && /^https:\/\/test\.invalid\/api\.php\?action=(idee|feedback)$/.test(url)) {
      // Nur den Formularablauf simulieren. Kein Transport und keine Ablage der Inhalte.
      return { ok: true, status: 200, daten: { ok: true, data: { gespeichert: true } }, url };
    }
    if (url.startsWith('https://test.invalid/api.php?')) {
      return { ok: false, status: 503, daten: { ok: false, error: AC.i18n.t('testLokal') }, url };
    }
    if (methode !== 'GET' || json !== undefined || !/^https:\/\/(www|img)\.kleinanzeigen\.de\//.test(url)) {
      throw new Error('Test: Abruf gesperrt');
    }
    return holen(url, optionen);
  };
  document.getElementById('teilen').disabled = true;
})();
