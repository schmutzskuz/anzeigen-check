<?php
// Laborsteuerung, ausschließlich für die beiden gerade erzeugten Testprozesse.
declare(strict_types=1);
if (PHP_SAPI !== 'cli' || !is_file('test.json')) exit(2);
ini_set('display_errors', '0');
ini_set('log_errors', '0');
const PK = ['ads'=>1, 'ad_images'=>1, 'ad_words'=>2, 'ad_sentences'=>3, 'market_reports'=>3,
    'feedback'=>1, 'general_feedback'=>1, 'testers'=>1, 'rate_limit'=>2];
const AUTO = ['ads','ad_images','feedback','general_feedback','testers'];

function muss(bool $ok, string $test): void {
    if (!$ok) throw new LogicException($test);
}
function sperre(string $datei) {
    $f = fopen($datei, 'r+b');
    muss(flock($f, LOCK_EX), 'Sperre');
    return $f;
}
function stand(PDO $db, bool $parallel = false): array {
    $db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    $db->exec('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
    if ($parallel) {
        // Die erste Welle einschließlich Cron muss NACH dem Snapshot abschließen.
        echo "SNAPSHOT\n";
        flush();
        for ($i = 0; !is_file('welle-ende'); $i++) {
            muss($i < 5000, 'Welle fehlt');
            usleep(2000);
        }
    }
    $daten = [];
    foreach (PK as $t => $breite) {
        $daten[$t] = [];
        foreach ($db->query("SELECT * FROM $t ORDER BY " . implode(',', range(1, $breite))) as $row) {
            // PHP-Serialisierung nur im Arbeitsspeicher. Enthält auch Nullwerte und Binärdaten.
            $key = serialize(array_slice($row, 0, $breite));
            $daten[$t][$key] = $row;
        }
    }
    $db->commit();
    return $daten;
}
function folge(PDO $db): array {
    return $db->query("SELECT TABLE_NAME,AUTO_INCREMENT FROM information_schema.TABLES
        WHERE TABLE_SCHEMA=DATABASE() AND AUTO_INCREMENT IS NOT NULL ORDER BY TABLE_NAME")
        ->fetchAll(PDO::FETCH_KEY_PAIR);
}
function pruefe(PDO $db): void {
    foreach (['ad_images','ad_words'] as $t) {
        muss(!$db->query("SELECT 1 FROM $t c LEFT JOIN ads a ON a.id=c.ad_ref WHERE a.id IS NULL LIMIT 1")->fetchColumn(), 'Verwaist');
    }
}
function gleichziehen(PDO $von, PDO $nach, bool $fehler, bool $final, bool $parallel = false, ?callable $probe = null): array {
    $a = stand($von, $parallel);
    $b = stand($nach);
    $n = ['neu'=>0,'aktualisiert'=>0,'entfernt'=>0];
    $nach->beginTransaction();
    try {
        // Entfernte Kinder zuerst, dann Eltern. Bei Rückübertragung bleiben alte IDs erhalten.
        foreach (array_reverse(PK) as $t => $breite) {
            foreach (array_diff_key($b[$t], $a[$t]) as $alt) {
                $pk = array_slice($alt, 0, $breite);
                $wo = implode(' AND ', array_map(fn($k) => "$k=?", array_keys($pk)));
                $q = $nach->prepare("DELETE FROM $t WHERE $wo");
                $q->execute(array_values($pk));
                muss($q->rowCount() === 1, 'Fehlende Zeile');
                $n['entfernt']++;
            }
        }
        foreach (PK as $t => $breite) {
            foreach ($a[$t] as $key => $row) {
                $alt = $b[$t][$key] ?? null;
                if ($alt === $row) continue;
                $werte = array_values($row);
                if ($alt === null) {
                    $q = $nach->prepare("INSERT INTO $t VALUES (" . implode(',', array_fill(0, count($row), '?')) . ')');
                    $n['neu']++;
                } else {
                    $felder = array_map(fn($k) => "$k=?", array_keys($row));
                    $set = implode(',', array_slice($felder, $breite));
                    $wo = implode(' AND ', array_slice($felder, 0, $breite));
                    $q = $nach->prepare("UPDATE $t SET $set WHERE $wo");
                    $werte = array_merge(array_slice($werte, $breite), array_slice($werte, 0, $breite));
                    $n['aktualisiert']++;
                }
                $q->execute($werte);
                muss($q->rowCount() === 1, 'Schreibfehler');
            }
        }
        if ($fehler) {
            muss(array_sum($n) > 0, 'Fehlertest ohne Änderung');
            // Echte PK-Verletzung nach den Änderungen, noch vor COMMIT.
            $nach->exec('INSERT INTO ads SELECT * FROM ads LIMIT 1');
            throw new LogicException('Fehlende Abweisung');
        }
        if ($probe) $probe('vorCommit');
        $nach->commit();
        if ($probe) $probe('nachCommit');
    } catch (Throwable $e) {
        if ($nach->inTransaction()) $nach->rollBack();
        if (!$fehler || !($e instanceof PDOException) || $e->errorInfo[1] !== 1062) throw $e;
        muss(stand($nach) === $b, 'Unvollständiges Rollback');
        return ['abgewiesen'=>true];
    }
    if ($final) {
        // DDL impliziert Commit. Nur im gesperrten Laborziel und nie Zähler zurücksetzen.
        $soll = folge($von);
        $ist = folge($nach);
        muss(count($soll) === count(AUTO), 'Sequenzen');
        foreach (AUTO as $t) {
            muss(ctype_digit($soll[$t]) && isset($ist[$t]), 'Sequenzwert');
            if ($ist[$t] !== $soll[$t]) {
                muss((int)$ist[$t] < (int)$soll[$t] && (int)$soll[$t] < PHP_INT_MAX, 'Sequenz zu hoch');
                $nach->exec("ALTER TABLE $t AUTO_INCREMENT=" . $soll[$t]);
            }
        }
        muss(folge($nach) === $soll, 'Folgewerte');
        muss(stand($von) === $a, 'Späte Änderung');
    }
    muss(stand($nach) === $a, 'Vollvergleich');
    pruefe($nach);
    return $n;
}
function schreibtest(PDO $db, bool $erlaubt): void {
    try {
        $db->exec('UPDATE ads SET price_cents=price_cents WHERE 0');
        muss($erlaubt, 'Doppelter Schreibzugriff');
    } catch (PDOException $e) {
        if ($erlaubt || $e->errorInfo[1] !== 1142) throw $e;
    }
}
function api(array $cfg): PDO {
    return Db::verbinde($cfg);
}
if (defined('NUR_ABGLEICH')) return;
try {
    require 'src/Db.php';
    $cfg = json_decode(file_get_contents('test.json'), true, flags: JSON_THROW_ON_ERROR);
    $lauf = json_decode(stream_get_contents(STDIN), true, flags: JSON_THROW_ON_ERROR);
    $modus = $argv[1];
    $einzeln = sperre('abgleich');
    $a = file_get_contents('route');
    muss($a === 'a' || $a === 'b', 'Route');
    $b = $a === 'a' ? 'b' : 'a';
    foreach (['a','b'] as $id) {
        $c = $cfg[$id];
        muss($c['host'] === '127.0.0.1' && $c['port'] > 1024 && $c['name'] === 'tclabor', 'Ziel');
        $ctrl = array_merge($c, ['user'=>'abgleich','password'=>$lauf[$id]]);
        $p = api($ctrl);
        $p->setAttribute(PDO::ATTR_STRINGIFY_FETCHES, true);
        $p->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
        $verzeichnis = $p->query('SELECT @@datadir')->fetchColumn();
        muss(realpath($verzeichnis) === realpath('db-' . $id) && realpath($verzeichnis) !== false, 'Datadir');
        muss((int)$p->query("SELECT COUNT(*) FROM information_schema.tables WHERE TABLE_SCHEMA=DATABASE() AND ENGINE='InnoDB'")->fetchColumn() === 9, 'Tabellen');
        foreach (PK as $t => $zahl) {
            $ddl[$id][$t] = preg_replace('/ AUTO_INCREMENT=\d+/', '', $p->query("SHOW CREATE TABLE $t")->fetch(PDO::FETCH_NUM)[1]);
        }
        $db[$id] = $p;
        schreibtest(api($c), $id === $a);
    }
    muss($ddl['a'] === $ddl['b'], 'Schema');
    $von = $db[$a];
    $nach = $db[$b];
    if (in_array($modus, ['kopie','parallel'], true)) {
        echo json_encode(gleichziehen($von, $nach, false, false, $modus === 'parallel'));
        exit;
    }
    muss(in_array($modus, ['wechsel','fehler','zurueck'], true), 'Modus');
    $start = hrtime(true);
    $tor = sperre('tor');
    if ($modus === 'wechsel') touch('geschlossen');
    echo "TOR\n";
    flush();
    // Einmalige Testbarriere, damit die Probe eine wirklich blockierte Anfrage belegt.
    for ($i = 0; !is_file('stau-' . $modus); $i++) {
        muss($i < 3000, 'Kein Verkehr');
        usleep(1000);
    }
    $aktiv = sperre('aktiv');
    $leer = hrtime(true);
    // Bei unerwartetem Abbruch darf keine implizite Standardverbindung greifen.
    muss(file_put_contents('route', '-') === 1, 'Route sperren');
    // Erst beide API-Konten auf SELECT begrenzen. Keine vorhandene Sitzung übersehen.
    $rechte = 'INSERT,UPDATE,DELETE ON tclabor.*';
    $konto = "'anwendung'@'127.0.0.1'";
    $von->exec("REVOKE $rechte FROM $konto");
    foreach ($db as $id => $p) {
        muss(!(int)$p->query("SELECT COUNT(*) FROM information_schema.PROCESSLIST WHERE USER='anwendung'")->fetchColumn(), 'Altverbindung');
        schreibtest(api($cfg[$id]), false);
    }
    $ergebnis = gleichziehen($von, $nach, $modus === 'fehler', true);
    $ziel = $modus === 'fehler' ? $a : $b;
    if ($ziel === 'b') {
        muss((int)$db['b']->query("SELECT COUNT(*) FROM information_schema.INNODB_TABLESPACES_ENCRYPTION
            WHERE (NAME='innodb_system' OR NAME LIKE 'tclabor/%') AND ENCRYPTION_SCHEME=1
            AND MIN_KEY_VERSION>0 AND CURRENT_KEY_VERSION>0 AND ROTATING_OR_FLUSHING=0
            AND @@innodb_encrypt_tables='FORCE' AND @@innodb_encrypt_log=1")->fetchColumn() === 10, 'Verschlüsselung');
    }
    $db[$ziel]->exec("GRANT $rechte TO $konto");
    foreach ($db as $id => $p) schreibtest(api($cfg[$id]), $id === $ziel);
    muss(file_put_contents('route', $ziel) === 1, 'Route schreiben');
    $ende = hrtime(true);
    fclose($aktiv);
    fclose($tor);
    echo json_encode(['ziel'=>$ziel,'warten_ms'=>($leer-$start)/1e6,'gesamt_ms'=>($ende-$start)/1e6,
        'delta'=>$ergebnis,'php_peak'=>memory_get_peak_usage(true)]);
} catch (Throwable $e) {
    fwrite(STDERR, 'Laborstopp Zeile ' . $e->getLine() . ' Code ' . $e->getCode() .
        ($e instanceof PDOException ? ' SQL ' . ($e->errorInfo[1] ?? '') : '') . PHP_EOL);
    exit(1);
}
