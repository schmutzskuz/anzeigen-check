// 1.4.0 / App 1.5.0: Schonende Abrufe bei Kleinanzeigen – nacheinander, Mindestabstand, Minutenlimit,
// höchstens 10 eigene Fotos, jedes Foto nur einmal, Sperrseiten erkennen und 30 Minuten pausieren.
// Läuft mit echter Zeit (Seitenabstand 2 s), dauert deshalb etwa 10 Sekunden.
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const SRC = `${HILFE.WURZEL}/core/`;

let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => { n++; const ok = JSON.stringify(ist) === JSON.stringify(soll); if (!ok) bad++; console.log(ok ? 'ok    ' : 'FEHLER', name, ok ? '' : `${JSON.stringify(ist)} soll ${JSON.stringify(soll)}`); };
const ja = (name, wert) => pruefe(name, Boolean(wert), true);

const ctx = { TextEncoder, URL, crypto: globalThis.crypto, setTimeout, clearTimeout, console: { log() {}, warn() {}, error: console.error } };
vm.createContext(ctx);
for (const f of ['selectors.js', 'parser.js', 'hash-text.js', 'suche.js']) vm.runInContext(fs.readFileSync(SRC + f, 'utf8'), ctx);
const AC = ctx.AnzeigenCheck;
// Plattform-Teile, die der Dienst von außen bekommt: Einstellungen und ein einfacher Bild-Hash
AC.einstellungen = {
  lade: async () => ({ backendUrl: 'https://api.example.test', teilen: true, autoSuche: true }),
  normalisiereUrl: (url) => url,
};
AC.bildHash = {
  dHashAusBlob: async (blob) => blob.hash,
  istAussagekraeftig: () => true,
  istProduktbild: async () => false,
};
vm.runInContext(fs.readFileSync(SRC + 'dienst.js', 'utf8'), ctx);
const D = AC.dienst;

/** Speicher wie chrome.storage.local (im Arbeitsspeicher). */
function neuerSpeicher(start = {}) {
  const daten = { ...start };
  return {
    daten,
    get: async (s) => (s === null ? { ...daten } : { [s]: daten[s] }),
    set: async (obj) => { Object.assign(daten, obj); },
    remove: async (liste) => { for (const s of [].concat(liste)) delete daten[s]; },
  };
}

/**
 * holen-Attrappe: protokolliert Abrufe, zählt gleichzeitige Kleinanzeigen-Abrufe.
 * antworten(url) liefert { status, daten } für Kleinanzeigen; der Server antwortet immer leer.
 */
function neuesHolen(antworten) {
  const log = [];
  let gleichzeitig = 0;
  let hoechstens = 0;
  const holen = async (url, opt = {}) => {
    if (url.startsWith('https://api.example.test/')) {
      const aktion = new URL(url).searchParams.get('action');
      const data = aktion === 'check' ? { imageMatches: [], textMatches: [], priceMedian: null, priceCount: 0 }
        : aktion === 'market' ? { market: null } : {};
      return { ok: true, status: 200, daten: { ok: true, data } };
    }
    gleichzeitig++;
    hoechstens = Math.max(hoechstens, gleichzeitig);
    log.push({ url, zeit: Date.now(), cookies: opt.cookies });
    await new Promise((f) => setTimeout(f, 20));
    gleichzeitig--;
    const { status = 200, daten } = antworten(url);
    return { ok: status >= 200 && status < 300, status, daten, url };
  };
  return { holen, log, hoechstens: () => hoechstens };
}

const bild = (i) => `https://img.kleinanzeigen.de/api/v1/prod-ads/images/aa/bild-${i}?rule=$_59.AUTO`;
const seite = (url) => `https://www.kleinanzeigen.de/${url}`;
const GROSSE_SEITE = '<html>' + 'x'.repeat(200000) + ' captcha </html>';
const fotoAntwort = (url) => (url.startsWith('https://img.') ? { daten: { hash: url.slice(-30).replace(/\D/g, '').padStart(16, '0').slice(-16) } } : { daten: GROSSE_SEITE });

