// Ergebnisfreigabe ohne Originaldaten. Ausschließlich synthetische Eingaben.
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const lies = (pfad) => fs.readFileSync(HILFE.WURZEL + '/' + pfad, 'utf8');
const ctx = vm.createContext({ TextEncoder, URL });
for (const datei of ['i18n', 'selectors', 'parser', 'hash-image', 'hash-text', 'suche', 'verkaeufer',
  'rules', 'linkpruefung', 'chatpruefung', 'teilen']) {
  vm.runInContext(lies('core/' + datei + '.js'), ctx);
}
const { i18n, rules, teilen, chatpruefung } = ctx.AnzeigenCheck;
let n = 0;
let fehler = 0;
function pruefe(name, ok) {
  n++;
  if (!ok) fehler++;
  console.log(ok ? 'ok    ' : 'FEHLER', name);
}

const privat = 'Testmarker <img src=x onerror=alert(1)> person@example.invalid 0123456789 0000aaaabbbbcccc';
const liste = (text) => text.split('\n').filter((zeile) => zeile.startsWith('• '));
const sicher = (text) => !/Testmarker|img|onerror|@|example|0123456789|aaaabbbb|[<>]|https?:\/\/(?!tagcheck\.info\/)/i.test(text);
const grund = (id, punkte) => ({ id, punkte, text: privat, anzeigen: [privat], hash: privat });
const belastungen = [
  grund('ein-foto', 5), grund('textbaustein', 15), grund('unbekannt', 99),
  grund('foto-fremder-verkaeufer', 35), grund('text-fremder-verkaeufer', 25),
  grund('foto-fremder-verkaeufer', 35), grund('allgemeiner-name', 0),
];
const ergebnis = { vertrauen: 15, ampel: 'rot', ampelText: privat, gruende: belastungen, titel: privat, id: privat, sellerHash: privat };
const original = JSON.stringify(ergebnis);
const regelIds = new Set([...lies('core/rules.js').matchAll(/(?:regel|signal)\('([\w-]+)'/g)].map((m) => m[1]));
regelIds.add('foto-gleicher-verkaeufer');
regelIds.add('text-gleicher-verkaeufer');

for (const sprache of ['de', 'en']) {
  const de = sprache === 'de';
  const texte = JSON.parse(lies('core/_locales/' + sprache + '/messages.json'));
  i18n.setze(sprache, texte);
  const score = de ? 'Vertrauens-Score' : 'Trust score';
  const hinweis = de ? 'kein Betrugsnachweis' : 'not proof of fraud';
  const erwartet = de ? ['Unauffällig', 'Vorsicht', 'Hohes Risiko'] : ['Looks normal', 'Caution', 'High risk'];
  const bewerte = (ad) => rules.bewerte({ titel: 'Testmarker', ...ad }, { jetzt: new Date(2026, 11, 19) });
  const faelle = [
    bewerte({ verkaeufer: { gewerblich: true, impressum: true } }),
    bewerte({ beschreibung: 'Zahlung nur per PayPal Freunde und Familie.' }),
    bewerte({ beschreibung: 'Nur Vorkasse, PayPal Freunde und Familie, Kontakt per WhatsApp.',
      bilder: ['test'], abzeichen: [], verkaeufer: { aktivSeit: '2026-12-17' } }),
  ];
  for (const [i, fall] of faelle.entries()) {
    const text = teilen.anzeige(fall);
    pruefe(sprache + ' echte Bewertung ' + erwartet[i], text.startsWith('TagCheck – ' + score + ' ' + fall.vertrauen + '/100 · ' + erwartet[i]));
    pruefe(sprache + ' nur bis zu drei echte Gründe ' + i, liste(text).length >= 1 && liste(text).length <= 3 && sicher(text));
    pruefe(sprache + ' Hinweis und Link ' + i, text.includes(hinweis) && text.split('https://tagcheck.info/').length === 2);
  }
  const text = teilen.anzeige(ergebnis);
  pruefe(sprache + ' größte Risiken zuerst, keine Duplikate', liste(text).join('|') ===
    ['teilenFremdesFoto', 'teilenFremderText', 'teilenTextbaustein'].map((id) => '• ' + i18n.t(id)).join('|'));
  pruefe(sprache + ' keine Rohdaten, HTML, IDs oder Hashes', sicher(text));
  pruefe(sprache + ' keine Mutation der Bewertung', JSON.stringify(ergebnis) === original);
  pruefe(sprache + ' vollständige Freigabeliste für bisherige Regeln', regelIds.size > 40 && [...regelIds].every((id) => {
    const [zeile] = liste(teilen.anzeige({ ...ergebnis, gruende: [grund(id, 1)] }));
    return zeile && sicher(zeile) && !zeile.includes('$') && Object.values(texte).some((t) => '• ' + t.message === zeile);
  }));
  pruefe(sprache + ' keine erfundenen Gründe', liste(teilen.anzeige({ ...ergebnis, gruende: [] })).length === 0);
  pruefe(sprache + ' unbekannte Regeln bleiben privat', !liste(teilen.anzeige({ ...ergebnis, gruende: [grund(privat, 50), grund('__proto__', 2)] })).length);
  pruefe(sprache + ' Score null bleibt null', teilen.anzeige({ ...ergebnis, vertrauen: 0 }).includes(' 0/100'));
  pruefe(sprache + ' ungültige Daten werden abgelehnt', [null, {}, { ...ergebnis, vertrauen: privat }, { ...ergebnis, vertrauen: 101 }, { ...ergebnis, ampel: privat }].every((x) => teilen.anzeige(x) === ''));

  const scan = chatpruefung.pruefe(privat + ' Bitte sofort per PayPal Freunde bezahlen. Gib deine Kartendaten ein. https://dhl.fake.invalid');
  const chat = teilen.chat(scan);
  pruefe(sprache + ' Chat ohne Score und ohne Originalinhalt', sicher(chat) && !/Score|100|fake|Kartendaten ein/i.test(chat));
  pruefe(sprache + ' Chat mit Risikostufe, Link und Hinweis', chat.includes(i18n.t('chatHoch')) && chat.includes(hinweis) && chat.includes('https://tagcheck.info/'));
  pruefe(sprache + ' drei Warnungen, kritische zuerst', scan.gruende.length > 3 && liste(chat).length === 3 && liste(chat)[0] === '• ' + i18n.t('teilenChatPhishing'));
  const offen = teilen.chat(chatpruefung.pruefe('Sicher bezahlen ist nicht eingerichtet. ' + privat));
  pruefe(sprache + ' Klärung ohne Chatdaten oder Entwarnung', sicher(offen) && offen.includes(i18n.t('chatKlaeren')) && !offen.includes(i18n.t('chatNeutral')));
  const neutral = teilen.chat(chatpruefung.pruefe('Abholung morgen um 12 Uhr.'));
  pruefe(sprache + ' unauffälliger Chat ohne Gründe', neutral.includes(i18n.t('chatNeutral')) && !liste(neutral).length);
  pruefe(sprache + ' leerer oder ungültiger Chat nicht teilbar', !teilen.chat(chatpruefung.pruefe('')) && !teilen.chat({ stufe: privat, gruende: [] }));
  pruefe(sprache + ' unbekanntes Signal bleibt privat', sicher(teilen.chat({ stufe: 'Vorsicht', gruende: [privat, '__proto__'] })));
}

const manifest = JSON.parse(lies('extension/manifest.json'));
pruefe('Browser ohne neue Berechtigungen', manifest.permissions.join() === 'storage' && !manifest.optional_permissions);
const android = lies('app/android/app/src/main/AndroidManifest.xml');
pruefe('Android ohne neue Berechtigungen', [...android.matchAll(/<uses-permission\b[^>]*android:name="([^"]+)"/g)].map((m) => m[1]).join() === 'android.permission.INTERNET');
const plugin = lies('app/android/app/src/main/java/info/tagcheck/app/TagCheckPlugin.java');
const methode = plugin.split('public void teileErgebnis(')[1].split('@PluginMethod')[0];
pruefe('Android-Auswahl sendet nur Text und schließt TagCheck aus',
  ['Intent.ACTION_SEND', 'text/plain', 'Intent.EXTRA_TEXT', 'Intent.createChooser', 'Intent.EXTRA_EXCLUDE_COMPONENTS'].every((s) => methode.includes(s))
  && !/EXTRA_STREAM|EXTRA_HTML_TEXT|setPackage|Log\./.test(methode));
console.log((n - fehler) + '/' + n + ' bestanden');
process.exitCode = fehler ? 1 : 0;
