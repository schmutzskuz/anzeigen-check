/** Freiwillige, von Anzeigen und Chat getrennte Nachricht. Kein Entwurf im Speicher. */
(() => {
  'use strict';
  const AC = globalThis.AnzeigenCheck;
  function erzeuge(bereich, sende, hinweisKey = 'ideenHinweis') {
    const t = key => AC.i18n.t(key);
    function element(tag, key) {
      const el = document.createElement(tag);
      if (key) {
        el.dataset.i18n = key;
        el.textContent = t(key);
      }
      return el;
    }
    const kopf = bereich.querySelector('summary');
    const formular = element('form');
    formular.autocomplete = 'off';
    formular.noValidate = true;
    const kategorie = element('select');
    kategorie.id = 'ideen-art';
    const art = element('label', 'ideenArt');
    art.htmlFor = kategorie.id;
    for (const [wert, key] of Object.entries({ idee: 'ideenIdee', design: 'ideenDesign', technik: 'ideenTechnik', sonstiges: 'ideenSonstiges' })) {
      const option = element('option', key);
      option.value = wert;
      kategorie.append(option);
    }
    const feld = element('textarea');
    feld.id = 'ideen-text';
    feld.maxLength = 1000;
    feld.rows = 4;
    feld.required = true;
    feld.spellcheck = false;
    feld.setAttribute('aria-describedby', 'ideen-hinweis');
    const label = element('label', 'ideenText');
    label.htmlFor = feld.id;
    const hinweis = element('p', hinweisKey);
    hinweis.id = 'ideen-hinweis';
    const senden = element('button', 'ideenSenden');
    senden.type = 'submit';
    senden.className = 'haupt';
    const abbrechen = element('button', 'ideenAbbrechen');
    abbrechen.type = 'button';
    abbrechen.className = 'zweit';
    const status = element('p');
    status.setAttribute('role', 'status');
    status.tabIndex = -1;
    formular.append(art, kategorie, label, feld, hinweis, senden, abbrechen);
    bereich.append(formular, status);
    function leere() {
      formular.reset();
      feld.value = '';
      formular.hidden = false;
      status.textContent = '';
      delete status.dataset.i18n;
    }
    function melde(key) {
      status.dataset.i18n = key;
      status.textContent = t(key);
    }
    abbrechen.addEventListener('click', () => {
      bereich.open = false;
      leere();
      kopf.focus();
    });
    bereich.addEventListener('toggle', () => {
      if (!bereich.open && !senden.disabled) leere();
    });
    window.addEventListener('pagehide', leere);
    formular.addEventListener('submit', async ereignis => {
      ereignis.preventDefault();
      if (senden.disabled || formular.hidden || !bereich.open) return;
      const text = feld.value.trim();
      if (!text || feld.value.length > feld.maxLength) {
        melde('ideenUngueltig');
        feld.focus();
        return;
      }
      const payload = { kategorie: kategorie.value, nachricht: text };
      senden.disabled = abbrechen.disabled = feld.disabled = kategorie.disabled = true;
      melde('ideenWarten');
      try {
        const antwort = await sende(payload);
        if (antwort?.ok === true) {
          leere();
          formular.hidden = true;
          melde('ideenDanke');
        } else if (antwort?.fehler?.schluessel === 'feedbackTextFehlt') {
          melde('feedbackTextFehlt');
        } else melde(antwort?.limit ? 'ideenLimit' : antwort?.aus ? 'ideenAus' : 'ideenFehler');
      } catch {
        melde('ideenFehler');
      } finally {
        senden.disabled = abbrechen.disabled = feld.disabled = kategorie.disabled = false;
        if (bereich.open) status.focus();
        else leere();
      }
    });
  }
  AC.ideen = { erzeuge };
})();
