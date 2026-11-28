<?php
declare(strict_types=1);

/** Fehler in den Eingabedaten; die Meldung wird an den Client geschickt. */
final class ValidierungsFehler extends InvalidArgumentException
{
}

/** Strenge Prüfung des Anfrage-Inhalts von action=check. */
final class Validator
{
    public const PLATTFORMEN = ['kleinanzeigen'];
    public const MAX_BILDER = 20;
    private const MAX_KATEGORIE = 100;
    private const MAX_PREIS_CENT = 2_000_000_000;

    private const HEX16 = '/\A[0-9a-f]{16}\z/';
    private const HEX64 = '/\A[0-9a-f]{64}\z/';

    /**
     * @return array{platform:string, adId:string, sellerHash:string, titleHash:?string,
     *     descHash:?string, priceCents:?int, category:?string, plz2:?string,
     *     imageHashes:list<string>, share:bool}
     */
    public static function check(mixed $eingabe): array
    {
        if (!is_array($eingabe) || array_is_list($eingabe)) {
            throw new ValidierungsFehler('Der Inhalt muss ein JSON-Objekt sein');
        }

        $platform = $eingabe['platform'] ?? null;
        if (!in_array($platform, self::PLATTFORMEN, true)) {
            throw new ValidierungsFehler('platform ist unbekannt');
        }

        $bilder = $eingabe['imageHashes'] ?? null;
        if (!is_array($bilder) || !array_is_list($bilder) || count($bilder) > self::MAX_BILDER) {
            throw new ValidierungsFehler('imageHashes muss eine Liste mit höchstens ' . self::MAX_BILDER . ' Einträgen sein');
        }
        foreach ($bilder as $hash) {
            self::muster($hash, self::HEX16, 'imageHashes');
        }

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
            'adId' => self::muster($eingabe['adId'] ?? null, '/\A\d{6,20}\z/', 'adId'),
            'sellerHash' => self::muster($eingabe['sellerHash'] ?? null, self::HEX64, 'sellerHash'),
            'titleHash' => self::optional($eingabe['titleHash'] ?? null, self::HEX16, 'titleHash'),
            'descHash' => self::optional($eingabe['descHash'] ?? null, self::HEX16, 'descHash'),
            'priceCents' => $preis,
            'category' => $kategorie,
            'plz2' => self::optional($eingabe['plz2'] ?? null, '/\A\d{2}\z/', 'plz2'),
            'imageHashes' => $bilder,
            'share' => $share,
        ];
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
