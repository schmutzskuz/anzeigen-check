// API-Test gegen eine eigene, temporäre MySQL-Instanz und den PHP-Entwicklungsserver (siehe umgebung.cjs):
// CORS, Rate-Limit, Validierung, Abgleich von Fotos, Texten und Sätzen, Marktpreis und Aufräumen.
const HILFE = require('../hilfe.cjs');
const UMGEBUNG = require('./umgebung.cjs');
const { execFileSync } = require('child_process');
const sql = UMGEBUNG.mysql;
const B = `http://127.0.0.1:${UMGEBUNG.PORT_WEB}/api.php`;
let CLEANUP = null;
const PHP = UMGEBUNG.PHP();
const fs = require('fs');
const vm = require('vm');
const ctxT = { TextEncoder };
vm.createContext(ctxT);
vm.runInContext(fs.readFileSync(`${HILFE.WURZEL}/core/hash-text.js`, 'utf8'), ctxT);
const W = (text) => ctxT.AnzeigenCheck.textHash.wortHashes(text);
const O = 'chrome-extension://aaaabbbbccccddddeeeeffffgggghhhh';
let n = 0;
let bad = 0;
const ok = (name, c, info) => { n++; if (!c) { bad++; console.log('FEHLER', JSON.stringify(name), info === undefined ? '' : JSON.stringify(info)); } };
const req = async (action, { method = 'GET', origin = O, body, type = 'application/json' } = {}) => {
  const h = {};
  if (origin) h.Origin = origin;
  if (body !== undefined) h['Content-Type'] = type;
  const r = await fetch(`${B}?${action}`, { method, headers: h, body });
  const t = await r.text();
  let j = null;
  try { j = JSON.parse(t); } catch {}
  return { s: r.status, j, t, h: r.headers };
};
const S1 = '1'.repeat(64);
const S2 = '2'.repeat(64);
const ad = (o) => ({ platform: 'kleinanzeigen', adId: '100001', sellerHash: S1, titleHash: null, descHash: null, priceCents: null, category: null, plz2: null, imageHashes: [], share: true, ...o });
const check = (o) => req('action=check', { method: 'POST', body: JSON.stringify(ad(o)) });

