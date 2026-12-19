// Synthetische Prüfungen mit steuerbarer Uhr und Speicher wie in app/www/speicher.js.
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const lies = (pfad) => fs.readFileSync(HILFE.WURZEL + '/' + pfad, 'utf8');
const TAG = 86400000;
let jetzt = 100 * TAG;
let timer;
const ctx = vm.createContext({
  AnzeigenCheck: {},
  setTimeout(fn, ms) { timer = { fn, ms }; return timer; },
  clearTimeout(id) { if (timer === id) timer = null; },
});
for (const datei of ['core/teilen.js', 'app/www/verlauf.js']) vm.runInContext(lies(datei), ctx);
const daten = { sprache: 'en', kleinanzeigenSperre: 123, suche: 'bestehend', teilen: false };
let kaputt = false;
let gespeichert = 0;
const speicher = {
  async get(namen) {
    if (kaputt) throw new Error();
    return structuredClone(Object.fromEntries(namen.map((name) => [name, daten[name]])));
  },
  async set(werte) {
    if (kaputt) throw new Error();
    gespeichert++;
    Object.assign(daten, structuredClone(werte));
  },
  async remove(namen) {
    if (kaputt) throw new Error();
    for (const name of [].concat(namen)) delete daten[name];
  },
};
const erzeuge = () => ctx.AnzeigenCheck.verlauf.erzeuge(speicher, () => {}, () => jetzt);
const id = '10000001';
const ergebnis = {
  vertrauen: 35, ampel: 'rot', verkaeufer: 'privat', chat: 'Text', bildHash: 'Hash',
  beschreibung: 'Text', fotos: ['Bild'], url: 'https://example.org/',
  gruende: [
    { id: 'ein-foto', punkte: 5 }, { id: 'zeitdruck', punkte: 10 },
    { id: 'vorkasse', punkte: 15 }, { id: 'foto-fremder-verkaeufer', punkte: 35, text: 'Zitat' },
    { id: 'unbekannt', punkte: 99 }, { id: 'abhol-versand-zeitdruck', punkte: 10 },
  ],
};
let n = 0;
let fehler = 0;
function pruefe(name, ok) {
  n++;
  if (!ok) fehler++;
  console.log(ok ? 'ok    ' : 'FEHLER', name);
}

