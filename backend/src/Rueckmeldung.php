<?php
declare(strict_types=1);

/**
 * Rückmeldungen („Passt“ / „Falsch bewertet“) aus Erweiterung und App.
 *
 * - Eine Meldung je Anzeige und Nutzer (IP-Hash); eine neue ersetzt die alte.
 * - Höchstens MAX_JE_TAG Meldungen je Nutzer in 24 Stunden (zusätzlich zum allgemeinen Rate-Limit).
 * - Gespeichert werden nur die geprüften Felder aus Validator::feedback(); Texte ohne HTML.
 * - Meldungen fließen nie automatisch in den Score ein. Abgerufen werden sie nur über
 *   action=meldungen mit dem geheimen Schlüssel aus config.php, ebenso setzt nur die Auswertung
 *   (action=meldungStatus) Status und Notiz. Eine erneute Meldung setzt den Status wieder auf "neu".
 */
final class Rueckmeldung
{
    public const MAX_JE_TAG = 30;
    /** Bei Änderungen auch cron/cleanup.php, docs/DATENSCHUTZ.md und docs/PRIVACY.md anpassen */
    public const AUFBEWAHRUNG_TAGE = 180;
    public const MAX_ABRUF = 1000;
    public const STATUS = ['neu', 'erledigt', 'verworfen'];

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
                 snapshot = VALUES(snapshot), updated_at = CURRENT_TIMESTAMP, status = \'neu\''
        )->execute([
            $m['platform'], $m['adId'], $meldenderHash, $m['client'], $m['version'], $m['verdict'],
            $m['score'], $json($m['reasons']), $m['comment'], $json($m['snapshot']),
        ]);
    }

    /**
     * Meldungen für die Auswertung, neueste zuerst. Der IP-Hash wird nicht herausgegeben, nur eine
     * je Antwort laufende Nummer (gleiche Nummer = gleicher Nutzer).
     * @param ?string $seit Datum JJJJ-MM-TT (geändert ab diesem Tag) oder null
     * @param ?string $status einer aus STATUS oder null (alle)
     */
    public function liste(?string $seit, ?string $status = null): array
    {
        $sql = 'SELECT id, platform, ad_id, reporter_hash, client, version, verdict, score, reasons, comment, snapshot,
                       created_at, updated_at, status, note FROM feedback';
        $bedingungen = [];
        $werte = [];
        if ($seit !== null) {
            $bedingungen[] = 'updated_at >= ?';
            $werte[] = $seit . ' 00:00:00';
        }
        if ($status !== null) {
            $bedingungen[] = 'status = ?';
            $werte[] = $status;
        }
        if ($bedingungen) {
            $sql .= ' WHERE ' . implode(' AND ', $bedingungen);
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
                'status' => $zeile['status'],
                'note' => $zeile['note'],
            ];
        }
        return $ergebnis;
    }

    /**
     * Setzt den Status (und ggf. die Notiz) der Meldungen mit diesen Nummern.
     * @param list<int> $ids
     * @param ?string $notiz null = Notiz unverändert lassen, '' = Notiz löschen
     * @return list<int> Nummern, die es gibt (geändert oder schon so)
     */
    public function setzeStatus(array $ids, string $status, ?string $notiz): array
    {
        $platz = implode(', ', array_fill(0, count($ids), '?'));
        $abfrage = $this->pdo->prepare("SELECT id FROM feedback WHERE id IN ($platz) ORDER BY id");
        $abfrage->execute($ids);
        $gefunden = array_map('intval', $abfrage->fetchAll(PDO::FETCH_COLUMN));
        if (!$gefunden) {
            return [];
        }
        // updated_at bleibt: Es zeigt, wann gemeldet wurde, nicht wann ausgewertet
        $platz = implode(', ', array_fill(0, count($gefunden), '?'));
        if ($notiz === null) {
            $this->pdo->prepare("UPDATE feedback SET status = ?, updated_at = updated_at WHERE id IN ($platz)")
                ->execute([$status, ...$gefunden]);
        } else {
            $this->pdo->prepare("UPDATE feedback SET status = ?, note = ?, updated_at = updated_at WHERE id IN ($platz)")
                ->execute([$status, $notiz === '' ? null : $notiz, ...$gefunden]);
        }
        return $gefunden;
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
