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

  // Ein Warnkasten kann samt umrandeter Schaltfläche in einer Blase stecken.
  // Nur bekannte Abschnitte abtrennen. Links und beliebige Aussagen zu
  // einem Bild dürfen nicht wegen eines einzelnen Wortes verschwinden.
  function fremdziel(text) {
    const { funde, unsicher } = linkPruefung(text);
    return unsicher || funde.some(f => f.stufe !== 'echt');
  }

  function plattform(zeilen) {
    const kopf = /^(?:vorsicht bei bildschirmfotos|beware of screenshots)[.!:]?$/i;
    const hilfe = /(?:mehr erfahren|learn more)[.!]?(?:\s+https?:\/\/\S+)?$/i;
    const knopf = /^[\s(\[|<«]*\b(?:bild anzeigen|show image)\b[\s)\]|>»]*$/i;
    const gesamt = [];
    for (const z of zeilen) {
      // Sind Knopf und Text in einer OCR-Zeile verbunden, nur am sichtbaren
      // Rahmen trennen. Beide Teile bleiben zum Prüfen zugänglich.
      const m = z.text.match(/^(\s*[(\[|]\s*(?:bild anzeigen|show image)\s*[)\]|])\s+(.+)$/i);
      const davor = gesamt.slice(-12).some(v => kopf.test(v.text.trim()) &&
        z.oben - v.oben < .75 && (!z.blase || selbeBlase(z.blase,v.blase)));
      if (m && davor) {
        gesamt.push({...z, text:m[1], unsicher:true});
        gesamt.push({...z, text:m[2], unsicher:true});
      } else gesamt.push({...z});
    }
    const text = gesamt.map(z => z.text.trim().replace(/\s+/g,' '));
    for (let i = 0; i < gesamt.length; i++) {
      const start = gesamt[i];
      if (start.system || start.blase?.farbe === 'gruen') continue;
      const titel = kopf.test(text[i]);
      const ausschnitt = /^(?:betr[uü]ger nutzen sie oft|scammers often use)/i.test(text[i]);
      if (!titel && !ausschnitt) continue;
      let block = titel ? '' : text[i], ende = -1, taste = -1;
      for (let j = i + 1; j < Math.min(i + 13, gesamt.length); j++) {
        const z = gesamt[j], vor = gesamt[j - 1];
        const abstand = z.oben - vor.oben - vor.hoehe;
        const button = knopf.test(text[j]);
        if (abstand > (button ? .16 : .11) || z.oben - start.oben > .75 || z.links > .58) break;
        const innen = start.blase && z.blase && z.blase.links >= start.blase.links &&
          z.blase.rechts <= start.blase.rechts && z.oben < start.blase.unten;
        if (z.blase && !selbeBlase(z.blase,start.blase) && !(button && innen)) break;
        if (button) {
          if (!start.blase || z.oben < start.blase.unten) taste = j;
          break;
        }
        if (ende >= 0 || abstand > .065 || (start.blase && z.oben >= start.blase.unten)) break;
        block += ' ' + text[j];
        if (hilfe.test(text[j])) ende = j;
      }
      const hinweis = /(?:betr[uü]ger|scammers)/i.test(block) &&
        /(?:privaten? daten|sicher bezahlen|personal data|secure payment)/i.test(block);
      // Ein deutlich abgegrenzter Knopf mit passender Überschrift genügt
      // auch bei fehlerhafter OCR im Mittelteil.
      if (fremdziel(block)) {
        start.unsicher = start.grenze = true;
        continue;
      }
      if ((hinweis && ende >= 0 && (titel || taste >= 0)) ||
          (titel && taste >= 0 && /betr[uü]ger|scammers/i.test(block))) {
        const bis = taste >= 0 ? taste : ende;
        for (let j = i; j <= bis; j++) gesamt[j].system = j === taste ? 'taste' : 'warnung';
      } else {
        start.unsicher = true;
        start.grenze = true;
      }
    }
    for (let i = 0; i < gesamt.length; i++) {
      const z = gesamt[i];
      if (z.system || !knopf.test(text[i])) continue;
      const vor = gesamt[i-1], nach = gesamt[i+1];
      // Tesseract liest Umrandungen häufig als Klammern. Eine getrennte,
      // zentrierte Taste kann dabei ganz ohne eigene Blasenzuordnung ankommen.
      const b = nach?.blase;
      const eingebettet = b?.farbe === 'grau' && z.oben > b.oben && z.oben + z.hoehe < b.unten &&
        Math.abs(z.links + z.rechts - b.links - b.rechts) < .14 &&
        nach.oben - z.oben - z.hoehe > .045 && /^[([]/.test(text[i]);
      if (eingebettet && (!z.blase || vor?.system === 'warnung')) z.system = 'taste';
    }
    return gesamt;
  }

  // Eine Kachel kann oben oder unten mitten durch die Blase laufen. Nur
  // eine vollständig erkannte zweite Ansicht derselben Fläche darf sie belegen.
  function kacheln(zeilen) {
    const ganz = zeilen.map(z => z.blase).filter(b => b?.sicherheit === 100);
    for (const z of zeilen) {
      const b = z.blase;
      if (!b?.innen || b.sicherheit !== 85) continue;
      const treffer = ganz.find(v => selbeBlase(b,v) && v.oben <= b.oben + .006 && v.unten >= b.unten - .006 &&
        (Math.abs(v.oben-b.oben) < .006 || Math.abs(v.unten-b.unten) < .006) &&
        z.oben >= v.oben && z.oben + z.hoehe <= v.unten);
      if (treffer) {
        z.blase = treffer;
        continue;
      }
      // Bei längeren Blasen können beide Kacheln angeschnitten sein.
      // Zwei gegenüberliegende Innenkanten mit gemeinsamer Überlappung
      // belegen zusammen beide Außenkanten. Echte Bildränder zählen nie.
      if (!b.untenOffen || b.obenOffen || b.oben <= 0) continue;
      const ende = zeilen.find(v => v.blase?.innen && v.blase.sicherheit === 85 &&
        v.blase.obenOffen && !v.blase.untenOffen && selbeBlase(b,v.blase) &&
        b.oben < v.blase.oben && b.unten < v.blase.unten && v.blase.unten < z.bildhoehe &&
        b.unten-v.blase.oben > .10)?.blase;
      if (!ende) continue;
      const verbunden = {...b, unten:ende.unten, sicherheit:100, innen:false, untenOffen:false};
      for (const v of zeilen) {
        const a = v.blase;
        if (a?.innen && selbeBlase(b,a) && (a.oben === b.oben && a.unten === b.unten ||
            a.oben === ende.oben && a.unten === ende.unten)) v.blase = verbunden;
      }
    }
  }

  // Bei einem Bildanschnitt fehlt die Karte über der Fußzeile. Das Datum
  // und der vollständige Plattformtext müssen dann zusammenpassen. OCR kann
  // den Trennpunkt mehrfach lesen oder die Zeile in Textstücke aufteilen.
  const automatisch = /^(?:(?:mo|di|mi|do|fr|sa|so)\.?\s*)?(?:0?[1-9]|[12]\d|3[01])\.\s*(?:0?[1-9]|1[0-2])\.\s*(?:\d{4}|\d{2})(?:\s*[+•·».-]){0,3}\s*automatische\s+nachricht$/i;
  function automatischeFusszeilen(zeilen) {
    for (let i=0; i<zeilen.length; i++) {
      const start = zeilen[i];
      if (!/\d/.test(start.text)) continue;
      let text = '';
      for (let j=i; j<Math.min(i+3,zeilen.length); j++) {
        const z = zeilen[j], vor = zeilen[j-1];
        if (z.blase || z.system || z.grenze || z.karte?.taste) break;
        if (j>i) {
          const dy = (z.oben-vor.oben)/vor.hoehe;
          const daneben = dy < .55 && z.links >= vor.rechts-.02 && z.links-vor.rechts < .1;
          const darunter = dy >= .65 && dy < 1.8 &&
            (Math.abs(z.rechts-vor.rechts)<.06 || Math.abs(z.links-start.links)<.06);
          if (!daneben && !darunter) break;
        }
        text += (j===i ? '' : ' ') + z.text.trim();
        if (!automatisch.test(text)) continue;
        for (let k=i; k<=j; k++) zeilen[k].system = 'meta';
        i = j;
        break;
      }
    }
  }

  // Karten sind breite, zusammenhängende Flächen. Text allein kann sie
  // nicht belegen. Eine echte Blase oder ein fremder Link unterbricht die Zuordnung.
  function systemkarten(zeilen) {
    const rand = /^(?:[(\[|<«]\s*[>»)\]|]|[A-Z]{1,2}\s*[>»])$/u;
    const innen = (k,z) => z && !z.blase && !z.system && z.karte &&
      Math.min(k.unten,z.karte.unten) > Math.max(k.oben,z.karte.oben);
    for (let i=0; i<zeilen.length; i++) {
      const start = zeilen[i], k = start.karte;
      if (!k || k.taste || start.blase || start.system || (start.links > .21 && !rand.test(start.text.trim()))) continue;
      let j = i + 1;
      while (j < i+40 && innen(k,zeilen[j]) && zeilen[j].oben - start.oben < 1.55 &&
        zeilen[j].oben - zeilen[j-1].oben - zeilen[j-1].hoehe < .20) j++;
      const gruppe = zeilen.slice(i,j);
      const text = gruppe.map(z => z.text.trim()).join(' ').replace(/\s+/g,' ').replace(/^[^\p{L}\d]+/u,'');
      let art;
      if (k.oben < .35 && /^handle unkompliziert und geschützt mit unserer .?sicher bezahlen.?[- ]funktion\b/i.test(text) &&
          /\b(?:visa|pay|mastercard)\b/i.test(text) && gruppe.at(-1).oben > start.oben + .05) {
        art = 'ocrBanner';
      } else if (/^danke für deine bewertung[.!]?\s+wir haben deine bewertung für .{1,65} gespeichert[.!]?$/i.test(text) &&
          gruppe.length >= 2 && k.unten-k.oben < .42) {
        art = 'ocrBewertung';
      } else if (/^bezahlung angefragt\b/i.test(text) && /\d\s*€/.test(text) &&
          /\bbetrag\b.*käuferschutz.*versand/i.test(text) &&
          /(?:angebot läuft nach \d+ stunden ab|schützen wir dich und deine daten)/i.test(text)) {
        art = 'ocrZahlung';
      } else if (/^anfrage abgelehnt\b.*preisvorschlag.*abgelehnt.*neuen preis vorschlagen[.!]?$/i.test(text) &&
          gruppe.some(z => z.karte.taste && z.links > .16 && z.rechts < .88)) {
        art = 'ocrAblehnung';
      }
      if (!art) continue;
      const link = linkPruefung(text);
      if (link.funde.length || link.unsicher) continue;
      // Rahmenreste nur direkt am Kartenrand und ohne eigene Blase einbeziehen.
      const neben = z => z && !z.blase && !z.system && !z.karte;
      let anfang = i;
      const vor = zeilen[i-1];
      if (neben(vor) && rand.test(vor.text.trim()) && Math.abs(k.oben-vor.oben) < .05) anfang--;
      if (art === 'ocrZahlung' || art === 'ocrAblehnung') {
        const ende = zeilen[j-1].karte.taste ? k.unten : zeilen[j-1].karte.unten;
        const fuss = neben(zeilen[j]) && rand.test(zeilen[j].text.trim()) ? j+1 : j;
        const z = zeilen[fuss];
        if (neben(z) && z.links > .25 && Math.abs(z.oben-ende) < .08 &&
            (automatisch.test(z.text.trim()) || /^automatische\s+nachricht$/i.test(z.text.trim()))) j = fuss+1;
      }
      for (let n=anfang; n<j; n++) {
        zeilen[n].system = art;
        zeilen[n].gruppe = i;
      }
      i = j-1;
    }
  }

  // Die festen Leisten liegen außerhalb des scrollbaren Gesprächs.
  // Auch eine Zeile mit demselben Text in einer Blase bleibt ein Beitrag.
  function bildschirm(zeilen) {
    const h = zeilen[0]?.bildhoehe;
    if (!Number.isFinite(h) || h < 1.15) return;
    const oben = zeilen.filter(z => !z.blase && !z.system && z.karte?.oben === 0 &&
      z.karte.unten >= .21 && z.karte.unten < .73 && z.oben < .32 && !fremdziel(z.text));
    const status = oben.filter(z => z.oben < .145);
    const titel = oben.filter(z => z.oben >= .145 && z.rechts > .24);
    const eingabe = zeilen.find(z => !z.blase && !z.system && z.karte && !z.karte.taste &&
      z.karte.oben > h-.39 && z.karte.unten > h-.21 && z.karte.unten-z.karte.oben < .235 &&
      z.links < .32 && z.rechts < .7 && /^[^\p{L}\d]{0,8}(?:nachricht|message|nachricht schreiben)[^\p{L}\d]{0,6}$/iu.test(z.text.trim()));
    const werbung = zeilen.some(z => z.system === 'ocrBanner');
    const kopf = status.length && titel.length && (eingabe || werbung);
    if (kopf) {
      for (const z of oben) {
        z.system = 'meta';
        z.kopf = true;
      }
    }
    if (!eingabe || !(kopf || werbung || zeilen.some(z => z.blase))) return;
    eingabe.system = 'meta';
    eingabe.eingabe = true;
    const rand = eingabe.karte.oben;
    for (const z of zeilen) {
      if (z.blase || z.system || fremdziel(z.text)) continue;
      const symbol = z.text.trim().length <= 4 && (z.unsicher || !/[\p{L}\d]/u.test(z.text));
      if (symbol && (z.links > .78 || z.rechts < .18) && z.oben >= rand && z.oben < eingabe.karte.unten) {
        z.system = 'fragment';
      }
      // Am unteren Rand bleibt gelegentlich nur ein Stück des Avatars
      // zwischen automatischer Fußzeile und Eingabefeld übrig.
      if (symbol && !z.karte && z.oben > rand-.065 && z.oben < rand && z.hoehe < .055 &&
          z.links < .18 && z.rechts < .65 && zeilen.some(v => v.system === 'ocrAblehnung' &&
            v.oben < z.oben && z.oben-v.oben < .15)) z.system = 'fragment';
    }
    // Nur ein abgeschnittener Kartenkopf direkt an der festen Eingabe.
    // Andere Betragstexte und unvollständige Beiträge bleiben bearbeitbar.
    const rest = zeilen.filter(z => !z.system && !z.blase && z.karte && !z.karte.taste &&
      z.karte.unten <= rand && rand-z.karte.unten < .06 && z.karte.oben > rand-.38);
    if (rest.length >= 1 && rest.length <= 2 && rest.every(z => z.links < .20) &&
        /^[^\p{L}\d]{0,4}bezahlung angefragt(?:\s+\d{1,6}[.,]\d\d\s*€)?$/iu.test(rest.map(z=>z.text.trim()).join(' '))) {
      for (const z of rest) {
        z.system = 'ocrZahlung';
        z.gruppe = zeilen.indexOf(rest[0]);
        z.anschnitt = true;
      }
    }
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
      if (z.system) aus.add(i);
      if (aus.has(i) && !z.system && fremdziel(text)) {
        aus.delete(i);
        z.unsicher = true;
      }
      // Im Profilbereich können Symbole als einzelner senkrechter Strich
      // gelesen werden. Niemals aus einer erkannten Blase oder mitten im Chat lösen.
      const imKopf = !z.blase && i < erste && profil >= 0 && angaben.some(Boolean);
      const strich = /^[Il|¦]$/u.test(text) && z.rechts - z.links <= .045;
      const nachbar = [texte[i-1],texte[i+1]].some(t =>
        /^(automatische nachricht|automated message|automatic message)$/i.test(t));
      const symbolrest = /^(?:[\\|¦/]\s*)[\p{L}]{1,2}$/u.test(text);
      if (imKopf && ((strich && (z.unsicher || nachbar || aus.has(i))) || (symbolrest && z.unsicher))) {
        z.system = 'fragment';
        aus.add(i);
      }
    }
    return aus;
  }

  function nachrichten(zeilen, bild) {
    const liste = [];
    const sortiert = plattform(zeilen.filter(z => typeof z.text === 'string' && z.text.trim() &&
      [z.links, z.rechts, z.oben, z.hoehe].every(Number.isFinite) && z.hoehe > 0)
      .sort((a, b) => a.oben - b.oben || a.links - b.links));
    kacheln(sortiert);
    systemkarten(sortiert);
    automatischeFusszeilen(sortiert);
    bildschirm(sortiert);
    const meta = oberflaeche(sortiert);
    const eingabe = sortiert.find(z => z.eingabe)?.karte.oben;
    const kopf = sortiert.find(z => z.kopf)?.karte.unten;
    let letzte, beitrag, beitragsBlase;
    for (const [i, z] of sortiert.entries()) {
      const text = z.text.trim(), b = z.blase;
      const ausgeblendet = meta.has(i);
      // Preisprüfung ist eine Vorsichtsmaßnahme, kein schwacher OCR-Messwert.
      // Im Kleinbildtest blieb bei „Für …“ nur der Zahlenwert erhalten.
      // Ohne Währungszeichen nur enge Preisformulierungen zur Sichtprüfung anbieten.
      const betrag = /\d\s*(?:€|EUR\b)|€\s*\d/i.test(text) ||
        /^(?:für|for|preis:?|price:?)\s+\d{2,6}(?:[.,]\d{1,2})?[?!.]?$/i.test(text);
      const textUnsicher = !!z.unsicher || !!z.grenze ||
        (!b && (/^[Il|¦]$/u.test(text) || /^[!?|\\/]\s+[!?|\\/]$/u.test(text)));
      const system = z.system || (ausgeblendet ? 'meta' : '');
      const seite = b ? (b.links + b.rechts > 1 ? 'rechts' : 'links') :
        z.rechts < .7 && z.links < .18 ? 'links' : z.links > .3 && z.rechts > .82 ? 'rechts' : '';
      const rolle = !ausgeblendet && b?.sicherheit === 100 ?
        (b.farbe === 'gruen' && seite === 'rechts' ? 'ich' :
          b.farbe === 'grau' && seite === 'links' ? 'andere' : 'offen') : 'offen';
      // Ein separat gelesenes Avatarzeichen kann zwischen zwei Zeilen
      // derselben Blase liegen. Es soll den Beitrag nicht zerteilen.
      const fortsetzung = !ausgeblendet && !z.grenze && !beitrag?.grenze && selbeBlase(beitragsBlase, b);
      const vor = fortsetzung ? beitrag : liste.at(-1);
      const abstand = letzte && z.oben - letzte.oben - letzte.hoehe;
      const hoehe = letzte && Math.min(z.hoehe, letzte.hoehe);
      const umbruch = vor && !b && !letzte.blase && abstand >= -.25 * hoehe && abstand < .62 * hoehe &&
        Math.abs(z.links - letzte.links) < .024 && vor.text !== text && !(vor.seite && seite && vor.seite !== seite);
      const karte = z.gruppe != null && vor?.gruppe === z.gruppe;
      if (vor && vor.system === system && vor.gruppe === z.gruppe && !z.grenze && !vor.grenze &&
          (karte || fortsetzung || selbeBlase(letzte.blase, b) || umbruch || system === 'warnung')) {
        // Nur den Pfad fortsetzen. Keine Domain aus zwei Bruchstücken bilden.
        const link = /https?:\/\/[^/\s]+\/(?:\S*[/=?&._-])?$/i.test(vor.text) && /^\S+$/.test(text) &&
          !/^(?:https?:\/\/|www\.)/i.test(text) && !AC.chatpruefung.linkHinweise(text).length;
        vor.text += (karte ? '\n' : link ? '' : ' ') + text;
        vor.textUnsicher ||= textUnsicher || link;
        vor.betrag ||= betrag;
        vor.unten = Math.max(vor.unten, z.oben + z.hoehe);
        if (!ausgeblendet && vor.von !== rolle) vor.von = 'offen';
      } else {
        liste.push({ bild, text, gruppe:z.gruppe, anschnitt:z.anschnitt, bildhoehe:z.bildhoehe,
          randOben:b && (b.oben === 0 || Math.abs(b.oben-kopf)<.012),
          randUnten:b && (b.unten >= z.bildhoehe-.006 || Math.abs(b.unten-eingabe)<.035),
          links:b?.links, rechts:b?.rechts, seite, von: ausgeblendet ? null : rolle, textUnsicher, betrag, system, grenze: z.grenze,
          oben:z.oben, unten:z.oben + z.hoehe, meta: ausgeblendet, ausgeblendet });
      }
      if (system === 'meta' && beitrag && z.oben-beitrag.unten < .10 && /^\d{1,2}:\d{2}/.test(text)) beitrag.zeit = text;
      if (!ausgeblendet) {
        beitrag = fortsetzung ? vor : liste.at(-1);
        beitragsBlase = b;
      }
      letzte = z;
    }
    return liste;
  }

  // Die Einstufung stammt ausschließlich aus der Chatprüfung. Lesefehler
  // markieren, ohne fehlende Zeichen, Endungen oder Ziele zu erraten.
  function linkPruefung(text, bild = false) {
    const funde = AC.chatpruefung.linkHinweise(text);
    const schema = /\b(?:hxxps?:|https?:\s*\/{0,2}(?:\s|$)|www\s*\.?(?:\s|$))/i;
    const getrennt = /\b(?:kleinanzeigen|paypal|dhl)(?:\s+\.\s*|\.\s+|\s*)(?:de|com)\b/i;
    const abbruch = /(?:\b(?:https?:\/\/|www\.)[^\s/]{0,255}(?:…|\.\.\.|[-.]$|\.\s+\w)|\b[\w-]{1,63}\s*(?:\[\.\]|\(dot\))\s*[\w-]+|\b[\w-]{1,63}\s+\.[a-z]{2,}\b)/i;
    const fragment = schema.test(text) || abbruch.test(text) || getrennt.test(text) ||
      funde.some(f => (!f.host.includes('.') && f.grund !== 'ip') || /\.[a-z]$/i.test(f.host)) ||
      (!funde.length && /\bhttps?:\/\//i.test(text));
    const unsicher = fragment || (bild && funde.length > 0);
    return { funde, unsicher };
  }

  function pruefbedarf(e) {
    const sichtbar = !e.meta && !e.ausgeblendet;
    const absender = sichtbar && e.von === 'offen';
    const text = sichtbar && !!(e.textUnsicher || e.betrag);
    const doppelt = sichtbar && !!e.doppelt;
    const hinweis = absender ? (text ? 'ocrBeides' : 'ocrAbsender') :
      text ? (e.betrag && !e.textUnsicher ? 'ocrBetrag' : 'ocrTextHinweis') : '';
    return { absender, text, doppelt, hinweis };
  }

  function analysierbar(e, bestaetigt) {
    const { text, doppelt } = pruefbedarf(e);
    return !e.meta && !e.ausgeblendet && (e.von !== 'ich' || (!e.manuell && (!bestaetigt || text || doppelt)));
  }

  // Keine Texte oder Rollen in Ergebnis und Teilen übernehmen. Jede Zeile
  // behält die Grenzen ihrer Nachricht, auch nach einer manuellen Korrektur.
  function kontext(sichtbar, bestaetigt) {
    return sichtbar.flatMap((e,i) => {
      const auslassen = !analysierbar(e,bestaetigt);
      const vor = sichtbar[i-1];
      const antwort = vor?.von === 'ich' && e.von === 'andere' && !vor.textUnsicher &&
        !e.textUnsicher && AC.chatpruefung.schutzAngebot(vor.text);
      return (auslassen ? ['>'] : e.text.trim().split(/[\r\n]+/)).map((_,j) => ({
        von:e.von, auslassen, unsicher:!!(e.textUnsicher || e.doppelt), antwort:!!antwort && j===0
      }));
    });
  }

  function alsMetadaten(e) {
    e.system = 'meta';
    e.gruppe = undefined;
    e.von = null;
    e.meta = e.ausgeblendet = true;
  }

  // Die Auswahlreihenfolge bleibt maßgeblich. Nur die Naht vergleichen,
  // niemals gleiche Formulierungen im gesamten Gespräch entfernen.
  function anfuegen(liste, seite) {
    const davor = liste.filter(e => e.bild === liste.at(-1)?.bild);
    for (const e of seite) {
      if (e.system === 'ocrBanner' && liste.some(v => v.system === e.system)) alsMetadaten(e);
      if (e.system === 'ocrZahlung' && !e.anschnitt) {
        const teil = davor.find(v => v.anschnitt && v.system === 'ocrZahlung');
        const summe = teil?.text.match(/\d+[.,]\d\d\s*€/);
        if (summe && e.text.replace(/\s/g,'').includes(summe[0].replace(/\s/g,'')) &&
            e.oben < .85 && !davor.some(v => !v.meta && v.oben > teil.oben)) alsMetadaten(teil);
      }
    }
    const neu = seite.filter(e => !e.meta);
    const vorher = davor.filter(e => !e.meta && !e.ausgeblendet);
    const gleich = (a,b) => a.text === b.text && a.seite === b.seite && a.von === b.von &&
      !a.geaendert && !pruefbedarf(a).text && !pruefbedarf(b).text &&
      (!a.zeit || !b.zeit || a.zeit === b.zeit);
    for (let n = Math.min(vorher.length, neu.length); n > 0; n--) {
      const folge = neu.slice(0,n), alt = vorher.slice(-n);
      if (!folge.every((e,i) => gleich(alt[i],e))) continue;
      const versatz = alt[0].oben - folge[0].oben;
      const passend = folge.every((e,i) => Math.abs(alt[i].oben-e.oben-versatz) < .035 &&
        (!Number.isFinite(e.links) || (Math.abs(e.links-alt[i].links) < .025 && Math.abs(e.rechts-alt[i].rechts) < .025)));
      const einzeln = n === 1 && versatz > .12 && alt[0].zeit && alt[0].zeit === folge[0].zeit &&
        alt[0].oben > alt[0].bildhoehe * .52 && folge[0].oben < folge[0].bildhoehe * .46 &&
        folge[0].von !== 'offen' && folge[0].text.length >= 32;
      const eindeutig = passend && (einzeln || (n >= 2 && folge.every(e => e.text.length >= 8) &&
        new Set(folge.map(e => e.text)).size === n && folge.reduce((s,e) => s+e.text.length,0) >= 48)) &&
        folge.every(e => vorher.filter(v => v.text === e.text).length === 1 && neu.filter(v => v.text === e.text).length === 1);
      for (const e of folge) {
        e.doppelt = true;
        e.ausgeblendet = !!eindeutig;
      }
      break;
    }
    // Nur ein nachweislich angeschnittener Rand mit langer, exakter
    // Teilfolge wird durch die vollständige Blase ersetzt. Manuelle
    // Korrekturen und zweifelhafte Wortübergänge bleiben unangetastet.
    const a = vorher.at(-1), b = neu[0];
    if (a && b && !a.geaendert && !b.doppelt && a.seite === b.seite &&
        Math.abs(a.links-b.links) < .02 && Math.abs(a.rechts-b.rechts) < .02 &&
        !a.textUnsicher && !b.textUnsicher && (!a.zeit || !b.zeit || a.zeit === b.zeit)) {
      if (a.randUnten && !b.randOben && b.von !== 'offen' && a.text.length >= 24 &&
          b.text.startsWith(a.text+' ')) a.doppelt = a.ausgeblendet = true;
      if (b.randOben && !a.randUnten && a.von !== 'offen' && b.text.length >= 24 &&
          a.text.endsWith(' '+b.text)) b.doppelt = b.ausgeblendet = true;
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

    // Ausschließlich in der Test-App. Keine Texte, Bildkennungen oder Adressen
    // aufbewahren. Beim Öffnen die tatsächlich gerenderte Ansicht prüfen.
    const diagnose = element('details');
    diagnose.id = 'ocr-diagnose';
    const kopf = element('summary'), werte = element('dl');
    diagnose.append(kopf, werte);
    wurzel.before(diagnose);
    let bilanz;
    function zaehle(sichtbar) {
      return {
        ocrBilder: bild,
        ocrBeitraege: sichtbar.length,
        ocrSystemteile: liste.filter(e => e.meta).length,
        ocrUnklar: sichtbar.filter(e => e.von === 'offen').length,
        ocrLesefehler: sichtbar.filter(e => e.textUnsicher).length,
        ocrGeprueft: sichtbar.filter(e => analysierbar(e,bestaetigt)).length
      };
    }
    function zeigeDiagnose() {
      werte.replaceChildren();
      if (!diagnose.open) return;
      const daten = bilanz || zaehle(liste.filter(e => !e.meta && !e.ausgeblendet && e.text.trim()));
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

    function linkAnzeige(ziel, text, bild, von, nummer) {
      const { funde, unsicher } = linkPruefung(text,bild);
      if (!funde.length && !unsicher) return;
      const details = element('details');
      details.className = 'ocr-adressen';
      if (von) details.dataset.von = von;
      const kopf = element('summary');
      const art = { falsch:'ocrVerdaechtig', fremd:'ocrFremd', kurz:'ocrKurz',
        echt:'ocrKleinanzeigen', paypal:'ocrPaypal', paket:'ocrPaket' };
      const gefunden = new Set(funde.map(f => f.stufe));
      const stufe = ['falsch','kurz','fremd','echt','paypal','paket'].find(w => gefunden.has(w));
      const titel = unsicher && !['falsch','kurz','fremd'].includes(stufe) ? 'ocrAdresse' : art[stufe];
      if (stufe === 'falsch') details.classList.add('ocr-rot');
      else if (unsicher || gefunden.has('kurz') || gefunden.has('fremd')) details.classList.add('ocr-unklar');
      kopf.textContent = (nummer ? t('ocrZeile') + ' ' + nummer + ' · ' : '') + t(titel);
      if (funde.length === 1) {
        if (titel === 'ocrAdresse') kopf.textContent = kopf.textContent.replace(/\.$/,'');
        kopf.append(' · ',funde[0].host);
      }
      if (funde.length > 1) kopf.append(' (' + funde.length + ')');
      details.append(kopf);
      if (unsicher && titel !== 'ocrAdresse') details.append(element('p','ocrAdresse'));
      for (const f of funde) {
        const p = element('p');
        const key = unsicher && ['echt','paypal','paket'].includes(f.stufe) ? 'ocrGelesen' : art[f.stufe];
        p.textContent = f.host + ' · ' + t(key);
        if (f.stufe === 'falsch') p.className = 'ocr-rot';
        details.append(p);
      }
      if (bild && unsicher) details.append(element('p','ocrVergleich'));
      details.append(element('p','ocrGrenzen'));
      ziel.append(details);
    }

    const adressen = element('div');
    chat.feld.after(adressen);
    function vorschau() {
      adressen.replaceChildren();
      chat.feld.value.split(/\r?\n/).forEach((text,i) => {
        if (text.trim()) linkAnzeige(adressen,text,false,null,i+1);
      });
    }
    chat.feld.addEventListener('input',vorschau);

    function leere() {
      bilanz = null;
      diagnose.open = false;
      werte.replaceChildren();
      adressen.replaceChildren();
      lauf++;
      schliesse();
      sprung = {};
      if (arbeitet || geteilt || bild || meldung) nativ.verwerfen().catch(() => {});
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
      const sichtbar = liste.filter(e => !e.meta && !e.ausgeblendet && e.text.trim());
      // Die bestehende Zitatgrenze trennt Antworten vor und nach einem eigenen Beitrag.
      const text = sichtbar.map(e => analysierbar(e, bestaetigt) ? e.text.trim() : '>').join('\n');
      if (!sichtbar.some(e => analysierbar(e, bestaetigt)) || text.length > 48000) {
        meldung = text.length > 48000 ? 'ocrVoll' : 'ocrLeer';
        zeichne();
        box.querySelector('[role=status]')?.focus();
        return;
      }
      const rollen = kontext(sichtbar,bestaetigt);
      const zahlen = zaehle(sichtbar);
      leere();
      box.hidden = true;
      const ergebnis = chat.analysiere(text,rollen);
      bilanz = { ...zahlen, ocrAntwortbezug: rollen.some(r => r.antwort),
        ocrBerechnet: !!ergebnis?.hinweise?.includes('ZahlungOffen') };
    }

    function icon(name) {
      const pfade = {
        plus:'M12 5v14M5 12h14', hoch:'M12 20V4m-7 7 7-7 7 7', runter:'M12 4v16m-7-7 7 7 7-7',
        bild:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M3 16l6-6 6 6 3-3 3 3M16 8h.1',
        schild:'M12 2 3.5 6v5q0 7 8.5 11 8.5-4 8.5-11V6ZM12 8v4m0 4h.01',
        weg:'M3 6h18M9 6V3h6v3m-10 0 1.5 15h11L19 6M10 10v7m4-7v7',
        info:'M12 3a9 9 0 1 0 .01 0M12 8v5m0 3h.01'
      };
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns,'svg'), path = document.createElementNS(ns,'path');
      svg.setAttribute('viewBox','0 0 24 24');
      svg.setAttribute('aria-hidden','true');
      svg.setAttribute('class','ocr-icon');
      path.setAttribute('d',pfade[name]);
      svg.append(path);
      return svg;
    }

    const rollen = { andere:'ocrAndere', offen:'ocrOffen', ich:'ocrIch' };
    let dialog, abbrechen, sprung = {};
    function schliesse() {
      if (!dialog) return;
      window.visualViewport?.removeEventListener('resize', passeAn);
      window.visualViewport?.removeEventListener('scroll', passeAn);
      dialog.close();
      dialog.remove();
      dialog = abbrechen = null;
    }
    // Einige WebViews verkleinern bei offener Tastatur nur den sichtbaren
    // Ausschnitt. Die Aktionsleiste muss auch dann erreichbar bleiben.
    function passeAn() {
      const sicht = window.visualViewport;
      if (!dialog || !sicht || sicht.scale !== 1) return;
      dialog.style.maxHeight = Math.floor(sicht.height * .93) + 'px';
      dialog.style.bottom = Math.max(0, innerHeight - sicht.height - sicht.offsetTop) + 'px';
    }
    function zurueck() {
      if (!dialog) return false;
      abbrechen();
      return true;
    }

    function bearbeiten(e, sichtbar) {
      if (dialog) return;
      const fenster = dialog = element('dialog');
      fenster.className = 'ocr-dialog';
      fenster.setAttribute('aria-labelledby','ocr-titel');
      const titel = element('h2', e.meta ? 'ocrRetten' : 'ocrBearbeiten');
      titel.id = 'ocr-titel';
      const feld = element('textarea');
      feld.value = e.text;
      feld.rows = Math.max(3, Math.min(7, Math.ceil(e.text.length / 30)));
      feld.autocomplete = 'off';
      feld.spellcheck = false;
      feld.setAttribute('autocorrect','off');
      feld.setAttribute('autocapitalize','off');
      feld.setAttribute('aria-label',t('ocrMitteilung'));
      const von = element('fieldset');
      von.append(element('legend','ocrVon'));
      for (const [wert,key] of Object.entries(rollen)) {
        const label = element('label'), radio = element('input');
        radio.type = 'radio';
        radio.name = 'ocr-rolle';
        radio.value = wert;
        radio.checked = (e.von || 'offen') === wert;
        label.append(radio,element('span',key));
        von.append(label);
      }
      const rolle = () => von.querySelector(':checked').value;
      const bedarf = pruefbedarf(e);
      function bestaetigung(key) {
        const label = element('label'), feld = element('input');
        label.className = 'ocr-layout';
        feld.type = 'checkbox';
        feld.dataset.pruefung = key;
        label.append(feld,document.createTextNode(t(key)));
        return { label, feld };
      }
      const textOk = bestaetigung('ocrTextOK'), mehrfach = bestaetigung('ocrDoppeltOK');
      const status = element('p');
      status.setAttribute('role','status');
      const original = knopf('ocrOriginal',async () => {
        feld.blur();
        try {
          if (!e.id) throw Error();
          await nativ.original({id:e.id, oben:e.oben, unten:e.unten, titel:t('ocrOriginal')});
        } catch { status.textContent = t('ocrKeinBild'); }
      },'ocr-link');
      original.prepend(icon('bild'));
      const start = sichtbar.indexOf(e);
      let platz = start;
      const position = element('span');
      position.setAttribute('aria-live','polite');
      const reihe = element('div');
      reihe.className = 'ocr-position';
      function verschieben(delta) {
        const b = knopf(null, () => { platz += delta; aktualisiere(); },'zweit');
        b.setAttribute('aria-label',t(delta < 0 ? 'ocrOben' : 'ocrUnten'));
        b.append(icon(delta < 0 ? 'hoch' : 'runter'));
        return b;
      }
      const hoch = verschieben(-1), runter = verschieben(1);
      const loeschen = knopf('ocrEntfernen',() => frage('ocrLoeschen',() => {
        liste.splice(liste.indexOf(e),1);
        if (e.id && !liste.some(x => x.id === e.id)) nativ.entfernen({id:e.id}).catch(() => {});
        if (!liste.length) return leere();
        fertig(sichtbar[start+1] || sichtbar[start-1]);
      }),'ocr-link ocr-rot');
      loeschen.prepend(icon('weg'));
      function aktualisiere() {
        position.textContent = (platz+1) + ' / ' + sichtbar.length;
        hoch.disabled = platz === 0;
        runter.disabled = platz === sichtbar.length-1;
      }
      reihe.append(hoch,position,runter,loeschen);
      reihe.hidden = e.meta;
      aktualisiere();

      function fertig(ziel) {
        schliesse();
        zeichne();
        const knoepfe = box.querySelectorAll('.ocr-blase');
        const index = liste.filter(x => !x.ausgeblendet && !x.meta).indexOf(ziel);
        (knoepfe[index] || box.querySelector('button'))?.focus();
      }
      const rueckfrage = element('div');
      rueckfrage.hidden = true;
      rueckfrage.className = 'ocr-frage';
      const aktionen = element('div');
      aktionen.className = 'ocr-aktionen';
      const teil = element('div');
      function weiter() {
        rueckfrage.replaceChildren();
        rueckfrage.hidden = true;
        teil.hidden = aktionen.hidden = false;
        abbrechen = abbruch;
        ab.focus();
      }
      function frage(key,ja) {
        teil.hidden = aktionen.hidden = true;
        rueckfrage.hidden = false;
        const nein = knopf('ocrWeiter',weiter,'zweit breit');
        rueckfrage.replaceChildren(element('p',key),nein,knopf(key === 'ocrLoeschen' ? 'ocrEntfernen' : 'ocrAbbruch',ja,'ocr-link ocr-rot'));
        abbrechen = weiter;
        nein.focus();
      }
      function abbruch() {
        if (feld.value !== e.text || platz !== start || rolle() !== (e.von || 'offen') || textOk.feld.checked || mehrfach.feld.checked) frage('ocrVerwerfen',schliesse);
        else schliesse();
      }
      abbrechen = abbruch;
      const ab = knopf('ocrAbbrechen',abbruch,'zweit');
      const ok = knopf(e.meta ? 'ocrUebernehmen' : 'ocrSpeichern',() => {
        const text = feld.value.trim();
        if (!text || text.length + liste.reduce((s,x) => s + (x === e ? 0 : x.text.length),0) > 48000) {
          status.textContent = t(text ? 'ocrVoll' : 'ocrPflicht');
          feld.focus();
          return;
        }
        // Eine reine Textänderung darf keine automatische Ich-Zuordnung bestätigen.
        if (rolle() !== e.von || e.meta) e.manuell = true;
        // Weder Verschieben noch eine andere Sprecherwahl bestätigt die Lesung.
        if (text !== e.text || textOk.feld.checked) {
          // Eine Korrektur außerhalb der Adresse bestätigt keine unveränderte Domain.
          const hosts = s => AC.chatpruefung.linkHinweise(s).map(f => f.host);
          const vorher = new Set(hosts(e.text));
          e.gelesen = textOk.feld.checked || !hosts(text).some(h => vorher.has(h));
          e.textUnsicher = false;
          e.betrag = false;
        }
        if (mehrfach.feld.checked) e.doppelt = false;
        e.von = rolle();
        e.text = text;
        e.ausgeblendet = e.meta = false;
        e.system = '';
        e.geaendert = true;
        if (platz !== start) {
          liste.splice(liste.indexOf(e),1);
          liste.splice(liste.indexOf(sichtbar[platz]) + (platz > start ? 1 : 0),0,e);
        }
        fertig(e);
      },'haupt');
      aktionen.append(ab,ok);
      teil.append(von,feld,original);
      if (bedarf.text || (!e.gelesen && linkPruefung(e.text,true).unsicher)) teil.append(textOk.label);
      if (bedarf.doppelt) teil.append(mehrfach.label);
      teil.append(reihe,status);
      fenster.append(titel,teil,aktionen,rueckfrage);
      fenster.oncancel = ev => { ev.preventDefault(); zurueck(); };
      document.body.append(fenster);
      fenster.showModal();
      window.visualViewport?.addEventListener('resize',passeAn);
      window.visualViewport?.addEventListener('scroll',passeAn);
      passeAn();
      ab.focus({preventScroll:true});
      fenster.scrollTop = 0;
    }

    function nachricht(e, sichtbar) {
      const b = knopf(null,() => bearbeiten(e,sichtbar),'ocr-blase');
      b.dataset.von = e.von;
      const bedarf = pruefbedarf(e);
      const hinweise = [bedarf.hinweis, bedarf.doppelt && 'ocrDoppelt'].filter(Boolean).map(t);
      b.setAttribute('aria-label',[t(rollen[e.von]),e.text,...hinweise,t('ocrBearbeiten')].join(' · '));
      if (hinweise.length) {
        const info = element('small');
        info.append(icon('info'),hinweise.join(' · '));
        b.append(info);
      }
      b.append(document.createTextNode(e.text));
      return b;
    }

    function hinweise(teil, sichtbar) {
      const details = element('details');
      details.className = 'ocr-details';
      const sicherheit = teil.some(e => e.system === 'warnung' || e.system === 'taste');
      const karte = teil[0].gruppe != null && teil[0].system;
      const titel = element('summary', karte || (sicherheit ? 'ocrSicherheit' :
        teil.some(e => e.system === 'fragment') ? 'ocrFragmente' : 'ocrMetadaten'));
      if (sicherheit) titel.prepend(icon('schild'));
      details.append(titel,element('small','ocrAusnahme'));
      for (const e of teil) {
        const b = knopf(null,() => bearbeiten(e,sichtbar),'ocr-fund');
        b.textContent = e.text;
        b.setAttribute('aria-label',t('ocrRetten') + ' · ' + e.text);
        details.append(b);
      }
      return details;
    }

    function zeichne() {
      zeigeDiagnose();
      box.replaceChildren();
      manuell.hidden = !!liste.length || arbeitet || geteilt;
      if (liste.length || geteilt) auswahl.hidden = true;
      const status = element('p', arbeitet ? 'ocrArbeit' : meldung);
      status.setAttribute('role', 'status');
      status.tabIndex = -1;
      status.hidden = !arbeitet && !meldung;
      box.append(status);
      if (!arbeitet) {
        const sichtbar = liste.filter(e => !e.ausgeblendet && !e.meta);
        const titel = element('div');
        titel.className = 'ocr-titel';
        const beta = element('span','chatBeta');
        beta.className = 'chat-beta';
        titel.append(element('span','ocrTitel'), ' ', beta);
        box.append(titel);
        if (geteilt) box.append(knopf('ocrLesen', () => lese(true), 'haupt'));
        else if (!liste.length) box.append(knopf('ocrWahl', () => lese(false)));
        else {
          const zeile = element('div');
          zeile.className = 'ocr-leiste';
          const mehr = knopf('ocrMehr', () => lese(false),'ocr-link');
          mehr.prepend(icon('plus'));
          const gruppen = element('div');
          gruppen.className = 'ocr-gruppen';
          for (const [art,einzahl,mehrzahl] of [
            ['absender','ocrVonOffen','ocrMehrOffen'],
            ['text','ocrText','ocrTexte'],
            ['doppelt','ocrDoppelt','ocrDoppelte']
          ]) {
            const fragen = sichtbar.filter(e => pruefbedarf(e)[art]);
            if (!fragen.length) continue;
            const sprungziel = knopf(null, () => {
              const index = (sprung[art] || 0) % fragen.length;
              sprung[art] = index + 1;
              const b = box.querySelectorAll('.ocr-blase')[sichtbar.indexOf(fragen[index])];
              b.focus({preventScroll:true});
              b.scrollIntoView({block:'center'});
            },'ocr-link ocr-sprung');
            sprungziel.dataset.art = art;
            const key = fragen.length === 1 ? einzahl : mehrzahl;
            sprungziel.append(fragen.length + ' ' + t(key));
            gruppen.append(sprungziel);
          }
          if (gruppen.childElementCount) zeile.append(gruppen);
          zeile.append(mehr);
          box.append(zeile);
        }
        const hinweis = element('p', liste.length ? 'ocrPruefen' : geteilt ? 'ocrHinweis' : 'ocrLokal');
        hinweis.className = 'hinweis';
        const grenzen = element('p','ocrLesegrenzen');
        grenzen.className = 'hinweis';
        box.append(grenzen, hinweis);
        if (sichtbar.some(e => !e.manuell && e.von === 'ich' && !analysierbar(e,true))) {
          const label = element('label');
          label.className = 'ocr-layout';
          const schalter = element('input');
          schalter.type = 'checkbox';
          schalter.checked = bestaetigt;
          schalter.onchange = () => { bestaetigt = schalter.checked; zeigeDiagnose(); };
          label.append(schalter, element('span', 'ocrLayout'));
          box.append(label);
        }
        if (liste.some(e => e.doppelt && e.ausgeblendet)) {
          box.append(element('p', 'ocrReduziert'), knopf('ocrWieder', () => {
            for (const e of liste) if (e.doppelt) e.ausgeblendet = false;
            zeichne();
          }));
        }
        if (liste.length) {
          const verlauf = element('div');
          verlauf.className = 'ocr-verlauf';
          const meta = liste.filter(e => e.system === 'meta' || e.system === 'fragment');
          if (meta.length) verlauf.append(hinweise(meta,sichtbar));
          let gruppe = [];
          function anzeigen() {
            if (gruppe.length) verlauf.append(hinweise(gruppe,sichtbar));
            gruppe = [];
          }
          for (const e of liste) {
            if (e.system === 'meta' || e.system === 'fragment') continue;
            if (e.meta && e.gruppe != null) {
              anzeigen();
              verlauf.append(hinweise([e],sichtbar));
            } else if (e.meta) gruppe.push(e);
            else if (!e.ausgeblendet) {
              anzeigen();
              verlauf.append(nachricht(e,sichtbar));
              linkAnzeige(verlauf,e.text,!e.gelesen,e.von);
            }
          }
          anzeigen();
          box.append(verlauf);
        }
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
        if (nr !== lauf) {
          for (const id of wert?.originale || []) if (id) nativ.entfernen({id}).catch(() => {});
          return;
        }
        if (wert?.zuViele) meldung = 'ocrZuViele';
        else if (wert?.seiten?.length) {
          const vorhanden = new Set(liste.map(e => e.id).filter(Boolean));
          const seiten = [];
          for (const [i,daten] of wert.seiten.entries()) {
            const id = wert.originale?.[i];
            if (vorhanden.has(daten[0]?.wieBild)) {
              if (id) nativ.entfernen({id}).catch(() => {});
              continue;
            }
            if (id) vorhanden.add(id);
            seiten.push(nachrichten(daten,bild+seiten.length+1).map(e => ({...e,id})));
          }
          if (!seiten.length) {
            meldung = 'ocrSchonDa';
            return;
          }
          const alle = liste.concat(...seiten);
          if (alle.length > 800 || alle.reduce((n, e) => n + e.text.length, 0) > 48000) {
            meldung = 'ocrVoll';
            for (const id of wert.originale || []) if (id) nativ.entfernen({id}).catch(() => {});
          } else {
            if (seiten.some(s => s.length)) bestaetigt = false;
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
      // Eine neue Android-Freigabe beginnt einen eigenen Import. Nur
      // „Weitere Bilder“ ergänzt die aktuelle Unterhaltung.
      schliesse();
      bilanz = null;
      diagnose.open = false;
      for (const id of new Set(liste.map(e=>e.id))) if (id) nativ.entfernen({id}).catch(() => {});
      liste.length = 0;
      bild = 0;
      sprung = {};
      bestaetigt = false;
      adressen.replaceChildren();
      oeffnen();
      chat.zuruecksetzen();
      box.hidden = false;
      chat.feld.blur();
      arbeitet = false;
      geteilt = !daten.zuViele;
      // Die native Brücke hat überzählige Bildadressen bereits verworfen.
      meldung = daten.zuViele ? 'ocrZuViele' : '';
      zeichne();
    }
    function start(appBuild, webBuild) {
      kopf.append('App ', appBuild ?? '–', ' · Web ', webBuild, ' · ', element('span','ocrDiagnose'));
      zeichne();
      nativ.addListener('bilder', angebot);
      angebot();
    }
    starten.addEventListener('click', () => {
      adressen.replaceChildren();
      box.hidden = !!chat.feld.value.trim();
    }, true);
    document.getElementById('chat-neu').addEventListener('click', leere);
    window.addEventListener('pagehide', leere);
    return { start, leere, zurueck, vorschau };
  }
  AC.chatbilder = { kontext, linkPruefung, erzeuge, nachrichten, anfuegen, analysierbar, pruefbedarf };
})();
