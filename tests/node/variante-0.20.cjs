// 0.20.0: Variante aus der Beschreibung (Suche, Vergleichsauswahl, Ausschlusswörter)
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const SRC = `${HILFE.WURZEL}/core/`;
const ctx = { TextEncoder, URL };
vm.createContext(ctx);
for (const f of ['selectors.js', 'parser.js', 'hash-text.js', 'suche.js']) vm.runInContext(fs.readFileSync(SRC + f, 'utf8'), ctx);
const S = ctx.AnzeigenCheck.suche;
const T = ctx.AnzeigenCheck.textHash;
let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => {
  n++;
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  if (!ok) bad++;
  console.log(ok ? 'ok    ' : 'FEHLER', name, ok ? '' : `${JSON.stringify(ist)} soll ${JSON.stringify(soll)}`);
};
const v = (titel, text) => S.varianteAusBeschreibung(titel, text);
const vt = (titel, text) => v(titel, text)?.text ?? null;

// Testfall 4
const ZT = 'Switch 2 Zelda ocarina of time';
const ZB = 'Hallo ihr lieben ich verkaufe ein Switch 2 in der Zelda Edition ocarina of time sie ist neu original verpackt und Rechnung liegt bei . Wer Interesse hat bitte schreiben';
pruefe('Zelda: Variante', vt(ZT, ZB), 'Zelda Edition');
pruefe('Zelda: Suchanfrage', S.suchwoerter(ZT, v(ZT, ZB)).join(' '), 'Switch 2 Zelda Edition');
pruefe('Zelda: ohne Beschreibung unverändert', S.suchwoerter(ZT, v(ZT, '')).join(' '), 'Switch 2 Zelda ocarina time');
const zv = v(ZT, ZB);
const g = (titel, variante = zv, eigen = ZT) => S.gleichesProdukt(eigen, titel, variante);
pruefe('Zelda: 40 Jahre Zelda Edition', g('Nintendo Switch 2 40 Jahre Zelda Edition inkl. Ocarina of Time'), true);
pruefe('Zelda: Zelda Limited Edition', g('Nintendo Switch 2 Zelda Limited Edition inklusive Ocarina - Neu'), true);
pruefe('Zelda: 40th Anniversary Edition', g('Nintendo Switch 2 The Legend of Zelda 40th Anniversary Edition'), true);
pruefe('Zelda: normales Bundle raus', g('Nintendo Switch 2 Konsole inkl. Zelda Ocarina of Time'), false);
pruefe('Zelda: Switch 1 Edition raus', g('Nintendo Switch Zelda Edition inkl. Zelda Ocarina'), false);
pruefe('Zelda: Mario Kart Edition raus', g('Nintendo Switch 2 Mario Kart Edition'), false);

// PS5 Digital
const PT = 'PS5 Konsole 825GB';
pruefe('PS5: Digital Edition aus Beschreibung', vt('Sony PS5', 'Verkaufe meine PS5 Digital Edition, kaum benutzt.'), 'PS5 Digital Edition');
pruefe('PS5: Suchanfrage', S.suchwoerter('Sony PS5', v('Sony PS5', 'Es ist die Digital Edition.')).join(' '), 'Sony PS5 Digital Edition');
const pv = v('Sony PS5', 'Es ist die Digital Edition.');
pruefe('PS5: Digital Edition passt', g('Sony PS5 Digital Edition 825GB', pv, 'Sony PS5'), true);
pruefe('PS5: PS5 Digital passt', g('Sony PS5 Digital mit 2 Controllern', pv, 'Sony PS5'), true);
pruefe('PS5: Disc-Version raus', g('Sony PS5 Disc Edition', pv, 'Sony PS5'), false);
pruefe('PS5: normale PS5 raus', g('Sony PS5 Konsole', pv, 'Sony PS5'), false);
pruefe('PS5: Pro raus', g('Sony PS5 Pro Digital', pv, 'Sony PS5'), false);

