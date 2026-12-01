// 1.1.2: Bindestriche als Worttrenner und Abkürzungen im Titel (Meldung zu "Zelda: Breath of the
// Wild-ZELDA BOTW-Nintendo Switch 2.": vorher nur 2 Vergleichspreise, weil "BOTW" Pflicht war).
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
const suche = (titel) => S.suchwoerter(titel).join(' ');
const kern = (titel) => S.kernwoerter(titel).join(' ');

// ---------- Suchwörter ----------
const BOTW = 'Zelda: Breath of the Wild-ZELDA BOTW-Nintendo Switch 2.';
pruefe('Bindestrich als Trenner, doppeltes ZELDA und BOTW fallen weg', suche(BOTW), 'Zelda Breath Wild Nintendo Switch 2');
pruefe('Abkürzung neben dem ausgeschriebenen Namen', kern('Zelda Breath of the Wild BOTW Switch 2'), 'zelda breath wild switch 2');
pruefe('Abkürzung davor', kern('Zelda TOTK Tears of the Kingdom Switch'), 'zelda tears kingdom switch');
pruefe('Abkürzung ohne ausgeschriebenen Namen bleibt', kern('Zelda BOTW Switch 2'), 'zelda botw switch 2');
pruefe('Kein Zufall: BMW bleibt', kern('BMW Felgen Winterreifen 17 Zoll'), 'bmw felgen winterreifen 17 zoll');
pruefe('Abkürzung aus anderen Wörtern bleibt (GTA bei "Grand Theft Auto" nicht in Reihe)', kern('GTA 5 Grand Edition Auto PS4'), 'gta 5 grand edition auto ps4');

// ---------- Zusammengesetzte Namen bleiben ein Wort ----------
pruefe('Joy-Con bleibt', suche('Nintendo Switch Joy-Con Paar'), 'Nintendo Switch Joy-Con Paar');
pruefe('Wi-Fi und USB-C bleiben', suche('Wi-Fi Router USB-C'), 'Wi-Fi Router USB-C');
pruefe('Mini-PC und PS5-Pro bleiben', suche('Mini-PC PS5-Pro'), 'Mini-PC PS5-Pro');
pruefe('Kernwörter wie vorher: PS5-Controller', kern('PS5-Controller DualSense weiß'), 'ps5 controller dualsense');
pruefe('Mario-Kart getrennt, gleiche Kernwörter', kern('Mario-Kart World Switch 2'), kern('Mario Kart World Switch 2'));

// ---------- Preisvergleich ----------
const erg = (id, titel, preis) => ({ adId: String(id), titel, preis, verkaeuferId: `v${id}` });
const angebote = [
  erg(1, 'The Legend of Zelda: Breath of the Wild Switch 2 (NEU & OVP)', '51 €'),
  erg(2, 'Zelda Breath of the Wild – Nintendo Switch 2 Edition', '55 €'),
  erg(3, 'The Legend of Zelda Breath of the Wild Nintendo Switch 2 Edition', '60 €'),
  erg(4, 'The Legend of Zelda: Breath of the Wild - Switch 2', '50 €'),
  erg(5, 'Zelda Breath of the Wild Switch 2', '55 €'),
  erg(6, 'The Legend of Zelda: Breath of the Wild - [Nintendo Switch 2]', '59 €'),
  // Nicht vergleichbar: anderes Spiel, Switch 1, Zubehör, Lösungsbuch
  erg(7, 'Zelda Tears of the Kingdom Switch 2', '65 €'),
  erg(8, 'The Legend of Zelda: Breath of the Wild - Nintendo Switch', '40 €'),
  erg(9, 'Zelda Breath of the Wild Switch 2 Tasche', '20 €'),
  erg(10, 'Zelda Breath of the Wild Lösungsbuch', '25 €'),
];
const pv = S.preisVergleich({ anzeigenId: '99', titel: BOTW, beschreibung: '', verkaeufer: { id: 'x' } }, angebote);
pruefe('Meldung: jetzt 6 vergleichbare Angebote', [pv.anzahl, pv.preise.map((p) => p.adId).join()], [6, '1,2,3,4,5,6']);
pruefe('Median passt', pv.median, 5500);
const pv2 = S.preisVergleich({ anzeigenId: '99', titel: 'Zelda Breath of the Wild BOTW Switch 2', beschreibung: '', verkaeufer: { id: 'x' } }, angebote);
pruefe('mit BOTW ohne Bindestriche ebenso', pv2.anzahl, 6);
const pv3 = S.preisVergleich({ anzeigenId: '99', titel: 'Zelda TOTK Tears of the Kingdom Switch 2', beschreibung: '', verkaeufer: { id: 'x' } }, angebote);
pruefe('Fehlalarm: anderes Zelda-Spiel zählt nicht', pv3.preise.map((p) => p.adId).join(), '7');

console.log(`${n - bad} / ${n} bestanden`);
process.exitCode = bad ? 1 : 0;
