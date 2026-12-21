<?php
// Isolierter Controller. Nur die CLI darf einen konkreten gesperrten Auftrag fortsetzen.
declare(strict_types=1);
if (PHP_SAPI !== 'cli' || !is_file('test.json')) exit(2);
define('NUR_ABGLEICH', true);
require 'abgleich.php';
require 'generation.php';
require 'src/Db.php';

function zeugeSetzen(PDO $db, string $von, string $nach): void {
    $q = $db->prepare('UPDATE tcstand.zeuge SET wert=? WHERE id=1 AND wert=?');
    $q->execute([$nach, $von]);
    muss($q->rowCount() === 1, 'Zeuge');
}
function haltepunkt(string $punkt): void {
    global $lauf;
    if (($lauf['abbruch'] ?? null) === $punkt) {
        posix_kill(getmypid(), 9);
        exit(3);
    }
}
try {
    $lauf = json_decode(stream_get_contents(STDIN), true, flags: JSON_THROW_ON_ERROR);
    $cfg = json_decode(file_get_contents('test.json'), true, flags: JSON_THROW_ON_ERROR);
    $einzeln = fopen('abgleich', 'rb');
    muss(flock($einzeln, LOCK_EX | LOCK_NB), 'Zweiter Controller');
    $neu = $argv[1] === 'start';
    $journal = new Generation(true, $neu);
    $s = $neu ? ['quelle'=>'a', 'generation'=>$lauf['generation'], 'auftrag'=>'-'] : $journal->lesen();
    $a = $s['quelle'];
    $b = $a === 'a' ? 'b' : 'a';
    $g = $s['generation'];
    $weiter = $s['auftrag'] !== '-';
    $t = $weiter ? $s['auftrag'] : bin2hex(random_bytes(16));
    muss($argv[1] === ($neu ? 'start' : ($weiter ? 'fortsetzen' : 'wechsel')), 'Modus');
    muss($lauf['generation'] === $g && (!$weiter || $lauf['auftrag'] === $t), 'Generationswechsel');
    foreach (['a','b'] as $id) {
        $c = $cfg[$id];
        muss($c['host'] === '127.0.0.1' && $c['port'] > 1024 && $c['name'] === 'tclabor', 'Ziel');
        $p = api(array_merge($c, ['user'=>'abgleich','password'=>$lauf[$id]]));
        $p->setAttribute(PDO::ATTR_STRINGIFY_FETCHES, true);
        $db[$id] = $p;
        $real = realpath($p->query('SELECT @@datadir')->fetchColumn());
        muss($real && $real === realpath('db-' . $id), 'Datadir');
        muss((int)$p->query('SELECT @@innodb_flush_log_at_trx_commit')->fetchColumn() === 1, 'Commit');
        muss((int)$p->query("SELECT COUNT(*) FROM information_schema.tables WHERE TABLE_SCHEMA=DATABASE() AND ENGINE='InnoDB'")->fetchColumn() === 9, 'Tabellen');
        foreach (PK as $tabelle => $zahl) {
            $ddl[$id][$tabelle] = preg_replace('/ AUTO_INCREMENT=\d+/', '', $p->query("SHOW CREATE TABLE $tabelle")->fetch(PDO::FETCH_NUM)[1]);
        }
    }
    muss($ddl['a'] === $ddl['b'], 'Schema');
    $tor = sperre('tor');
    $aktiv = sperre('aktiv');
    $von = $db[$a];
    $nach = $db[$b];
    $alt = Generation::zeuge($von);
    $ziel = Generation::zeuge($nach);
    $bereit = $ziel === "$b:+:$t";
    muss($alt === "$a:+:$g" || ($weiter && $alt === "$a:-:$t"), 'Quelle');
    muss($ziel === "$b:-:$g" || ($weiter && $bereit && $alt === "$a:-:$t"), 'Ziel');
    if (!$weiter) {
        schreibtest(api($cfg[$a]), true);
        schreibtest(api($cfg[$b]), false);
        if ($neu) {
            $journal->start($g);
            echo json_encode($journal->lesen());
            exit;
        }
        haltepunkt('vorSperre');
        $journal->wechsel($s, $a, $g, $t);
        $s = $journal->lesen();
    }
    haltepunkt('gesperrt');
    // Keine HTTP-Ausgabe vor dauerhaftem Abschluss. Sperren bleiben bis Prozessende erhalten.
    $rechte = 'INSERT,UPDATE,DELETE ON tclabor.*';
    $konto = "'anwendung'@'127.0.0.1'";
    foreach ($db as $id => $p) {
        try {
            api($cfg[$id])->exec('UPDATE ads SET price_cents=price_cents WHERE 0');
            muss($id === $a ? $alt === "$a:+:$g" : $bereit, 'Schreibrechte');
            $p->exec("REVOKE $rechte FROM $konto");
        } catch (PDOException $e) {
            if ($e->errorInfo[1] !== 1142) throw $e;
        }
        // Auch die gerade geschlossene PDO-Prüfverbindung kann kurz in PROCESSLIST bleiben.
        // Niemals eine Restsitzung übergehen oder beenden.
        $frist = hrtime(true) + 500_000_000;
        while ((int)$p->query("SELECT COUNT(*) FROM information_schema.PROCESSLIST WHERE USER='anwendung'")->fetchColumn()) {
            muss(hrtime(true) < $frist, 'Sitzung');
            usleep(5000);
        }
        schreibtest(api($cfg[$id]), false);
    }
    haltepunkt('entzogen');
    if ($alt === "$a:+:$g") zeugeSetzen($von, $alt, "$a:-:$t");
    haltepunkt('quelleZu');
    if (!$bereit) {
        gleichziehen($von, $nach, false, true, false, 'haltepunkt');
        zeugeSetzen($nach, $ziel, "$b:+:$t");
    }
    // Bei bereits markiertem Ziel niemals den alten Stand darüberkopieren.
    muss(stand($von) === stand($nach) && folge($von) === folge($nach), 'Abweichung');
    pruefe($nach);
    muss(Generation::zeuge($von) === "$a:-:$t" && Generation::zeuge($nach) === "$b:+:$t", 'Zielauswahl');
    muss((int)$nach->query("SELECT COUNT(*) FROM information_schema.INNODB_TABLESPACES_ENCRYPTION
        WHERE (NAME='innodb_system' OR NAME LIKE 'tclabor/%') AND ENCRYPTION_SCHEME=1
        AND MIN_KEY_VERSION>0 AND CURRENT_KEY_VERSION>0 AND ROTATING_OR_FLUSHING=0
        AND @@innodb_encrypt_tables='FORCE' AND @@innodb_encrypt_log=1")->fetchColumn() === 10, 'Zielschutz');
    haltepunkt('zielBereit');
    $nach->exec("GRANT $rechte TO $konto");
    haltepunkt('erteilt');
    schreibtest(api($cfg[$a]), false);
    schreibtest(api($cfg[$b]), true);
    haltepunkt('vorFreigabe');
    if (!empty($lauf['warteprobe'])) {
        echo "TOR\n";
        flush();
        for ($i = 0; !is_file('stau-zurueck'); $i++) {
            muss($i < 5000, 'Wartende Anfrage');
            usleep(2000);
        }
    }
    $journal->wechsel($s, $b, $t, '-');
    haltepunkt('freigegeben');
    echo json_encode($journal->lesen());
} catch (Throwable $e) {
    $ort = $e instanceof LogicException && ($e->getTrace()[0]['function'] ?? '') === 'muss'
        ? $e->getTrace()[0] : ['file'=>$e->getFile(), 'line'=>$e->getLine()];
    fwrite(STDERR, 'Kontrollstopp ' . basename($ort['file']) . ' Zeile ' . $ort['line'] .
        ($e instanceof PDOException ? ' SQL ' . ($e->errorInfo[1] ?? '') : '') . PHP_EOL);
    exit(1);
}
