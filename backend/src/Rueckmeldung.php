<?php
declare(strict_types=1);

/**
 * Rückmeldungen („Passt“ / „Falsch bewertet“) aus Erweiterung und App.
 *
 * - Eine Meldung je Anzeige und Nutzer (IP-Hash); eine neue ersetzt die alte.
 * - Höchstens MAX_JE_TAG Meldungen je Nutzer in 24 Stunden (zusätzlich zum allgemeinen Rate-Limit).
 * - Gespeichert werden nur die geprüften Felder aus Validator::feedback(); Texte ohne HTML.
 * - Meldungen fließen nie automatisch in den Score ein. Abgerufen werden sie nur über
 *   action=meldungen mit dem geheimen Schlüssel aus config.php.
 */
final class Rueckmeldung
{
    public const MAX_JE_TAG = 30;
    /** Bei Änderungen auch cron/cleanup.php, docs/DATENSCHUTZ.md und docs/PRIVACY.md anpassen */
    public const AUFBEWAHRUNG_TAGE = 180;
    public const MAX_ABRUF = 1000;

    public function __construct(private readonly PDO $pdo)
    {
    }

    /** Wie viele Meldungen hat dieser Nutzer in den letzten 24 Stunden abgegeben (ohne diese Anzeige)? */
    public function heute(string $meldenderHash, string $plattform, string $anzeigenId): int
    {
        $abfrage = $this->pdo->prepare(
            'SELECT COUNT(*) FROM feedback WHERE reporter_hash = ? AND updated_at > (CURRENT_TIMESTAMP - INTERVAL 1 DAY)
             AND NOT (platform = ? AND ad_id = ?)'
        );
        $abfrage->execute([$meldenderHash, $plattform, $anzeigenId]);
        return (int) $abfrage->fetchColumn();
    }

    /** Speichert die Meldung; eine frühere Meldung desselben Nutzers zu dieser Anzeige wird ersetzt. */
    public function speichere(array $m, string $meldenderHash): void
    {
        $json = static fn (mixed $wert): string => json_encode($wert, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
        $this->pdo->prepare(
            'INSERT INTO feedback (platform, ad_id, reporter_hash, client, version, verdict, score, reasons, comment, snapshot)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE client = VALUES(client), version = VALUES(version), verdict = VALUES(verdict),
                 score = VALUES(score), reasons = VALUES(reasons), comment = VALUES(comment),
                 snapshot = VALUES(snapshot), updated_at = CURRENT_TIMESTAMP'
        )->execute([
            $m['platform'], $m['adId'], $meldenderHash, $m['client'], $m['version'], $m['verdict'],
            $m['score'], $json($m['reasons']), $m['comment'], $json($m['snapshot']),
        ]);
    }

    /**
     * Meldungen für die Auswertung, neueste zuerst. Der IP-Hash wird nicht herausgegeben, nur eine
     * je Antwort laufende Nummer (gleiche Nummer = gleicher Nutzer).
     * @param ?string $seit Datum JJJJ-MM-TT (geändert ab diesem Tag) oder null
     */
    public function liste(?string $seit): array
    {
        $sql = 'SELECT id, platform, ad_id, reporter_hash, client, version, verdict, score, reasons, comment, snapshot,
                       created_at, updated_at FROM feedback';
        $werte = [];
        if ($seit !== null) {
            $sql .= ' WHERE updated_at >= ?';
            $werte[] = $seit . ' 00:00:00';
        }
        $sql .= ' ORDER BY updated_at DESC, id DESC LIMIT ' . self::MAX_ABRUF;
        $abfrage = $this->pdo->prepare($sql);
        $abfrage->execute($werte);

        $nummern = [];
        $ergebnis = [];
        foreach ($abfrage->fetchAll(PDO::FETCH_ASSOC) as $zeile) {
            $nummern[$zeile['reporter_hash']] ??= count($nummern) + 1;
            $ergebnis[] = [
                'id' => (int) $zeile['id'],
                'platform' => $zeile['platform'],
                'adId' => $zeile['ad_id'],
                'reporter' => $nummern[$zeile['reporter_hash']],
                'client' => $zeile['client'],
                'version' => $zeile['version'],
                'verdict' => $zeile['verdict'],
                'score' => (int) $zeile['score'],
                'reasons' => json_decode($zeile['reasons'], true),
                'comment' => $zeile['comment'],
                'snapshot' => json_decode($zeile['snapshot'], true),
                'createdAt' => self::utc($zeile['created_at']),
                'updatedAt' => self::utc($zeile['updated_at']),
            ];
        }
        return $ergebnis;
    }

    /** DATETIME der Datenbank (Zeitzone des Servers) als ISO-Zeitpunkt. */
    private static function utc(string $wert): string
    {
        return (new DateTimeImmutable($wert))->format(DATE_ATOM);
    }

    /** Konstanter Vergleich des Abrufschlüssels; ein leerer oder zu kurzer Schlüssel schaltet den Abruf ab. */
    public static function schluesselPasst(string $erwartet, string $angegeben): bool
    {
        return strlen($erwartet) >= 32 && !str_starts_with($erwartet, 'HIER-') && hash_equals($erwartet, $angegeben);
    }
}
