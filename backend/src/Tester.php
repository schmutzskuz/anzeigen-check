<?php
declare(strict_types=1);

/**
 * Anmeldung für den geschlossenen Test im Google Play Store (Formular auf tagcheck.info/app.html).
 *
 * - Gespeichert werden nur die E-Mail-Adresse des Google-Kontos, der Zeitpunkt und die Sprache der
 *   Seite. Keine IP-Adresse, kein Browser, kein Verweis auf die Seite.
 * - Doppelte Adressen werden still ignoriert (auch ohne Hinweis darauf, dass es sie schon gibt).
 * - Gegen Missbrauch: Honeypot-Feld, Herkunft nur von tagcheck.info, das IP-Hash-Rate-Limit der
 *   Schnittstelle und eine Obergrenze je Stunde und insgesamt.
 * - Abgerufen und gelöscht wird nur über action=testerListe / testerLoeschen mit dem geheimen
 *   Schlüssel (tools/tester.mjs). Nach AUFBEWAHRUNG_TAGE löscht cron/cleanup.php alles von selbst.
 */
final class Tester
{
    /** Bei Änderungen auch cron/cleanup.php, docs/DATENSCHUTZ.md und docs/PRIVACY.md anpassen */
    public const AUFBEWAHRUNG_TAGE = 90;
    /** Neue Adressen insgesamt je Stunde, über alle Besucher (Schutz vor einer Flut falscher Einträge) */
    public const MAX_PRO_STUNDE = 30;
    public const MAX_GESAMT = 1000;
    public const SPRACHEN = ['de', 'en'];
    public const MAX_LAENGE = 254;

    public function __construct(private readonly PDO $pdo)
    {
    }

    /**
     * Prüft die Adresse und bringt sie in Kleinbuchstaben; null, wenn sie nicht passt.
     * Erlaubt ist eine einfache Adresse in ASCII ("name@beispiel.de"), wie sie Google-Konten haben.
     */
    public static function email(mixed $roh): ?string
    {
        if (!is_string($roh)) {
            return null;
        }
        $adresse = strtolower(trim($roh));
        if ($adresse === '' || strlen($adresse) > self::MAX_LAENGE || preg_match('/[^\x21-\x7e]/', $adresse) === 1) {
            return null;
        }
        if (filter_var($adresse, FILTER_VALIDATE_EMAIL) === false) {
            return null;
        }
        // Mindestens ein Punkt in der Domain ("name@localhost" ist keine Konto-Adresse)
        return str_contains(substr($adresse, (int) strrpos($adresse, '@') + 1), '.') ? $adresse : null;
    }

    public static function sprache(mixed $roh): string
    {
        return in_array($roh, self::SPRACHEN, true) ? $roh : 'de';
    }

    public function anzahl(): int
    {
        return (int) $this->pdo->query('SELECT COUNT(*) FROM testers')->fetchColumn();
    }

    public function anzahlLetzteStunde(): int
    {
        return (int) $this->pdo->query(
            'SELECT COUNT(*) FROM testers WHERE created_at > (CURRENT_TIMESTAMP - INTERVAL 1 HOUR)'
        )->fetchColumn();
    }

    /** Sind gerade zu viele Einträge eingegangen? */
    public function zuViele(): bool
    {
        return $this->anzahlLetzteStunde() >= self::MAX_PRO_STUNDE || $this->anzahl() >= self::MAX_GESAMT;
    }

    /** Trägt die Adresse ein; true, wenn sie neu war. */
    public function eintragen(string $email, string $sprache): bool
    {
        $abfrage = $this->pdo->prepare('INSERT IGNORE INTO testers (email, lang) VALUES (?, ?)');
        $abfrage->execute([$email, $sprache]);
        return $abfrage->rowCount() === 1;
    }

    /**
     * Alle Adressen für tools/tester.mjs, in der Reihenfolge der Anmeldung.
     * @return list<array{id:int, email:string, lang:string, createdAt:string}>
     */
    public function liste(): array
    {
        $zeilen = $this->pdo->query('SELECT id, email, lang, created_at FROM testers ORDER BY id')->fetchAll(PDO::FETCH_ASSOC);
        return array_map(static fn (array $z): array => [
            'id' => (int) $z['id'],
            'email' => $z['email'],
            'lang' => $z['lang'],
            'createdAt' => (new DateTimeImmutable($z['created_at']))->format(DATE_ATOM),
        ], $zeilen);
    }

    /**
     * Löscht einzelne Adressen nach Nummer (nur ganze Zahlen, vom Validator geprüft); gibt die Zahl der
     * tatsächlich gelöschten Einträge zurück (unbekannte Nummern zählen nicht).
     * @param list<int> $ids
     */
    public function loesche(array $ids): int
    {
        if ($ids === []) {
            return 0;
        }
        $abfrage = $this->pdo->prepare('DELETE FROM testers WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')');
        $abfrage->execute($ids);
        return $abfrage->rowCount();
    }

    /** Löscht alle Adressen (Ende des Tests); gibt die Zahl der gelöschten Einträge zurück. */
    public function loescheAlle(): int
    {
        return (int) $this->pdo->exec('DELETE FROM testers');
    }
}
