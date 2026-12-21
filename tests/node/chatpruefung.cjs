// Synthetische Nachrichten, ohne Netzwerk, Plattformdienste oder echte Nutzerdaten.
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const lese = (pfad) => fs.readFileSync(HILFE.WURZEL + '/' + pfad, 'utf8');
let zugriffe = 0;
const ctx = vm.createContext({ URL });
for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'navigator', 'localStorage', 'sessionStorage',
  'indexedDB', 'chrome', 'browser', 'console', 'document', 'capacitorExports']) {
  Object.defineProperty(ctx, name, { get() { zugriffe++; throw new Error('Unerlaubter Zugriff'); } });
}
for (const datei of ['linkpruefung', 'chatpruefung']) vm.runInContext(lese('core/' + datei + '.js'), ctx);
const scan = ctx.AnzeigenCheck.chatpruefung.pruefe;
let n = 0;
let fehler = 0;
function pruefe(name, ok) {
  n++;
  if (!ok) fehler++;
  console.log(ok ? 'ok    ' : 'FEHLER', name);
}

const gruende = new Set();
function fall(name, text, stufe, ...erwartet) {
  const ergebnis = scan(text);
  const detail = ctx.AnzeigenCheck.chatpruefung.mitFundstellen(text);
  pruefe(name + ' – identische Bewertung und belegte Fundstellen',
    JSON.stringify(detail.ergebnis) === JSON.stringify(ergebnis) &&
    detail.fundstellen.every(f => ergebnis.gruende.includes(f.id)) &&
    ergebnis.gruende.every(id => detail.fundstellen.some(f => f.id === id)));
  pruefe(name, ergebnis.stufe === stufe && erwartet.every((id) => ergebnis.gruende.includes(id)));
  for (const id of ergebnis.gruende) gruende.add(id);
}

