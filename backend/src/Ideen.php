<?php
declare(strict_types=1);

/** Keine Zuordnung zu Anzeigen. Die laufende Nummer gehört nur zu dieser Tabelle. */
final class Ideen
{
    public const MAX_JE_TAG = 5;

    public function __construct(private readonly PDO $pdo) {}

    /** Eindeutige Plätze im Index verhindern paralleles Überschreiten des Tageslimits. */
    public function speichere(array $eingabe, string $ip, string $salt): bool
    {
        $tag = gmdate('Y-m-d');
        $eintrag = $this->pdo->prepare(
            'INSERT INTO general_feedback (category, message, created_utc, daily_slot)
             VALUES (?, ?, UTC_TIMESTAMP(), UNHEX(?))'
        );
        for ($i = 1; $i <= self::MAX_JE_TAG; $i++) {
            $platz = RateLimit::ipHash("ideen:$tag:$i:$ip", $salt);
            try {
                $eintrag->execute([$eingabe['kategorie'], $eingabe['nachricht'], $platz]);
                return true;
            } catch (PDOException $fehler) {
                if (($fehler->errorInfo[1] ?? null) !== 1062) {
                    throw $fehler;
                }
            }
        }
        return false;
    }

    /** Seitenweise nach Nummer lesen. Keine technischen Sperrwerte ausgeben. */
    public function liste(int $nach): array
    {
        $abfrage = $this->pdo->prepare(
            "SELECT id, category AS kategorie, message AS nachricht,
                    DATE_FORMAT(created_utc, '%Y-%m-%dT%H:%i:%sZ') AS zeit
             FROM general_feedback WHERE id > ? AND created_utc > UTC_TIMESTAMP() - INTERVAL 180 DAY
             ORDER BY id LIMIT 100"
        );
        $abfrage->execute([$nach]);
        return $abfrage->fetchAll();
    }
}
