// Synthetische Inhalte, optional mit Windows-OCR aus dem Bildtest. Android-Brücke simuliert.
exports.bruecke = `
window.testInfo = { version:'2.0.1', build:'26' };
window.zeile = (text, oben) => ({text, links:.06, rechts:.61, oben, hoehe:.04});
window.ocr = {
  anzahl:1, gelesen:0,
  original: async ziel => {ocr.zeige=ziel;}, entfernen: async () => {},
  addListener: (_,cb) => { window.bildEingang = cb; },
  bereit: async () => ({anzahl:ocr.anzahl}),
  uebernehmen: async () => { ocr.gelesen++; ocr.anzahl=0; return ocr.wahl; },
  waehlen: async () => ocr.wahl,
  verwerfen: async () => { ocr.anzahl=0; }
};`;

exports.pruefung = async ({ s, cdp, werte, foto, pruefe, warte, anfragen, ID, wechsel, standSkript }) => {
  const q = exp => werte(s,exp);
  const click = id => q("document.getElementById('"+id+"').click();true");
  pruefe('Testname und Version ohne allgemeines Beta',await q("document.querySelector('.kopf-zeile .name').textContent==='TagCheck Test' && AnzeigenCheck.appFassung.version==='2.0.1' && !AnzeigenCheck.appFassung.beta && !document.querySelector('.beta-schild')"));
  pruefe('Einführung mit Testbezeichnung',await q("!document.querySelector('#einfuehrung').hidden && document.querySelector('#einfuehrung').innerText.includes('TagCheck Test')"));
  await click('intro-ueberspringen');await warte(450);
  pruefe('Test-App bietet freiwillige Auswahl', await q("document.querySelector('#vergleich-dialog').open"));
  await click('vergleich-ja');await warte(200);
  pruefe('Test-App speichert Ja lokal, Transport bleibt gesperrt', await q("AnzeigenCheck.einstellungen.lade().then(x=>x.teilen && x.backendUrl==='https://test.invalid')"));
  pruefe('Kaltstart öffnet keinen Chat', await q("document.querySelector('#ansicht-chat').hidden && ocr.gelesen===0"));
  await click('zu-chat');await warte(120);
  pruefe('Bild beim Kaltstart wartet auf Bestätigung', await q("!document.querySelector('#ansicht-chat').hidden && ocr.gelesen===0 && !!document.querySelector('[data-i18n=ocrLesen]')"));
  await q("document.querySelector('[data-i18n=ocrAbbruch]').click(); window.__zurueck();true");
  await warte(160);
  pruefe('Keine Aktualisierungsanfrage',!anfragen.length && await q("document.querySelector('#update-hinweis').hidden"));
  pruefe('Kein Hashversand',await q("AnzeigenCheck.einstellungen.lade().then(x=>x.teilen && x.backendUrl==='https://test.invalid' && !document.querySelector('#teilen').disabled)"));
  pruefe('Eigene IndexedDB, keine reguläre Datenbank geöffnet',await q("indexedDB.databases().then(d=>d.some(x=>x.name==='tagcheck-test') && !d.some(x=>x.name==='tagcheck'))"));
  pruefe('Start ohne Überlauf',await q("document.documentElement.scrollWidth <= innerWidth && document.querySelector('.logo').naturalWidth>0"));
  await foto(s,'start');
  await q("document.querySelector('#ideen summary').click();document.querySelector('#ideen .haupt').click();true");
  pruefe('Leere Idee abgelehnt',await q("document.activeElement.id==='ideen-text'"));
  for (const kat of ['idee','design','technik','sonstiges']) {
    if(kat!=='idee') { await q("document.querySelector('#ideen summary').click();true"); await warte(150); await q("document.querySelector('#ideen summary').click();true");await warte(100); }
    await q("document.querySelector('#ideen-art').value='"+kat+"'; document.querySelector('#ideen-text').value='Testmarker';document.querySelector('#ideen .haupt').click();true");
    await warte(150);
    pruefe(kat+' lokal simuliert',await q("document.querySelector('#ideen [role=status]').textContent.includes('Nichts versendet') && !document.querySelector('#ideen-text').value"));
  }
  await q("document.querySelector('#ideen summary').click();true");
  pruefe('Alle API-Aktionen gesperrt',await q("(async()=>{for(const a of ['check','checkImages','market','sentences','feedback','idee','testerAnmeldung','health'])for(const methode of ['GET','POST']){try{await AnzeigenCheck.netz.holen('https://api.tagcheck.info/api.php?action='+a,{methode});return false}catch{}}return true})()"));
  pruefe('Fremdziele, Update, POST und Nutzdaten gesperrt',await q("(async()=>{for(const [url,opts] of [['https://www.kleinanzeigen.de.evil.invalid/',{}],['https://tagcheck.info/app-version.json',{}],['https://www.kleinanzeigen.de/',{methode:'POST'}],['https://img.kleinanzeigen.de/',{json:{}}]]){try{await AnzeigenCheck.netz.holen(url,opts);return false}catch{}}return true})()"));
  const importKlick = key => q("document.querySelector('#chat-import [data-i18n="+key+"]').click();true");
  const check = async (name, exp) => pruefe(name, await q(exp));
  await click('zu-chat');
  const stand = "document.querySelector('#ocr-diagnose summary')";
  const direkt = `(e=>e.getBoundingClientRect().top>=document.querySelector('.kopfleiste').getBoundingClientRect().bottom &&
    e.getBoundingClientRect().bottom<=innerHeight && e.offsetWidth>0)(${stand})`;
  await check('Diagnose schon vor der ersten Bildwahl sichtbar',
    `${direkt} && ${stand}.innerText.includes('App 26 · Web 26') && ${stand}.innerText.includes('Lokale Diagnose aktiv') && !${stand}.querySelector('.stand-fehler')`);
  await foto(s,'stand-de');
  await q(`window.scans=0; const scan=AnzeigenCheck.chatpruefung.pruefe;
    AnzeigenCheck.chatpruefung.pruefe=(t,k)=>{scans++;return scan(t,k)};
    ocr.wahl={originale:[41,42],seiten:[[zeile('Guten Tag, ist der Artikel noch da?',0),zeile('Ich hole ihn morgen ab.',.2)],
      [zeile('Ich hole ihn morgen ab.',0),zeile('Kartendaten',.2)]]};true`);
  await importKlick('ocrWahl');
  const aktion = selector => q("document.querySelector("+JSON.stringify(selector)+").click();true");
  const dialog = key => aktion('.ocr-dialog [data-i18n='+key+']');
  const blase = index => q("document.querySelectorAll('.ocr-blase')["+index+"].click();true");
  await check('Mehrere Bilder, unsichere Wiederholung bleibt', "document.querySelectorAll('.ocr-blase').length===4 && !!document.querySelector('.ocr-blase small') && !scans");
  await check('Kein Formular in der Vorschau', "!document.querySelector('#chat-import textarea,#chat-import select,.ocr-position,.ocr-dialog')");
  await aktion('.ocr-sprung');
  await check('Sprung zum unsicheren Beitrag', "document.activeElement.matches('.ocr-blase')");
  await blase(3);
  await check('Editor und unveränderter Nachrichtentext', "document.querySelector('.ocr-dialog[open] textarea').value==='Kartendaten'");
  await q("document.querySelector('.ocr-dialog textarea').value='Testmarker Gib deine Kartendaten ein.';true");
  await aktion('.ocr-position button');
  await dialog('ocrOriginal');
  await check('Nur Bildkennung und Bereich ans Plugin', "ocr.zeige.id===42 && ocr.zeige.oben===.2 && ocr.zeige.unten>.2 && !JSON.stringify(ocr.zeige).includes('Testmarker')");
  await dialog('ocrAbbrechen');
  await dialog('ocrWeiter');
  await check('Entwurf nach Rückfrage erhalten', "document.querySelector('.ocr-dialog textarea').value.startsWith('Testmarker')");
  await dialog('ocrSpeichern');
  await check('Text und Reihenfolge korrigiert', "document.querySelectorAll('.ocr-blase')[2].textContent.includes('Testmarker')");
  await blase(3);
  await dialog('ocrEntfernen');
  await check('Löschen braucht Bestätigung', "document.querySelectorAll('.ocr-blase').length===4 && !!document.querySelector('.ocr-frage [data-i18n=ocrLoeschen]')");
  await aktion('.ocr-frage .ocr-rot');
  await blase(0);
  await aktion('.ocr-dialog [value=ich]');
  await dialog('ocrSpeichern');
  await check('Entfernen und Sprecherwahl', "document.querySelectorAll('.ocr-blase').length===3 && !scans");
  await blase(0);
  await aktion('.ocr-dialog [value=andere]');
  await q("window.__zurueck();true");
  await aktion('.ocr-frage .ocr-rot');
  await check('Zurück verwirft erst nach Bestätigung', "document.querySelector('.ocr-blase').dataset.von==='ich' && !document.querySelector('.ocr-dialog')");
  await q("ocr.wahl={seiten:[[zeile('<img src=x onerror=alert(1)>',0)]]};true");
  await importKlick('ocrMehr');
  await check('Weitere Bilder ohne Verlust und ohne HTML-Injektion', `document.querySelectorAll('.ocr-blase').length===4 &&
    !document.querySelector('#chat-import img') && document.querySelector('.ocr-blase').dataset.von==='ich' && !scans`);
  await foto(s,'vorschau-de');
  await importKlick('ocrAnalyse');
  await check('Nur ausdrücklich analysiert, Eingaben entfernt', `scans===1 && document.querySelector('#chat-ergebnis').dataset.risiko==='Hoch' &&
    !document.querySelector('#chat-import textarea') && !document.querySelector('#chat-text').value`);
  await q("document.querySelector('#chat .teilaktion button').click();true");
  await check('Kurzfassung enthält keinen Bildtext', "window.__ausgehend.length===1 && !/Testmarker|img|Kartendaten ein\\./.test(window.__ausgehend[0].text)");
  await click('chat-neu');
  await q(`ocr.wahl={seiten:[[
    {...zeile('Kann ich den Artikel abholen?',.12),links:.16,blase:{farbe:'grau',links:.13,rechts:.72,oben:.1,unten:.19,sicherheit:100}},
    zeile('14:05',.2),
    {...zeile('Gib deine Kartendaten ein.',.32),links:.43,rechts:.92,blase:{farbe:'gruen',links:.4,rechts:.98,oben:.3,unten:.4,sicherheit:100}}
  ]]};true`);
  await importKlick('ocrWahl');
  await check('Automatische Rollen gezeigt, Zeit ausgeblendet, keine Vorabprüfung',
    "[...document.querySelectorAll('.ocr-blase')].map(e=>e.dataset.von).join()==='andere,ich' && !document.querySelector('.ocr-layout input').checked && scans===1");
  await check('Gegenüber links und Ich rechts', `(() => {
    const [a,b]=document.querySelectorAll('.ocr-blase');
    return a.getBoundingClientRect().left < b.getBoundingClientRect().left &&
      getComputedStyle(a).backgroundColor !== getComputedStyle(b).backgroundColor;
  })()`);
  await foto(s,'sprecher-de');
  await blase(1);
  await foto(s,'editor-de');
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27},s);
  await warte(100);
  await check('Escape schließt den Editor', "!document.querySelector('.ocr-dialog')");
  await importKlick('ocrMetadaten');
  await check('Zeit ist separat einsehbar', "document.querySelector('.ocr-details[open] .ocr-fund').textContent==='14:05'");
  await aktion('.ocr-fund');
  await dialog('ocrUebernehmen');
  await check('Zeit mit unklarem Absender wiederherstellbar', "document.querySelectorAll('.ocr-blase')[1].dataset.von==='offen'");
  await importKlick('ocrAnalyse');
  await check('Ohne Bestätigung auch rechts prüfen', "scans===2 && document.querySelector('#chat-ergebnis').dataset.risiko==='Hoch'");
  await click('chat-neu');
  await importKlick('ocrWahl');
  await q("document.querySelector('.ocr-layout input').click();true");
  await importKlick('ocrAnalyse');
  await check('Bestätigung nimmt eigene Beiträge aus', "scans===3 && document.querySelector('#chat-ergebnis').dataset.risiko==='Neutral'");
  await click('chat-neu');
  await importKlick('ocrWahl');
  await check('Keine dauerhafte Layoutwahl', "!document.querySelector('.ocr-layout input').checked");
  await importKlick('ocrAbbruch');
  await q("window.__ausgehend=[];ocr.wahl=null;true");
  await importKlick('ocrWahl');
  await check('Systemauswahl abgebrochen', "!document.querySelector('#chat-text').parentElement.hidden && !document.querySelector('.ocr-blase')");
  await q("ocr.wahl={seiten:[[]]};true");
  await importKlick('ocrWahl');
  await check('Unlesbares Bild erklärt', "!!document.querySelector('[data-i18n=ocrFehler]')");
  await q("ocr.wahl={zuViele:true};true");
  await importKlick('ocrWahl');
  await check('Auswahllimit sichtbar', "!!document.querySelector('[data-i18n=ocrZuViele]')");
  await importKlick('ocrAbbruch');
  await q("window.__zurueck(); ocr.anzahl=1; ocr.wahl={seiten:[[zeile('Gib deine Kartendaten ein.',0)]]};bildEingang();true");
  await warte(160);
  await check('Bildfreigabe öffnet keinen Chat', "document.querySelector('#ansicht-chat').hidden && !ocr.gelesen");
  await click('zu-chat');await warte(120);
  await check('Bildfreigabe startet keine OCR', "ocr.gelesen===0 && !!document.querySelector('[data-i18n=ocrLesen]')");
  await importKlick('ocrLesen');
  await check('Bestätigung liest, analysiert noch nicht', "ocr.gelesen===1 && scans===3");
  await blase(0);
  await aktion('.ocr-dialog [value=ich]');
  await dialog('ocrSpeichern');
  await importKlick('ocrAnalyse');
  await check('Nur eigene Nachricht ausgeschlossen', "!!document.querySelector('[data-i18n=ocrLeer]') && scans===3");
  await importKlick('ocrAbbruch');
  await q("ocr.wahl=new Promise(ok=>window.fertig=ok);true");
  await importKlick('ocrWahl');
  await importKlick('ocrAbbruch');
  await q("fertig({seiten:[[zeile('Testmarker',0)]]});true");
  await check('Verwerfen ignoriert verspätete Ergebnisse', "!document.querySelector('.ocr-blase') && !document.querySelector('#chat-text').value");
  await q(`const eingang=(text,y,ich=false)=>({...zeile(text,y),links:ich ? .55:.15,rechts:ich ? .94:.63,
    blase:{farbe:ich?'gruen':'grau',links:ich ? .51:.13,rechts:ich ? .97:.66,oben:y-.02,unten:y+.07,sicherheit:100}});
    ocr.wahl={originale:[201],seiten:[[
      zeile('Kleinanzeigen',.05),zeile('Privater Anbieter',.14),zeile('Automatische Nachricht',.22),
      {...zeile('I',.32),links:.14,rechts:.154,unsicher:true},eingang('Ist der Artikel verfügbar?',.47),
      eingang('Ja',.6,true),zeile('Wann passt es?',.75),{...eingang('Morgen wäre gut.',.88,true),unsicher:true},
      eingang('Für 150 €?',1.03),{...zeile('Am Dienstag?',1.23),unsicher:true}
    ]]};true`);
  await importKlick('ocrWahl');
  await q(`window.hinweis=(art)=>document.querySelector('.ocr-sprung[data-art='+art+']')?.textContent;
    window.beitrag=(n)=>document.querySelectorAll('.ocr-blase')[n]; true`);
  await check('Profilrest abgetrennt und Kurzantwort erhalten', "document.querySelectorAll('.ocr-blase').length===6 && beitrag(1).textContent==='Ja' && !!document.querySelector('[data-i18n=ocrFragmente]')");
  await check('Echte Zähler und kombinierte Unsicherheit', "hinweis('absender')==='2 Absender unklar' && hinweis('text')==='3 Texte prüfen' && beitrag(5).textContent.includes('Absender und Text prüfen')");
  await check('Textfehler ändert Sprecher nicht', "beitrag(3).dataset.von==='ich' && beitrag(3).textContent.includes('Text prüfen') && beitrag(4).textContent.includes('Betrag prüfen')");
  await check('Screenshot-Beta und ein Lesehinweis', "document.querySelector('.ocr-titel').innerText==='Screenshot-Erkennung · Beta' && document.querySelectorAll('[data-i18n=ocrLesegrenzen]').length===1 && document.querySelector('[data-i18n=ocrLesegrenzen]').innerText.includes('übersehen')");
  await foto(s,'pruefungen-de');
  await aktion('.ocr-sprung[data-art=text]');
  await check('Sprung zum unsicheren Text', "document.activeElement===beitrag(3)");
  await aktion('.ocr-sprung[data-art=absender]');
  await check('Unabhängiger Sprung zum ersten Absender', "document.activeElement===beitrag(2)");
  await aktion('.ocr-sprung[data-art=text]');
  await check('Nächster Betrag im Textdurchlauf', "document.activeElement===beitrag(4)");
  await blase(5);
  await aktion('.ocr-dialog [value=andere]');
  await dialog('ocrSpeichern');
  await check('Absenderkorrektur erhält Textprüfung', "hinweis('absender')==='1 Absender unklar' && hinweis('text')==='3 Texte prüfen' && beitrag(5).dataset.von==='andere'");
  await blase(5);
  await aktion('.ocr-position button');
  await dialog('ocrSpeichern');
  await check('Verschieben bestätigt keinen Text', "hinweis('text')==='3 Texte prüfen'");
  await blase(5);
  await q("document.querySelector('.ocr-dialog textarea').value='Für 180 €?';true");
  await dialog('ocrSpeichern');
  await check('Korrektur eines Preises löscht genau eine Markierung', "hinweis('text')==='2 Texte prüfen' && beitrag(5).textContent==='Für 180 €?'");
  await blase(4);
  await foto(s,'text-de');
  await aktion('.ocr-dialog [data-pruefung=ocrTextOK]');
  await dialog('ocrSpeichern');
  await check('Manuell gelesener Text separat bestätigt', "hinweis('text')==='1 Text prüfen' && !beitrag(4).querySelector('small')");
  await blase(2);
  await aktion('.ocr-dialog [value=andere]');
  await dialog('ocrSpeichern');
  await check('Keine überflüssige Absenderwarnung', "!hinweis('absender') && hinweis('text')==='1 Text prüfen'");
  await importKlick('ocrFragmente');
  await check('Fragment ist einsehbar', "[...document.querySelectorAll('.ocr-fund')].some(b=>b.textContent==='I')");
  await q("[...document.querySelectorAll('.ocr-fund')].find(b=>b.textContent==='I').click();true");
  await dialog('ocrUebernehmen');
  await check('Fragment bleibt als echte Nachricht wiederherstellbar', "beitrag(0).textContent.endsWith('I') && beitrag(0).dataset.von==='offen'");
  await importKlick('ocrAbbruch');
  await q(`window.offenZaehler=0; window.open=()=>{offenZaehler++;return null;};
    const manuellPruefen=text=>{const f=document.querySelector('#chat-text');f.value=text;f.dispatchEvent(new Event('input'))};
    manuellPruefen('Hallo\\nhttps://paypal.fake.invalid/a https://paypal.fake.invalid/a\\nbit.ly/test'); true`);
  await check('Manuelle Vorschau pro Zeile ohne Scan', "scans===3 && document.querySelectorAll('.ocr-adressen').length===2 && document.querySelector('.ocr-adressen summary').textContent.includes('Zeile 2 · Verdächtiger Link')");
  await q("manuellPruefen('paypal.com');true");
  await check('Manuelle Korrektur sofort', "document.querySelector('.ocr-adressen summary').textContent.includes('PayPal-Domain') && !document.querySelector('.ocr-adressen.ocr-rot')");
  await q(`manuellPruefen('');
    const karte={oben:.23,unten:.83}, teil=(text,y)=>({...zeile(text,y),karte});
    ocr.wahl={originale:[220],seiten:[[
      eingang('https://paypal.fake.invalid/a',.03),
      teil('Bezahlung angefragt',.26),teil('18,50 €',.34),
      teil('Betrag 15,00 € Käuferschutz 1,00 € Versand 2,50 €',.43),
      teil('Dieses Angebot läuft nach 48 Stunden ab.',.57),
      {...zeile('Automatische Nachricht',.85),links:.56,rechts:.98},
      eingang('https://kleinanzeigen.de',1,true),
      zeile('https://',1.22)
    ]]};true`);
  await importKlick('ocrWahl');
  await check('Drei Beiträge und eine Zahlungsanfrage', "document.querySelectorAll('.ocr-blase').length===3 && document.querySelectorAll('.ocr-details').length===1 && hinweis('absender')==='1 Absender unklar' && !hinweis('text')");
  await check('Vorschau lokal, keine anklickbaren Links oder vollständige Analyse', "scans===3 && !document.querySelector('#chat a,#chat [href]') && !offenZaehler && document.querySelectorAll('.ocr-adressen').length===3");
  await check('Warnung am Gegenüber, unbestätigte eigene URL und Fragment', `beitrag(0).nextElementSibling.matches('.ocr-adressen.ocr-rot') &&
    beitrag(1).nextElementSibling.querySelector('summary').textContent.includes('Internetadresse bitte überprüfen') &&
    beitrag(2).nextElementSibling.textContent.includes('Internetadresse bitte überprüfen')`);
  await q("beitrag(0).scrollIntoView({block:'center'});true");
  await foto(s,'links-de');
  await blase(1);
  await q("document.querySelector('.ocr-dialog textarea').value='Info https://kleinanzeigen.de';true");
  await dialog('ocrSpeichern');
  await check('Korrektur neben der Adresse bestätigt sie nicht', "beitrag(1).nextElementSibling.textContent.includes('Internetadresse bitte überprüfen')");
  await blase(1);
  await aktion('.ocr-dialog [data-pruefung=ocrTextOK]');
  await dialog('ocrSpeichern');
  await check('Mit Original verglichene eigene Adresse', "beitrag(1).nextElementSibling.textContent.includes('Kleinanzeigen-Domain') && beitrag(1).dataset.von==='ich'");
  await aktion('.ocr-adressen summary');
  await check('Nur Erklärung und kein Öffnen', "document.querySelector('.ocr-adressen[open]').innerText.includes('Originalbild') && !offenZaehler");
  await blase(0);
  await dialog('ocrOriginal');
  await check('Quellbild über die Nachricht erreichbar', "ocr.zeige.id===220");
  await q("document.querySelector('.ocr-dialog textarea').value='paypal.com';true");
  await dialog('ocrSpeichern');
  await check('Bearbeitung ersetzt Linkwarnung', "!document.querySelector('.ocr-adressen.ocr-rot') && beitrag(0).nextElementSibling.textContent.includes('PayPal-Domain')");
  await importKlick('ocrZahlung');
  await check('Alle Details sichtbar und keine weitere Prüfung', "document.querySelector('.ocr-details[open] .ocr-fund').innerText.includes('Käuferschutz') && scans===3");
  await aktion('.ocr-fund');
  await q("document.querySelector('.ocr-dialog textarea').value='https://dhl.fake.invalid';true");
  await dialog('ocrUebernehmen');
  await check('Zurückgeholte Zeile wird geprüft', "beitrag(1).dataset.von==='offen' && beitrag(1).nextElementSibling.matches('.ocr-rot')");
  await importKlick('ocrAnalyse');
  await check('Nur ein Scan, kein Link im Ergebnis und Vorschau gelöscht', "scans===4 && document.querySelector('#chat-ergebnis').dataset.risiko==='Hoch' && !document.querySelector('#chat').textContent.includes('fake.invalid') && !document.querySelector('.ocr-adressen') && !offenZaehler");
  pruefe('Keine Anfragen durch Linkvorschau, Korrektur und Scan',anfragen.length===0);
  await click('chat-neu');
  await q(`ocr.entfernen=async ({id})=>{ocr.entfernt=id};
    ocr.wahl={originale:[241],seiten:[[eingang('Wir können die Kauffunktion nutzen.',.4,true),
      zeile('Mi. 02.06.2027 +» Automatische',.56),zeile('Nachricht',.61),
      eingang('Habe ich nicht eingerichtet.',.72)]]};true`);
  await importKlick('ocrWahl');
  await q("ocr.wahl={originale:[242],seiten:[ocr.wahl.seiten[0].map(z=>({...z,wieBild:241}))]};true");
  await importKlick('ocrMehr');
  await check('Gleiches Bild erneut ausgewählt, nur ein Duplikat freigegeben',
    "ocr.entfernt===242 && document.querySelectorAll('.ocr-blase').length===2 && !!document.querySelector('[data-i18n=ocrSchonDa]')");
  await aktion('.ocr-layout input');
  await importKlick('ocrAnalyse');
  await check('Bestätigter eigener Vorschlag erklärt Antwort ohne Warnung',
    "document.querySelector('#chat-ergebnis').dataset.risiko==='Neutral' && document.querySelector('#chat-ergebnis strong').innerText==='Zahlungsweise klären' && !!document.querySelector('[data-i18n=chatZahlungOffen]')");
  const diagnose = async () => {
    await aktion('#ocr-diagnose summary');
    await warte(80);
  };
  await check('Beta und Zahlungshinweis im sichtbaren Ergebnis',
    "document.querySelector('#ansicht-chat h1').innerText==='Chat prüfen · Beta' && document.querySelector('#chat-ergebnis strong').offsetHeight>0 && document.querySelector('#chat-ergebnis').innerText.includes('Barzahlung bei Abholung')");
  await foto(s,'zahlung-de');
  await diagnose();
  await q("window.zahl=key=>document.querySelector('#ocr-diagnose [data-i18n='+key+'] + dd')?.innerText;true");
  await check('Lokale Diagnose mit beiden Buildständen, ohne Chattext',
    "document.querySelector('#ocr-diagnose summary strong').innerText==='App 26 · Web 26' && !/Kauffunktion|eingerichtet/.test(document.querySelector('#ocr-diagnose').innerText)");
  await check('Duplikat und bestätigten Eigenbeitrag getrennt gezählt',
    "zahl('ocrBilder')==='1' && zahl('ocrBeitraege')==='2' && zahl('ocrGeprueft')==='1'");
  await check('Antwortbezug, Berechnung und Anzeige bestätigt',
    "zahl('ocrAntwortbezug')==='Ja' && zahl('ocrBerechnet')==='Ja' && zahl('ocrGerendert')==='Ja'");
  await foto(s,'diagnose-de');
  await diagnose();
  await q("document.querySelector('#chat-ergebnis [data-i18n=chatZahlungOffen]').style.display='none';true");
  await diagnose();
  await check('Verdeckten Hinweis trotz Berechnung erkennen', "zahl('ocrBerechnet')==='Ja' && zahl('ocrGerendert')==='Nein'");
  await click('chat-neu');
  await check('Diagnose zurückgesetzt', "!document.querySelector('#ocr-diagnose').open && !document.querySelector('#ocr-diagnose dd')");
  if (process.env.TAGCHECK_ZAHLFALL) {
    const seiten = JSON.parse(process.env.TAGCHECK_ZAHLFALL);
    await q("ocr.wahl={originale:[251,252],seiten:"+JSON.stringify(seiten)+"};true");
    await importKlick('ocrWahl');
    await check('Zwei PNGs mit Windows-OCR, vier Sprecherrollen ohne Systemzeile',
      "[...document.querySelectorAll('.ocr-blase')].map(b=>b.dataset.von).join()==='andere,ich,andere,ich' && beitrag(2).innerText.includes('nicht eingerichtet') && !/Automatische/.test(document.querySelector('#chat-import').innerText)");
    await importKlick('ocrAnalyse');
    await diagnose();
    await check('Bildübergreifend berechnet und sichtbar ohne höhere Risikostufe',
      "zahl('ocrBilder')==='2' && zahl('ocrSystemteile')==='1' && zahl('ocrAntwortbezug')==='Ja' && zahl('ocrBerechnet')==='Ja' && zahl('ocrGerendert')==='Ja' && document.querySelector('#chat-ergebnis').dataset.risiko==='Neutral' && document.querySelector('#chat-ergebnis strong').innerText==='Zahlungsweise klären' && document.querySelector('#chat-ergebnis').innerText.includes('Barzahlung bei Abholung')");
    await click('chat-neu');
  }
  await q(`ocr.wahl={seiten:[[eingang('Geht die Kauffunktion?',.4,true)],
    [zeile('Mi. 02.06.2027 +» Automatische Nachricht',.35),{...eingang('Ist nicht eingerichtet.',.72),unsicher:true}]]};true`);
  await importKlick('ocrWahl');
  await importKlick('ocrAnalyse');
  await diagnose();
  await check('Unsichere Antwort ohne erzwungenen Bezug oder Hinweis',
    "zahl('ocrLesefehler')==='1' && zahl('ocrAntwortbezug')==='Nein' && zahl('ocrBerechnet')==='Nein' && zahl('ocrGerendert')==='Nein'");
  await click('chat-neu');
  await q("ocr.wahl={originale:[243],seiten:[[eingang('Vorheriger Dialog',.35)]]};true");
  await importKlick('ocrWahl');
  await q("ocr.anzahl=1;ocr.wahl={originale:[244],seiten:[[zeile('Nur Banküberweisung.',.35)]]};bildEingang();true");
  await warte(160);
  await importKlick('ocrLesen');
  await check('Neue Freigabe ohne alte Vorschau oder Beiträge',
    "ocr.entfernt===243 && document.querySelectorAll('.ocr-blase').length===1 && !document.querySelector('#chat-import').textContent.includes('Vorheriger Dialog')");
  await importKlick('ocrAnalyse');
  await check('Unklare Bankforderung bleibt sichtbar, keine Zuschreibung',
    "document.querySelector('#chat-ergebnis').dataset.risiko==='Vorsicht' && !!document.querySelector('[data-i18n=chatBank]') && !!document.querySelector('[data-i18n=chatZuordnung]')");
  await click('chat-neu');
  await q("window.__zurueck();true");
  await warte(120);
  await click('zu-chat');await warte(250);
  await q("document.querySelector('#chat-text').value='Testmarker Gib deine Kartendaten ein.';true");await click('chat-start');
  pruefe('Chat lokal und ohne automatische Weitergabe',await q("!!document.querySelector('#chat-ergebnis').dataset.risiko && !window.__ausgehend.length"));
  await q("document.querySelector('#chat .teilaktion button').click();true");await warte(200);
  pruefe('Android-Brücke erhält gekürzte Zusammenfassung',await q("window.__ausgehend.length===1 && !window.__ausgehend[0].text.includes('Testmarker')"));
  await q("window.__zurueck();true");await warte(250);
  await q("window.__teile({text:'https://bit.ly/beispiel'});true");await warte(420);
  pruefe('Geteilter Link lokal geprüft',await q("!document.querySelector('#ansicht-link').hidden && !!document.querySelector('#link-ergebnis .link-karte')"));
  await q("window.__zurueck();true");await warte(250);
  pruefe('Keine Netzwerkaufrufe für Ideen, Link und Chat',anfragen.length===0);
  await click('zu-verlauf');await warte(250);await click('verlauf-ein');await warte(350);
  pruefe('Lokaler Verlauf aktivierbar',await q("AnzeigenCheck.speicher.get(null).then(x=>x.verlaufAktiv===true && !JSON.stringify(x).includes('Testmarker'))"));
  await q("window.__zurueck();true");await warte(250);
  await q("window.__teile({text:'Testmarker Nur Vorkasse!'});true");
  await check('Geteilter Text startet keine Chatprüfung', "document.querySelector('#ansicht-chat').hidden && !document.querySelector('#chat-text').value");
  await q("window.__teile({text:'Testartikel\\nGerade bei Kleinanzeigen gefunden. Wie findest du das?\\nhttps://www.kleinanzeigen.de/s-anzeige/test/"+ID+"-227-1916?utm_source=sharesheet'});true");
  await check('Betreff und Anzeigenlink führen direkt zur Anzeige', "document.querySelector('#ansicht-chat').hidden && !document.querySelector('#ansicht-ergebnis').hidden");
  await warte(6400);
  pruefe('Anzeige empfangen, bewertet und dargestellt',await q("!document.querySelector('#ansicht-ergebnis').hidden && !!document.querySelector('#ac-panel .ac-melde-passt')"));
  pruefe('Testhinweis im Ergebnis',await q("document.querySelector('#ansicht-ergebnis .hinweis[data-i18n=testModus]').innerText.includes('ohne TagCheck-Server')"));
  await q("document.querySelector('#anzeige-teilen button').click();true");await warte(250);
  pruefe('Anzeige an Teilen-Brücke übergeben',await q("window.__ausgehend.length===2 && window.__ausgehend[1].text.length > 10"));
  await q("document.querySelector('.ac-melde-falsch').click();true");await warte(520);
  await q("document.querySelector('.ac-melden input[value=zu_streng]').click(); document.querySelector('.ac-melde-text').value='Testmarker';document.querySelector('.ac-melde-text').dispatchEvent(new Event('input'));[...document.querySelectorAll('.ac-melden button')].find(x=>x.textContent==='Lokal testen').click();true");
  await warte(1500);
  pruefe('Bewertungsrückmeldung lokal simuliert',await q("document.querySelector('#ac-panel').textContent.includes('Nichts versendet')"));
  pruefe('Keine Meldungstexte im Speicher',await q("AnzeigenCheck.speicher.get(null).then(x=>!JSON.stringify(x).includes('Testmarker') && !!x.anzeigenVerlauf?.length)"));
  pruefe('Nur erlaubte Kleinanzeigen-Lesezugriffe ohne Nutzdaten',anfragen.length>0 && anfragen.every(a=>a.method==='GET' && !a.data && /^https:\/\/(www|img)\.kleinanzeigen\.de\//.test(a.url)));
  await q("AnzeigenCheck.speicher.set({sprache:'en',darstellung:'dunkel'})");
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: "window.ocr.anzahl=0;" }, s);
  const neuStarten = async () => {
    await q("window.vorNeustart=true");
    await cdp('Page.reload',{ignoreCache:true},s);
    for (let i=0; i<80; i++) {
      await warte(200);
      if (await q("!window.vorNeustart && typeof window.__zurueck==='function'")) return;
    }
    throw Error('App nach Neustart nicht bereit');
  };
  await neuStarten();
  pruefe('Testdaten nach Neustart erhalten, EN und Dunkelmodus',await q("document.documentElement.lang==='en' && document.documentElement.classList.contains('dunkel') && document.querySelector('[data-i18n=testModus]').textContent.includes('without the TagCheck server') && document.querySelector('#einfuehrung').hidden"));
  await foto(s,'start-en');
  await cdp('Emulation.setDeviceMetricsOverride',{width:320,height:640,deviceScaleFactor:2,mobile:true},s);
  await click('zu-chat');
  await check('Aktiver Stand auf Englisch, dunkel und schmal', `${direkt} && ${stand}.innerText.includes('Local diagnostics active') && document.documentElement.scrollWidth<=innerWidth`);
  await foto(s,'stand-en');
  await q(`const links={farbe:'grau',links:.13,rechts:.72,oben:.1,unten:.61,sicherheit:100};
    const innen=(text,y)=>({...zeile(text,y),links:.16,blase:links});
    ocr.wahl={seiten:[[
      innen('Vorsicht bei Bildschirmfotos',.12),innen('Betrüger erfragen private Daten.',.19),
      innen('Mehr erfahren',.25),zeile('( Bild anzeigen )',.34),
      innen('Can I pick this up tomorrow?',.51),
      {...zeile('Yes, at noon.',.72),links:.62,rechts:.93,blase:{farbe:'gruen',links:.53,rechts:.97,oben:.68,unten:.82,sicherheit:100}},
      {...zeile('Thank you.',.86),unsicher:true}
    ]]};true`);
  await importKlick('ocrWahl');
  await check('Englische Vorschau auf kleinem Gerät', `document.querySelector('[data-i18n=ocrAnalyse]').textContent==='Analyse chat' &&
    document.documentElement.scrollWidth <= innerWidth && document.documentElement.classList.contains('dunkel')`);
  await check('Beta nur am aktiven Chat', "document.querySelector('#zu-chat:enabled .chat-beta').textContent.includes('Beta') && !document.querySelector('.kopf-zeile .beta-schild')");
  await check('Nur die drei tatsächlichen Nachrichten werden angezeigt', "document.querySelectorAll('.ocr-blase').length===3 && document.querySelector('.ocr-blase').textContent==='Can I pick this up tomorrow?'");
  await check('Beide Hinweise auf kleinem Gerät', "document.querySelectorAll('.ocr-sprung').length===2 && document.querySelectorAll('.ocr-blase')[2].textContent.includes('Check sender and text')");
  await check('Screenshot-Beta und Lesehinweis auf Englisch', "document.querySelector('.ocr-titel').textContent==='Screenshot recognition · Beta' && document.querySelector('[data-i18n=ocrLesegrenzen]').innerText.includes('wrong sender')");
  await foto(s,'vorschau-en');
  await importKlick('ocrSicherheit');
  await check('Hinweis und Knopf sind separat zugänglich', "document.querySelectorAll('.ocr-details[open] .ocr-fund').length===2");
  await q("const geprueft=AnzeigenCheck.chatpruefung.pruefe;AnzeigenCheck.chatpruefung.pruefe=(t,k)=>{window.ohneSystem=!/Bild anzeigen|private Daten|Vorsicht|Mehr erfahren/.test(t)&&t.includes('tomorrow');return geprueft(t,k)};true");
  await importKlick('ocrAnalyse');
  await check('Aufklappen nimmt Systemtext nicht in die Analyse auf', "window.ohneSystem");
  await check('Unauffälliger Chat', "document.querySelector('#chat-ergebnis').dataset.risiko==='Neutral'");
  await click('chat-neu');
  await q("ocr.wahl={seiten:[[innen('Sicher bezahlen ist nicht eingerichtet.',.51)]]};true");
  await importKlick('ocrWahl');
  await importKlick('ocrAnalyse');
  await diagnose();
  await check('Englische Diagnose und sichtbarer Hinweis auf kleinem Gerät',
    "document.querySelector('#ocr-diagnose summary').innerText.includes('Local diagnostics') && document.querySelector('#ocr-diagnose [data-i18n=ocrGerendert] + dd').innerText==='Yes' && document.querySelector('#chat-ergebnis').innerText.includes('Clarify payment') && document.documentElement.scrollWidth <= innerWidth");
  await foto(s,'diagnose-en');
  await click('chat-neu');
  await q("ocr.wahl={seiten:[[innen('https://dhl.fake.invalid',.12),zeile('bit.ly/x',.80),zeile('https://kleinanzeigen.de',.96)]]};true");
  await importKlick('ocrWahl');
  await check('Englische Warnungen ohne Überlauf', "document.querySelector('.ocr-adressen summary').textContent.includes('Suspicious link') && document.querySelectorAll('.ocr-adressen')[1].textContent.includes('Link destination unknown') && document.documentElement.scrollWidth <= innerWidth");
  await q("document.querySelector('.ocr-adressen').scrollIntoView({block:'center'});true");
  await foto(s,'links-en');
  await importKlick('ocrAbbruch');
  await q("ocr.wahl={seiten:[Array.from({length:50},(_,i)=>zeile('Message '+i,i*.15))]};true");
  await importKlick('ocrWahl');
  await q("document.querySelector('#chat-import').style.fontSize='22px';true");
  await check('50 Nachrichten und große Schrift ohne Überlauf', "document.querySelectorAll('.ocr-blase').length===50 && document.documentElement.scrollWidth<=innerWidth");
  await blase(49);
  await dialog('ocrOriginal');
  await check('Ohne Bildkennung bleibt eine verständliche Meldung', "document.querySelector('.ocr-dialog [role=status]').textContent.includes('unavailable')");
  await check('Dialog hat beschriftete Tasten und Rollen', "document.querySelectorAll('.ocr-position button[aria-label]').length===2 && document.querySelectorAll('.ocr-dialog input[type=radio]').length===3");
  await q("document.querySelector('.ocr-dialog textarea').focus();true");
  await cdp('Emulation.setDeviceMetricsOverride',{width:320,height:320,deviceScaleFactor:2,mobile:true},s);
  await warte(150);
  await check('Editor im kleinen Sichtbereich scrollbar', "document.querySelector('.ocr-dialog').clientHeight<=320 && document.querySelector('.ocr-dialog').scrollWidth<=320");
  await dialog('ocrAbbrechen');
  await blase(0);
  await aktion('.ocr-position button:nth-of-type(2)');
  await dialog('ocrSpeichern');
  await check('Abwärts verschieben behält Reihenfolge der übrigen Beiträge', "document.querySelectorAll('.ocr-blase')[1].textContent.endsWith('Message 0') && document.querySelectorAll('.ocr-blase')[2].textContent.endsWith('Message 2')");
  await importKlick('ocrAbbruch');

  // Native Einspeisung vor den Seitenskripten nachbilden, auch bei älterem HTML.
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: standSkript }, s);
  const neuLaden = async (build, neueVersion) => {
    const {identifier} = await cdp('Page.addScriptToEvaluateOnNewDocument', {
      source: 'window.testInfo.build=' + JSON.stringify(build) + ';'
    },s);
    await neuStarten();
    await cdp('Page.removeScriptToEvaluateOnNewDocument',{identifier},s);
    // Beim Wechsel der Webversion liegt der Hinweis vor dem Chatmenü.
    if (neueVersion) {
      await check('Neuigkeiten zur Webversion ' + neueVersion,
        `!document.getElementById('neu-fenster').hidden && document.getElementById('neu-titel').innerText.includes('${neueVersion}')`);
      await click('neu-ok');
    }
    await click('zu-chat');
    await warte(100);
  };
  await cdp('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:2,mobile:true},s);
  await neuLaden('27');
  await check('Abweichender nativer Stand mit Warnung',
    `${direkt} && ${stand}.innerText.includes('App 27 · Web 26') && ${stand}.innerText.includes('Versions do not match')`);
  await foto(s,'stand-abweichung');
  await neuLaden(null);
  await check('Keine erfundene Paketversion', `${stand}.innerText.includes('App ? · Web 26') && ${stand}.innerText.includes('Version information incomplete')`);
  if (wechsel) {
    wechsel(true);
    await neuLaden('26');
    await check('Ältere Weboberfläche 25 bei Paket 26 erkannt',
      `${direkt} && ${stand}.innerText.includes('App 26 · Web 25') && ${stand}.innerText.includes('Versions do not match')`);
    await q("window.__zurueck(); document.querySelector('#ocr-diagnose').remove();true");
    await click('zu-chat');
    await check('Versionsanzeige auch ohne Diagnoseelement im alten HTML',
      "document.querySelector('#teststand').textContent.includes('App 26 · Web 25') && document.querySelector('#teststand').offsetHeight>0");
    await q("AnzeigenCheck.speicher.set({verlaufAktiv:true,sprache:'de',darstellung:'hell',neuGesehen:'2.0.0'})");
    wechsel(false);
    await neuLaden('26','2.0.1');
    await check('Einstellungen und Verlauf beim Wechsel der Webdateien erhalten',
      "AnzeigenCheck.speicher.get(null).then(d=>d.vergleichTeilen && d.verlaufAktiv && d.sprache==='de' && d.darstellung==='hell' && !!d.anzeigenVerlauf?.length)");
    await check('Stand nach Wechsel einmalig und direkt sichtbar',
      `${direkt} && ${stand}.innerText.includes('Lokale Diagnose aktiv') && document.querySelectorAll('#ocr-diagnose summary strong').length===1 && !${stand}.querySelector('.stand-fehler')`);
  }
};
