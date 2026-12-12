// API-Test für die Tester-Anmeldung (Formular auf tagcheck.info/app.html, action=testerAnmeldung)
// und die geschützten Aktionen testerListe / testerLoeschen: Weiterleitung mit Sprungmarke, Prüfung
// der Adresse, doppelte Adressen, Honeypot, Herkunft, Rate-Limit, Obergrenzen, Schlüssel, Löschen,
// Aufräumen nach 90 Tagen, fehlende Tabelle. Eigene MySQL-Instanz (siehe umgebung.cjs).
const HILFE = require('../hilfe.cjs');
const UMGEBUNG = require('./umgebung.cjs');
const { execFileSync } = require('child_process');

const sql = UMGEBUNG.mysql;
const B = `http://127.0.0.1:${UMGEBUNG.PORT_WEB}/api.php`;
const WWW = 'https://www.tagcheck.info';
const ZIEL = 'https://tagcheck.info'; // Hauptadresse ohne www
let n = 0;
let bad = 0;
const ok = (name, c, info) => { n++; if (!c) { bad++; console.log('FEHLER', JSON.stringify(name), info === undefined ? '' : JSON.stringify(info).slice(0, 600)); } };

/** Das Formular: Browser schicken application/x-www-form-urlencoded mit ihrer Herkunft */
const anmelden = (felder, { origin = WWW, aktion = 'testerAnmeldung', methode = 'POST', roh = null } = {}) => fetch(`${B}?action=${aktion}`, {
  method: methode,
  redirect: 'manual',
  headers: { ...(origin ? { Origin: origin } : {}), ...(methode === 'POST' ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
  body: methode === 'POST' ? (roh ?? new URLSearchParams(felder).toString()) : undefined,
});
const ziel = (antwort) => `${antwort.status} ${antwort.headers.get('location') ?? ''}`;
const gut = (email, mehr = {}) => ({ email, einwilligung: '1', sprache: 'de', homepage: '', ...mehr });
const anzahl = () => Number(sql('SELECT COUNT(*) FROM testers'));
const geschuetzt = (aktion, { schluessel = UMGEBUNG.FEEDBACK_KEY, methode = 'GET', koerper } = {}) => fetch(`${B}?action=${aktion}`, {
  method: methode,
  headers: { ...(schluessel ? { 'X-TagCheck-Schluessel': schluessel } : {}), ...(koerper !== undefined ? { 'Content-Type': 'application/json' } : {}) },
  body: koerper !== undefined ? JSON.stringify(koerper) : undefined,
}).then(async (r) => ({ s: r.status, j: await r.json().catch(() => null) }));

UMGEBUNG.starte().then(async (pfade) => {
  sql('DELETE FROM rate_limit');
  let r = await fetch(`${B}?action=health`);
  const health = await r.json();
  ok('health mit Tabelle testers', r.status === 200 && health.version === HILFE.backendVersion(), health);

  // ---------- Anmeldung ----------
  r = await anmelden(gut('Test.User@Gmail.com'));
  ok('Anmeldung: Weiterleitung auf die deutsche Seite mit Danke', ziel(r) === `303 ${ZIEL}/app.html#tester-danke`, ziel(r));
  ok('Adresse klein geschrieben gespeichert, Sprache de', sql('SELECT email, lang FROM testers') === 'test.user@gmail.com\tde', sql('SELECT email, lang FROM testers'));
  ok('Zeitpunkt gesetzt', sql("SELECT COUNT(*) FROM testers WHERE created_at > (CURRENT_TIMESTAMP - INTERVAL 1 MINUTE)") === '1');
  ok('Tabelle speichert nur Adresse, Zeitpunkt und Sprache (keine IP)', sql("SELECT GROUP_CONCAT(COLUMN_NAME ORDER BY ORDINAL_POSITION) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'testers'") === 'id,email,lang,created_at');

  r = await anmelden(gut('Zweite@Beispiel.de', { sprache: 'en' }));
  ok('englische Seite: Weiterleitung auf /en/', ziel(r) === `303 ${ZIEL}/en/app.html#tester-danke`, ziel(r));
  ok('Sprache en gespeichert', sql("SELECT lang FROM testers WHERE email = 'zweite@beispiel.de'") === 'en');
  r = await anmelden(gut('dritte@beispiel.de', { sprache: 'fr' }));
  ok('unbekannte Sprache: deutsch', ziel(r) === `303 ${ZIEL}/app.html#tester-danke` && sql("SELECT lang FROM testers WHERE email = 'dritte@beispiel.de'") === 'de', ziel(r));
  r = await anmelden(gut('vierte@beispiel.de'), { origin: 'https://tagcheck.info' });
  ok('auch von tagcheck.info ohne www', ziel(r) === `303 ${ZIEL}/app.html#tester-danke` && anzahl() === 4, ziel(r));
  r = await anmelden(gut(' Leerzeichen@Beispiel.de '));
  ok('Leerzeichen um die Adresse fallen weg', ziel(r).endsWith('#tester-danke') && sql("SELECT COUNT(*) FROM testers WHERE email = 'leerzeichen@beispiel.de'") === '1', ziel(r));

  // ---------- doppelte Adressen ----------
  const vorher = anzahl();
  r = await anmelden(gut('TEST.USER@gmail.COM'));
  ok('doppelte Adresse: gleiche Bestätigung, nichts doppelt', ziel(r) === `303 ${ZIEL}/app.html#tester-danke` && anzahl() === vorher, [ziel(r), anzahl(), vorher]);

  // ---------- ungültige Adressen ----------
  const ungueltig = { leer: '', 'ohne @': 'abc', 'ohne Domain': 'a@', 'ohne Punkt': 'a@b', Leerzeichen: 'a b@c.de', Umlaut: 'ä@beispiel.de', 'zu lang': `${'a'.repeat(250)}@b.de`, Steuerzeichen: 'a\u0000@b.de', 'zwei @': 'a@b@c.de', Punkt: 'a@.de', Skript: '<script>@x.de' };
  for (const [name, email] of Object.entries(ungueltig)) {
    r = await anmelden(gut(email));
    ok(`ungültige Adresse (${name}): zurück mit Fehler, nicht gespeichert`, ziel(r) === `303 ${ZIEL}/app.html#tester-fehler` && anzahl() === vorher, [ziel(r), anzahl()]);
  }
  r = await anmelden(null, { roh: 'email[]=a@b.de&einwilligung=1' });
  ok('Adresse als Liste statt Text: Fehler', ziel(r) === `303 ${ZIEL}/app.html#tester-fehler` && anzahl() === vorher, ziel(r));
  r = await anmelden(null, { roh: 'einwilligung=1' });
  ok('ohne Adressfeld: Fehler', ziel(r) === `303 ${ZIEL}/app.html#tester-fehler`, ziel(r));
  r = await anmelden(gut('kaputt'), { origin: WWW });
  ok('englische Fehlermeldung bleibt auf der englischen Seite', ziel(await anmelden(gut('kaputt', { sprache: 'en' }))) === `303 ${ZIEL}/en/app.html#tester-fehler`);

  // ---------- Rücksprungziel (Feld "ziel"): Startseite oder Hilfeseite, nur aus fester Liste ----------
  ok('ziel=start: Fehler zurück auf die deutsche Startseite', ziel(await anmelden(gut('kaputt', { ziel: 'start' }))) === `303 ${ZIEL}/#tester-fehler`);
  ok('ziel=start, englisch: zurück auf /en/', ziel(await anmelden(gut('kaputt', { ziel: 'start', sprache: 'en' }))) === `303 ${ZIEL}/en/#tester-fehler`);
  ok('ziel=app: Hilfeseite', ziel(await anmelden(gut('kaputt', { ziel: 'app' }))) === `303 ${ZIEL}/app.html#tester-fehler`);
  for (const fremd of ['https://evil.example', '../x', 'start ', 'neu.html', '']) {
    ok(`ziel=${JSON.stringify(fremd)}: wie app (nie aus der Anfrage übernommen)`, ziel(await anmelden(gut('kaputt', { ziel: fremd }))) === `303 ${ZIEL}/app.html#tester-fehler`);
  }
  r = await anmelden({ email: 'start@einwilligung.de', sprache: 'en', homepage: '', ziel: 'start' });
  ok('ziel=start ohne Einwilligung: englische Startseite', ziel(r) === `303 ${ZIEL}/en/#tester-einwilligung`, ziel(r));
  r = await anmelden(gut('startseite@beispiel.de', { ziel: 'start' }));
  ok('ziel=start: Danke auf der Startseite, gespeichert', ziel(r) === `303 ${ZIEL}/#tester-danke` && sql("SELECT COUNT(*) FROM testers WHERE email = 'startseite@beispiel.de'") === '1', ziel(r));

  // ---------- Einwilligung ----------
  r = await anmelden({ email: 'ohne@einwilligung.de', sprache: 'de', homepage: '' });
  ok('ohne Einwilligung: zurück, nicht gespeichert', ziel(r) === `303 ${ZIEL}/app.html#tester-einwilligung` && sql("SELECT COUNT(*) FROM testers WHERE email = 'ohne@einwilligung.de'") === '0', ziel(r));
  r = await anmelden(gut('leer@einwilligung.de', { einwilligung: '' }));
  ok('leere Einwilligung zählt nicht', ziel(r) === `303 ${ZIEL}/app.html#tester-einwilligung`, ziel(r));

  // ---------- Honeypot ----------
  r = await anmelden(gut('bot@beispiel.de', { homepage: 'https://spam.example' }));
  ok('Honeypot gefüllt: sieht aus wie Erfolg, wird nicht gespeichert', ziel(r) === `303 ${ZIEL}/app.html#tester-danke` && sql("SELECT COUNT(*) FROM testers WHERE email = 'bot@beispiel.de'") === '0', ziel(r));

  // ---------- Herkunft ----------
  const erweiterung = 'chrome-extension://aaaabbbbccccddddeeeeffffgggghhhh';
  for (const [name, origin] of [['Erweiterung', erweiterung], ['fremde Seite', 'https://evil.example'], ['ähnliche Adresse', 'https://www.tagcheck.info.evil.example'], ['http statt https', 'http://www.tagcheck.info'], ['null', 'null'], ['ohne Herkunft', null]]) {
    r = await anmelden(gut('fremd@beispiel.de'), { origin });
    ok(`Herkunft nicht erlaubt (${name}): 403, nichts gespeichert`, r.status === 403 && sql("SELECT COUNT(*) FROM testers WHERE email = 'fremd@beispiel.de'") === '0', ziel(r));
  }
  r = await anmelden(null, { methode: 'GET' });
  ok('nur POST', r.status === 405, r.status);
  r = await fetch(`${B}?action=check`, { method: 'POST', headers: { Origin: WWW, 'Content-Type': 'application/json' }, body: '{}' });
  ok('die Webseite darf sonst nichts: andere Aktionen 403', r.status === 403, r.status);

  // ---------- Rate-Limit ----------
  sql('DELETE FROM rate_limit');
  let letzte = null;
  for (let i = 0; i < 62; i++) letzte = await anmelden(gut('rate@limit', { email: 'ungueltig' }));
  ok('mehr als 60 Anfragen pro Minute: zurück mit „zu viele“, kein JSON', ziel(letzte) === `303 ${ZIEL}/app.html#tester-zuviele`, ziel(letzte));
  sql('DELETE FROM rate_limit');

  // ---------- Obergrenze je Stunde und insgesamt ----------
  sql('DELETE FROM testers');
  sql("INSERT INTO testers (email, lang) WITH RECURSIVE z(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM z WHERE i < 30) SELECT CONCAT('s', i, '@stunde.de'), 'de' FROM z");
  r = await anmelden(gut('einer.zu.viel@beispiel.de'));
  ok('30 neue Adressen in der Stunde: weitere werden abgewiesen', ziel(r) === `303 ${ZIEL}/app.html#tester-zuviele` && anzahl() === 30, [ziel(r), anzahl()]);
  sql("UPDATE testers SET created_at = CURRENT_TIMESTAMP - INTERVAL 2 HOUR");
  r = await anmelden(gut('wieder.moeglich@beispiel.de'));
  ok('nach einer Stunde geht es wieder', ziel(r).endsWith('#tester-danke') && anzahl() === 31, [ziel(r), anzahl()]);
  sql('DELETE FROM testers');
  sql("INSERT INTO testers (email, lang, created_at) WITH RECURSIVE z(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM z WHERE i < 1000) SELECT CONCAT('g', i, '@gesamt.de'), 'de', CURRENT_TIMESTAMP - INTERVAL 2 DAY FROM z");
  r = await anmelden(gut('nummer.1001@beispiel.de'));
  ok('1000 Adressen insgesamt: weitere werden abgewiesen', ziel(r) === `303 ${ZIEL}/app.html#tester-zuviele` && anzahl() === 1000, [ziel(r), anzahl()]);
  sql('DELETE FROM testers');
  sql('DELETE FROM rate_limit');

  // ---------- Liste und Löschen (geschützt) ----------
  await anmelden(gut('erste@beispiel.de'));
  await anmelden(gut('zweite@beispiel.de', { sprache: 'en' }));
  let g = await geschuetzt('testerListe', { schluessel: null });
  ok('Liste ohne Schlüssel: 403', g.s === 403, g);
  g = await geschuetzt('testerListe', { schluessel: 'f'.repeat(47) + 'x' });
  ok('Liste mit falschem Schlüssel: 403', g.s === 403);
  r = await fetch(`${B}?action=testerListe&schluessel=${UMGEBUNG.FEEDBACK_KEY}`);
  ok('Schlüssel in der Adresse zählt nicht', r.status === 403);
  r = await fetch(`${B}?action=testerListe`, { headers: { 'X-TagCheck-Schluessel': UMGEBUNG.FEEDBACK_KEY, Origin: WWW } });
  ok('Liste von der Webseite aus: 403', r.status === 403);
  g = await geschuetzt('testerListe');
  const liste = g.j?.data?.tester ?? [];
  ok('Liste mit Schlüssel', g.s === 200 && liste.length === 2 && liste.map((t) => t.email).join() === 'erste@beispiel.de,zweite@beispiel.de', g);
  ok('Liste: Felder und Reihenfolge der Anmeldung', Object.keys(liste[0]).sort().join() === 'createdAt,email,id,lang' && liste[1].lang === 'en' && !Number.isNaN(Date.parse(liste[0].createdAt)), liste[0]);

  g = await geschuetzt('testerLoeschen', { schluessel: null, methode: 'POST', koerper: { alle: true } });
  ok('Löschen ohne Schlüssel: 403, nichts gelöscht', g.s === 403 && anzahl() === 2, g);
  for (const [name, koerper] of [['leer', {}], ['alle false', { alle: false }], ['alle als Text', { alle: 'true' }], ['unbekanntes Feld', { alle: true, id: 1 }]]) {
    g = await geschuetzt('testerLoeschen', { methode: 'POST', koerper });
    ok(`Löschen nur mit { "alle": true } (${name}): 400, nichts gelöscht`, g.s === 400 && anzahl() === 2, g);
  }
  // einzelne Einträge nach Nummer
  const idVon = (mail) => Number(sql(`SELECT id FROM testers WHERE email = '${mail}'`));
  const erste = idVon('erste@beispiel.de');
  const zweite = idVon('zweite@beispiel.de');
  g = await geschuetzt('testerLoeschen', { schluessel: null, methode: 'POST', koerper: { ids: [erste] } });
  ok('Einzeln löschen ohne Schlüssel: 403, nichts gelöscht', g.s === 403 && anzahl() === 2, g);
  const schlechteIds = [['leer', { ids: [] }], ['kein Array', { ids: erste }], ['Text', { ids: ['1'] }], ['Kommazahl', { ids: [1.5] }], ['null', { ids: [0] }],
    ['negativ', { ids: [-1] }], ['verschachtelt', { ids: [[1]] }], ['SQL-Text', { ids: ['1 OR 1=1'] }], ['Objekt', { ids: { a: 1 } }], ['101 Nummern', { ids: Array.from({ length: 101 }, (_, i) => i + 1) }],
    ['ids zusammen mit alle', { ids: [erste], alle: true }], ['ids mit unbekanntem Feld', { ids: [erste], x: 1 }]];
  for (const [name, koerper] of schlechteIds) {
    g = await geschuetzt('testerLoeschen', { methode: 'POST', koerper });
    ok(`Einzeln löschen (${name}): 400, nichts gelöscht`, g.s === 400 && anzahl() === 2, g);
  }
  g = await geschuetzt('testerLoeschen', { methode: 'POST', koerper: { ids: [erste, erste, 999999] } });
  ok('Einzeln löschen: nur der vorhandene Eintrag, Doppelte und unbekannte Nummern zählen nicht', g.s === 200 && g.j?.data?.geloescht === 1 && anzahl() === 1 && sql('SELECT email FROM testers') === 'zweite@beispiel.de', [g, sql('SELECT email FROM testers')]);
  g = await geschuetzt('testerLoeschen', { methode: 'POST', koerper: { ids: Array.from({ length: 100 }, (_, i) => zweite + i) } });
  ok('Einzeln löschen: genau 100 Nummern gehen', g.s === 200 && g.j?.data?.geloescht === 1 && anzahl() === 0, g);
  await anmelden(gut('erste@beispiel.de'));
  await anmelden(gut('zweite@beispiel.de', { sprache: 'en' }));

  r = await fetch(`${B}?action=testerLoeschen`, { headers: { 'X-TagCheck-Schluessel': UMGEBUNG.FEEDBACK_KEY } });
  ok('Löschen nur per POST', r.status === 405);
  g = await geschuetzt('testerLoeschen', { methode: 'POST', koerper: { alle: true } });
  ok('Löschen aller Adressen', g.s === 200 && g.j?.data?.geloescht === 2 && anzahl() === 0, g);
  g = await geschuetzt('testerListe');
  ok('danach ist die Liste leer', g.s === 200 && g.j.data.tester.length === 0, g);

  // ---------- Aufräumen nach 90 Tagen ----------
  sql("INSERT INTO testers (email, lang, created_at) VALUES ('alt@beispiel.de', 'de', CURRENT_TIMESTAMP - INTERVAL 91 DAY), ('neu@beispiel.de', 'de', CURRENT_TIMESTAMP - INTERVAL 89 DAY)");
  const aus = execFileSync(UMGEBUNG.PHP(), [pfade.cleanup]).toString();
  ok('Cronjob löscht Tester-Adressen nach 90 Tagen', /1 Tester-Adressen/.test(aus) && sql('SELECT email FROM testers') === 'neu@beispiel.de', [aus, sql('SELECT email FROM testers')]);
  sql('DELETE FROM testers');

  // ---------- Tabelle fehlt (Schema noch nicht importiert) ----------
  sql('DROP TABLE testers');
  r = await anmelden(gut('ohne@tabelle.de'));
  ok('ohne Tabelle: Formular kommt mit technischer Meldung zurück, keine JSON-Seite', ziel(r) === `303 ${ZIEL}/app.html#tester-technisch`, ziel(r));
  r = await fetch(`${B}?action=health`);
  ok('health meldet die fehlende Tabelle', r.status === 500, r.status);
  UMGEBUNG.importiereSchema();
  r = await fetch(`${B}?action=health`);
  ok('nach dem Import ist alles wieder da', r.status === 200);
  r = await anmelden(gut('nach@import.de'));
  ok('Anmeldung nach dem Import', ziel(r).endsWith('#tester-danke') && anzahl() === 1);
}).catch((fehler) => {
  console.log('ABBRUCH', fehler.stack);
  bad++;
}).finally(async () => {
  await UMGEBUNG.beende();
  console.log(`${n - bad} / ${n} bestanden`);
  process.exitCode = bad ? 1 : 0;
});
