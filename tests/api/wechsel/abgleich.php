<?php
// Laborsteuerung, ausschließlich für die beiden gerade erzeugten Testprozesse.
declare(strict_types=1);
if (PHP_SAPI !== 'cli' || !is_file('test.json')) exit(2);
ini_set('display_errors', '0');
ini_set('log_errors', '0');
require __DIR__ . '/AbgleichDaten.php';
function sperre(string $datei) {
    $f = fopen($datei, 'r+b');
    muss(flock($f, LOCK_EX), 'Sperre');
    return $f;
}

function laborSnapshot(): void {
    // Die erste Welle einschließlich Cron muss NACH dem Snapshot abschließen.
    echo "SNAPSHOT\n";
    flush();
    for ($i = 0; !is_file('welle-ende'); $i++) {
        muss($i < 5000, 'Welle fehlt');
        usleep(2000);
    }
}
function laborFehler(PDO $von, PDO $nach): array {
    $alt = stand($nach);
    try {
        gleichziehen($von, $nach, true, null, static function ($punkt) use ($nach) {
            if ($punkt !== 'vorCommit') throw new LogicException('Fehlende Abweisung');
            $nach->exec('INSERT INTO ads SELECT * FROM ads LIMIT 1');
        });
    } catch (PDOException $e) {
        if ($e->errorInfo[1] !== 1062) throw $e;
        muss(stand($nach) === $alt, 'Unvollständiges Rollback');
        return ['abgewiesen'=>true];
    }
    throw new LogicException('Fehlende Abweisung');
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
        echo json_encode(gleichziehen($von, $nach, false, $modus === 'parallel' ? 'laborSnapshot' : null));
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
    $ergebnis = $modus === 'fehler' ? laborFehler($von, $nach) : gleichziehen($von, $nach, true);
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
