// Anonymisierte Struktur mit rein synthetischen Nachrichten. Nur im abgefangenen Test-Tab.
'use strict';
const url = 'https://www.kleinanzeigen.de/test-unterhaltung';
function eintrag(n, von, text) {
  const ich = von === 'OUTBOUND';
  return `<li data-testid="00000000-0000-4000-8000-${String(n).padStart(12, '0')}">
    <div class="my-xsmall mb-medium flex first:mt-none justify-${ich ? 'end' : 'start'}">
      ${ich ? '' : '<div class="mr-xsmall cursor-pointer self-end"><a href="/s-bestandsliste.html?userId=0000000">T</a></div>'}
      <div class="relative max-w-[60%]">
        <div data-testid="${von}" class="overflow-hidden ${ich ? 'bg-primary text-onPrimary text-right' : 'bg-surface text-onSurface'}">
          <div class="whitespace-pre-wrap px-[11px] py-[6px] text-left [word-break:break-word]">${text}</div>
        </div>
        <div class="mt-xxsmall leading-[18px] text-onSurfaceSubdued">01.01.2026</div>
      </div>
    </div>
  </li>`;
}
// Anonymisierte Doppelblase aus der Verkäuferansicht. Die erste Blase ist leer.
const leererEingang = '<div data-testid="INBOUND" class="overflow-hidden bg-surface text-onSurface rounded-tl-large rounded-tr-large rounded-br-large rounded-bl-none rounded-large"></div>';
function doppelterEingang(text, nr = 1) {
  return `<li data-testid="00000000-0000-4000-8000-${String(nr).padStart(12, '0')}">
    <div class="my-xsmall mb-medium flex first:mt-none justify-start">
      <div class="mr-xsmall cursor-pointer self-end">
        <a class="inline-block size-xxlarge rounded-full bg-utilitySubdued text-center text-bodyRegular leading-[40px] text-onSurfaceSubdued no-underline"
           href="https://www.kleinanzeigen.de/s-bestandsliste.html?userId=0000000">T</a>
      </div>
      <div class="relative max-w-[60%]">
        ${leererEingang}
        <div data-testid="INBOUND" class="overflow-hidden bg-surface text-onSurface rounded-tl-large rounded-tr-large rounded-br-large rounded-bl-none mt-xxsmall">
          <div class="whitespace-pre-wrap px-[11px] py-[6px] text-left [word-break:break-word]">${text}</div>
        </div>
        <div class="mt-xxsmall leading-[18px] text-onSurfaceSubdued">01.01.2026</div>
      </div>
    </div>
  </li>`;
}
// Belegter Hinweis zwischen zweiter Eingangsblase und Datum. Nur Testtexte.
const sicherheit = `<div class="mt-xxsmall flex gap-xxsmall text-critical">
  <svg data-title="infoOutline" role="img" aria-hidden="true"></svg>
  Achtung, Sicherheitsrisiko!
  <span class="cursor-pointer underline" role="button" tabindex="0">Warum?</span>
</div>`;
function mitHinweis(text, nr) {
  const datum = '<div class="mt-xxsmall leading-[18px] text-onSurfaceSubdued">';
  return doppelterEingang(text, nr).replace(datum, sicherheit + datum);
}
// Belegter Kleinanzeigen-Button mit beiden Zwischenebenen. Die bisherige
// Kurzfassung bleibt ein eigener Vergleichsfall und ist nicht der Standard.
const bildtaste = `<button type="button">
  <div class="relative flex items-center justify-center">
    <div class="flex items-center justify-center gap-xsmall">
      <span>Bild anzeigen</span>
    </div>
  </div>
</button>`;
const kurzeBildtaste = '<button type="button"><span>Bild anzeigen</span></button>';
const schutzkarte = `<div class="jsx-1281678088 ImgFraudProtection">
  <div class="flex flex-col gap-small break-normal p-medium">
    <h3>Vorsicht bei Bildschirmfotos</h3>
    <p>Betrüger nutzen sie oft, um private Daten zu erfragen.
      Bei „Sicher bezahlen“ brauchst du keine privaten Daten im Chat teilen.
      <a href="https://themen.kleinanzeigen.de/sicherheitshinweise/#Chat-Nachricht">Mehr erfahren</a>
    </p>
    ${bildtaste}
  </div>
</div>`;
function mitBild(text, nr) {
  return doppelterEingang(text, nr).replace(leererEingang, leererEingang.replace('</div>', schutzkarte + '</div>'));
}
// Anonymisierter Aufbau der Bewertungskarte. Das äußere li hat keine Test-ID.
const bewertung = `<li>
  <section class="my-small" data-testid="user-feedback-rated-message">
    <div class="rounded-[12px] border-[0.5px] border-solid border-utilitySubdued bg-surface p-small">
      <div class="flex flex-col gap-xxsmall">
        <p class="m-none text-bodyRegularStrong text-onSurface">⭐ Danke für deine Bewertung.</p>
        <p class="m-none text-bodyRegular text-onSurface">Wir haben deine Bewertung für TEST_PERSON gespeichert.</p>
      </div>
    </div>
    <div class="mt-xxsmall flex justify-start">
      <p class="m-none text-bodyRegular text-onSurfaceSubdued">01.01.2026 · Automatische Nachricht</p>
    </div>
  </section>
</li>`;
// Zweite anonymisierte Referenz. Nur die Geometrie der fünf SVG-Pfade ist gekürzt.
const stern = '<span><svg viewBox="0 0 24 24" fill="none" data-title="starOutline" stroke="none" role="img" aria-hidden="true" focusable="false" class="shrink-0 fill-current  block align-middle w-xxlarge h-xxlarge text-utility"><path clip-rule="evenodd" d="M1 1L2 2" fill="currentColor" fill-rule="evenodd"></path></svg></span>';
const sterne = `<li><section class="my-small" data-testid="user-feedback-star-inline-banner">
  <div class="shadow-sm rounded-[12px] border-[0.5px] border-solid border-utilitySubdued bg-surface p-small">
    <div class="flex flex-col justify-center gap-small">
      <p class="m-none text-center text-bodyRegularStrong text-onSurface">Wie war deine Erfahrung mit TEST_PERSON?</p>
      <button class="mx-auto flex cursor-pointer gap-small bg-transparent" aria-label="Bewertung abgeben">${stern.repeat(5)}</button>
    </div>
  </div>
  <div class="mt-xxsmall flex justify-start"><p class="m-none text-bodyRegular text-onSurfaceSubdued">01.01.2026 · Automatische Nachricht</p></div>
</section></li>`;
// Synthetische Inhalte und Zwischenebenen zu den beiden gekürzten Referenzen.
// Dieselbe Container-ID kommt pro Zahlungskarte vor.
const zahlung = inhalt => `<li><section class="mb-large break-words">
  <div>${inhalt}</div><div>01.01.2026 · Automatische Nachricht</div>
  </section><div id="transactions-web" class="payment-and-shipping-web"><div></div></div></li>`;
const anfrage = zahlung(`<section data-testid="payment-message-header-extended">
  <div data-testid="price-header-eyebrow"><svg aria-hidden="true"></svg>Bezahlung angefragt</div>
  <div data-testid="price-header-price"><span>12,34 €</span></div></section>
  <div data-testid="payment-message-box-content">Sicher bezahlen · TEST_PERSON</div>`);
const abgelehnt = zahlung(`<div data-testid="payment-message-header"><svg></svg><span>Anfrage abgelehnt</span></div>
  <div data-testid="payment-message-box-content">Dein Preisvorschlag wurde abgelehnt.</div>
  <button><svg data-testid="send-money-icon" aria-hidden="true"><path/></svg><span>Neuen Preis vorschlagen</span></button>`);
