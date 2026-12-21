// Keine eigene Bewertung. Nur belegte Fundstellen mit den angezeigten Beiträgen verbinden.
(() => {
  'use strict';
  const AC = globalThis.AnzeigenCheck;
  const t = key => AC.i18n.t(key);
  function element(tag, text, klasse = '') {
    const el = document.createElement(tag);
    el.textContent = text;
    el.className = klasse;
    return el;
  }

  function erzeuge(wurzel, korrigiere) {
    function leere() {
      wurzel.hidden = true;
      wurzel.replaceChildren();
    }
    function zeige(befund, text, liste, rollen) {
      const direkt = !!befund.liste;
      const manuell = !direkt && !liste;
      const zeilen = befund.liste || liste || text.trim().split(/[\r\n]+/).map(text => ({ text }));
      const geprueft = new Set(rollen?.filter(r => !r.auslassen).map(r => r.nr));
      const unklar = e => e.von === 'offen' || e.textUnsicher || e.betrag || e.doppelt;
      const funde = new Map();
      for (const f of befund.fundstellen) {
        if (!zeilen[f.von] || !zeilen[f.bis] || unklar(zeilen[f.von]) || unklar(zeilen[f.bis])) continue;
        for (const nr of new Set([f.von, f.bis])) {
          if (!funde.has(nr)) funde.set(nr, new Map());
          funde.get(nr).set(f.id, f);
        }
      }
      const titel = direkt ? 'chatVorschau' : manuell ? 'chatZeilen' : 'chatAuszug';
      wurzel.append(element('h2', t(titel)));
      if (direkt) {
        wurzel.append(element('p', AC.chatdirekt.anzahl(zeilen)), element('p', t('chatKontrolle'), 'hinweis'));
        const bearbeiten = element('button', t('chatBearbeiten'), 'zweit');
        bearbeiten.onclick = () => korrigiere(zeilen, befund.zahlungen);
        wurzel.append(bearbeiten);
      } else if (!manuell) {
        wurzel.append(element('p', t('ocrGeprueft') + ' · ' + geprueft.size + ' / ' + zeilen.length, 'hinweis'));
      }
      const verlauf = element('ol', '');
      const zahlungen = befund.zahlungen || [];
      let naechste = 0;
      function zeigeZahlungen(nach) {
        while (zahlungen[naechste]?.nach === nach) {
          const art = zahlungen[naechste++].art;
          verlauf.append(element('li', t('chatKarte' + art), 'zahlung hinweis'));
        }
      }
      zeigeZahlungen(0);
      for (const [i,e] of zeilen.entries()) {
        const blase = element('li', '');
        blase.dataset.von = e.von || 'text';
        const von = { ich:'ocrIch', andere:'ocrAndere', offen:'ocrOffen' }[e.von];
        blase.append(element('small', (i + 1) + (von ? ' · ' + t(von) : '')));
        if (direkt && e.bildanhang) blase.append(element('small', t('chatBildOffen'), 'bildanhang'));
        const inhalt = element('div', e.text);
        inhalt.dir = 'auto';
        blase.append(inhalt);
        if (direkt && e.plattformHinweis) {
          blase.append(element('small', t('chatPlattformHinweis'), 'plattform-hinweis'));
        }
        if (unklar(e) || (geprueft.has(i) && e.von === 'ich')) {
          blase.append(element('small', '? ' + t('chatUnklar')));
        }
        for (const { id, stark, von, bis } of funde.get(i)?.values() || []) {
          const partner = i === von ? bis : von;
          const bezug = von === bis ? '' : ' · ' + t(manuell ? 'chatZeileZusammen' : 'chatZusammen') + ' ' + (partner + 1);
          const signal = AC.teilen.chatSignale([id])[0];
          const grund = '! ' + t(stark ? 'chatKritisch' : 'chatAchtung') + ' – ' + t(signal) + bezug;
          blase.append(element('p', grund, stark ? 'kritisch' : 'achtung'));
        }
        verlauf.append(blase);
        zeigeZahlungen(i + 1);
      }
      wurzel.append(verlauf);
      wurzel.hidden = false;
    }
    return { leere, zeige };
  }
  AC.chatdetails = { erzeuge };
})();
