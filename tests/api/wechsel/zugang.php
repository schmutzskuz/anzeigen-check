<?php
// Nur die isolierte Kopie lädt diese Datei als config.php. Alle Aufrufe einschließlich
// cleanup.php halten ihre gemeinsame Sperre bis zum Ende des PHP-Requests.
declare(strict_types=1);

$basis = __DIR__ . '/';
$cfg = json_decode(file_get_contents($basis . 'test.json'), true, flags: JSON_THROW_ON_ERROR);
if (PHP_SAPI !== 'cli' && !hash_equals($cfg['labor'], $_SERVER['HTTP_X_LABOR'] ?? '')) {
    http_response_code(403);
    exit;
}
$beginn = hrtime(true);
$tor = fopen($basis . 'tor', 'rb');
if (isset($_SERVER['HTTP_X_PHASE'])) {
    $phase = $_SERVER['HTTP_X_PHASE'];
    if (!in_array($phase, ['fehler','wechsel','zurueck'], true)) exit(2);
    if (flock($tor, LOCK_SH | LOCK_NB)) throw new RuntimeException('Anfrage kam zu spät');
    touch($basis . 'stau-' . $phase);
}
if (!flock($tor, LOCK_SH)) throw new RuntimeException('Eingang');
$GLOBALS['laborSperre'] = fopen($basis . 'aktiv', 'rb');
if (!flock($GLOBALS['laborSperre'], LOCK_SH)) throw new RuntimeException('Anfrage');
if (($cfg['steuerung'] ?? null) === 'generation') {
    require_once $basis . 'generation.php';
    $ziel = Generation::freigabe($cfg);
} else {
    $ziel = file_get_contents($basis . 'route');
}
fclose($tor);
if (!in_array($ziel, ['a', 'b'], true)) throw new RuntimeException('Kein freigegebenes Ziel');
if (PHP_SAPI !== 'cli') {
    header('X-Labor-Ziel: ' . $ziel);
    header('X-Labor-PHP: ' . PHP_SAPI);
    header('X-Labor-PID: ' . getmypid());
    header('X-Labor-Wartezeit: ' . round((hrtime(true) - $beginn) / 1e6, 2));
    if (PHP_SAPI === 'fpm-fcgi') {
        header('X-Labor-OPcache: ' . (int)(opcache_get_status(false)['opcache_enabled'] ?? false));
    }
}
// Eine zugelassene, langsame Altanfrage kontrolliert bis zur Schließung aufhalten.
if (isset($_SERVER['HTTP_X_LANGSAM'])) {
    touch($basis . 'wartet');
    for ($i = 0; !is_file($basis . 'geschlossen'); $i++) {
        if ($i > 5000) throw new RuntimeException('Zeitlimit');
        usleep(2000);
    }
    if (PHP_SAPI === 'fpm-fcgi') {
        $vorher = hrtime(true);
        $pdo = Db::verbinde($cfg[$ziel]);
        if ((int)$pdo->query('SELECT SLEEP(0.25)')->fetchColumn() !== 0) throw new RuntimeException('Abbruch');
        unset($pdo);
        header('X-Labor-SQLZeit: ' . round((hrtime(true) - $vorher) / 1e6, 2));
    }
}
return ['db' => $cfg[$ziel], 'allowed_origins' => $cfg['origins'], 'salt' => $cfg['salt'],
    'feedback_key' => $cfg['verwaltung'], 'rate_limit' => 60];