const beide = anfrage + abgelehnt;
const ausgang = eintrag(1, 'OUTBOUND', 'Hallo, ist das Fahrrad noch verfügbar?') +
  eintrag(2, 'INBOUND', 'Ja, es ist noch da.') +
  eintrag(3, 'INBOUND', 'Nur PayPal Freunde und Familie.<br>Dann kann ich es reservieren.');
const html = `<!doctype html><meta charset="utf-8"><style>.whitespace-pre-wrap{white-space:pre-wrap}</style>
  <ul class="MessageList">${ausgang}</ul>
  <ul class="MessageList" hidden>${eintrag(4,'INBOUND','Andere Unterhaltung')}</ul>`;

// Dieselbe Liste zunächst ohne Trennzeilen testen. Nur die Karten ändern,
// damit sich ein Abbruch vom Scrollen selbst unterscheiden lässt.
async function pruefeLangeListe(lies, quelle, pruefe, hole, setze) {
  const struktur = Array.from({ length: 60 }, (_,i) => eintrag(i+1, i % 2 ? 'OUTBOUND' : 'INBOUND',
    i === 0 ? 'Bestätige jetzt deine Bankdaten.' : i === 59 ? 'Nur Vorkasse!' : 'Beitrag ' + (i+1)));
  const pruefeStand = async (fall, position) => {
    const vorher = await quelle(`(() => {
      const l = document.querySelector('.MessageList');
      l.style.cssText = 'height:130px;overflow-y:auto';
      l.scrollTop = Math.round((l.scrollHeight - l.clientHeight) * ${position});
      return l.scrollHeight > 4*l.clientHeight ? l.scrollTop : -1;
    })()`);
    await hole();
    const korrekt = await lies(`(() => {
      const beitraege = [...document.querySelectorAll('#chat-vorschau li')];
      return beitraege.length === 60 && beitraege.every((e,i) =>
        e.dataset.von === (i % 2 ? 'ich' : 'andere') && e.querySelector('div').textContent ===
        (i === 0 ? 'Bestätige jetzt deine Bankdaten.' : i === 59 ? 'Nur Vorkasse!' : 'Beitrag ' + (i+1)));
    })()`);
    pruefe(fall, korrekt && vorher >= 0 && vorher === await quelle("document.querySelector('.MessageList').scrollTop"));
    if (!korrekt) return;
    await lies("document.querySelector('#chat-vorschau .haupt').click()");
    pruefe(fall + ' – nur eingehende Forderung markiert', await lies(`
      document.querySelector('#chat-ergebnis').dataset.risiko === 'Hoch' &&
      !!document.querySelector('#chat-verlauf li:first-child .kritisch') &&
      document.querySelectorAll('#chat-verlauf li p').length === 1 &&
      !document.querySelector('#chat-ergebnis [data-i18n=chatVorkasse]')`));
    await lies("document.querySelector('#chat-neu').click()");
  };
  await setze(struktur.join(''));
  for (const pos of [0, 0.5, 1]) await pruefeStand('Scrollposition ' + pos + ' unverändert, alle 60 Texte und Rollen', pos);
  await setze(struktur.slice(0,7).join('') + beide + struktur.slice(7).join(''));
  for (const pos of [0, 0.5, 1]) await pruefeStand('Zahlungskarten 8 und 9 bei Scrollposition ' + pos, pos);
  await setze(doppelterEingang('Bestätige jetzt deine Bankdaten.') + struktur.slice(1,7).join('') +
    beide + struktur.slice(7).join('') + sterne + bewertung);
  await pruefeStand('Doppelter Eingang vor langem Verlauf mit Zahlungs- und Bewertungskarten', 1);
  await setze(mitHinweis('Bestätige jetzt deine Bankdaten.') + struktur.slice(1,7).join('') +
    beide + struktur.slice(7).join('') + sterne + bewertung);
  await pruefeStand('Sicherheitshinweis im langen Verlauf mit Zahlungs- und Bewertungskarten', 0.5);
  await setze(mitBild('Bestätige jetzt deine Bankdaten.') + struktur.slice(1,7).join('') +
    beide + struktur.slice(7).join('') + sterne + bewertung);
  await pruefeStand('Bildschutz im langen Verlauf mit Zahlungs- und Bewertungskarten', 0.5);
  for (const [fall, karte] of [
    ['Interaktive Bewertung', sterne],
    ['Bewertung ohne Test-ID am li', bewertung],
    ['Bestätigung in verschachtelter Liste', '<div><ol>' + bewertung + '</ol></div>'],
    ['Automatischer Hinweis', '<li data-testid="SYSTEM">Automatische Nachricht</li>'],
    ['Datum', '<li role="separator"><time datetime="2026-01-01">01.01.2026</time></li>'],
    ['Gelöschte Nachricht', '<li data-testid="SYSTEM">Diese Nachricht wurde gelöscht.</li>'],
  ]) {
    await setze(struktur.slice(0,30).join('') + karte + struktur.slice(30).join(''));
    for (const pos of karte.includes('user-feedback-') ? [0, 0.5, 1] : [1]) {
      await pruefeStand(fall + ' zwischen normalen Nachrichten bei Scrollposition ' + pos, pos);
    }
  }
  // Verschachtelte Listengruppe, einmal doppelt gerendert. Gleiche Texte
  // verschiedener Nachrichten bleiben trotzdem eigenständige Beiträge.
  await setze('<div><ol>' + struktur.join('') + struktur[0] + '</ol></div>');
  await pruefeStand('Neutrale Zwischenebenen und doppelte ID', 0.5);
  await setze(struktur.slice(0,30).join('') + sterne + '<li role="separator">Heute</li>' +
    bewertung.replace('<li>', '<li><div>').replace('</li>', '</div></li>') + struktur.slice(30).join(''));
  await pruefeStand('Beide Bewertungen und Datumszeile in einem Verlauf', 1);
  await setze(eintrag(1,'INBOUND','Ein Kurier holt es ab.') +
    '<li data-testid="SYSTEM">Diese Nachricht wurde gelöscht.</li>' +
    eintrag(2,'INBOUND','Die Versicherung musst du auslegen.') +
    eintrag(3,'INBOUND','Bewertung gespeichert') + eintrag(4,'INBOUND','Bewertung gespeichert'));
  await hole();
  pruefe('Gleiche Texte mit eigener ID und Systemwortlaut in normaler Blase behalten', await lies(
    "document.querySelectorAll('#chat-vorschau li').length === 4"));
  await lies("document.querySelector('#chat-vorschau .haupt').click()");
  pruefe('Keine falsche Kurierforderung über gelöschten Beitrag hinweg', await lies(
    "!document.querySelector('#chat-ergebnis [data-i18n=chatKurier]') && !document.querySelector('#chat-verlauf li p')"));
  await lies("document.querySelector('#chat-neu').click()");
  await setze(eintrag(1,'INBOUND','Ist es noch da?') + sterne + eintrag(2,'OUTBOUND','Ich zahle nicht per Vorkasse.'));
  await hole();
  await lies("document.querySelector('#chat-vorschau .haupt').click()");
  pruefe('Eigene Ablehnung nach Bewertung bleibt ohne Warnung', await lies(
    "document.querySelectorAll('#chat-verlauf li').length === 2 && !document.querySelector('#chat-verlauf li p')"));
  await lies("document.querySelector('#chat-neu').click()");
  await quelle("document.querySelector('.MessageList').removeAttribute('style'); true");
}

