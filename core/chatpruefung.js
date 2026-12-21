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
    const zahlung = /\b(?:(?:be)?zahl(?:e|en|st|ung|ungen)?|(?:bank|echtzeit)?ueberweis(?:e|en|ung|t)?|(?:schick|send)\w* (?:mir )?(?:das )?geld|pay|payment|transfer|send money)\b/.test(s);
    const fordere = /\b(?:nur|bitte|musst?|sollst?|akzeptiere|ausschliesslich|verlange|brauch\w*|per|via|please|only|must|need)\b/.test(s);
    const vorab = /\b(?:vorab|im voraus|vorher|zuerst|vor (?:dem )?versand|in advance|upfront|first)\b/.test(s);
    if (zahlung || /\b(?:geld|pay ?pal|vorkasse)\b/.test(s)) signale.add('Zahlung');
    zahlungsweise(s, signale, zahlung, fordere, vorab);
    versandUndGebuehren(s, signale, zahlung, fordere, vorab);
    zahlungsdaten(s, signale);
    zahlungsnachweis(s, signale, zahlung);
  }

  // Nur benachbarte Aussagen kombinieren. Mehrfache Nennung erhöht das Risiko nicht.
  function kombiniere(signale, melde) {
    const hat = (...ids) => ids.some((id) => signale.has(id));
    for (const id of ['Phishing', 'Kurzlink', 'Daten', 'Vorkasse', 'Freunde', 'Druck']) {
      if (hat(id)) melde(id);
    }
    if (hat('Kontakt') && hat('Zahlung', 'Freunde', 'Daten', 'Gebuehr', 'Phishing')) melde('Kontakt');
    if ((hat('Dienst', 'Blockiert', 'Abholer') && hat('Gebuehr')) || (hat('Abholer') && hat('Betrag'))) melde('Kurier');
    if (hat('Auszahlung') && hat('Gebuehr')) melde('Freigabe');
    if (hat('Mehr') && hat('Zurueck')) melde('Rueckzahlung');
    if (hat('Versand') && (hat('Beleg') || (hat('Bezahlt') && hat('Eilig', 'Anforderung')))) melde('Beleg');
    if (hat('Fremd') && (hat('Auszahlung') || (hat('Bestaetigen') && hat('Zahlung', 'Bezahlt', 'Daten')))) melde('Zahlungslink');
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

  // Ein Vorschlag kann die kurze Antwort des anderen erklären. Er wird
  // dadurch weder selbst zur Forderung noch zum Beweis einer Ablehnung.
  function schutzAngebot(text) {
    const s = normalisiere(bereinigt(text)).replace(/["„“”«»]/g,'');
    return !hinweis(s) && /\b(?:kauffunktion|sicher bezahlen|direkt kaufen|kaeuferschutz)\b/.test(s) &&
      /\b(?:koennen|moeglich|vorschlag|nutzen|machen|geht|bitte|lieber)\b|\?/.test(s);
  }

  function zahlungsabsprache(s, frage, vorher, signale) {
    if (frage || /^(?:>|zitat|quote|vorsicht|achtung|warnung|niemals|never)\b/.test(s) ||
        /\b(?:schrieb|sagte|meinte|verlangt er|betrug|niemals|nie|ich warne|falls jemand|wenn jemand|rate .{0,50} ab)\b/.test(s)) return;
    const schutz = /\b(?:kaeuferschutz|sicher bezahlen|kauffunktion|direkt kaufen|paypal waren und dienstleistungen)\b/.test(s);
    const fehlt = /\b(?:nicht (?:eingerichtet|verfuegbar|aktiviert|freigeschaltet)|funktioniert nicht|geht nicht)\b/.test(s);
    if (fehlt && (schutz || (vorher.has('Angebot') &&
        /^(?:das |die )?(?:hab[e]? ich |ich hab[e]? |ist |geht |funktioniert )?(?:das |ich )?nicht\b/.test(s)))) {
      signale.add('Offen');
    }
    const ausdruecklich = !/\b(?:ohne|keinen?) kaeuferschutz\b.*\b(?:lehne ich ab|akzeptiere ich nicht|ist ausgeschlossen|kommt nicht (?:in frage|infrage))\b/.test(s) &&
      /\b(?:(?:sicher bezahlen|kaeuferschutz|kauffunktion|direkt kaufen) (?:lehne ich ab|akzeptiere ich nicht|ist ausgeschlossen|kommt nicht (?:in frage|infrage))|lehne (?:den |die )?(?:kaeuferschutz|kauffunktion|sicher bezahlen|direkt kaufen) ab|ich verweigere (?:den |die )?(?:kaeuferschutz|kauffunktion|sicher bezahlen)|ich akzeptiere (?:kein(?:en)? (?:sicher bezahlen|kaeuferschutz|direkt kaufen)|(?:die |den )?(?:sicher bezahlen|kaeuferschutz|kauffunktion|direkt kaufen) nicht)|ich biete keinen kaeuferschutz an)\b/.test(s);
    // Bei „keine Zahlung ohne Käuferschutz“ wird die ungeschützte
    // Zahlung abgelehnt. Nur den eigentlichen Ausschluss herausnehmen.
    const ohne = /\b(?:kein(?:en)?|ohne) kaeuferschutz\b/;
    const ablehnung = ausdruecklich || (ohne.test(s) && !hinweis(s.replace(ohne,' ')) &&
      !/\b(?:ausschliessen|ablehnen|abgelehnt)\b/.test(s));
    const alternativ = /\b(?:oder|alternativ|wahlweise|auch) (?:mit |per |ueber )?(?:sicher bezahlen|kaeuferschutz|kauffunktion|paypal|barzahlung|bar bei abholung)\b/.test(s) ||
      /\b(?:sicher bezahlen|kauffunktion|paypal|kaeuferschutz) (?:geht auch|ist auch moeglich|akzeptiere ich auch)\b/.test(s);
    const sicher = /\b(?:bei (?:der )?(?:abholung|uebergabe)|nach (?:erhalt|lieferung|ankunft)|barzahlung|nur abholung|selbstabholer)\b/.test(s);
    if (sicher || alternativ || /\b(?:nicht (?:ohne|nur|ausschliesslich)|nie ohne|mit kaeuferschutz|kein kauf ohne|nicht ausgeschlossen)\b/.test(s)) return;
    const bank = /\b(?:bank|echtzeit)?ueberweisung\b/.test(s);
    const exklusiv = /\b(?:(?:nur|ausschliesslich) (?:noch |zahlung )?(?:mit |per |via |durch |gegen )?(?:bank|echtzeit)?ueberweisung|(?:bank|echtzeit)?ueberweisung (?:ist |als )?(?:die )?einzige (?:option|zahlungsart|moeglichkeit))\b/.test(s);
    const versand = /\b(?:versand|verschicke|versende|schicke das paket)\b/.test(s);
    const fordere = /\b(?:bitte|du musst|ich akzeptiere|ich nehme|ich verlange|erwarte|ueberweise mir|zahl(?:e)? mir|gegen|nur per|nur mit)\b/.test(s);
    const ichZahle = /\b(?:ich (?:werde |kann |moechte |will )?(?:nur )?(?:per |via )?(?:bankueberweisung|ueberweisung|ueberweis\w*|(?:be)?zahl\w*)|(?:be)?zahle ich|werde ich|will ich nicht|kein(?:e)? (?:bank)?ueberweisung)\b/.test(s);
    if (ichZahle) return;
    if (ablehnung) {
      signale.add('KeinSchutz');
      if (versand || fordere || ausdruecklich) signale.add('Schutz');
    }
    // Nur ein enger Nachsatz über andere Zahlungswege darf die
    // ausdrücklich verlangte Überweisung nicht mit verneinen.
    const bedingung = s.replace(/,? (?:andere zahlungs(?:arten|methoden) kommen nicht (?:in frage|infrage)|(?:da ich |ich habe )?kein pay ?pal(?: habe)?)$/, '');
    if (hinweis(bedingung) && !ablehnung && !fehlt) return;
    if (versand) signale.add('Versandkauf');
    if (bank && (fordere || exklusiv)) signale.add('Bankwunsch');
    if (exklusiv || (bank && versand && fordere)) signale.add('Bank');
  }

  // Nur eine ausdrückliche Zusage auflösen lassen. Ein Vorschlag, eine
  // Frage oder eine unsichere Zuordnung belegen noch keine Einigung.
  function zusage(zeile, rolle) {
    if (rolle && (rolle.von !== 'andere' || rolle.unsicher || rolle.auslassen)) return false;
    const s = normalisiere(zeile).replace(/[.!]+$/, '');
    return /^(?:ich akzeptiere (?:den )?(?:kaeuferschutz|sicher bezahlen|die kauffunktion|barzahlung bei abholung)|(?:kaeuferschutz|sicher bezahlen|barzahlung bei abholung) (?:ist vereinbart|geht fuer mich in ordnung|akzeptiere ich)|wir machen es mit kaeuferschutz)$/.test(s);
  }

  function ergebnisTitel({ stufe, hinweise }) {
    return stufe === 'Neutral' && Array.isArray(hinweise) && hinweise.includes('ZahlungOffen')
      ? 'chatKlaeren' : 'chat' + stufe;
  }

  // Keine Texte oder Rollen in Ergebnis und Teilen übernehmen. Jede Zeile
  // behält die Grenzen ihrer Nachricht, auch nach einer manuellen Korrektur.
  function kontext(sichtbar, pruefbar) {
    return sichtbar.flatMap((e,i) => {
      const auslassen = !pruefbar(e);
      const vor = sichtbar[i-1];
      const antwort = vor?.von === 'ich' && e.von === 'andere' && !vor.textUnsicher &&
        !e.textUnsicher && AC.chatpruefung.schutzAngebot(vor.text);
      return (auslassen ? ['>'] : e.text.trim().split(/[\r\n]+/)).map((_,j) => ({
        nr:i, von:e.von, auslassen, unsicher:!!(e.textUnsicher || e.doppelt), antwort:!!antwort && j===0
      }));
    });
  }

  function pruefe(eingabe, kontext, fund) {
    const text = bereinigt(eingabe);
    if (!text) return { stufe: 'Leer', gruende: [] };
    const gruende = new Set();
    let vorher = new Set(), vorZeile, letzteRolle, offen = false, unsicher = false;
    // Vollständige Zitatzeilen und wiedergegebene Rede auslassen. Anführungszeichen
    // um einzelne Begriffe wie „Freunde“ machen eine Forderung nicht harmlos.
    for (const [i,zeile] of text.split(/[\r\n]+/).entries()) {
      const rolle = kontext?.[i];
      // Nur ein konkretes Angebot darf die Sprechergrenze überqueren.
      if (rolle && (rolle.von !== letzteRolle || rolle.von === 'offen' || rolle.unsicher || kontext[i-1]?.unsicher)) {
        vorher.clear();
      }
      letzteRolle = rolle?.von;
      if (rolle && !rolle.auslassen && (rolle.unsicher || rolle.von === 'offen' || rolle.von === 'ich')) unsicher = true;
      if (rolle?.antwort) vorher.add('Angebot');
      if (/^\s*(?:>|["„“«»].*["“”«»]\s*$)/u.test(zeile)) {
        vorher.clear();
        continue;
      }
      if (offen && zusage(zeile, rolle)) offen = false;
      const saetze = zeile.split(/[!?;](?=\s|$)|\.(?=\s|$)|,(?=\s+(?:nur|aber|bitte|zahl|ueberweis|überweis|please|nicht|ich schicke)\b)|\s(?:aber|sondern|but|instead)\s/iu);
      let position = 0;
      for (const teil of saetze) {
        position = zeile.indexOf(teil,position) + teil.length;
        if (!teil.trim()) continue;
        const jetzt = new Set();
        const satz = normalisiere(ohneLinks(teil, jetzt).replace(/["„“”«»]/g, ''));
        if (/^\s*["„“«»].*["“”«»]\s*$/u.test(teil)) {
          vorher.clear();
          continue;
        }
        zahlungsabsprache(satz, zeile[position] === '?', vorher, jetzt);
        if (!rolle && schutzAngebot(teil)) jetzt.add('Angebot');
        if (jetzt.has('Offen') || jetzt.has('KeinSchutz')) offen = true;
        const melde = (id, zusammen = false) => {
          gruende.add(id);
          fund?.(id, i, zusammen ? vorZeile : i);
        };
        if (jetzt.has('Bank') || (jetzt.has('Bankwunsch') && vorher.has('Versandkauf')) ||
            (vorher.has('Bankwunsch') && jetzt.has('Versandkauf'))) melde('Bank', !jetzt.has('Bank'));
        if (jetzt.has('Schutz') || (jetzt.has('KeinSchutz') && (vorher.has('Bankwunsch') || vorher.has('Versandkauf'))) ||
            (vorher.has('KeinSchutz') && (jetzt.has('Bankwunsch') || jetzt.has('Versandkauf')))) melde('Schutz', !jetzt.has('Schutz'));
        if (hinweis(satz)) {
          // „Ich kann nicht kommen“ ändert nichts am Ziel einer nachgemachten
          // Adresse. Konkrete Warnungen vor genau diesem Link bleiben neutral.
          if (jetzt.has('Phishing') && !/\b(?:warn\w*|betrug\w*|vorsicht|achtung|phishing|scam|klick\w*|oeffne\w*|click|open|beware|zitat|schrieb)\b/.test(satz)) {
            melde('Phishing');
          }
          vorZeile = i;
          vorher = jetzt.has('KeinSchutz') ? new Set(['KeinSchutz']) : new Set();
          continue;
        }
        erfasse(satz, jetzt);
        // Die gemeinsame Regel entscheidet. Für die Zuordnung zusätzlich prüfen,
        // ob bereits eine einzelne Aussage genügt. Alte Treffer nie weiterreichen.
        const einzeln = new Set(), davor = new Set();
        if (fund) {
          kombiniere(jetzt, id => einzeln.add(id));
          kombiniere(vorher, id => davor.add(id));
        }
        kombiniere(new Set([...vorher, ...jetzt]), id => {
          if (!fund || einzeln.has(id)) melde(id);
          else if (!davor.has(id)) melde(id, true);
          else gruende.add(id);
        });
        vorZeile = i;
        vorher = jetzt;
      }
    }
    // Eine Zahlungsbedingung kann mehrere Beschreibungen desselben Risikos erfüllen.
    if (gruende.has('Vorkasse') || gruende.has('Freunde')) {
      gruende.delete('Bank');
      gruende.delete('Schutz');
    }
    if (gruende.has('Bank')) gruende.delete('Schutz');
    const ids = [...gruende];
    const hoch = ids.some((id) => STARK.has(id)) || ids.length >= 2;
    const ergebnis = { stufe: hoch ? 'Hoch' : ids.length ? 'Vorsicht' : 'Neutral', gruende: ids };
    const hinweise = [];
    if (offen && !ids.some(id => ['Bank','Schutz','Freunde','Vorkasse'].includes(id))) hinweise.push('ZahlungOffen');
    if (unsicher) hinweise.push('Zuordnung');
    if (hinweise.length) ergebnis.hinweise = hinweise;
    return ergebnis;
  }

  // Ausschließlich Indizes und Regelschlüssel. Unklare Rollen, eigene Beiträge
  // und unsichere Texterkennung erhalten keine personenbezogene Markierung.
  function mitFundstellen(text, rollen) {
    const fundstellen = [];
    const zeilen = bereinigt(text).split(/[\r\n]+/);
    const passend = zeilen.length === (rollen?.length ?? String(text).trim().split(/[\r\n]+/).length);
    const eindeutig = i => passend && Number.isInteger(i) && (!rollen ||
      (rollen[i]?.von === 'andere' && !rollen[i].unsicher && !rollen[i].auslassen &&
       Number.isInteger(rollen[i].nr)));
    const ergebnis = pruefe(text, rollen, (id, ende, anfang) => {
      if (!eindeutig(anfang) || !eindeutig(ende)) return;
      const von = rollen ? rollen[anfang].nr : anfang;
      const bis = rollen ? rollen[ende].nr : ende;
      fundstellen.push({ id, von, bis, stark: STARK.has(id) });
    });
    // Die Schlussbereinigung kann einzelne Zahlungsgründe zusammenfassen.
    return { ergebnis, fundstellen: fundstellen.filter(f => ergebnis.gruende.includes(f.id)) };
  }

  AC.chatpruefung = { pruefe, mitFundstellen, kontext, linkHinweise, schutzAngebot, ergebnisTitel };
})();
