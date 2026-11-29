// 0.21.0: Vergleichsangebote mit Anzeigedaten, nach Nähe zum Median sortiert
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const SRC = `${HILFE.WURZEL}/core/`;
const ctx = { TextEncoder, URL };
vm.createContext(ctx);
for (const f of ['selectors.js', 'parser.js', 'hash-text.js', 'suche.js']) vm.runInContext(fs.readFileSync(SRC + f, 'utf8'), ctx);
const S = ctx.AnzeigenCheck.suche;
let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => { n++; const ok = JSON.stringify(ist) === JSON.stringify(soll); if (!ok) bad++; console.log(ok ? 'ok    ' : 'FEHLER', name, ok ? '' : `${JSON.stringify(ist)} soll ${JSON.stringify(soll)}`); };
const erg = (id, titel, preis) => ({ adId: String(id), titel, preis, ort: 'Ort ' + id, link: 'https://www.kleinanzeigen.de/s-anzeige/x/' + id, vorschauUrl: 'https://img.kleinanzeigen.de/v/' + id, verkaeuferId: 'v' + id });
const pv = S.preisVergleich({ anzeigenId: '9', titel: 'Sony PS5 Digital Edition', verkaeufer: { id: 'x' } }, [
  erg(1, 'Sony PS5 Digital Edition', '300 €'), erg(2, 'Sony PS5 Digital Edition', '350 € VB'), erg(3, 'Sony PS5 Digital Edition', '400 €'),
  erg(4, 'Sony PS5 Digital Edition', '20 €'), erg(5, 'Sony PS5 Digital Edition Tasche', '30 €'),
]);
pruefe('Einzelpreise mit Anzeigedaten', pv.preise[0], { adId: '1', titel: 'Sony PS5 Digital Edition', preis: '300 €', ort: 'Ort 1', link: 'https://www.kleinanzeigen.de/s-anzeige/x/1', vorschauUrl: 'https://img.kleinanzeigen.de/v/1', cent: 30000 });
pruefe('Tasche nicht dabei', pv.preise.map((p) => p.adId).join(), '1,2,3,4');
const b = S.bereinigeAngebote([...pv.preise, { adId: '7', cent: 33000, ausDatenbank: true }]);
pruefe('Ausreißer raus, Median', [b.median, b.anzahl], [34000, 4]);
pruefe('nach Nähe zum Median', b.eintraege.map((e) => e.adId).join(), '7,2,1,3');
pruefe('leer', S.bereinigeAngebote([]), { median: null, anzahl: 0, eintraege: [] });
console.log(`${n - bad} / ${n} bestanden`);
process.exitCode = bad ? 1 : 0;
