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
test('Keine native Protokollierung oder URL-Aufrufe', ['ChatBilderPlugin','BildLeser'].every(k =>
  !/\bLog\.|printStackTrace|java\.net|openOutputStream|takePersistableUriPermission/.test(lesen('app/test/'+k+'.java'))));
console.log(n + ' / ' + n + ' bestanden');
