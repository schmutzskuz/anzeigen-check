# Tests

Alle Tests laufen mit Node (ab 22) ohne zusätzliche Pakete. Beide Befehle führen vorher
`node build.mjs` aus.

```powershell
node tests/alle.mjs
```

Die schnellen Tests, zusammen rund eine Minute:

- `node/`: Regeln, Suche, Preisvergleich, Verkäuferliste, Sätze, Einstellungen.
- `api/`: das Backend, mit eigener MySQL-Instanz und PHP-Server im Temp-Ordner.
- `chrome/xss.cjs`, `chrome/zustand.cjs`, `chrome/rueckmeldung.cjs`, `chrome/store.cjs`, `chrome/app.cjs`: XSS,
  Zustand-Merkmal im Parser, Rückmeldung und Klappzustand der Erweiterung, Store-Fassung, App-Oberfläche. Mit
  `TAGCHECK_SCHOTS=<ordner>` legen `rueckmeldung` und `app` ihre Bildschirmfotos dort ab.

```powershell
node tests/chrome.mjs
```

Der Chrome-Gesamttest der Erweiterung, rund 10 Minuten.

### Browser-Datenschutz für das geplante Update 2.0.2

Die veröffentlichte 2.0.1 stammt aus M2.17. Ihre ZIP-Prüfsummen vor dem Entpacken mit der damaligen Abnahme abgleichen. Der gleich nummerierte interne M2.19-Stand enthält bereits die Datenschutzänderungen und ist als Vorversion ungeeignet.

- `node/browser-speicher.cjs` prüft alte Einträge, Neustart, Zugriffsfehler und Speichergrenzen. `node/feedback-rechte.cjs` prüft die Nachrichtenwege mit synthetischen Freigaben.
- `chrome/store.cjs` mit leerem Profil und mit beiden Vorversionen gemäß [Release-Anleitung](../docs/VEROEFFENTLICHEN.md) starten. Die Updateläufe laden die jeweilige Vorversion unter derselben Test-ID und setzen ausschließlich synthetische Altdaten. `TAGCHECK_VORVERSION` zeigt auf den Ordner mit den entpackten Unterordnern `chrome` und `firefox`. `TAGCHECK_VORVERSION_NUMMER` gibt die erwartete Version vor (Standard 2.0.0, für M2.17 ausdrücklich 2.0.1). Alle Läufe mit Edge wiederholen. Darauf achten, dass das Berechtigungsfenster der Erstinstallation vor der simulierten Chatauswahl geöffnet wurde.
- `node tests/firefox.cjs` prüft die Firefox-Fassung mit eigener Datenfreigabe. Für die temporäre Installation ein vorhandenes Firefox-Programm über `TAGCHECK_FIREFOX` angeben. Ohne Vorversion zusätzlich die Erstinstallation prüfen.
- Die Kurz- und Langtests verwenden Testprofile. Keine bestehenden Browserprofile oder echten Privatnachrichten verwenden. Der automatische Anzeigenabruf der Store-Fassung bleibt in den Prüfungen vom produktiven Backend getrennt.

Nur einzelne Tests: `node tests/alle.mjs node api` (Teil des Pfads). Einzeln geht auch
`node tests/node/suche.cjs`.

## Was übersprungen wird

- **Beispielseiten** (`docs/samples/`, nicht im Git, enthalten echte Anzeigen): Node-Tests lassen die
  Prüfungen an den echten Seiten weg. XSS-, App- und Gesamttest werden ganz übersprungen.
- **Chrome** fehlt: Chrome-Tests übersprungen (Pfad über `TAGCHECK_CHROME`).
- **PHP/MySQL** fehlen: API-Test übersprungen. Gesucht wird unter `C:/laragon/bin`. Andere Orte:
  `TAGCHECK_PHP` (php.exe), `TAGCHECK_MYSQL` (bin-Ordner mit mysqld.exe und mysql.exe). Der Test
  legt eine eigene Datenbank im Temp-Ordner an (Ports 33999 und 3988), nie die bestehende.
- **App** nicht vorbereitet: App-Test übersprungen; vorher im Ordner `app` einmal `npm install`.

Übersprungene Tests beenden sich mit Exit-Code 77 und zählen nicht als Fehler.

## Testfälle aus Rückmeldungen

`node tools/meldungen.mjs --testfall <nr>` legt aus einer Meldung `tests/faelle/meldung-<nr>.json` an:
die Momentaufnahme der Anzeige (geschwärzt, ohne Kommentar) und das erwartete Ergebnis. Geprüft
werden alle Fälle von `node/meldungsfaelle.cjs`. Soll sich eine Bewertung ändern, `erwartet` auf das
gewünschte Ergebnis setzen und die Regel anpassen, bis der Test grün ist. Vor dem Commit Titel und
Beschreibung auf persönliche Angaben prüfen.

## Neue Tests

- Neue Tests immer hier ablegen: Node-Tests in `node/*.cjs`, Browser-Tests in `chrome/`.
  `alle.mjs` findet Dateien in `node/` von selbst; neue Chrome-Tests dort in die Liste eintragen.
- Pfade nur über `hilfe.cjs` (`HILFE.WURZEL`, `HILFE.SAMPLES`, `HILFE.tempOrdner()`), nie fest.
- Beispielseiten mit `HILFE.beispiel(name)` laden (liefert `null`, wenn sie fehlt) bzw. mit
  `HILFE.brauche(...)` den ganzen Test überspringen. Nie Inhalte aus Beispielseiten in Tests kopieren.
- Am Ende `X / Y bestanden` ausgeben und bei Fehlern mit Exit-Code 1 enden.
- Versionsnummern nicht fest eintragen: `HILFE.erweiterungsVersion()`, `HILFE.backendVersion()`.
