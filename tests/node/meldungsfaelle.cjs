// Dauerhafte Testfälle aus Rückmeldungen (tests/faelle/*.json, angelegt mit
// node tools/meldungen.mjs --testfall <nr>): Momentaufnahme mit den aktuellen Regeln nachrechnen
// und mit dem erwarteten Ergebnis vergleichen.
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const path = require('path');
const { nachrechnen } = require('../../tools/nachrechnen.cjs');

let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => { n++; if (JSON.stringify(ist) !== JSON.stringify(soll)) { bad++; console.log('FEHLER', JSON.stringify(name), 'ist', JSON.stringify(ist), 'soll', JSON.stringify(soll)); } };

const ordner = path.join(HILFE.WURZEL, 'tests', 'faelle');
const dateien = fs.existsSync(ordner) ? fs.readdirSync(ordner).filter((d) => d.endsWith('.json')).sort() : [];
if (!dateien.length) console.log('Noch keine Testfälle in tests/faelle/.');
for (const datei of dateien) {
  const fall = JSON.parse(fs.readFileSync(path.join(ordner, datei), 'utf8'));
  const r = nachrechnen({ adId: fall.adId, snapshot: fall.snapshot, updatedAt: fall.zeitpunkt, reasons: fall.gemeldet?.gruende });
  pruefe(`${datei}: Score`, r.vertrauen, fall.erwartet.vertrauen);
  pruefe(`${datei}: Ampel`, r.ampel, fall.erwartet.ampel);
  pruefe(`${datei}: Gründe`, r.gruende.map((g) => g.id).sort(), [...fall.erwartet.gruende].sort());
  pruefe(`${datei}: kein Kommentar im Testfall`, 'comment' in fall || 'kommentar' in fall, false);
}

console.log(`${n - bad} / ${n} bestanden`);
process.exitCode = bad ? 1 : 0;
