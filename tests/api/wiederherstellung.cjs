// Sicherungsprobe ausschließlich in der kurzlebigen MySQL-Testinstanz.
// Der Dump enthält nur Testwerte und verlässt den Arbeitsspeicher nicht.
const H = require('../hilfe.cjs');
const U = require('./umgebung.cjs');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const dump = U.MYSQL_BIN && path.join(U.MYSQL_BIN, process.platform === 'win32' ? 'mysqldump.exe' : 'mysqldump');
if (!dump || !fs.existsSync(dump)) H.ueberspringe('mysqldump fehlt');
const sql = U.mysql;
let anzahl = 0;
function gleich(ist, soll) {
  assert.deepEqual(ist, soll);
  anzahl++;
}

async function probe() {
  const { backend } = await U.starte();
  gleich(fs.realpathSync(sql('SELECT @@datadir').replaceAll('\\\\', '\\')),
    fs.realpathSync(path.resolve(backend, '../mysql-daten')));
  console.log('Isolierte MySQL-Version', sql('SELECT VERSION()'));
  const migration = fs.readFileSync(path.join(H.WURZEL, 'backend/migrations/1.12.0-ideen.sql'), 'utf8');
  // Bestand vor 1.12.0 mit synthetischen Fremdschlüsseln, Umlauten und Bewertungen.
  sql(`DROP TABLE general_feedback;
    INSERT INTO ads(platform,ad_id,seller_hash) VALUES ('kleinanzeigen','9000000001',REPEAT('b',64));
    INSERT INTO ad_images(ad_ref,position,dhash) VALUES (LAST_INSERT_ID(),0,17);
    INSERT INTO feedback(platform,ad_id,reporter_hash,client,version,verdict,score,reasons,snapshot)
      VALUES ('kleinanzeigen','9000000001',REPEAT('d',64),'android','1.7.1','passt',70,'[]','{}');
    INSERT INTO testers(email,lang) VALUES ('probe@example.invalid','de');
    INSERT INTO ad_words(ad_ref,word_hash) VALUES (1,18);
    INSERT INTO ad_sentences(platform,ad_id,sentence_hash,seller_key) VALUES ('kleinanzeigen','9000000001',19,REPEAT('c',64));
    INSERT INTO market_reports(platform,query_hash,reporter_hash,median_cents,price_count) VALUES ('kleinanzeigen',11,REPEAT('a',64),1600,8);
    UPDATE feedback SET comment='Prüfung ✓' WHERE id=1;`);
  const tabellen = ['ad_images','ad_sentences','ad_words','ads','feedback','market_reports','rate_limit','testers'];
  gleich(sql('SHOW TABLES').split('\n').sort(), tabellen);
  // mysqldump kann die von der Sortierung bereits festgelegte Zeichenkodierung
  // nach dem Import zusätzlich ausdrücklich nennen.
  const stand = db => [
    sql('USE ' + db + ';' + tabellen.map(t => 'SHOW CREATE TABLE ' + t + ';').join('\n'))
      .replaceAll('CHARACTER SET utf8mb4 COLLATE utf8mb4_', 'COLLATE utf8mb4_'),
    sql('USE ' + db + ';' + tabellen.map(t => 'SELECT * FROM ' + t + ';').join('\n')),
  ];
  const vorher = stand(U.DB);
  const sicherung = execFileSync(dump, ['--no-defaults', '--host=127.0.0.1', '--port=' + U.PORT_DB, '--user=root',
    '--single-transaction', '--quick', '--hex-blob', '--no-tablespaces', '--set-gtid-purged=OFF',
    '--default-character-set=utf8mb4', '--skip-add-drop-table', U.DB], { encoding:'utf8' });
  gleich((sicherung.match(/^CREATE TABLE /gm) || []).length, tabellen.length);
  sql('CREATE DATABASE ac_restore CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; USE ac_restore;\n' + sicherung);
  gleich(stand('ac_restore'), vorher);
  sql(migration);
  gleich(stand(U.DB), vorher);
  const struktur = sql('SHOW CREATE TABLE general_feedback');
  gleich(/UNIQUE KEY .uq_daily_slot. \(.daily_slot.\)/.test(struktur), true);
  gleich(/KEY .idx_general_created. \(.created_utc.\)/.test(struktur), true);
  sql("INSERT INTO general_feedback(category,message,created_utc) VALUES ('idee','Prüfung',UTC_TIMESTAMP())");
  sql(migration);
  gleich(sql('SELECT message FROM general_feedback'), 'Prüfung');
  gleich(stand(U.DB), vorher);
  gleich(stand('ac_restore'), vorher);
  console.log(anzahl + ' / ' + anzahl + ' bestanden');
}
probe().catch(fehler => {
  console.error('ABBRUCH', fehler.message.slice(0, 400));
  process.exitCode = 1;
}).finally(U.beende);
