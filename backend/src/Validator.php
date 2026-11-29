<?php
declare(strict_types=1);

/** Fehler in den Eingabedaten; die Meldung wird an den Client geschickt. */
final class ValidierungsFehler extends InvalidArgumentException
{
}

/** Strenge Prüfung der Anfrage-Inhalte von action=check und action=checkImages. */
final class Validator
{
    public const PLATTFORMEN = ['kleinanzeigen'];
    public const MAX_BILDER = 20;
    /** Sammelabfrage: Foto-Hashes bzw. auszuschließende Anzeigen je Anfrage */
    public const MAX_SAMMEL_BILDER = 50;
    public const MAX_AUSSCHLUSS = 50;
    /** Wort-Hashes: eigener Titel, Variante (alle müssen vorkommen), Ausschlusswörter */
    public const MAX_TITELWOERTER = 20;
    public const MAX_VARIANTENWOERTER = 8;
    public const MAX_AUSSCHLUSSWOERTER = 80;
    /** Satz-Hashes: eigene Anzeige, dazu Textauszüge anderer Anzeigen (Suche, Verkäuferliste) */
    public const MAX_SAETZE = 30;
    public const MAX_ANDERE_ANZEIGEN = 40;
    public const MAX_SAETZE_JE_AUSZUG = 8;
    /** Marktpreis: nur mit genug Vergleichsangeboten (wie in der Erweiterung) */
    public const MIN_MARKT_ANZAHL = 5;
    public const MAX_MARKT_ANZAHL = 500;
    private const MAX_KATEGORIE = 100;
    private const MAX_PREIS_CENT = 2_000_000_000;

    private const HEX16 = '/\A[0-9a-f]{16}\z/';
    private const HEX64 = '/\A[0-9a-f]{64}\z/';
    private const ANZEIGEN_ID = '/\A\d{6,20}\z/';

    /**
     * @return array{platform:string, adId:string, sellerHash:string, titleHash:?string,
     *     descHash:?string, priceCents:?int, category:?string, plz2:?string,
     *     imageHashes:list<string>, share:bool, titleWords:list<string>,
     *     variantWords:list<string>, excludeWords:list<string>}
     */
    public static function check(mixed $eingabe): array
    {
        $eingabe = self::objekt($eingabe);
        $platform = self::plattform($eingabe['platform'] ?? null);
        $bilder = self::liste($eingabe['imageHashes'] ?? null, self::HEX16, self::MAX_BILDER, 'imageHashes');

        $preis = $eingabe['priceCents'] ?? null;
        if ($preis !== null && (!is_int($preis) || $preis < 0 || $preis > self::MAX_PREIS_CENT)) {
            throw new ValidierungsFehler('priceCents ist ungültig');
        }

        $kategorie = $eingabe['category'] ?? null;
        // Das u-Flag prüft zugleich auf gültiges UTF-8; Steuerzeichen sind nicht erlaubt
        if ($kategorie !== null && (!is_string($kategorie)
            || preg_match('/\A[^\p{C}]{1,' . self::MAX_KATEGORIE . '}\z/u', $kategorie) !== 1)) {
            throw new ValidierungsFehler('category ist ungültig');
        }

        $share = $eingabe['share'] ?? null;
        if (!is_bool($share)) {
            throw new ValidierungsFehler('share muss true oder false sein');
        }

        return [
            'platform' => $platform,
            'adId' => self::muster($eingabe['adId'] ?? null, self::ANZEIGEN_ID, 'adId'),
            'sellerHash' => self::muster($eingabe['sellerHash'] ?? null, self::HEX64, 'sellerHash'),
            'titleHash' => self::optional($eingabe['titleHash'] ?? null, self::HEX16, 'titleHash'),
            'descHash' => self::optional($eingabe['descHash'] ?? null, self::HEX16, 'descHash'),
            'priceCents' => $preis,
            'category' => $kategorie,
            'plz2' => self::optional($eingabe['plz2'] ?? null, '/\A\d{2}\z/', 'plz2'),
            'imageHashes' => $bilder,
            'share' => $share,
            // Optional (ältere Erweiterungen schicken sie nicht)
            'titleWords' => array_values(array_unique(self::liste($eingabe['titleWords'] ?? [], self::HEX16, self::MAX_TITELWOERTER, 'titleWords'))),
            'variantWords' => array_values(array_unique(self::liste($eingabe['variantWords'] ?? [], self::HEX16, self::MAX_VARIANTENWOERTER, 'variantWords'))),
            'excludeWords' => array_values(array_unique(self::liste($eingabe['excludeWords'] ?? [], self::HEX16, self::MAX_AUSSCHLUSSWOERTER, 'excludeWords'))),
        ];
    }

    /**
     * Inhalt von action=checkImages: adId und sellerHash gehören zur geöffneten Anzeige,
     * excludeAdIds sind die übrigen Anzeigen des Verkäufers (nie ein Treffer).
     *
     * @return array{platform:string, adId:string, sellerHash:string,
     *     imageHashes:list<string>, excludeAdIds:list<string>}
     */
    public static function checkImages(mixed $eingabe): array
    {
        $eingabe = self::objekt($eingabe);
        $platform = self::plattform($eingabe['platform'] ?? null);
        $bilder = self::liste($eingabe['imageHashes'] ?? null, self::HEX16, self::MAX_SAMMEL_BILDER, 'imageHashes');
        if ($bilder === []) {
            throw new ValidierungsFehler('imageHashes darf nicht leer sein');
        }
        return [
            'platform' => $platform,
            'adId' => self::muster($eingabe['adId'] ?? null, self::ANZEIGEN_ID, 'adId'),
            'sellerHash' => self::muster($eingabe['sellerHash'] ?? null, self::HEX64, 'sellerHash'),
            'imageHashes' => $bilder,
            'excludeAdIds' => self::liste($eingabe['excludeAdIds'] ?? [], self::ANZEIGEN_ID, self::MAX_AUSSCHLUSS, 'excludeAdIds'),
        ];
    }

