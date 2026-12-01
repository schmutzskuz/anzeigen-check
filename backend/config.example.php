<?php
/**
 * Vorlage für die Konfiguration.
 * Kopiere diese Datei zu "config.php" (im selben Ordner) und trage deine Werte ein.
 * config.php gehört NICHT ins Git.
 */
return [
    // Datenbank (Werte aus Plesk → Datenbanken)
    'db' => [
        'host'     => 'localhost',
        'port'     => 3306,
        'name'     => '',
        'user'     => '',
        'password' => '',
    ],

    // Lange zufällige Zeichenfolge (mindestens 32 Zeichen). Damit werden IP-Adressen
    // vor dem Speichern gehasht.
    'salt' => '',

    // Wer die Schnittstelle benutzen darf.
    // Chrome/Edge: die genaue Kennung, sie steht in den Einstellungen der Erweiterung (Entwicklerfassung)
    // bzw. – für die Store-Fassung – im Chrome-Entwickler-Dashboard (32 Buchstaben, siehe docs/VEROEFFENTLICHEN.md).
    // Mehrere Kennungen untereinander eintragen.
    // Firefox: 'moz-extension://*', weil Firefox bei jeder Installation eine eigene Kennung vergibt.
    // Android-App: 'android-app://info.tagcheck.app' (fest, siehe docs/APP.md).
    'allowed_origins' => [
        'chrome-extension://hier-die-32-buchstaben-eintragen',
        'moz-extension://*',
        'android-app://info.tagcheck.app',
    ],

    // Anfragen pro Minute und IP-Adresse
    'rate_limit' => 60,

    // Geheimer Schlüssel für den Abruf der Rückmeldungen (api.php?action=meldungen, tools/meldungen.mjs).
    // Mindestens 32 zufällige Zeichen, z. B. aus: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
    // Leer oder mit Platzhalter ist der Abruf abgeschaltet.
    'feedback_key' => 'HIER-GEHEIMEN-SCHLUESSEL-EINTRAGEN',
];
