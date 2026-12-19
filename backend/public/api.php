<?php
/**
 * Einziger Einstiegspunkt der Schnittstelle.
 *
 *   GET  api.php?action=health  → { ok: true, version }
 *   POST api.php?action=check   → { ok: true, data: { imageMatches, textMatches, priceMedian, priceCount, variantPrices } }
 *   POST api.php?action=checkImages → { ok: true, data: { imageMatches } }
 *        Sammelabfrage für die Vorschaubilder der weiteren Anzeigen eines Verkäufers,
 *        höchstens 50 Foto-Hashes; speichert nichts.
 *   POST api.php?action=sentences → { ok: true, data: { sentenceMatches } }
 *        Satz-Hashes der Anzeige (und aus Textauszügen anderer Anzeigen) abgleichen, mit
 *        share auch speichern.
 *   POST api.php?action=market → { ok: true, data: { market } }
 *        Marktpreis je Suchanfrage (24 h, erst ab 2 übereinstimmenden Nutzern); mit share und
 *        median/count wird die Meldung dieses Nutzers (IP-Hash) gespeichert.
 *   POST api.php?action=idee { kategorie, nachricht } → { ok: true, data: { gespeichert: true } }
 *   GET  api.php?action=ideen[&nach=ID] nur mit Verwaltungsschlüssel und ohne Origin
 *   POST api.php?action=feedback → { ok: true, data: { gespeichert: true } }
 *        Rückmeldung „Passt“ / „Falsch bewertet“ mit Momentaufnahme (eine je Anzeige und Nutzer).
 *   GET  api.php?action=meldungen[&seit=JJJJ-MM-TT][&status=neu|erledigt|verworfen] → { ok: true, data: { meldungen } }
 *   POST api.php?action=meldungStatus { ids, status, notiz? } → { ok: true, data: { geaendert: [ids] } }
 *        Beide nur mit Kopfzeile "X-TagCheck-Schluessel: <feedback_key aus config.php>", ohne Origin
 *        (Werkzeug tools/meldungen.mjs). Meldungen fließen nie automatisch in den Score ein.
 *   POST api.php?action=testerAnmeldung (Formular auf tagcheck.info/app.html, Origin nur tagcheck.info)
 *        email, einwilligung, sprache, Honeypot "homepage" → Weiterleitung 303 zurück auf die Seite
 *        (#tester-danke, #tester-fehler, #tester-einwilligung, #tester-zuviele, #tester-technisch).
 *   GET  api.php?action=testerListe → { ok: true, data: { tester: [{ id, email, lang, createdAt }] } }
 *   POST api.php?action=testerLoeschen { alle: true } oder { ids: [1–100 Nummern] } → { ok: true, data: { geloescht } }
 *        Beide mit dem Schlüssel wie meldungen (Werkzeug tools/tester.mjs).
 */
declare(strict_types=1);

const VERSION = '1.12.0';
const MAX_INHALT_BYTES = 16384;
// Rückmeldungen enthalten eine Momentaufnahme der Anzeige (Beschreibung bis 6000 Zeichen)
const MAX_FEEDBACK_BYTES = 40960;
// Seiten, deren Formular die Tester-Anmeldung abschicken darf (der Browser sendet sie als Origin)
const WEB_ORIGINS = ['https://www.tagcheck.info', 'https://tagcheck.info'];

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
// Die Antwort ist reines JSON: nichts darin darf als Seite ausgeführt oder eingebettet werden
header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
header('Referrer-Policy: no-referrer');
header_remove('X-Powered-By');

require __DIR__ . '/../src/Db.php';
require __DIR__ . '/../src/RateLimit.php';
require __DIR__ . '/../src/Ideen.php';
require __DIR__ . '/../src/Validator.php';
require __DIR__ . '/../src/Matcher.php';
require __DIR__ . '/../src/Rueckmeldung.php';
require __DIR__ . '/../src/Tester.php';

