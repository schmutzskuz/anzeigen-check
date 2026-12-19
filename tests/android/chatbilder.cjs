// Separater Bildtest mit JDK 21 und lokaler deutscher Windows-Texterkennung.
'use strict';
const H = require('../hilfe.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const ordner = H.tempOrdner('chatbilder');
function ausfuehren(name, ...args) {
  const exe = name.startsWith('java') && process.env.JAVA_HOME ?
    path.join(process.env.JAVA_HOME, 'bin', name) : name;
  execFileSync(exe, args, { cwd:H.WURZEL, stdio:'inherit' });
}
ausfuehren('javac', '-encoding', 'UTF-8', '-d', ordner, 'app/test/BildPlan.java',
  'app/test/Blasen.java', 'tests/android/ChatBildTest.java');
const java = ['-Djava.awt.headless=true', '-cp', ordner, 'info.tagcheck.app.ChatBildTest', ordner];
ausfuehren('java', ...java);
ausfuehren('powershell.exe', '-NoProfile', '-File', 'tests/android/ocr-lokal.ps1', '-Ordner', ordner);
ausfuehren('java', ...java, 'echt');

const ctx = vm.createContext({ URL, AnzeigenCheck:{} });
for (const datei of ['core/linkpruefung.js','core/chatpruefung.js','app/test/chatbilder.js']) {
  vm.runInContext(fs.readFileSync(path.join(H.WURZEL, datei), 'utf8'), ctx);
}
const rollen = ['andere','ich','ich','andere','andere','ich'];
const texte = ['Ist das noch da?', 'Ja, gerne.', 'Abholung passt gut. Wann hast du Zeit? Ich bin flexibel.',
  'Morgen um drei.', 'Prima!', 'Bis morgen.'];
function zeile(daten) {
  const [w,l,o,r,u,text,h,oo,uo,typ,ko,ku,farbe,s,bl,bo,br,bu,innen] = daten.split('\t');
  const blase = farbe === '-' ? null : {
    farbe, obenOffen:oo==="true", untenOffen:uo==="true", innen:innen==="true", sicherheit:+s, links:bl/w, oben:bo/w, rechts:br/w, unten:bu/w
  };
  const karte = typ === '-' ? null : {oben:ko/w,unten:ku/w,taste:typ==='taste'};
  return { text, karte, bildhoehe:h/w, links:l/w, rechts:r/w, oben:o/w, hoehe:(u-o)/w, blase };
}
let n = 0;
for (const [name, anzahl] of Object.entries({dunkel:6, hell:6, klein:12, lang:30, breit:18, komprimiert:18, verlauf:30})) {
  for (const art of anzahl === 6 || name === 'verlauf' ? ['erkannt', 'gelesen'] : ['erkannt']) {
    const daten = fs.readFileSync(path.join(ordner, name+'.'+art), 'utf8').trim().split(/\r?\n/);
    const liste = ctx.AnzeigenCheck.chatbilder.nachrichten(daten.map(zeile),1);
    const sichtbar = liste.filter(e => !e.ausgeblendet);
    assert.equal(sichtbar.length, anzahl, name+' Anzahl');
    if (art === 'gelesen') assert.equal(liste.length - sichtbar.length, anzahl + 4, 'Profil, Systemzeile und Zeiten');
    for (const [i,e] of sichtbar.entries()) {
      assert.equal(e.text, texte[i%6], name+' Inhalt und Reihenfolge '+i);
      assert.equal(e.von, name === 'hell' ? 'offen' : rollen[i%6], name+' Rolle '+i);
    }
    console.log(`${name} · ${art === 'gelesen' ? 'Windows-OCR' : 'Raster'} · ${anzahl} Nachrichten`);
    n++;
  }
}
const warnbild = fs.readFileSync(path.join(ordner,'hinweis.gelesen'),'utf8').trim().split(/\r?\n/);
const ergebnis = ctx.AnzeigenCheck.chatbilder.nachrichten(warnbild.map(zeile),1);
assert.deepEqual(Array.from(ergebnis, e => e.system), ['warnung','taste','']);
assert.equal(ergebnis[2].text, 'Das passt gut.');
assert.equal(ergebnis[2].von, 'andere');
assert.equal(ergebnis.filter(e => ctx.AnzeigenCheck.chatbilder.analysierbar(e,false)).length,1);
console.log('Hinweis · Windows-OCR · Knopf, Warnung und Folgetext getrennt');
n++;
// Vergleich lokaler OCR-Varianten. Nur Summen ausgeben, keine Gesprächsinhalte.
// Zwischen vollständigen Textzeilen, Beträgen mit Währung und Ziffern unterscheiden.
const lade = datei => fs.readFileSync(path.join(ordner,datei),'utf8').trim().split(/\r?\n/);
const zahlung = ['vorschlag','antwort'].map(name=>lade(name+'.gelesen').map(zeile));
const bilder = ctx.AnzeigenCheck.chatbilder;
const chat = [];
zahlung.forEach((seite,i)=>bilder.anfuegen(chat,bilder.nachrichten(seite,i+1)));
const beitraege = chat.filter(e=>!e.meta && !e.ausgeblendet);
assert.equal(chat.filter(e=>e.meta).length,1,'Abgetrennte Systemzeile');
assert.deepEqual(beitraege.map(e=>e.von),['andere','ich','andere','ich']);
assert.match(beitraege[2].text,/nicht eingerichtet/i);
assert.equal(bilder.kontext(beitraege,false)[2].antwort,true);
console.log('Zahlung · Windows-OCR · vier Beiträge über zwei Bilder mit Antwortbezug');
n++;
for (const name of ['karten','kartenhell']) {
  const fall = ctx.AnzeigenCheck.chatbilder.nachrichten(lade(name+'.gelesen').map(zeile),1);
  assert.deepEqual(Array.from(fall,e=>e.system),['','ocrBewertung','ocrZahlung','ocrAblehnung','']);
  assert.equal(fall[0].text,'Bitte nur Abholung.');
  assert.equal(fall[4].text,'Alles klar. Danke!');
  assert.equal(fall[4].von,name==='karten' ? 'ich' : 'offen');
  assert.equal(fall.filter(e=>ctx.AnzeigenCheck.chatbilder.analysierbar(e,false)).length,2);
  console.log(name+' · Windows-OCR · drei Karten und zwei echte Beiträge');
  n++;
}
const ocr = name => lade(name+'.ocr').map(z => z.split('\t')[4]);
const summen = new Map();
for (const name of ['preis','tag','mittel','normal']) {
  const soll = lade(name+'.texte');
  const klein = name !== 'normal';
  for (const typ of klein ? ['','2','3','2sw','3sw','Kacheln'] : ['']) {
    const ist = typ === 'Kacheln' ? lade(name+'.zugeordnet') : ocr(name+typ);
    const stufe = klein ? typ || 'Original' : '1080px';
    const wert = summen.get(stufe) || { zeilen:0, betraege:0, ziffern:0 };
    wert.zeilen += soll.filter((text,i) => ist[i] === text).length;
    const gesamt = ist.join(' ');
    for (const zahl of ['150','180','296']) {
      if (new RegExp('\\b'+zahl+'\\b').test(gesamt)) wert.ziffern++;
      if (gesamt.includes(zahl+' €')) wert.betraege++;
    }
    summen.set(stufe,wert);
    if (typ === 'Kacheln' || !klein) {
      assert.equal(ist.length,soll.length,'Keine verlorene oder doppelte Nachricht');
      assert.deepEqual(gesamt.match(/\b\d{3}\b/g),['150','180','296'],'Preisfolge');
      assert.equal(ist[3],'Übermorgen?','Umlaut und Fragezeichen');
      assert.ok(ist[4].includes('Zubehör'),'Sonderzeichen');
      assert.ok(ist[5].includes('Straße'),'Scharfes S');
      n++;
    }
  }
}
for (const [art,werte] of summen) console.log(art,werte);
assert.ok(summen.get('Kacheln').zeilen >= summen.get('Original').zeilen,'Kein Rückgang der exakten Zeilen');
assert.ok(summen.get('Kacheln').betraege >= 8,'Mindestens acht von neun Beträgen mit Eurozeichen');
n++;
console.log(n + ' / ' + n + ' bestanden');
// Nur die künstlichen, hier erzeugten Bilddaten an die Testbrücke übergeben.
if (process.env.TAGCHECK_TEST_WWW) {
  execFileSync(process.execPath,['tests/chrome/app.cjs','--chatbilder'],{
    cwd:H.WURZEL, stdio:'inherit', env:{...process.env,TAGCHECK_ZAHLFALL:JSON.stringify(zahlung)}
  });
}
