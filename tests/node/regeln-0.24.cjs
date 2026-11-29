// 0.24.0: lange online, Preis gesenkt, viele eigene Fotos, Preisalarm bei Abholung als Hinweis
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const EXT = `${HILFE.WURZEL}/extension/`;
const ctx = { TextEncoder, URL };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(`${EXT}core/i18n.js`, 'utf8'), ctx);
vm.runInContext(`AnzeigenCheck.i18n.setze('de', ${fs.readFileSync(`${EXT}_locales/de/messages.json`, 'utf8')});`, ctx);
for (const f of ['selectors.js', 'parser.js', 'verkaeufer.js', 'hash-text.js', 'suche.js', 'rules.js']) vm.runInContext(fs.readFileSync(`${EXT}core/${f}`, 'utf8'), ctx);
const { rules: R, suche: S } = ctx.AnzeigenCheck;
let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => {
  n++;
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  if (!ok) bad++;
  console.log(ok ? 'ok    ' : 'FEHLER', name, ok ? '' : `${JSON.stringify(ist)} soll ${JSON.stringify(soll)}`);
};
const jetzt = new Date(2026, 10, 28, 20, 0);
const zeige = (r) => `${r.vertrauen}/100 ${r.ampel}: ${[...r.gruende].map((g) => `${g.punkte > 0 ? '-' : '+'}${Math.abs(g.punkte)} ${g.id}`).join(', ')}`;
const preisPunkte = (r) => [...r.gruende].find((g) => g.id === 'preis-auffaellig')?.punkte ?? 0;

const tr = (median, anzahl = 9) => ({ imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0, suchPreis: { median, anzahl, kategorie: '25' } });
const ids = (r) => [...r.gruende].map((g) => g.id);

/* ---------- Bugaboo (Fehlalarm) ---------- */
const bugaboo = {
  anzeigenId: '3495167345', titel: 'Bugaboo Cameleon 3 Plus mit Sitzauflage und Regencover', beschreibung: 'Gebraucht, guter Zustand.',
  bilder: Array.from({ length: 11 }, (_, i) => `b${i}`), abzeichen: ['TOP Zufriedenheit', 'Freundlich', 'Zuverlässig'],
  versandMoeglich: false, nurAbholung: true, sicherBezahlen: false, preisCent: 2500, preisTyp: 'festpreis',
  preisVorherCent: 5000, eingestellt: '2026-08-26',
  verkaeufer: { id: '139445081', name: 'Julia', aktivSeit: '2024-03-10', gewerblich: false, impressum: false, anzeigenOnline: 4, bewertungen: 12 },
};
const bb = (ad = {}, v = {}, treffer = tr(25000)) => R.bewerte({ ...bugaboo, ...ad, verkaeufer: { ...bugaboo.verkaeufer, ...v } }, { jetzt, treffer });
const b1 = bb();
console.log('Bugaboo        :', zeige(b1));
pruefe('Bugaboo: grün 100', [b1.vertrauen, b1.ampel], [100, 'gruen']);
pruefe('Bugaboo: kein Preisalarm, nur Hinweis', [ids(b1).includes('preis-auffaellig'), ids(b1).includes('preis-guenstig-abholung'), preisPunkte(b1)], [false, true, 0]);
pruefe('Bugaboo: Boni', ['lange-online', 'preis-gesenkt', 'viele-eigene-fotos'].map((id) => ids(b1).includes(id)), [true, true, true]);
pruefe('Text lange online', [...b1.gruende].find((g) => g.id === 'lange-online').text, 'Anzeige seit über 30 Tagen online (seit 26.08.2026).');
pruefe('Text Preis gesenkt', [...b1.gruende].find((g) => g.id === 'preis-gesenkt').text.replace(/\u00a0/g, ' '), 'Preis wurde gesenkt (vorher 50 €).');
pruefe('Text Hinweis Abholung', [...b1.gruende].find((g) => g.id === 'preis-guenstig-abholung').text, 'Günstig, aber nur Abholung – du siehst die Ware vor dem Bezahlen.');