UMGEBUNG.starte().then(async (pfade) => {
  CLEANUP = pfade.cleanup;
  sql('DELETE FROM ads; DELETE FROM rate_limit');
  let r = await req('action=health', { origin: null });
  ok('health', r.s === 200 && r.j.ok === true && r.j.version === HILFE.backendVersion(), r.t);
  ok('Sicherheitskopfzeilen', r.h.get('content-security-policy') === "default-src 'none'; frame-ancestors 'none'" && r.h.get('x-content-type-options') === 'nosniff' && !r.h.get('x-powered-by') && r.h.get('referrer-policy') === 'no-referrer', [...r.h]);
  ok('health ohne ACAO', !r.h.get('access-control-allow-origin'));
  r = await req('action=health');
  ok('health cors', r.s === 200 && r.h.get('access-control-allow-origin') === O && r.h.get('vary') === 'Origin');
  r = await req('action=health', { origin: 'moz-extension://1b2c3d4e-aaaa-bbbb-cccc-1234567890ab' });
  ok('moz', r.s === 200);
  for (const o of ['https://evil.example', 'null', 'chrome-extension://zzz', 'moz-extension://a/../x', 'https://x.moz-extension://a']) {
    r = await req('action=health', { origin: o });
    ok('403 ' + o, r.s === 403 && !r.h.get('access-control-allow-origin'), r.s);
  }
  r = await req('action=check', { method: 'POST', origin: null, body: '{}' });
  ok('check ohne origin', r.s === 403 && r.j.ok === false);
  r = await req('action=check', { method: 'OPTIONS' });
  ok('preflight', r.s === 204 && /POST/.test(r.h.get('access-control-allow-methods')) && /content-type/i.test(r.h.get('access-control-allow-headers')), r.s);
  r = await req('action=check', { method: 'OPTIONS', origin: 'https://evil.example' });
  ok('preflight evil', r.s === 403);
  r = await req('action=check');
  ok('405', r.s === 405);
  r = await req('action=nix');
  ok('404', r.s === 404);
  r = await req('action[]=check');
  ok('404 array', r.s === 404, r.t);
  r = await req('action=check', { method: 'POST', body: '{}', type: 'text/plain' });
  ok('415', r.s === 415);
  r = await req('action=check', { method: 'POST', body: 'x'.repeat(17000) });
  ok('413', r.s === 413);
  for (const b of ['', 'kein json', '[]', '"a"', '{}']) {
    r = await req('action=check', { method: 'POST', body: b });
    ok('400 ' + b, r.s === 400, r.t);
  }
  const ungueltig = { platform: 'ebay', adId: 100001, sellerHash: 'abc', titleHash: '0'.repeat(15), descHash: 'G'.repeat(16), priceCents: '5', category: 'x'.repeat(101), plz2: '123', imageHashes: Array(21).fill('0'.repeat(16)), share: 'ja' };
  for (const [k, v] of Object.entries(ungueltig)) {
    r = await check({ [k]: v });
    ok('invalid ' + k, r.s === 400 && r.j.error.includes(k), r.t);
  }
  const nul = String.fromCharCode(0);
  for (const v of [{ adId: "1' OR '1'='1" }, { adId: '100001\n' }, { titleHash: 'ABCDEF0123456789' }, { imageHashes: ['0000000000000000\n'] }, { imageHashes: { a: '0'.repeat(16) } }, { priceCents: -1 }, { priceCents: 1.5 }, { category: 'a' + nul + 'b' }, { category: '' }]) {
    r = await check(v);
    ok('invalid ' + JSON.stringify(v), r.s === 400, r.t);
  }
  const [vor0, nach0] = JSON.stringify(ad({ category: 'MARKE' })).split('MARKE');
  r = await req('action=check', { method: 'POST', body: Buffer.concat([Buffer.from(vor0), Buffer.from([0xff, 0xfe]), Buffer.from(nach0)]) });
  ok('utf8', r.s === 400, r.t);
  ok('nichts gespeichert', sql('SELECT COUNT(*) FROM ads') === '0');
  sql('DELETE FROM rate_limit');

  r = await check({ share: false, imageHashes: ['ffffffffffffffff'] });
  ok('share false', r.s === 200 && sql('SELECT COUNT(*) FROM ads') === '0', r.t);
  ok('leere antwort', JSON.stringify(r.j.data) === '{"imageMatches":[],"textMatches":[],"priceMedian":null,"priceCount":0,"variantPrices":[]}', r.t);

  const hoch = 'f000000000000f0f';
  r = await check({ imageHashes: [hoch, '8000000000000001'], descHash: 'ffffffffffffffff', titleHash: 'fedcba9876543210', priceCents: 1000, category: 'Elektronik > Möbel', plz2: '58' });
  ok('speichern', r.s === 200, r.t);
  ok('hex exakt', sql('SELECT LOWER(HEX(dhash)) FROM ad_images ORDER BY position') === hoch + '\n8000000000000001', sql('SELECT HEX(dhash) FROM ad_images'));
  const zeile = sql('SELECT LOWER(HEX(desc_hash)), LOWER(HEX(title_hash)), price_cents, category, plz2 FROM ads');
  ok('desc/title exakt', zeile === 'ffffffffffffffff\tfedcba9876543210\t1000\tElektronik > Möbel\t58', zeile);
  r = await check({ imageHashes: [hoch] });
  ok('selbst kein treffer', r.j.data.imageMatches.length === 0);
  await check({ imageHashes: [], priceCents: 900 });
  ok('update', sql('SELECT COUNT(*), MAX(price_cents) FROM ads') === '1\t900' && sql('SELECT COUNT(*) FROM ad_images') === '1');
  await check({ imageHashes: [hoch, '8000000000000001'] });
  await check({ imageHashes: [], priceCents: 900 });
  ok('bilder bleiben ohne hashes', sql('SELECT COUNT(*) FROM ad_images') === '2');
  await check({ imageHashes: [hoch], descHash: 'ffffffffffffffff' });
  ok('bilder ersetzt', sql('SELECT COUNT(*) FROM ad_images') === '1');

  r = await check({ adId: '100002', sellerHash: S2, imageHashes: ['f000000000000f08'], descHash: 'fffffffffffffffc' });
  ok('treffer fremd', JSON.stringify(r.j.data.imageMatches) === '[{"adId":"100001","sameSeller":false,"distance":3,"sellerRef":1,"photos":["f000000000000f08"],"priceCents":null,"selfFirst":false,"simple":false}]' && JSON.stringify(r.j.data.textMatches) === '[{"adId":"100001","sameSeller":false,"distance":2}]', r.j.data);
  r = await check({ adId: '100003', sellerHash: S1, imageHashes: [hoch], descHash: 'ffffffffffffffff', share: false });
  ok('sortierung fremd zuerst', r.j.data.imageMatches[0]?.adId === '100002' && !r.j.data.imageMatches[0].sameSeller && r.j.data.imageMatches[1]?.sameSeller === true, r.j.data);
  r = await check({ adId: '100005', sellerHash: S2, imageHashes: ['0ff000000000f0f0'], descHash: 'ffffffffffff0000', share: false });
  ok('zu weit', r.j.data.imageMatches.length === 0 && r.j.data.textMatches.length === 0, r.j.data);
  r = await check({ adId: '100006', sellerHash: S2, descHash: 'ffffffffffffff00', share: false });
  ok('text distanz 8', r.j.data.textMatches.some((t) => t.adId === '100001' && t.distance === 8), r.j.data);
  r = await check({ adId: '100006', sellerHash: S2, descHash: 'fffffffffffffe00', share: false });
  ok('text distanz 9', !r.j.data.textMatches.some((t) => t.adId === '100001'), r.j.data);

  sql('DELETE FROM ads; DELETE FROM rate_limit');
  await check({ imageHashes: ['8000000000000001'] });
  const grenze = async (maske) => (await check({ adId: '100006', sellerHash: S2, imageHashes: [(BigInt('0x8000000000000001') ^ maske).toString(16).padStart(16, '0')], share: false })).j.data.imageMatches.length;
  ok('distanz 10', await grenze(0x3ffn << 4n) === 1);
  ok('distanz 11', await grenze(0x7ffn << 4n) === 0);
  sql('DELETE FROM rate_limit; DELETE FROM ads');

  // Hashes, die wie Zahlen in Exponentialschreibweise aussehen
  const tueckisch = ['3e185898f8180d0d', '666ecfc6ccdc3030', '1e999999999999ff', '12e4567890123456', '9999999999999999', '0000000000000e10', '5e5e5e5e5e5e5e5e', '0e00000000000001'];
  r = await check({ imageHashes: tueckisch, titleHash: '3e185898f8180d0d', descHash: '1e999999999999ff', category: 'K', priceCents: 5 });
  ok('tückisch speichern', r.s === 200, r.t);
  ok('tückisch exakt', sql("SELECT LPAD(LOWER(HEX(dhash)),16,'0') FROM ad_images ORDER BY position") === tueckisch.join('\n'), sql('SELECT HEX(dhash) FROM ad_images ORDER BY position'));
  ok('tückisch text', sql("SELECT LPAD(LOWER(HEX(title_hash)),16,'0'), LOWER(HEX(desc_hash)) FROM ads") === '3e185898f8180d0d\t1e999999999999ff');
  for (const h of tueckisch) {
    r = await check({ adId: '100009', sellerHash: S2, imageHashes: [h], descHash: '1e999999999999ff', titleHash: '3e185898f8180d0d', category: 'K', share: false });
    ok('tückisch suchen ' + h, r.s === 200 && r.j.data.imageMatches[0]?.distance === 0 && r.j.data.textMatches[0]?.distance === 0 && r.j.data.priceCount === 1, r.t);
  }
  // Zufällige Hashes, viele mit "e" an früher Stelle
  const crypto = require('crypto');
  let falsch = 0;
  for (let runde = 0; runde < 10; runde++) {
    sql('DELETE FROM rate_limit; DELETE FROM ads');
    const zufall = Array.from({ length: 20 }, (_, i) => { const h = crypto.randomBytes(8).toString('hex'); return i % 2 ? (i % 10) + 'e' + h.slice(2) : h; });
    await check({ imageHashes: zufall });
    if (sql("SELECT LPAD(LOWER(HEX(dhash)),16,'0') FROM ad_images ORDER BY position") !== zufall.join('\n')) falsch++;
  }
  ok('200 zufällige exakt', falsch === 0, falsch);
  sql('DELETE FROM rate_limit; DELETE FROM ads');

  const T = '00ff00ff00ff00ff';
  const KAT = 'Haus > Möbel';
  const preise = [10000, 30000, 20000, 50000, 40000];
  for (let i = 0; i < preise.length; i++) await check({ adId: '20000' + i + '0', sellerHash: String(3 + i).repeat(64), titleHash: T, category: KAT, priceCents: preise[i] });
  await check({ adId: '2000090', sellerHash: S1, titleHash: T, category: KAT, priceCents: 1 });
  await check({ adId: '2000091', sellerHash: S2, titleHash: 'ff00ff00ff00ff00', category: KAT, priceCents: 1 });
  await check({ adId: '2000092', sellerHash: S2, titleHash: T, category: 'Haus > Garten', priceCents: 1 });
  await check({ adId: '2000093', sellerHash: S2, titleHash: T, category: KAT, priceCents: null });
  await check({ adId: '2000094', sellerHash: S2, titleHash: T, category: KAT, priceCents: 0 });
  await check({ adId: '2000096', sellerHash: S2, titleHash: '00ff00ff00ff00fe', category: KAT, priceCents: 1 });
  r = await check({ adId: '2999999', sellerHash: S1, titleHash: T, category: KAT, priceCents: 100, share: false });
  ok('median', r.j.data.priceMedian === 30000 && r.j.data.priceCount === 5, r.j.data);
  await check({ adId: '2000095', sellerHash: S2, titleHash: T, category: KAT, priceCents: 60000 });
  r = await check({ adId: '2999999', sellerHash: S1, titleHash: T, category: KAT, share: false });
  ok('median gerade', r.j.data.priceMedian === 35000 && r.j.data.priceCount === 6, r.j.data);
  r = await check({ imageHashes: Array(20).fill(0).map((_, i) => i.toString(16).padStart(16, 'a')) });
  ok('20 bilder', r.s === 200 && sql('SELECT COUNT(*) FROM ad_images') === '20', r.t);

  sql("UPDATE ads SET last_seen = NOW() - INTERVAL 366 DAY WHERE ad_id='100001'; UPDATE ads SET last_seen = NOW() - INTERVAL 364 DAY WHERE ad_id='2000000'; INSERT INTO rate_limit VALUES (REPEAT('a',64), 1000, 5)");
  const vor = Number(sql('SELECT COUNT(*) FROM ads'));
  const aus = execFileSync(PHP, [CLEANUP]).toString().trim();
  ok('cleanup', Number(sql('SELECT COUNT(*) FROM ads')) === vor - 1 && sql('SELECT COUNT(*) FROM ad_images') === '0' && sql('SELECT COUNT(*) FROM rate_limit WHERE window_start=1000') === '0', aus);
  console.log(aus);

  // Verkäufer je Foto
  sql('DELETE FROM rate_limit; DELETE FROM ads');
  const A = '1234567890abcdef';
  const Bh = 'fedcba0987654321';
  const V = (z) => z.repeat(64);
  await check({ adId: '300001', sellerHash: V('3'), imageHashes: [A, Bh] });
  await check({ adId: '300002', sellerHash: V('3'), imageHashes: [A] });
  await check({ adId: '300003', sellerHash: V('4'), imageHashes: [Bh] });
  await check({ adId: '300004', sellerHash: S1, imageHashes: [A] });
  r = await check({ adId: '399999', sellerHash: S1, imageHashes: [A, Bh, A], share: false });
  const m = Object.fromEntries(r.j.data.imageMatches.map((x) => [x.adId, x]));
  ok('priceCents in Foto-Treffern', m['300001'].priceCents === null && 'priceCents' in m['300001'], m['300001']);
  ok('sellerRef gleich je Verkäufer', m['300001'].sellerRef === m['300002'].sellerRef && m['300001'].sellerRef !== m['300003'].sellerRef && m['300004'].sameSeller === true, r.j.data.imageMatches);
  ok('photos je Anzeige', JSON.stringify(m['300001'].photos) === JSON.stringify([A, Bh]) && JSON.stringify(m['300002'].photos) === JSON.stringify([A]) && JSON.stringify(m['300003'].photos) === JSON.stringify([Bh]), r.j.data.imageMatches);
  ok('kein Verkäufer-Hash in der Antwort', !r.t.includes(V('3')) && !r.t.includes('seller_hash'));
  const werte = Array.from({ length: 80 }, (_, i) => "('kleinanzeigen','" + (400000 + i) + "',REPEAT('5',64))").join(',');
  sql("DELETE FROM ads; DELETE FROM rate_limit; INSERT INTO ads (platform, ad_id, seller_hash) VALUES " + werte + ",('kleinanzeigen','499999',REPEAT('6',64))");
  sql("INSERT INTO ad_images (ad_ref, position, dhash) SELECT id, 0, CAST(CONV('" + A + "',16,10) AS UNSIGNED) ^ (ad_id = '499999') FROM ads");
  r = await check({ adId: '399999', sellerHash: S1, imageHashes: [A], share: false });
  ok('zweiter Verkäufer bleibt sichtbar', new Set(r.j.data.imageMatches.map((x) => x.sellerRef)).size === 2 && r.j.data.imageMatches.some((x) => x.adId === '499999'), r.j.data.imageMatches.length);
  sql('DELETE FROM ads; DELETE FROM rate_limit');
  for (let i = 0; i < 70; i++) { if (i % 50 === 0) sql('DELETE FROM rate_limit'); await check({ adId: String(500000 + i), sellerHash: i.toString(16).padStart(64, '0'), imageHashes: [A] }); }
  sql('DELETE FROM rate_limit');
  r = await check({ adId: '399998', sellerHash: S1, imageHashes: [A], share: false });
  ok('Antwort bleibt begrenzt', r.j.data.imageMatches.length === 50 && new Set(r.j.data.imageMatches.map((x) => x.sellerRef)).size === 50, r.j.data.imageMatches.length);

  // Wer war zuerst da? (first_seen)
  sql('DELETE FROM ads; DELETE FROM rate_limit');
  const F = 'abcdef0123456789';
  const zuerst = async (id, share = false) => (await check({ adId: id, sellerHash: S1, imageHashes: [F], share })).j.data.imageMatches[0];
  await check({ adId: '600002', sellerHash: S2, imageHashes: [F] });
  ok('noch unbekannt', (await zuerst('600001')).selfFirst === false);
  await check({ adId: '600001', sellerHash: S1, imageHashes: [F] });
  const setze = (a, b) => sql("UPDATE ads SET first_seen = NOW() - INTERVAL " + a + " DAY WHERE ad_id='600001'; UPDATE ads SET first_seen = NOW() - INTERVAL " + b + " DAY WHERE ad_id='600002'");
  setze(10, 2);
  ok('eigene älter', (await zuerst('600001')).selfFirst === true);
  ok('Gegenrichtung', (await check({ adId: '600002', sellerHash: S2, imageHashes: [F], share: false })).j.data.imageMatches[0].selfFirst === false);
  setze(2, 10);
  ok('eigene jünger', (await zuerst('600001')).selfFirst === false);
  sql("UPDATE ads SET first_seen = '2026-01-01 12:00:00'");
  ok('gleich alt', (await zuerst('600001')).selfFirst === false);
  setze(10, 2);
  const stand = sql("SELECT first_seen FROM ads WHERE ad_id='600001'");
  ok('erneutes Speichern', (await zuerst('600001', true)).selfFirst === true && sql("SELECT first_seen FROM ads WHERE ad_id='600001'") === stand);
  sql('DELETE FROM rate_limit');

  // ---------- Sammelabfrage checkImages ----------
  sql('DELETE FROM ads; DELETE FROM rate_limit');
  const sammel = (o, x = {}) => req('action=checkImages', { method: 'POST', body: JSON.stringify({ platform: 'kleinanzeigen', adId: '700000', sellerHash: S1, imageHashes: [A], excludeAdIds: [], ...o }), ...x });
  r = await req('action=checkImages');
  ok('sammel: 405', r.s === 405, r.s);
  r = await sammel({}, { origin: null });
  ok('sammel: ohne origin 403', r.s === 403);
  r = await sammel({}, { origin: 'https://evil.example' });
  ok('sammel: fremde origin 403', r.s === 403);
  r = await req('action=checkImages', { method: 'OPTIONS' });
  ok('sammel: preflight', r.s === 204, r.s);
  r = await sammel({}, { type: 'text/plain' });
  ok('sammel: 415', r.s === 415);
  for (const b of ['', '[]', '{}', 'x']) {
    r = await req('action=checkImages', { method: 'POST', body: b });
    ok('sammel: 400 ' + b, r.s === 400, r.t);
  }
  const viele = (n) => Array.from({ length: n }, (_, i) => crypto.createHash('sha256').update('h' + i).digest('hex').slice(0, 16));
  const nummern = (n) => Array.from({ length: n }, (_, i) => String(800000 + i));
  for (const [name, wert] of [['platform', 'ebay'], ['adId', 5], ['sellerHash', 'abc'], ['imageHashes', []], ['imageHashes', viele(51)], ['imageHashes', ['G'.repeat(16)]], ['imageHashes', 'x'],
    ['excludeAdIds', nummern(51)], ['excludeAdIds', ['1 OR 1=1']], ['excludeAdIds', [700001]], ['excludeAdIds', 'x'], ['excludeAdIds', { a: '700001' }]]) {
    r = await sammel({ [name]: wert });
    ok('sammel: invalid ' + name + ' ' + JSON.stringify(wert).slice(0, 30), r.s === 400 && r.j.error.includes(name), r.t);
  }
  sql('DELETE FROM rate_limit');
  r = await sammel({ imageHashes: viele(50), excludeAdIds: nummern(50) });
  ok('sammel: 50 Hashes und 50 IDs', r.s === 200 && JSON.stringify(r.j.data) === '{"imageMatches":[]}', r.t);
  r = await req('action=checkImages', { method: 'POST', body: JSON.stringify({ platform: 'kleinanzeigen', adId: '700000', sellerHash: S1, imageHashes: [A] }) });
  ok('sammel: excludeAdIds darf fehlen', r.s === 200, r.t);
  r = await sammel({ imageHashes: viele(51) });
  ok('check behält 20er-Grenze', (await check({ imageHashes: viele(21) })).s === 400);

  sql('DELETE FROM ads; DELETE FROM rate_limit');
  await check({ adId: '700001', sellerHash: V('3'), imageHashes: [A] });
  await check({ adId: '700002', sellerHash: S1, imageHashes: [A] });
  await check({ adId: '700003', sellerHash: V('4'), imageHashes: [A, Bh] });
  await check({ adId: '700000', sellerHash: V('5'), imageHashes: [A] });
  await check({ adId: '700004', sellerHash: V('6'), imageHashes: [Bh] });
  const stand0 = sql('SELECT COUNT(*), MAX(last_seen) FROM ads') + sql('SELECT COUNT(*) FROM ad_images');
  r = await sammel({ imageHashes: [A, Bh, A], excludeAdIds: ['700004', '700004'], share: true, titleHash: A });
  const s = Object.fromEntries(r.j.data.imageMatches.map((x) => [x.adId, x]));
  ok('sammel: Treffer ohne geöffnete und ausgeschlossene Anzeige', Object.keys(s).sort().join() === '700001,700002,700003', r.j.data);
  ok('sammel: gleicher Verkäufer markiert und zuletzt', s['700002'].sameSeller === true && !s['700001'].sameSeller && r.j.data.imageMatches.at(-1).adId === '700002', r.j.data);
  ok('sammel: Felder', JSON.stringify(Object.keys(s['700003']).sort()) === '["adId","distance","photos","sameSeller","sellerRef","simple"]' && JSON.stringify(s['700003'].photos) === JSON.stringify([A, Bh]), s['700003']);
  ok('sammel: sellerRef unterscheidet', s['700001'].sellerRef !== s['700003'].sellerRef);
  ok('sammel: kein Verkäufer-Hash', !r.t.includes(V('3')) && !r.t.includes(V('4')));
  ok('sammel: speichert nichts', sql('SELECT COUNT(*), MAX(last_seen) FROM ads') + sql('SELECT COUNT(*) FROM ad_images') === stand0);

  // 50 Fotos auf einmal, jedes bei genau einem anderen Verkäufer
  sql('DELETE FROM ads; DELETE FROM rate_limit');
  const fuenfzig = viele(50);
  const einfuegen = (zeilen) => {
    sql('INSERT INTO ads (platform, ad_id, seller_hash) VALUES ' + zeilen.map((z) => "('kleinanzeigen','" + z.id + "',SHA2('" + z.verkaeufer + "',256))").join(','));
    sql('INSERT INTO ad_images (ad_ref, position, dhash) SELECT a.id, 0, CAST(CONV(q.h,16,10) AS UNSIGNED) FROM ads a JOIN (' + zeilen.map((z) => "SELECT '" + z.id + "' AS i, '" + z.hash + "' AS h").join(' UNION ALL ') + ') q ON q.i = a.ad_id');
  };
  einfuegen(fuenfzig.map((hash, i) => ({ id: String(710000 + i), verkaeufer: 'v' + i, hash })));
  r = await sammel({ imageHashes: fuenfzig });
  ok('sammel: alle 50 Treffer', r.j.data.imageMatches.length === 50 && new Set(r.j.data.imageMatches.flatMap((x) => x.photos)).size === 50, r.j.data.imageMatches.length);
  // 50 Herstellerfotos bei je 15 Verkäufern: jedes Foto behält mehrere Verkäufer
  sql('DELETE FROM ads; DELETE FROM rate_limit');
  einfuegen(fuenfzig.flatMap((hash, i) => Array.from({ length: 15 }, (_, k) => ({ id: String(720000 + i * 20 + k), verkaeufer: i + '-' + k, hash }))));
  r = await sammel({ imageHashes: fuenfzig });
  const jeFoto = fuenfzig.map((h) => new Set(r.j.data.imageMatches.filter((x) => x.photos.includes(h)).map((x) => x.sellerRef)).size);
  ok('sammel: je Foto höchstens 10, mindestens 2 Verkäufer', Math.min(...jeFoto) >= 2 && r.j.data.imageMatches.length <= 500, [Math.min(...jeFoto), Math.max(...jeFoto), r.j.data.imageMatches.length]);
  // Viele Kopien eines Verkäufers verdrängen den zweiten nicht
  sql('DELETE FROM ads; DELETE FROM rate_limit');
  einfuegen([...Array.from({ length: 40 }, (_, k) => ({ id: String(730000 + k), verkaeufer: 'a', hash: A })), { id: '739999', verkaeufer: 'b', hash: A.slice(0, 15) + 'e' }]);
  r = await sammel({ imageHashes: [A] });
  ok('sammel: zweiter Verkäufer bleibt sichtbar', new Set(r.j.data.imageMatches.map((x) => x.sellerRef)).size === 2, r.j.data.imageMatches.length);
  // 0.7.0: Preise über die Variante (Titelwort-Hashes)
  sql('DELETE FROM ads; DELETE FROM rate_limit');
  const titelAd = (adId, seller, titel, priceCents, category = 'Elektronik > Konsolen') =>
    check({ adId, sellerHash: seller, priceCents, category, titleWords: W(titel) });
  const S3 = '3'.repeat(64);
  const S4 = '4'.repeat(64);
  await titelAd('200001', S2, 'Nintendo Switch 2 Zelda Edition', 62000);
  await titelAd('200002', S3, 'Switch 2 40 Jahre Zelda Edition inkl. Ocarina', 65000);
  await titelAd('200003', S4, 'Switch 2 Konsole mit Zelda Ocarina', 49000);
  await titelAd('200004', '5'.repeat(64), 'Tausche Switch 2 Zelda Edition', 60000);
  await titelAd('200005', S1, 'Switch 2 Zelda Edition', 50000);
  await titelAd('200006', '6'.repeat(64), 'Switch 2 Zelda Edition', 61000, 'Videospiele');
  await titelAd('200007', '7'.repeat(64), 'Switch 2 Zelda Edition', null);
  ok('titelwörter gespeichert', sql('SELECT COUNT(*) FROM ad_words') === String(5 + 8 + 6 + 5 + 4 + 4 + 4), sql('SELECT COUNT(*) FROM ad_words'));
  const variante = W('switch 2 zelda edition');
  r = await check({ adId: '300001', share: false, category: 'Elektronik > Konsolen', variantWords: variante, excludeWords: W('tausch tausche suche') });
  const ids = (x) => x.j.data.variantPrices.map((p) => p.adId).sort().join();
  ok('variante: nur passende fremde Anzeigen', r.s === 200 && ids(r) === '200001,200002', r.t);
  ok('variante: preise', JSON.stringify(r.j.data.variantPrices.find((p) => p.adId === '200002')) === '{"adId":"200002","priceCents":65000}', r.t);
  r = await check({ adId: '300001', share: false, category: 'Elektronik > Konsolen', variantWords: variante });
  ok('variante: ohne Ausschluss auch Tausch', ids(r) === '200001,200002,200004', r.t);
  r = await check({ adId: '300001', share: false, category: 'Elektronik > Konsolen' });
  ok('ohne variante: leer', r.s === 200 && r.j.data.variantPrices.length === 0, r.t);
  r = await check({ adId: '300001', share: false, category: null, variantWords: variante });
  ok('ohne kategorie: leer', r.s === 200 && r.j.data.variantPrices.length === 0, r.t);
  r = await check({ adId: '200001', sellerHash: S2, share: false, category: 'Elektronik > Konsolen', variantWords: variante });
  ok('variante: eigene Anzeige und eigener Verkäufer nie', ids(r) === '200002,200004,200005', r.t);
  // Neuer Titel ersetzt die Wörter
  await titelAd('200001', S2, 'Nintendo Switch 2 Konsole', 45000);
  r = await check({ adId: '300001', share: false, category: 'Elektronik > Konsolen', variantWords: variante, excludeWords: W('tausche') });
  ok('variante: geänderter Titel zählt nicht mehr', ids(r) === '200002', r.t);
  // Ohne Titelwörter (ältere Erweiterung) bleiben die alten erhalten
  await check({ adId: '200002', sellerHash: S3, priceCents: 66000, category: 'Elektronik > Konsolen' });
  r = await check({ adId: '300001', share: false, category: 'Elektronik > Konsolen', variantWords: variante, excludeWords: W('tausche') });
  ok('variante: alte Wörter bleiben, neuer Preis', JSON.stringify(r.j.data.variantPrices) === '[{"adId":"200002","priceCents":66000}]', r.t);
  for (const [feld, wert] of [['variantWords', Array(9).fill('0'.repeat(16))], ['titleWords', Array(21).fill('0'.repeat(16))],
    ['excludeWords', Array(81).fill('0'.repeat(16))], ['variantWords', ['xyz']], ['titleWords', 'abc']]) {
    r = await check({ [feld]: wert, share: false });
    ok('invalid ' + feld, r.s === 400 && r.j.error.includes(feld), r.t);
  }
  sql("DELETE FROM ads WHERE ad_id = '200002'");
  ok('ad_words gelöscht mit Anzeige', sql("SELECT COUNT(*) FROM ad_words w LEFT JOIN ads a ON a.id = w.ad_ref WHERE a.id IS NULL") === '0');
  sql('DELETE FROM ads; DELETE FROM rate_limit');

  // 0.8.0: Satz-Fingerabdrücke
  sql('DELETE FROM ad_sentences; DELETE FROM rate_limit');
  const K1 = 'a'.repeat(64);
  const K2 = 'b'.repeat(64);
  const K3 = 'c'.repeat(64);
  const satzReq = (o) => req('action=sentences', { method: 'POST', body: JSON.stringify({ platform: 'kleinanzeigen', adId: '400001', sellerKey: K1, sentences: [], share: true, ...o }) });
  const H1 = '1111111111111111';
  const H2 = 'f0f0f0f0f0f0f0f0';
  const H3 = '3e18000000000e10';
  r = await satzReq({ sentences: [H1, H2] });
  ok('sätze: speichern, keine Treffer', r.s === 200 && JSON.stringify(r.j.data) === '{"sentenceMatches":[]}' && sql('SELECT COUNT(*) FROM ad_sentences') === '2', r.t);
  r = await satzReq({ adId: '400002', sellerKey: K2, sentences: [H1, H3] });
  ok('sätze: anderer Verkäufer findet H1', r.s === 200 && JSON.stringify(r.j.data.sentenceMatches) === '[{"hash":"1111111111111111","sellers":1,"adIds":["400001"]}]', r.t);
  r = await satzReq({ adId: '400003', sellerKey: K1, sentences: [H1, H2], share: false });
  const sm = Object.fromEntries(r.j.data.sentenceMatches.map((x) => [x.hash, x]));
  ok('sätze: eigener Verkäufer zählt nicht, H1 nur bei K2', sm[H1]?.sellers === 1 && sm[H1].adIds.join() === '400002' && !sm[H2], r.t);
  ok('sätze: ohne share nichts gespeichert', sql("SELECT COUNT(*) FROM ad_sentences WHERE ad_id = '400003'") === '0');
  ok('sätze: Hash mit e-Notation unverfälscht', sql(`SELECT COUNT(*) FROM ad_sentences WHERE sentence_hash = CAST(CONV('${H3}', 16, 10) AS UNSIGNED)`) === '1');
  // Textauszüge anderer Anzeigen (others) werden mit gespeichert
  r = await satzReq({ adId: '400004', sellerKey: K3, sentences: [H2], others: [{ adId: '400005', sellerKey: K2, sentences: [H2] }] });
  ok('sätze: others gespeichert und sofort gefunden', r.s === 200 && JSON.stringify(r.j.data.sentenceMatches) === '[{"hash":"f0f0f0f0f0f0f0f0","sellers":2,"adIds":["400005","400001"]}]', r.t);
  ok('sätze: others in der Tabelle', sql("SELECT seller_key FROM ad_sentences WHERE ad_id = '400005'") === K2);
  // Erneutes Speichern: kein Doppel, last_seen aktualisiert
  sql("UPDATE ad_sentences SET last_seen = '2025-01-01 00:00:00' WHERE ad_id = '400001'");
  await satzReq({ sentences: [H1] });
  ok('sätze: kein Doppel, last_seen neu', sql("SELECT COUNT(*) FROM ad_sentences WHERE ad_id = '400001' AND sentence_hash = CAST(CONV('1111111111111111', 16, 10) AS UNSIGNED)") === '1'
    && sql("SELECT COUNT(*) FROM ad_sentences WHERE ad_id = '400001' AND last_seen > '2026-01-01'") === '1');
  ok('sätze: alter Satz (H2) bleibt', sql("SELECT COUNT(*) FROM ad_sentences WHERE ad_id = '400001'") === '2');
  // Floskel: Zählung über viele Verkäufer
  for (let i = 0; i < 12; i++) await satzReq({ adId: String(410000 + i), sellerKey: (i.toString(16) + 'd'.repeat(63)).slice(0, 64), sentences: ['abcdefabcdefabcd'] });
  r = await satzReq({ adId: '420000', sellerKey: K3, sentences: ['abcdefabcdefabcd'], share: false });
  ok('sätze: Zahl der Verkäufer (Floskel erkennbar)', r.j.data.sentenceMatches[0]?.sellers === 12 && r.j.data.sentenceMatches[0].adIds.length === 3, r.t);
  // Validierung
  for (const [feld, wert] of [['sentences', Array(31).fill('0'.repeat(16))], ['sentences', ['xyz']], ['sellerKey', 'abc'], ['share', 'ja'],
    ['others', Array(41).fill({ adId: '400009', sellerKey: K2, sentences: [] })], ['others', [{ adId: 'x', sellerKey: K2, sentences: [] }]],
    ['others', [{ adId: '400009', sellerKey: K2, sentences: Array(9).fill('0'.repeat(16)) }]], ['others', [{ adId: '400009', sellerKey: 'x', sentences: [] }]],
    ['others', [['400009']]], ['adId', '12']]) {
    r = await satzReq({ [feld]: wert });
    ok(`sätze invalid ${feld}`, r.s === 400 && r.j.error.includes(feld.replace('others', 'others')), r.t);
  }
  r = await req('action=sentences', { method: 'GET' });
  ok('sätze: GET 405', r.s === 405);
  r = await req('action=sentences', { method: 'POST', origin: 'https://evil.example', body: '{}' });
  ok('sätze: fremde Herkunft 403', r.s === 403);
  // Aufräumen nach 365 Tagen
  sql("UPDATE ad_sentences SET last_seen = '2025-01-01 00:00:00' WHERE ad_id = '400002'");
  const aufraeumen = execFileSync(PHP, [CLEANUP]).toString();
  ok('cleanup: alte Satz-Hashes gelöscht', /Satz-Hashes/.test(aufraeumen) && sql("SELECT COUNT(*) FROM ad_sentences WHERE ad_id = '400002'") === '0', aufraeumen);
  sql('DELETE FROM ad_sentences; DELETE FROM rate_limit');

  // 0.10.0: Marktpreis erst ab 2 verschiedenen Nutzern mit höchstens 15 % Abstand
  sql('DELETE FROM market_reports; DELETE FROM rate_limit');
  const Q = '00ab00ab00ab00ab';
  const marktReq = (o) => req('action=market', { method: 'POST', body: JSON.stringify({ platform: 'kleinanzeigen', queryHash: Q, share: false, ...o }) });
  // Weitere Nutzer: Meldung direkt in der Datenbank (lokal kommen alle Anfragen von 127.0.0.1)
  const fremd = (melder, median, anzahl, q = Q, alterStunden = 0) => sql(`INSERT INTO market_reports (platform, query_hash, reporter_hash, median_cents, price_count, reported_at) VALUES ('kleinanzeigen', CAST(CONV('${q}', 16, 10) AS UNSIGNED), '${melder.repeat(64).slice(0, 64)}', ${median}, ${anzahl}, CURRENT_TIMESTAMP - INTERVAL ${alterStunden} HOUR) ON DUPLICATE KEY UPDATE median_cents = VALUES(median_cents), reported_at = VALUES(reported_at)`);
  r = await marktReq({});
  ok('markt: unbekannt → null', r.s === 200 && JSON.stringify(r.j.data) === '{"market":null}', r.t);
  r = await marktReq({ share: true, median: 62000, count: 16 });
  ok('markt: eine Meldung wird nicht ausgeliefert', r.s === 200 && r.j.data.market === null, r.t);
  ok('markt: Meldung mit IP-Hash gespeichert', /^[0-9a-f]{64}$/.test(sql('SELECT reporter_hash FROM market_reports LIMIT 1')) && sql('SELECT reporter_hash FROM market_reports LIMIT 1') !== '127.0.0.1');
  r = await marktReq({ share: true, median: 64000, count: 12 });
  ok('markt: derselbe Nutzer zählt nur einmal', r.j.data.market === null && sql('SELECT COUNT(*) FROM market_reports') === '1', r.t);
  fremd('b', 90000, 8);
  r = await marktReq({});
  ok('markt: zweiter Nutzer, aber > 15 % Abstand → null', r.j.data.market === null, r.t);
  fremd('c', 70000, 10);
  r = await marktReq({});
  ok('markt: 64.000 und 70.000 (9 %) → Mittelwert', JSON.stringify([r.j.data.market?.median, r.j.data.market?.count, r.j.data.market?.reporters]) === '[67000,11,2]', r.t);
  fremd('d', 66000, 14);
  r = await marktReq({});
  ok('markt: größte Gruppe (3 Nutzer)', JSON.stringify([r.j.data.market?.median, r.j.data.market?.reporters]) === '[66667,3]', r.t);
  // Ein Ausreißer (falsche Meldung) verändert nichts
  fremd('e', 5000, 30);
  r = await marktReq({});
  ok('markt: Ausreißer ändert nichts', r.j.data.market?.median === 66667 && r.j.data.market.reporters === 3, r.t);
  // Grenze 15 %: 100.000 und 115.000 ja, 115.001 nein
  const Q2 = '00cd00cd00cd00cd';
  fremd('f', 100000, 5, Q2);
  fremd('g', 115001, 5, Q2);
  r = await marktReq({ queryHash: Q2 });
  ok('markt: 15,001 % → null', r.j.data.market === null, r.t);
  fremd('g', 115000, 5, Q2);
  r = await marktReq({ queryHash: Q2 });
  ok('markt: genau 15 % → Mittelwert', r.j.data.market?.median === 107500, r.t);
  // Alte Meldungen zählen nicht
  const Q3 = '00ef00ef00ef00ef';
  fremd('h', 50000, 5, Q3, 25);
  fremd('i', 51000, 5, Q3, 1);
  r = await marktReq({ queryHash: Q3 });
  ok('markt: Meldung älter als 24 h zählt nicht', r.j.data.market === null, r.t);
  ok('markt: ohne share nichts gespeichert', (await marktReq({ queryHash: Q3, share: false, median: 51000, count: 5 })).j.data.market === null
    && sql(`SELECT COUNT(*) FROM market_reports WHERE query_hash = CAST(CONV('${Q3}', 16, 10) AS UNSIGNED)`) === '2');
  for (const [name, o] of [['count unter 5', { share: true, median: 100, count: 4 }], ['count über 500', { share: true, median: 100, count: 501 }],
    ['median 0', { share: true, median: 0, count: 5 }], ['median Text', { share: true, median: '100', count: 5 }],
    ['median ohne count', { share: true, median: 100 }], ['queryHash', { queryHash: 'xyz' }], ['share', { share: 'ja' }]]) {
    r = await marktReq(o);
    ok('markt invalid ' + name, r.s === 400, r.t);
  }
  r = await req('action=market', { method: 'POST', origin: 'https://evil.example', body: '{}' });
  ok('markt: fremde Herkunft 403', r.s === 403);
  sql('UPDATE market_reports SET reported_at = CURRENT_TIMESTAMP - INTERVAL 3 DAY');
  const aufr = execFileSync(PHP, [CLEANUP]).toString();
  ok('cleanup: alte Meldungen gelöscht', sql('SELECT COUNT(*) FROM market_reports') === '0', aufr);
  sql('DELETE FROM market_reports; DELETE FROM rate_limit');

  // Laufzeit bei 50 Hashes gegen 50.000 gespeicherte Fotos
  sql('DELETE FROM ads; DELETE FROM rate_limit');
  sql("SET SESSION cte_max_recursion_depth = 100000; INSERT INTO ads (platform, ad_id, seller_hash) WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 50000) SELECT 'kleinanzeigen', 900000 + i, SHA2(i, 256) FROM n");
  sql('INSERT INTO ad_images (ad_ref, position, dhash) SELECT id, 0, CAST(CONV(SUBSTRING(SHA2(ad_id,256),1,16),16,10) AS UNSIGNED) FROM ads');
  const start = Date.now();
  r = await sammel({ imageHashes: fuenfzig });
  console.log('Sammelabfrage, 50 Hashes gegen 50.000 Fotos:', Date.now() - start, 'ms');
  ok('sammel: unter Last', r.s === 200, r.t.slice(0, 200));
  sql('DELETE FROM ads; DELETE FROM rate_limit');

  const rest = 60 - ((Date.now() / 1000) % 60);
  if (rest < 15) await new Promise((f) => setTimeout(f, rest * 1000 + 500));
  sql('DELETE FROM rate_limit');
  // ---------- Einfache Bildstruktur (simple, ab 1.8.0) ----------
  sql('DELETE FROM ads; DELETE FROM rate_limit');
  const EINFACH = 'fde5e8f0f0f0f0d0'; // 16 Bit-Wechsel
  const NORMAL = '9c969ef0d8585878'; // 25 Bit-Wechsel
  await check({ adId: '800001', sellerHash: S2, imageHashes: [EINFACH] });
  await check({ adId: '800002', sellerHash: V('5'), imageHashes: ['9d979ff1d9595978'] }); // Abstand 7 zu NORMAL, beide normal
  r = await check({ adId: '800099', sellerHash: S1, imageHashes: ['35e9e8f0f1f0f070'], share: false }); // Abstand 8 zu EINFACH
  let t = r.j.data.imageMatches.find((x) => x.adId === '800001');
  ok('simple: einfaches Foto bei Abstand 8 → markiert, Abstand und Foto bleiben sichtbar', t && t.simple === true && t.distance === 8 && t.photos.length === 1, t);
  r = await check({ adId: '800099', sellerHash: S1, imageHashes: [NORMAL], share: false });
  t = r.j.data.imageMatches.find((x) => x.adId === '800002');
  ok('simple: normale Fotos bei Abstand 7 → nicht markiert', t && t.simple === false && t.distance === 7, t);
  r = await check({ adId: '800099', sellerHash: S1, imageHashes: ['fde5e8f0f0f0f070'], share: false }); // Abstand 2
  t = r.j.data.imageMatches.find((x) => x.adId === '800001');
  ok('simple: einfaches Foto bei Abstand 2 → zählt', t && t.simple === false && t.distance === 2, t);
  // Anzeige passt über ein einfaches Paar (Abstand 8) und ein normales (Abstand 7): nur das normale zählt
  await check({ adId: '800003', sellerHash: V('6'), imageHashes: [EINFACH, '9d979ff1d9595978'] });
  r = await check({ adId: '800099', sellerHash: S1, imageHashes: ['35e9e8f0f1f0f070', NORMAL], share: false });
  t = r.j.data.imageMatches.find((x) => x.adId === '800003');
  ok('simple: gemischt → gültiges Paar zählt, nur dessen Foto und Abstand', t && t.simple === false && t.distance === 7 && JSON.stringify(t.photos) === JSON.stringify([NORMAL]), t);
  r = await req('action=checkImages', { method: 'POST', body: JSON.stringify({ platform: 'kleinanzeigen', adId: '800099', sellerHash: S1, imageHashes: ['35e9e8f0f1f0f070'], excludeAdIds: [] }) });
  t = r.j.data.imageMatches.find((x) => x.adId === '800001');
  ok('simple: auch bei checkImages', t && t.simple === true, t);
  // Backend 1.10.0: sehr einfache Fotos (≤ 12 Wechsel) nur bis 4, normale nur bis 8
  const SEHR = '7f2f7f3f3f3f7f7e'; // 11 Wechsel
  await check({ adId: '800004', sellerHash: V('7'), imageHashes: [SEHR] });
  r = await check({ adId: '800099', sellerHash: S1, imageHashes: ['7f2f7f3f3f3f7f61'], share: false }); // Abstand 5
  t = r.j.data.imageMatches.find((x) => x.adId === '800004');
  ok('sehr einfach: Abstand 5 → markiert', t && t.simple === true && t.distance === 5, t);
  r = await check({ adId: '800099', sellerHash: S1, imageHashes: ['7f2f7f3f3f3f7f71'], share: false }); // Abstand 4
  t = r.j.data.imageMatches.find((x) => x.adId === '800004');
  ok('sehr einfach: Abstand 4 → zählt', t && t.simple === false && t.distance === 4, t);
  await check({ adId: '800005', sellerHash: V('8'), imageHashes: [NORMAL] });
  r = await check({ adId: '800099', sellerHash: S1, imageHashes: ['9d979ff1d9595979'], share: false }); // Abstand 8
  t = r.j.data.imageMatches.find((x) => x.adId === '800005');
  ok('normal: Abstand 8 → zählt', t && t.simple === false && t.distance === 8, t);
  r = await check({ adId: '800099', sellerHash: S1, imageHashes: ['9d979ff1d9595b79'], share: false }); // Abstand 9
  t = r.j.data.imageMatches.find((x) => x.adId === '800005');
  ok('normal: Abstand 9 → markiert', t && t.simple === true && t.distance === 9, t);
  sql('DELETE FROM ads; DELETE FROM rate_limit');
  const st = [];
  for (let i = 0; i < 62; i++) { r = await req('action=health'); st.push(r.s); }
  ok('rate limit', st.slice(0, 60).every((s) => s === 200) && st[60] === 429 && st[61] === 429 && r.h.get('retry-after') === '60' && r.h.get('access-control-allow-origin') === O, st.slice(58));
  r = await req('action=check', { method: 'OPTIONS' });
  ok('preflight trotz limit', r.s === 204);
  ok('ip nur gehasht', /^[0-9a-f]{64}$/.test(sql('SELECT ip_hash FROM rate_limit LIMIT 1')));
  sql('DELETE FROM rate_limit; DELETE FROM ads');
  console.log(n - bad, '/', n, 'bestanden');
}).catch((fehler) => {
  console.log('ABBRUCH', fehler.stack);
  bad++;
}).finally(async () => {
  await UMGEBUNG.beende();
  process.exitCode = bad ? 1 : 0;
});
