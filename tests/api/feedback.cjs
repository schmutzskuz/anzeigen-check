// API-Test für Rückmeldungen (action=feedback) und den geschützten Abruf (action=meldungen):
// Validierung, eine Meldung je Anzeige und Nutzer, Tageslimit, Texte ohne HTML, Größe der
// Momentaufnahme, Schlüssel, Aufräumen nach 180 Tagen. Eigene MySQL-Instanz (siehe umgebung.cjs).
const HILFE = require('../hilfe.cjs');
const UMGEBUNG = require('./umgebung.cjs');
const { execFileSync } = require('child_process');

const sql = UMGEBUNG.mysql;
const B = `http://127.0.0.1:${UMGEBUNG.PORT_WEB}/api.php`;
const O = 'chrome-extension://aaaabbbbccccddddeeeeffffgggghhhh';
let n = 0;
let bad = 0;
const ok = (name, c, info) => { n++; if (!c) { bad++; console.log('FEHLER', JSON.stringify(name), info === undefined ? '' : JSON.stringify(info).slice(0, 600)); } };
const req = async (action, { method = 'GET', origin = O, body, type = 'application/json', kopf = {} } = {}) => {
  const h = { ...kopf };
  if (origin) h.Origin = origin;
  if (body !== undefined) h['Content-Type'] = type;
  const r = await fetch(`${B}?${action}`, { method, headers: h, body });
  const t = await r.text();
  let j = null;
  try { j = JSON.parse(t); } catch {}
  return { s: r.status, j, t, h: r.headers };
};

const snapshot = (o = {}) => ({
  anzeige: {
    titel: 'Nintendo Switch 2', preisCent: 30000, preisTyp: 'festpreis', preisVorherCent: null, eingestellt: '2026-11-30',
    kategorie: ['Elektronik', 'Konsolen'], kategorieId: '279', beschreibung: 'Zeile 1\nZeile 2', bilderAnzahl: 3,
    fotoHashes: ['00ff00ff00ff00ff'], produktbild: null, abzeichen: ['Freundlich'], versandMoeglich: true, nurAbholung: false, sicherBezahlen: true,
    ...o.anzeige,
  },
  konto: { aktivSeit: '2020-01-01', gewerblich: false, impressum: false, anzeigenOnline: 3, bewertungen: 12, allgemeinerName: false, ...o.konto },
  preis: 'preis' in o ? o.preis : { median: 45000, anzahl: 12, kategorie: '279', suchanfrage: 'Nintendo Switch 2', vonAnderen: false, fotoMedian: null, fotoAnzahl: null },
});
const meldung = (o = {}) => ({
  platform: 'kleinanzeigen', adId: '3600000001', client: 'chrome', version: '1.1.0', verdict: 'zu_streng', score: 35,
  reasons: [{ id: 'preis-auffaellig', punkte: 20 }, { id: 'freunde-familie', punkte: 20 }], comment: 'Ist ein ehrlicher Verkäufer',
  snapshot: snapshot(), ...o,
});
const sende = (inhalt, origin = O) => req('action=feedback', { method: 'POST', origin, body: JSON.stringify(inhalt) });
const abruf = (schluessel = UMGEBUNG.FEEDBACK_KEY, weiteres = '', origin = null) => req(`action=meldungen${weiteres}`, { origin, kopf: schluessel === null ? {} : { 'X-TagCheck-Schluessel': schluessel } });