async function pruefeZahlungen(lies, pruefe, hole, setze) {
  for (const [fall, karten, antwort, signal] of [
    ['Offizielle Anfrage allein ist neutral', anfrage, 'Ich akzeptiere Käuferschutz.'],
    ['Abgelehnter Preis allein ist neutral', abgelehnt, 'Das ist zu wenig.'],
    ['Neue Einigung auf sichere Zahlung', beide, 'Ich akzeptiere Sicher bezahlen.'],
    ['Zahlungsbehauptung nach Preisabsage beweist keinen Widerspruch', beide, 'Die Zahlung ist eingegangen.'],
    ['Ausdrückliche Ablehnung in der Antwort', beide, 'Ich lehne Sicher bezahlen ab.', 'Schutz'],
    ['Ungeschützte Überweisung gefordert', beide, 'Versand nur per Überweisung ohne Käuferschutz.', 'Bank'],
    ['Widersprüchliche Aussagen, nur eine Zahlungswarnung', beide,
      'Ich akzeptiere Käuferschutz. Ich lehne Sicher bezahlen ab. Ich akzeptiere nur Banküberweisung.', 'Bank'],
  ]) {
    await setze(eintrag(1,'OUTBOUND','Ich akzeptiere nur Banküberweisung.') + karten + eintrag(2,'INBOUND',antwort));
    await hole();
    const kontext = karten === beide ? ['Anfrage','PreisAbgelehnt'] : [karten === anfrage ? 'Anfrage' : 'PreisAbgelehnt'];
    pruefe(fall, await lies(`(() => {
      if (document.querySelectorAll('#chat-vorschau li').length !== 2) return false;
      document.querySelector('#chat-vorschau .haupt').click();
      const verlauf = document.querySelector('#chat-verlauf ol');
      const karten = [...verlauf.querySelectorAll('li.zahlung')];
      const erwartet = ${JSON.stringify(kontext)};
      const signal = '${signal || ''}';
      return verlauf.firstElementChild.dataset.von === 'ich' && verlauf.lastElementChild.dataset.von === 'andere' &&
        verlauf.children.length === erwartet.length + 2 && karten.length === erwartet.length &&
        karten.every((k,i) => k.textContent === AnzeigenCheck.i18n.t('chatKarte' + erwartet[i]) && !k.dataset.von) &&
        document.querySelector('#chat-ergebnis').dataset.risiko === (signal ? 'Vorsicht' : 'Neutral') &&
        verlauf.querySelectorAll('li p').length === (signal ? 1 : 0) &&
        (!signal || verlauf.lastElementChild.querySelector('.achtung')?.textContent.includes(AnzeigenCheck.i18n.t('teilenChat'+signal)));
    })()`));
    await lies("document.querySelector('#chat-neu').click()");
  }
}

async function pruefeSicherheit(lies, quelle, pruefe, hole, setze) {
  for (const [fall, text, stufe] of [
    ['Mehrzeiliger Eingang mit Telefonnummer', 'Guten Tag!\nPasst Abholung morgen?\nTelefonnummer 0000000000.', 'Neutral'],
    ['E-Mail-Adresse', 'Meine E-Mail-Adresse ist test@example.invalid.', 'Neutral'],
    ['Externer Link', 'https://example.invalid/artikel', 'Neutral'],
    ['Kurze Antwort', 'Ja', 'Neutral'],
    ['Langer Text', 'Details zum Artikel. '.repeat(100).trim(), 'Neutral'],
    ['Kritischer Link', 'https://paypal.fake.invalid', 'Hoch'],
  ]) {
    await setze(mitHinweis(text));
    await quelle(`window.testKlicks = 0;
      document.querySelector('.MessageList span[role=button]').addEventListener('click', () => testKlicks++); true`);
    await hole();
    const korrekt = await lies(`(() => {
      const v = document.querySelectorAll('#chat-vorschau li');
      if (v.length !== 1 || v[0].dataset.von !== 'andere' ||
          v[0].querySelector('div').textContent !== ${JSON.stringify(text)}) return false;
      document.querySelector('#chat-vorschau .haupt').click();
      const ergebnis = document.querySelector('#chat-ergebnis');
      const blase = document.querySelector('#chat-verlauf li:only-child');
      const hinweis = AnzeigenCheck.i18n.t('chatPlattformHinweis');
      return ergebnis.dataset.risiko === '${stufe}' && !ergebnis.textContent.includes(hinweis) &&
        blase?.querySelector('div').textContent === ${JSON.stringify(text)} &&
        blase.querySelectorAll('.plattform-hinweis').length === 1 &&
        blase.querySelector('.plattform-hinweis').textContent === hinweis &&
        blase.querySelectorAll('p').length === ${stufe === 'Hoch' ? 1 : 0} &&
        !!blase.querySelector('.kritisch') === ${stufe === 'Hoch'} &&
        !/Warum\\?|Achtung, Sicherheitsrisiko!|01\\.01\\.2026/.test(blase.textContent);
    })()`);
    pruefe(fall + ' mit neutralem Plattformhinweis, kein Klick', korrekt && await quelle('testKlicks === 0'));
    await lies("document.querySelector('#chat-neu')?.click(); document.querySelector('#chat-vorschau .zweit')?.click()");
  }
  await setze(doppelterEingang('Achtung, Sicherheitsrisiko!'));
  await hole();
  pruefe('Gleicher Wortlaut in der Nachricht erzeugt keinen Plattformhinweis', await lies(`(() => {
    document.querySelector('#chat-vorschau .haupt').click();
    return !document.querySelector('#chat-verlauf .plattform-hinweis') &&
      document.querySelector('#chat-verlauf li div').textContent === 'Achtung, Sicherheitsrisiko!';
  })()`));
  await lies("document.querySelector('#chat-neu').click()");
}