fall('Nur Leerraum', '\n \u200B\t', 'Leer');
fall('Keine Eingabe', null, 'Leer');
fall('Vorkasse als Bedingung', 'Ich akzeptiere nur Vorkasse.', 'Vorsicht', 'Vorkasse');
fall('Umgangssprache', 'Geht nur per Vorkase', 'Vorsicht', 'Vorkasse');
fall('Überweisung vorab', 'Überweise bitte im Voraus', 'Vorsicht', 'Vorkasse');
fall('Ungeschützte Zahlung', 'Bitte per PayPal Freunde und Familie!', 'Vorsicht', 'Freunde');
fall('Keine falsche Entwarnung durch Anführungszeichen', 'Zahl per PayPal „Freunde“', 'Vorsicht', 'Freunde');
fall('Satzübergreifende Kombination', 'Schreib mir auf WhatsApp. Nur PayPal F&F.', 'Hoch', 'Freunde', 'Kontakt');
fall('Zahlungsdruck', 'Überweise sofort, sonst ist es weg!', 'Vorsicht', 'Druck');
fall('Druck und Vorkasse', 'Du musst jetzt vorab zahlen.', 'Hoch', 'Druck', 'Vorkasse');
fall('Unicode und unsichtbare Zeichen', '📦 Bitte jetzt per Ｐａｙ\u200bＰａｌ F＆F zahlen.', 'Hoch', 'Freunde', 'Druck');
fall('Mehrfache Nennung zählt einmal', 'Nur Vorkasse. Bitte nur Vorkasse!', 'Vorsicht', 'Vorkasse');
fall('Falsche Paketfreigabe', 'Das Paket hängt fest. Du musst eine Gebühr bezahlen.', 'Hoch', 'Kurier');
fall('Abholer', 'Ein Kurier holt es ab. Die Versicherung musst du auslegen.', 'Hoch', 'Kurier');
fall('Versanddienst', 'DHL kommt morgen, du musst vorab die Abholgebühr zahlen.', 'Hoch', 'Kurier');
fall('Gebühr zur Auszahlung', 'Um dein Geld zu erhalten, musst du zuerst eine Gebühr bezahlen.', 'Hoch', 'Freigabe');
fall('Überzahlung', 'Ich habe zu viel überwiesen. Bitte schick mir die Differenz zurück.', 'Hoch', 'Rueckzahlung');
fall('Angeblicher Beleg', 'Hier ein Screenshot der Zahlung. Bitte verschicke die Ware.', 'Vorsicht', 'Beleg');
fall('Angeblicher Zahlungseingang', 'Ich habe bezahlt! Schick das Paket sofort.', 'Vorsicht', 'Beleg');
fall('Bankdaten', 'Bestätige jetzt deine Bankdaten.', 'Hoch', 'Daten');
fall('Kartendaten', 'Gib deine Kreditkartendaten hier ein', 'Hoch', 'Daten');
fall('Prüfnummer', 'Schick mir die CVV.', 'Hoch', 'Daten');
fall('Phishing über Markenwort', 'https://dhl.de.auszahlung.invalid', 'Hoch', 'Phishing');
fall('Hermes', 'https://myhermes.de.abholung.invalid', 'Hoch', 'Phishing');
fall('Täuschung mit @', 'https://paypal.de@www.dhl.de/', 'Hoch', 'Phishing');
fall('Fremder Zahlungslink', 'Zahlung hier bestätigen: https://fremd.invalid/', 'Hoch', 'Zahlungslink');
fall('Kurzlink', 'Hier https://bit.ly/beispiel', 'Vorsicht', 'Kurzlink');
fall('Negation betrifft nur erste Aussage', 'Keine Vorkasse. Aber bitte per PayPal Freunde.', 'Vorsicht', 'Freunde');
fall('Lange Nachricht', 'Hallo '.repeat(7000) + 'Bitte nur Vorkasse', 'Vorsicht', 'Vorkasse');
fall('Später Link', 'https://example.org/test '.repeat(1100) + 'https://paypal.spoof.invalid', 'Hoch', 'Phishing');
fall('Langer Pfad', 'https://paypal.spoof.invalid/' + 'a'.repeat(25000), 'Hoch', 'Phishing');
fall('Ein langes Wort', 'x'.repeat(90000) + ' Bitte verifiziere deine Kontodaten.', 'Hoch', 'Daten');
fall('HTML wird nicht interpretiert', '<script>alert(1)</script><b>Bitte nur Vorkasse</b>', 'Vorsicht', 'Vorkasse');
fall('Englische Nachricht', 'Please pay now via PayPal Friends and Family.', 'Hoch', 'Druck', 'Freunde');
fall('Englische Überzahlung', 'I overpaid. Please refund the difference.', 'Hoch', 'Rueckzahlung');

