// Bilddaten und Android-Adressen bleiben nativ. Nur Textzeilen im Arbeitsspeicher.
(() => {
  'use strict';
  const AC = globalThis.AnzeigenCheck;
  const t = key => AC.i18n.t(key);

  function nachrichten(zeilen, bild) {
    const liste = [];
    let letzte;
    for (const z of [...zeilen].sort((a, b) => a.oben - b.oben || a.links - b.links)) {
      const text = z.text?.trim();
      if (!text || ![z.links, z.rechts, z.oben, z.hoehe].every(Number.isFinite) || z.hoehe <= 0) continue;
      const seite = z.rechts < .7 && z.links < .18 ? 'links' : z.links > .3 && z.rechts > .82 ? 'rechts' : '';
      const vor = liste.at(-1);
      const abstand = letzte && z.oben - letzte.oben - letzte.hoehe;
      const hoehe = letzte && Math.min(z.hoehe, letzte.hoehe);
      // Nur dicht benachbarte Zeilen desselben linken Randes als Umbruch lesen.
      // Kein Entfernen gleicher Aussagen innerhalb eines Bildes.
      if (vor && abstand >= -.25 * hoehe && abstand < .62 * hoehe &&
          Math.abs(z.links - letzte.links) < .024 && vor.text !== text &&
          !(vor.seite && seite && vor.seite !== seite)) {
        const link = /https?:\/\/\S+[/=?&._-]$/i.test(vor.text) && /^\S+$/.test(text);
        vor.text += (link ? '' : ' ') + text;
        vor.unsicher ||= !!z.unsicher || link;
      } else {
        liste.push({ bild, text, seite, von: 'offen', unsicher: !!z.unsicher });
      }
      letzte = z;
    }
    return liste;
  }

  // Nur eindeutige längere Folgen am Bildwechsel ausblenden. Die Originalzeilen
  // bleiben bis zum Verwerfen oder Analysieren im Speicher und sind wiederherstellbar.
  function anfuegen(liste, neu) {
    const gleich = (a, b) => a.text === b.text && a.seite === b.seite && !a.geaendert && !a.unsicher && !b.unsicher;
    const vorher = liste.filter(e => !e.ausgeblendet && e.bild === liste.at(-1)?.bild);
    for (let n = Math.min(vorher.length, neu.length); n > 0; n--) {
      const folge = neu.slice(0, n);
      if (!folge.every((e, i) => gleich(vorher[vorher.length - n + i], e))) continue;
      const eindeutig = n >= 2 && folge.every(e => e.text.length >= 8) &&
        new Set(folge.map(e => e.text)).size === n && folge.reduce((s, e) => s + e.text.length, 0) >= 48 &&
        folge.every(e => vorher.filter(v => v.text === e.text).length === 1 && neu.filter(v => v.text === e.text).length === 1);
      for (const e of folge) {
        e.doppelt = true;
        e.ausgeblendet = eindeutig;
      }
      break;
    }
    liste.push(...neu);
  }

  function erzeuge(chat, nativ, oeffnen) {
    const wurzel = document.getElementById('chat');
    const manuell = chat.feld.parentElement;
    const starten = document.getElementById('chat-start');
    const auswahl = document.getElementById('chat-auswahl');
    const box = document.createElement('div');
    box.id = 'chat-import';
    wurzel.prepend(box);
    const liste = [];
    let bild = 0, lauf = 0, arbeitet = false, geteilt = false, meldung = '';
    function element(tag, key) {
      const el = document.createElement(tag);
      if (key) {
        el.dataset.i18n = key;
        el.textContent = t(key);
      }
      return el;
    }
    function knopf(key, aktion, klasse = 'zweit breit') {
      const b = element('button', key);
      b.type = 'button';
      b.className = klasse;
      b.addEventListener('click', aktion);
      return b;
    }

    function leere() {
      lauf++;
      if (arbeitet || geteilt) nativ.verwerfen().catch(() => {});
      arbeitet = geteilt = false;
      bild = 0;
      liste.length = 0;
      meldung = '';
      box.replaceChildren();
      box.hidden = false;
      manuell.hidden = false;
      zeichne();
    }

    function analyse() {
      const sichtbar = liste.filter(e => !e.ausgeblendet && e.text.trim());
      // Die bestehende Zitatgrenze trennt Antworten vor und nach einem eigenen Beitrag.
      const text = sichtbar.map(e => e.von === 'ich' ? '>' : e.text.trim()).join('\n');
      if (!sichtbar.some(e => e.von !== 'ich') || text.length > 48000) {
        meldung = text.length > 48000 ? 'ocrVoll' : 'ocrLeer';
        zeichne();
        box.querySelector('[role=status]')?.focus();
        return;
      }
      // Bestehende Prüfung einschließlich Kurzfassung und sicherem Teilen verwenden.
      leere();
      chat.feld.value = text;
      starten.click();
    }

    function zeile(e, nummer, sichtbar) {
      const bereich = element('div');
      bereich.className = 'ocr-zeile';
      const kopf = element('div');
      kopf.className = 'ocr-kopf';
      const auswahl = element('select');
      auswahl.setAttribute('aria-label', t('ocrVon') + ' ' + nummer);
      for (const [wert, key] of [['offen', 'ocrOffen'], ['andere', 'ocrAndere'], ['ich', 'ocrIch']]) {
        const option = element('option', key);
        option.value = wert;
        if (wert === 'offen' && e.seite) option.textContent += e.seite === 'links' ? ' · ←' : ' · →';
        auswahl.append(option);
      }
      auswahl.value = e.von;
      auswahl.onchange = () => { e.von = auswahl.value; e.geaendert = true; };
      kopf.append(auswahl);
      const feld = element('textarea');
      feld.value = e.text;
      feld.rows = Math.min(7, Math.max(2, Math.ceil(e.text.length / 30)));
      feld.autocomplete = 'off';
      feld.spellcheck = false;
      feld.setAttribute('autocorrect', 'off');
      feld.setAttribute('autocapitalize', 'off');
      feld.setAttribute('aria-label', t('ocrMitteilung') + ' ' + nummer);
      feld.oninput = () => { e.text = feld.value; e.geaendert = true; };
      for (const [delta, symbol, key] of [[-1, '↑', 'ocrOben'], [1, '↓', 'ocrUnten'], [0, '×', 'ocrEntfernen']]) {
        const ziel = sichtbar[nummer - 1 + delta];
        const b = knopf(null, () => {
          const i = liste.indexOf(e);
          if (!delta) liste.splice(i, 1);
          else {
            const j = liste.indexOf(ziel);
            liste[i] = ziel;
            liste[j] = e;
            ziel.geaendert = e.geaendert = true;
          }
          if (!liste.length) return leere();
          zeichne();
          const felder = box.querySelectorAll('textarea');
          (felder[Math.min(felder.length - 1, nummer - 1 + delta)] ?? box.querySelector('button'))?.focus();
        }, 'ocr-aktion');
        b.disabled = !ziel;
        b.textContent = symbol;
        b.setAttribute('aria-label', t(key) + ' · ' + nummer);
        kopf.append(b);
      }
      const info = element('small');
      info.textContent = [t('ocrBild') + ' ' + e.bild, e.unsicher && t('ocrSchwach'), e.doppelt && t('ocrDoppelt')].filter(Boolean).join(' · ');
      bereich.append(info, kopf, feld);
      return bereich;
    }

    function zeichne() {
      box.replaceChildren();
      manuell.hidden = !!liste.length || arbeitet || geteilt;
      if (liste.length || geteilt) auswahl.hidden = true;
      const status = element('p', arbeitet ? 'ocrArbeit' : meldung);
      status.setAttribute('role', 'status');
      status.tabIndex = -1;
      status.hidden = !arbeitet && !meldung;
      box.append(status);
      if (!arbeitet) {
        if (geteilt) box.append(knopf('ocrLesen', () => lese(true), 'haupt'));
        else box.append(knopf(liste.length ? 'ocrMehr' : 'ocrWahl', () => lese(false)));
        const hinweis = element('p', liste.length ? 'ocrPruefen' : geteilt ? 'ocrHinweis' : 'ocrLokal');
        hinweis.className = 'hinweis';
        box.append(hinweis);
        const sichtbar = liste.filter(e => !e.ausgeblendet);
        if (sichtbar.length !== liste.length) {
          box.append(element('p', 'ocrReduziert'), knopf('ocrWieder', () => {
            for (const e of liste) e.ausgeblendet = false;
            zeichne();
          }));
        }
        sichtbar.forEach((e, i) => box.append(zeile(e, i + 1, sichtbar)));
        if (sichtbar.length) box.append(knopf('ocrAnalyse', analyse, 'haupt'));
      }
      if (arbeitet || geteilt || liste.length || meldung) box.append(knopf('ocrAbbruch', leere));
    }

    async function lese(uebernahme) {
      const nr = ++lauf;
      chat.feld.blur();
      arbeitet = true;
      geteilt = false;
      meldung = '';
      zeichne();
      try {
        const wert = await (uebernahme ? nativ.uebernehmen() : nativ.waehlen());
        if (nr !== lauf) return;
        if (wert?.zuViele) meldung = 'ocrZuViele';
        else if (wert?.seiten?.length) {
          const seiten = wert.seiten.map((daten, i) => nachrichten(daten, bild + i + 1));
          const alle = liste.concat(...seiten);
          if (alle.length > 800 || alle.reduce((n, e) => n + e.text.length, 0) > 48000) meldung = 'ocrVoll';
          else {
            if (seiten.some(s => !s.length)) meldung = seiten.some(s => s.length) ? 'ocrTeil' : 'ocrFehler';
            for (const s of seiten) anfuegen(liste, s);
            bild += seiten.length;
          }
        }
      } catch {
        if (nr === lauf) meldung = 'ocrFehler';
      } finally {
        if (nr === lauf) { arbeitet = false; zeichne(); }
      }
    }

    async function angebot() {
      const stand = lauf;
      const daten = await nativ.bereit().catch(() => null);
      if (stand !== lauf || !(daten?.anzahl || daten?.zuViele)) return;
      lauf++;
      oeffnen();
      chat.zuruecksetzen();
      box.hidden = false;
      chat.feld.blur();
      arbeitet = false;
      geteilt = !daten.zuViele;
      if (daten.zuViele) nativ.verwerfen().catch(() => {});
      meldung = daten.zuViele ? 'ocrZuViele' : '';
      zeichne();
    }
    function start() {
      zeichne();
      nativ.addListener('bilder', angebot);
      angebot();
    }
    starten.addEventListener('click', () => {
      box.hidden = !!chat.feld.value.trim();
    }, true);
    document.getElementById('chat-neu').addEventListener('click', leere);
    window.addEventListener('pagehide', leere);
    return { start, leere };
  }
  AC.chatbilder = { erzeuge, nachrichten, anfuegen };
})();
