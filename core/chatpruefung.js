/**
 * Lokale Chat-Prüfung. Keine Anzeigendaten, kein Netz und kein Speicher.
 * Das Scanergebnis enthält nur feste Textschlüssel. Die lokale Vorschau erhält
 * separat die Domain und ihre Einstufung, keine Pfade oder Zugangsdaten.
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});

  // Die eigenständige Linkprüfung behandelt auch echte Paketdienste als Markenwort.
  // Nur diesen einen Grund ausnehmen, nie einen @-Trick oder eine ähnliche Domain.
  const PAKETDIENST = /(?:^|\.)(?:dhl\.de|dhl\.com|myhermes\.de|dpd\.com|dpd\.de)$/;
  const STARK = new Set(['Phishing', 'Daten', 'Freigabe', 'Kurier', 'Rueckzahlung', 'Zahlungslink']);

  function normalisiere(text) {
    return text.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
      .replace(/ß/g, 'ss').replace(/[-‐‑–—\s]+/g, ' ').trim();
  }

  // Wortweise prüfen, damit die Grenzen der Linkansicht (20 Adressen, 20.000 Zeichen)
  // das Ende längerer Nachrichten nicht ausblenden. URL-Pfade sind keine Aussagen.
  function ohneLinks(satz, signale, vorschau) {
    return satz.replace(/[^\s<>"“”„«»‚‘’]+/gu, (wort) => {
      if (!wort.includes('.') && !wort.includes('://')) return wort;
      const start = wort.search(/https?:\/\//i);
      // Bei sehr langen Pfaden genügt der Host. So bleibt auch die Prüfung von
      // Satzzeichen in fehlerhaften Eingaben auf kurze Wörter begrenzt.
      const adresse = start > 0 ? wort.slice(start) : wort;
      const kandidat = adresse.length > 2000 ? adresse.match(/^(?:https?:\/\/)?[^/?#]{1,1990}(?=[/?#])/i)?.[0] : adresse;
      if (!kandidat) return wort;
      const [link] = AC.linkpruefung.pruefe(kandidat).adressen;
      if (!link) return wort;
      const paket = link.grund === 'marke' && PAKETDIENST.test(link.host);
      if (vorschau) {
        vorschau(link.host, paket ? 'paket' : link.stufe, link.grund);
        return ' ';
      }
      if (paket) return ' ';
      if (link.stufe === 'falsch') signale.add('Phishing');
      if (link.stufe === 'kurz') signale.add('Kurzlink');
      if (link.stufe === 'fremd' || link.stufe === 'kurz') signale.add('Fremd');
      return ' ';
    });
  }

  // Negationen und Sicherheitsratschläge auf die jeweilige Aussage begrenzen.
  function hinweis(s) {
    return /^(?:>|\[?zitat\b|quote\b|(?:er|sie|der verkaeufer|der kaeufer) (?:schrieb|sagte|meinte)\b)/.test(s)
      || /\b(?:betrugsmasche|warnung vor|achtung[:,]? betrug|scam warning|beware|vorsicht(?: vor|:)|ich warne|niemals|never|don't|do not)\b/.test(s)
      || /^(?:vorsicht|warnung|achtung|betrug|achtung betrug|scam)[:!]|(?:falls|wenn) jemand .{0,80}(?:verlangt|fordert|akzeptiert)/.test(s)
      || /\b(?:ist|war|sind) (?:ein )?(?:betrug|scam|phishing|trick)\b/.test(s)
      || /\b(?:nicht|nie|kein(?:e[nmrs]?)?|ohne)\b(?! (?:sorge|angst|problem|betrug|risiko|kaeuferschutz|schutz|zeit|warten|zoegern|anders|barzahlung|abholung|versand|paypal waren)\b)/.test(s)
      || /\b(?:lehne .{0,100} ab|ausgeschlossen|verboten|rate .{0,100} ab|vermeide|refuse|avoid)\b/.test(s);
  }

  function zahlungsweise(s, signale, zahlung, fordere, vorab) {
    if ((/\b(?:vorkas+e|vorauszahlung|anzahlung|prepayment)\b/.test(s) && (fordere || zahlung))
      || (vorab && zahlung)) signale.add('Vorkasse');

    const freunde = /\b(?:pay ?pal (?:an |per |fuer )?(?:freunde?|friends?)|f ?[&+] ?f|(?:freunde|friends?) (?:und|and|&|\+) (?:familie|family))\b/.test(s);
    if (freunde && (zahlung || (fordere && /\b(?:pay ?pal|f ?[&+] ?f|per freunde|via friends)\b/.test(s)))
      && !/\bfuer (?:meine )?freunde und familie\b/.test(s)) signale.add('Freunde');
    const dringend = /\b(?:sofort|jetzt|umgehend|schnell|unverzueglich|noch heute|innerhalb von \d+ minuten|in \d+ minuten|right now|immediately|urgent|asap|now)\b/.test(s);
    if (dringend) signale.add('Eilig');
    if (zahlung && dringend
      && !/\b(?:ich (?:be)?zahl|ich ueberweis|i (?:can |will )?pay|bei abholung|bei uebergabe|on pickup)/.test(s)) signale.add('Druck');
  }

  // Eine Kontaktmöglichkeit allein oder ein üblicher Versandpreis reichen nicht.
  function versandUndGebuehren(s, signale, zahlung, fordere, vorab) {
    const kontakt = /\b(?:whats? ?app|telegram|signal|e ?mail(?:adresse)?|sms)\b/.test(s);
    if (kontakt && /\b(?:schreib\w*|schick\w* mir|send\w* mir|meld\w*|kontakt\w*|wechsel\w*|weiter|erreich\w*|nur|ausschliesslich|message|text me|only|contact|switch)\b/.test(s)) signale.add('Kontakt');
    if (/\b(?:kurier\w*|abholservice|courier|pickup service)\b/.test(s)) signale.add('Abholer');
    if (/\b(?:spedition|dhl|hermes|dpd|ups)\b/.test(s)) signale.add('Dienst');
    if (/\b(?:paket|sendung|lieferung|versand|parcel|delivery|shipment)\b/.test(s)
      && /\b(?:fest|gesperrt|zurueckgehalten|blockiert|wartet|freig\w*|stuck|held|blocked|release)\b/.test(s)) signale.add('Blockiert');

    const gebuehr = /\b\w*(?:gebuehr\w*|gebuhr\w*|versicherung\w*|kaution|kosten|porto|fees?|insurance|deposit)\b/.test(s);
    const betrag = /\d\s*(?:eur(?:o)?\b|€)/.test(s);
    const aufforderung = /\b(?:auslegen|vorstrecken|entrichten|begleich\w*|uebernehm\w*|erforderlich|faellig|cover)\b/.test(s);
    const kostenuebernahme = /\b(?:ich (?:be)?zahl\w*|ich uebernehme|ich trage|i (?:will )?pay|zzgl|zuzueglich)\b/.test(s);
    const porto = /\b(?:versandkosten|porto|shipping costs)\b/.test(s);
    if (!kostenuebernahme && (!porto || vorab)) {
      if (gebuehr && (zahlung || vorab || aufforderung)) signale.add('Gebuehr');
      else if (betrag && fordere && (zahlung || aufforderung || /\b(?:senden|schicken)\b/.test(s))) signale.add('Betrag');
    }
    if (/\b(?:freischalt\w*|freig\w*|auszahl\w*|entsperr\w*|erhalt\w*|empfang\w*|receive|release|unlock|claim)\b/.test(s)
      && /\b(?:geld|betrag|zahlung\w*|guthaben|payment|money|funds)\b/.test(s)) signale.add('Auszahlung');
  }

  function zahlungsdaten(s, signale) {
    const vertraulich = /\b(?:cvv|cvc|tan|pin|sms code|bestaetigungscode|sicherheitscode|(?:kredit|debit|bank)?karten(?:nummer|daten)|card (?:details|number))\b/.test(s);
    const daten = vertraulich || /\b(?:bankdaten|bankverbindung|kontodaten|iban|kreditkarte|kontonummer|bank (?:details|account))\b/.test(s);
    if (daten && /\b(?:bestaetig\w*|bestatig\w*|bestaetg\w*|verifiz\w*|validier\w*|eingeben|eintragen|gib .{0,80}\bein|geben sie .{0,80}\bein|trag\w* .{0,80}\bein|hinterleg\w*|verify|confirm|enter|provide)\b/.test(s)) signale.add('Daten');
    if (vertraulich && /\b(?:schick\w*|send\w*|brauch\w*|need|share)\b/.test(s)) signale.add('Daten');
  }

  // Mehrbetrag und Rückforderung müssen zusammenkommen.
  function zahlungsnachweis(s, signale, zahlung) {
    if (/\b(?:zu viel|zuviel|doppelt|ueberzahl\w*|overpaid|too much|excess|mehr ueberwiesen|mehr geschickt)\b/.test(s)
      && (zahlung || /\b(?:bezahlt|geschickt|ueberwiesen|gesendet|paid|sent|ueberzahl\w*|overpaid)\b/.test(s))) signale.add('Mehr');
    if (/\b(?:differenz|restbetrag|ueberschuss|difference|balance)\b/.test(s) && (zahlung || /\b(?:zurueck\w*|erstatte\w*|refund|send)\b/.test(s))
      || /\bzurueck(?:schick|send|ueberweis|erstatte)\w*/.test(s)
      || /\b(?:zurueck|refund|send back|return)\b/.test(s) && /\b(?:schick\w*|send\w*|ueberweis\w*|erstatte\w*|bitte|refund|return)\b/.test(s)) signale.add('Zurueck');
    if (/\b(?:bezahlt|ueberwiesen|zahlung (?:erfolgt|eingegangen|gesendet|erhalten|ist raus)|geld (?:ist raus|gesendet|geschickt)|paid|payment (?:sent|received))\b/.test(s)) signale.add('Bezahlt');
    if (/\b(?:screenshot\w*|beleg|quittung|zahlungsbeleg|zahlungsbestaetigung|ueberweisungsbestaetigung|zahlungsnachweis|receipt|proof of payment)\b/.test(s)) signale.add('Beleg');
    if (/\b(?:versende\w*|verschick\w*|absende\w*|losschick\w*|schick\w* (?:das |die |den )?(?:paket|ware|artikel)|ship|dispatch|send the item)\b/.test(s)
      && !/\b(?:ich versende|ich verschicke|nach zahlungseingang|nach geldeingang)\b/.test(s)) {
      signale.add('Versand');
      if (/\b(?:bitte|du musst|please)\b/.test(s)) signale.add('Anforderung');
    }
    if (/\b(?:bestaetig\w*|verifiz\w*|anklick\w*|klick\w*|confirm|verify|click)\b/.test(s)) signale.add('Bestaetigen');
  }

  function erfasse(s, signale) {
    const zahlung = /\b(?:(?:be)?zahl(?:e|en|st|ung|ungen)?|ueberweis(?:e|en|ung|t)?|(?:schick|send)\w* (?:mir )?(?:das )?geld|pay|payment|transfer|send money)\b/.test(s);
    const fordere = /\b(?:nur|bitte|musst?|sollst?|akzeptiere|ausschliesslich|verlange|brauch\w*|per|via|please|only|must|need)\b/.test(s);
    const vorab = /\b(?:vorab|im voraus|vorher|zuerst|vor (?:dem )?versand|in advance|upfront|first)\b/.test(s);
    if (zahlung || /\b(?:geld|pay ?pal|vorkasse)\b/.test(s)) signale.add('Zahlung');
    zahlungsweise(s, signale, zahlung, fordere, vorab);
    versandUndGebuehren(s, signale, zahlung, fordere, vorab);
    zahlungsdaten(s, signale);
    zahlungsnachweis(s, signale, zahlung);
  }

  // Nur benachbarte Aussagen kombinieren. Mehrfache Nennung erhöht das Risiko nicht.
  function kombiniere(signale, gruende) {
    const hat = (...ids) => ids.some((id) => signale.has(id));
    for (const id of ['Phishing', 'Kurzlink', 'Daten', 'Vorkasse', 'Freunde', 'Druck']) {
      if (hat(id)) gruende.add(id);
    }
    if (hat('Kontakt') && hat('Zahlung', 'Freunde', 'Daten', 'Gebuehr', 'Phishing')) gruende.add('Kontakt');
    if ((hat('Dienst', 'Blockiert', 'Abholer') && hat('Gebuehr')) || (hat('Abholer') && hat('Betrag'))) gruende.add('Kurier');
    if (hat('Auszahlung') && hat('Gebuehr')) gruende.add('Freigabe');
    if (hat('Mehr') && hat('Zurueck')) gruende.add('Rueckzahlung');
    if (hat('Versand') && (hat('Beleg') || (hat('Bezahlt') && hat('Eilig', 'Anforderung')))) gruende.add('Beleg');
    if (hat('Fremd') && (hat('Auszahlung') || (hat('Bestaetigen') && hat('Zahlung', 'Bezahlt', 'Daten')))) gruende.add('Zahlungslink');
  }

  function bereinigt(eingabe) {
    return String(eingabe ?? '').normalize('NFKC').replace(/[\u200b-\u200f\u2060\ufeff]/g, '').trim();
  }

  // Auch in Zitaten die Domain zeigen, ohne den Gesprächskontext zu bewerten.
  function linkHinweise(eingabe) {
    const funde = new Map();
    ohneLinks(bereinigt(eingabe), null, (host, stufe, grund) => {
      const key = stufe + ':' + host;
      if (!funde.has(key)) funde.set(key, { host, stufe, grund });
    });
    return [...funde.values()];
  }

  function pruefe(eingabe) {
    const text = bereinigt(eingabe);
    if (!text) return { stufe: 'Leer', gruende: [] };
    const gruende = new Set();
    let vorher = new Set();
    // Vollständige Zitatzeilen und wiedergegebene Rede auslassen. Anführungszeichen
    // um einzelne Begriffe wie „Freunde“ machen eine Forderung nicht harmlos.
    for (const zeile of text.split(/[\r\n]+/)) {
      if (/^\s*(?:>|["„“«»].*["“”«»]\s*$)/u.test(zeile)) {
        vorher.clear();
        continue;
      }
      const saetze = zeile.split(/[!?;](?=\s|$)|\.(?=\s|$)|,(?=\s+(?:nur|aber|bitte|zahl|ueberweis|überweis|please|nicht|ich schicke)\b)|\s(?:aber|sondern|but|instead)\s/iu);
      for (const teil of saetze) {
        if (!teil.trim()) continue;
        const jetzt = new Set();
        const satz = normalisiere(ohneLinks(teil, jetzt).replace(/["„“”«»]/g, ''));
        if (/^\s*["„“«»].*["“”«»]\s*$/u.test(teil)) {
          vorher.clear();
          continue;
        }
        if (hinweis(satz)) {
          // „Ich kann nicht kommen“ ändert nichts am Ziel einer nachgemachten
          // Adresse. Konkrete Warnungen vor genau diesem Link bleiben neutral.
          if (jetzt.has('Phishing') && !/\b(?:warn\w*|betrug\w*|vorsicht|achtung|phishing|scam|klick\w*|oeffne\w*|click|open|beware|zitat|schrieb)\b/.test(satz)) {
            gruende.add('Phishing');
          }
          vorher.clear();
          continue;
        }
        erfasse(satz, jetzt);
        kombiniere(new Set([...vorher, ...jetzt]), gruende);
        vorher = jetzt;
      }
    }
    const ids = [...gruende];
    const hoch = ids.some((id) => STARK.has(id)) || ids.length >= 2;
    return { stufe: hoch ? 'Hoch' : ids.length ? 'Vorsicht' : 'Neutral', gruende: ids };
  }

  AC.chatpruefung = { pruefe, linkHinweise };
})();
