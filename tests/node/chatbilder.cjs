// Synthetische OCR-Ergebnisse. Keine persönlichen Bilder oder Unterhaltungen.
'use strict';
const H = require('../hilfe.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const lesen = pfad => fs.readFileSync(H.WURZEL + '/' + pfad, 'utf8');
const sandbox = vm.createContext({ URL, AnzeigenCheck: {} });
for (const name of ['fetch', 'XMLHttpRequest', 'navigator', 'console', 'indexedDB', 'localStorage']) {
  Object.defineProperty(sandbox, name, { get() { throw Error('Unerlaubter Zugriff'); } });
}
for (const pfad of ['app/test/chatbilder.js', 'core/linkpruefung.js', 'core/chatpruefung.js']) {
  vm.runInContext(lesen(pfad), sandbox);
}
const { nachrichten, anfuegen } = sandbox.AnzeigenCheck.chatbilder;
let n = 0;
function test(name, ok) {
  assert.ok(ok, name);
  n++;
}
const z = (text, oben = 0, links = .08, rechts = .57) => ({ text, oben, links, rechts, hoehe: .04 });
const a = 'Ist das Angebot noch verfügbar?';
const b = 'Kannst du mir den Artikel auch schicken?';
const c = 'Ich bevorzuge Abholung.';
const seite = (texte, nr = 1) => nachrichten(texte.map((t, i) => z(t, i * .12)), nr);
const sichtbar = liste => liste.filter(e => !e.ausgeblendet);
test('Leere Seite', nachrichten([], 1).length === 0);
test('Ungültige Koordinaten', !nachrichten([z(a, NaN), z('', 0), z('   ', 0)], 1).length);
let liste = nachrichten([z(b, .3, .45, .96), z(a), z(c, .5, .2, .8)], 1);
test('Nach Höhe sortiert', liste.map(e => e.text).join() === [a,b,c].join());
test('Linke Bildseite', liste[0].seite === 'links');
test('Rechte Bildseite', liste[1].seite === 'rechts');
test('Unklare Position', !liste[2].seite);
test('Keine erfundene Zuordnung', liste.every(e => e.von === 'offen'));
test('Gleiche Zeile bleibt zweimal', nachrichten([z('Ja'),z('Ja',.05)],1).length === 2);
test('Enger Umbruch', nachrichten([z('Ich hätte'), z('Interesse.',.051)],1)[0].text === 'Ich hätte Interesse.');
test('Anderer Rand trennt', nachrichten([z('Hallo'),z('Hallo!',.05,.48,.96)],1).length === 2);
test('Unsicherheit übernommen', nachrichten([{...z(a),unsicher:true}],1)[0].unsicher);
const lang = seite(Array.from({length: 500}, (_, i) => 'Zeile ' + i));
test('Lange Seite', lang.length === 500 && lang[499].text === 'Zeile 499');
const link = nachrichten([z('https://beispiel.invalid/'),z('test',.05)],1)[0];
test('Umbruch in Adresse gekennzeichnet', link.text === 'https://beispiel.invalid/test' && link.unsicher);
liste = seite([c,a,b]);
anfuegen(liste,seite([a,b,c],2));
test('Überschneidung nur an der Naht', sichtbar(liste).map(e => e.text).join() === [c,a,b,c].join());
test('Alle Texte wiederherstellbar', liste.length === 6 && liste[3].doppelt && liste[4].ausgeblendet);
test('Bildnummern', liste[2].bild === 1 && liste[3].bild === 2);
for (const [name, alt, neu] of [
  ['Einzelne Wiederholung',[a],[a]], ['Zwei kurze Antworten',['Ja','Nein'],['Ja','Nein']],
  ['Ähnlich ist nicht gleich',[a,b],[a,b+'!']], ['Doppelte Antwort',[a,a],[a,a]],
  ['Nicht an der Grenze',[a,b,c],[a,b]], ['Wiederkehrende Folge',[a,b,a,b],[a,b]],
]) {
  const vorher = seite(alt);
  anfuegen(vorher,seite(neu,2));
  test(name, sichtbar(vorher).length === alt.length + neu.length);
}
for (const merkmal of [{geaendert:true},{seite:'rechts'},{unsicher:true}]) {
  const vorher = seite([a,b]);
  Object.assign(vorher[0],merkmal);
  anfuegen(vorher,seite([a,b],2));
  test('Keine Kürzung bei abweichenden Metadaten', sichtbar(vorher).length === 4);
}
const links = { links:.14, rechts:.68, oben:1, unten:1.26, farbe:'grau', sicherheit:100 };
const rechts = { links:.41, rechts:.98, oben:1.3, unten:1.42, farbe:'gruen', sicherheit:100 };
const inBlase = (text, blase, oben = blase.oben + .02) =>
  ({...z(text, oben, blase.links + .02, blase.rechts - .04), blase});
const rollen = nachrichten([
  inBlase('Drei', links, 1.17), inBlase('Eins', links), inBlase('Zwei', links, 1.09),
  inBlase('Ja', rechts), inBlase('Ja', {...rechts, oben:1.43, unten:1.55}),
  inBlase('Nein', {...links, oben:1.56, unten:1.63, sicherheit:85})
], 1);
test('Eine Blase mit drei Zeilen', rollen[0].text === 'Eins Zwei Drei');
test('Kein Wechselzwang und keine Zusammenführung verschiedener Blasen',
  rollen.map(e => e.von).join() === 'andere,ich,ich,offen');
for (const blase of [{...links,farbe:'gruen'},{...rechts,farbe:'grau'},{...links,farbe:'hell'},
  {...rechts,sicherheit:65},{...rechts,sicherheit:85}]) {
  test('Farbe, Lage und vollständige Kanten erforderlich', nachrichten([inBlase(a,blase)],1)[0].von === 'offen');
}
const { analysierbar } = sandbox.AnzeigenCheck.chatbilder;
test('Automatisch erkanntes Ich anfangs mitprüfen', analysierbar(rollen[1],false));
test('Erst nach Bestätigung auslassen', !analysierbar(rollen[1],true));
test('Manuelle Wahl gilt sofort', !analysierbar({...rollen[1],manuell:true},false));
test('Gegenüber und Unklar immer prüfen', analysierbar(rollen[0],true) && analysierbar(rollen[3],true));
const profil = ['Kleinanzeigen', 'Über Testprofil', 'Freundlich', 'Privater Anbieter', 'Aktiv seit 2022',
  'Bitte denke daran: Mit „Sicher bezahlen“', 'keine privaten Daten teilen. Mehr erfahren', 'Automatische Nachricht'];
const chat = nachrichten([...profil.map((t,i) => z(t,i*.11)), z('A',1.01,.04,.08),
  inBlase('Automatische Nachricht', links), z('14:05, Dez. 04, 2026',1.27),
  inBlase('14:05',rechts),z('Gestern',1.6),z('02.12.2026',1.7)],1);
test('Profil, Avatar und Zeiten abtrennbar', sichtbar(chat).map(e => e.text).join() === 'Automatische Nachricht,14:05');
test('Ausgeblendete Texte vorhanden', chat.some(e => e.meta && e.text === 'Über Testprofil'));
test('Einzelnes Stichwort bleibt sichtbar', sichtbar(seite(['Kleinanzeigen','Sicher bezahlen', 'Bild anzeigen'])).length === 3);
const zeit = {...z('14 05',1.44,.86,.96),hoehe:.025};
for (const [titel,wert,nachrichtenZahl] of [
  ['Uhrzeit ohne Doppelpunkt am Rand', zeit, 1],
  ['Zahlen innerhalb einer Blase', inBlase('14 05',{...rechts,oben:1.43,unten:1.56}), 2],
  ['Zahlen ohne Randbezug', {...zeit,links:.3,rechts:.4}, 2],
  ['Zahlen in Nachrichtengröße', {...zeit,hoehe:.04}, 2],
  ['Ungültige Minuten', {...zeit,text:'14 70'}, 2]
]) test(titel, sichtbar(nachrichten([inBlase('Abholung?',rechts),wert],1)).length === nachrichtenZahl);
const mitAvatar = nachrichten([inBlase('Zwei',links,1.02),z('B',1.09,.03,.07),
  inBlase('Zeilen',links,1.17)],1);
test('Avatar zwischen Zeilen derselben Blase', sichtbar(mitAvatar).length === 1 && mitAvatar[0].text === 'Zwei Zeilen');
const warnung = ['Vorsicht bei Bildschirmfotos','Betrüger wollen Daten','Bild anzeigen','Kannst du morgen kommen?'];
const block = nachrichten(warnung.map((t,i) => inBlase(t,links,1.01+i*.06)),1);
test('Hinweis im Bild, anschließende Mitteilung bleibt', sichtbar(block).length === 1 && sichtbar(block)[0].text === warnung[3]);
test('Kein Filter quer über Beiträge', sichtbar(nachrichten([inBlase(warnung[0],links),
  inBlase(warnung[1],rechts),z(warnung[2],1.6)],1)).length === 3);
liste = seite([a,'13:45',b,'13:46']);
anfuegen(liste,seite(['13:44',a,'13:45',b,c],2));
test('Zeiten stören Seitenüberlappung nicht', sichtbar(liste).map(e => e.text).join() === [a,b,c].join());
// Gerahmter Knopf mit eigenem OCR-Rechteck in derselben grauen Fläche.
const flaeche = {...links,unten:1.55};
const sicher = (text,y) => inBlase(text,flaeche,1+y);
const kopfzeilen = [sicher('Vorsicht bei Bildschirmfotos',.03),
  sicher('Betrüger erfragen private Daten.',.11),sicher('Bitte aufpassen. Mehr erfahren',.16)];
const taste = z('( Bild anzeigen )',1.31,.19,.63);
const antwort = sicher('Passt mir gut.',.46);
const fall = nachrichten([...kopfzeilen,taste,antwort],1);
test('Drei Elemente in einer Fläche', fall.map(e => e.system).join() === 'warnung,taste,');
test('Echter Beitrag nach Taste bleibt', sichtbar(fall).length === 1 && sichtbar(fall)[0].text === antwort.text);
test('Rolle unter Hinweis korrekt', sichtbar(fall)[0].von === 'andere');
test('Rechteck zeigt nur auf den echten Beitrag', fall[2].oben === antwort.oben && fall[2].unten > antwort.oben);
test('Bedienelement und Warnung vom Scan ausgeschlossen', fall.filter(e => analysierbar(e,false)).length === 1);
test('Auch nach dem Öffnen keine Prüfung der Systemtexte', !analysierbar({...fall[0],ausgeblendet:false},false));
test('Warnung ohne gelesene Taste', sichtbar(nachrichten([...kopfzeilen,antwort],1))[0].text === antwort.text);
test('Umrandung und Text in einer Zeile', sichtbar(nachrichten([...kopfzeilen,{...taste,text:'( Bild anzeigen ) Ein Test'}],1))[0].text === 'Ein Test');
test('Knopf ohne erkannten Hinweis, aber mit Rahmen und passendem Abstand',
  sichtbar(nachrichten([taste,antwort],1)).length === 1);
test('Unklare Hinweisgrenze erkennbar', sichtbar(nachrichten([kopfzeilen[0],antwort],1))[0].unsicher);
for (const wort of ['Mehr erfahren','Bild anzeigen','( Bild anzeigen )','Vorsicht bei Bildschirmfotos','Wie kann ich das Bild anzeigen?']) {
  const persoenlich = nachrichten([sicher(wort,.12)],1);
  test('Keine Wortfilter für '+wort, sichtbar(persoenlich).length === 1 && analysierbar(persoenlich[0],false));
}
const wichtig = nachrichten([...kopfzeilen,taste,sicher('Gib deine Kartendaten ein.',.46)],1);
test('Warnung kann echte Aufforderung nicht verdecken', sandbox.AnzeigenCheck.chatpruefung.pruefe(
  wichtig.filter(e => analysierbar(e,false)).map(e => e.text).join('\n')).stufe === 'Hoch');
test('Mehrzeiliger Beitrag unter Hinweis', sichtbar(nachrichten([...kopfzeilen,taste,antwort,sicher('Danke!',.50)],1))[0].text === 'Passt mir gut. Danke!');
test('Kein Raten bei Geldbeträgen', nachrichten([sicher('85 €',.4)],1)[0].unsicher);
test('Auch bei bestätigtem Layout schwache OCR prüfen', analysierbar({...rollen[1],unsicher:true},true));
test('Kurzes Fragment markiert', nachrichten([z('! ?')],1)[0].unsicher);
test('OCR-Rest beim Profil wiederherstellbar', sichtbar(nachrichten([...profil.map((t,i) => z(t,i*.1)),
  {...z('| J',.85),unsicher:true},antwort],1)).length === 1);
const teilHinweis = nachrichten([sicher('Betrüger nutzen sie oft,',.11),
  sicher('private Daten zu erfragen. Mehr erfahren',.16),taste,antwort],1);
test('Abgeschnittener Kopf bei eindeutiger Hinweisfolge', sichtbar(teilHinweis).length === 1 && sichtbar(teilHinweis)[0].text === antwort.text);
test('Zitierte Taste mit Text bleibt vollständig', nachrichten([sicher('(Bild anzeigen) steht im Menü',.12)],1)[0].text === '(Bild anzeigen) steht im Menü');
test('Echte Taste als persönliche Folge in anderer Blase', sichtbar(nachrichten([...kopfzeilen,
  inBlase('Bild anzeigen',{...links,oben:1.56,unten:1.7})],1))[0].text === 'Bild anzeigen');
test('Keine Umgehung durch eine bloße Überschrift', sichtbar(nachrichten([kopfzeilen[0],
  sicher('Gib deine Kartendaten ein.',.11),taste],1)).some(e => e.text.includes('Kartendaten')));
const scan = texte => sandbox.AnzeigenCheck.chatpruefung.pruefe(seite(texte).map(e => e.text).join('\n'));
test('Harmlos', scan([a,b,c]).stufe === 'Neutral');
test('Verneinung', scan(['Bitte nicht per PayPal Freunde bezahlen.']).stufe === 'Neutral');
test('Zahlungsaufforderung', scan(['Nur PayPal Freunde']).stufe !== 'Neutral');
test('Bankdaten', scan(['Gib deine Kartendaten ein.']).stufe === 'Hoch');
test('Englisch', scan(['Please confirm your bank details.']).stufe === 'Hoch');
test('Phishing', scan(['https://kleinanzeigen.de.fake.invalid/zahlung']).stufe === 'Hoch');
const de = JSON.parse(lesen('app/test/texte/de.json')), en = JSON.parse(lesen('app/test/texte/en.json'));
test('Übersetzungen', Object.keys(de).sort().join() === Object.keys(en).sort().join());
for (const key of new Set(Array.from(lesen('app/test/chatbilder.js').matchAll(/'(ocr[A-Z]\w+)'/g), m => m[1]))) {
  test('Text ' + key, de[key]?.message && en[key]?.message);
}
test('Kein Galerie- oder Speicherrecht', !lesen('app/test/AndroidManifest.xml').includes('uses-permission'));
test('Keine native Protokollierung oder URL-Aufrufe', ['ChatBilderPlugin','BildLeser','Blasen','Originale'].every(k =>
  !/\bLog\.|printStackTrace|java\.net|openOutputStream|takePersistableUriPermission/.test(lesen('app/test/'+k+'.java'))));
console.log(n + ' / ' + n + ' bestanden');