// Entschärfung nur bei bewährtem Konto
pruefe('Abholung, Konto < 1 Jahr: Preisalarm voll', preisPunkte(bb({}, { aktivSeit: '2026-03-01' })), 50);
pruefe('Abholung, nur 1 Abzeichen: Preisalarm voll', preisPunkte(bb({ abzeichen: ['Freundlich'] })), 50);
pruefe('"Na ja Zufriedenheit" zählt nicht', preisPunkte(bb({ abzeichen: ['Freundlich', 'Na ja Zufriedenheit'] })), 50);
pruefe('Versand möglich: Preisalarm voll', preisPunkte(bb({ nurAbholung: false, versandMoeglich: true })), 50);
pruefe('mit F&F: Preisalarm voll', preisPunkte(bb({ beschreibung: 'Zahlung nur per Freunde und Familie.' })), 50);

// Boni: Grenzen
const nurEin = (ad) => ids(bb(ad, {}, null));
pruefe('30 Tage online: kein Bonus', nurEin({ eingestellt: '2026-10-29' }).includes('lange-online'), false);
pruefe('31 Tage online: Bonus', nurEin({ eingestellt: '2026-10-28' }).includes('lange-online'), true);
pruefe('ohne Einstelldatum: kein Bonus', nurEin({ eingestellt: null }).includes('lange-online'), false);
pruefe('Preis nicht gesenkt: kein Bonus', nurEin({ preisVorherCent: null }).includes('preis-gesenkt'), false);
pruefe('4 Fotos: kein Bonus', nurEin({ bilder: ['a', 'b', 'c', 'd'] }).includes('viele-eigene-fotos'), false);
pruefe('5 Fotos: Bonus', nurEin({ bilder: ['a', 'b', 'c', 'd', 'e'] }).includes('viele-eigene-fotos'), true);
const hersteller = { imageMatches: [{ adId: '1', sameSeller: false, quelle: 'db', sellerRef: 1, photos: ['h'] }, { adId: '2', sameSeller: false, quelle: 'db', sellerRef: 2, photos: ['h'] }], textMatches: [], priceMedian: null, priceCount: 0 };
pruefe('Herstellerfoto bekannt: kein Foto-Bonus', ids(bb({}, {}, hersteller)).includes('viele-eigene-fotos'), false);
const fremd = { imageMatches: [{ adId: '3495160000', sameSeller: false, quelle: 'db', sellerRef: 1, photos: ['h'] }], textMatches: [], priceMedian: null, priceCount: 0 };
pruefe('fremdes Foto: keine Boni', ['lange-online', 'preis-gesenkt', 'viele-eigene-fotos'].some((id) => ids(bb({}, {}, fremd)).includes(id)), false);

/* ---------- iPhone-Testfall bleibt rot (junges Konto, nur Abholung) ---------- */
const iphone = {
  anzeigenId: '3584490024', titel: 'NEU & VERSIEGELT Apple iPhone 18 Pro Max 256GB Burgunder', beschreibung: 'Originalverpackt.',
  bilder: ['a', 'b', 'c', 'd', 'e', 'f'], abzeichen: [], versandMoeglich: false, nurAbholung: true, sicherBezahlen: false,
  preisCent: 100000, preisTyp: 'festpreis', eingestellt: '2026-10-01', preisVorherCent: 110000,
  verkaeufer: { id: '9', name: 'Privat', aktivSeit: '2026-11-08', gewerblich: false, impressum: false, anzeigenOnline: 1, bewertungen: 0 },
};
const ip = R.bewerte(iphone, { jetzt, treffer: tr(144900) });
console.log('iPhone Abholung:', zeige(ip));
pruefe('iPhone, nur Abholung, junges Konto: rot (35)', [ip.vertrauen, ip.ampel, preisPunkte(ip)], [35, 'rot', 20]);

console.log(`${n - bad} / ${n} bestanden`);
process.exitCode = bad ? 1 : 0;
