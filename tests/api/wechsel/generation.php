<?php
// Nur Labor. Die Anwendung liest den lokalen Zustand und den Zeugen der gewählten DB.
// Kein Anlegen, Reparieren oder Ausweichen im Lesepfad.
declare(strict_types=1);

final class Generation
{
    private PDO $journal;
    public function __construct(bool $schreiben = false, bool $neu = false)
    {
        $pfad = __DIR__ . '/stand.sqlite';
        if ($neu) {
            if (!$schreiben || !($f = fopen($pfad, 'xb'))) throw new RuntimeException();
            fclose($f);
        }
        if (!is_file($pfad) || is_link($pfad)) throw new RuntimeException();
        $this->journal = new PDO('sqlite:' . $pfad, null, null, [
            PDO::SQLITE_ATTR_OPEN_FLAGS => $schreiben ? PDO::SQLITE_OPEN_READWRITE : PDO::SQLITE_OPEN_READONLY,
            PDO::ATTR_TIMEOUT => 2,
        ]);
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
        $s = $this->journal->query('SELECT quelle,generation,auftrag FROM stand WHERE id=1')->fetch(PDO::FETCH_ASSOC);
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

    public static function zeuge(PDO $db): string
    {
        return $db->query('SELECT wert FROM tcstand.zeuge WHERE id=1')->fetchColumn();
    }

    public static function freigabe(array &$cfg): string
    {
        try {
            $s = (new self())->lesen();
            $id = $s['quelle'];
            if ($s['auftrag'] !== '-') throw new RuntimeException();
            $pdo = Db::verbinde($cfg[$id]);
            if (self::zeuge($pdo) === "$id:+:" . $s['generation']) {
                // Kein zweiter Verbindungsaufbau zwischen Zeugenprüfung und Nutzdaten.
                $cfg[$id] = ['name'=>$cfg[$id]['name'], 'user'=>$cfg[$id]['user'], 'geprueft'=>$pdo];
                return $id;
            }
        } catch (Throwable) {
            // Keine internen Verbindungsfehler an HTTP, Cron oder Protokolle leiten.
        }
        throw new RuntimeException('Kein freigegebenes Ziel');
    }
}
