<?php
declare(strict_types=1);

/** Lädt die Konfiguration und baut die Datenbankverbindung auf. */
final class Db
{
    private const MIN_SALT_LAENGE = 32;

    /**
     * @throws RuntimeException wenn config.php fehlt oder unvollständig ist.
     *         Die Meldung enthält keine Zugangsdaten und darf angezeigt werden.
     */
    public static function config(): array
    {
        $datei = dirname(__DIR__) . '/config.php';
        if (!is_file($datei)) {
            throw new RuntimeException('config.php fehlt');
        }
        $config = require $datei;
        if (!is_array($config) || empty($config['db']['name']) || empty($config['db']['user'])) {
            throw new RuntimeException('config.php: Datenbank-Zugangsdaten fehlen');
        }
        if (strlen((string) ($config['salt'] ?? '')) < self::MIN_SALT_LAENGE) {
            throw new RuntimeException('config.php: salt fehlt oder ist kürzer als 32 Zeichen');
        }
        return $config;
    }

    public static function verbinde(array $db): PDO
    {
        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
            $db['host'] ?? 'localhost',
            $db['port'] ?? 3306,
            $db['name']
        );
        return new PDO($dsn, $db['user'], (string) ($db['password'] ?? ''), [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 5,
        ]);
    }
}
