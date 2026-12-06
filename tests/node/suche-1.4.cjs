// 1.4.0: Modellnummern und technische Zusätze ("CFI-7121", "4K") nicht in Suchanfrage und Pflichtwörtern,
// "Olive" zählt als Farbe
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
const such = (titel) => S.suchwoerter(titel).join(' ');

// Modellnummern fallen weg
pruefe('PS5 Pro mit Modellnummer', such('Sony PlayStation 5 Pro CFI-7121 2TB'), 'Sony PlayStation 5 Pro 2TB');
pruefe('Modellnummer mit Buchstabe', such('PS5 Slim CFI-2016A Digital'), 'PS5 Slim Digital');
pruefe('Switch OLED HEG-001', such('Nintendo Switch OLED HEG-001 weiß'), 'Nintendo Switch OLED');
pruefe('Apple-Teilenummer', such('MacBook Air M2 MQ6T3ZD/A 256GB'), 'MacBook Air M2 256GB');
pruefe('4K und 120Hz', such('PS5 Pro 4K 120Hz Konsole'), 'PS5 Pro Konsole');
pruefe('UHD 1080p', such('Samsung 55 Zoll UHD Fernseher 1080p'), 'Samsung 55 Zoll Fernseher');

// Produktnamen mit Zahlen bleiben
pruefe('WH-1000XM5 bleibt', such('Sony WH-1000XM5 Kopfhörer'), 'Sony WH-1000XM5 Kopfhörer');
pruefe('RTX 4090 bleibt', such('MSI RTX 4090 Gaming X'), 'MSI RTX 4090 Gaming X');
pruefe('RTX-3080 bleibt', such('Gigabyte RTX-3080 Eagle'), 'Gigabyte RTX 3080 Eagle');
pruefe('i7-12700K bleibt', such('Intel i7-12700K Prozessor'), 'Intel i7-12700K Prozessor');
pruefe('Galaxy S24 bleibt', such('Samsung Galaxy S24 Ultra 512GB'), 'Samsung Galaxy S24 Ultra 512GB');
pruefe('USB-C bleibt', such('Anker USB-C Ladegerät 65W'), 'Anker USB-C Ladegerät 65W');

// Olive ist eine Farbe
pruefe('iPhone 17 Olive', such('Apple iPhone 17 Pro 256GB Olive'), 'Apple iPhone 17 Pro 256GB');
pruefe('Kernwörter ohne Olive', S.kernwoerter('iPhone 17 Pro Olive'), ['iphone', '17', 'pro']);

// Vergleich: Angebote ohne Modellnummer bzw. ohne 4K passen
pruefe('gleiches Produkt ohne Modellnummer', S.gleichesProdukt('PS5 Pro CFI-7121 2TB', 'Sony PS5 Pro 2TB Disc'), true);
pruefe('gleiches Produkt ohne 4K', S.gleichesProdukt('PS5 Pro 4K', 'PlayStation PS5 Pro'), true);
pruefe('andere Variante bleibt anders', S.gleichesProdukt('PS5 CFI-2016 Digital', 'PS5 Pro Digital'), false);
pruefe('mit Modellnummer im fremden Titel', S.gleichesProdukt('PS5 Pro', 'PS5 Pro CFI-7121'), true);
pruefe('ähnlicher Titel ohne Olive', S.titelAehnlich('Apple iPhone 17 Pro Olive 256GB', 'Apple iPhone 17 Pro 256GB'), true);

console.log(`${n - bad} / ${n} bestanden`);
process.exitCode = bad ? 1 : 0;
