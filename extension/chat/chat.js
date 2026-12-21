// Ausschließlich die Auswahl im eigenen Tab lesen. Keine Inhalte an Hintergrund oder Website.
(async () => {
  'use strict';
  const api = globalThis.browser ?? globalThis.chrome;
  const AC = globalThis.AnzeigenCheck;
  const { darstellung } = await api.storage.local.get('darstellung').catch(() => ({}));
  AC.darstellung.wendeAn(darstellung);
  AC.darstellung.beobachteSystem(() => AC.darstellung.wendeAn(darstellung));
  await AC.i18n.laden();
  AC.i18n.uebersetzeSeite();
  document.title = AC.i18n.t('chatTitel') + ' · TagCheck';
  const feld = document.querySelector('input[type=file]');
  const bilder = new Map();
  let nr = 0, abbruch, schliessen;

  function lesen(dateien) {
    return new Promise((ok, fehler) => {
      const worker = new Worker('lesen.js');
      const zeit = setTimeout(() => abbruch(), 120000);
      function ende(daten) {
        clearTimeout(zeit);
        worker.onerror = worker.onmessage = worker.onmessageerror = null;
        worker.terminate();
        abbruch = null;
        if (!daten) return fehler(new Error());
        const originale = daten.map(({ zeilen: seite, hash }, i) => {
          if (!seite.length) return 0;
          for (const [id, bild] of bilder) {
            if (bild.hash === hash) { seite[0].wieBild = id; return 0; }
          }
          bilder.set(++nr, { datei: dateien[i], hash });
          return nr;
        });
        ok({ seiten: daten.map(d => d.zeilen), originale });
      }
      abbruch = () => ende(null);
      worker.onerror = e => { e.preventDefault(); ende(null); };
      worker.onmessageerror = abbruch;
      worker.onmessage = e => ende(e.data);
      try { worker.postMessage(dateien); } catch { ende(null); }
    });
  }

  const bruecke = {
    addListener() {}, // Im Browser gibt es keine eingehenden Android-Freigaben.
    async waehlen() {
      const dateien = await new Promise(ok => {
        feld.onchange = () => ok([...feld.files]);
        feld.oncancel = () => ok([]);
        abbruch = () => ok([]);
        feld.click();
      });
      feld.onchange = feld.oncancel = abbruch = null;
      feld.value = '';
      if (!dateien.length) return {};
      if (bilder.size + dateien.length > 12) return { zuViele: true };
      if (dateien.some(d => !d.size || d.size > 32 * 1024 * 1024)) throw new Error();
      return lesen(dateien);
    },
    async entfernen({ id }) { bilder.delete(id); },
    async verwerfen() {
      abbruch?.();
      schliessen?.();
      bilder.clear();
      feld.value = '';
    },
    async original({ id, oben, titel }) {
      const url = URL.createObjectURL(bilder.get(id).datei);
      const dialog = document.createElement('dialog');
      dialog.className = 'original';
      const bild = document.createElement('img');
      bild.alt = titel;
      const zu = document.createElement('button');
      zu.textContent = AC.i18n.t('ocrAbbrechen');
      schliessen = () => {
        schliessen = null;
        URL.revokeObjectURL(url);
        bild.removeAttribute('src');
        dialog.close();
        dialog.remove();
      };
      zu.onclick = dialog.oncancel = schliessen;
      dialog.append(zu, bild);
      document.body.append(dialog);
      bild.src = url;
      dialog.showModal();
      await bild.decode();
      dialog.scrollTop = Math.max(0, oben * bild.width - dialog.clientHeight / 3);
    },
  };
  const details = AC.chatdetails.erzeuge(document.getElementById('chat-verlauf'), (liste, zahlungen) => {
    chat.zuruecksetzen();
    bearbeiten(liste, zahlungen);
  });
  const chat = AC.chatansicht.erzeuge(document.getElementById('chat'), null, details);
  AC.chatbilder.erzeuge(chat, bruecke, () => true).start();
  const zeigeDirekt = befund => chat.zeige(befund.ergebnis, () => details.zeige(befund),
    AC.chatdirekt.bildanzahl(befund.liste));
  const bearbeiten = AC.chatdirekt.erzeuge(chat, zeigeDirekt);
  document.querySelector('main').hidden = false;
  if (location.hash === '#details') {
    // Auch beim Neuladen niemals eine andere Unterhaltung nachlesen.
    document.querySelector('.direkt').hidden = true;
    document.getElementById('chat-import').hidden = true;
    chat.feld.parentElement.hidden = true;
    const befund = await api.runtime.sendMessage({ typ: 'ac:chat-abholen' }).catch(() => null);
    if (befund) zeigeDirekt(befund);
    else document.getElementById('chat-ergebnis').textContent = AC.i18n.t('chatAbgelaufen');
  }
})();