(async () => {
  const v = erzeuge();
  await v.lade();
  const vorher = v.beginne(id);
  pruefe('Fehlende Einstellung lässt Speicher unangetastet', !v.aktiv && !vorher && !gespeichert);
  await v.schalte(true);
  vorher?.('Alt', ergebnis);
  pruefe('Nur ausdrückliche Aktivierung, kein Nachtrag', v.aktiv && daten.verlaufAktiv && !v.liste.length);
  const anfang = jetzt;
  const merke = v.beginne(id);
  await merke('  Test   Artikel ', ergebnis);
  const soll = { id, titel: 'Test Artikel', zeit: jetzt, vertrauen: 35, ampel: 'rot',
    gruende: ['teilenFremdesFoto', 'teilenVorkasse', 'teilenZeitdruck'] };
  pruefe('Nur erlaubte Felder ohne Verkäufer, Chat, Fotos, Beschreibungen, Zitate, URL und Hashes',
    JSON.stringify(daten.anzeigenVerlauf) === JSON.stringify([soll]));
  pruefe('Drei verschiedene bekannte Gründe in Reihenfolge', v.liste[0].gruende.join() === soll.gruende.join());
  const stand = gespeichert;
  jetzt += 1234;
  await merke('Test Artikel', ergebnis);
  pruefe('Neuzeichnen schreibt nicht erneut', gespeichert === stand);
  await merke('Test Artikel', { vertrauen: 80, ampel: 'gruen', gruende: [] });
  pruefe('Teilbewertung aktualisiert denselben Zeitpunkt', v.liste.length === 1 && v.liste[0].zeit === anfang
    && v.liste[0].vertrauen === 80 && !v.liste[0].gruende.length);
  const b = v.beginne('10000002');
  const zuerst = b('B', ergebnis);
  jetzt++;
  const c = v.beginne('10000003');
  await Promise.all([zuerst, c('C', ergebnis)]);
  await b('Veraltet', ergebnis);
  pruefe('Schnelle Folge und verspätete Antwort', v.liste.map((e) => e.titel).join() === 'C,B,Test Artikel');
  jetzt++;
  await v.beginne(id)('A neu', ergebnis);
  pruefe('Erneute Prüfung nach vorne, kein Duplikat', v.liste.length === 3 && v.liste[0].zeit === jetzt
    && v.liste[0].titel === 'A neu' && v.liste[0].vertrauen === 35);
  await v.loesche(id);
  pruefe('Einzelnes Löschen', daten.anzeigenVerlauf.length === 2 && !v.liste.some((e) => e.id === id));
  const offen = v.beginne(id);
  await offen('Test', ergebnis);
  await v.loesche(id);
  await offen('Nachtrag', ergebnis);
  pruefe('Einzellöschung bleibt nach Teilbewertung wirksam', v.liste.length === 2);
  const laufend = v.beginne(id);
  await Promise.all([laufend('Test', ergebnis), v.loesche()]);
  await laufend('Spät', ergebnis);
  pruefe('Leeren gewinnt gegen laufende Prüfung und behält Aktivierung', !daten.anzeigenVerlauf && !timer && v.aktiv);
  await v.beginne('../123456')('Falsche ID', ergebnis);
  await v.beginne(id)('Kein Ergebnis', {});
  pruefe('Ungültige ID oder fehlendes Ergebnis abgewiesen', !v.liste.length);
  await v.beginne(id)('Test mail@example.org https://example.org 0123456789 ' + 'ä'.repeat(100), ergebnis);
  pruefe('Titel gekürzt und Kontaktmuster entfernt', v.liste[0].titel.length === 80 && !/@|http|0123/.test(v.liste[0].titel));
  for (let i = 0; i < 53; i++) {
    jetzt++;
    await v.beginne(String(20000000 + i))('Artikel', ergebnis);
  }
  pruefe('Nur 50 neueste Einträge im Speicher', daten.anzeigenVerlauf.length === 50 &&
    daten.anzeigenVerlauf.every((e, i) => e.id === String(20000052 - i)));
  pruefe('Langer Timer läuft in Tagesabschnitten', timer.ms === TAG);
  jetzt += 30 * TAG - 50;
  await timer.fn();
  pruefe('Eine Millisekunde vor Ablauf noch sichtbar', v.liste.length === 50 && timer.ms === 1);
  jetzt++;
  await timer.fn();
  pruefe('Genau 30 Tage nach Prüfung aus dem Speicher entfernt', daten.anzeigenVerlauf.length === 49 && timer.ms === 1);
  jetzt += TAG;
  const neu = erzeuge();
  await neu.lade();
  pruefe('Neustart räumt abgelaufene Einträge auf', neu.aktiv && !neu.liste.length && !daten.anzeigenVerlauf);
  daten.anzeigenVerlauf = [null, {}, { ...soll, zeit: jetzt + 1 }, { ...soll, zeit: jetzt, vertrauen: 101 },
    { ...soll, zeit: jetzt, ampel: 'x' }, { ...soll, zeit: jetzt - 1, titel: 'Älter' },
    { ...soll, zeit: jetzt, privat: 'Geheim', gruende: ['einFoto', 'einFoto', 'Freitext'] }];
  await neu.lade();
  pruefe('Beschädigte, doppelte und fremde Felder bereinigt', JSON.stringify(daten.anzeigenVerlauf)
    === JSON.stringify([{ ...soll, zeit: jetzt, gruende: ['einFoto'] }]));
  daten.anzeigenVerlauf = 'falscher Datentyp';
  await neu.lade();
  pruefe('Defekte Liste gelöscht', !daten.anzeigenVerlauf && !neu.fehler);
  const alt = neu.beginne(id);
  await alt('Test', ergebnis);
  kaputt = true;
  pruefe('Speicherfehler meldet keine erfolgreiche Löschung', !await neu.schalte(false) && neu.fehler && !neu.liste.length);
  pruefe('Bei Lesefehler keine neue Speicherung', !await neu.lade() && !neu.beginne(id));
  kaputt = false;
  await neu.lade();
  pruefe('Erneutes Laden nach Fehler', !neu.fehler && neu.liste.length === 1);
  const spaet = neu.beginne(id);
  await neu.schalte(false);
  pruefe('Deaktivierung löscht Verlauf und Einstellung', !daten.anzeigenVerlauf && !daten.verlaufAktiv && !neu.beginne(id));
  await neu.schalte(true);
  await spaet('Alt', ergebnis);
  pruefe('Keine Wiederherstellung nach erneuter Aktivierung', !neu.liste.length);
  daten.verlaufAktiv = 'true';
  daten.anzeigenVerlauf = [{ ...soll, zeit: jetzt }];
  await neu.lade();
  pruefe('Ungültige Einwilligung entfernt Restdaten', !neu.aktiv && !daten.anzeigenVerlauf);
  pruefe('Bestehende Einstellungen, Sperre und Cache unverändert', daten.sprache === 'en' &&
    daten.kleinanzeigenSperre === 123 && daten.suche === 'bestehend' && daten.teilen === false);
  pruefe('Verlauf ohne Netz- oder native Schnittstelle', !/\b(fetch|XMLHttpRequest|Capacitor|WebSocket|sendBeacon)\b/.test(lies('app/www/verlauf.js')));
  for (const sprache of ['de', 'en']) {
    const texte = JSON.parse(lies('app/texte/' + sprache + '.json'));
    const keys = (lies('app/www/app.js') + lies('app/www/index.html')).match(/appVerlauf\w+/g);
    pruefe('Vollständige Verlaufstexte ' + sprache, keys.length && keys.every((k) => texte[k]?.message.trim()));
  }
  console.log((n - fehler) + '/' + n + ' bestanden');
  if (fehler) process.exitCode = 1;
})().catch((e) => { console.error(e); process.exitCode = 1; });
