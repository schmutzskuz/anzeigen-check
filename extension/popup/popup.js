/** Kurzanzeige: fragt das Content Script im aktiven Tab nach dem Ergebnis. */
(() => {
  'use strict';
  const api = globalThis.browser ?? globalThis.chrome;
  const AC = globalThis.AnzeigenCheck;
  const { i18n } = AC;
  // Einmal beim Öffnen festhalten, auch wenn während der Prüfung der aktive Tab wechselt.
  const quelle = api.tabs.query({ active: true, currentWindow: true }).then(([tab]) => tab?.id).catch(() => undefined);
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
    AC.chatdiagnose?.einrichten(start);
    if (await api.runtime.sendMessage({ typ: 'ac:freigabe' }).catch(() => false) !== true) {
      element('ideen').hidden = true;
      meldung('anzeigenPausiert');
      return;
    }
    globalThis.AnzeigenCheck.ideen.erzeuge(element('ideen'), daten => api.runtime.sendMessage({ typ: 'ac:idee', daten }), 'feedbackIdeeHinweis');
    try {
      const status = await api.tabs.sendMessage(await quelle, { typ: 'ac:status' });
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

  const start = element('schnell-start');
  const nurText = element('schnell-text');
  const details = element('schnell-details');
  const status = element('schnell-status');
  let lauf = 0, befund;
  function leere() {
    lauf++;
    befund = null;
    nurText.hidden = true;
    nurText.onclick = null;
    status.replaceChildren();
    delete status.dataset.risiko;
    details.hidden = true;
    start.disabled = details.disabled = false;
    start.className = 'haupt';
    start.textContent = t('chatDirekt');
    element('schnell-quelle').hidden = false;
  }
  window.addEventListener('pagehide', leere);
  function wechsle(schnell) {
    AC.chatdiagnose?.zuruecksetzen();
    leere();
    document.body.classList.toggle('chat-aktiv', schnell);
    element('normal').hidden = schnell;
    element('schnell').hidden = !schnell;
    (schnell ? start : element('chat-bereich')).focus();
  }
  element('chat-bereich').onclick = () => wechsle(true);
  element('schnell-zurueck').onclick = () => wechsle(false);

  function zeigeKurz({ ergebnis, liste }) {
    const titel = document.createElement('strong');
    titel.textContent = t(AC.chatpruefung.ergebnisTitel(ergebnis));
    const anzahl = document.createElement('p');
    anzahl.textContent = AC.chatdirekt.anzahl(liste);
    const signale = document.createElement('ul');
    for (const key of AC.teilen.chatSignale(ergebnis.gruende).slice(0, 3)) {
      const punkt = document.createElement('li');
      punkt.textContent = t(key);
      signale.append(punkt);
    }
    const umfang = document.createElement('p');
    const bilder = AC.chatdirekt.bildanzahl(liste);
    umfang.textContent = bilder ? t('chatBildGrenze') : t('chatAusschnitt');
    if (bilder) anzahl.append(document.createElement('br'), bilder);
    const hinweis = document.createElement('p');
    hinweis.textContent = t('chatKurzGrenzen');
    status.dataset.risiko = ergebnis.stufe;
    if (bilder) status.replaceChildren(umfang, titel, anzahl, signale, hinweis);
    else status.replaceChildren(titel, anzahl, signale, umfang, hinweis);
    details.hidden = false;
    element('schnell-quelle').hidden = true;
    start.className = '';
  }

  start.onclick = async () => {
    leere();
    const nr = lauf;
    start.disabled = true;
    status.textContent = t('chatImportAktiv');
    const diagnose = AC.chatdiagnose?.zuruecksetzen();
    const { nachrichten, zahlungen, fehler, hinweis } = await AC.chatdirekt.hole(quelle, () => nr === lauf, diagnose);
    if (nr !== lauf) return;
    start.disabled = false;
    start.textContent = t('chatErneut');
    if (fehler) {
      status.textContent = t('chat' + fehler);
      if (hinweis) {
        const absatz = document.createElement('p');
        absatz.textContent = hinweis;
        status.append(absatz);
      }
    } else if (nachrichten.some(e => e.von === 'offen')) status.textContent = t('chatRolle');
    else if (!nachrichten.some(e => e.von === 'andere')) status.textContent = t('chatNurEigene');
    else if (nachrichten.some(e => e.bildanhang)) {
      // Bestätigung gilt nur für die gerade gelesene Momentaufnahme.
      // Bei erneutem Import, Zurück oder Schließen verwirft leere() sie.
      const zahl = document.createElement('strong');
      zahl.textContent = AC.chatdirekt.bildanzahl(nachrichten);
      const wahl = document.createElement('p');
      wahl.textContent = t('chatBildWahl');
      status.replaceChildren(zahl, wahl);
      nurText.hidden = false;
      element('schnell-quelle').hidden = true;
      start.className = '';
      nurText.onclick = () => {
        if (nr !== lauf || nurText.hidden) return;
        nurText.hidden = true;
        nurText.onclick = null;
        befund = AC.chatdirekt.auswerten(nachrichten, zahlungen);
        zeigeKurz(befund);
        status.focus();
      };
    } else {
      befund = AC.chatdirekt.auswerten(nachrichten, zahlungen);
      zeigeKurz(befund);
    }
    status.focus();
  };
  details.onclick = async () => {
    if (!befund || details.disabled) return;
    const nr = lauf;
    details.disabled = true;
    const ok = await api.runtime.sendMessage({ typ: 'ac:chat-details', befund }).catch(() => false);
    if (lauf !== nr) return;
    leere();
    if (!ok) status.textContent = t('chatAbgelaufen');
  };

  element('chat-alternative').addEventListener('click', async () => {
    leere();
    const id = await quelle;
    const url = api.runtime.getURL('chat/chat.html');
    if (!Number.isInteger(id)) return api.tabs.create({ url });
    await api.tabs.create({ url, openerTabId: id }).catch(() => api.tabs.create({ url }));
  });

  lade();
})();
