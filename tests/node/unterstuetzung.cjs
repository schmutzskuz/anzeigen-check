// Der freiwillige Hinweis besteht nur aus übersetzten Links. Keine Zeitsteuerung,
// Zahlungsintegration oder Sonderbehandlung in der Anzeigenprüfung.
const fs = require('fs');
const path = require('path');
const HILFE = require('../hilfe.cjs');
const lies = (datei) => fs.readFileSync(path.join(HILFE.WURZEL, datei), 'utf8');
const ziel = 'https://ko-fi.com/tagcheck';
let n = 0;
let fehler = 0;
function pruefe(name, ok) {
  n++;
  if (!ok) fehler++;
  console.log(ok ? 'ok    ' : 'FEHLER', name);
}

for (const [datei, texte] of [
  ['app/www/index.html', ['appUnterstuetzen', 'unterstuetzen']],
  ['extension/popup/popup.html', ['popupUnterstuetzen']],
  ['extension/options/options.html', ['unterstuetzen']],
]) {
  const html = lies(datei);
  const links = html.match(/<a\b[^>]*ko-fi[^>]*>/gi) ?? [];
  pruefe(datei + ' nur vorgesehene Ko-fi-Links, keine Widgets oder Vorabrufe',
    links.length === texte.length && (html.match(/ko-fi/gi) ?? []).length === links.length &&
    texte.every(id => links.some(a => a.includes('data-i18n="' + id + '"') &&
      a.includes('href="' + ziel + '"') && !/\b(on\w+|ping|download)=/i.test(a))));
  pruefe(datei + ' keine Spenden-Dialoge', !(html.match(/<dialog\b[\s\S]*?<\/dialog>/gi) ?? [])
    .some(dialog => /ko-fi|unterstuetzen/i.test(dialog)));
}

for (const ordner of ['core', 'app/www', 'extension/src', 'extension/popup', 'extension/options']) {
  const skripte = fs.readdirSync(path.join(HILFE.WURZEL, ordner))
    .filter(name => name.endsWith('.js') && !['capacitor.js', 'fassung.js', 'neuigkeiten.js'].includes(name));
  pruefe(ordner + ' keine Spendenlogik, Erinnerungen oder Ko-fi-Aufrufe in Skripten',
    skripte.length > 0 && skripte.every(name =>
      !/ko-fi\.com|unterstuetzen|projekt-hinweis|spendenhinweis|spendenErinnerung/i.test(lies(path.join(ordner, name)))));
}

const manifest = JSON.parse(lies('extension/manifest.json'));
pruefe('Erweiterung nur mit bisherigem Speicher- und Kleinanzeigen-Zugriff',
  manifest.permissions.join() === 'storage' && manifest.host_permissions.slice().sort().join() ===
    'https://img.kleinanzeigen.de/*,https://www.kleinanzeigen.de/*' &&
  !manifest.optional_permissions?.length && !manifest.optional_host_permissions?.length);
const android = lies('app/android/app/src/main/AndroidManifest.xml');
pruefe('Android ohne zusätzliche Berechtigungen', (android.match(/<uses-permission\b/g) ?? []).length === 1 &&
  android.includes('android:name="android.permission.INTERNET"'));

for (const sprache of ['de', 'en']) {
  const kern = JSON.parse(lies('core/_locales/' + sprache + '/messages.json'));
  const app = JSON.parse(lies('app/texte/' + sprache + '.json'));
  const kostenlos = sprache === 'de' ? 'TagCheck ist kostenlos.' : 'TagCheck is free.';
  pruefe('Freiwilliger Hinweis ' + sprache, [app.appUnterstuetzen, kern.popupUnterstuetzen]
    .every(t => t.message.startsWith('☕ ' + kostenlos) && t.message.endsWith('↗')));
  pruefe('Unabhängige Beschriftung der Einstellungen ' + sprache, kern.unterstuetzen.message ===
    (sprache === 'de' ? '☕ Projekt unterstützen' : '☕ Support this project'));
  if (sprache === 'en') {
    pruefe('Grüne Stufe und Link zur Anzeige', kern.ampelGruen.message === 'Looks normal' &&
      app.appZurAnzeige.message === 'Open listing' && app.appZurAnzeigeHilfe.message.includes('the listing'));
    pruefe('Keine alten englischen Bezeichnungen in den Oberflächen', ![...Object.values(kern), ...Object.values(app)]
      .some(t => /\binconspicuous\b|\bopen ad\b/i.test(t.message)));
  }
}

console.log((n - fehler) + '/' + n + ' bestanden');
if (fehler) process.exitCode = 1;
