<?php
declare(strict_types=1);

/** Begrenzt die Anfragen je IP-Adresse pro Minute. Gespeichert wird nur SHA-256(IP + Salt). */
final class RateLimit
{
    public const FENSTER_SEKUNDEN = 60;

    public function __construct(
        private readonly PDO $pdo,
        private readonly string $salt,
        private readonly int $maximum
    ) {
    }

    /** Pseudonym einer IP-Adresse (auch für Marktpreis-Meldungen). */
    public static function ipHash(string $ip, string $salt): string
    {
        return hash('sha256', $ip . $salt);
    }

    /** Zählt die Anfrage mit. false, wenn das Limit überschritten ist. */
    public function erlaubt(string $ip): bool
    {
        $ipHash = self::ipHash($ip, $this->salt);
        $fenster = intdiv(time(), self::FENSTER_SEKUNDEN) * self::FENSTER_SEKUNDEN;

        $this->pdo->prepare(
            'INSERT INTO rate_limit (ip_hash, window_start, `count`) VALUES (?, ?, 1)
             ON DUPLICATE KEY UPDATE `count` = `count` + 1'
        )->execute([$ipHash, $fenster]);

        $abfrage = $this->pdo->prepare('SELECT `count` FROM rate_limit WHERE ip_hash = ? AND window_start = ?');
        $abfrage->execute([$ipHash, $fenster]);

        return (int) $abfrage->fetchColumn() <= $this->maximum;
    }
}
