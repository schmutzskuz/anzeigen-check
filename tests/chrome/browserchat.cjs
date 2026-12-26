// Gemeinsame Tests in den echten Erweiterungsseiten, nur mit erfundenen Nachrichten.
'use strict';
async function auswahl(texte) {
  const feld = document.querySelector('input[type=file]');
  feld.click = () => {}; // Nur den Systemdialog ersetzen. Die OCR läuft unverändert.
  const bilder = new DataTransfer();
  for (const text of texte) {
    const canvas = document.createElement('canvas');
    canvas.width = 920;
    canvas.height = 380;
    const c = canvas.getContext('2d');
    c.fillStyle = '#101010';
    c.fillRect(0, 0, 920, 380);
    c.fillStyle = '#282828';
    c.beginPath();
    c.roundRect(72, 140, 650, 96, 22);
    c.fill();
    c.font = '32px Arial';
    c.fillStyle = 'white';
    c.fillText(text, 98, 200);
    const blob = text ? await new Promise(ok => canvas.toBlob(ok)) : 'kaputt';
    bilder.items.add(new File([blob], 'bild.png', { type: 'image/png' }));
  }
  document.querySelector('#chat-import > button, .ocr-leiste > .ocr-link').click();
  feld.files = bilder.files;
  feld.dispatchEvent(new Event('change'));
  for (let i = 0; i < 300; i++) {
    await new Promise(ok => setTimeout(ok, 100));
    if (document.querySelector('.ocr-titel')) break;
  }
  return document.querySelector('#chat-import [role=status]')?.dataset.i18n || '';
}

