// „Was jetzt?“-Tipps (core/tipps.js, Erweiterung 1.5.0 / App 1.6.0)
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(`${HILFE.WURZEL}/core/tipps.js`, 'utf8'), ctx);
const T = ctx.AnzeigenCheck.tipps;
const texte = (sprache) => JSON.parse(fs.readFileSync(`${HILFE.WURZEL}/core/_locales/${sprache}/messages.json`, 'utf8'));

let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => { n++; const ok = JSON.stringify(ist) === JSON.stringify(soll); if (!ok) bad++; console.log(ok ? 'ok    ' : 'FEHLER', name, ok ? '' : `${JSON.stringify(ist)} soll ${JSON.stringify(soll)}`); };
const erg = (ampel, ...gruende) => ({ ampel, gruende: gruende.map(([id, punkte]) => ({ id, punkte })) });

pruefe('Grün: keine Tipps', T.fuer(erg('gruen', ['preis-auffaellig', 10])), []);
pruefe('ohne Ergebnis: keine Tipps', T.fuer(null), []);
pruefe('F&F', T.fuer(erg('gelb', ['freunde-familie', 20], ['deckel-freunde-familie', 0])), ['tippFreundeFamilie']);
pruefe('schwerster Grund zuerst', T.fuer(erg('rot', ['kontakt-im-text', 15], ['foto-fremder-verkaeufer', 35], ['vorkasse', 15])),
  ['tippVergleichen', 'tippChat', 'tippVorkasse']);
pruefe('höchstens 3 Tipps', T.fuer(erg('rot', ['preis-auffaellig', 50], ['foto-fremder-verkaeufer', 35], ['freunde-familie', 20],
  ['kontakt-im-text', 15], ['abhol-versand-muster', 10])).length, 3);
pruefe('keine doppelten (Preis und gehacktes Konto)', T.fuer(erg('rot', ['preis-auffaellig', 35], ['gehacktes-konto', 20])), ['tippBeweisfoto']);
pruefe('Abhol-Versand-Muster', T.fuer(erg('gelb', ['abhol-versand-muster', 10], ['abhol-versand-zeitdruck', 5])), ['tippAbholung']);
pruefe('ohne passenden Grund: allgemeiner Tipp', T.fuer(erg('gelb', ['keine-abzeichen', 10], ['ein-foto', 5])), ['tippAllgemein']);
pruefe('Entlastungen zählen nicht', T.fuer(erg('gelb', ['etablierter-verkaeufer', -10], ['ein-foto', 5])), ['tippAllgemein']);
pruefe('Gleichstand: Reihenfolge der Gründe bleibt', T.fuer(erg('rot', ['vorkasse', 15], ['kontakt-im-text', 15])), ['tippVorkasse', 'tippChat']);

// Jeder Tipp hat einen Text in beiden Sprachen
const schluessel = [...new Set([...Object.values(T.TIPPS), T.ALLGEMEIN, 'abschnittWasJetzt'])];
for (const sprache of ['de', 'en']) {
  const t = texte(sprache);
  pruefe(`alle Tipp-Texte vorhanden (${sprache})`, schluessel.filter((s) => !t[s]?.message), []);
}
// Jede Regel-ID gibt es in core/rules.js wirklich
const regeln = fs.readFileSync(`${HILFE.WURZEL}/core/rules.js`, 'utf8');
pruefe('alle Regel-IDs existieren', Object.keys(T.TIPPS).filter((id) => !regeln.includes(`'${id}'`)), []);

console.log(`\n${n - bad} / ${n} bestanden`);
process.exit(bad ? 1 : 0);
