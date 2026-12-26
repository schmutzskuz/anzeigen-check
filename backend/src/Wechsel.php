<?php
declare(strict_types=1);

/** Gemeinsames Journal nach M2.18d. Nur die getrennte CLI hat Schreibrechte. */
final class Wechsel
{
    public const DIR = '/var/lib/tagcheck-wechsel';
    private static array $laufendeZugriffe = [];

    private PDO $journal;
    public function __construct(bool $schreiben = false, bool $neu = false)
    {
        $pfad = self::DIR . '/stand.sqlite';
        if ($neu) {
            if (!$schreiben || !($f = fopen($pfad, 'xb'))) throw new RuntimeException();
            fclose($f);
        }
        if (!is_file($pfad) || is_link($pfad)) throw new RuntimeException();
        $this->journal = new PDO('sqlite:' . $pfad, null, null, [
            PDO::SQLITE_ATTR_OPEN_FLAGS => $schreiben ? PDO::SQLITE_OPEN_READWRITE : PDO::SQLITE_OPEN_READONLY,
            PDO::ATTR_TIMEOUT => 2,
        ]);
        $this->journal->exec('PRAGMA trusted_schema=OFF');
        if ($schreiben) {
            if ($this->journal->query('PRAGMA journal_mode=DELETE')->fetchColumn() !== 'delete') throw new RuntimeException();
            $this->journal->exec('PRAGMA synchronous=EXTRA');
            if ((int)$this->journal->query('PRAGMA synchronous')->fetchColumn() !== 3) throw new RuntimeException();
        }
        if ($neu) {
            $this->journal->exec("CREATE TABLE stand(id INTEGER PRIMARY KEY CHECK(id=1),
                quelle TEXT NOT NULL CHECK(quelle IN ('a','b')), generation TEXT NOT NULL, auftrag TEXT NOT NULL)");
        }
    }

    public function lesen(): array
    {
        $s = $this->journal->query('SELECT quelle,generation,auftrag FROM stand WHERE id=1
              AND (SELECT COUNT(*) FROM stand)=1')->fetch(PDO::FETCH_ASSOC);
        if (!$s || !in_array($s['quelle'], ['a','b'], true)
            || !preg_match('/^[a-f0-9]{32}$/D', $s['generation'])
            || !preg_match('/^(?:-|[a-f0-9]{32})$/D', $s['auftrag'])
            || $s['generation'] === $s['auftrag']) throw new RuntimeException();
        return $s;
    }

    public function start(string $generation): void
    {
        $this->journal->prepare("INSERT INTO stand VALUES(1,'a',?,'-')")->execute([$generation]);
    }

    public function wechsel(array $alt, string $ziel, string $generation, string $auftrag): void
    {
        $this->journal->beginTransaction();
        $q = $this->journal->prepare('UPDATE stand SET quelle=?,generation=?,auftrag=?
            WHERE id=1 AND quelle=? AND generation=? AND auftrag=?');
        $q->execute([$ziel, $generation, $auftrag, $alt['quelle'], $alt['generation'], $alt['auftrag']]);
        if ($q->rowCount() !== 1) throw new RuntimeException();
        $this->journal->commit();
    }


    public static function sperre(string $name, bool $exklusiv, int $warteMs)
    {
        $pfad = self::DIR . '/' . $name;
        if (!is_file($pfad) || is_link($pfad) || !($f = fopen($pfad, 'rb'))) throw new RuntimeException();
        $ende = hrtime(true) + $warteMs * 1000000;
        do {
            if (flock($f, ($exklusiv ? LOCK_EX : LOCK_SH) | LOCK_NB, $blockiert)) return $f;
            if (!$blockiert || !$warteMs) break;
            usleep(2000);
        } while (hrtime(true) < $ende);
        throw new RuntimeException();
    }

    public static function herkunft(PDO $db, string $seite): void
    {
        $ist = $db->query("SELECT @@port,@@datadir,DATABASE()")->fetch(PDO::FETCH_NUM);
        $ziel = $seite === 'a' ? [3306, '/var/lib/mysql/'] : [3307, '/var/lib/mysql-tagcheck/'];
        if ([(int)$ist[0], $ist[1]] !== $ziel || $ist[2] !== 'anzeigen_check') throw new RuntimeException();
        if ($seite === 'b' && !$db->query("SELECT @@innodb_encrypt_tables='FORCE'
            AND @@innodb_encrypt_log AND @@innodb_encrypt_temporary_tables AND @@encrypt_tmp_files
            AND @@encrypt_tmp_disk_tables AND NOT @@log_bin AND NOT @@general_log AND NOT @@slow_query_log
            AND @@innodb_flush_log_at_trx_commit=1")->fetchColumn()) throw new RuntimeException();
    }

    public static function zeuge(PDO $db): string
    {
        $wert = $db->query('SELECT wert FROM tcstand.zeuge WHERE id=1 AND (SELECT COUNT(*) FROM tcstand.zeuge)=1')->fetchColumn();
        if (!is_string($wert)) throw new RuntimeException();
        return $wert;
    }

    public static function rolle(string $rolle, string $seite, string $generation): PDO
    {
        $datei = self::DIR . "/$rolle-$seite.json";
        if (!is_file($datei) || is_link($datei) || fileowner($datei) !== 0 || (fileperms($datei) & 07777) !== 0640) {
            throw new RuntimeException();
        }
        $cfg = json_decode(file_get_contents($datei), true, flags: JSON_THROW_ON_ERROR);
        if ($cfg['generation'] !== $generation || !is_string($cfg['password']) || strlen($cfg['password']) < 32) {
            throw new RuntimeException();
        }
        $port = $seite === 'a' ? 3306 : 3307;
        $db = new PDO("mysql:host=127.0.0.1;port=$port;dbname=anzeigen_check;charset=utf8mb4",
            "tc25_$rolle", $cfg['password'], [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::ATTR_TIMEOUT => 3,
                PDO::MYSQL_ATTR_MULTI_STATEMENTS => false,
            ]);
        self::herkunft($db, $seite);
        if ($seite === 'b' && self::zeuge($db) !== "b:+:$generation") throw new RuntimeException();
        return $db;
    }

    public static function zugang(): PDO
    {
        $tor = self::sperre('tor', false, 2000);
        $aktiv = self::sperre('aktiv', false, 0);
        fclose($tor);
        $s = (new self())->lesen();
        if ($s['auftrag'] !== '-') throw new RuntimeException();
        $seite = $s['quelle'];
        $freigabe = self::DIR . "/$seite.frei";
        $gegenstelle = self::DIR . ($seite === 'a' ? '/b.frei' : '/a.frei');
        clearstatcache(true);
        if (is_link($freigabe) || !is_file($freigabe) || file_exists($gegenstelle)
            || is_link($gegenstelle) || file_get_contents($freigabe) !== $s['generation']) {
            throw new RuntimeException();
        }
        $db = self::rolle(PHP_SAPI === 'cli' ? 'cron' : 'api', $s['quelle'], $s['generation']);
        // Bis zum Ende des Requests halten, auch bei mehreren Transaktionen.
        self::$laufendeZugriffe[] = $aktiv;
        return $db;
    }
}
