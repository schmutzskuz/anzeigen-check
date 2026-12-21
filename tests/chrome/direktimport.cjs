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
const ausgang = eintrag(1, 'OUTBOUND', 'Hallo, ist das Fahrrad noch verfügbar?') +
  eintrag(2, 'INBOUND', 'Ja, es ist noch da.') +
  eintrag(3, 'INBOUND', 'Nur PayPal Freunde und Familie.<br>Dann kann ich es reservieren.');
const html = `<!doctype html><meta charset="utf-8"><style>.whitespace-pre-wrap{white-space:pre-wrap}</style>
  <ul class="MessageList">${ausgang}</ul>
  <ul class="MessageList" hidden>${eintrag(4,'INBOUND','Andere Unterhaltung')}</ul>`;

async function pruefeImport(lies, quelle, pruefe, foto = async () => {}) {
  const speicher = () => lies("chrome.storage.local.get(null).then(v => JSON.stringify(v))");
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
  for (const [fall, inhalt, zustand, fehler] of [
    ['Leere Liste', '', '', 'LeerImport'],
    ['Keine sichtbare Liste', ausgang, 'l.hidden=true', 'KeinChat'],
    ['Mehrere Listen', ausgang, 'l.nextElementSibling.hidden=false', 'Unbekannt'],
    ['Ladevorgang', ausgang, 'l.ariaBusy="true"', 'Laedt'],
    ['Systemkarte', ausgang + '<li data-testid="SYSTEM">Hinweis</li>', '', 'Unbekannt'],
    ['Unbekannte Richtung', ausgang.replace('OUTBOUND','NEU'), '', 'Rolle'],
    ['Zusätzliche Blase', ausgang, 'l.firstChild.append(l.querySelector("[data-testid=INBOUND]").cloneNode(true))', 'Rolle'],
    ['Anderer Textcontainer', ausgang.replace('whitespace-pre-wrap','anders'), '', 'Unbekannt'],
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
  await setze(ausgang);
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
    tabs.sendMessage = (...args) => { testImporte++; return senden(...args); };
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
  await quelle("document.querySelector('.MessageList .whitespace-pre-wrap').textContent='Geändert'; true");
  pruefe('Keine Aktualisierung im Hintergrund', await lies('testImporte === 1'));
}

async function pruefeDetails(lies, quelle, pruefe) {
  pruefe('Detailtab bewahrt geprüften Stand und markiert nur die relevante Blase', await lies(`(() => {
    const zeilen = document.querySelectorAll('#chat-verlauf li');
    return zeilen.length === 3 && zeilen[0].dataset.von === 'ich' && zeilen[0].textContent.includes('Fahrrad') &&
      !zeilen[0].querySelector('p') && !zeilen[1].querySelector('p') && zeilen[2].querySelector('.achtung')?.textContent.includes(AnzeigenCheck.i18n.t('teilenFreunde')) &&
      document.querySelector('#chat-ergebnis').dataset.risiko === 'Vorsicht' &&
      !location.href.includes('Fahrrad') && !sessionStorage.length && !localStorage.length &&
      !performance.getEntriesByType('resource').some(e => /^https?:/.test(e.name));
  })()`));
  pruefe('Übergabe nur einmal, keine Speicherung', await lies(`(async () => {
    const api = globalThis.browser ?? chrome;
    const erneut = await api.runtime.sendMessage({typ:'ac:chat-abholen'});
    return !erneut && !JSON.stringify(await api.storage.local.get(null)).includes('Fahrrad');
  })()`));
  pruefe('Verlassen entfernt Detailtexte', await lies("window.dispatchEvent(new Event('pagehide')); !document.querySelector('#chat-verlauf').textContent"));
  await quelle("document.querySelector('.MessageList').innerHTML = " + JSON.stringify(ausgang) + "; true");
}
module.exports = { url, html, pruefeImport, pruefePopup, pruefeDetails };
