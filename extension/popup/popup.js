/** Kurzanzeige: fragt das Content Script im aktiven Tab nach dem Ergebnis. */
(() => {
  'use strict';
  const api = globalThis.browser ?? globalThis.chrome;
  const { i18n } = globalThis.AnzeigenCheck;
  const t = (schluessel, werte) => i18n.t(schluessel, werte);
  const element = (id) => document.getElementById(id);
  const MAX_GRUENDE = 4;
  const STATUS = { gruen: 'gruen', gelb: 'gelb', rot: 'rot' };

  function meldung(schluessel) {
    element('meldung').textContent = t(schluessel);
    element('meldung').hidden = false;
    element('ergebnis').hidden = true;
    element('urteilzeile').hidden = true;
    element('kopf').className = 'kopf';
  }

  function zeile(grund) {
    const li = document.createElement('li');
    li.className = grund.punkte > 0 ? 'risiko' : grund.punkte < 0 ? 'entlastung' : 'info';
    const text = document.createElement('span');
    text.textContent = grund.text;
    const punkte = document.createElement('span');
    punkte.className = 'punkte';
    // grund.punkte sind Risikopunkte; im Vertrauens-Score ziehen sie ab
    punkte.textContent = grund.punkte > 0 ? `−${grund.punkte}` : grund.punkte < 0 ? `+${-grund.punkte}` : t('info');
    li.append(text, punkte);
    return li;
  }

  function zeige({ titel, ergebnis }) {
    // Kopf in der Stufenfarbe wie im Panel (ohne Ergebnis neutral)
    const status = STATUS[ergebnis.ampel] || 'neutral';
    element('kopf').className = `kopf ${status}`;
    element('zahl').textContent = ergebnis.vertrauen;
    element('zahl').title = t('popupScoreTitel');
    element('ampeltext').textContent = ergebnis.ampelText;
    element('titel').textContent = titel;
    element('titel').title = titel;

    const zeilen = ergebnis.gruende.slice(0, MAX_GRUENDE).map(zeile);
    const rest = ergebnis.gruende.length - zeilen.length;
    if (!ergebnis.gruende.length) zeilen.push(zeile({ punkte: 0, text: t('keineAuffaelligkeiten') }));
    if (rest > 0) zeilen.push(zeile({ punkte: 0, text: t('popupWeitere', rest) }));
    element('gruende').replaceChildren(...zeilen);
    const { teilen } = globalThis.AnzeigenCheck;
    element('anzeige-teilen').replaceChildren(teilen.aktion(() => teilen.anzeige(ergebnis)));

    element('meldung').hidden = true;
    element('ergebnis').hidden = false;
    element('urteilzeile').hidden = false;
  }

  async function lade() {
    const { darstellung } = globalThis.AnzeigenCheck;
    const gespeichert = await api.storage.local.get('darstellung').catch(() => ({}));
    darstellung.wendeAn(gespeichert.darstellung);
    await i18n.laden();
    i18n.uebersetzeSeite();
    globalThis.AnzeigenCheck.ideen.erzeuge(element('ideen'), daten => api.runtime.sendMessage({ typ: 'ac:idee', daten }), 'feedbackIdeeHinweis');
    try {
      const [tab] = await api.tabs.query({ active: true, currentWindow: true });
      const status = await api.tabs.sendMessage(tab.id, { typ: 'ac:status' });
      if (!status?.anzeigenId) meldung('popupKeineAnzeige');
      else if (!status.ergebnis) meldung('popupWirdGelesen');
      // Das Ergebnis ist in der Sprache des Panels formuliert; beide nutzen dieselbe Einstellung
      else zeige(status);
    } catch {
      // Kein Content Script: andere Website oder Tab war schon vor der Installation offen
      meldung('popupNeuLaden');
    }
  }

  element('datenschutz').href = globalThis.AnzeigenCheck.ausgabe.datenschutzUrl;

  element('einstellungen').addEventListener('click', () => {
    api.runtime.openOptionsPage();
    window.close();
  });

  element('chat-bereich').addEventListener('click', async () => {
    // Nur der auslösende Tab kommt als Quelle infrage. Noch keine Nachrichten lesen.
    const [tab] = await api.tabs.query({ active: true, currentWindow: true }).catch(() => []);
    const url = api.runtime.getURL('chat/chat.html');
    if (!Number.isInteger(tab?.id)) return api.tabs.create({ url });
    await api.tabs.create({ url, openerTabId: tab.id }).catch(() => api.tabs.create({ url }));
  });

  lade();
})();