// Fehlalarme: keine Variante
pruefe('passt auch zur Pro-Version', vt('Hülle iPhone 13', 'Die Hülle passt auch zur Pro-Version.'), null);
pruefe('keine Limited Edition', vt('Switch 2 Konsole', 'Es ist keine Limited Edition, sondern die normale.'), null);
pruefe('nicht die Pro', vt('PS5 Konsole', 'Das ist nicht die PS5 Pro.'), null);
pruefe('Pro Controller dabei', vt('Switch 2 Konsole', 'Switch 2 Pro Controller ist dabei.'), null);
pruefe('mit Pro Controller', vt('Switch 2 Konsole', 'Verkaufe Switch 2 mit Pro Controller.'), null);
pruefe('für die Zelda Edition', vt('Hülle Switch 2', 'Passend für die Zelda Edition.'), null);
pruefe('Edition schon im Titel', vt('PS5 Digital Edition', 'Die Digital Edition ist top.'), null);
pruefe('nackte Edition', vt('Switch 2', 'Edition ist egal.'), null);
pruefe('iPhone Pro', vt('iPhone 13 256GB', 'Verkaufe mein iPhone 13 Pro, Akku 90 %.'), 'Pro');
pruefe('Speicher', vt('iPhone 13', 'Speicher 256 GB, Akku 90 %.'), '256 GB');
pruefe('Speicher nicht bei Titel mit Speicher', vt('iPhone 13 128GB', 'Hat 256 GB.'), null);
pruefe('Speicher nicht bei "für"', vt('Switch 2', 'Speicherkarte für 256 GB passend nicht dabei'), null);
const sv = v('iPhone 13', 'Speicher 256 GB.');
pruefe('Speicher: andere Größe raus', g('iPhone 13 128GB', sv, 'iPhone 13'), false);
pruefe('Speicher: ohne Angabe bleibt', g('Apple iPhone 13 schwarz', sv, 'iPhone 13'), true);
pruefe('Speicher: Suchanfrage unverändert', S.suchwoerter('iPhone 13', sv).join(' '), 'iPhone 13');

// Preisvergleich mit Variante
const erg = (id, titel, preis) => ({ adId: String(id), titel, preis, verkaeuferId: 'v' + id });
const ergebnisse = [
  erg(1, 'Nintendo Switch 2 40 Jahre Zelda Edition inkl. Ocarina of Time', '650 €'),
  erg(2, 'Nintendo Switch 2 Zelda Limited Edition inklusive Ocarina', '799 €'),
  erg(3, 'Nintendo Switch 2 Zelda Edition neu OVP', '620 €'),
  erg(4, 'Nintendo Switch 2 Konsole inkl. Zelda Ocarina of Time', '490 €'),
  erg(5, 'Tausche Switch 2 Zelda Edition', '600 €'),
  erg(6, 'zelda ocarina of time switch 2', '50 €'),
];
const pvgl = S.preisVergleich({ anzeigenId: '9', titel: ZT, beschreibung: ZB, verkaeufer: { id: 'x' } }, ergebnisse);
pruefe('Preisvergleich mit Variante', [pvgl.median, pvgl.anzahl, pvgl.variante, pvgl.preise.map((p) => p.adId).join()], [65000, 3, 'Zelda Edition', '1,2,3']);
const ohne = S.preisVergleich({ anzeigenId: '9', titel: ZT, beschreibung: 'neu', verkaeufer: { id: 'x' } }, ergebnisse);
pruefe('ohne Variante wie bisher', [ohne.variante, ohne.preise.map((p) => p.adId).join()], [null, '4,6']);

// Ausschlusswörter
const aus = S.ausschlussWoerter(ZT, zv);
pruefe('Ausschluss: tausch drin', aus.includes('tausch'), true);
pruefe('Ausschluss: edition nicht', aus.includes('edition'), false);
pruefe('Ausschluss: limited nicht (Edition)', aus.includes('limited'), false);
pruefe('Ausschluss: pro drin', aus.includes('pro'), true);
pruefe('Ausschluss ohne Variante: edition drin', S.ausschlussWoerter(ZT, null).includes('edition'), true);

// Wort-Hashes
pruefe('Wort-Hashes', T.wortHashes('Switch 2 Zelda-Edition, Switch!').length, 4);
pruefe('Wort-Hash Format', /^[0-9a-f]{16}$/.test(T.wortHash('zelda')), true);
pruefe('Wort-Hash gleich für Umlaute', T.wortHash('hülle') === T.wortHashes('Hülle')[0], true);

console.log(`${n - bad} / ${n} bestanden`);
process.exitCode = bad ? 1 : 0;