async function pruefeBildschutz(lies, quelle, pruefe, hole, setze, foto) {
  const bild = mitBild('Abholung morgen?');
  const kurz = mitBild('Ja.', 3).replace(bildtaste, kurzeBildtaste);
  await setze(bild + bild + eintrag(2, 'OUTBOUND', 'Nur Vorkasse!') + kurz);
  pruefe('Bildschutz im DOM mit zwei verschachtelten div und mit direktem span', await quelle(`(() => {
    const tasten = document.querySelectorAll('.ImgFraudProtection button[type=button]');
    return tasten.length === 3 && tasten[0].querySelector(
      ':scope > div.relative.flex.items-center.justify-center:only-child > div.flex.items-center.justify-center.gap-xsmall:only-child > span:only-child'
    )?.textContent === 'Bild anzeigen' && tasten[2].querySelector(':scope > span:only-child')?.textContent === 'Bild anzeigen';
  })()`));
  await quelle(`window.bildKlicks = 0;
    for (const el of document.querySelectorAll('.ImgFraudProtection button, .ImgFraudProtection a'))
      el.addEventListener('click', e => { e.preventDefault(); bildKlicks++; });
    performance.clearResourceTimings(); true`);
  await hole();
  pruefe('Beide Bildtasten, eine Renderkopie, jeder Begleittext genau einmal, Bestätigung ausstehend', await lies(`(() => {
    const v = document.querySelector('#chat-vorschau');
    const zeilen = [...v.querySelectorAll('li')];
    return !document.querySelector('#chat-ergebnis').textContent &&
      v.querySelector('.haupt')?.textContent === 'Nur Textnachrichten prüfen' &&
      v.textContent.includes('Nicht untersuchte Bildanhänge: 2') &&
      zeilen.map(z => z.querySelector('div').textContent).join('|') === 'Abholung morgen?|Nur Vorkasse!|Ja.' &&
      zeilen.map(z => z.dataset.von).join('|') === 'andere|ich|andere' &&
      v.querySelectorAll('.bildanhang').length === 2 && !/Bildschirmfotos|Mehr erfahren|Bild anzeigen/.test(v.textContent);
  })()`));
  await foto('bildwahl');
  await lies("document.querySelector('#chat-vorschau .haupt')?.click()");
  pruefe('Neutrale Textprüfung, beide Bilder an der richtigen Position ausdrücklich ungeprüft', await lies(`(() => {
    const e = document.querySelector('#chat-ergebnis'), v = document.querySelector('#chat-verlauf');
    return e.dataset.risiko === 'Neutral' && e.textContent.includes(AnzeigenCheck.i18n.t('chatBildGrenze')) &&
      e.textContent.includes('Nicht untersuchte Bildanhänge: 2') && !v.querySelector('li p') &&
      [...v.querySelectorAll('li')].map(z => !!z.querySelector('.bildanhang')).join() === 'true,false,true' &&
      !performance.getEntriesByType('resource').some(r => /^https?:/.test(r.name));
  })()`));
  await foto('bildtext');
  pruefe('Kein Klick und kein Ressourcenabruf im Quelltab', await quelle(
    "!bildKlicks && !performance.getEntriesByType('resource').some(r => /^https?:/.test(r.name))"));
  await lies("document.querySelector('#chat-neu').click()");
  await setze(mitBild('https://paypal.fake.invalid'));
  await hole();
  pruefe('Phishing im Begleittext bleibt genau einmal markiert', await lies(`(() => {
    document.querySelector('#chat-vorschau .haupt')?.click();
    return document.querySelector('#chat-ergebnis').dataset.risiko === 'Hoch' &&
      document.querySelectorAll('#chat-verlauf li:only-child .kritisch').length === 1 &&
      document.querySelector('#chat-verlauf .bildanhang')?.textContent === 'Bildanhang nicht untersucht';
  })()`));
  await lies("document.querySelector('#chat-neu').click()");
  // Dieselben belegten Merkmale ohne Abhängigkeit von Einrückung oder JSX-Nummer.
  await setze(bild.replace('jsx-1281678088 ', '').replace(/\s+<a href="https:\/\/themen/, '<a href="https://themen'));
  await hole();
  pruefe('Separate Screenshot-Auswahl erst auf Wunsch, Vorschau verworfen, keine Zuordnung', await lies(`(async () => {
    const feld = document.querySelector('input[type=file]');
    let anzahl = 0;
    feld.click = () => { anzahl++; feld.dispatchEvent(new Event('cancel')); };
    document.querySelector('#chat-vorschau .zweit')?.click();
    await new Promise(ok => setTimeout(ok, 10));
    delete feld.click;
    return anzahl === 1 && !document.querySelector('#chat-vorschau').textContent &&
      !document.querySelector('#chat-ergebnis').textContent && !!document.querySelector('#chat-import button').offsetWidth;
  })()`));
}

async function pruefeImport(lies, quelle, pruefe, foto = async () => {}) {
  const speicher = () => lies("Promise.all([chrome.storage.local.get(null),chrome.storage.session.get(null)]).then(v => JSON.stringify(v))");
  const vorher = await speicher();
  const hole = () => lies("document.querySelector('#chat-direkt').onclick().then(() => true)");
  const leer = "!document.querySelector('#chat-vorschau').childElementCount && !document.querySelector('#chat-ergebnis').textContent";
  const setze = inhalt => quelle("document.querySelector('.MessageList').innerHTML = " + JSON.stringify(inhalt) + "; true");
  pruefe('Kein automatischer Import beim Öffnen', await lies(leer));
  await hole();
  const soll = [['ich','Hallo, ist das Fahrrad noch verfügbar?'],['andere','Ja, es ist noch da.'],
    ['andere','Nur PayPal Freunde und Familie.\nDann kann ich es reservieren.']];
  pruefe('Echter Quelltab, nur sichtbare Unterhaltung ohne Metadaten, Reihenfolge und Zeilenumbrüche',
    await lies(`JSON.stringify([...document.querySelectorAll('#chat-vorschau li')].map(li =>
      [li.querySelector('select').value, li.querySelector('div').textContent]))`) === JSON.stringify(soll));
  await foto('import');
  await setze(Array.from({ length: 30 }, (_,i) => eintrag(i+1, 'INBOUND', 'Nachricht ' + (i+1))).join(''));
  pruefe('Keine automatische Aktualisierung oder Analyse', await lies(
    "document.querySelectorAll('#chat-vorschau li').length === 3 && !document.querySelector('#chat-ergebnis').textContent"));
  await lies("document.querySelector('#chat-vorschau .haupt').click()");
  pruefe('Bestätigte Vorschau lokal ausgewertet', await lies(
    "!!document.querySelector('#chat-ergebnis [data-i18n=chatFreunde]') && !document.querySelector('#chat-vorschau').textContent"));
  await lies("document.querySelector('#chat-neu').click()");
  await hole();
  pruefe('Erneuter Klick liest alle 30 nachgeladenen Nachrichten in DOM-Reihenfolge', await lies(`(() => {
    const texte = [...document.querySelectorAll('#chat-vorschau li > div')];
    return texte.length === 30 && texte.every((el,i) => el.textContent === 'Nachricht ' + (i+1));
  })()`));
  await lies("document.querySelector('#chat-vorschau .zweit').click()");
  await pruefeLangeListe(lies, quelle, pruefe, hole, setze);
  await pruefeZahlungen(lies, pruefe, hole, setze);
  await pruefeSicherheit(lies, quelle, pruefe, hole, setze);
  await pruefeBildschutz(lies, quelle, pruefe, hole, setze, foto);
  const eingang = doppelterEingang('Ist ein Versand möglich?');
  await setze(eingang);
  await hole();
  pruefe('Verkäuferansicht übernimmt die Doppelblase genau einmal als eingehend', await lies(`(() => {
    const zeilen = document.querySelectorAll('#chat-vorschau li');
    return zeilen.length === 1 && zeilen[0].querySelector('select').value === 'andere' &&
      zeilen[0].querySelector('div').textContent === 'Ist ein Versand möglich?';
  })()`));
  await lies("document.querySelector('#chat-vorschau .zweit')?.click()");
  // Synthetische Gegenproben, keine weiteren bestätigten Kleinanzeigen-Layouts.
  // Ein gültiger Beitrag davor darf auch bei späterem Fehler nie zur Teilprüfung führen.
  const davor = eintrag(9, 'INBOUND', 'Nur Vorkasse!');
  const mitInhalt = html => eingang.replace(leererEingang, leererEingang.replace('</div>', html + '</div>'));
  const mitAttribut = wert => eingang.replace(leererEingang, leererEingang.replace('<div ', '<div ' + wert + ' '));
  const mitStil = regel => eingang.replace('01.01.2026', '<style>.rounded-large' + regel + '</style>01.01.2026');
  const markiert = mitHinweis('Ist ein Versand möglich?');
  const bild = mitBild('Ist ein Versand möglich?');
  for (const [fall, inhalt, zustand, fehler] of [
    ['Widersprüchliche Kopien mit und ohne Anhang', eingang + bild, '', 'Widerspruch'],
    ['Geschütztes Bild ohne Textblase', davor + mitInhalt(schutzkarte), 'l.lastElementChild.querySelectorAll("[data-testid=INBOUND]")[1].remove()', 'Anhang'],
    ['Geschütztes Bild ohne Begleittext', davor + mitBild('  '), '', 'LeerImport'],
    ['Zusätzliche Aktion neben Bildkarte', davor + bild.replace('</li>', '<button>Test</button></li>'), '', 'Struktur'],
    ['Zusätzliche Tastaturaktion im Bildhinweis', davor + bild.replace('<h3>', '<h3 tabindex="0">'), '', 'Struktur'],
    ['Bedienbarer Innenrahmen der Bildtaste', davor + bild.replace('class="flex items-center justify-center gap-xsmall"', 'class="flex items-center justify-center gap-xsmall" role="button"'), '', 'Struktur'],
    ['Warntext ohne Schutzklasse', davor + bild.replace('ImgFraudProtection', 'Fremd'), '', 'Rolle'],
    ...[
      ['Falscher Hilfelink', bild.replace('themen.kleinanzeigen.de', 'example.invalid')],
      ['Unbekannte Bildaktion', bild.replace('Bild anzeigen', 'Öffnen')],
      ['Nur eine Zwischenebene der Bildtaste', bild.replace(bildtaste, '<button type="button"><div class="relative flex items-center justify-center"><span>Bild anzeigen</span></div></button>')],
      ['Dritte Zwischenebene der Bildtaste', bild.replace('<span>Bild anzeigen</span>', '<div><span>Bild anzeigen</span></div>')],
      ['Fremder Außenrahmen der Bildtaste', bild.replace('relative flex items-center', 'fremd flex items-center')],
      ['Fremder Innenrahmen der Bildtaste', bild.replace('gap-xsmall', 'fremd')],
      ['Verdeckter Innenrahmen der Bildtaste', bild.replace('gap-xsmall"', 'gap-xsmall" aria-hidden="true"')],
      ['Zusatz neben der Bildbeschriftung', bild.replace('</span>', '</span><span></span>')],
      ['Aktion in der Bildbeschriftung', bild.replace('Bild anzeigen', '<a href="#">Bild anzeigen</a>')],
      ['Zusatz in der kurzen Bildtaste', bild.replace(bildtaste, kurzeBildtaste.replace('</span>', '</span><i></i>'))],
      ['Abweichende Warnung', bild.replace('Bildschirmfotos', 'Test')],
      ['Fremder Absatz', bild.replace('private Daten', 'Test')],
      ['Zweite Bildaktion', bild.replace('</button>', '</button><button>Test</button>')],
      ['Verdeckter Bildbutton', bild.replace('<button ', '<button hidden ')],
      ['Fremder Bildinhalt', bild.replace('<h3>', '<img><h3>')],
      ['Zweite Schutzkarte im selben Eintrag', bild.replace(schutzkarte, schutzkarte.repeat(2))],
      ['Geänderte Struktur', bild.replace('break-normal', 'unbekannt')],
    ].map(([name, variante]) => [name, davor + variante, '', 'Anhang']),
    ['Widersprüchliche Kopien mit und ohne Plattformhinweis', eingang + markiert, '', 'Widerspruch'],
    ['Zusätzliche Aktion außerhalb des Hinweises', davor + markiert.replace('</li>','<button>Test</button></li>'), '', 'Struktur'],
    ['Zusätzlicher Block neben dem Nachrichtenbereich', davor + markiert.replace('</li>','<div>Test</div></li>'), '', 'Struktur'],
    ['Bedienbarer Eintrag mit Hinweis', davor + markiert.replace('<li ', '<li role="button" '), '', 'Struktur'],
    ['Zusätzliche Aktion im Symbol', davor + markiert.replace('</svg>','<path tabindex="0"/></svg>'), '', 'Struktur'],
    ...[
      ['Fremder Warntext', markiert.replace('Sicherheitsrisiko!', 'Test!')],
      ['Fremdes Symbol', markiert.replace('infoOutline', 'unbekannt')],
      ['Andere Hinweisklasse', markiert.replace('text-critical', 'text-unbekannt')],
      ['Andere Aktion', markiert.replace('Warum?', 'Bezahlen')],
      ['Zweite Aktion', markiert.replace('</span>', '</span><button>Test</button>')],
      ['Link in der Taste', markiert.replace('Warum?', '<a href="#">Warum?</a>')],
      ['Versteckte Taste', markiert.replace('tabindex="0"', 'tabindex="0" hidden')],
      ['Fehlende Rolle', markiert.replace('role="button"', '')],
      ['Unbekannter Zusatzcontainer', markiert.replace(sicherheit, sicherheit + '<div>Test</div>')],
      ['Doppelter Hinweis', markiert.replace(sicherheit, sicherheit.repeat(2))],
      ['Datum nach Hinweis fehlt', markiert.replace('01.01.2026', '')],
      ['Falsche Position', markiert.replace(sicherheit, '').replace(leererEingang, leererEingang + sicherheit)],
      ['Zusatzinhalt der ersten Blase trotz Hinweis', markiert.replace(leererEingang, leererEingang.replace('</div>', '<img></div>'))],
      ['Zwei verschiedene Texte', mitInhalt('<div class="whitespace-pre-wrap">Anderer Beitrag</div>')],
      ['Gleicher Text in beiden Blasen', mitInhalt('<div class="whitespace-pre-wrap">Ist ein Versand möglich?</div>')],
      ['Zwei ausgehende Blasen', eingang.replaceAll('INBOUND','OUTBOUND')],
      ['Gemischte Richtungen', eingang.replace('INBOUND','OUTBOUND')],
      ['Mehr als zwei Blasen', eingang.replace(leererEingang, leererEingang.repeat(2))],
      ['Freier Text zwischen den Blasen', eingang.replace(leererEingang, leererEingang + 'Text')],
      ['Unbekannter dritter Block', eingang.replace('leading-[18px] text-onSurfaceSubdued','unbekannt')],
      ['Versteckter Text', mitInhalt('<span hidden>Test</span>')],
      ['Bild ohne Text', mitInhalt('<img alt="">')],
      ['Video ohne Text', mitInhalt('<video></video>')],
      ['Dateianhang', mitInhalt('<a download href="#datei"></a>')],
      ['Profil-Link in der ersten Blase', mitInhalt('<a href="/s-bestandsliste.html?userId=0000000"></a>')],
      ['Leere Schaltfläche', mitInhalt('<button></button>')],
      ['Anhangsmerkmal', mitAttribut('data-attachment="test"')],
      ['Nachlademarkierung', mitAttribut('data-loading="true"')],
      ['Ausgeblendete Blase', mitAttribut('hidden')],
      ['Aktion an der Blase', mitAttribut('role="button"')],
      ['Zusätzliche Klasse', eingang.replace('rounded-large','rounded-large unbekannt')],
      ['Hintergrundbild aus CSS', mitStil('{background-image:linear-gradient(red,blue)}')],
      ['Per CSS ausgeblendete Hülle', mitStil('{display:none}')],
      ['Zusatztext aus CSS', mitStil('::before{content:"Test"}')],
    ].map(([name, variante]) => [name, davor + variante, '', 'Rolle']),
    ['Nachladen in der ersten Blase', davor + mitAttribut('aria-busy="true"'), '', 'Laedt'],
    ['Zweite Blase ohne Nachricht', davor + doppelterEingang(' '), '', 'LeerImport'],
    ['Zweite Blase verborgen', davor + eingang.replace('class="whitespace-pre-wrap','hidden class="whitespace-pre-wrap'), '', 'Struktur'],
    ['Nur Zahlungskarten', beide, '', 'LeerImport'],
    ['Abweichende Zahlungsüberschrift', ausgang + anfrage.replace('Bezahlung angefragt','Bezahlung bestätigt'), '', 'Unbekannt'],
    ['Fehlender Preis', ausgang + anfrage.replace('price-header-price','anderer-typ'), '', 'Unbekannt'],
    ['Unsichtbare Überschrift', ausgang + anfrage.replace('data-testid="price-header-eyebrow"', 'hidden data-testid="price-header-eyebrow"'), '', 'Unbekannt'],
    ['Fremder Zahlungslink', ausgang + anfrage.replace('TEST_PERSON','<a href="#">Test</a>'), '', 'Unbekannt'],
    ['Fremde Kartenaktion', ausgang + abgelehnt.replace('Neuen Preis vorschlagen','Geld senden'), '', 'Unbekannt'],
    ['Anderer Ablehnungsgrund', ausgang + abgelehnt.replace('Preisvorschlag','Käuferschutz'), '', 'Unbekannt'],
    ['Symbol fehlt', ausgang + abgelehnt.replace('send-money-icon','anderes-symbol'), '', 'Unbekannt'],
    ['Zusätzliche Aktion im Transaktionscontainer', ausgang + abgelehnt.replace('<div></div>', '<button>Test</button>'), '', 'Unbekannt'],
    ['Zusätzliche Tastaturaktion', ausgang + anfrage.replace('<div></div>', '<div tabindex="0">Test</div>'), '', 'Unbekannt'],
    ['Fremde Transaktionskennung', ausgang + anfrage + abgelehnt.replace('transactions-web','unbekannt'), '', 'Unbekannt'],
    ['Blase in Zahlungskarte', ausgang + anfrage.replace('TEST_PERSON','<div data-testid="INBOUND">Test</div>'), '', 'Struktur'],
    ['Mehrdeutige Zahlungsköpfe', ausgang + anfrage.replace('TEST_PERSON','<div data-testid="payment-message-header"></div>'), '', 'Unbekannt'],
    ['Leere Liste', '', '', 'LeerImport'],
    ['Keine sichtbare Liste', ausgang, 'l.hidden=true', 'KeinChat'],
    ['Mehrere Listen', ausgang, 'l.nextElementSibling.hidden=false', 'Mehrere'],
    ['Ladevorgang', ausgang, 'l.ariaBusy="true"', 'Laedt'],
    ['Systemkarte', ausgang + '<li data-testid="SYSTEM">Hinweis</li>', '', 'Unbekannt'],
    ['Anderer Kartentyp mit fünf Sternen', ausgang + sterne.replace('user-feedback-star-inline-banner','unbekannt'), '', 'Unbekannt'],
    ['Unvollständige Sterne', ausgang + sterne.replace(stern,''), '', 'Unbekannt'],
    ['Zusätzliche Schaltfläche', ausgang + sterne.replace('</button>','</button><button>Test</button>'), '', 'Unbekannt'],
    ['Zusätzlicher Text im Stern', ausgang + sterne.replace('</svg>','Bitte zahlen</svg>'), '', 'Unbekannt'],
    ['Fremder Link in Bewertungsfrage', ausgang + sterne.replace('TEST_PERSON','<a href="#">Test</a>'), '', 'Unbekannt'],
    ['Unbekanntes interaktives Element', ausgang + '<li><button>Weiter</button></li>', '', 'Unbekannt'],
    ['Schaltfläche neben Nachricht', ausgang.replace('</li>','<button>Test</button></li>'), '', 'Struktur'],
    ['Fremder Link neben Nachricht', ausgang.replace('/s-bestandsliste.html','/fremd'), '', 'Struktur'],
    ['Sterne und Text im selben Eintrag', ausgang.replace('</li>', sterne.slice(4)), '', 'Struktur'],
    ['Nachricht mit Anhang', eintrag(5,'INBOUND','Hallo<img alt="Bild">') + ausgang, '', 'Anhang'],
    ['Zusatzinhalt der Blase', ausgang.replace('Hallo,','Hallo,</div><div>Bitte zahlen'), '', 'Struktur'],
    ['Verschachtelter Listeneintrag', '<li><ol>' + ausgang + '</ol></li>', '', 'Struktur'],
    ['Verdeckte Nachricht', ausgang, 'l.firstChild.hidden=true', 'Struktur'],
    ['Zu viele Nachrichten', Array.from({length:501},(_,i) => eintrag(i+1,'INBOUND','Test')).join(''), '', 'AnzahlLimit'],
    ['Karte mit unbekanntem Typ', ausgang + bewertung.replace('user-feedback-rated-message','unknown-message'), '', 'Unbekannt'],
    ['Bewertung plus weiterer Inhalt', ausgang + bewertung.replace('</li>','<div>Nur Vorkasse!</div></li>'), '', 'Unbekannt'],
    ['Bewertung mit Zahlungslink', ausgang + bewertung.replace('</section>','<a href="#">Zahle sofort</a></section>'), '', 'Unbekannt'],
    ['Unbekannte Karte mit Zahlungslink', ausgang + '<li data-testid="SYSTEM"><a href="#">Jetzt bezahlen</a></li>', '', 'Unbekannt'],
    ['Kein Wegfiltern anhand von Stichwörtern', ausgang + '<li data-testid="SYSTEM">Bewertung gespeichert. Nur Vorkasse!</li>', '', 'Unbekannt'],
    ['Unbekannter freier Text', ausgang + 'Jetzt bezahlen', '', 'Struktur'],
    ['Verschachtelter Fremdinhalt', ausgang + '<div><ul><li>Jetzt bezahlen</li></ul></div>', '', 'Unbekannt'],
    ['Widersprüchliche Nachrichten-ID', ausgang + eintrag(1,'INBOUND','Nur Vorkasse!'), '', 'Widerspruch'],
    ['Unfertiger Teilbaum', ausgang + '<div aria-busy="true"></div>', '', 'Laedt'],
    ['Unbekannte Richtung', ausgang.replace('OUTBOUND','NEU'), '', 'Rolle'],
    ['Zusätzliche Blase', ausgang, 'l.firstChild.append(l.querySelector("[data-testid=INBOUND]").cloneNode(true))', 'Rolle'],
    ['Anderer Textcontainer', ausgang.replace('whitespace-pre-wrap','anders'), '', 'Struktur'],
    ['Nachricht ohne Text', ausgang + eintrag(4,'INBOUND','  '), '', 'LeerImport'],
    ['Zu viel Text', ausgang, 'l.querySelector(".whitespace-pre-wrap").textContent="x".repeat(48001)', 'Grenze'],
  ]) {
    await setze(inhalt);
    await quelle(`(() => {
      const l = document.querySelector('.MessageList');
      l.hidden = false; l.nextElementSibling.hidden = true; l.removeAttribute('aria-busy');
      ${zustand};
      return true;
    })()`);
    await hole();
    pruefe(fall + ' ohne Teilanalyse', await lies(`${leer} && document.querySelector('.direkt [role=status]').textContent ===
      AnzeigenCheck.i18n.t('chat${fehler}') && !!document.querySelector('#chat-text').offsetWidth`));
  }
  await setze(anfrage + ausgang.replace(eintrag(2,'INBOUND','Ja, es ist noch da.'), mitHinweis('Ja, es ist noch da.',2)) + abgelehnt);
  await hole();
  await lies("document.querySelector('#chat-vorschau .zweit').click()");
  pruefe('Direktimport verändert keinen Erweiterungsspeicher', vorher === await speicher());
}
// Popup als echte Erweiterungsseite. Nur der Browser-Ladestatus ist simuliert.
async function pruefePopup(lies, quelle, pruefe) {
  pruefe('Popup wartet auf zweiten Klick, Tastaturfokus auf Start', await lies(`(() => {
    const tabs = (globalThis.browser ?? chrome).tabs;
    const get = tabs.get.bind(tabs), senden = tabs.sendMessage.bind(tabs);
    window.testImporte = 0;
    tabs.get = async id => ({...await get(id), status:'loading'});
    tabs.sendMessage = async (...args) => {
      testImporte++;
      const antwort = await senden(...args);
      window.nurChat = antwort.nachrichten?.every(e => Object.keys(e).every(k =>
        ['text','von','luecke'].includes(k) || (['plattformHinweis','bildanhang'].includes(k) && e[k] === true))) &&
        !/TEST_PERSON|00000000-0000|Artikel gelöscht|Bewertung gespeichert|12,34|Automatische Nachricht|Neuen Preis|Preisvorschlag|Sicherheitsrisiko|Warum|Bildschirmfotos|Bild anzeigen|themen\./.test(JSON.stringify(antwort)) &&
        (!antwort.zahlungen || JSON.stringify(antwort.zahlungen) === JSON.stringify([{nach:1,art:'Anfrage'},{nach:1,art:'PreisAbgelehnt'}]));
      return antwort;
    };
    document.querySelector('#chat-bereich').click();
    return !testImporte && !document.querySelector('#schnell-status').textContent &&
      document.activeElement.id === 'schnell-start' && !document.querySelector('#urteilzeile').offsetWidth;
  })()`));
  pruefe('Lesbar trotz loading, zwei eingehende Beiträge, kein Nachrichtentext oder Score', await lies(`(async () => {
    await document.querySelector('#schnell-start').onclick();
    const s = document.querySelector('#schnell-status');
    return testImporte === 1 && s.dataset.risiko === 'Vorsicht' && /2 .+ 3/.test(s.textContent) &&
      s.querySelector('li')?.textContent === AnzeigenCheck.i18n.t('teilenFreunde') &&
      !/Fahrrad|reservieren/.test(document.body.textContent) && !document.querySelector('#urteilzeile').offsetWidth &&
      !document.querySelector('#schnell-details').hidden && document.body.scrollWidth <= 320;
  })()`));
  const setze = inhalt => quelle("document.querySelector('.MessageList').innerHTML = " + JSON.stringify(inhalt) + "; true");
  const lang = Array.from({length: 40}, (_,i) => eintrag(i+4, i%2 ? 'OUTBOUND' : 'INBOUND', 'Test ' + i)).join('');
  await setze(lang + sterne + bewertung + '<li data-testid="SYSTEM">Artikel gelöscht</li>' + ausgang);
  pruefe('Keine Aktualisierung im Hintergrund', await lies('testImporte === 1'));
  pruefe('Erst erneuter Klick übernimmt neuen Stand ohne Systemkarte und mit Hinweis auf Ausschnitt',
    await lies(`(async () => {
      await document.querySelector('#schnell-start').onclick();
      const s = document.querySelector('#schnell-status');
      return testImporte === 2 && window.nurChat && s.dataset.risiko === 'Vorsicht' && /22 .+ 43/.test(s.textContent) &&
        s.textContent.includes(AnzeigenCheck.i18n.t('chatAusschnitt')) && !/Artikel gelöscht|TEST_PERSON/.test(s.textContent);
    })()`));
  await setze(doppelterEingang('Nur PayPal Freunde und Familie.') + eintrag(2,'OUTBOUND','Ich zahle nicht per Vorkasse.'));
  pruefe('Popup in Verkäuferrolle zählt einen Eingang und wertet die eigene Ablehnung nicht', await lies(`(async () => {
    await document.querySelector('#schnell-start').onclick();
    const s = document.querySelector('#schnell-status');
    return window.nurChat && s.dataset.risiko === 'Vorsicht' && /1 .+ 2/.test(s.textContent) &&
      s.querySelectorAll('li').length === 1 && s.querySelector('li').textContent === AnzeigenCheck.i18n.t('teilenFreunde');
  })()`));
  await setze(mitBild('https://paypal.fake.invalid') + mitBild('Ja.', 2));
  pruefe('Popup wertet vor der Textwahl nichts aus und verwirft die Auswahl bei Zurück', await lies(`(async () => {
    const direkt = AnzeigenCheck.chatdirekt, echt = direkt.auswerten;
    let anzahl = 0;
    direkt.auswerten = (...args) => { anzahl++; return echt(...args); };
    const s = document.querySelector('#schnell-status'), wahl = document.querySelector('#schnell-text');
    await document.querySelector('#schnell-start').onclick();
    const wartet = window.nurChat && !s.dataset.risiko && !wahl?.hidden &&
      s.textContent.includes('Nicht untersuchte Bildanhänge: 2') && document.querySelector('#schnell-details').hidden;
    document.querySelector('#schnell-zurueck').click();
    document.querySelector('#chat-bereich').click();
    wahl?.click();
    direkt.auswerten = echt;
    return wartet && wahl.hidden && !wahl.onclick && !anzahl && !s.textContent;
  })()`));
  await setze(eintrag(1,'OUTBOUND','Hallo, ist das Fahrrad noch verfügbar?') + beide +
    mitHinweis('Ja, es ist noch da.',2) + mitBild('Nur PayPal Freunde und Familie.<br>Dann kann ich es reservieren.',3));
  await lies("document.querySelector('#schnell-start').onclick().then(() => true)");
  await quelle("document.querySelector('.MessageList .whitespace-pre-wrap').textContent='Geändert'; true");
  pruefe('Popup prüft nur den bestätigten Stand, zeigt Einschränkung, Bildanzahl und Details', await lies(`(() => {
    const vorher = testImporte, wahl = document.querySelector('#schnell-text');
    if (!wahl || wahl.hidden || wahl.textContent !== 'Nur Textnachrichten prüfen') return false;
    wahl.click();
    const s = document.querySelector('#schnell-status');
    return vorher === testImporte && wahl.hidden && s.dataset.risiko === 'Vorsicht' &&
      s.textContent.includes('Nicht untersuchte Bildanhänge: 1') && !document.querySelector('#schnell-details').hidden &&
      s.textContent.includes(AnzeigenCheck.i18n.t('chatBildGrenze')) && document.body.scrollWidth <= 320;
  })()`));
  pruefe('Popup zählt nur Nachrichten und übernimmt aus Karten nur Typ und Position', await lies(`
    window.nurChat && /2 .+ 3/.test(document.querySelector('#schnell-status').textContent) &&
    document.querySelectorAll('#schnell-status li').length === 1 &&
    document.querySelector('#schnell-status li').textContent === AnzeigenCheck.i18n.t('teilenFreunde')`));
}

async function pruefeDetails(lies, quelle, pruefe) {
  pruefe('Detailtab bewahrt geprüften Stand und markiert nur die relevante Blase', await lies(`(() => {
    const zeilen = document.querySelectorAll('#chat-verlauf li[data-von]');
    return zeilen.length === 3 && zeilen[0].dataset.von === 'ich' && zeilen[0].textContent.includes('Fahrrad') &&
      document.querySelectorAll('#chat-verlauf .plattform-hinweis').length === 1 &&
      document.querySelectorAll('#chat-verlauf .bildanhang').length === 1 && !!zeilen[2].querySelector('.bildanhang') &&
      !!document.querySelector('#chat-ergebnis [data-i18n=chatBildGrenze]') &&
      zeilen[1].querySelector('.plattform-hinweis')?.textContent === AnzeigenCheck.i18n.t('chatPlattformHinweis') &&
      !zeilen[0].querySelector('p') && !zeilen[1].querySelector('p') && zeilen[2].querySelector('.achtung')?.textContent.includes(AnzeigenCheck.i18n.t('teilenFreunde')) &&
      document.querySelector('#chat-ergebnis').dataset.risiko === 'Vorsicht' &&
      !location.href.includes('Fahrrad') && !sessionStorage.length && !localStorage.length &&
      !performance.getEntriesByType('resource').some(e => /^https?:/.test(e.name));
  })()`));
  pruefe('Beide Zahlungshinweise bleiben bei erneuter Rollenzuordnung erhalten', await lies(`(() => {
    const korrekt = () => document.querySelectorAll('#chat-verlauf .zahlung').length === 2 &&
      document.querySelector('#chat-verlauf li:nth-child(2)').textContent === AnzeigenCheck.i18n.t('chatKarteAnfrage') &&
      document.querySelector('#chat-verlauf li:nth-child(3)').textContent === AnzeigenCheck.i18n.t('chatKartePreisAbgelehnt');
    if (!korrekt()) return false;
    document.querySelector('#chat-verlauf button').click();
    const rolle = document.querySelector('#chat-vorschau li:last-child select');
    rolle.value = 'ich';
    rolle.onchange();
    document.querySelector('#chat-vorschau .haupt').click();
    return korrekt() && !!document.querySelector('#chat-verlauf .plattform-hinweis') &&
      !!document.querySelector('#chat-verlauf .bildanhang') && !!document.querySelector('#chat-ergebnis [data-i18n=chatBildGrenze]') &&
      document.querySelector('#chat-ergebnis').dataset.risiko === 'Neutral' &&
      !document.querySelector('#chat-verlauf li p');
  })()`));
  pruefe('Übergabe nur einmal, keine Speicherung', await lies(`(async () => {
    const api = globalThis.browser ?? chrome;
    const erneut = await api.runtime.sendMessage({typ:'ac:chat-abholen'});
    return !erneut && !JSON.stringify(await api.storage.local.get(null)).includes('Fahrrad');
  })()`));
  pruefe('Verlassen entfernt Detailtexte', await lies("window.dispatchEvent(new Event('pagehide')); !document.querySelector('#chat-verlauf').textContent"));
  await quelle("document.querySelector('.MessageList').innerHTML = " + JSON.stringify(ausgang) + "; true");
}
async function pruefeDiagnose(lies, quelle, pruefe, foto) {
  const setze = inhalt => quelle("document.querySelector('.MessageList').innerHTML = " + JSON.stringify(inhalt) + "; true");
  await setze(ausgang + '<li data-testid="PRIVAT"><button aria-label="PRIVAT">PRIVAT</button></li>');
  pruefe('Diagnose standardmäßig aus, keine Details oder Teilprüfung', await lies(`(async () => {
    document.querySelector('#chat-bereich').click();
    const tabs = chrome.tabs, sende = tabs.sendMessage.bind(tabs);
    window.testAntworten = [];
    tabs.sendMessage = async (...args) => {
      const a = await sende(...args);
      testAntworten.push(Object.keys(a).sort().join());
      return a;
    };
    await document.querySelector('#schnell-start').onclick();
    return !document.querySelector('#chat-diagnose').checked && testAntworten.join() === 'fehler' &&
      document.querySelector('#schnell-status').textContent === AnzeigenCheck.i18n.t('chatUnbekannt') &&
      document.querySelector('#schnell-details').hidden;
  })()`));
  const diagnose = () => lies(`(async () => {
    document.querySelector('#chat-diagnose').click();
    await document.querySelector('#schnell-start').onclick();
    return document.querySelector('#schnell-status p')?.textContent || '';
  })()`);
  const hinweis = await diagnose();
  pruefe('Genau ein Klick liefert nur Position, Struktur und Bedienbarkeit',
    /^(Eintrag|Item) 4 \(li\)/.test(hinweis) && / (ja|yes)\.$/.test(hinweis) &&
    !/PRIVAT|Fahrrad|00000000|https|TEST_PERSON/.test(hinweis) && await lies(`
      !document.querySelector('#chat-diagnose').checked && testAntworten[1] === 'diagnose,fehler' &&
      document.documentElement.scrollWidth <= 280`));
  await foto('diagnose');
  pruefe('Erneute Prüfung wieder ohne Diagnose', await lies(`(async () => {
    await document.querySelector('#schnell-start').onclick();
    return testAntworten[2] === 'fehler' && !document.querySelector('#schnell-status p');
  })()`));
  await setze(bewertung + '<div><ul>' + eintrag(5, 'OUTBOUND', '<span>PRIVAT</span>') + '</ul></div>');
  const verschachtelt = await diagnose();
  pruefe('Verschachtelter Textfehler mit Position und Richtung', / 2 \(li\)/.test(verschachtelt) &&
    /ausgehend|outgoing/.test(verschachtelt) && /Textfeld|text field/.test(verschachtelt) &&
    / (nein|no)\.$/.test(verschachtelt) && !verschachtelt.includes('PRIVAT'));
  await setze('<x-privat data-testid="PRIVAT">PRIVAT</x-privat>');
  pruefe('Frei gewählte Elementnamen unterdrückt', / 1 \(–\)/.test(await diagnose()));
  await setze(ausgang + sterne.replace(stern,''));
  const sterntest = await diagnose();
  pruefe('Unvollständige Bewertung konkret benannt', / 4 \(li\)/.test(sterntest) &&
    /fünf Sterne|star layout/.test(sterntest) && !/TEST_PERSON|user-feedback/.test(sterntest));
  await setze(ausgang + anfrage + abgelehnt.replace('Neuen Preis vorschlagen','PRIVAT'));
  const zahltest = await diagnose();
  pruefe('Unbekannte Zahlungsaktion ohne Kartendaten in der Diagnose', / 5 \(li\)/.test(zahltest) &&
    /Zahlungskarte|payment card/.test(zahltest) && !/PRIVAT|12,34|TEST_PERSON/.test(zahltest));
  await setze(mitHinweis('0000000000 test@example.invalid').replace('Warum?', 'PRIVAT'));
  const abbruch = await diagnose();
  pruefe('Diagnose bei abweichendem Hinweis enthält keine Kontaktdaten oder fremden Texte',
    / 1 \(li\)/.test(abbruch) && !/000000|example|PRIVAT|Sicherheitsrisiko/.test(abbruch));
  await setze(mitBild('PRIVAT test@example.invalid').replace('Bild anzeigen','FREMD'));
  const bildfehler = await diagnose();
  pruefe('Unbekannte Bildaktion ohne private Texte, Links oder Freigabe zur Teilprüfung',
    / 1 \(li\)/.test(bildfehler) && !/example|PRIVAT|FREMD|themen|https/.test(bildfehler) &&
    await lies("document.querySelector('#schnell-text').hidden && testAntworten.at(-1) === 'diagnose,fehler'"));
  await setze(sterne + ausgang + bewertung);
  pruefe('Beide Referenzkarten auch in der lokalen Fassung ohne Diagnose im Ergebnis',
    !/Eintrag|Item/.test(await diagnose()) && await lies(`document.querySelector('#schnell-status').dataset.risiko === 'Vorsicht' &&
      testAntworten.at(-1) === 'nachrichten' && !document.body.textContent.includes('TEST_PERSON')`));
}
module.exports = { url, html, mitBild, pruefeImport, pruefePopup, pruefeDetails, pruefeDiagnose };
