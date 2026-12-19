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

    /** Rückmeldungen */
    public const CLIENTS = ['chrome', 'firefox', 'android'];
    public const URTEILE = ['passt', 'zu_streng', 'zu_mild', 'sonstiges'];
    public const MAX_GRUENDE = 40;
    public const MAX_KOMMENTAR = 300;
    public const MAX_BESCHREIBUNG = 6000;
    /** Größe der gespeicherten Momentaufnahme (JSON in Bytes) */
    public const MAX_MOMENTAUFNAHME = 16000;
    /** Gegen-Anzeigen je Liste in der Momentaufnahme (Fotos bzw. Texte und Sätze) */
    public const MAX_TREFFER = 10;
    /** Art eines Treffers = Kennung des Grundes in der Erweiterung */
    private const TREFFER_ARTEN_FOTO = ['foto-fremder-verkaeufer', 'foto-original', 'herstellerfoto', 'foto-gleicher-verkaeufer'];
    private const TREFFER_ARTEN_TEXT = ['text-fremder-verkaeufer', 'textbaustein', 'text-gleicher-verkaeufer'];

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

    /**
     * Rückmeldung zu einer Bewertung. Geprüft wird jedes Feld; Unbekanntes wird abgelehnt. Die
     * Momentaufnahme enthält die ausgelesenen Anzeigedaten ohne Verkäufername, Nutzernummer und Fotos.
     */
    public static function feedback(mixed $eingabe): array
    {
        $e = self::nurFelder(self::objekt($eingabe), ['platform', 'adId', 'client', 'version', 'verdict', 'score', 'reasons', 'comment', 'snapshot'], '');
        $urteil = self::auswahl($e['verdict'] ?? null, self::URTEILE, 'verdict');
        $kommentar = self::text($e['comment'] ?? null, self::MAX_KOMMENTAR, 'comment', true);
        $gruende = $e['reasons'] ?? null;
        if (!is_array($gruende) || !array_is_list($gruende) || count($gruende) > self::MAX_GRUENDE) {
            throw new ValidierungsFehler('reasons muss eine Liste mit höchstens ' . self::MAX_GRUENDE . ' Einträgen sein');
        }
        $momentaufnahme = self::momentaufnahme($e['snapshot'] ?? null);
        $bytes = strlen(json_encode($momentaufnahme, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        if ($bytes > self::MAX_MOMENTAUFNAHME) {
            throw new ValidierungsFehler('snapshot ist zu groß');
        }
        return [
            'platform' => self::plattform($e['platform'] ?? null),
            'adId' => self::muster($e['adId'] ?? null, self::ANZEIGEN_ID, 'adId'),
            'client' => self::auswahl($e['client'] ?? null, self::CLIENTS, 'client'),
            'version' => self::muster($e['version'] ?? null, '/\A\d{1,3}(\.\d{1,4}){1,3}\z/', 'version'),
            'verdict' => $urteil,
            'score' => self::ganzzahl($e['score'] ?? null, 0, 100, 'score'),
            'reasons' => array_map(static function (mixed $grund): array {
                $g = self::nurFelder(self::objekt($grund), ['id', 'punkte'], 'reasons.');
                return [
                    'id' => self::muster($g['id'] ?? null, '/\A[a-z0-9-]{1,40}\z/', 'reasons.id'),
                    'punkte' => self::ganzzahl($g['punkte'] ?? null, -100, 100, 'reasons.punkte'),
                ];
            }, $gruende),
            'comment' => $kommentar === '' ? null : $kommentar,
            'snapshot' => $momentaufnahme,
        ];
    }

    /**
     * Status einer oder mehrerer Meldungen (Auswertung, action=meldungStatus).
     * @return array{ids:list<int>, status:string, notiz:?string} notiz null = unverändert
     */
    public static function meldungStatus(mixed $eingabe): array
    {
        $e = self::nurFelder(self::objekt($eingabe), ['ids', 'status', 'notiz'], '');
        $ids = $e['ids'] ?? null;
        if (!is_array($ids) || !array_is_list($ids) || $ids === [] || count($ids) > 100) {
            throw new ValidierungsFehler('ids muss eine Liste mit 1 bis 100 Nummern sein');
        }
        foreach ($ids as $id) {
            if (!is_int($id) || $id < 1) {
                throw new ValidierungsFehler('ids enthält eine ungültige Nummer');
            }
        }
        return [
            'ids' => array_values(array_unique($ids)),
            'status' => self::auswahl($e['status'] ?? null, Rueckmeldung::STATUS, 'status'),
            'notiz' => array_key_exists('notiz', $e) ? self::text($e['notiz'], self::MAX_KOMMENTAR, 'notiz', false) : null,
        ];
    }

    /**
     * Löschen von Tester-Adressen: ausdrücklich { "alle": true } oder { "ids": [Nummern] } (1 bis 100
     * ganze Zahlen ab 1), nie beides, sonst nichts (Schutz vor Versehen).
     * @return true|list<int> true = alle, sonst die Nummern ohne Doppelte
     */
    public static function testerLoeschen(mixed $eingabe): bool|array
    {
        $e = self::nurFelder(self::objekt($eingabe), ['alle', 'ids'], '');
        if (array_key_exists('ids', $e)) {
            if (array_key_exists('alle', $e)) {
                throw new ValidierungsFehler('entweder alle oder ids');
            }
            $ids = $e['ids'];
            if (!is_array($ids) || !array_is_list($ids) || $ids === [] || count($ids) > 100) {
                throw new ValidierungsFehler('ids muss eine Liste mit 1 bis 100 Nummern sein');
            }
            foreach ($ids as $id) {
                if (!is_int($id) || $id < 1) {
                    throw new ValidierungsFehler('ids enthält eine ungültige Nummer');
                }
            }
            return array_values(array_unique($ids));
        }
        if (($e['alle'] ?? null) !== true) {
            throw new ValidierungsFehler('alle muss true sein');
        }
        return true;
    }

    private static function momentaufnahme(mixed $wert): array
    {
        $m = self::nurFelder(self::objekt($wert), ['anzeige', 'konto', 'preis', 'treffer'], 'snapshot.');
        $a = self::nurFelder(self::objekt($m['anzeige'] ?? null), ['titel', 'preisCent', 'preisTyp', 'preisVorherCent', 'eingestellt',
            'kategorie', 'kategorieId', 'beschreibung', 'bilderAnzahl', 'fotoHashes', 'produktbild', 'abzeichen',
            'versandMoeglich', 'nurAbholung', 'sicherBezahlen', 'zustand'], 'snapshot.anzeige.');
        $k = self::nurFelder(self::objekt($m['konto'] ?? null), ['aktivSeit', 'gewerblich', 'impressum', 'anzeigenOnline',
            'bewertungen', 'allgemeinerName'], 'snapshot.konto.');
        $kategorie = $a['kategorie'] ?? null;
        if ($kategorie !== null && (!is_array($kategorie) || !array_is_list($kategorie) || count($kategorie) > 8)) {
            throw new ValidierungsFehler('snapshot.anzeige.kategorie ist ungültig');
        }
        $abzeichen = $a['abzeichen'] ?? null;
        if ($abzeichen !== null && (!is_array($abzeichen) || !array_is_list($abzeichen) || count($abzeichen) > 10)) {
            throw new ValidierungsFehler('snapshot.anzeige.abzeichen ist ungültig');
        }
        $kategorieId = $a['kategorieId'] ?? null;
        if (is_int($kategorieId)) {
            $kategorieId = (string) $kategorieId;
        }
        $datum = '/\A\d{4}-\d{2}-\d{2}\z/';
        $ergebnis = [
            'anzeige' => [
                'titel' => self::text($a['titel'] ?? null, 200, 'snapshot.anzeige.titel', false),
                'preisCent' => self::ganzzahlOderNull($a['preisCent'] ?? null, 0, self::MAX_PREIS_CENT, 'snapshot.anzeige.preisCent'),
                'preisTyp' => self::optional($a['preisTyp'] ?? null, '/\A[a-z_]{1,20}\z/', 'snapshot.anzeige.preisTyp'),
                'preisVorherCent' => self::ganzzahlOderNull($a['preisVorherCent'] ?? null, 0, self::MAX_PREIS_CENT, 'snapshot.anzeige.preisVorherCent'),
                'eingestellt' => self::optional($a['eingestellt'] ?? null, $datum, 'snapshot.anzeige.eingestellt'),
                'kategorie' => $kategorie === null ? null
                    : array_map(static fn ($teil) => self::text($teil, 80, 'snapshot.anzeige.kategorie', false), $kategorie),
                'kategorieId' => self::optional($kategorieId, '/\A\d{1,6}\z/', 'snapshot.anzeige.kategorieId'),
                'beschreibung' => self::text($a['beschreibung'] ?? null, self::MAX_BESCHREIBUNG, 'snapshot.anzeige.beschreibung', true),
                'bilderAnzahl' => self::ganzzahl($a['bilderAnzahl'] ?? 0, 0, 100, 'snapshot.anzeige.bilderAnzahl'),
                'fotoHashes' => self::liste($a['fotoHashes'] ?? [], self::HEX16, self::MAX_BILDER, 'snapshot.anzeige.fotoHashes'),
                'produktbild' => self::wahrOderNull($a['produktbild'] ?? null, 'snapshot.anzeige.produktbild'),
                'abzeichen' => $abzeichen === null ? null
                    : array_map(static fn ($teil) => self::text($teil, 60, 'snapshot.anzeige.abzeichen', false), $abzeichen),
                'versandMoeglich' => self::wahrOderNull($a['versandMoeglich'] ?? null, 'snapshot.anzeige.versandMoeglich'),
                'nurAbholung' => self::wahrOderNull($a['nurAbholung'] ?? null, 'snapshot.anzeige.nurAbholung'),
                'sicherBezahlen' => self::wahrOderNull($a['sicherBezahlen'] ?? null, 'snapshot.anzeige.sicherBezahlen'),
                // Zustand aus den Merkmalen der Anzeige (ab Backend 1.10.0, optional)
                'zustand' => self::optional($a['zustand'] ?? null, '/\A(?:neu|sehr_gut|gut|in_ordnung|defekt)\z/', 'snapshot.anzeige.zustand'),
            ],
            'konto' => [
                'aktivSeit' => self::optional($k['aktivSeit'] ?? null, $datum, 'snapshot.konto.aktivSeit'),
                'gewerblich' => self::wahrOderNull($k['gewerblich'] ?? null, 'snapshot.konto.gewerblich'),
                'impressum' => self::wahrOderNull($k['impressum'] ?? null, 'snapshot.konto.impressum'),
                'anzeigenOnline' => self::ganzzahlOderNull($k['anzeigenOnline'] ?? null, 0, 1_000_000, 'snapshot.konto.anzeigenOnline'),
                'bewertungen' => self::ganzzahlOderNull($k['bewertungen'] ?? null, 0, 10_000_000, 'snapshot.konto.bewertungen'),
                'allgemeinerName' => self::wahrOderNull($k['allgemeinerName'] ?? null, 'snapshot.konto.allgemeinerName') ?? false,
            ],
            'preis' => null,
            'treffer' => self::treffer($m['treffer'] ?? null),
        ];
        if (($m['preis'] ?? null) !== null) {
            $p = self::nurFelder(self::objekt($m['preis']), ['median', 'anzahl', 'kategorie', 'suchanfrage', 'vonAnderen', 'fotoMedian', 'fotoAnzahl'], 'snapshot.preis.');
            $preisKategorie = $p['kategorie'] ?? null;
            if (is_int($preisKategorie)) {
                $preisKategorie = (string) $preisKategorie;
            }
            $ergebnis['preis'] = [
                'median' => self::ganzzahlOderNull($p['median'] ?? null, 0, self::MAX_PREIS_CENT, 'snapshot.preis.median'),
                'anzahl' => self::ganzzahl($p['anzahl'] ?? 0, 0, 100_000, 'snapshot.preis.anzahl'),
                'kategorie' => self::optional($preisKategorie, '/\A[0-9a-z]{1,20}\z/', 'snapshot.preis.kategorie'),
                'suchanfrage' => self::text($p['suchanfrage'] ?? null, 200, 'snapshot.preis.suchanfrage', false),
                'vonAnderen' => self::wahrOderNull($p['vonAnderen'] ?? null, 'snapshot.preis.vonAnderen') ?? false,
                'fotoMedian' => self::ganzzahlOderNull($p['fotoMedian'] ?? null, 0, self::MAX_PREIS_CENT, 'snapshot.preis.fotoMedian'),
                'fotoAnzahl' => self::ganzzahlOderNull($p['fotoAnzahl'] ?? null, 0, 100_000, 'snapshot.preis.fotoAnzahl'),
            ];
        }
        return $ergebnis;
    }

    /**
     * Gegen-Anzeigen zu gleichen Fotos, Texten und Sätzen (nur Anzeigen-IDs, Foto-Abstand, Art).
     * Fehlt der Block (ältere Erweiterung) oder ist er leer, wird null gespeichert.
     * @return array{fotos:list<array>, texte:list<array>}|null
     */
    private static function treffer(mixed $wert): ?array
    {
        if ($wert === null) {
            return null;
        }
        $t = self::nurFelder(self::objekt($wert), ['fotos', 'texte'], 'snapshot.treffer.');
        $liste = static function (mixed $eintraege, string $feld, array $arten, bool $mitDistanz): array {
            if (!is_array($eintraege) || !array_is_list($eintraege) || count($eintraege) > self::MAX_TREFFER) {
                throw new ValidierungsFehler("snapshot.treffer.$feld muss eine Liste mit höchstens " . self::MAX_TREFFER . ' Einträgen sein');
            }
            return array_map(static function (mixed $eintrag) use ($feld, $arten, $mitDistanz): array {
                $e = self::nurFelder(self::objekt($eintrag), $mitDistanz ? ['adId', 'distanz', 'wechsel', 'art'] : ['adId', 'art'], "snapshot.treffer.$feld.");
                $ergebnis = ['adId' => self::muster($e['adId'] ?? null, self::ANZEIGEN_ID, "snapshot.treffer.$feld.adId")];
                if ($mitDistanz) {
                    $ergebnis['distanz'] = self::ganzzahlOderNull($e['distanz'] ?? null, 0, 64, "snapshot.treffer.$feld.distanz");
                    // Bit-Wechsel des eigenen Fotos (ab Backend 1.10.0, optional; 8 Zeilen × 7 Paare = höchstens 56)
                    if (array_key_exists('wechsel', $e)) {
                        $ergebnis['wechsel'] = self::ganzzahlOderNull($e['wechsel'], 0, 56, "snapshot.treffer.$feld.wechsel");
                    }
                }
                $ergebnis['art'] = self::auswahl($e['art'] ?? null, $arten, "snapshot.treffer.$feld.art");
                return $ergebnis;
            }, $eintraege);
        };
        $fotos = $liste($t['fotos'] ?? [], 'fotos', self::TREFFER_ARTEN_FOTO, true);
        $texte = $liste($t['texte'] ?? [], 'texte', self::TREFFER_ARTEN_TEXT, false);
        return $fotos || $texte ? ['fotos' => $fotos, 'texte' => $texte] : null;
    }

    /** Lehnt Felder ab, die nicht in der Liste stehen. */
    private static function nurFelder(array $objekt, array $erlaubt, string $vorsilbe): array
    {
        foreach (array_keys($objekt) as $feld) {
            if (!in_array($feld, $erlaubt, true)) {
                throw new ValidierungsFehler($vorsilbe . $feld . ' ist unbekannt');
            }
        }
        return $objekt;
    }

    /**
     * Freitext ohne HTML: Tags fallen weg, übrige spitze Klammern werden ersetzt, Steuerzeichen
     * entfernt (Zeilenumbrüche nur mehrzeilig). null wird zu ''. Zu lange Texte werden abgelehnt.
     */
    private static function text(mixed $wert, int $maximum, string $feld, bool $mehrzeilig): string
    {
        if ($wert === null) {
            return '';
        }
        if (!is_string($wert) || !mb_check_encoding($wert, 'UTF-8')) {
            throw new ValidierungsFehler($feld . ' ist ungültig');
        }
        $text = str_replace(["\r\n", "\r"], "\n", $wert);
        // Nur echte Tags (<b>, </p>, <!-- -->) entfernen, nicht Vergleiche wie '3 < 5 > 2'
        $text = preg_replace('#<[/!]?[a-zA-Z!][^<>]*>#u', ' ', $text);
        $text = str_replace(['<', '>'], ['‹', '›'], $text);
        $text = preg_replace($mehrzeilig ? '/[^\P{C}\n]/u' : '/\p{C}/u', ' ', $text);
        $text = preg_replace('/[ \t]+/u', ' ', $text);
        $text = trim(preg_replace('/ ?\n ?/u', "\n", $text));
        $text = preg_replace('/\n{3,}/u', "\n\n", $text);
        if (mb_strlen($text) > $maximum) {
            throw new ValidierungsFehler($feld . ' ist zu lang');
        }
        return $text;
    }

    private static function auswahl(mixed $wert, array $erlaubt, string $feld): string
    {
        if (!in_array($wert, $erlaubt, true)) {
            throw new ValidierungsFehler($feld . ' ist ungültig');
        }
        return $wert;
    }

    private static function ganzzahl(mixed $wert, int $min, int $max, string $feld): int
    {
        if (!is_int($wert) || $wert < $min || $wert > $max) {
            throw new ValidierungsFehler($feld . ' ist ungültig');
        }
        return $wert;
    }

    private static function ganzzahlOderNull(mixed $wert, int $min, int $max, string $feld): ?int
    {
        return $wert === null ? null : self::ganzzahl($wert, $min, $max, $feld);
    }

    private static function wahrOderNull(mixed $wert, string $feld): ?bool
    {
        if ($wert !== null && !is_bool($wert)) {
            throw new ValidierungsFehler($feld . ' muss true, false oder null sein');
        }
        return $wert;
    }

    /** Unabhängig von Anzeigen. Auch automatisch angehängte Felder ablehnen. */
    public static function idee(mixed $eingabe): array
    {
        $daten = self::objekt($eingabe);
        if (array_diff(array_keys($daten), ['kategorie', 'nachricht'])) {
            throw new ValidierungsFehler('Unbekanntes Feld');
        }
        $kategorie = self::auswahl($daten['kategorie'] ?? null, ['idee', 'design', 'technik', 'sonstiges'], 'kategorie');
        $roh = $daten['nachricht'] ?? null;
        if (!is_string($roh) || mb_strlen($roh, 'UTF-8') > 1000) {
            throw new ValidierungsFehler('Nachricht fehlt oder ist zu lang');
        }
        $nachricht = self::text($roh, 1000, 'nachricht', true);
        if (!preg_match('/[\p{L}\p{N}\p{S}]/u', $nachricht)) {
            throw new ValidierungsFehler('Leere Nachricht');
        }
        return compact('kategorie', 'nachricht');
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
