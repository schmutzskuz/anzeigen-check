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
    // Chrome/Edge: die genaue Kennung, sie steht in den Einstellungen der Erweiterung.
    // Firefox: 'moz-extension://*', weil Firefox bei jeder Installation eine eigene Kennung vergibt.
    'allowed_origins' => [
        'chrome-extension://hier-die-32-buchstaben-eintragen',
        'moz-extension://*',
    ],

    // Anfragen pro Minute und IP-Adresse
    'rate_limit' => 60,
];
