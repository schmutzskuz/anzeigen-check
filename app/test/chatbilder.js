// Bilddaten und Android-Adressen bleiben nativ. Nur Textzeilen im Arbeitsspeicher.
(() => {
  'use strict';
  const AC = globalThis.AnzeigenCheck;
  const t = key => AC.i18n.t(key);

  function selbeBlase(a, b) {
    // Die Ausschnitte langer Bilder überlappen sich. Oben und unten dürfen
    // dabei unterschiedlich beschnitten sein, die seitlichen Ränder müssen passen.
    return a && b && a.farbe === b.farbe && Math.abs(a.links - b.links) < .016 &&
      Math.abs(a.rechts - b.rechts) < .016 && Math.min(a.unten, b.unten) > Math.max(a.oben, b.oben);
  }

  function oberflaeche(zeilen) {
    const aus = new Set();
    const texte = zeilen.map(z => z.text.trim().replace(/\s+/g, ' '));
    const zeit = /^(?:[01]?\d|2[0-3])[:.]\d\d(?:\s*(?:uhr|[ap]m))?$/i;
    const datum = /^(?:heute|gestern|today|yesterday|\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|(?:\d{1,2}\.?\s+)?(?:jan|feb|mär|mae|mar|apr|mai|may|jun|jul|aug|sep|okt|oct|nov|dez|dec)[a-zä]*\.?\s+(?:\d{1,2},?\s+)?\d{4})$/i;
    const erste = zeilen.findIndex(z => z.blase);
    const kopf = texte.slice(0, Math.min(erste < 0 ? 0 : erste, 16));
    const profil = kopf.findIndex(t => /^(?:.{0,4}kleinanzeigen|über\s+.{1,55}|about\s+.{1,55})$/i.test(t));
    const angaben = kopf.map(t => /(?:privater anbieter|gewerblicher anbieter|aktiv seit|zufriedenheit|active since|private seller)/i.test(t));
    // Nur ein belegter Profilbereich vor dem ersten Gespräch, kein einzelnes Schlagwort.
    if (profil >= 0 && angaben.some(Boolean)) {
      for (let j = profil; j <= angaben.lastIndexOf(true); j++) aus.add(j);
    }
    for (let i = 0; i < zeilen.length; i++) {
      const z = zeilen[i], text = texte[i];
      const rest = text.replace(/^(?:[01]?\d|2[0-3])[:.]\d\d\s*,?\s+/i, '');
      // Die OCR kann den Doppelpunkt verlieren. Zwei Zahlengruppen sind nur
      // direkt unter einer Blase an deren Außenkante als Uhrzeit plausibel.
      const davor = zeilen[i - 1], b = davor?.blase;
      const ohneDoppelpunkt = !z.blase && b && /^(?:[01]?\d|2[0-3]) [0-5]\d$/.test(text) &&
        z.oben >= b.unten && z.oben - b.unten < .045 && z.hoehe < .9 * davor.hoehe &&
        (b.links + b.rechts > 1 ? Math.abs(z.rechts - b.rechts) : Math.abs(z.links - b.links)) < .045;
      const zeitstempel = ohneDoppelpunkt || datum.test(text) || zeit.test(text) || (text !== rest && datum.test(rest));
      // Ein einzelnes Zeichen neben einer linken Blase kann ein Avatar sein.
      if (!z.blase && z.rechts <= .12 && /^\p{L}$/u.test(text) && zeilen.some(({ blase: b }) =>
          b && b.links > z.rechts && b.links < .23 && b.oben <= z.oben && b.unten >= z.oben + z.hoehe)) aus.add(i);
      if (!z.blase && (zeitstempel || /^(automatische nachricht|automated message|automatic message)$/i.test(text))) aus.add(i);
      if (!z.blase && /^(?:bitte denke daran|denk daran|remember)[,:! ]/i.test(text)) {
        // Nur das vollständige Schutzbanner, bis zum Ende des Hilfelinks.
        let block = '';
        for (let j = i; j < Math.min(i + 8, zeilen.length) && !zeilen[j].blase; j++) {
          block += ' ' + texte[j];
          if (/(sicher bezahlen|secure payment)/i.test(block) && /(?:privaten? daten|personal data)/i.test(block) &&
              /(?:mehr erfahren|learn more)$/i.test(block)) {
            for (let k = i; k <= j; k++) aus.add(k);
            break;
          }
        }
      }
      if (/^(?:vorsicht bei bildschirmfotos|beware of screenshots)/i.test(text)) {
        // Ein Warnkasten kann IN einer Nachricht stecken. Den Folgebeitrag behalten.
        let block = '';
        for (let j = i; j < Math.min(i + 10, zeilen.length); j++) {
          block += ' ' + texte[j];
          if (zeilen[j].blase && !selbeBlase(z.blase, zeilen[j].blase)) break;
          if (/(betrüger|scammers)/i.test(block) && /^(bild anzeigen|show image)$/i.test(texte[j])) {
            for (let k = i; k <= j; k++) aus.add(k);
            break;
          }
        }
      }
    }
    return aus;
  }

  function nachrichten(zeilen, bild) {
    const liste = [];
    const sortiert = zeilen.filter(z => typeof z.text === 'string' && z.text.trim() &&
      [z.links, z.rechts, z.oben, z.hoehe].every(Number.isFinite) && z.hoehe > 0)
      .sort((a, b) => a.oben - b.oben || a.links - b.links);
    const meta = oberflaeche(sortiert);
    let letzte, beitrag, beitragsBlase;
    for (const [i, z] of sortiert.entries()) {
      const text = z.text.trim(), b = z.blase;
      const ausgeblendet = meta.has(i);
      const seite = b ? (b.links + b.rechts > 1 ? 'rechts' : 'links') :
        z.rechts < .7 && z.links < .18 ? 'links' : z.links > .3 && z.rechts > .82 ? 'rechts' : '';
      const rolle = !ausgeblendet && b?.sicherheit === 100 ?
        (b.farbe === 'gruen' && seite === 'rechts' ? 'ich' :
          b.farbe === 'grau' && seite === 'links' ? 'andere' : 'offen') : 'offen';
      // Ein separat gelesenes Avatarzeichen kann zwischen zwei Zeilen
      // derselben Blase liegen. Es soll den Beitrag nicht zerteilen.
      const fortsetzung = !ausgeblendet && selbeBlase(beitragsBlase, b);
      const vor = fortsetzung ? beitrag : liste.at(-1);
      const abstand = letzte && z.oben - letzte.oben - letzte.hoehe;
      const hoehe = letzte && Math.min(z.hoehe, letzte.hoehe);
      const umbruch = vor && !b && !letzte.blase && abstand >= -.25 * hoehe && abstand < .62 * hoehe &&
        Math.abs(z.links - letzte.links) < .024 && vor.text !== text && !(vor.seite && seite && vor.seite !== seite);
      if (vor && vor.meta === ausgeblendet && (fortsetzung || selbeBlase(letzte.blase, b) || umbruch)) {
        const link = /https?:\/\/\S+[/=?&._-]$/i.test(vor.text) && /^\S+$/.test(text);
        vor.text += (link ? '' : ' ') + text;
        vor.unsicher ||= !!z.unsicher || link;
        if (vor.von !== rolle) vor.von = 'offen';
      } else {
        liste.push({ bild, text, seite, von: rolle, unsicher: !!z.unsicher, meta: ausgeblendet, ausgeblendet });
      }
      if (!ausgeblendet) {
        beitrag = fortsetzung ? vor : liste.at(-1);
        beitragsBlase = b;
      }
      letzte = z;
    }
    return liste;
  }

  function analysierbar(e, bestaetigt) {
    return e.von !== 'ich' || (!e.manuell && !bestaetigt);
  }

  // Nur eindeutige längere Folgen am Bildwechsel ausblenden. Die Originalzeilen
  // bleiben bis zum Verwerfen oder Analysieren im Speicher und sind wiederherstellbar.
  function anfuegen(liste, seite) {
    const neu = seite.filter(e => !e.meta);
    const gleich = (a, b) => a.text === b.text && a.seite === b.seite && a.von === b.von && !a.geaendert && !a.unsicher && !b.unsicher;
    const vorher = liste.filter(e => !e.meta && !e.ausgeblendet && e.bild === liste.at(-1)?.bild);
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
    liste.push(...seite);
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
    let bestaetigt = false;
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
      bestaetigt = false;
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
      const text = sichtbar.map(e => analysierbar(e, bestaetigt) ? e.text.trim() : '>').join('\n');
      if (!sichtbar.some(e => analysierbar(e, bestaetigt)) || text.length > 48000) {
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
      function kennzeichne() {
        bereich.dataset.von = e.von;
        info.textContent = [t('ocrBild') + ' ' + e.bild,
          e.von === 'offen' ? t('ocrOffen') : !e.manuell && t('ocrAutomatisch'),
          e.unsicher && t('ocrSchwach'), e.doppelt && t('ocrDoppelt')].filter(Boolean).join(' · ');
      }
      auswahl.onchange = () => {
        e.von = auswahl.value;
        e.manuell = e.geaendert = true;
        kennzeichne();
      };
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
      kennzeichne();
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
        if (sichtbar.some(e => !e.manuell && e.von === 'ich')) {
          const label = element('label');
          label.className = 'ocr-layout';
          const schalter = element('input');
          schalter.type = 'checkbox';
          schalter.checked = bestaetigt;
          schalter.onchange = () => { bestaetigt = schalter.checked; };
          label.append(schalter, element('span', 'ocrLayout'));
          box.append(label);
        }
        if (liste.some(e => e.meta && e.ausgeblendet)) {
          box.append(knopf('ocrMetadaten', () => {
            for (const e of liste) if (e.meta) e.ausgeblendet = false;
            zeichne();
          }, 'ocr-zeigen'));
        }
        if (liste.some(e => e.doppelt && e.ausgeblendet)) {
          box.append(element('p', 'ocrReduziert'), knopf('ocrWieder', () => {
            for (const e of liste) if (e.doppelt) e.ausgeblendet = false;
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
  AC.chatbilder = { erzeuge, nachrichten, anfuegen, analysierbar };
})();
