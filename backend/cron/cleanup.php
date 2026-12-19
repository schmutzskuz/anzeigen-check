<?php
/**
 * Aufräumen: löscht Anzeigen, die seit 365 Tagen nicht mehr gesehen wurden
 * (die Bild-Hashes verschwinden per ON DELETE CASCADE mit), Satz-Hashes, die seit 365 Tagen
 * nicht mehr gesehen wurden, Rückmeldungen nach 180 Tagen, Tester-Adressen nach 90 Tagen
 * und alte Rate-Limit-Zeilen. Einmal täglich als Cronjob ausführen.
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit;
}

// Bei Änderungen auch docs/DATENSCHUTZ.md und docs/INSTALL.md anpassen
const AUFBEWAHRUNG_TAGE = 365;
const RATE_LIMIT_SEKUNDEN = 3600;
// Wie Rueckmeldung::AUFBEWAHRUNG_TAGE
const RUECKMELDUNG_TAGE = 180;
// Wie Tester::AUFBEWAHRUNG_TAGE (Adressen für den Play-Store-Test, "spätestens nach Ende des Tests")
const TESTER_TAGE = 90;

require __DIR__ . '/../src/Db.php';

try {
    $pdo = Db::verbinde(Db::config()['db']);

    $anzeigen = $pdo->exec(
        'DELETE FROM ads WHERE last_seen < (CURRENT_TIMESTAMP - INTERVAL ' . AUFBEWAHRUNG_TAGE . ' DAY)'
    );
    $saetze = $pdo->exec(
        'DELETE FROM ad_sentences WHERE last_seen < (CURRENT_TIMESTAMP - INTERVAL ' . AUFBEWAHRUNG_TAGE . ' DAY)'
    );
    $rueckmeldungen = $pdo->exec(
        'DELETE FROM feedback WHERE updated_at < (CURRENT_TIMESTAMP - INTERVAL ' . RUECKMELDUNG_TAGE . ' DAY)'
    );
    $tester = $pdo->exec(
        'DELETE FROM testers WHERE created_at < (CURRENT_TIMESTAMP - INTERVAL ' . TESTER_TAGE . ' DAY)'
    );
    // Marktpreis-Meldungen gelten 24 Stunden; nach 2 Tagen werden sie entfernt
    $pdo->exec('DELETE FROM market_reports WHERE reported_at < (CURRENT_TIMESTAMP - INTERVAL 2 DAY)');
    $abfrage = $pdo->prepare('DELETE FROM rate_limit WHERE window_start < ?');
    $abfrage->execute([time() - RATE_LIMIT_SEKUNDEN]);

    // Täglich ausführen. Ein Tag Vorlauf hält die 180-Tage-Grenze auch zwischen Läufen ein.
    $pdo->exec('DELETE FROM general_feedback WHERE created_utc <= UTC_TIMESTAMP() - INTERVAL 179 DAY');
    $pdo->exec('UPDATE general_feedback SET daily_slot = NULL WHERE daily_slot IS NOT NULL AND created_utc < UTC_DATE()');

    echo sprintf("Aufgeräumt: %d Anzeigen, %d Satz-Hashes, %d Rückmeldungen, %d Tester-Adressen, %d Rate-Limit-Zeilen gelöscht.\n",
        $anzeigen, $saetze, $rueckmeldungen, $tester, $abfrage->rowCount());
} catch (Throwable $e) {
    fwrite(STDERR, 'Aufräumen fehlgeschlagen: ' . $e->getMessage() . "\n");
    exit(1);
}
