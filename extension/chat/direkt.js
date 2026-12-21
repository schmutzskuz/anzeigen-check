// Popup und Chat-Tab lesen nur den ursprünglich gewählten Tab auf ausdrücklichen Klick.
(() => {
  'use strict';
  const AC = globalThis.AnzeigenCheck;
  const api = globalThis.browser ?? globalThis.chrome;
  const t = key => AC.i18n.t(key);

  async function lesen(quelle, aktiv, diagnose) {
    if (!aktiv() || !Number.isInteger(quelle)) return { fehler: 'KeinChat' };
    const tab = await api.tabs.get(quelle);
    if (!aktiv()) return;
    if (tab.discarded) return { fehler: 'Laedt' };
    if (!tab.url) return { fehler: 'Zugriff' };
    if (new URL(tab.url).origin !== 'https://www.kleinanzeigen.de') return { fehler: 'KeinChat' };
    try {
      const anfrage = { typ: 'ac:unterhaltung' };
      if (diagnose) anfrage.diagnose = true;
      return await api.tabs.sendMessage(quelle, anfrage, { frameId: 0 });
    } catch {
      return { fehler: tab.status === 'loading' ? 'Laedt' : 'Zugriff' };
    }
  }

  function erzeuge(chat, zeigeDirekt) {
    const quelle = api.tabs.getCurrent().then(tab => tab?.openerTabId).catch(() => undefined);
    const wurzel = document.getElementById('chat');
    const eingabe = chat.feld.parentElement;
    const bilder = document.getElementById('chat-import');
    const element = (tag, key, klasse = '') => {
      const el = document.createElement(tag);
      if (key) el.textContent = t(key);
      el.className = klasse;
      if (tag === 'button') el.type = 'button';
      return el;
    };
    const bereich = element('div', null, 'direkt');
    const holen = element('button', 'chatDirekt', 'haupt');
    holen.id = 'chat-direkt';
    const status = element('p', null, 'fehler');
    status.setAttribute('role','status');
    bereich.append(holen, element('p','chatQuelle','hinweis'), status);
    eingabe.prepend(bereich);
    eingabe.after(bilder);
    const vorschau = element('div');
    vorschau.id = 'chat-vorschau';
    wurzel.prepend(vorschau);
    let lauf = 0;
    function leere() {
      lauf++;
      eingabe.inert = bilder.inert = false;
      status.textContent = '';
      vorschau.replaceChildren();
      vorschau.hidden = true;
    }
    leere();
    window.addEventListener('pagehide', leere);
    chat.feld.addEventListener('input', () => { status.textContent = ''; });

    function zeige(liste, zahlungen) {
      eingabe.hidden = bilder.hidden = true;
      vorschau.hidden = false;
      const titel = element('h2','chatVorschau');
      titel.textContent += ' (' + liste.length + ')';
      titel.tabIndex = -1;
      const meldung = element('p',null,'fehler');
      meldung.setAttribute('role','status');
      const verlauf = element('ol');
      const hinweis = bildanzahl(liste);
      const starten = element('button',hinweis ? 'chatNurText' : 'ocrAnalyse','haupt');
      const abbrechen = element('button','ocrAbbruch','zweit');
      function aktualisiere() {
        const problem = liste.some(e => e.von === 'offen') ? 'chatRolle' :
          liste.some(e => e.von === 'andere') ? '' : 'chatNurEigene';
        meldung.textContent = problem ? t(problem) : '';
        starten.disabled = !!problem;
      }
      for (const [i, e] of liste.entries()) {
        const zeile = element('li');
        const text = element('div');
        text.textContent = e.text;
        text.dir = 'auto';
        const von = element('select');
        von.autocomplete = 'off';
        von.setAttribute('aria-label', t('ocrVon') + ' · ' + t('ocrMitteilung') + ' ' + (i + 1));
        for (const [wert,key] of [['andere','ocrAndere'],['ich','ocrIch'],['offen','ocrOffen']]) {
          von.add(new Option(t(key), wert));
        }
        zeile.dataset.von = von.value = e.von;
        von.onchange = () => {
          zeile.dataset.von = e.von = von.value;
          aktualisiere();
        };
        zeile.append(von);
        if (e.bildanhang) zeile.append(element('small','chatBildOffen','bildanhang'));
        zeile.append(text);
        verlauf.append(zeile);
      }
      abbrechen.onclick = () => {
        leere();
        eingabe.hidden = bilder.hidden = false;
        holen.focus();
      };
      starten.onclick = () => {
        if (starten.disabled) return;
        leere();
        zeigeDirekt(auswerten(liste, zahlungen));
      };
      vorschau.append(titel, element('p','chatKontrolle','hinweis'));
      if (hinweis) {
        const zahl = element('p');
        zahl.textContent = hinweis;
        vorschau.append(zahl, element('p','chatBildWahl','hinweis'));
      }
      vorschau.append(verlauf, meldung, starten);
      if (hinweis) {
        const separat = element('button','ocrWahl','zweit');
        separat.onclick = () => {
          abbrechen.onclick();
          bilder.querySelector('[data-i18n="ocrWahl"]').click();
        };
        vorschau.append(separat);
      }
      vorschau.append(abbrechen);
      aktualisiere();
      titel.focus();
    }

    holen.onclick = async () => {
      if (eingabe.inert || eingabe.hidden) return;
      if (chat.feld.value.trim()) {
        status.textContent = t('chatEingabeBelegt');
        return;
      }
      const nr = ++lauf;
      eingabe.inert = bilder.inert = true;
      status.textContent = t('chatImportAktiv');
      const { nachrichten, zahlungen, fehler } = await hole(quelle, () => nr === lauf);
      if (nr !== lauf) return;
      leere();
      if (fehler) {
        status.textContent = t('chat' + fehler);
        return;
      }
      chat.zuruecksetzen();
      zeige(nachrichten, zahlungen);
    };
    return zeige;
  }

  async function hole(quelle, aktiv, diagnose = false) {
    let antwort;
    let zeit;
    try {
      antwort = await Promise.race([
        lesen(await quelle, aktiv, diagnose),
        new Promise(ok => { zeit = setTimeout(() => ok({ fehler: 'Zugriff' }), 5000); }),
      ]);
    } catch {
      antwort = { fehler: 'Zugriff' };
    } finally {
      clearTimeout(zeit);
    }
    const fehler = antwort?.fehler;
    if (['KeinChat','Zugriff','Laedt','LeerImport','Grenze','AnzahlLimit','Unbekannt','Rolle',
         'Struktur','Anhang','Mehrere','Widerspruch'].includes(fehler)) {
      if (diagnose && AC.chatdiagnose && antwort.diagnose) {
        return { fehler, hinweis: AC.chatdiagnose.beschreibe(antwort.diagnose) };
      }
      return { fehler };
    }
    const liste = antwort?.nachrichten;
    if (Array.isArray(liste) && !liste.length) {
      return { fehler: 'LeerImport' };
    }
    if (fehler || !Array.isArray(liste) || liste.length > 500 ||
        liste.some(e => typeof e?.text !== 'string' || !e.text.trim() || !['ich','andere','offen'].includes(e.von)) ||
        liste.some(e => 'bildanhang' in e && (e.bildanhang !== true || e.von !== 'andere' || e.plattformHinweis)) ||
        liste.reduce((n,e) => n + e.text.length + 1, 0) > 48001) {
      return { fehler: 'Unbekannt' };
    }
    const { zahlungen = [] } = antwort;
    if (!Array.isArray(zahlungen) || zahlungen.length > 500 || zahlungen.some((e, i) =>
      !Number.isInteger(e?.nach) || e.nach < (i ? zahlungen[i-1].nach : 0) || e.nach > liste.length ||
      !['Anfrage', 'PreisAbgelehnt'].includes(e.art))) return { fehler: 'Unbekannt' };
    return {
      nachrichten: liste.map(({ text, von, luecke, plattformHinweis, bildanhang }) => ({
        text: text.trim(), von, luecke: luecke === true,
        plattformHinweis: von === 'andere' && plattformHinweis === true,
        bildanhang: bildanhang === true,
      })),
      zahlungen: zahlungen.map(({ nach, art }) => ({ nach, art })),
    };
  }

  function auswerten(liste, zahlungen = []) {
    // Auf beiden Seiten einer gelöschten Nachricht unabhängig prüfen. Die
    // bestehende Zitatgrenze trennt die Regeln, die Nummern bleiben erhalten.
    const rollen = AC.chatpruefung.kontext(liste, e => e.von === 'andere').flatMap((rolle, i, alle) => {
      if (!liste[rolle.nr].luecke || alle[i-1]?.nr === rolle.nr) return [rolle];
      return [{ auslassen:true }, { ...rolle, antwort:false }];
    });
    const text = liste.map(e => (e.luecke ? '>\n' : '') + (e.von === 'ich' ? '>' : e.text)).join('\n');
    // Karten belegen weder eine abgeschlossene Zahlung noch eine Verweigerung
    // des Käuferschutzes. Nur als Kontext neben den echten Fundstellen anzeigen.
    return { ...AC.chatpruefung.mitFundstellen(text, rollen), liste, zahlungen };
  }

  function anzahl(liste) {
    return t('chatGeprueft') + ' ' + liste.filter(e => e.von === 'andere').length +
      ' · ' + t('chatGeladen') + ' ' + liste.length;
  }

  function bildanzahl(liste) {
    const n = liste.filter(e => e.bildanhang).length;
    return n ? t('chatBildanzahl') + ' ' + n : '';
  }

  AC.chatdirekt = { erzeuge, hole, auswerten, anzahl, bildanzahl };
})();
