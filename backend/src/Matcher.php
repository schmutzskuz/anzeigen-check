<?php
declare(strict_types=1);

/**
 * Speichert Anzeigen-Hashes und sucht ähnliche Anzeigen.
 *
 * Hashes kommen als 16-stellige Hex-Strings an. PHP-Integer sind vorzeichenbehaftet,
 * deshalb wandelt erst die Datenbank sie in BIGINT UNSIGNED um.
 * Die Suche ist ein Full Scan, was für den Anfang reicht.
 */
final class Matcher
{
    /**
     * Suchradius der Foto-Abfrage. Paare darüber hinaus bis hierher kommen als "simple" zurück
     * (zählen bei Erweiterung ab 1.4.0 / App ab 1.5.0 nicht), damit ältere Clients unverändert bleiben.
     */
    public const MAX_DISTANZ_BILD = 10;
    /** Gleiches Foto bis zu diesem Abstand (seit Backend 1.10.0; wie MAX_ABSTAND in core/hash-image.js). */
    public const MAX_ABSTAND_BILD = 8;
    /**
     * Fotos mit einfacher Bildstruktur (höchstens EINFACH_MAX_WECHSEL Bit-Wechsel innerhalb der
     * 8 Hash-Zeilen, z. B. heller Gegenstand mittig vor gleichmäßigem Hintergrund) ähneln sich,
     * egal was abgebildet ist. Ist eines der beiden Fotos so einfach, gelten sie nur bis
     * EINFACH_MAX_ABSTAND als gleich, bei sehr einfacher Struktur (SEHR_EINFACH_MAX_WECHSEL) nur
     * bis SEHR_EINFACH_MAX_ABSTAND. Gleiche Regel in core/hash-image.js (paarZaehlt).
     */
    public const EINFACH_MAX_WECHSEL = 16;
    public const EINFACH_MAX_ABSTAND = 6;
    public const SEHR_EINFACH_MAX_WECHSEL = 12;
    public const SEHR_EINFACH_MAX_ABSTAND = 4;
    public const MAX_DISTANZ_TEXT = 8;
    /**
     * Titel-Abstand, bis zu dem eine Anzeige als Preisvergleich zählt (gleiche Kategorie).
     * 0 = gleicher Titel. Schon bei kleinen Werten rutschen andere Modellnummern durch.
     */
    public const MAX_DISTANZ_TITEL = 0;

    private const MAX_TREFFER = 20;
    private const MAX_FOTO_TREFFER = 50;
    private const MAX_TREFFER_JE_BILD = 50;
    /** Ein Verkäufer mit vielen Kopien soll andere nicht aus der Trefferliste verdrängen */
    private const MAX_JE_VERKAEUFER_UND_BILD = 3;
    private const MAX_PREISE = 500;
    /** Preise je Variante; mehr braucht der Median nicht */
    private const MAX_VARIANTEN_PREISE = 50;
    /**
     * Sammelabfrage: Treffer je Foto-Hash. Genug, um "ein oder mehrere fremde Verkäufer"
     * zu unterscheiden (je Verkäufer höchstens 3 Zeilen), ohne die Antwort aufzublähen.
     */
    private const MAX_SAMMEL_JE_BILD = 10;

    /**
     * SQL-Ausdruck: Hex-Parameter als BIGINT UNSIGNED.
     * Das innere CAST ist nötig: Ohne es liest MySQL Hashes wie "3e18…" oder "…0e10"
     * als Zahl in Exponentialschreibweise und verfälscht sie.
     */
    private const HEX = 'CAST(CONV(CAST(? AS CHAR(16)), 16, 10) AS UNSIGNED)';

    public function __construct(private readonly PDO $pdo)
    {
    }

