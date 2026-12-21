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
  const vorher = await lies("chrome.storage.local.get(null).then(v => JSON.stringify(v))");
  await foto('eingabe');
  pruefe('Manuell, lokale Warnung ohne HTML und ohne Übernahme des Inhalts', await lies(`
    document.querySelector('#chat-text').value = '<img src=x> Privatmarker https://paypal.fake.invalid';
    document.querySelector('#chat-start').click();
    document.querySelector('#chat-ergebnis').dataset.risiko === 'Hoch' &&
    !document.querySelector('#chat img') && !document.querySelector('#chat-text').value &&
    !document.querySelector('#chat').textContent.includes('Privatmarker')`));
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
      !document.querySelector('.ocr-blase') && !document.querySelector('input[type=file]').value`));
  pruefe('Keine HTTP(S)-Ressourcen oder Webspeicher im Chat', await lies(`
    !performance.getEntriesByType('resource').some(e => /^https?:/.test(e.name)) &&
    !localStorage.length && !sessionStorage.length`));
  pruefe('Kein Chat im Erweiterungsspeicher', vorher === await lies("chrome.storage.local.get(null).then(v => JSON.stringify(v))"));
  pruefe('Verlassen verwirft die Eingabe', await lies(`
    document.querySelector('#chat-neu').click();
    document.querySelector('#chat-text').value='Privatmarker';
    window.dispatchEvent(new Event('pagehide'));
    !document.querySelector('#chat-text').value && !document.querySelector('#chat-ergebnis').textContent`));
};
