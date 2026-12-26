<?php
// Nur als getrennt installierte, geprüfte CLI auf einem einzelnen Linux-Host.
declare(strict_types=1);
if (PHP_SAPI !== 'cli' || PHP_OS_FAMILY !== 'Linux' || posix_geteuid() !== 0) exit(2);
ini_set('display_errors', '0');
ini_set('log_errors', '0');
umask(0027);
require __DIR__ . '/Abgleich.php';
require __DIR__ . '/../src/Wechsel.php';

const ROLLEN = ['tc25_api','tc25_cron','tc25_export'];

function steuerzugang(string $seite): PDO {
    $socket = $seite === 'a' ? '/run/mysqld/mysqld.sock' : '/run/tagcheck-db/mariadb.sock';
    $datei = "/etc/tagcheck-wechsel/$seite.json";
    muss(is_file($datei) && !is_link($datei) && fileowner($datei) === 0 &&
        (fileperms($datei) & 07777) === 0600, 'Steuerdatei');
    $cfg = json_decode(file_get_contents($datei), true, flags: JSON_THROW_ON_ERROR);
    $db = new PDO("mysql:unix_socket=$socket;dbname=anzeigen_check;charset=utf8mb4",
        $cfg['user'], $cfg['password'], [
            PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES=>false, PDO::ATTR_STRINGIFY_FETCHES=>true,
            PDO::MYSQL_ATTR_MULTI_STATEMENTS=>false, PDO::ATTR_TIMEOUT=>3
        ]);
    Wechsel::herkunft($db, $seite);
    $db->exec("SET SESSION lock_wait_timeout=2, innodb_lock_wait_timeout=2, max_statement_time=5,
        sql_mode='STRICT_ALL_TABLES,NO_AUTO_VALUE_ON_ZERO', time_zone='+00:00'");
    // PROCESS ist für die unabhängige Prüfung der Sitzungen erforderlich.
    muss((bool)$db->query("SELECT 1 FROM information_schema.USER_PRIVILEGES
        WHERE REPLACE(GRANTEE,CHAR(39),'')=CURRENT_USER() AND PRIVILEGE_TYPE='PROCESS'")->fetchColumn(), 'Sicht');
    return $db;
}

function konten(PDO $db): array {
    $status = [];
    foreach (ROLLEN as $name) {
        $rows = $db->query("SELECT Host,COALESCE(JSON_UNQUOTE(JSON_EXTRACT(Priv,'$.account_locked')),'false') AS gesperrt
            FROM mysql.global_priv WHERE User='$name'")->fetchAll();
        muss(count($rows) === 1 && $rows[0]['Host'] === '127.0.0.1'
            && in_array($rows[0]['gesperrt'], ['0','1','true','false'], true), 'Kontozuordnung');
        $status[$name] = in_array($rows[0]['gesperrt'], ['1','true'], true);
    }
    return $status;
}

function schalte(PDO $db, bool $zu): void {
    foreach (konten($db) as $name => $ist) {
        if ($ist !== $zu) $db->exec("ALTER USER '$name'@'127.0.0.1' ACCOUNT " . ($zu ? 'LOCK' : 'UNLOCK'));
    }
    muss(!in_array(!$zu, konten($db), true), 'Kontosperre');
}

function ruhe(PDO $db): void {
    // ACCOUNT LOCK beendet keine bestehenden Verbindungen. Niemals Sitzungen abschießen.
    muss(!$db->query("SELECT COUNT(*) FROM information_schema.PROCESSLIST WHERE ID<>CONNECTION_ID()
        AND (DB IN ('anzeigen_check','tcstand') OR USER IN ('tc25_api','tc25_cron','tc25_export'))")->fetchColumn(), 'Restsitzung');
    muss(!$db->query("SELECT COUNT(*) FROM information_schema.INNODB_TRX t
        LEFT JOIN information_schema.PROCESSLIST p ON t.trx_mysql_thread_id=p.ID
        WHERE p.ID IS NULL AND t.trx_rows_modified>0")->fetchColumn(), 'Offene Transaktion');
}

function schemaStand(PDO $db): array {
    $namen = $db->query("SELECT TABLE_NAME FROM information_schema.TABLES
        WHERE TABLE_SCHEMA=DATABASE()")->fetchAll(PDO::FETCH_COLUMN);
    muss(count($namen) === count(PK) && !array_diff($namen, array_keys(PK)), 'Tabellen');
    muss(!$db->query("SELECT COUNT(*) FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA=DATABASE()")->fetchColumn(), 'Trigger');
    $ddl = [];
    foreach (PK as $t => $breite) {
        $sql = $db->query("SHOW CREATE TABLE $t")->fetchColumn(1);
        muss(str_contains($sql, 'ENGINE=InnoDB'), 'Engine');
        $ddl[$t] = preg_replace('/ AUTO_INCREMENT=[0-9]+/', '', $sql);
        $pk = $db->query("SELECT COLUMN_NAME FROM information_schema.STATISTICS
            WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='$t' AND INDEX_NAME='PRIMARY'
            ORDER BY SEQ_IN_INDEX")->fetchAll(PDO::FETCH_COLUMN);
        $felder = $db->query("SHOW COLUMNS FROM $t")->fetchAll(PDO::FETCH_COLUMN);
        muss($pk === array_slice($felder, 0, $breite), 'Primärschlüssel');
    }
    return $ddl;
}

function schutz(PDO $db): void {
    Wechsel::herkunft($db, 'b');
    $ist = $db->query("SELECT NAME FROM information_schema.INNODB_TABLESPACES_ENCRYPTION
        WHERE ENCRYPTION_SCHEME=1 AND MIN_KEY_VERSION>0 AND CURRENT_KEY_VERSION>0
        AND ROTATING_OR_FLUSHING=0")->fetchAll(PDO::FETCH_COLUMN);
    $soll = ['innodb_system','tcstand/zeuge'];
    foreach (PK as $t => $_) $soll[] = 'anzeigen_check/' . $t;
    muss(!array_diff($soll, $ist), 'Speicherschutz');
}

function marke(string $alt, string $neu, string $wert, bool $fortsetzen): void {
    $von = Wechsel::DIR . '/' . $alt;
    $nach = Wechsel::DIR . '/' . $neu;
    clearstatcache(true);
    muss(!is_link($von) && !is_link($nach), 'Markierung');
    if (file_exists($von)) {
        muss(is_file($von) && file_get_contents($von) === $wert && !file_exists($nach), 'Freigabe');
        muss(rename($von, $nach), 'Umbenennen');
    } else {
        muss($fortsetzen && is_file($nach) && file_get_contents($nach) === $wert, 'Fortsetzung');
    }
    $dir = fopen(Wechsel::DIR, 'r');
    muss(fsync($dir), 'Dauerhaftigkeit');
    fclose($dir);
}

try {
    $phase = 'Eingang';
    muss(count($argv) === 4, 'Parameter');
    [, $art, $alt, $neu] = $argv;
    muss(in_array($art, ['start','kopie','wechsel','fortsetzen'], true) && $alt !== $neu
        && preg_match('/^[a-f0-9]{32}$/D', $alt) && preg_match('/^[a-f0-9]{32}$/D', $neu), 'Auftrag');
    $weiter = $art === 'fortsetzen';
    $einzeln = Wechsel::sperre('abgleich', true, 0);
    $phase = 'Vorprüfung';
    $a = steuerzugang('a');
    $b = steuerzugang('b');
    schutz($b);
    muss(schemaStand($a) === schemaStand($b), 'Schema');
    $zeuge = Wechsel::zeuge($b);
    $markiert = $zeuge === "b:+:$neu";
    muss($zeuge === "b:-:$neu" || ($weiter && $markiert), 'Zeuge');
    if (!$markiert) {
        muss(!in_array(false, konten($b), true), 'Ziel offen');
        ruhe($b);
    }
    if (!$weiter) {
        muss(!in_array(true, konten($a), true) && file_get_contents(Wechsel::DIR.'/a.frei') === $alt
            && file_get_contents(Wechsel::DIR.'/b.bereit') === $neu && !file_exists(Wechsel::DIR.'/b.frei')
            && !file_exists(Wechsel::DIR.'/a.gesperrt'), 'Ausgangslage');
    }
    $journal = new Wechsel(true, $art === 'start');
    if ($art === 'start') {
        foreach (PK as $t => $_) muss(!$b->query("SELECT 1 FROM $t LIMIT 1")->fetchColumn(), 'Ziel belegt');
        $journal->start($alt);
    }
    $s = $journal->lesen();
    muss($s === ['quelle'=>'a','generation'=>$alt,'auftrag'=>$weiter ? $neu : '-'], 'Journal');
    if ($art === 'start') exit("A initialisiert\n");
    if ($art === 'kopie') {
        $phase = 'Vorabgleich';
        gleichziehen($a, $b, false);
        exit("Vorabgleich vollständig\n");
    }
    $phase = 'Entleerung';
    $tor = Wechsel::sperre('tor', true, 2000);
    $aktiv = Wechsel::sperre('aktiv', true, 2000);
    if (!$weiter) $journal->wechsel($s, 'a', $alt, $neu);
    $phase = 'Quellsperre';
    marke('a.frei', 'a.gesperrt', $alt, $weiter);
    if ($markiert) muss(!in_array(false, konten($a), true), 'Quelle offen');
    schalte($a, true);
    ruhe($a);
    ruhe($b);
    $phase = 'Endabgleich';
    if (!$markiert) {
        gleichziehen($a, $b, true);
        $q = $b->prepare('UPDATE tcstand.zeuge SET wert=? WHERE id=1 AND wert=?');
        $q->execute(["b:+:$neu", "b:-:$neu"]);
        muss($q->rowCount() === 1, 'Markierung');
    }
    // Nach einer Markierung niemals erneut kopieren, auch nach Absturz nicht.
    muss(Wechsel::zeuge($b) === "b:+:$neu" && stand($a) === stand($b)
        && folge($a) === folge($b) && schemaStand($a) === schemaStand($b), 'Gleichheit');
    pruefe($b);
    schutz($b);
    $phase = 'Freigabe';
    schalte($b, false);
    foreach (['api','cron'] as $rolle) Wechsel::rolle($rolle, 'b', $neu);
    muss(!in_array(false, konten($a), true), 'Quellsperre');
    ruhe($a);
    marke('b.bereit', 'b.frei', $neu, $weiter);
    $journal->wechsel(['quelle'=>'a','generation'=>$alt,'auftrag'=>$neu], 'b', $neu, '-');
    echo "B freigegeben\n";
} catch (Throwable $e) {
    fwrite(STDERR, "Wechsel gestoppt ($phase, Zeile " . $e->getLine() . ")\n");
    exit(1);
}