fall('Abholung mit Betrag', 'Ich schicke einen Kurier. Du musst 25 Euro dafür bezahlen.', 'Hoch', 'Kurier');
fall('Abholung trotz verneintem Kommen', 'Ich kann nicht kommen, ich schicke einen Kurier. Bitte Versicherung vorstrecken.', 'Hoch', 'Kurier');
fall('Überzahlung mit Mehrbetrag', 'Ich habe 100 Euro mehr überwiesen. Schick mir die Differenz zurück.', 'Hoch', 'Rueckzahlung');
fall('Überzahlung mit Rücksendewunsch', 'Ich habe zu viel bezahlt. Kannst du mir das zurückschicken?', 'Hoch', 'Rueckzahlung');
fall('Vorgetäuschter Zahlungseingang', 'Zahlung erfolgt. Bitte die Ware versenden.', 'Vorsicht', 'Beleg');
fall('Zahlungsbestätigung', 'Hier die Zahlungsbestätigung. Bitte Paket losschicken.', 'Vorsicht', 'Beleg');
fall('Kreditkartennummer', 'Kannst du mir deine Kreditkartennummer senden?', 'Hoch', 'Daten');
fall('Wechsel zur E-Mail', 'Bitte schick mir deine E-Mail für die Bezahlung.', 'Vorsicht', 'Kontakt');
fall('Getrennte Verneinung', 'Zahl per PayPal Freunde, nicht über die Plattform.', 'Vorsicht', 'Freunde');
fall('Verneinung ohne Linkbezug', 'Ich kann nicht kommen, hier https://myhermes.fake.invalid', 'Hoch', 'Phishing');
const zahlungen = [
  ['Nachsatz verneint PayPal','Nur Banküberweisung, kein PayPal.', 'Vorsicht','Bank'],
  ['Begründung zur Überweisung','Ich akzeptiere nur Überweisung, da ich kein PayPal habe.', 'Vorsicht','Bank'],
  ['Zahlungswunsch vor Versand','Bitte per Überweisung.\nVersand ist möglich.', 'Vorsicht','Bank'],
  ['Aktive Ablehnung','Ich akzeptiere Sicher bezahlen nicht.', 'Vorsicht','Schutz'],
  ['Kein Angebot mit Schutz','Ich biete keinen Käuferschutz an.', 'Vorsicht','Schutz'],
  ['Doppelte Verneinung','Ich akzeptiere keine Zahlung ohne Käuferschutz.', 'Neutral'],
  ['Nur mit Schutz','Versand ohne Käuferschutz akzeptiere ich nicht.', 'Neutral'],
  ['Weitere Möglichkeit','Ich akzeptiere nur Überweisung, PayPal geht auch.', 'Neutral'],
  ['Zahlende Person','Ich kann nur per Banküberweisung zahlen, kein PayPal.', 'Neutral'],
  ['Versand mit Bedingung','Versand nur gegen Banküberweisung.', 'Vorsicht','Bank'],
  ['Exklusiv mit Nachsatz','Ich akzeptiere ausschließlich Banküberweisung, andere Zahlungsarten kommen nicht infrage.', 'Vorsicht','Bank'],
  ['Überweisung vor Versand','Für den Versand musst du per Banküberweisung im Voraus zahlen.', 'Vorsicht','Vorkasse'],
  ['Auf zwei Beiträge verteilt','Versand ist machbar.\nBitte per Überweisung.', 'Vorsicht','Bank'],
  ['Alternative ausdrücklich abgelehnt','Ich lehne Sicher bezahlen ab.', 'Vorsicht','Schutz'],
  ['Käuferschutz ausgeschlossen','Käuferschutz ist ausgeschlossen.', 'Vorsicht','Schutz'],
  ['Ohne Schutz bei Versand','Bei Versand kein Käuferschutz.', 'Vorsicht','Schutz'],
  ['Versand und Bank ohne Schutz','Versand nur per Überweisung ohne Käuferschutz.', 'Vorsicht','Bank'],
  ['Druck und Bank','Nur Überweisung. Überweise sofort!', 'Hoch','Druck','Bank'],
  ['Angeblicher Beleg mit Versand','Zahlungsbestätigung folgt. Schicke das Paket.', 'Vorsicht','Beleg'],
  ['Bank und Phishing','Nur Banküberweisung. https://paypal.fake.invalid', 'Hoch','Phishing','Bank'],
  ['PayPal ohne Schutz','Bitte per PayPal Freunde ohne Käuferschutz.', 'Vorsicht','Freunde'],
  ['Explizite Verneinung','Ich werde per Überweisung nicht bezahlen.', 'Neutral'],
  ['Überweisung abgelehnt','Per Überweisung zahle ich aber nicht. Meine IBAN bleibt privat.', 'Neutral'],
  ['Keine Zahlungsforderung','Ich habe kein PayPal.', 'Neutral'],
  ['Schutz angeboten','Ich akzeptiere Sicher bezahlen und PayPal Waren und Dienstleistungen.', 'Neutral'],
  ['Gleichwertige Alternative','Versand gegen Überweisung oder mit Käuferschutz.', 'Neutral'],
  ['Verneinte Einschränkung','Ich akzeptiere nicht nur Banküberweisung.', 'Neutral'],
  ['Ablehnung verneint','Ich lehne Käuferschutz nicht ab.', 'Neutral'],
  ['Warnung','Bitte niemals ohne Käuferschutz überweisen.', 'Neutral'],
  ['Käufer lehnt ohne Schutz ab','Ich zahle nicht ohne Käuferschutz.', 'Neutral'],
  ['Plattform nicht eingerichtet','Sicher bezahlen ist nicht eingerichtet.', 'Neutral'],
  ['Unklare Antwort','Das habe ich nicht eingerichtet.', 'Neutral'],
  ['Nur Plattformereignis','Anfrage abgelehnt. Dein Preisvorschlag wurde abgelehnt.', 'Neutral'],
  ['Abholung vor Ort','Nur Abholung, Barzahlung bei Übergabe.', 'Neutral'],
  ['Nach Erhalt','Nur Banküberweisung nach Erhalt.', 'Neutral'],
  ['Frage','Akzeptierst du nur Banküberweisung?', 'Neutral'],
  ['Keine Forderung des Zahlenden','Ich kann nur per Überweisung zahlen.', 'Neutral'],
  ['Zitat','Der Verkäufer schrieb: „Nur Banküberweisung.“', 'Neutral'],
  ['Indirekte Rede','Sie meinte: Nur Überweisung.', 'Neutral'],
  ['Wörtliches Zitat','„Nur Überweisung“', 'Neutral'],
  ['Schutzbedingung','Kein Kauf ohne Käuferschutz.', 'Neutral'],
  ['Nicht ausgeschlossen','Käuferschutz ist nicht ausgeschlossen.', 'Neutral'],
  ['Nachfrage mit Schutz','Bei Versand bitte Überweisung mit Käuferschutz.', 'Neutral']
];
for (const [name,text,stufe,...ids] of zahlungen) {
  const erg = scan(text);
  pruefe(name, erg.stufe === stufe && erg.gruende.length===ids.length && ids.every(id=>erg.gruende.includes(id)));
  for (const id of erg.gruende) gruende.add(id);
}
pruefe('Fehlende Einrichtung gibt Klärungshinweis',scan('Sicher bezahlen ist nicht eingerichtet.').hinweise?.includes('ZahlungOffen'));
pruefe('Vorschlag mit knapper Antwort',scan('Wir können die Kauffunktion nutzen.\nHabe ich nicht eingerichtet.').hinweise?.includes('ZahlungOffen'));
pruefe('Keine Behauptung aus isolierter Antwort',!scan('Das ist nicht eingerichtet.').hinweise);
pruefe('Unklare Sprecher verbinden keine Bedingungen',scan('Versand möglich.\nBitte per Überweisung.',[{von:'offen'},{von:'offen'}]).stufe==='Neutral');
pruefe('Verschiedene Rollen verbinden keine Bedingungen',scan('Versand möglich.\nBitte per Überweisung.',[{von:'ich'},{von:'andere'}]).stufe==='Neutral');
pruefe('Ungewisser OCR-Text wird geprüft',scan('Nur Überweisung.',[{von:'ich',unsicher:true}]).hinweise?.includes('Zuordnung') && scan('Nur Überweisung.',[{von:'ich',unsicher:true}]).stufe==='Vorsicht');
pruefe('Kein Rot durch doppelte Bedingung',scan('Nur Banküberweisung. Versand nur gegen Vorkasse. Kein Käuferschutz.').gruende.length===1);

