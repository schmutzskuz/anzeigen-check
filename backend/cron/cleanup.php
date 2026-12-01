<?php
/**
 * Aufräumen: löscht Anzeigen, die seit 365 Tagen nicht mehr gesehen wurden
 * (die Bild-Hashes verschwinden per ON DELETE CASCADE mit), Satz-Hashes, die seit 365 Tagen
 * nicht mehr gesehen wurden, Rückmeldungen nach 180 Tagen und alte
 * Rate-Limit-Zeilen. Einmal täglich als Cronjob ausführen.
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
    // Marktpreis-Meldungen gelten 24 Stunden; nach 2 Tagen werden sie entfernt
    $pdo->exec('DELETE FROM market_reports WHERE reported_at < (CURRENT_TIMESTAMP - INTERVAL 2 DAY)');
    $abfrage = $pdo->prepare('DELETE FROM rate_limit WHERE window_start < ?');
    $abfrage->execute([time() - RATE_LIMIT_SEKUNDEN]);

    echo sprintf("Aufgeräumt: %d Anzeigen, %d Satz-Hashes, %d Rückmeldungen, %d Rate-Limit-Zeilen gelöscht.\n",
        $anzeigen, $saetze, $rueckmeldungen, $abfrage->rowCount());
} catch (Throwable $e) {
    fwrite(STDERR, 'Aufräumen fehlgeschlagen: ' . $e->getMessage() . "\n");
    exit(1);
}
