// node tools/marke.cjs – Vektorgeometrie in den Koordinaten der freigegebenen Vorlage.
// Die Wortmarke ist gezeichnet. Zum Rendern werden keine installierten Schriften benötigt.
const fs = require('node:fs');
const path = require('node:path');
const zeichne = require('./grafik-browser.cjs');
const wurzel = path.join(__dirname, '..');
const res = 'app/android/app/src/main/res/';
const farben = { icon: '#59C000', neutral: '#596674', gruen: '#10834D', gelb: '#DE9900', rot: '#CB3D36' };
const svg = (box, inhalt) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${inhalt}</svg>`;
function marke(farbe, klein = false) {
  const schild = 'M662 246 H804 Q853 246 886 294 Q901 315 901 350 V506 Q901 540 873 568 L627 816 Q565 873 499 817 L359 677 Q302 616 359 549 L598 276 Q623 246 662 246Z';
  const schnur = 'M795 362 C888 262 970 386 1066 324 C1143 275 1083 158 974 214 Q918 240 878 311';
  return `<path fill="${farbe}" d="${schild}"/>
<path d="M477 569 L575 681 L741 480" fill="none" stroke="white" stroke-width="${klein ? 83 : 59}" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="790" cy="365" r="${klein ? 67 : 56}" fill="white"/>
<circle cx="790" cy="365" r="${klein ? 36 : 26}" fill="#090909"/>
<g fill="none" stroke-linecap="round">
<path stroke="white" stroke-width="${klein ? 49 : 34}" d="${schnur}"/>
<path stroke="#090909" stroke-width="${klein ? 37 : 25}" d="${schnur}"/>
</g>`;
}
const wort = `<g fill="#070707" fill-rule="evenodd">
<path d="M0 0H82V21H53V100H29V21H0Z"/>
<path d="M80 31Q96 20 115 20Q148 20 148 53V100H126V92Q118 102 101 102Q72 102 73 77Q73 48 125 55Q124 32 89 47ZM125 69Q95 63 96 77Q96 87 111 84Q125 82 125 69Z"/>
<path d="M212 22H235V91Q235 129 193 129Q173 129 158 119L167 102Q202 119 212 98V86Q204 96 190 96C141 96 143 20 190 20Q204 20 212 31ZM195 40C172 40 172 76 195 76C219 76 219 40 195 40Z"/>
<path d="M334 16L317 33C299 12 267 21 267 50S298 89 317 67L335 82C305 121 242 101 242 50S305 -19 334 16Z"/>
<path d="M342 0H365V32C382 10 417 18 417 50V100H394V56C394 34 365 37 365 56V100H342Z"/>
<path d="M502 68H447Q456 94 485 77L496 90C469 116 423 99 423 61C423 6 510 3 502 68ZM447 53H480C477 33 450 33 447 53Z"/>
<path d="M577 34L562 48C549 32 529 43 529 61S550 89 563 73L578 87C556 116 506 101 506 61S554 6 577 34Z"/>
<path d="M584 0H607V51L633 22H661L632 53L663 100H636L616 70L607 80V100H584Z"/>
</g>`;
const zeichen = marke(farben.icon);
const logo = svg('0 0 1254 1254', zeichen + '<g transform="translate(95 876) scale(1.605 1.755)">' + wort + '</g>');
const symbol = (farbe, klein) => svg(klein ? '306 105 830 830' : '298 92 850 850', marke(farbe, klein));
const schreiben = (name, inhalt) => {
  const ziel = path.join(wurzel, name);
  fs.mkdirSync(path.dirname(ziel), { recursive: true });
  fs.writeFileSync(ziel, inhalt);
};

zeichne(async werte => {
  // Transparente PNGs aus den SVG-Pfaden mit geglätteten Kanten.
  async function png(name, quelle, b, h = b) {
    const daten = await werte(`(async () => {
      const bild = new Image();
      bild.src = 'data:image/svg+xml;base64,${Buffer.from(quelle).toString('base64')}';
      await bild.decode();
      const c = document.createElement('canvas');
      c.width = ${b}; c.height = ${h};
      c.getContext('2d').drawImage(bild,0,0,c.width,c.height);
      return c.toDataURL().split(',')[1];
    })()`);
    schreiben(name, Buffer.from(daten, 'base64'));
  }
  if (process.argv.includes('--webseite')) {
    const ziel = 'website/assets/';
    const horizontal = fs.readFileSync(path.join(wurzel, 'docs/design/tagcheck-horizontal.svg'), 'utf8').trim();
    schreiben(ziel + 'tagcheck-horizontal.svg', horizontal + '\n');
    schreiben(ziel + 'icon.svg', symbol(farben.icon, false) + '\n');
    await png(ziel + 'icon-32.png', symbol(farben.icon, true), 32);
    await png(ziel + 'apple-touch-icon.png', svg('0 0 1000 1000',
      '<rect width="100%" height="100%" fill="white"/><g transform="translate(-223 -17)">' + zeichen + '</g>'), 180);
    await png(ziel + 'og.png', svg('0 0 1200 630', `<rect width="100%" height="100%" fill="#f7faf6"/>
      <g transform="translate(158 106)">${horizontal.slice(horizontal.indexOf('>') + 1, -6)}</g>
      <g font-family="Arial, sans-serif" text-anchor="middle">
        <text x="600" y="406" font-size="54" font-weight="bold" fill="#192620">Betrugswarnung für Kleinanzeigen</text>
        <text x="600" y="480" font-size="37" fill="#276146">Kostenlos · Ohne Konto · Kein Tracking</text>
      </g>`), 1200, 630);
    fs.copyFileSync(path.join(wurzel, res, 'mipmap-xxxhdpi/ic_launcher_round.png'), path.join(wurzel, ziel, 'produkt/ic_launcher_round.png'));
    return;
  }
  schreiben('docs/design/tagcheck.svg', logo + '\n');
  schreiben('docs/design/tagcheck-horizontal.svg', svg('0 0 885 188',
    '<g transform="translate(-59 -18) scale(.22)">' + zeichen + '</g><g transform="translate(209 40)">' + wort + '</g>') + '\n');
  for (const [name, farbe] of Object.entries(farben)) {
    const basis = 'extension/icons/' + name;
    schreiben(basis + '.svg', symbol(farbe, false) + '\n');
    for (const n of [16, 32, 48, 128]) await png(basis + '-' + n + '.png', symbol(farbe, n <= 32), n);
  }
  for (const n of [48, 64, 96, 128]) await png('docs/store/icon-' + n + '.png', symbol(farben.icon, false), n);
  const icon = (anteil, hintergrund = '') => svg('0 0 1000 1000', hintergrund +
    `<g transform="translate(500 500) scale(${anteil * 1000 / 850}) translate(-723 -517)">${zeichen}</g>`);
  const weiss = '<path fill="white" d="M0 0H1000V1000H0Z"/>';
  await png('docs/playstore/icon-512.png', icon(.85, weiss), 512);
  for (const [dichte, faktor] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
    const basis = res + 'mipmap-' + dichte + '/ic_launcher';
    await png(basis + '.png', icon(.87, weiss), 48 * faktor);
    await png(basis + '_round.png', icon(.79, '<circle cx="500" cy="500" r="500" fill="white"/>'), 48 * faktor);
    // Vollständig innerhalb des sicheren Kreises mit 66 dp Durchmesser.
    await png(basis + '_foreground.png', icon(.54), 108 * faktor);
  }
  for (const [i, [w, h]] of [[480,320],[800,480],[1280,720],[1600,960],[1920,1280]].entries()) {
    for (const art of ['land', 'port', ...(i === 0 ? [''] : [])]) {
      const [b, hoehe] = art === 'port' ? [h,w] : [w,h];
      const ordner = art ? 'drawable-' + art + '-' + ['mdpi','hdpi','xhdpi','xxhdpi','xxxhdpi'][i] : 'drawable';
      const k = h * .53 / 1254;
      const start = svg(`0 0 ${b} ${hoehe}`, `<rect width="100%" height="100%" fill="white"/><g transform="translate(${b/2} ${hoehe/2}) scale(${k}) translate(-627 -627)">${logo.slice(logo.indexOf('>') + 1, -6)}</g>`);
      await png(res + ordner + '/splash.png', start, b, hoehe);
    }
  }
  console.log('Marke, Statusvarianten und Android-Grafiken erzeugt.');
}).catch(e => { console.error(e); process.exitCode = 1; });