const titel = ctx.AnzeigenCheck.chatpruefung.ergebnisTitel;
const offen = 'Die Kauffunktion ist nicht eingerichtet.';
const klaeren = scan('Kein PayPal.\nKönnen wir die Kauffunktion nutzen?\nHab ich nicht eingerichtet.\nPer Überweisung werde ich aber nicht zahlen.');
pruefe('Klärung ohne Risikopunkte', titel(klaeren)==='chatKlaeren' && klaeren.stufe==='Neutral' && !klaeren.gruende.length);
for (const s of ['Habe kein PayPal.', 'Am Dienstag passt es.', 'Ich werde nicht per Überweisung zahlen.',
  'Der Preisvorschlag wurde abgelehnt.', 'Ich akzeptiere Käuferschutz.']) {
  pruefe('Ohne Zahlungsproblem keine Klärung: '+s, titel(scan(s))==='chatNeutral');
}
const zusage = offen+'\nIch akzeptiere Käuferschutz.';
pruefe('Spätere Zustimmung', titel(scan(zusage))==='chatNeutral');
pruefe('Geklärte Abholung', titel(scan(offen+'\nBarzahlung bei Abholung ist vereinbart.'))==='chatNeutral');
for (const s of ['Ich akzeptiere Käuferschutz?', '„Ich akzeptiere Käuferschutz.“', 'Ich akzeptiere Käuferschutz nicht.']) {
  pruefe('Keine Zusage: '+s, titel(scan(offen+'\n'+s))!=='chatNeutral');
}
for (const rolle of [{von:'ich'},{von:'offen'},{von:'andere',unsicher:true}]) {
  pruefe('Nur klare Zusage des Gegenübers', titel(scan(zusage,[{von:'andere'},rolle]))==='chatKlaeren');
}
pruefe('Klare Antwort des Gegenübers', titel(scan(zusage,[{von:'andere'},{von:'andere'}]))==='chatNeutral');
const forderung = scan(offen+'\nIch akzeptiere nur Banküberweisung.\nIch akzeptiere Käuferschutz.');
pruefe('Bankforderung bleibt Warnung', titel(forderung)==='chatVorsicht' && forderung.gruende.includes('Bank'));
pruefe('Linkwarnung vorrangig', titel(scan(offen+'\nhttps://paypal.fake.invalid'))==='chatHoch');

