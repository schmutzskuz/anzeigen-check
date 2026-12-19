// Nur in TagCheck Test eingebunden. Der Rückruf erhält ausschließlich Zähler und Wahrheitswerte.
globalThis.AnzeigenCheck.bildStatus = function (wurzel, element, zaehle) {
    const t = key => globalThis.AnzeigenCheck.i18n.t(key);
    // Ausschließlich in der Test-App. Keine Texte, Bildkennungen oder Adressen
    // aufbewahren. Beim Öffnen die tatsächlich gerenderte Ansicht prüfen.
    const diagnose = element('details');
    diagnose.id = 'ocr-diagnose';
    const kopf = element('summary'), werte = element('dl');
    diagnose.append(kopf, werte);
    wurzel.before(diagnose);
    let bilanz;
    function zeigeDiagnose() {
      werte.replaceChildren();
      if (!diagnose.open) return;
      const daten = bilanz || zaehle();
      function zeige(key, wert) {
        const dd = element('dd');
        dd.textContent = typeof wert === 'boolean' ? t(wert ? 'ocrJa' : 'ocrNein') : String(wert);
        werte.append(element('dt',key), dd);
      }
      for (const [key, wert] of Object.entries(daten)) zeige(key,wert);
      if (bilanz) {
        const hinweis = wurzel.querySelector('#chat-ergebnis [data-i18n=chatZahlungOffen]');
        zeige('ocrGerendert', !!hinweis && hinweis.offsetHeight > 0 && hinweis.innerText === t('chatZahlungOffen'));
      }
    }
    diagnose.addEventListener('toggle', zeigeDiagnose);


    return {
      zeige: zeigeDiagnose,
      leere() { bilanz = null; diagnose.open = false; werte.replaceChildren(); },
      ergebnis(zahlen, antwort, offen) {
        bilanz = { ...zahlen, ocrAntwortbezug: antwort, ocrBerechnet: offen };
      },
      start() {
        kopf.append(element('span','ocrDiagnose'));
        diagnose.dataset.aktiv = 'ja';
      }
    };
};