UMGEBUNG.starte().then(async (pfade) => {
  sql('DELETE FROM rate_limit');
  let r = await req('action=health', { origin: null });
  ok('health mit Tabelle feedback', r.s === 200 && r.j.version === HILFE.backendVersion(), r.t);

  // ---------- Speichern ----------
  r = await sende(meldung());
  ok('feedback gespeichert', r.s === 200 && r.j.ok && r.j.data.gespeichert === true, r.t);
  ok('eine Zeile, IP nur gehasht', sql("SELECT COUNT(*), MIN(LENGTH(reporter_hash)) FROM feedback") === '1\t64');
  r = await sende(meldung({ verdict: 'zu_mild', comment: null, score: 40 }));
  ok('zweite Meldung derselben Anzeige ersetzt die erste', r.s === 200 && sql("SELECT COUNT(*), MAX(verdict), MAX(score), COUNT(comment) FROM feedback") === '1\tzu_mild\t40\t0', sql('SELECT verdict, score FROM feedback'));
  r = await sende(meldung({ adId: '3600000002', verdict: 'passt', comment: '' }));
  ok('andere Anzeige: eigene Zeile, leerer Kommentar = NULL', r.s === 200 && sql("SELECT COUNT(*) FROM feedback WHERE comment IS NULL") === '2');
  r = await sende(meldung({ adId: '3600000003', client: 'android' }), 'android-app://info.tagcheck.app');
  ok('aus der App', r.s === 200, r.t);
  r = await sende(meldung({ adId: '3600000004', client: 'firefox' }), 'moz-extension://1b2c3d4e-aaaa-bbbb-cccc-1234567890ab');
  ok('aus Firefox', r.s === 200, r.t);

  // ---------- Texte ohne HTML ----------
  r = await sende(meldung({ adId: '3600000005', comment: '<script>alert(1)</script>Hallo <b>fett</b> 3 < 5 > 2\u0007\r\nzweite Zeile', snapshot: snapshot({ anzeige: { titel: '<img src=x onerror=alert(1)>Titel', beschreibung: 'A<br>B\u0000C' } }) }));
  ok('HTML-Text angenommen', r.s === 200, r.t);
  // Als Hex abfragen: Der MySQL-Client maskiert sonst Zeilenumbrüche in der Ausgabe
  const [hexKommentar, hexSnapshot] = sql("SELECT HEX(comment), HEX(snapshot) FROM feedback WHERE ad_id = '3600000005'").split('\t');
  const gespeichert = { c: Buffer.from(hexKommentar, 'hex').toString('utf8') };
  const s5 = JSON.parse(Buffer.from(hexSnapshot, 'hex').toString('utf8'));
  ok('Kommentar ohne Tags und spitze Klammern', !/[<>]/.test(gespeichert.c) && gespeichert.c === 'alert(1) Hallo fett 3 ‹ 5 › 2\nzweite Zeile', gespeichert.c);
  ok('Titel und Beschreibung ohne HTML/Steuerzeichen', s5.anzeige.titel === 'Titel' && s5.anzeige.beschreibung === 'A B C', s5.anzeige);
  ok('Momentaufnahme neu aufgebaut (nur bekannte Felder)', Object.keys(s5).sort().join() === 'anzeige,konto,preis,treffer');
  ok('ältere Erweiterung ohne Treffer: gespeichert als null', s5.treffer === null);

  // ---------- Treffer-Details (ab Backend 1.5.0) ----------
  // wechsel (Bit-Wechsel des eigenen Fotos) ab Backend 1.10.0, optional
  const treffer = { fotos: [{ adId: '3500000001', distanz: 5, wechsel: 11, art: 'foto-fremder-verkaeufer' }, { adId: '3500000002', distanz: null, art: 'herstellerfoto' }],
    texte: [{ adId: '3500000003', art: 'text-fremder-verkaeufer' }, { adId: '3500000004', art: 'textbaustein' }] };
  // zustand (ab Backend 1.10.0, optional)
  r = await sende(meldung({ adId: '3600000006', snapshot: { ...snapshot({ anzeige: { zustand: 'sehr_gut' } }), treffer } }));
  ok('Treffer-Details angenommen', r.s === 200, r.t);
  const hexTreffer = sql("SELECT HEX(snapshot) FROM feedback WHERE ad_id = '3600000006'");
  const s6 = JSON.parse(Buffer.from(hexTreffer, 'hex').toString('utf8'));
  ok('Treffer-Details gespeichert (ID, Abstand, Art)', JSON.stringify(s6.treffer) === JSON.stringify(treffer), s6.treffer);
  ok('Zustand gespeichert', s6.anzeige.zustand === 'sehr_gut', s6.anzeige.zustand);
  r = await sende(meldung({ adId: '3600000007', snapshot: { ...snapshot(), treffer: { fotos: [], texte: [] } } }));
  ok('leere Treffer-Listen: null', r.s === 200 && JSON.parse(Buffer.from(sql("SELECT HEX(snapshot) FROM feedback WHERE ad_id = '3600000007'"), 'hex').toString('utf8')).treffer === null);
  sql("DELETE FROM feedback WHERE ad_id IN ('3600000006', '3600000007')");

  // ---------- Validierung ----------
  const ungueltig = [
    ['verdict', { verdict: 'super' }], ['client', { client: 'edge' }], ['version', { version: '1.1' + 'x' }], ['score', { score: 101 }],
    ['adId', { adId: '12' }], ['platform', { platform: 'ebay' }], ['comment zu lang', { comment: 'x'.repeat(301) }],
    ['reasons zu viele', { reasons: Array(41).fill({ id: 'a', punkte: 1 }) }], ['reasons id', { reasons: [{ id: 'A B', punkte: 1 }] }],
    ['reasons Feld', { reasons: [{ id: 'a', punkte: 1, text: 'x' }] }], ['unbekanntes Feld', { sellerName: 'Max' }],
    ['Name in Momentaufnahme', { snapshot: { ...snapshot(), konto: { ...snapshot().konto, name: 'Max' } } }],
    ['Nutzernummer in Momentaufnahme', { snapshot: { ...snapshot(), anzeige: { ...snapshot().anzeige, verkaeuferId: '123' } } }],
    ['Bildadresse in Momentaufnahme', { snapshot: { ...snapshot(), anzeige: { ...snapshot().anzeige, bilder: ['https://img.kleinanzeigen.de/x'] } } }],
    ['Foto-Hash', { snapshot: snapshot({ anzeige: { fotoHashes: ['xyz'] } }) }], ['Datum', { snapshot: snapshot({ konto: { aktivSeit: 'gestern' } }) }],
    ['Beschreibung zu lang', { snapshot: snapshot({ anzeige: { beschreibung: 'x'.repeat(6001) } }) }],
    ['Preis kein int', { snapshot: snapshot({ anzeige: { preisCent: '300' } }) }],
    ['Treffer: keine Anzeigen-ID', { snapshot: { ...snapshot(), treffer: { fotos: [{ adId: 'javascript:alert(1)', distanz: 1, art: 'herstellerfoto' }], texte: [] } } }],
    ['Treffer: Adresse statt ID', { snapshot: { ...snapshot(), treffer: { fotos: [], texte: [{ adId: 'https://www.kleinanzeigen.de/s-anzeige/3500000001', art: 'textbaustein' }] } } }],
    ['Treffer: unbekannte Art', { snapshot: { ...snapshot(), treffer: { fotos: [{ adId: '3500000001', distanz: 1, art: 'preis-auffaellig' }], texte: [] } } }],
    ['Treffer: Foto-Art bei Texten', { snapshot: { ...snapshot(), treffer: { fotos: [], texte: [{ adId: '3500000001', art: 'herstellerfoto' }] } } }],
    ['Treffer: Abstand über 64', { snapshot: { ...snapshot(), treffer: { fotos: [{ adId: '3500000001', distanz: 65, art: 'herstellerfoto' }], texte: [] } } }],
    ['Treffer: Abstand kein int', { snapshot: { ...snapshot(), treffer: { fotos: [{ adId: '3500000001', distanz: '3', art: 'herstellerfoto' }], texte: [] } } }],
    ['Treffer: Bit-Wechsel über 56', { snapshot: { ...snapshot(), treffer: { fotos: [{ adId: '3500000001', distanz: 1, wechsel: 57, art: 'herstellerfoto' }], texte: [] } } }],
    ['Treffer: Bit-Wechsel kein int', { snapshot: { ...snapshot(), treffer: { fotos: [{ adId: '3500000001', distanz: 1, wechsel: '11', art: 'herstellerfoto' }], texte: [] } } }],
    ['Zustand unbekannt', { snapshot: snapshot({ anzeige: { zustand: 'wie_neu' } }) }],
    ['Zustand kein Text', { snapshot: snapshot({ anzeige: { zustand: 1 } }) }],
    ['Treffer: Bit-Wechsel bei Texten', { snapshot: { ...snapshot(), treffer: { fotos: [], texte: [{ adId: '3500000001', wechsel: 11, art: 'textbaustein' }] } } }],
    ['Treffer: Abstand bei Texten', { snapshot: { ...snapshot(), treffer: { fotos: [], texte: [{ adId: '3500000001', distanz: 3, art: 'textbaustein' }] } } }],
    ['Treffer: Name als Feld', { snapshot: { ...snapshot(), treffer: { fotos: [{ adId: '3500000001', distanz: 1, art: 'herstellerfoto', verkaeufer: 'Max' }], texte: [] } } }],
    ['Treffer: zu viele', { snapshot: { ...snapshot(), treffer: { fotos: Array.from({ length: 11 }, () => ({ adId: '3500000001', distanz: 1, art: 'herstellerfoto' })), texte: [] } } }],
    ['Treffer: kein Objekt', { snapshot: { ...snapshot(), treffer: [] } }],
    ['Treffer: unbekannte Liste', { snapshot: { ...snapshot(), treffer: { fotos: [], texte: [], saetze: [] } } }],
  ];
  for (const [name, aenderung] of ungueltig) {
    r = await sende(meldung({ adId: '3600000099', ...aenderung }));
    ok(`abgelehnt: ${name}`, r.s === 400 && r.j?.ok === false, r.t);
  }
  ok('nichts Ungültiges gespeichert', sql("SELECT COUNT(*) FROM feedback WHERE ad_id = '3600000099'") === '0');
  r = await sende(meldung({ adId: '3600000098', snapshot: snapshot({ anzeige: { beschreibung: 'ö'.repeat(6000), titel: 'ü'.repeat(200) }, preis: null }) }));
  ok('große Momentaufnahme bis zur Grenze', r.s === 200 || (r.s === 400 && /snapshot ist zu groß/.test(r.t)), r.t);
  r = await req('action=feedback', { method: 'POST', body: 'x'.repeat(41000) });
  ok('Anfrage über 40 KB: 413', r.s === 413, r.s);
  r = await sende(meldung({ adId: '3600000097' }), 'https://evil.example');
  ok('fremde Herkunft: 403', r.s === 403);
  r = await req('action=feedback', { method: 'POST', origin: null, body: JSON.stringify(meldung({ adId: '3600000096' })) });
  ok('ohne Herkunft: 403', r.s === 403);
  r = await req('action=feedback');
  ok('GET: 405', r.s === 405);

  // ---------- Tageslimit je Nutzer ----------
  sql('DELETE FROM feedback; DELETE FROM rate_limit');
  let letzte = null;
  for (let i = 0; i < 31; i++) {
    letzte = await sende(meldung({ adId: String(3700000000 + i), comment: null }));
    if (i === 29) ok('30. Meldung am Tag erlaubt', letzte.s === 200, letzte.t);
  }
  ok('31. Meldung am Tag: 429', letzte.s === 429 && /Rückmeldungen/.test(letzte.t), letzte.t);
  r = await sende(meldung({ adId: '3700000005', verdict: 'passt' }));
  ok('eigene Meldung ändern geht trotz Limit', r.s === 200, r.t);

  // ---------- Geschützter Abruf ----------
  sql('DELETE FROM rate_limit');
  r = await abruf(null);
  ok('Abruf ohne Schlüssel: 403', r.s === 403, r.t);
  r = await abruf('f'.repeat(47) + 'x');
  ok('Abruf mit falschem Schlüssel: 403', r.s === 403);
  r = await req(`action=meldungen&schluessel=${UMGEBUNG.FEEDBACK_KEY}`, { origin: null });
  ok('Schlüssel in der Adresse zählt nicht', r.s === 403);
  r = await abruf(UMGEBUNG.FEEDBACK_KEY, '', 'https://evil.example');
  ok('Abruf von fremder Webseite: 403', r.s === 403);
  sql("UPDATE feedback SET updated_at = CURRENT_TIMESTAMP + INTERVAL 1 MINUTE WHERE ad_id = '3700000005'");
  r = await abruf();
  const liste = r.j?.data?.meldungen ?? [];
  ok('Abruf mit Schlüssel', r.s === 200 && liste.length === 30, [r.s, liste.length]);
  const erste = liste.find((m) => m.adId === '3700000001');
  ok('Abruf: Felder', erste && Object.keys(erste).sort().join() === 'adId,client,comment,createdAt,id,note,platform,reasons,reporter,score,snapshot,status,updatedAt,verdict,version', erste && Object.keys(erste));
  ok('Abruf: neue Meldungen haben Status neu, keine Notiz', liste.every((m) => m.status === 'neu' && m.note === null));
  ok('Abruf: kein IP-Hash, nur laufende Nummer', !r.t.includes(sql('SELECT reporter_hash FROM feedback LIMIT 1')) && erste.reporter === 1);
  ok('Abruf: Momentaufnahme und Gründe als JSON', erste.snapshot.preis.median === 45000 && erste.reasons[0].id === 'preis-auffaellig');
  ok('Abruf: neueste zuerst', liste[0].adId === '3700000005', liste[0].adId);
  sql("UPDATE feedback SET updated_at = '2026-01-01 10:00:00', created_at = '2026-01-01 10:00:00' WHERE ad_id = '3700000010'");
  r = await abruf(UMGEBUNG.FEEDBACK_KEY, '&seit=2026-06-01');
  ok('Abruf seit Datum', r.s === 200 && r.j.data.meldungen.length === 29, r.j?.data?.meldungen?.length);
  for (const falsch of ['2026-13-01', 'gestern', '2026-02-30']) {
    r = await abruf(UMGEBUNG.FEEDBACK_KEY, `&seit=${falsch}`);
    ok(`seit ungültig: ${falsch}`, r.s === 400, r.s);
  }

  // ---------- Status und Notiz ----------
  const setze = (inhalt, schluessel = UMGEBUNG.FEEDBACK_KEY, origin = null) => req('action=meldungStatus', {
    method: 'POST', origin, body: JSON.stringify(inhalt), kopf: schluessel === null ? {} : { 'X-TagCheck-Schluessel': schluessel },
  });
  const id = (adId) => Number(sql(`SELECT id FROM feedback WHERE ad_id = '${adId}'`));
  const [a1, a2, a3] = ['3700000001', '3700000002', '3700000003'].map(id);
  r = await setze({ ids: [a1], status: 'verworfen' }, null);
  ok('Status ohne Schlüssel: 403', r.s === 403 && sql(`SELECT status FROM feedback WHERE id = ${a1}`) === 'neu', r.t);
  r = await setze({ ids: [a1], status: 'verworfen' }, 'f'.repeat(47) + 'x');
  ok('Status mit falschem Schlüssel: 403', r.s === 403);
  r = await setze({ ids: [a1], status: 'verworfen' }, UMGEBUNG.FEEDBACK_KEY, 'https://evil.example');
  ok('Status von fremder Webseite: 403', r.s === 403);
  r = await setze({ ids: [a1], status: 'verworfen' }, UMGEBUNG.FEEDBACK_KEY, O);
  ok('Status mit erlaubter Herkunft und Schlüssel', r.s === 200);
  const vorher = sql(`SELECT updated_at FROM feedback WHERE id = ${a2}`);
  r = await setze({ ids: [a2, a3, 999999], status: 'erledigt', notiz: 'Regel <b>angepasst</b>' });
  ok('Status gesetzt, unbekannte Nummer ignoriert', r.s === 200 && JSON.stringify(r.j.data.geaendert) === JSON.stringify([a2, a3].sort((x, y) => x - y)), r.t);
  ok('Notiz ohne HTML gespeichert, Meldezeit bleibt', sql(`SELECT status, note FROM feedback WHERE id = ${a2}`) === 'erledigt\tRegel angepasst'
    && sql(`SELECT updated_at FROM feedback WHERE id = ${a2}`) === vorher, sql(`SELECT status, note, updated_at FROM feedback WHERE id = ${a2}`));
  r = await setze({ ids: [a2], status: 'verworfen' });
  ok('ohne notiz bleibt die Notiz', r.s === 200 && sql(`SELECT status, note FROM feedback WHERE id = ${a2}`) === 'verworfen\tRegel angepasst');
  r = await setze({ ids: [a2], status: 'verworfen', notiz: '' });
  ok('leere Notiz löscht sie', r.s === 200 && sql(`SELECT note IS NULL FROM feedback WHERE id = ${a2}`) === '1');
  for (const [name, inhalt] of [['Status unbekannt', { ids: [a1], status: 'fertig' }], ['ids leer', { ids: [], status: 'neu' }],
    ['ids keine Zahl', { ids: ['1'], status: 'neu' }], ['zu viele ids', { ids: Array.from({ length: 101 }, (_, i) => i + 1), status: 'neu' }],
    ['Notiz zu lang', { ids: [a1], status: 'neu', notiz: 'x'.repeat(301) }], ['unbekanntes Feld', { ids: [a1], status: 'neu', wer: 'x' }]]) {
    r = await setze(inhalt);
    ok(`Status ungültig: ${name}`, r.s === 400, [r.s, r.t]);
  }
  r = await req('action=meldungStatus', { origin: null, kopf: { 'X-TagCheck-Schluessel': UMGEBUNG.FEEDBACK_KEY } });
  ok('Status nur per POST', r.s === 405);
  r = await abruf(UMGEBUNG.FEEDBACK_KEY, '&status=neu');
  ok('Abruf nur neue', r.s === 200 && r.j.data.meldungen.length === 27 && r.j.data.meldungen.every((m) => m.status === 'neu'), r.j?.data?.meldungen?.length);
  r = await abruf(UMGEBUNG.FEEDBACK_KEY, '&status=verworfen');
  ok('Abruf nur verworfene', r.s === 200 && r.j.data.meldungen.map((m) => m.id).sort().join() === [a1, a2].sort().join(), r.j?.data);
  r = await abruf(UMGEBUNG.FEEDBACK_KEY, '&status=alle');
  ok('Abruf mit unbekanntem Status: 400', r.s === 400);
  r = await abruf();
  ok('Abruf ohne Status: alle', r.s === 200 && r.j.data.meldungen.length === 30);
  // Erneute Meldung desselben Nutzers: wieder neu, die Notiz bleibt als Hinweis
  sql(`UPDATE feedback SET note = 'alt' WHERE id = ${a1}`);
  sql('DELETE FROM rate_limit');
  r = await sende(meldung({ adId: '3700000001', verdict: 'sonstiges' }));
  ok('erneute Meldung setzt Status auf neu', r.s === 200 && sql(`SELECT status, note FROM feedback WHERE id = ${a1}`) === 'neu\talt', [r.t, sql(`SELECT status, note FROM feedback WHERE id = ${a1}`)]);

  // ---------- schema.sql nachrüsten (Datenbank aus Backend 1.3.x) ----------
  sql('ALTER TABLE feedback DROP KEY idx_feedback_status, DROP COLUMN status, DROP COLUMN note');
  r = await req('action=health', { origin: null });
  ok('health meldet fehlende Spalten', r.s === 500 && /schema\.sql/.test(r.t), r.t);
  const anzahl = sql('SELECT COUNT(*) FROM feedback');
  UMGEBUNG.importiereSchema();
  UMGEBUNG.importiereSchema();
  ok('Schema zweimal neu importiert: Spalten da, Daten erhalten, alles neu', sql("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'feedback' AND COLUMN_NAME IN ('status', 'note')") === '2'
    && sql('SELECT COUNT(*) FROM feedback') === anzahl && sql("SELECT COUNT(*) FROM feedback WHERE status <> 'neu'") === '0');
  r = await req('action=health', { origin: null });
  ok('health nach dem Nachrüsten', r.s === 200, r.t);

  // ---------- Meldungen beeinflussen den Score nicht ----------
  r = await req('action=check', { method: 'POST', body: JSON.stringify({ platform: 'kleinanzeigen', adId: '3700000001', sellerHash: '1'.repeat(64), titleHash: null, descHash: null, priceCents: 30000, category: null, plz2: null, imageHashes: ['00ff00ff00ff00ff'], share: false }) });
  ok('check kennt keine Meldungen', r.s === 200 && !/feedback|verdict|meldung/i.test(r.t), r.t);

  // Allgemeines Feedback auf derselben isolierten Instanz, mit gesonderter Migration.
  sql('DELETE FROM rate_limit; DROP TABLE general_feedback');
  const migration = require('node:fs').readFileSync(HILFE.WURZEL + '/backend/migrations/1.12.0-ideen.sql', 'utf8');
  ok('Migration und Neuinstallation identisch', require('node:fs').readFileSync(HILFE.WURZEL + '/backend/schema.sql', 'utf8')
    .replaceAll('\r', '').includes(migration.replaceAll('\r', '').trim()));
  // Stand vor 1.12.0 mit vorhandenen Anzeigen und den bisherigen Meldungen.
  sql("INSERT INTO ads (platform,ad_id,seller_hash) VALUES ('kleinanzeigen','3999999999',REPEAT('b',64));"
    + "INSERT INTO ad_images (ad_ref,position,dhash) VALUES (LAST_INSERT_ID(),0,17)");
  const bestand = () => sql('SELECT * FROM ads ORDER BY id; SELECT * FROM ad_images ORDER BY id; SELECT * FROM feedback ORDER BY id');
  const bestandVorMigration = bestand();
  ok('Fehlende Ideen-Tabelle für das Deployment erkennbar', (await req('action=health', { origin: null })).s === 500);
  sql(migration);
  sql(migration);
  ok('Migration wiederholbar, Anzeigen, Fotos und Meldungen unverändert', bestand() === bestandVorMigration);
  ok('Nach Migration einsatzbereit', (await req('action=health', { origin: null })).s === 200);
  sql('ALTER TABLE general_feedback DROP INDEX uq_daily_slot');
  sql(migration);
  ok('Unvollständige Bestandstabelle ohne Spam-Schutz stoppt die Freigabe',
    (await req('action=health', { origin: null })).s === 500);
  const ohneIndex = await req('action=idee', { method: 'POST', body: JSON.stringify({ kategorie: 'idee', nachricht: 'Kontrast' }) });
  ok('Ohne eindeutige Tagesplätze keine Speicherung', ohneIndex.s === 500 && sql('SELECT COUNT(*) FROM general_feedback') === '0');
  sql('ALTER TABLE general_feedback ADD UNIQUE KEY uq_daily_slot (daily_slot)');
  ok('Alte Bewertungsrückmeldung nach Migration weiterhin aktualisierbar',
    (await sende(meldung({ adId: '3700000001', verdict: 'passt' }))).s === 200 &&
    sql("SELECT verdict FROM feedback WHERE ad_id='3700000001'") === 'passt' && sql('SELECT COUNT(*) FROM feedback') === anzahl);
  const idee = (inhalt, origin = O, type) => req('action=idee', { method: 'POST', origin, type, body: JSON.stringify(inhalt) });
  const beispiel = { kategorie: 'idee', nachricht: 'Mehr <b>Kontrast</b>!' };
  for (const extra of [{ kategorie: 'spam' }, { nachricht: '   ' }, { nachricht: '\u200b' }, { nachricht: [] },
    { nachricht: 'x'.repeat(1001) }, { nachricht: '<b></b>' }, { adId: '3000000001' }, { score: 0 },
    { chat: 'Test' }, { snapshot: {} }, { email: '' }, { bilder: [] }]) {
    ok('Idee: ungültige oder fremde Felder', (await idee({ ...beispiel, ...extra })).s === 400);
  }
  ok('Idee ohne Origin abgelehnt', (await idee(beispiel, null)).s === 403);
  ok('Idee von fremder Webseite abgelehnt', (await idee(beispiel, 'https://example.invalid')).s === 403);
  ok('Idee nur JSON', (await idee(beispiel, O, 'text/plain')).s === 415);
  ok('Idee: Größenlimit', (await idee({ ...beispiel, nachricht: 'a'.repeat(8200) })).s === 413);
  for (const kategorie of ['idee', 'design', 'technik', 'sonstiges']) {
    const ergebnis = await idee({ ...beispiel, kategorie });
    ok('Idee: ' + kategorie, ergebnis.s === 200 && ergebnis.j?.data?.gespeichert === true, ergebnis.t);
  }
  ok('Idee: 1000 Zeichen aus Android', (await idee({ ...beispiel, nachricht: 'ü'.repeat(1000) }, 'android-app://info.tagcheck.app')).s === 200);
  sql(migration);
  ok('Wiederholung erhält vorhandene Ideen', sql('SELECT COUNT(*) FROM general_feedback') === '5');
  ok('Tageslimit unabhängig von Bewertungsmeldungen', (await idee(beispiel)).s === 429 && sql('SELECT COUNT(*) FROM feedback') === anzahl);
  const leseIdeen = (origin, schluessel, nach = '0') => req('action=ideen&nach=' + nach, { origin, kopf: { 'X-TagCheck-Schluessel': schluessel } });
  ok('Ideen geschützt', (await leseIdeen(null, 'falsch')).s === 403 && (await leseIdeen(O, UMGEBUNG.FEEDBACK_KEY)).s === 403);
  ok('Ungültige Nummer', (await leseIdeen(null, UMGEBUNG.FEEDBACK_KEY, '-1')).s === 400);
  const ergebnis = await leseIdeen(null, UMGEBUNG.FEEDBACK_KEY);
  const eintraege = ergebnis.j.data.ideen;
  ok('Fünf Einträge ohne HTML oder technische Daten', eintraege.length === 5 && !ergebnis.t.includes('<')
    && eintraege.every(x => Object.keys(x).sort().join() === 'id,kategorie,nachricht,zeit'));
  ok('Eindeutige Seiten', (await leseIdeen(null, UMGEBUNG.FEEDBACK_KEY, eintraege[2].id)).j.data.ideen.length === 2);
  const { ladeIdeen } = await import('../../tools/meldungen.mjs');
  const ausgabe = await ladeIdeen({ server: 'http://127.0.0.1:' + UMGEBUNG.PORT_WEB, schluessel: UMGEBUNG.FEEDBACK_KEY });
  ok('Verwaltung liest nur Ideen mit eigenem Nummernkreis', ausgabe.length === 5 && ausgabe[0].startsWith('I-')
    && ausgabe[1].includes('Designvorschlag') && ausgabe[2].includes('Technisches Problem'));
  sql('UPDATE general_feedback SET created_utc = UTC_TIMESTAMP() - INTERVAL 180 DAY WHERE category = "design"');
  sql('UPDATE general_feedback SET created_utc = UTC_TIMESTAMP() - INTERVAL 178 DAY WHERE category = "technik"');
  ok('Abgelaufene Nachrichten auch bei Cron-Ausfall nicht lesbar', (await leseIdeen(null, UMGEBUNG.FEEDBACK_KEY)).j.data.ideen.length === 4);

  // ---------- Aufräumen nach 180 Tagen ----------
  sql("UPDATE feedback SET updated_at = CURRENT_TIMESTAMP - INTERVAL 181 DAY WHERE ad_id = '3700000002'");
  sql("UPDATE feedback SET updated_at = CURRENT_TIMESTAMP - INTERVAL 179 DAY WHERE ad_id = '3700000003'");
  const aus = execFileSync(UMGEBUNG.PHP(), [pfade.cleanup]).toString();
  ok('Ideen fristgerecht gelöscht, alte Tagesplätze entfernt', sql("SELECT COUNT(*) FROM general_feedback") === '4'
    && sql("SELECT COUNT(*) FROM general_feedback WHERE category = 'technik' AND daily_slot IS NULL") === '1');
  ok('Cronjob löscht nach 180 Tagen', /Rückmeldungen/.test(aus) && sql("SELECT COUNT(*) FROM feedback WHERE ad_id IN ('3700000002', '3700000003')") === '1'
    && sql("SELECT COUNT(*) FROM feedback WHERE ad_id = '3700000003'") === '1', [aus, sql("SELECT ad_id, updated_at FROM feedback WHERE ad_id IN ('3700000002', '3700000003')")]);
}).catch((fehler) => {
  console.log('ABBRUCH', fehler.stack);
  bad++;
}).finally(async () => {
  await UMGEBUNG.beende();
  console.log(`${n - bad} / ${n} bestanden`);
  process.exitCode = bad ? 1 : 0;
});