const harmlos = [
  'Öffne niemals https://myhermes.fake.invalid', 'Klick nicht auf https://dhl.fake.invalid',
  'Ich zahle die Versicherung beim Kurier selbst.',
  '„Überweise sofort. Gib deine Kartendaten ein.“', 'Das war ein Betrug: Bitte nur Vorkasse!',
  'Vorsicht: "Bitte per Paypal Freunde bezahlen"', 'Hallo! „Zahl sofort per PayPal Freunde“',
  'Zahlung erhalten. Ich verschicke sofort.', 'Versand per DHL kostet 5€, kannst du das bezahlen?',
  'Morgen um drei? Passt!', 'Barzahlung bei Abholung.', 'Ich überweise sofort nach Abholung.',
  'Bitte per PayPal Waren und Dienstleistungen bezahlen.', 'Ist PayPal Freunde sicher?',
  'Geschenk für Freunde und Familie', 'Nur Freunde und Familie sind eingeladen.',
  'Wie viel kostet der Versand mit DHL?', 'Hermes holt das Paket ab.', 'Ein Kurier kommt morgen um 10 Uhr.',
  'Ich zahle die Versandkosten für DHL.', 'Du zahlst das Porto. Versand mit DHL.',
  'Hier die Sendung https://www.dhl.de/de/privatkunden/', 'Sendungsstatus https://www.myhermes.de/',
  'Zahlung ist eingegangen. Danke!', 'Ich habe bezahlt.', 'Ich schicke dir einen Screenshot vom Artikel.',
  'Gib mir bitte deine IBAN für die Überweisung.', 'Bar oder Überweisung?', 'PayPal ist okay.',
  'Schreib mir bei WhatsApp wegen der Abholung.', 'Keine Vorkasse!', 'Bitte nicht per PayPal Freunde zahlen.',
  'PayPal F&F ist nicht möglich', 'Überweise niemals vorab.', 'Gib deine Bankdaten nicht ein.',
  'Warnung vor Betrug: Bitte sofort zahlen.', 'Vorsicht vor https://dhl.betrug.invalid',
  'Er schrieb: „Überweise sofort per PayPal Freunde!“', '„Gib deine PIN ein“', '> Bitte sofort per Vorkasse zahlen',
  'Keine Zahlung nötig. Ich hole es ab.', 'Never enter card details.', 'Do not pay via PayPal Friends and Family.',
  'Der Kurier kommt. Schönen Abend! Die Gebühr zahlen wir später.', '<img src=x onerror=alert(1)>',
];
harmlos.forEach((text, i) => fall('Unauffällig ' + (i + 1), text, 'Neutral'));

