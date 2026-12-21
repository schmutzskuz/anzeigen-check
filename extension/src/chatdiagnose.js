// Nur in der entpackten Entwicklerfassung. Kein Protokoll und kein Speicher.
(() => {
  'use strict';
  const AC = globalThis.AnzeigenCheck;
  const typen = ['li', 'div', 'section', 'ol', 'ul', 'time', 'span', 'p', 'button'];
  const gruende = {
    keineListe: ['Keine sichtbare Liste', 'No visible list'],
    mehrereListen: ['Mehrere sichtbare Listen', 'Multiple visible lists'],
    laedt: ['Liste noch im Aufbau', 'List still loading'],
    knoten: ['Unerwarteter Listenknoten', 'Unexpected list node'],
    verdeckt: ['Listeneintrag verborgen', 'Hidden list item'],
    verschachtelt: ['Weitere Liste oder Zeile im Eintrag', 'Nested list or item'],
    karte: ['Kein passender Kartenaufbau', 'Unrecognised card structure'],
    zahlung: ['Unerwarteter Aufbau der Zahlungskarte', 'Unexpected payment card structure'],
    rahmen: ['Bewertung nicht einzeln im erwarteten Abschnitt', 'Unexpected rating wrapper or siblings'],
    aufbau: ['Aufbau von Bewertung oder Fußzeile abweichend', 'Unexpected rating body or footer'],
    absatz: ['Bewertungszeile leer oder mit Zusatzinhalt', 'Empty rating line or extra content'],
    aktion: ['Unerwartetes Bedienelement', 'Unexpected control'],
    symbole: ['Aufbau der fünf Sterne abweichend', 'Unexpected star layout'],
    eintrag: ['Nachricht ohne Listenkennzeichnung', 'Missing list item marker'],
    richtung: ['Keine eindeutige Nachrichtenrichtung', 'Missing or ambiguous direction'],
    gemischt: ['Systemkarte und Nachricht im selben Eintrag', 'System card and message in one item'],
    anhang: ['Medien oder Anhang', 'Media or attachment'],
    textzahl: ['Kein eindeutiges Textfeld', 'Missing or ambiguous text field'],
    blase: ['Textfeld oder Zusatzinhalt in der Sprechblase unerwartet', 'Unexpected message bubble structure'],
    textVerdeckt: ['Textfeld verborgen', 'Hidden text field'],
    textinhalt: ['Zusätzliche Elemente im Textfeld', 'Extra elements in text field'],
    leer: ['Leeres Textfeld', 'Empty text field'],
    kopie: ['Widersprüchliche Kopien', 'Conflicting copies'],
    anzahl: ['Nachrichtenlimit erreicht', 'Message limit reached'],
    laenge: ['Zeichenlimit erreicht', 'Character limit reached'],
    keineTexte: ['Keine Textnachrichten', 'No text messages'],
  };
  const merkmale = {
    eingang: ['eingehend', 'incoming'], ausgang: ['ausgehend', 'outgoing'],
    system: ['System', 'system'], bewertet: ['Bestätigung', 'confirmation'],
    sterne: ['Sterne', 'stars'], text: ['Textfeld', 'text field'],
    zahlung: ['Zahlungskarte', 'payment card'],
  };

  function befund(grund, position, el, s, sichtbar) {
    if (!el) return { grund };
    if (el.nodeType !== Node.ELEMENT_NODE) return { grund, position, typ: 'Text' };
    // Niemals unbekannte Tag-Namen, Attribute, IDs, Inhalte oder URLs übernehmen.
    const typ = typen.includes(el.localName) ? el.localName : '–';
    const marken = [];
    for (const [name, selektor] of Object.entries({
      system: s.system, bewertet: s.bewertung, sterne: s.sterne, text: s.text,
      zahlung: s.zahlung.inhalt + ',' + s.zahlung.transaktionen,
    })) {
      if (el.matches(selektor) || el.querySelector(selektor)) marken.push(name);
    }
    for (const blase of el.querySelectorAll(s.richtung)) {
      const art = blase.dataset.testid === 'INBOUND' ? 'eingang' : 'ausgang';
      if (!marken.includes(art)) marken.push(art);
    }
    const bedienbar = (el.matches(s.interaktiv) && sichtbar(el)) ||
      [...el.querySelectorAll(s.interaktiv)].some(sichtbar);
    return { grund, position, typ, marken, bedienbar };
  }

  // Auch im Popup ausschließlich fest vorgegebene Wörter und die laufende Position anzeigen.
  const wort = paar => paar[AC.i18n.sprache === 'de' ? 0 : 1];
  function beschreibe({ grund, position, typ, marken, bedienbar }) {
    if (typeof grund !== 'string' || !Object.hasOwn(gruende, grund)) return '';
    const ursache = wort(gruende[grund]) + '.';
    if (!Number.isSafeInteger(position) || position < 1) return ursache;
    const tag = typen.includes(typ) || typ === 'Text' ? typ : '–';
    const ort = wort(['Eintrag ', 'Item ']) + position + ' (' + tag + '). ';
    if (!Array.isArray(marken)) return ort + ursache;
    const liste = Object.keys(merkmale).filter(k => marken.includes(k)).map(k => wort(merkmale[k]));
    return ort + ursache + wort([' Merkmale: ', ' Markers: ']) + (liste.join(', ') || '–') +
      wort(['. Bedienelement sichtbar: ', '. Visible control: ']) + wort(bedienbar ? ['ja', 'yes'] : ['nein', 'no']) + '.';
  }

  let feld;
  function einrichten(start) {
    const label = document.createElement('label');
    feld = document.createElement('input');
    feld.type = 'checkbox';
    feld.autocomplete = 'off';
    feld.id = 'chat-diagnose';
    label.append(feld, wort([' Lokale Diagnose für diese Prüfung', ' Local diagnostics for this check']));
    start.before(label);
  }
  function zuruecksetzen() {
    const aktiv = feld?.checked === true;
    if (feld) feld.checked = false;
    return aktiv;
  }
  AC.chatdiagnose = { befund, beschreibe, einrichten, zuruecksetzen };
})();
