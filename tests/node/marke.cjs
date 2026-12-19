// Nur lokale Produktionsdateien prüfen. Keine Bilder nachladen oder neu erzeugen.
const { WURZEL } = require('../hilfe.cjs');
const fs = require('node:fs');
const path = require('node:path');
const lies = name => fs.readFileSync(path.join(WURZEL, name));
const manifest = JSON.parse(lies('extension/manifest.json'));
let n = 0, fehler = 0;
function pruefe(name, ok) {
  n++;
  if (!ok) fehler++;
  console.log((ok ? 'ok     ' : 'FEHLER ') + name);
}
function png(name, b, h = b) {
  const bild = lies(name);
  return bild.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
    bild.readUInt32BE(16) === b && bild.readUInt32BE(20) === h;
}
const farben = { icon: '#59C000', neutral: '#596674', gruen: '#10834D', gelb: '#DE9900', rot: '#CB3D36' };
for (const name of ['docs/design/tagcheck.svg', 'docs/design/tagcheck-horizontal.svg',
  ...Object.keys(farben).map(f => 'extension/icons/' + f + '.svg')]) {
  const svg = lies(name).toString();
  pruefe(name + ' als reine Pfade', svg.includes('<path') && svg.includes('viewBox') &&
    !/<(?:image|script|text|foreignObject|filter)|href=|data:|gradient/i.test(svg));
}
for (const [name, farbe] of Object.entries(farben)) {
  pruefe('Farbvariante ' + name, lies('extension/icons/' + name + '.svg').includes(farbe));
}
for (const n of [16, 32, 48, 128]) {
  const pfade = Object.keys(farben).map(f => 'extension/icons/' + f + '-' + n + '.png');
  pruefe('Marke und vier verschiedene Statusbilder ' + n, pfade.every(p => png(p, n)) &&
    new Set(pfade.map(p => lies(p).toString('base64'))).size === 5);
  pruefe('Werkzeugleiste startet neutral ' + n, manifest.action.default_icon[n] === 'icons/neutral-' + n + '.png'
    && manifest.icons[n] === 'icons/icon-' + n + '.png');
}
pruefe('Nur bestehende Rechte und Ziele', manifest.permissions.join() === 'storage' &&
  manifest.host_permissions.join() === 'https://www.kleinanzeigen.de/*,https://img.kleinanzeigen.de/*' &&
  !manifest.optional_permissions && !manifest.optional_host_permissions);
const res = 'app/android/app/src/main/res/';
for (const [d, f] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  const basis = res + 'mipmap-' + d + '/ic_launcher';
  pruefe('Android ' + d, png(basis + '.png', 48 * f) && png(basis + '_round.png', 48 * f) &&
    png(basis + '_foreground.png', 108 * f));
}
for (const art of ['', '_round']) {
  const xml = lies(res + 'mipmap-anydpi-v26/ic_launcher' + art + '.xml');
  pruefe('Adaptives Symbol' + art, xml.includes('@mipmap/ic_launcher_foreground') && xml.includes('@color/ic_launcher_background'));
}
pruefe('Startgrafiken', png(res + 'drawable/splash.png', 480, 320) &&
  png(res + 'drawable-port-xxxhdpi/splash.png', 1280, 1920) && png(res + 'drawable-land-xxxhdpi/splash.png', 1920, 1280));
pruefe('Store-Symbole', png('docs/playstore/icon-512.png', 512) &&
  [48,64,96,128].every(n => png('docs/store/icon-' + n + '.png', n)));
console.log((n - fehler) + '/' + n + ' bestanden');
process.exitCode = fehler ? 1 : 0;