    /** Legt die Anzeige an oder aktualisiert sie. */
    public function speichere(array $a): void
    {
        $this->pdo->beginTransaction();
        try {
            $this->pdo->prepare(
                'INSERT INTO ads (platform, ad_id, seller_hash, title_hash, desc_hash, price_cents, category, plz2)
                 VALUES (?, ?, ?, ' . self::HEX . ', ' . self::HEX . ', ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                    id = LAST_INSERT_ID(id),
                    seller_hash = VALUES(seller_hash),
                    title_hash = VALUES(title_hash),
                    desc_hash = VALUES(desc_hash),
                    price_cents = VALUES(price_cents),
                    category = VALUES(category),
                    plz2 = VALUES(plz2),
                    last_seen = CURRENT_TIMESTAMP'
            )->execute([
                $a['platform'], $a['adId'], $a['sellerHash'], $a['titleHash'], $a['descHash'],
                $a['priceCents'], $a['category'], $a['plz2'],
            ]);
            $ref = (int) $this->pdo->lastInsertId();

            // Ohne Bild-Hashes (z. B. Bilder nicht ladbar) bleiben die alten erhalten
            if ($a['imageHashes'] !== []) {
                $this->pdo->prepare('DELETE FROM ad_images WHERE ad_ref = ?')->execute([$ref]);
                $einfuegen = $this->pdo->prepare(
                    'INSERT INTO ad_images (ad_ref, position, dhash) VALUES (?, ?, ' . self::HEX . ')'
                );
                foreach ($a['imageHashes'] as $position => $hash) {
                    $einfuegen->execute([$ref, $position, $hash]);
                }
            }
            if ($a['titleWords'] !== []) {
                $this->pdo->prepare('DELETE FROM ad_words WHERE ad_ref = ?')->execute([$ref]);
                $einfuegen = $this->pdo->prepare(
                    'INSERT IGNORE INTO ad_words (ad_ref, word_hash) VALUES (?, ' . self::HEX . ')'
                );
                foreach ($a['titleWords'] as $hash) {
                    $einfuegen->execute([$ref, $hash]);
                }
            }
            $this->pdo->commit();
        } catch (Throwable $fehler) {
            $this->pdo->rollBack();
            throw $fehler;
        }
    }

    /**
     * Andere Anzeigen mit mindestens einem gleichen Foto.
     *
     * sellerRef ist eine je Antwort vergebene laufende Nummer: Gleiche Nummer heißt
     * gleicher Verkäufer. Der gespeicherte Verkäufer-Hash verlässt den Server nicht.
     * photos nennt die angefragten Hashes, zu denen die Anzeige passt.
     * selfFirst ist true, wenn die angefragte Anzeige schon länger bekannt ist als die
     * gefundene (first_seen = erste Prüfung mit Teilen, nicht das Einstelldatum).
     * simple (ab 1.8.0) ist true, wenn die Anzeige nur über Fotopaare passt, deren Abstand über der
     * Grenze aus maxAbstand liegt (einfache Bildstruktur oder seit 1.10.0 Abstand 9–10); neuere
     * Erweiterungen werten sie dann nicht.
     * Ältere kennen das Feld nicht und zählen sie wie bisher. Gibt es gültige Paare, nennen
     * distance und photos nur diese.
     *
     * @return list<array{adId:string, sameSeller:bool, distance:int, sellerRef:int, photos:list<string>, priceCents:?int, selfFirst:bool, simple:bool}>
     */
    public function bildTreffer(array $a, array $ohne = [], int $jeBild = self::MAX_TREFFER_JE_BILD,
        int $maximum = self::MAX_FOTO_TREFFER): array
    {
        // Die angefragte Anzeige selbst und ausgeschlossene Anzeigen sind nie ein Treffer
        $ausschluss = array_values(array_unique([$a['adId'], ...$ohne]));
        $platzhalter = implode(', ', array_fill(0, count($ausschluss), '?'));

        $bekannt = $this->pdo->prepare('SELECT first_seen FROM ads WHERE platform = ? AND ad_id = ?');
        $bekannt->execute([$a['platform'], $a['adId']]);
        // false, wenn die Anzeige noch nie gespeichert wurde
        $eigenesErstes = $bekannt->fetchColumn();

        $abstand = 'BIT_COUNT(i.dhash ^ ' . self::HEX . ')';
        $abfrage = $this->pdo->prepare(
            'SELECT ad_id, seller_hash, same_seller, distance, first_seen, price_cents, hash
             FROM (
                SELECT a.ad_id, a.seller_hash, a.first_seen, a.last_seen, a.price_cents, (a.seller_hash = ?) AS same_seller,
                       LPAD(LOWER(HEX(i.dhash)), 16, \'0\') AS hash,
                       ' . $abstand . ' AS distance,
                       ROW_NUMBER() OVER (PARTITION BY a.seller_hash
                                          ORDER BY ' . $abstand . ', a.last_seen DESC) AS nr
                FROM ad_images i
                JOIN ads a ON a.id = i.ad_ref
                WHERE a.platform = ? AND a.ad_id NOT IN (' . $platzhalter . ')
                  AND ' . $abstand . ' <= ' . self::MAX_DISTANZ_BILD . '
             ) AS kandidaten
             WHERE nr <= ' . self::MAX_JE_VERKAEUFER_UND_BILD . '
             ORDER BY same_seller, distance, last_seen DESC
             LIMIT ' . $jeBild
        );
        $treffer = [];
        $verkaeufer = []; // Verkäufer-Hash → laufende Nummer
        foreach (array_unique($a['imageHashes']) as $hash) {
            $abfrage->execute([$a['sellerHash'], $hash, $hash, $a['platform'], ...$ausschluss, $hash]);
            foreach ($abfrage->fetchAll() as $zeile) {
                $id = (string) $zeile['ad_id'];
                $nummer = $verkaeufer[$zeile['seller_hash']] ??= count($verkaeufer) + 1;
                $treffer[$id] ??= self::treffer($zeile) + [
                    'sellerRef' => $nummer,
                    'photos' => [],
                    // Preis für den Preisvergleich über gleiche Fotos (null = unbekannt)
                    'priceCents' => $zeile['price_cents'] === null ? null : (int) $zeile['price_cents'],
                    // DATETIME-Strings "JJJJ-MM-TT hh:mm:ss" lassen sich direkt vergleichen
                    'selfFirst' => $eigenesErstes !== false && $eigenesErstes < $zeile['first_seen'],
                    'simple' => true,
                    'alleFotos' => [],
                    'abstandAlle' => (int) $zeile['distance'],
                ];
                $t = &$treffer[$id];
                $abstand = (int) $zeile['distance'];
                $gueltig = $abstand <= self::maxAbstand($hash, (string) $zeile['hash']);
                $t['abstandAlle'] = min($t['abstandAlle'], $abstand);
                if (!in_array($hash, $t['alleFotos'], true)) {
                    $t['alleFotos'][] = $hash;
                }
                if ($gueltig) {
                    // Erstes gültiges Paar: Abstand ab jetzt nur aus gültigen Paaren
                    $t['distance'] = $t['simple'] ? $abstand : min($t['distance'], $abstand);
                    $t['simple'] = false;
                    if (!in_array($hash, $t['photos'], true)) {
                        $t['photos'][] = $hash;
                    }
                }
                unset($t);
            }
        }
        // Nur über einfache Fotos passend: alle Fotos und der kleinste Abstand bleiben sichtbar
        foreach ($treffer as &$t) {
            if ($t['simple']) {
                $t['photos'] = $t['alleFotos'];
                $t['distance'] = $t['abstandAlle'];
            }
            unset($t['alleFotos'], $t['abstandAlle']);
        }
        unset($t);
        $treffer = array_values($treffer);
        // Fremde Verkäufer zuerst, dann nach Ähnlichkeit
        usort($treffer, static fn (array $x, array $y): int
            => [$x['sameSeller'], $x['distance']] <=> [$y['sameSeller'], $y['distance']]);

        // Beim Kürzen zuerst je Verkäufer und Foto einen Treffer behalten, damit die
        // Erweiterung richtig zählen kann, wie viele Verkäufer ein Foto nutzen
        $vertreter = [];
        $weitere = [];
        $gesehen = [];
        foreach ($treffer as $t) {
            $neu = false;
            foreach ($t['photos'] as $hash) {
                $schluessel = $t['sellerRef'] . ':' . $hash;
                $neu = $neu || !isset($gesehen[$schluessel]);
                $gesehen[$schluessel] = true;
            }
            if ($neu) {
                $vertreter[] = $t;
            } else {
                $weitere[] = $t;
            }
        }
        return array_slice([...$vertreter, ...$weitere], 0, $maximum);
    }

    /**
     * Sammelabfrage für viele Fotos auf einmal (weitere Anzeigen eines Verkäufers).
     * Nur Abfrage, es wird nichts gespeichert. selfFirst entfällt: Die Treffer gehören
     * nicht zu einer einzelnen Anzeige, das Alter bestimmt die Erweiterung über die ID.
     *
     * @return list<array{adId:string, sameSeller:bool, distance:int, sellerRef:int, photos:list<string>}>
     */
    public function sammelTreffer(array $a): array
    {
        $treffer = $this->bildTreffer(
            $a,
            $a['excludeAdIds'],
            self::MAX_SAMMEL_JE_BILD,
            self::MAX_SAMMEL_JE_BILD * Validator::MAX_SAMMEL_BILDER,
        );
        return array_map(static function (array $t): array {
            unset($t['selfFirst'], $t['priceCents']);
            return $t;
        }, $treffer);
    }

    /** Bit-Wechsel innerhalb der 8 Zeilen eines 16-stelligen Hex-Hashes (je Zeile 7 Nachbarpaare). */
    public static function bitWechsel(string $hex): int
    {
        $wechsel = 0;
        for ($zeile = 0; $zeile < 8; $zeile++) {
            $bits = hexdec(substr($hex, $zeile * 2, 2));
            $wechsel += substr_count(decbin(($bits ^ ($bits >> 1)) & 0x7f), '1');
        }
        return $wechsel;
    }

    /** Höchster Abstand für ein einzelnes Foto nach seiner Bildstruktur. */
    public static function grenzeFuer(string $hex): int
    {
        $wechsel = self::bitWechsel($hex);
        if ($wechsel <= self::SEHR_EINFACH_MAX_WECHSEL) {
            return self::SEHR_EINFACH_MAX_ABSTAND;
        }
        return $wechsel <= self::EINFACH_MAX_WECHSEL ? self::EINFACH_MAX_ABSTAND : self::MAX_ABSTAND_BILD;
    }

    /** Höchster Abstand, bis zu dem zwei Fotos als gleich gelten (das einfachere der beiden entscheidet). */
    public static function maxAbstand(string $a, string $b): int
    {
        return min(self::grenzeFuer($a), self::grenzeFuer($b));
    }

    /** Andere Anzeigen mit fast gleichem Beschreibungstext. */
    public function textTreffer(array $a): array
    {
        if ($a['descHash'] === null) {
            return [];
        }
        $abfrage = $this->pdo->prepare(
            'SELECT ad_id, (seller_hash = ?) AS same_seller,
                    BIT_COUNT(desc_hash ^ ' . self::HEX . ') AS distance
             FROM ads
             WHERE platform = ? AND ad_id <> ? AND desc_hash IS NOT NULL
               AND BIT_COUNT(desc_hash ^ ' . self::HEX . ') <= ' . self::MAX_DISTANZ_TEXT . '
             ORDER BY same_seller, distance, last_seen DESC
             LIMIT ' . self::MAX_TREFFER
        );
        $abfrage->execute([$a['sellerHash'], $a['descHash'], $a['platform'], $a['adId'], $a['descHash']]);
        return array_map(self::treffer(...), $abfrage->fetchAll());
    }

    /**
     * Median der Preise ähnlicher Anzeigen anderer Verkäufer
     * (gleiche Kategorie, ähnlicher Titel).
     *
     * @return array{priceMedian:?int, priceCount:int}
     */
    public function preisVergleich(array $a): array
    {
        if ($a['category'] === null || $a['titleHash'] === null) {
            return ['priceMedian' => null, 'priceCount' => 0];
        }
        $abfrage = $this->pdo->prepare(
            'SELECT price_cents FROM ads
             WHERE platform = ? AND category = ? AND ad_id <> ? AND seller_hash <> ?
               AND price_cents > 0 AND title_hash IS NOT NULL
               AND BIT_COUNT(title_hash ^ ' . self::HEX . ') <= ' . self::MAX_DISTANZ_TITEL . '
             ORDER BY last_seen DESC
             LIMIT ' . self::MAX_PREISE
        );
        $abfrage->execute([$a['platform'], $a['category'], $a['adId'], $a['sellerHash'], $a['titleHash']]);
        $preise = array_map('intval', $abfrage->fetchAll(PDO::FETCH_COLUMN));
        return ['priceMedian' => self::median($preise), 'priceCount' => count($preise)];
    }

    /**
     * Preise anderer Verkäufer derselben Kategorie, deren Titel alle Variantenwörter enthält
     * (z. B. "switch 2 zelda edition") und keines der Ausschlusswörter (Tausch, Zubehör,
     * andere Varianten …). Die Erweiterung führt sie mit den Suchergebnissen zusammen.
     *
     * @return list<array{adId:string, priceCents:int}>
     */
    public function variantenPreise(array $a): array
    {
        $woerter = $a['variantWords'];
        if ($woerter === [] || $a['category'] === null) {
            return [];
        }
        $liste = static fn (array $werte): string => implode(', ', array_fill(0, count($werte), self::HEX));
        $ohne = $a['excludeWords'] === [] ? '' :
            'AND NOT EXISTS (SELECT 1 FROM ad_words x WHERE x.ad_ref = a.id AND x.word_hash IN (' . $liste($a['excludeWords']) . '))';
        $abfrage = $this->pdo->prepare(
            'SELECT a.ad_id, a.price_cents
             FROM ads a
             JOIN ad_words w ON w.ad_ref = a.id AND w.word_hash IN (' . $liste($woerter) . ')
             WHERE a.platform = ? AND a.category = ? AND a.ad_id <> ? AND a.seller_hash <> ? AND a.price_cents > 0
               ' . $ohne . '
             GROUP BY a.id, a.ad_id, a.price_cents, a.last_seen
             HAVING COUNT(DISTINCT w.word_hash) = ' . count($woerter) . '
             ORDER BY a.last_seen DESC
             LIMIT ' . self::MAX_VARIANTEN_PREISE
        );
        $abfrage->execute([...$woerter, $a['platform'], $a['category'], $a['adId'], $a['sellerHash'], ...$a['excludeWords']]);
        return array_map(static fn (array $zeile): array => [
            'adId' => (string) $zeile['ad_id'],
            'priceCents' => (int) $zeile['price_cents'],
        ], $abfrage->fetchAll());
    }

    /**
     * Speichert Satz-Hashes (eigene Anzeige und Textauszüge anderer). Nichts wird gelöscht:
     * Ein Auszug aus der Suche enthält nur die ersten Sätze einer Anzeige.
     */
    public function speichereSaetze(array $a): void
    {
        $einfuegen = $this->pdo->prepare(
            'INSERT INTO ad_sentences (platform, ad_id, sentence_hash, seller_key)
             VALUES (?, ?, ' . self::HEX . ', ?)
             ON DUPLICATE KEY UPDATE seller_key = VALUES(seller_key), last_seen = CURRENT_TIMESTAMP'
        );
        $this->pdo->beginTransaction();
        try {
            foreach ([['adId' => $a['adId'], 'sellerKey' => $a['sellerKey'], 'sentences' => $a['sentences']], ...$a['others']] as $anzeige) {
                foreach ($anzeige['sentences'] as $hash) {
                    $einfuegen->execute([$a['platform'], $anzeige['adId'], $hash, $anzeige['sellerKey']]);
                }
            }
            $this->pdo->commit();
        } catch (Throwable $fehler) {
            $this->pdo->rollBack();
            throw $fehler;
        }
    }

    /**
     * Sätze der Anzeige, die auch bei anderen Verkäufern vorkommen: je Satz die Zahl der anderen
     * Verkäufer (die Erweiterung ignoriert Sätze bei mehr als 10 als Floskel) und bis zu 3 Anzeigen.
     *
     * @return list<array{hash:string, sellers:int, adIds:list<string>}>
     */
    public function satzTreffer(array $a): array
    {
        if ($a['sentences'] === []) {
            return [];
        }
        $liste = implode(', ', array_fill(0, count($a['sentences']), self::HEX));
        $abfrage = $this->pdo->prepare(
            'SELECT LOWER(LPAD(CONV(sentence_hash, 10, 16), 16, \'0\')) AS hash,
                    COUNT(DISTINCT seller_key) AS sellers,
                    SUBSTRING_INDEX(GROUP_CONCAT(DISTINCT ad_id ORDER BY last_seen DESC), \',\', 3) AS ads
             FROM ad_sentences
             WHERE platform = ? AND seller_key <> ? AND ad_id <> ? AND sentence_hash IN (' . $liste . ')
             GROUP BY sentence_hash'
        );
        $abfrage->execute([$a['platform'], $a['sellerKey'], $a['adId'], ...$a['sentences']]);
        return array_map(static fn (array $zeile): array => [
            'hash' => (string) $zeile['hash'],
            'sellers' => (int) $zeile['sellers'],
            'adIds' => array_values(array_filter(explode(',', (string) $zeile['ads']))),
        ], $abfrage->fetchAll());
    }

    /** Meldungen gelten so lange (danach sucht die Erweiterung wieder selbst) */
    public const MARKT_GUELTIG_STUNDEN = 24;
    /** Ausgeliefert wird erst ab so vielen verschiedenen Nutzern … */
    public const MARKT_MIN_MELDER = 2;
    /** … deren Mediane höchstens so weit auseinanderliegen (Größter zum Kleinsten, ganzzahlig gerechnet) */
    public const MARKT_MAX_ABWEICHUNG_PROZENT = 15;

    /** Speichert die Meldung eines Nutzers (je Nutzer und Anfrage zählt nur die letzte). */
    public function speichereMarktpreis(array $a, string $melder): void
    {
        $this->pdo->prepare(
            'INSERT INTO market_reports (platform, query_hash, reporter_hash, median_cents, price_count)
             VALUES (?, ' . self::HEX . ', ?, ?, ?)
             ON DUPLICATE KEY UPDATE median_cents = VALUES(median_cents), price_count = VALUES(price_count),
                reported_at = CURRENT_TIMESTAMP'
        )->execute([$a['platform'], $a['queryHash'], $melder, $a['median'], $a['count']]);
    }

    /**
     * Marktpreis zu einer Anfrage oder null: Mittelwert der größten Gruppe frischer Meldungen
     * verschiedener Nutzer, deren Mediane höchstens 15 % auseinanderliegen – erst ab 2 Nutzern.
     * Eine einzelne (womöglich falsche) Meldung wird so nie ausgeliefert.
     *
     * @return array{median:int, count:int, reporters:int, ageSeconds:int}|null
     */
    public function marktpreis(array $a): ?array
    {
        $abfrage = $this->pdo->prepare(
            'SELECT median_cents, price_count, TIMESTAMPDIFF(SECOND, reported_at, CURRENT_TIMESTAMP) AS alter_s
             FROM market_reports
             WHERE platform = ? AND query_hash = ' . self::HEX . '
               AND reported_at >= CURRENT_TIMESTAMP - INTERVAL ' . self::MARKT_GUELTIG_STUNDEN . ' HOUR
             ORDER BY median_cents'
        );
        $abfrage->execute([$a['platform'], $a['queryHash']]);
        $meldungen = array_map(static fn (array $z): array => [
            'median' => (int) $z['median_cents'], 'count' => (int) $z['price_count'], 'alter' => max(0, (int) $z['alter_s']),
        ], $abfrage->fetchAll());

        // Größte Gruppe: je Meldung als kleinster Wert alle bis +15 % (bei Gleichstand die frischere)
        $beste = [];
        foreach ($meldungen as $i => $unten) {
            $gruppe = [];
            for ($j = $i; $j < count($meldungen) && $meldungen[$j]['median'] * 100 <= $unten['median'] * (100 + self::MARKT_MAX_ABWEICHUNG_PROZENT); $j++) {
                $gruppe[] = $meldungen[$j];
            }
            $frischer = static fn (array $g): int => min(array_column($g, 'alter'));
            if (count($gruppe) > count($beste) || (count($gruppe) === count($beste) && $beste !== [] && $frischer($gruppe) < $frischer($beste))) {
                $beste = $gruppe;
            }
        }
        if (count($beste) < self::MARKT_MIN_MELDER) {
            return null;
        }
        return [
            'median' => (int) round(array_sum(array_column($beste, 'median')) / count($beste)),
            'count' => (int) round(array_sum(array_column($beste, 'count')) / count($beste)),
            'reporters' => count($beste),
            'ageSeconds' => min(array_column($beste, 'alter')),
        ];
    }

    /** @param list<int> $werte */
    private static function median(array $werte): ?int
    {
        if ($werte === []) {
            return null;
        }
        sort($werte);
        $mitte = intdiv(count($werte), 2);
        return count($werte) % 2 === 1
            ? $werte[$mitte]
            : (int) round(($werte[$mitte - 1] + $werte[$mitte]) / 2);
    }

    /** @return array{adId:string, sameSeller:bool, distance:int} */
    private static function treffer(array $zeile): array
    {
        return [
            'adId' => (string) $zeile['ad_id'],
            'sameSeller' => (bool) $zeile['same_seller'],
            'distance' => (int) $zeile['distance'],
        ];
    }
}
