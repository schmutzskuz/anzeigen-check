// Drei getrennte Starts desselben abgeschotteten Containers und ein frisches Ersatzziel.
'use strict';
const fs = require('node:fs');
const { spawn, spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { once } = require('node:events');
module.exports = async function ({ neuaufbau, muss, datei, neu, lies, zufall, lauf, opt, php,
  entsperrung, openssl, datenbank, bereit, sql, cfg, steuerung, phpStart, api, web, meldung, starten, cron, dauer }) {
  const phase = process.argv[2];
  const ersatz = phase === 'ersatz';
  muss(['start','weiter','aktiv','ersatz'].includes(phase) && neuaufbau === (ersatz || phase === 'start'), 'Bootreihenfolge');
  const lesen = p => JSON.parse(fs.readFileSync(datei(p), 'utf8'));
  const hash = buf => createHash('sha256').update(buf).digest('hex');
  const generation = zufall().slice(0, 32);
  if (neuaufbau) {
    for (const f of ['generation.php','umschalten.php']) neu(f, lies('tests/api/wechsel/' + f));
    for (const f of ['tor','aktiv','abgleich']) neu(f, '');
    for (const id of ['a','b']) {
      neu(id + '.enc', lauf(openssl, ['enc','-aes-256-cbc','-salt','-md','sha1','-pass','file:' + entsperrung],
        '1;' + zufall() + '\n2;' + zufall() + '\n'));
    }
    cfg.steuerung = 'generation';
    neu('steuerung.json', JSON.stringify(steuerung));
  } else {
    Object.assign(cfg, lesen('test.json'));
    Object.assign(steuerung, lesen('steuerung.json'));
  }
  const db = { a: await datenbank('a'), b: await datenbank('b') };
  for (const [id,d] of Object.entries(db)) {
    if (!ersatz || id !== 'a') await bereit(d);
    if (neuaufbau) sql(d, "INSERT INTO tcstand.zeuge VALUES(1,'" + id + (id === 'a' ? ':+' : ':-') + ':' + generation + "')");
  }
  if (neuaufbau) neu('test.json', JSON.stringify(cfg));
  const stand = () => JSON.parse(lauf(php, ['-r', "require 'generation.php'; echo json_encode((new Generation())->lesen());"]));
  function steuere(art, erwartet, abbruch, sperre = false) {
    const r = spawnSync(php, ['umschalten.php', art], { ...opt, timeout: 15000,
      input: JSON.stringify({ ...steuerung, ...erwartet, abbruch }) });
    if (abbruch) return muss(r.signal === 'SIGKILL', 'Halt ' + abbruch + ' ' + r.stderr.toString().match(/Kontrollstopp [\w.]+ Zeile \d+( SQL \d+)?/)?.[0]);
    if (sperre) return muss(r.status === 1, 'Veralteter Auftrag');
    muss(r.status === 0, 'Steuerung ' + art + ' ' + r.stderr.toString().match(/Kontrollstopp [\w.]+ Zeile \d+( SQL \d+)?/)?.[0]);
    return JSON.parse(r.stdout);
  }
  if (neuaufbau && !ersatz) steuere('start', { generation });
  const signatur = d => hash(sql(d, 'USE tclabor;\n' +
    "SELECT TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX,COLUMN_NAME,NON_UNIQUE FROM information_schema.statistics WHERE table_schema=DATABASE() ORDER BY 1,2,3;\n" +
    "SELECT TABLE_NAME,COLUMN_NAME,REFERENCED_TABLE_NAME,REFERENCED_COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE table_schema=DATABASE() AND referenced_table_name IS NOT NULL ORDER BY 1,2;\n" +
    ['ads','ad_words','ad_images','ad_sentences','market_reports','testers','feedback','general_feedback','rate_limit']
      .map(t => 'SELECT * FROM ' + t + ' ORDER BY 1,2;').join('\n')));
  const kontrolliere = (id, n) => {
    const ergebnis = sql(db[id], 'SELECT ad_id,comment FROM tclabor.feedback ORDER BY ad_id');
    muss(ergebnis === Array.from({length:n}, (_,i) => (810001+i) + '\tTest ' + (i+1)).join('\n'), 'Bestätigte Meldungen ' + n);
  };
  if (ersatz) {
    const dump = fs.readFileSync('/dev/shm/wieder.sql');
    muss(hash(dump) === process.argv[3], 'Unvollständige Entschlüsselung');
    sql(db.a, 'USE tclabor;\n' + dump.toString());
    await bereit(db.a);
    muss(signatur(db.a) === process.argv[4], 'Vergleich Ersatz');
    kontrolliere('a', 14);
    // Erst nach Import, Datenvergleich und Verschlüsselungsprüfung eine Route anlegen.
    steuere('start', { generation });
    await phpStart();
    await api('a','health');
    console.log('Ersatz mit eigenen Schlüsseln, neun Tabellen verglichen, 14 Meldungen und API geprüft');
    return;
  }
  await phpStart();
  async function abgewiesen() {
    const r = await fetch(web[0] + 'health', { headers: { 'X-Labor':cfg.labor }, redirect:'manual', signal:AbortSignal.timeout(8000) });
    muss(r.status === 500 && (await r.json()).error === 'Kein freigegebenes Ziel' && !r.headers.has('x-labor-ziel'), 'Sperre');
    muss(!await cron(), 'Cron trotz Sperre');
  }
  async function schreibe(id, nr) {
    const antwort = await api(id, 'feedback', { ...meldung, adId:String(810000+nr), comment:'Test ' + nr });
    muss(antwort.gespeichert, 'Speichern');
  }
  async function halt(name) {
    console.log('Bereit für Containerabbruch', name, 'API erfolgreich', dauer.length);
    neu('bereit-' + name, '');
    await new Promise(() => {});
  }
  function fortsetzen() {
    const alt = stand();
    muss(alt.auftrag !== '-', 'Offener Auftrag');
    steuere('wechsel', alt, null, true);
    steuere('fortsetzen', { ...alt, auftrag:'unbekannt' }, null, true);
    const jetzt = steuere('fortsetzen', alt);
    muss(jetzt.generation === alt.auftrag && jetzt.quelle !== alt.quelle && jetzt.auftrag === '-', 'Fortsetzen');
    muss(signatur(db.a) === signatur(db.b), 'Unterschiede nach Wechsel');
    return jetzt;
  }
  if (phase === 'start') {
    // Ein veraltetes, ursprünglich gültiges Journal allein darf später keinen Zugang erlauben.
    neu('erste-kopie', fs.readFileSync(datei('stand.sqlite')));
    await Promise.all([schreibe('a',1),schreibe('a',2)]);
    steuere('wechsel', stand(), 'vorSperre');
    await api('a','health');
    kontrolliere('a',2);
  }
  if (phase === 'weiter') {
    await abgewiesen();
    const s = fortsetzen();
    muss(s.quelle === 'b', 'Neustart während Übernahme');
    kontrolliere('b', 7);
  }
  const punkte = ['gesperrt','entzogen','quelleZu','vorCommit','nachCommit','zielBereit','erteilt','vorFreigabe','freigegeben'];
  for (let i=phase === 'start' ? 0 : phase === 'weiter' ? 5 : 9; i<punkte.length; i++) {
    const alt = stand();
    await schreibe(alt.quelle, i+3);
    const punkt = punkte[i];
    steuere('wechsel', alt, punkt);
    if (punkt !== 'freigegeben') {
      await abgewiesen();
      kontrolliere(alt.quelle, i+3);
      if (punkt === 'nachCommit') await halt('start');
      fortsetzen();
    }
    const jetzt = stand();
    muss(jetzt.quelle !== alt.quelle && jetzt.auftrag === '-', 'Richtung');
    kontrolliere(jetzt.quelle,i+3);
    console.log('Abbruch geprüft', punkt);
  }
  if (phase === 'weiter') {
    await schreibe('b',12);
    await halt('weiter');
  }
  muss(stand().quelle === 'b', 'Aktive Datenbank nach Neustart');
  kontrolliere('b',12);
  await api('b','health');
  // Veraltetes Journal nur im gesperrten Labor simulieren.
  fs.renameSync(datei('stand.sqlite'), datei('aktuell'));
  fs.renameSync(datei('erste-kopie'), datei('stand.sqlite'));
  await abgewiesen();
  fs.renameSync(datei('stand.sqlite'), datei('abgewiesen'));
  fs.renameSync(datei('aktuell'), datei('stand.sqlite'));
  const beendet = once(db.b.prozess, 'close');
  db.b.prozess.kill('SIGKILL');
  await beendet;
  await abgewiesen();
  await starten(db.b,true,true);
  await abgewiesen();
  await starten(db.b,true);
  await bereit(db.b);
  kontrolliere('b',12);
  await Promise.all([schreibe('b',13),schreibe('b',14)]);
  const vor = stand();
  const kind = spawn(php, ['umschalten.php','wechsel'], { ...opt, timeout:15000 });
  const ende = once(kind,'close');
  kind.stdin.end(JSON.stringify({ ...steuerung, ...vor, warteprobe:true }));
  kind.stderr.resume();
  const zeichen = await Promise.race([once(kind.stdout,'data'),ende]);
  muss(zeichen[0]?.toString().trim() === 'TOR' && signatur(db.a) === signatur(db.b), 'Rückweg');
  steuere('wechsel', vor, null, true);
  const eingang = api('a','feedback',{ ...meldung, adId:'810014', comment:'Test 14' }, { 'X-Phase':'zurueck' });
  const [[code],antwort] = await Promise.all([ende,eingang]);
  muss(code === 0 && antwort.gespeichert && stand().quelle === 'a', 'Wartende Meldung');
  kontrolliere('a',14);
  await api('a','health');
  console.log('Altes Journal, DB-Ausfall, falscher Schlüssel abgewiesen. Rückweg mit 14 bestätigten Meldungen geprüft');
  const dump = lauf('/usr/bin/mariadb-dump', [...db.a.client,'--single-transaction','--hex-blob','--quick',
    '--skip-triggers','--skip-add-drop-table','--skip-add-locks','tclabor']);
  const profil = fs.mkdtempSync('/dev/shm/export-');
  const gpg = spawnSync('/usr/bin/gpg', ['--no-options','--homedir',profil,'--batch','--no-tty','--no-autostart',
    '--cipher-algo','AES256','--recipient-file','/freigabe/empfaenger.gpg','--output','-','--encrypt'],
    { ...opt, input:dump, timeout:30000 });
  const grund = gpg.stderr?.toString().match(/Permission denied|No such file|No public key|Invalid value|No agent|No keyboxd|Unusable public key/i);
  muss(gpg.status === 0, 'GnuPG Export ' + (grund?.[0] || gpg.status));
  const paket = gpg.stdout;
  muss(paket.length > 100 && !paket.includes('Test 14'), 'Export');
  neu('extern.gpg',paket);
  neu('pruefung', [hash(paket),hash(dump),signatur(db.a)].join(' ') + '\n');
  console.log('Verschlüsselter Export für getrennten Empfänger erstellt');
};