    /**
     * Inhalt von action=sentences: Satz-Hashes der geöffneten Anzeige, ihr Verkäufer-Schlüssel
     * und (zum Speichern) Satz-Hashes aus Textauszügen anderer Anzeigen.
     *
     * @return array{platform:string, adId:string, sellerKey:string, sentences:list<string>,
     *     share:bool, others:list<array{adId:string, sellerKey:string, sentences:list<string>}>}
     */
    public static function sentences(mixed $eingabe): array
    {
        $eingabe = self::objekt($eingabe);
        $share = $eingabe['share'] ?? null;
        if (!is_bool($share)) {
            throw new ValidierungsFehler('share muss true oder false sein');
        }
        $andere = $eingabe['others'] ?? [];
        if (!is_array($andere) || !array_is_list($andere) || count($andere) > self::MAX_ANDERE_ANZEIGEN) {
            throw new ValidierungsFehler('others muss eine Liste mit höchstens ' . self::MAX_ANDERE_ANZEIGEN . ' Einträgen sein');
        }
        return [
            'platform' => self::plattform($eingabe['platform'] ?? null),
            'adId' => self::muster($eingabe['adId'] ?? null, self::ANZEIGEN_ID, 'adId'),
            'sellerKey' => self::muster($eingabe['sellerKey'] ?? null, self::HEX64, 'sellerKey'),
            'sentences' => array_values(array_unique(self::liste($eingabe['sentences'] ?? [], self::HEX16, self::MAX_SAETZE, 'sentences'))),
            'share' => $share,
            'others' => array_map(static function (mixed $eintrag): array {
                if (!is_array($eintrag) || array_is_list($eintrag)) {
                    throw new ValidierungsFehler('others enthält einen ungültigen Eintrag');
                }
                return [
                    'adId' => self::muster($eintrag['adId'] ?? null, self::ANZEIGEN_ID, 'others.adId'),
                    'sellerKey' => self::muster($eintrag['sellerKey'] ?? null, self::HEX64, 'others.sellerKey'),
                    'sentences' => array_values(array_unique(self::liste($eintrag['sentences'] ?? null, self::HEX16, self::MAX_SAETZE_JE_AUSZUG, 'others.sentences'))),
                ];
            }, $andere),
        ];
    }

    /**
     * Inhalt von action=market: Anfrage-Hash, optional (mit share) ein selbst ermittelter Marktpreis.
     *
     * @return array{platform:string, queryHash:string, share:bool, median:?int, count:?int}
     */
    public static function market(mixed $eingabe): array
    {
        $eingabe = self::objekt($eingabe);
        $share = $eingabe['share'] ?? null;
        if (!is_bool($share)) {
            throw new ValidierungsFehler('share muss true oder false sein');
        }
        $median = $eingabe['median'] ?? null;
        $anzahl = $eingabe['count'] ?? null;
        if (($median === null) !== ($anzahl === null)) {
            throw new ValidierungsFehler('median und count nur zusammen');
        }
        if ($median !== null && (!is_int($median) || $median < 1 || $median > self::MAX_PREIS_CENT)) {
            throw new ValidierungsFehler('median ist ungültig');
        }
        if ($anzahl !== null && (!is_int($anzahl) || $anzahl < self::MIN_MARKT_ANZAHL || $anzahl > self::MAX_MARKT_ANZAHL)) {
            throw new ValidierungsFehler('count ist ungültig');
        }
        return [
            'platform' => self::plattform($eingabe['platform'] ?? null),
            'queryHash' => self::muster($eingabe['queryHash'] ?? null, self::HEX16, 'queryHash'),
            'share' => $share,
            'median' => $median,
            'count' => $anzahl,
        ];
    }

    private static function objekt(mixed $eingabe): array
    {
        if (!is_array($eingabe) || array_is_list($eingabe)) {
            throw new ValidierungsFehler('Der Inhalt muss ein JSON-Objekt sein');
        }
        return $eingabe;
    }

    private static function plattform(mixed $wert): string
    {
        if (!in_array($wert, self::PLATTFORMEN, true)) {
            throw new ValidierungsFehler('platform ist unbekannt');
        }
        return $wert;
    }

    /** @return list<string> */
    private static function liste(mixed $werte, string $muster, int $maximum, string $feld): array
    {
        if (!is_array($werte) || !array_is_list($werte) || count($werte) > $maximum) {
            throw new ValidierungsFehler($feld . ' muss eine Liste mit höchstens ' . $maximum . ' Einträgen sein');
        }
        foreach ($werte as $wert) {
            self::muster($wert, $muster, $feld);
        }
        return $werte;
    }

    private static function muster(mixed $wert, string $muster, string $feld): string
    {
        if (!is_string($wert) || preg_match($muster, $wert) !== 1) {
            throw new ValidierungsFehler($feld . ' ist ungültig');
        }
        return $wert;
    }

    private static function optional(mixed $wert, string $muster, string $feld): ?string
    {
        return $wert === null ? null : self::muster($wert, $muster, $feld);
    }
}