function antworte(int $status, array $inhalt): never
{
    http_response_code($status);
    echo json_encode($inhalt, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fehler(int $status, string $meldung): never
{
    antworte($status, ['ok' => false, 'error' => $meldung]);
}

/**
 * Zurück auf die Seite mit dem Anmeldeformular; die Meldung steht dort hinter der Sprungmarke
 * (nur CSS, kein JavaScript). Die Seite kommt aus einer festen Liste: das Feld "ziel" wählt nur
 * zwischen Startseite ("start") und Hilfeseite ("app", Standard für alles andere), "sprache" zwischen
 * Deutsch und Englisch. Nichts aus der Anfrage landet in der Adresse.
 */
function testerWeiter(string $anker): never
{
    $englisch = Tester::sprache($_POST['sprache'] ?? null) === 'en';
    $start = ($_POST['ziel'] ?? null) === 'start';
    $seite = $start ? ($englisch ? 'en/' : '') : ($englisch ? 'en/app.html' : 'app.html');
    header('Location: https://tagcheck.info/' . $seite . '#' . $anker, true, 303);
    exit;
}

/** Erlaubt sind exakte Einträge; "moz-extension://*" steht für jede Firefox-Kennung. */
function originErlaubt(string $origin, array $erlaubt): bool
{
    foreach ($erlaubt as $eintrag) {
        if ($eintrag === $origin) {
            return true;
        }
        if ($eintrag === 'moz-extension://*'
            && preg_match('#\Amoz-extension://[0-9a-zA-Z.-]+\z#', $origin) === 1) {
            return true;
        }
    }
    return false;
}

try {
    try {
        $config = Db::config();
    } catch (RuntimeException $e) {
        fehler(500, $e->getMessage());
    }

    $methode = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $aktion = $_GET['action'] ?? '';
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $erlaubt = $origin !== '' && originErlaubt($origin, (array) ($config['allowed_origins'] ?? []));

    header('Vary: Origin');
    if ($erlaubt) {
        header('Access-Control-Allow-Origin: ' . $origin);
    }

    // Fremde Webseiten werden immer abgewiesen. Ohne Origin (Aufruf direkt im Browser bzw. aus
    // dem Auswertungswerkzeug) sind nur der Funktionstest und die geschützten Abrufe erlaubt.
    // Das Anmeldeformular auf tagcheck.info schickt als Browser immer seine eigene Herkunft mit;
    // nur diese beiden Adressen dürfen die Tester-Anmeldung abschicken (nie die Erweiterungen).
    if ($aktion === 'ideen' && $origin !== '') {
        fehler(403, 'Herkunft nicht erlaubt');
    }
    if ($aktion === 'testerAnmeldung') {
        if (!in_array($origin, WEB_ORIGINS, true)) {
            fehler(403, 'Herkunft nicht erlaubt');
        }
    } elseif (!$erlaubt && ($origin !== '' || !in_array($aktion, ['health', 'meldungen', 'meldungStatus', 'ideen', 'testerListe', 'testerLoeschen'], true))) {
        fehler(403, 'Herkunft nicht erlaubt');
    }

    if ($methode === 'OPTIONS') {
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type');
        header('Access-Control-Max-Age: 600');
        http_response_code(204);
        exit;
    }

    $routen = ['health' => 'GET', 'check' => 'POST', 'checkImages' => 'POST', 'sentences' => 'POST', 'market' => 'POST',
        'idee' => 'POST', 'ideen' => 'GET',
        'feedback' => 'POST', 'meldungen' => 'GET', 'meldungStatus' => 'POST',
        'testerAnmeldung' => 'POST', 'testerListe' => 'GET', 'testerLoeschen' => 'POST'];
    if (!is_string($aktion) || !isset($routen[$aktion])) {
        fehler(404, 'Unbekannte Aktion');
    }
    if ($methode !== $routen[$aktion]) {
        header('Allow: ' . $routen[$aktion] . ', OPTIONS');
        fehler(405, 'Methode nicht erlaubt');
    }

    try {
        $pdo = Db::verbinde($config['db']);
    } catch (PDOException $e) {
        error_log('TagCheck: ' . $e->getMessage());
        if ($aktion === 'testerAnmeldung') {
            testerWeiter('tester-technisch');
        }
        fehler(500, 'Datenbank nicht erreichbar – Zugangsdaten in config.php prüfen');
    }

    try {
        $limit = new RateLimit($pdo, (string) $config['salt'], (int) ($config['rate_limit'] ?? 60));
        $imLimit = $limit->erlaubt($_SERVER['REMOTE_ADDR'] ?? '');
        // Auch beim Schreiben absichern. Eine unvollständige Bestandstabelle
        // darf das Tageslimit nicht aushebeln, selbst wenn kein Healthcheck lief.
        if ($aktion === 'health' || $aktion === 'idee') {
            $pdo->query('SELECT id, category, message, created_utc, daily_slot FROM general_feedback LIMIT 0');
            // IF NOT EXISTS repariert keine alte Tabelle. Ohne eindeutige Tagesplätze
            // würde das Limit für allgemeines Feedback auch bei gültigen Spalten ausfallen.
            $tagesindex = $pdo->query("SELECT 1 FROM information_schema.STATISTICS
                WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'general_feedback' AND NON_UNIQUE = 0
                GROUP BY INDEX_NAME HAVING COUNT(*) = 1 AND MAX(COLUMN_NAME) = 'daily_slot'
                    AND MAX(SUB_PART) IS NULL LIMIT 1");
            if (!$tagesindex->fetchColumn()) {
                fehler(500, 'Datenbankfehler – Index für allgemeines Feedback fehlt');
            }
        }
        if ($aktion === 'health') {
            // Prüft, ob schema.sql vollständig importiert wurde
            $pdo->query('SELECT 1 FROM ads LEFT JOIN ad_images ON ad_images.ad_ref = ads.id
                         LEFT JOIN ad_words ON ad_words.ad_ref = ads.id LIMIT 1');
            $pdo->query('SELECT 1 FROM ad_sentences LIMIT 1');
            $pdo->query('SELECT 1 FROM market_reports LIMIT 1');
            $pdo->query('SELECT status, note FROM feedback LIMIT 1');
            $pdo->query('SELECT 1 FROM testers LIMIT 1');
        }
    } catch (PDOException $e) {
        error_log('TagCheck: ' . $e->getMessage());
        if ($aktion === 'testerAnmeldung') {
            testerWeiter('tester-technisch');
        }
        fehler(500, 'Datenbankfehler – wurde schema.sql importiert?');
    }
    // Das Formular bekommt keine JSON-Fehlerseite, sondern kommt mit einer Meldung zurück (siehe unten)
    if (!$imLimit && $aktion !== 'testerAnmeldung') {
        header('Retry-After: ' . RateLimit::FENSTER_SEKUNDEN);
        fehler(429, 'Zu viele Anfragen, bitte kurz warten');
    }

    if ($aktion === 'health') {
        antworte(200, ['ok' => true, 'version' => VERSION]);
    }

    // Geschützter Abruf und Status der Rückmeldungen (Schlüssel nur in einer Kopfzeile, nie in der Adresse)
    if (in_array($aktion, ['meldungen', 'meldungStatus', 'ideen', 'testerListe', 'testerLoeschen'], true)) {
        // Eigene Kopfzeile statt Authorization: Die reicht Apache/FastCGI (Plesk) nicht immer an PHP weiter
        $schluessel = (string) ($_SERVER['HTTP_X_TAGCHECK_SCHLUESSEL'] ?? '');
        if (!Rueckmeldung::schluesselPasst((string) ($config['feedback_key'] ?? ''), $schluessel)) {
            fehler(403, 'Schlüssel fehlt oder ist falsch (feedback_key in config.php)');
        }
    }
    if ($aktion === 'ideen') {
        $nach = $_GET['nach'] ?? '0';
        if (!is_string($nach) || !preg_match('/\A[0-9]{1,15}\z/', $nach)) {
            fehler(400, 'Ungültige Nummer');
        }
        header('Cache-Control: no-store');
        antworte(200, ['ok' => true, 'data' => ['ideen' => (new Ideen($pdo))->liste((int) $nach)]]);
    }
    if ($aktion === 'testerListe') {
        antworte(200, ['ok' => true, 'data' => ['tester' => (new Tester($pdo))->liste()]]);
    }
    if ($aktion === 'meldungen') {
        $seit = $_GET['seit'] ?? null;
        if ($seit !== null && (!is_string($seit) || preg_match('/\A\d{4}-\d{2}-\d{2}\z/', $seit) !== 1
            || !checkdate((int) substr($seit, 5, 2), (int) substr($seit, 8, 2), (int) substr($seit, 0, 4)))) {
            fehler(400, 'seit muss ein Datum JJJJ-MM-TT sein');
        }
        $status = $_GET['status'] ?? null;
        if ($status !== null && !in_array($status, Rueckmeldung::STATUS, true)) {
            fehler(400, 'status muss neu, erledigt oder verworfen sein');
        }
        antworte(200, ['ok' => true, 'data' => ['meldungen' => (new Rueckmeldung($pdo))->liste($seit, $status)]]);
    }

    // Anmeldeformular für den Play-Store-Test (tagcheck.info/app.html): ein Formular ohne JavaScript,
    // deshalb kein JSON, sondern eine Weiterleitung zurück auf die Seite (mit Meldung per Sprungmarke)
    if ($aktion === 'testerAnmeldung') {
        if (!$imLimit) {
            testerWeiter('tester-zuviele');
        }
        // Honeypot: Menschen sehen das Feld nicht; Bots füllen es und bekommen trotzdem ein "Danke"
        if (trim((string) ($_POST['homepage'] ?? '')) !== '') {
            testerWeiter('tester-danke');
        }
        $adresse = Tester::email($_POST['email'] ?? null);
        if ($adresse === null) {
            testerWeiter('tester-fehler');
        }
        if (($_POST['einwilligung'] ?? '') === '') {
            testerWeiter('tester-einwilligung');
        }
        $tester = new Tester($pdo);
        if ($tester->zuViele()) {
            testerWeiter('tester-zuviele');
        }
        $tester->eintragen($adresse, Tester::sprache($_POST['sprache'] ?? null));
        testerWeiter('tester-danke');
    }

    // action=check und action=checkImages
    if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) {
        fehler(415, 'Content-Type muss application/json sein');
    }
    $grenze = $aktion === 'feedback' ? MAX_FEEDBACK_BYTES : MAX_INHALT_BYTES;
    if ($aktion === 'idee') {
        if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'])[0])) !== 'application/json') {
            fehler(415, 'JSON erforderlich');
        }
        $grenze = 8192;
    }
    $inhalt = (string) file_get_contents('php://input', false, null, 0, $grenze + 1);
    if (strlen($inhalt) > $grenze) {
        fehler(413, 'Anfrage zu groß');
    }

    try {
        $eingabe = json_decode($inhalt, true, 8);
        $anzeige = match ($aktion) {
            'checkImages' => Validator::checkImages($eingabe),
            'sentences' => Validator::sentences($eingabe),
            'market' => Validator::market($eingabe),
            'idee' => Validator::idee($eingabe),
            'feedback' => Validator::feedback($eingabe),
            'meldungStatus' => Validator::meldungStatus($eingabe),
            'testerLoeschen' => Validator::testerLoeschen($eingabe),
            default => Validator::check($eingabe),
        };
    } catch (ValidierungsFehler $e) {
        fehler(400, $e->getMessage());
    }

    if ($aktion === 'testerLoeschen') {
        $tester = new Tester($pdo);
        antworte(200, ['ok' => true, 'data' => ['geloescht' => $anzeige === true ? $tester->loescheAlle() : $tester->loesche($anzeige)]]);
    }

    if ($aktion === 'meldungStatus') {
        $geaendert = (new Rueckmeldung($pdo))->setzeStatus($anzeige['ids'], $anzeige['status'], $anzeige['notiz']);
        antworte(200, ['ok' => true, 'data' => ['geaendert' => $geaendert]]);
    }

    if ($aktion === 'idee') {
        if (!(new Ideen($pdo))->speichere($anzeige, $_SERVER['REMOTE_ADDR'] ?? '', (string) $config['salt'])) {
            fehler(429, 'Tageslimit erreicht');
        }
        antworte(200, ['ok' => true, 'data' => ['gespeichert' => true]]);
    }

    if ($aktion === 'feedback') {
        $meldungen = new Rueckmeldung($pdo);
        $melder = RateLimit::ipHash($_SERVER['REMOTE_ADDR'] ?? '', (string) $config['salt']);
        if ($meldungen->heute($melder, $anzeige['platform'], $anzeige['adId']) >= Rueckmeldung::MAX_JE_TAG) {
            fehler(429, 'Zu viele Rückmeldungen heute, bitte morgen wieder');
        }
        $meldungen->speichere($anzeige, $melder);
        antworte(200, ['ok' => true, 'data' => ['gespeichert' => true]]);
    }

    $matcher = new Matcher($pdo);
    if ($aktion === 'checkImages') {
        antworte(200, ['ok' => true, 'data' => ['imageMatches' => $matcher->sammelTreffer($anzeige)]]);
    }
    if ($aktion === 'market') {
        if ($anzeige['share'] && $anzeige['median'] !== null) {
            $matcher->speichereMarktpreis($anzeige, RateLimit::ipHash($_SERVER['REMOTE_ADDR'] ?? '', (string) $config['salt']));
        }
        antworte(200, ['ok' => true, 'data' => ['market' => $matcher->marktpreis($anzeige)]]);
    }
    if ($aktion === 'sentences') {
        if ($anzeige['share']) {
            $matcher->speichereSaetze($anzeige);
        }
        antworte(200, ['ok' => true, 'data' => ['sentenceMatches' => $matcher->satzTreffer($anzeige)]]);
    }
    $daten = [
        'imageMatches' => $matcher->bildTreffer($anzeige),
        'textMatches' => $matcher->textTreffer($anzeige),
        ...$matcher->preisVergleich($anzeige),
        'variantPrices' => $matcher->variantenPreise($anzeige),
    ];
    if ($anzeige['share']) {
        $matcher->speichere($anzeige);
    }

    antworte(200, ['ok' => true, 'data' => $daten]);
} catch (Throwable $e) {
    error_log('TagCheck: ' . $e);
    if (($_GET['action'] ?? '') === 'testerAnmeldung') {
        testerWeiter('tester-technisch');
    }
    fehler(500, 'Interner Fehler');
}
