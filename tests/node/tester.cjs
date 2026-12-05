// Werkzeug tools/tester.mjs: Liste, kommagetrennte Ausgabe, Löschen (ohne Netz, mit nachgebildetem fetch)
const HILFE = require('../hilfe.cjs');
const path = require('path');
const { pathToFileURL } = require('url');
const { spawnSync } = require('child_process');

let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => { n++; if (JSON.stringify(ist) !== JSON.stringify(soll)) { bad++; console.log('FEHLER', JSON.stringify(name), 'ist', JSON.stringify(ist), 'soll', JSON.stringify(soll)); } };

(async () => {
  const T = await import(pathToFileURL(path.join(HILFE.WURZEL, 'tools', 'tester.mjs')).href);
  const zugang = { server: 'https://api.example.de', schluessel: 'k'.repeat(40) };
  const tester = [
    { id: 1, email: 'erste@beispiel.de', lang: 'de', createdAt: '2026-12-03T10:15:00+01:00' },
    { id: 12, email: 'zweite@beispiel.de', lang: 'en', createdAt: '2026-12-03T11:20:00+01:00' },
  ];

  // ---------- Liste ----------
  let anfrage = null;
  const liste = await T.ladeTester(zugang, async (url, opt) => {
    anfrage = { url, opt };
    return { ok: true, status: 200, json: async () => ({ ok: true, data: { tester } }) };
  });
  pruefe('Abruf: Adresse und Schlüssel in der Kopfzeile, nicht in der Adresse', [anfrage.url, anfrage.opt.headers['X-TagCheck-Schluessel'] === 'k'.repeat(40), liste.length],
    ['https://api.example.de/api.php?action=testerListe', true, 2]);
  pruefe('kommagetrennt, in der Reihenfolge der Anmeldung', T.kommaListe(tester), 'erste@beispiel.de,zweite@beispiel.de');
  pruefe('kommagetrennt ohne Tester', T.kommaListe([]), '');
  const text = T.uebersicht(tester);
  pruefe('Übersicht: Zahl, eine Zeile je Adresse, Komma-Liste am Ende', [/^2 Tester angemeldet:/.test(text), text.includes('   1  2026-12-03 10:15  de  erste@beispiel.de'), text.includes('  12  2026-12-03 11:20  en  zweite@beispiel.de'), text.endsWith('erste@beispiel.de,zweite@beispiel.de')], [true, true, true, true]);
  pruefe('Übersicht ohne Tester', T.uebersicht([]), '0 Tester angemeldet.');

  // ---------- Fehler ----------
  const fehlerVon = async (fn) => { try { await fn(); return null; } catch (fehler) { return fehler.message; } };
  pruefe('falscher Schlüssel: verständlicher Fehler', /HTTP 403.*Schlüssel falsch/.test(await fehlerVon(() => T.ladeTester(zugang, async () => ({ ok: false, status: 403, json: async () => ({ ok: false, error: 'Schlüssel falsch' }) })))), true);
  pruefe('Server nicht erreichbar', /Server nicht erreichbar: offline/.test(await fehlerVon(() => T.ladeTester(zugang, async () => { throw new Error('offline'); }))), true);
  pruefe('unerwartete Antwort', /Unerwartete Antwort/.test(await fehlerVon(() => T.ladeTester(zugang, async () => ({ ok: true, status: 200, json: async () => ({ ok: true, data: {} }) })))), true);

  // ---------- Löschen ----------
  const geloescht = await T.loescheAlleTester(zugang, async (url, opt) => {
    anfrage = { url, opt };
    return { ok: true, status: 200, json: async () => ({ ok: true, data: { geloescht: 2 } }) };
  });
  pruefe('Löschen: POST mit { "alle": true } und Schlüssel', [anfrage.url, anfrage.opt.method, JSON.parse(anfrage.opt.body), anfrage.opt.headers['X-TagCheck-Schluessel'] === 'k'.repeat(40), geloescht],
    ['https://api.example.de/api.php?action=testerLoeschen', 'POST', { alle: true }, true, 2]);
  pruefe('Löschen: Fehler des Servers', /HTTP 400/.test(await fehlerVon(() => T.loescheAlleTester(zugang, async () => ({ ok: false, status: 400, json: async () => ({ ok: false, error: 'alle muss true sein' }) })))), true);

  // ---------- Einzelne Einträge löschen ----------
  pruefe('leseIds: Nummern, ohne Doppelte, Leerzeichen erlaubt', [T.leseIds('3,4'), T.leseIds(' 7 , 7,2 ')], [[3, 4], [7, 2]]);
  for (const schlecht of ['', 'a', '0', '-1', '1.5', '1,,2', '3,x', '1e3', undefined]) {
    pruefe(`leseIds lehnt ${JSON.stringify(schlecht)} ab`, /erwartet Nummern/.test(await fehlerVon(async () => T.leseIds(schlecht))), true);
  }
  pruefe('leseIds: mehr als 100 Nummern', /höchstens 100/.test(await fehlerVon(async () => T.leseIds(Array.from({ length: 101 }, (_, i) => i + 1).join(',')))), true);
  pruefe('leseIds: genau 100 gehen', T.leseIds(Array.from({ length: 100 }, (_, i) => i + 1).join(',')).length, 100);
  const einzeln = await T.loescheTester([3, 4], zugang, async (url, opt) => {
    anfrage = { url, opt };
    return { ok: true, status: 200, json: async () => ({ ok: true, data: { geloescht: 1 } }) };
  });
  pruefe('Einzeln löschen: POST mit { "ids": [...] } und Schlüssel', [anfrage.url, anfrage.opt.method, JSON.parse(anfrage.opt.body), anfrage.opt.headers['X-TagCheck-Schluessel'] === 'k'.repeat(40), einzeln],
    ['https://api.example.de/api.php?action=testerLoeschen', 'POST', { ids: [3, 4] }, true, 1]);
  pruefe('Einzeln löschen: Fehler des Servers', /HTTP 400/.test(await fehlerVon(() => T.loescheTester([1], zugang, async () => ({ ok: false, status: 400, json: async () => ({ ok: false, error: 'ids ungültig' }) })))), true);

  // ---------- Aufruf ----------
  const lauf = (...a) => spawnSync(process.execPath, [path.join(HILFE.WURZEL, 'tools', 'tester.mjs'), ...a], { encoding: 'utf8', env: { ...process.env, TAGCHECK_MELDUNGEN_KEY: '', TAGCHECK_SERVER: 'https://127.0.0.1:1' } });
  const unbekannt = lauf('--gibtsnicht');
  pruefe('unbekannte Angabe: Abbruch ohne Netz', [unbekannt.status, /Unbekannte Angabe/.test(unbekannt.stderr)], [1, true]);
  const allein = lauf('--loeschen-alle', '--json');
  pruefe('--loeschen-alle nur allein', [allein.status, /steht allein/.test(allein.stderr)], [1, true]);

  for (const [name, args, muster] of [['ohne Nummern', ['--loeschen'], /erwartet Nummern/], ['mit Text statt Nummern', ['--loeschen', 'abc'], /erwartet Nummern/],
    ['mit Option statt Nummern', ['--loeschen', '--json'], /erwartet Nummern/], ['zusammen mit --komma', ['--loeschen', '3', '--komma'], /steht allein/], ['mit --loeschen-alle', ['--loeschen', '3', '--loeschen-alle'], /steht allein/]]) {
    const r = lauf(...args);
    pruefe(`--loeschen ${name}: Abbruch ohne Netz`, [r.status, muster.test(r.stderr)], [1, true]);
  }

  // ---------- HTML-Ansicht (--html) ----------
  const seite = T.htmlAnsicht([...tester, { id: 13, email: '"><script>x</script>@b.de', lang: 'de', createdAt: '2026-12-04T09:00:00Z' }], new Date('2026-12-05T10:00:00Z'));
  pruefe('html: Zeilen mit Nummer, Adresse, Datum', [seite.includes('<td>12</td><td>zweite@beispiel.de</td><td>2026-12-03 11:20</td>'), (seite.match(/<tr><td>/g) || []).length], [true, 3]);
  pruefe('html: Knopf „Alle kopieren (kommagetrennt)“ mit der Liste', seite.includes('data-liste="erste@beispiel.de,zweite@beispiel.de,&quot;&gt;&lt;script&gt;x&lt;/script&gt;@b.de"') && seite.includes('Alle kopieren (kommagetrennt)'), true);
  pruefe('html: Adressen nur escaped, Content-Security-Policy', [seite.includes('<script>x'), seite.includes("default-src 'none'")], [false, true]);
  pruefe('html: leere Liste, Knopf gesperrt', [T.htmlAnsicht([]).includes('Noch keine Anmeldungen.'), T.htmlAnsicht([]).includes(' disabled>')], [true, true]);
  const fehler = spawnSync(process.execPath, [path.join(HILFE.WURZEL, 'tools', 'tester.mjs'), '--html', '--komma'], { encoding: 'utf8', env: { ...process.env, TAGCHECK_MELDUNGEN_KEY: 'k'.repeat(40) } });
  pruefe('--html steht allein', [fehler.status, /steht allein/.test(fehler.stderr)], [1, true]);

  console.log(`${n - bad} / ${n} bestanden`);
  process.exitCode = bad ? 1 : 0;
})();