function verlauf(...liste) {
  const regel = ctx.AnzeigenCheck.chatpruefung;
  const rollen = regel.kontext(liste, e => e.von !== 'ich');
  const text = liste.map(e => e.von === 'ich' ? '>' : e.text).join('\n');
  const { ergebnis, fundstellen } = regel.mitFundstellen(text, rollen);
  pruefe('Detailansicht und Android bewerten denselben Verlauf gleich',
    JSON.stringify(ergebnis) === JSON.stringify(scan(text, rollen)));
  return fundstellen;
}
const eingang = text => ({ von:'andere', text });
const selbst = { von:'ich', text:'Bitte nicht per PayPal Freunde zahlen.' };
const paar = verlauf(eingang('Ein Kurier holt es ab.'), eingang('Die Versicherung musst du auslegen.'), eingang('Danke!'));
pruefe('Kurier nur als Paar, keine Markierung der Folgeantwort',
  paar.length === 1 && paar[0].id === 'Kurier' && paar[0].von === 0 && paar[0].bis === 1 && paar[0].stark);
const einzeln = verlauf(selbst, eingang('Hallo!\nBitte nur PayPal Freunde.'), eingang('Danke!'), selbst);
pruefe('Mehrzeilige Nachricht einmal, keine eigenen oder benachbarten Treffer',
  einzeln.length === 1 && einzeln[0].von === 1 && einzeln[0].bis === 1 && einzeln[0].id === 'Freunde');
pruefe('Keine Verbindung über eigene Antwort hinweg', !verlauf(
  eingang('Ein Kurier holt es ab.'), selbst, eingang('Die Versicherung musst du auslegen.')).length);
for (const zusatz of [{ von:'offen' }, { textUnsicher:true }, { doppelt:true }]) {
  pruefe('Keine Markierung unsicherer OCR-Beiträge', !verlauf({ ...eingang('Nur Vorkasse!'), ...zusatz }).length);
}
pruefe('Keine Markierung für Zitat oder Warnung', !verlauf(
  eingang('„Überweise sofort per PayPal Freunde!“'), selbst, eingang('Keine Vorkasse!')).length);

for (const sprache of ['de', 'en']) {
  const texte = JSON.parse(lese('core/_locales/' + sprache + '/messages.json'));
  pruefe('Alle Risikostufen und Gründe übersetzt ' + sprache,
    ['Leer', 'Neutral', 'Vorsicht', 'Hoch', 'Grenzen', 'Klaeren', 'Beta', 'ZahlungOffen', ...gruende].every((id) => texte['chat' + id]?.message));
}
pruefe('Keine Originaldaten im Ergebnis', JSON.stringify(scan('Individuell https://dhl.test.invalid/eindeutig')) ===
  JSON.stringify({ stufe: 'Hoch', gruende: ['Phishing'] }));
pruefe('Kein Netz, Speicher, DOM, Logging oder Browserzugriff', zugriffe === 0);
pruefe('Capacitor gibt keine geteilten Texte im Debug-Protokoll aus', JSON.parse(lese('app/capacitor.config.json')).android.loggingBehavior === 'none');
const plugin = lese('app/android/app/src/main/java/info/tagcheck/app/TagCheckPlugin.java');
pruefe('Android-Übergabe ohne alte Kürzung, verbraucht Text', !plugin.includes('substring(0, 2000)') && plugin.includes('removeExtra(Intent.EXTRA_TEXT)'));
console.log((n - fehler) + '/' + n + ' bestanden');
process.exitCode = fehler ? 1 : 0;