const anzeige = (id, bilder) => ({
  anzeigenId: id, titel: 'Nintendo Switch 2 Konsole', beschreibung: 'Verkaufe meine Konsole, kaum genutzt.',
  bilder, preisCent: 30000, preisTyp: 'festpreis', kategorie: ['Konsolen'], kategorieId: 279, plz: '12345',
  verkaeufer: { id: '123', name: 'Tester', aktivSeit: '2020-01-01' },
});

(async () => {
  /* ---------- Sperrseiten erkennen ---------- */
  pruefe('403 = Sperre', D.istSperrseite(403, ''), true);
  pruefe('429 = Sperre', D.istSperrseite(429, null), true);
  pruefe('kleine Seite „IP-Bereich vorübergehend gesperrt“', D.istSperrseite(200, '<h1>Dein IP-Bereich ist vorübergehend gesperrt</h1>'), true);
  pruefe('kleine Seite „ungewöhnlichen Datenverkehr“', D.istSperrseite(200, 'Wir haben ungewöhnlichen Datenverkehr festgestellt'), true);
  pruefe('kleine Seite mit Captcha', D.istSperrseite(200, '<div class="captcha">Bitte bestätigen</div>'), true);
  pruefe('große echte Seite mit „Captcha“ in der Beschreibung: keine Sperre', D.istSperrseite(200, GROSSE_SEITE), false);
  pruefe('normale kleine Seite: keine Sperre', D.istSperrseite(200, '<html>Anzeige</html>'), false);
  pruefe('404: keine Sperre', D.istSperrseite(404, 'Nicht gefunden'), false);
  pruefe('Grenzen: 10 Seiten/Minute, 10 Fotos, 30 Minuten', [D.SEITEN_JE_MINUTE, D.MAX_BILDER, D.SPERRE_DAUER_MS], [10, 10, 30 * 60 * 1000]);

  /* ---------- Seiten nacheinander mit Mindestabstand ---------- */
  {
    const h = neuesHolen(fotoAntwort);
    const dienst = D.erzeuge({ speicher: neuerSpeicher(), holen: h.holen, stand: 't' });
    await Promise.all([1, 2, 3].map((i) => dienst.holeAnzeige(seite(`s-anzeige/x/${i}`))));
    const abstaende = h.log.slice(1).map((e, i) => e.zeit - h.log[i].zeit);
    pruefe('3 Seiten abgerufen', h.log.length, 3);
    ja(`Seiten mit mindestens 2 s Abstand (${abstaende.join(', ')} ms)`, abstaende.every((a) => a >= 1950));
    pruefe('nie zwei Abrufe gleichzeitig', h.hoechstens(), 1);
    pruefe('App: Anzeigenseite ohne Cookies', h.log[0].cookies, false);
  }

  /* ---------- Minutenlimit über alle Prüfungen (auch nach Neustart gemerkt) ---------- */
  {
    const jetzt = Date.now();
    // 10 Abrufe in der letzten Minute, der älteste läuft in 600 ms aus
    const protokoll = Array.from({ length: 10 }, (_, i) => jetzt - 59400 + i * 100);
    const speicher = neuerSpeicher({ kleinanzeigenAbrufe: protokoll });
    const h = neuesHolen(fotoAntwort);
    const dienst = D.erzeuge({ speicher, holen: h.holen, stand: 't' });
    const start = Date.now();
    await dienst.holeAnzeige(seite('s-anzeige/x/9'));
    ja(`11. Seite in der Minute wartet, bis wieder Platz ist (${h.log[0].zeit - start} ms)`, h.log[0].zeit - start >= 500);
    const neu = speicher.daten.kleinanzeigenAbrufe.filter((z) => Date.now() - z < 60000);
    ja('Protokoll: höchstens 10 Abrufe in der letzten Minute', neu.length <= 10);

    // Die Suche wartet nicht im Hintergrund, sondern meldet die Wartezeit (Knopf zeigt "in N s")
    const voll = neuerSpeicher({ kleinanzeigenAbrufe: Array.from({ length: 10 }, (_, i) => Date.now() - 1000 - i) });
    const h2 = neuesHolen(fotoAntwort);
    const d2 = D.erzeuge({ speicher: voll, holen: h2.holen, stand: 't' });
    const antwort = await d2.sucheEinmal(anzeige('3000000001', []), { nurGespeichert: false, automatisch: false });
    ja(`Suche bei vollem Minutenlimit: Wartezeit statt Abruf (${antwort.wartenSekunden} s)`, antwort.wartenSekunden > 0 && h2.log.length === 0);
  }

  /* ---------- Sperre: 429 bei einer Seite ---------- */
  {
    const speicher = neuerSpeicher();
    const h = neuesHolen((url) => (url.includes('s-anzeige') ? { status: 429, daten: '' } : fotoAntwort(url)));
    const dienst = D.erzeuge({ speicher, holen: h.holen, stand: 't' });
    let fehler = null;
    try { await dienst.holeAnzeige(seite('s-anzeige/x/1')); } catch (f) { fehler = f; }
    pruefe('429: Meldung „Kleinanzeigen schränkt Abrufe ein“', [fehler?.sperre, fehler?.meldung?.schluessel], [true, 'fehlerKleinanzeigenSperre']);
    ja('Uhrzeit im Hinweis', /^\d\d:\d\d$/.test(fehler?.meldung?.werte?.[0]));
    const bis = speicher.daten.kleinanzeigenSperre;
    ja('Sperre 30 Minuten gespeichert', Math.abs(bis - Date.now() - 30 * 60 * 1000) < 5000);
    ja('sperre() meldet die Pause', (await dienst.sperre())?.bis);
    const vorher = h.log.length;
    let zweiter = null;
    try { await dienst.holeAnzeige(seite('s-suchanfrage.html?keywords=x')); } catch (f) { zweiter = f; }
    pruefe('während der Sperre: kein weiterer Abruf, keine Wiederholung', [h.log.length - vorher, zweiter?.sperre], [0, true]);

    // Auch ein neuer Dienst (Service Worker neu gestartet, App neu geöffnet) hält die Sperre ein
    const h2 = neuesHolen(fotoAntwort);
    const d2 = D.erzeuge({ speicher, holen: h2.holen, stand: 't' });
    const geprueft = await d2.pruefeEinmal(anzeige('3000000002', [bild(1), bild(2)]));
    pruefe('Prüfung während der Sperre: läuft weiter, ohne Fotos zu laden', [geprueft.ok, h2.log.length, Boolean(geprueft.gesperrt)], [true, 0, true]);
    const suche = await d2.sucheEinmal(anzeige('3000000002', []), { nurGespeichert: false, automatisch: true });
    pruefe('Suche während der Sperre: Hinweis, kein Abruf', [suche.fehler?.schluessel, h2.log.length], ['fehlerKleinanzeigenSperre', 0]);
    pruefe('automatischer Versuch zählt nicht (nach der Pause erneut)', speicher.daten['autosuche:3000000002'], undefined);

    // Zurückgestellte Uhr: Eine Sperre weit in der Zukunft gilt nicht
    const uhr = neuerSpeicher({ kleinanzeigenSperre: Date.now() + 5 * 60 * 60 * 1000 });
    pruefe('Sperre mehr als 30 Minuten in der Zukunft wird ignoriert', await D.erzeuge({ speicher: uhr, holen: h2.holen, stand: 't' }).sperre(), null);
  }

  /* ---------- Sperrseite mit Status 200 bei der Suche ---------- */
  {
    const speicher = neuerSpeicher();
    const h = neuesHolen((url) => (url.includes('s-suchanfrage') ? { daten: '<html><h1>IP-Bereich vorübergehend gesperrt</h1></html>' } : fotoAntwort(url)));
    const dienst = D.erzeuge({ speicher, holen: h.holen, stand: 't' });
    const suche = await dienst.sucheEinmal(anzeige('3000000003', []), { nurGespeichert: false, automatisch: true });
    pruefe('Sperrseite (200) bei der Suche: Hinweis', suche.fehler?.schluessel, 'fehlerKleinanzeigenSperre');
    ja('Sperre gesetzt', speicher.daten.kleinanzeigenSperre > Date.now());
    pruefe('genau ein Abruf, keine Wiederholung', h.log.length, 1);
    pruefe('automatischer Merker nach Sperre entfernt', speicher.daten['autosuche:3000000003'], undefined);
  }

  /* ---------- Fotos: höchstens 10, nacheinander, jedes nur einmal ---------- */
  {
    const h = neuesHolen(fotoAntwort);
    const dienst = D.erzeuge({ speicher: neuerSpeicher(), holen: h.holen, stand: 't' });
    const bilder = Array.from({ length: 14 }, (_, i) => bild(i + 1));
    const erg = await dienst.pruefeEinmal(anzeige('3000000004', bilder));
    pruefe('Prüfung ok', erg.ok, true);
    pruefe('höchstens 10 eigene Fotos geladen', h.log.length, 10);
    pruefe('Fotos nacheinander', h.hoechstens(), 1);
    pruefe('Fotos ohne Cookies', h.log.every((e) => e.cookies === false), true);
    // Dieselben Fotos noch einmal (z. B. Rückmeldung, Produktbild): kein neuer Abruf
    await dienst.bearbeite({ typ: 'ac:melden', anzeige: { anzeigenId: '3000000005' }, meldung: { verdict: 'passt', score: 90, reasons: [], snapshot: {} }, bilder: bilder.slice(0, 3) });
    pruefe('bekannte Fotos werden nicht erneut geladen', h.log.length, 10);
  }

  /* ---------- Foto mit 429: Rest wird nicht geladen, Prüfung mit vorhandenen Fotos ---------- */
  {
    const speicher = neuerSpeicher();
    const h = neuesHolen((url) => (url.endsWith('bild-3?rule=$_59.AUTO') ? { status: 429, daten: null } : fotoAntwort(url)));
    const dienst = D.erzeuge({ speicher, holen: h.holen, stand: 't' });
    const erg = await dienst.pruefeEinmal(anzeige('3000000006', Array.from({ length: 8 }, (_, i) => bild(i + 1))));
    pruefe('nach 429 bei Foto 3 keine weiteren Fotos', h.log.length, 3);
    pruefe('Prüfung läuft weiter, mit Hinweis', [erg.ok, Boolean(erg.gesperrt), erg.fehlendeFotos], [true, true, 6]);
    pruefe('unvollständige Prüfung wird nicht gemerkt', speicher.daten['check:3000000006'], undefined);
    // 404 bei einem Foto ist keine Sperre (gelöschte Bilder)
    const s2 = neuerSpeicher();
    const h2 = neuesHolen((url) => (url.endsWith('bild-2?rule=$_59.AUTO') ? { status: 404, daten: null } : fotoAntwort(url)));
    const e2 = await D.erzeuge({ speicher: s2, holen: h2.holen, stand: 't' }).pruefeEinmal(anzeige('3000000007', [bild(1), bild(2), bild(3)]));
    pruefe('404 bei einem Foto: keine Sperre, übrige Fotos geladen', [h2.log.length, Boolean(e2.gesperrt), s2.daten.kleinanzeigenSperre], [3, false, undefined]);
  }

  /* ---------- Quelltext: keine parallelen Abrufe mehr ---------- */
  const quelle = fs.readFileSync(SRC + 'dienst.js', 'utf8');
  pruefe('kein Promise.all über Fotoabrufe', /GLEICHZEITIGE_BILDER/.test(quelle), false);
  const app = fs.readFileSync(`${HILFE.WURZEL}/app/www/app.js`, 'utf8');
  ja('App lädt die Anzeigenseite über den Dienst (gleiche Drosselung)', /dienst\.holeAnzeige\(/.test(app));

  console.log(`\n${n - bad}/${n} bestanden`);
  process.exit(bad ? 1 : 0);
})().catch((fehler) => { console.error(fehler); process.exit(1); });
