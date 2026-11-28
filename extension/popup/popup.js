/** Kurzanzeige: fragt das Content Script im aktiven Tab nach dem Ergebnis. */
(() => {
  'use strict';
  const api = globalThis.browser ?? globalThis.chrome;
  const element = (id) => document.getElementById(id);
  const MAX_GRUENDE = 4;

  function meldung(text) {
    element('meldung').textContent = text;
    element('meldung').hidden = false;
    element('ergebnis').hidden = true;
  }

  function zeile(grund) {
    const li = document.createElement('li');
    li.className = grund.punkte > 0 ? 'risiko' : grund.punkte < 0 ? 'entlastung' : 'info';
    const punkte = document.createElement('span');
    punkte.className = 'punkte';
    // grund.punkte sind Risikopunkte; im Vertrauens-Score ziehen sie ab
    punkte.textContent = grund.punkte > 0 ? `−${grund.punkte}` : grund.punkte < 0 ? `+${-grund.punkte}` : 'Info';
    const text = document.createElement('span');
    text.textContent = grund.text;
    li.append(punkte, text);
    return li;
  }

  function zeige({ titel, ergebnis }) {
    element('licht').className = ergebnis.ampel;
    element('ampeltext').textContent = ergebnis.ampelText;
    element('score').textContent = `${ergebnis.vertrauen}/100`;
    element('score').title = 'Vertrauens-Score (100 = unauffällig)';
    element('titel').textContent = titel;
    element('titel').title = titel;

    const zeilen = ergebnis.gruende.slice(0, MAX_GRUENDE).map(zeile);
    const rest = ergebnis.gruende.length - zeilen.length;
    if (!ergebnis.gruende.length) zeilen.push(zeile({ punkte: 0, text: 'Keine Auffälligkeiten gefunden.' }));
    if (rest > 0) zeilen.push(zeile({ punkte: 0, text: `${rest} weitere im Panel auf der Seite.` }));
    element('gruende').replaceChildren(...zeilen);

    element('meldung').hidden = true;
    element('ergebnis').hidden = false;
  }

  async function lade() {
    try {
      const [tab] = await api.tabs.query({ active: true, currentWindow: true });
      const status = await api.tabs.sendMessage(tab.id, { typ: 'ac:status' });
      if (!status?.anzeigenId) meldung('Öffne eine Anzeige auf kleinanzeigen.de, um sie zu prüfen.');
      else if (!status.ergebnis) meldung('Die Anzeige wird noch gelesen oder konnte nicht gelesen werden.');
      else zeige(status);
    } catch {
      // Kein Content Script: andere Website oder Tab war schon vor der Installation offen
      meldung('Öffne eine Anzeige auf kleinanzeigen.de. Ist schon eine offen, lade die Seite einmal neu.');
    }
  }

  element('einstellungen').addEventListener('click', () => {
    api.runtime.openOptionsPage();
    window.close();
  });

  lade();
})();