module.exports = async function browserchat(lies, pruefe, foto = async () => {}) {
  const bild = texte => lies('(' + auswahl.toString() + ')(' + JSON.stringify(texte) + ')');
  pruefe('Chat-Beta im eigenen Tab', await lies("!!document.querySelector('h1 .chat-beta') && !!document.querySelector('#chat-text')"));
  const vorher = await lies("Promise.all([chrome.storage.local.get(null),chrome.storage.session.get(null)]).then(v => JSON.stringify(v))");
  await foto('eingabe');
  // Nur die Antwort des Quelltabs simulieren. Keine Messenger-Seite oder Nutzerdaten.
  pruefe('Chat-Tab hat einen eindeutigen Öffner', await lies(
    "(globalThis.browser ?? chrome).tabs.getCurrent().then(tab => Number.isInteger(tab.openerTabId))"));
  await lies(`(async () => {
    const tabs = (globalThis.browser ?? chrome).tabs;
    const id = (await tabs.getCurrent()).openerTabId;
    const { get, sendMessage } = tabs;
    window.testChat = { anzahl: 0, ende: () => { tabs.get = get; tabs.sendMessage = sendMessage; } };
    tabs.get = async ziel => {
      if (ziel !== id) throw new Error();
      return {url:'https://www.kleinanzeigen.de/',status:'complete'};
    };
    tabs.sendMessage = async (ziel,frage,option) => {
      if (ziel !== id || frage.typ !== 'ac:unterhaltung' || option.frameId !== 0) throw new Error();
      testChat.anzahl++;
      return testChat.antwort;
    };
    testChat.hole = () => document.querySelector('#chat-direkt').onclick();
    return true;
  })()`);
  pruefe('Entwurf geschützt, kein Zugriff vor ausdrücklicher Auswahl', await lies(`
    (async () => {
      const feld = document.querySelector('#chat-text');
      feld.value = 'Entwurf';
      await testChat.hole();
      const ok = !testChat.anzahl && feld.value === 'Entwurf';
      feld.value = '';
      return ok;
    })()`));
  pruefe('Fehler lassen Texteingabe und Bildimport verfügbar', await lies(`
    (async () => {
      for (const fehler of ['LeerImport','Unbekannt','Laedt','Zugriff','KeinChat','Grenze']) {
        testChat.antwort = {fehler};
        await testChat.hole();
        if (document.querySelector('.direkt [role=status]').textContent !== AnzeigenCheck.i18n.t('chat'+fehler) ||
            !document.querySelector('#chat-text').offsetWidth || !document.querySelector('#chat-import button').offsetWidth ||
            document.querySelector('#chat-ergebnis').textContent) return false;
      }
      return true;
    })()`));
  pruefe('Leere oder beschädigte Antwort startet keine Analyse', await lies(`
    (async () => {
      for (const nachrichten of [[],[{von:'fremd',text:'Falsch'}],[{von:'ich',text:' '}], [{von:'andere',text:'x'.repeat(48001)}]]) {
        testChat.antwort = {nachrichten};
        await testChat.hole();
        if (document.querySelector('#chat-vorschau').childElementCount ||
            !document.querySelector('.direkt [role=status]').textContent ||
            document.querySelector('#chat-ergebnis').textContent) return false;
      }
      return true;
    })()`));
  pruefe('30 Nachrichten in Reihenfolge, mehrzeilig und unklare Rolle blockiert', await lies(`
    (async () => {
      testChat.antwort = {nachrichten: Array.from({length:30},(_,i) => ({
        von: i === 2 ? 'offen' : i<2 ? 'ich' : 'andere',
        text: !i ? '<img src=x> https://paypal.fake.invalid' : i===2 ? 'Nur PayPal Freunde\\nund Familie' : 'Beispiel '+i
      }))};
      await testChat.hole();
      const v = document.querySelector('#chat-vorschau'), zeilen = v.querySelectorAll('li');
      return zeilen.length===30 && zeilen[0].textContent.includes('<img') && !v.querySelector('img') &&
        zeilen[2].textContent.includes('Freunde\\nund') && zeilen[29].textContent.includes('Beispiel 29') &&
        v.querySelector('.haupt').disabled && !document.querySelector('#chat-ergebnis').textContent;
    })()`));
  await foto('direkt');
  pruefe('Absender korrigieren, eigene Warnung auslassen, gemeinsames Regelwerk', await lies(`
    (() => {
      const v = document.querySelector('#chat-vorschau'), rolle = v.querySelectorAll('select')[2];
      rolle.value = 'andere';
      rolle.dispatchEvent(new Event('change'));
      v.querySelector('.haupt').click();
      const ok = !!document.querySelector('#chat-ergebnis [data-i18n=chatFreunde]') &&
        !document.querySelector('#chat-ergebnis [data-i18n=chatPhishing]') && !v.childElementCount;
      document.querySelector('#chat-neu').click();
      return ok;
    })()`));
  pruefe('Verwerfen und Verlassen löschen Direktvorschau', await lies(`
    (async () => {
      await testChat.hole();
      const v = document.querySelector('#chat-vorschau');
      v.querySelector('.zweit').click();
      if (v.textContent || !document.querySelector('#chat-text').offsetWidth) return false;
      await testChat.hole();
      window.dispatchEvent(new Event('pagehide'));
      const nachrichten = testChat.antwort;
      let fertig;
      testChat.antwort = new Promise(ok => { fertig = ok; });
      const spaet = testChat.hole();
      await new Promise(ok => setTimeout(ok, 20));
      window.dispatchEvent(new Event('pagehide'));
      fertig(nachrichten);
      await spaet;
      testChat.ende();
      delete window.testChat;
      return !v.textContent && !document.querySelector('#chat-ergebnis').textContent;
    })()`));
  pruefe('Manuell, lokale Warnung ohne HTML und ohne Übernahme des Inhalts', await lies(`
    document.querySelector('#chat-text').value = '<img src=x> Privatmarker https://paypal.fake.invalid';
    document.querySelector('#chat-start').click();
    document.querySelector('#chat-ergebnis').dataset.risiko === 'Hoch' &&
    !document.querySelector('#chat img') && !document.querySelector('#chat-text').value &&
    !document.querySelector('#chat').textContent.includes('Privatmarker') &&
    !!document.querySelector('#chat-verlauf li .kritisch') && !document.querySelector('#chat-verlauf img') &&
    document.querySelector('#chat-verlauf').textContent.includes('Privatmarker')`));
  await foto('ergebnis');
  await lies("document.querySelector('#chat-neu').click()");
  pruefe('Beschädigtes Bild, keine Analyse', await bild(['']) === 'ocrFehler' &&
    await lies("!document.querySelector('#chat-import button.haupt')"));
  pruefe('Maximal zwölf Bilder', await bild(Array(13).fill('')) === 'ocrZuViele');
  const status = await bild(['Hallo, ist das noch da?', 'Nur PayPal Freunde und Familie', 'Hallo, ist das noch da?']);
  pruefe('Echte OCR, zwei Bilder, Reihenfolge und Absender', !status && await lies(`
    (() => {
      const b = document.querySelectorAll('.ocr-blase');
      return b.length === 2 && b[0].innerText.includes('Hallo') && b[1].innerText.includes('Freunde') &&
        b[1].dataset.von === 'andere' && !document.querySelector('#chat-ergebnis').textContent;
    })()`), status);
  await foto('vorschau');
  pruefe('Korrekturansicht und Original', await lies(`(async () => {
    document.querySelector('.ocr-blase').click();
    document.querySelector('.ocr-dialog .ocr-link').click();
    const original = document.querySelector('.original img');
    await original.decode();
    document.querySelector('.original button').click();
    return !!document.querySelector('.ocr-dialog textarea') && !document.querySelector('.original');
  })()`));
  pruefe('Korrektur übernommen', await lies(`
    document.querySelector('.ocr-dialog textarea').value = 'Testkorrektur';
    document.querySelector('.ocr-aktionen .haupt').click();
    document.querySelector('.ocr-blase').textContent.includes('Testkorrektur')`));
  pruefe('Analyse erst auf Klick mit dem Android-Regelwerk', await lies(`
    document.querySelector('#chat-import .haupt').click();
    document.querySelector('#chat-ergebnis [data-i18n=chatFreunde]') !== null &&
      document.querySelectorAll('#chat-verlauf li').length === 2 &&
      !!document.querySelector('#chat-verlauf li:nth-child(2) .achtung') &&
      !document.querySelector('.ocr-blase') && !document.querySelector('input[type=file]').value`));
  pruefe('Keine HTTP(S)-Ressourcen oder Webspeicher im Chat', await lies(`
    !performance.getEntriesByType('resource').some(e => /^https?:/.test(e.name)) &&
    !localStorage.length && !sessionStorage.length`));
  pruefe('Kein Chat im Erweiterungsspeicher', vorher === await lies("Promise.all([chrome.storage.local.get(null),chrome.storage.session.get(null)]).then(v => JSON.stringify(v))"));
  pruefe('Verlassen verwirft die Eingabe', await lies(`
    document.querySelector('#chat-neu').click();
    document.querySelector('#chat-text').value='Privatmarker';
    window.dispatchEvent(new Event('pagehide'));
    !document.querySelector('#chat-text').value && !document.querySelector('#chat-ergebnis').textContent &&
    !document.querySelector('#chat-verlauf').textContent`));
};
