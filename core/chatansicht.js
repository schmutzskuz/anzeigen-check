/** Gemeinsame, rein lokale Eingabe und Ergebnisanzeige für App und Popup. */
(() => {
  'use strict';
  const AC = globalThis.AnzeigenCheck;

  function element(tag, schluessel, klasse = '') {
    const el = document.createElement(tag);
    el.className = klasse;
    if (schluessel) {
      el.dataset.i18n = schluessel;
      el.textContent = AC.i18n.t(schluessel);
    }
    return el;
  }

  function erzeuge(wurzel, nativTeilen, details) {
    const eingabe = element('div');
    const label = element('label', 'chatNachricht');
    const feld = element('textarea');
    feld.id = label.htmlFor = 'chat-text';
    feld.rows = 5;
    feld.spellcheck = false;
    feld.autocomplete = 'off';
    feld.setAttribute('autocapitalize', 'off');
    feld.setAttribute('autocorrect', 'off');
    const starten = element('button', 'chatTitel', 'haupt');
    const neu = element('button', 'chatNeu', 'zweit breit');
    starten.type = neu.type = 'button';
    starten.id = 'chat-start';
    neu.id = 'chat-neu';
    const ausgabe = element('div');
    const teilen = element('div');
    ausgabe.id = 'chat-ergebnis';
    ausgabe.setAttribute('role', 'status');
    ausgabe.tabIndex = -1;
    eingabe.append(label, feld, element('p', 'chatLokal', 'hinweis'), starten);
    wurzel.append(eingabe, ausgabe, teilen, neu);

    function zuruecksetzen(text = '') {
      feld.value = text;
      eingabe.hidden = false;
      neu.hidden = true;
      ausgabe.replaceChildren();
      teilen.replaceChildren();
      details?.leere();
      delete ausgabe.dataset.risiko;
    }

    function analysiere(text, kontext, liste) {
      if (!details) return zeige(AC.chatpruefung.pruefe(text, kontext));
      const befund = AC.chatpruefung.mitFundstellen(text, kontext);
      return zeige(befund.ergebnis, () => details.zeige(befund, text, liste, kontext));
    }

    function zeige(ergebnis, ergaenze, bildanzahl = '') {
      const { stufe, gruende, hinweise = [] } = ergebnis;
      zuruecksetzen();
      if (stufe === 'Leer') {
        ausgabe.append(element('p', 'chatLeer', 'fehler'));
        feld.focus();
        return;
      }
      eingabe.hidden = true;
      neu.hidden = false;
      ausgabe.dataset.risiko = stufe;
      if (bildanzahl) ausgabe.append(element('p', 'chatBildGrenze'));
      ausgabe.append(element('strong', AC.chatpruefung.ergebnisTitel(ergebnis)));
      if (bildanzahl) {
        const zahl = element('p', null, 'hinweis');
        zahl.textContent = bildanzahl;
        ausgabe.append(zahl);
      }
      for (const id of gruende) ausgabe.append(element('p', 'chat' + id));
      for (const id of hinweise) ausgabe.append(element('p', 'chat' + id, 'hinweis'));
      ausgabe.append(element('p', 'chatGrenzen', 'hinweis'));
      teilen.append(AC.teilen.aktion(() => {
        const text = AC.teilen.chat(ergebnis);
        return bildanzahl && text ? AC.i18n.t('chatBildGrenze') + '\n' + text : text;
      }, nativTeilen));
      ergaenze?.();
      ausgabe.focus();
      return ergebnis;
    }
    starten.addEventListener('click', () => analysiere(feld.value));
    feld.addEventListener('input', () => ausgabe.replaceChildren());
    neu.addEventListener('click', () => {
      zuruecksetzen();
      feld.focus();
    });
    window.addEventListener('pagehide', () => zuruecksetzen());
    zuruecksetzen();
    return { zuruecksetzen, feld, analysiere, zeige };
  }

  AC.chatansicht = { erzeuge };
})();
