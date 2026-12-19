// Nur synthetische OCR-Zeilen. Android-Systemauswahl und Erkennung im Browser simuliert.
exports.bruecke = `
window.testInfo = { version:'2.0.0', build:'16' };
window.zeile = (text, oben) => ({text, links:.06, rechts:.61, oben, hoehe:.04});
window.ocr = {
  anzahl:1, gelesen:0,
  addListener: (_,cb) => { window.bildEingang = cb; },
  bereit: async () => ({anzahl:ocr.anzahl}),
  uebernehmen: async () => { ocr.gelesen++; ocr.anzahl=0; return ocr.wahl; },
  waehlen: async () => ocr.wahl,
  verwerfen: async () => { ocr.anzahl=0; }
};`;

exports.pruefung = async ({ s, cdp, werte, foto, pruefe, warte, anfragen, ID }) => {
  const q = exp => werte(s,exp);
  const click = id => q("document.getElementById('"+id+"').click();true");
  pruefe('Testname und Beta 2.0.0',await q("document.querySelector('.kopf-zeile .name').textContent==='TagCheck Test' && AnzeigenCheck.appFassung.version==='2.0.0' && AnzeigenCheck.appFassung.beta"));
  pruefe('Einführung mit Testbezeichnung',await q("!document.querySelector('#einfuehrung').hidden && document.querySelector('#einfuehrung').innerText.includes('TagCheck Test')"));
  await click('intro-ueberspringen');await warte(450);
  pruefe('Bild beim Kaltstart wartet auf Bestätigung', await q("!document.querySelector('#ansicht-chat').hidden && ocr.gelesen===0 && !!document.querySelector('[data-i18n=ocrLesen]')"));
  await q("document.querySelector('[data-i18n=ocrAbbruch]').click(); window.__zurueck();true");
  await warte(160);
  pruefe('Keine Aktualisierungsanfrage',!anfragen.length && await q("document.querySelector('#update-hinweis').hidden"));
  pruefe('Kein Hashversand',await q("AnzeigenCheck.einstellungen.lade().then(x=>!x.teilen && x.backendUrl==='https://test.invalid' && document.querySelector('#teilen').disabled)"));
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
  await q(`window.scans=0; const scan=AnzeigenCheck.chatpruefung.pruefe;
    AnzeigenCheck.chatpruefung.pruefe=t=>{scans++;return scan(t)};
    ocr.wahl={seiten:[[zeile('Guten Tag, ist der Artikel noch da?',0),zeile('Ich hole ihn morgen ab.',.2)],
      [zeile('Ich hole ihn morgen ab.',0),zeile('Kartendaten',.2)]]};true`);
  await importKlick('ocrWahl');
  await check('Mehrere Bilder, unsichere Wiederholung bleibt', "document.querySelectorAll('.ocr-zeile').length===4 && !!document.querySelector('.ocr-zeile small') && !scans");
  await check('Text und Reihenfolge korrigierbar', `(() => {
    const feld = document.querySelectorAll('.ocr-zeile textarea')[3];
    feld.value = 'Testmarker Gib deine Kartendaten ein.';
    feld.dispatchEvent(new Event('input'));
    document.querySelectorAll('.ocr-zeile')[3].querySelector('button').click();
    return document.querySelectorAll('.ocr-zeile textarea')[2].value.includes('Testmarker');
  })()`);
  await q("document.querySelectorAll('.ocr-zeile')[3].querySelector('button:last-child').click();true");
  await check('Entfernen und Sprecherwahl', `(() => {
    const auswahl = document.querySelector('.ocr-zeile select');
    auswahl.value='ich';auswahl.dispatchEvent(new Event('change'));
    return document.querySelectorAll('.ocr-zeile').length===3 && !scans;
  })()`);
  await q("ocr.wahl={seiten:[[zeile('<img src=x onerror=alert(1)>',0)]]};true");
  await importKlick('ocrMehr');
  await check('Weitere Bilder ohne Verlust und ohne HTML-Injektion', `document.querySelectorAll('.ocr-zeile').length===4 &&
    !document.querySelector('#chat-import img') && document.querySelector('.ocr-zeile select').value==='ich' && !scans`);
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
    "[...document.querySelectorAll('.ocr-zeile select')].map(e=>e.value).join()==='andere,ich' && !document.querySelector('.ocr-layout input').checked && scans===1");
  await foto(s,'sprecher-de');
  await importKlick('ocrMetadaten');
  await check('Zeit mit unklarem Absender wiederherstellbar', `document.querySelectorAll('.ocr-zeile textarea')[1].value==='14:05' &&
    document.querySelectorAll('.ocr-zeile select')[1].value==='offen'`);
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
  await check('Systemauswahl abgebrochen', "!document.querySelector('#chat-text').parentElement.hidden && !document.querySelector('.ocr-zeile')");
  await q("ocr.wahl={seiten:[[]]};true");
  await importKlick('ocrWahl');
  await check('Unlesbares Bild erklärt', "!!document.querySelector('[data-i18n=ocrFehler]')");
  await q("ocr.wahl={zuViele:true};true");
  await importKlick('ocrWahl');
  await check('Auswahllimit sichtbar', "!!document.querySelector('[data-i18n=ocrZuViele]')");
  await importKlick('ocrAbbruch');
  await q("window.__zurueck(); ocr.anzahl=1; ocr.wahl={seiten:[[zeile('Gib deine Kartendaten ein.',0)]]};bildEingang();true");
  await warte(160);
  await check('Bildfreigabe startet keine OCR', "ocr.gelesen===0 && !!document.querySelector('[data-i18n=ocrLesen]')");
  await importKlick('ocrLesen');
  await check('Bestätigung liest, analysiert noch nicht', "ocr.gelesen===1 && scans===3");
  await q("const von=document.querySelector('.ocr-zeile select');von.value='ich';von.dispatchEvent(new Event('change'));true");
  await importKlick('ocrAnalyse');
  await check('Nur eigene Nachricht ausgeschlossen', "!!document.querySelector('[data-i18n=ocrLeer]') && scans===3");
  await importKlick('ocrAbbruch');
  await q("ocr.wahl=new Promise(ok=>window.fertig=ok);true");
  await importKlick('ocrWahl');
  await importKlick('ocrAbbruch');
  await q("fertig({seiten:[[zeile('Testmarker',0)]]});true");
  await check('Verwerfen ignoriert verspätete Ergebnisse', "!document.querySelector('.ocr-zeile') && !document.querySelector('#chat-text').value");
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
  await q("window.__teile({text:'https://www.kleinanzeigen.de/s-anzeige/test/"+ID+"-227-1916'});true");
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
  await cdp('Page.reload',{},s);await warte(1500);
  pruefe('Testdaten nach Neustart erhalten, EN und Dunkelmodus',await q("document.documentElement.lang==='en' && document.documentElement.classList.contains('dunkel') && document.querySelector('[data-i18n=testModus]').textContent.includes('without the TagCheck server') && document.querySelector('#einfuehrung').hidden"));
  await foto(s,'start-en');
  await cdp('Emulation.setDeviceMetricsOverride',{width:320,height:640,deviceScaleFactor:2,mobile:true},s);
  await click('zu-chat');
  await q("ocr.wahl={seiten:[[zeile('Can I pick this up tomorrow?',0),zeile('Yes, at noon.',.2)]]};true");
  await importKlick('ocrWahl');
  await check('Englische Vorschau auf kleinem Gerät', `document.querySelector('[data-i18n=ocrAnalyse]').textContent==='Analyse chat' &&
    document.documentElement.scrollWidth <= innerWidth && document.documentElement.classList.contains('dunkel')`);
  await check('Beta-Schild einzeilig', "document.querySelector('.beta-schild').offsetHeight < 25");
  await foto(s,'vorschau-en');
  await importKlick('ocrAnalyse');
  await check('Unauffälliger Chat', "document.querySelector('#chat-ergebnis').dataset.risiko==='Neutral'");
};
