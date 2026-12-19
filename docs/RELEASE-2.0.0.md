# Android 2.0.0 und Backend 1.12.0 freigeben

Stand der Vorbereitung am 19.12.2026. **Keine Freigabe erteilt.** Jeder nummerierte Schritt benötigt eine eigene Entscheidung des Inhabers. Bei einem abweichenden Befund anhalten. Die beiden Entscheidungen für Push und automatisches Deployment sind vor dem Push einzuholen.

Der Inhaber bestätigt Gerätetest und Einreichung am 19.12.2026 im geschlossenen Alpha-Test mit verwalteter Veröffentlichung, deutschem Store-Auftritt und Chat-Beta. Keine neue Einreichung. Kein Build von Android oder Erweiterungen. Die Prüfung in der Play Console und der dortige Dateistand sind hier nicht unabhängig bestätigt.

## Ausgangslage und Grenzen

- [Health](https://api.tagcheck.info/api.php?action=health) meldete HTTP 200, `ok: true`, Version 1.11.0. Auch ein Health-Aufruf zählt zum normalen Abruflimit. Keine produktiven Testmeldungen versenden.
- [Update-Hinweis](https://tagcheck.info/app-version.json) und letztes GitHub-Release nennen 1.7.1 (Code 13). Auf der bereits umgestalteten Website stehen App 1.7.1 und Erweiterung 1.6.1. Die beiden öffentlichen Datenschutzseiten entsprechen dem bisherigen Git-Stand. Chat-Beta, Verlauf und allgemeine Ideen fehlen dort.
- Vergleichsbasis ist `origin/main` bei `99a9243`, lokaler Ausgangspunkt `0c342f4`. Der Tag `app-v2.0.0` war lokal und auf GitHub frei. Vor Freigabe erneut mit `git ls-remote origin refs/heads/main refs/tags/app-v2.0.0`, `git status -sb`, `git diff --name-status origin/main HEAD` und GitHub-Releases abgleichen. Nur den überprüften Commit verwenden.
- 1.12.0 ergänzt `POST idee` und den mit Verwaltungsschlüssel und ohne Browser-Origin zugänglichen Abruf `GET ideen`. Verträge für Anzeigen, Bilder, Sätze, Marktpreise und Bewertungsrückmeldungen bleiben erhalten. Android 1.7.1 und bestehende Erweiterungen benötigen keine neuen Felder. Android 2.0.0 braucht 1.12.0 für allgemeine Nachrichten. Die eigenständige Linkprüfung läuft lokal. Das ist eine Kompatibilitätsprüfung anhand von Code und lokalen Tests. Die produktive Konfiguration und Endgeräte mit dem neuen Server sind noch zu prüfen.

## 1. Sicherung und Probe freigeben

1. Im richtigen Plesk-Abonnement Datenbank, Version, Web- und CLI-PHP (8.2 oder kompatibler neuerer Stand, PDO MySQL, mbstring), UTC-Zeit, Speicherplatz, aktiven Tagesjob und Zugriffsrechte bestätigen. Abgleichzeitraum ohne konkurrierende Schreiber, DDL, Cron und Health-Proben vereinbaren. Eine Betriebsunterbrechung gesondert abstimmen. Erst bei verifiziertem Ziel fortfahren.
2. Rechte durch den Betreiber intern prüfen. Für die Migration wird CREATE benötigt. Anwendung benötigt für die neue Tabelle SELECT und INSERT sowie Sicht auf die Indexmetadaten, der Bereinigungsjob SELECT, UPDATE und DELETE. Bestandsrechte, Salt, zulässige App- und Erweiterungs-Ursprünge und vertrauenswürdige Client-IP-Zuordnung erhalten. Keine Zugangs- oder Kundendaten in Prüfberichte kopieren.
3. Im ausgewählten Schema vor und nach dem Eingriff folgende Abfragen ausführen und strukturelle Ergebnisse sowie Zähler geschützt vergleichen. Für jede Bestandstabelle zusätzlich `SHOW CREATE TABLE` sichern. Bei unerwarteten Objekten, abweichender Engine oder bereits vorhandener Zieltabelle deren Herkunft und Struktur zuerst klären.

```sql
SELECT DATABASE(), VERSION(), UTC_TIMESTAMP(), @@sql_mode;
SELECT TABLE_NAME, TABLE_TYPE, ENGINE, TABLE_COLLATION
  FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME;
SHOW COLLATION LIKE 'utf8mb4_unicode_ci';
SELECT 'ads' AS tbl, COUNT(*) AS n FROM ads
UNION ALL SELECT 'ad_images', COUNT(*) FROM ad_images
UNION ALL SELECT 'ad_words', COUNT(*) FROM ad_words
UNION ALL SELECT 'ad_sentences', COUNT(*) FROM ad_sentences
UNION ALL SELECT 'market_reports', COUNT(*) FROM market_reports
UNION ALL SELECT 'feedback', COUNT(*) FROM feedback
UNION ALL SELECT 'testers', COUNT(*) FROM testers
UNION ALL SELECT 'rate_limit', COUNT(*) FROM rate_limit;
```

4. In Plesk unter **Datenbanken** die richtige Datenbank vollständig exportieren. Struktur, Daten, Fremdschlüssel, Indizes sowie ggf. Views, Trigger, Routinen und Ereignisse einschließen und notwendige Exportrechte prüfen. Bei InnoDB ist alternativ ein versionspassender [mysqldump](https://dev.mysql.com/doc/refman/8.4/en/mysqldump.html) mit `--single-transaction --quick --hex-blob --default-character-set=utf8mb4` möglich. Keine parallelen Schemaänderungen. Bei MariaDB den passenden Client verwenden. Dateigröße, erfolgreichen Abschluss und SHA-256 nach Übertragung prüfen. Verschlüsselt außerhalb von Webroot und Git mit beschränkten Zugängen und Löschfrist ablegen.
5. Export auf einer abgeschotteten Instanz derselben Serverversion in ein leeres Schema importieren. Ausgehende Verbindungen und Ereignisse sperren, Ziel und etwaige USE-Anweisungen vorab kontrollieren. Fehlerfreiheit, Tabellen, Zähler, Indizes, Fremdschlüssel und Datenvergleich intern bestätigen. Migration dort zweimal proben. Bei zwischenzeitlichen Schreibzugriffen vor dem Eingriff Sicherung und Vergleich erneuern. Ohne erfolgreich geprüfte, aktuelle Sicherung stoppen.

Die lokale Probe `node tests/api/wiederherstellung.cjs` auf MySQL 8.4.3 nutzt ausschließlich synthetische Daten, einen Dump im Speicher und ein getrenntes Zielschema. Alle acht Bestandstabellen, Fremdschlüssel, Daten und zweimaliger Import der Migration wurden geprüft. Produktive Serverversion, Rechte, Sicherung und Wiederanlauf stehen aus.

## 2. Produktive Migration freigeben

Unter dem freigegebenen Wartungsablauf einmal ausschließlich [1.12.0-ideen.sql](../backend/migrations/1.12.0-ideen.sql) im geprüften Schema ausführen. Kein Import von `schema.sql`. Direkt danach kontrollieren.

```sql
SHOW WARNINGS;
SHOW CREATE TABLE general_feedback;
SHOW INDEX FROM general_feedback;
SELECT COUNT(*) FROM general_feedback;
```

- Neu angelegt sind null Zeilen zu erwarten. InnoDB, utf8mb4_unicode_ci, Primärschlüssel id BIGINT UNSIGNED AUTO_INCREMENT, category ENUM mit idee/design/technik/sonstiges, message VARCHAR(1000), created_utc DATETIME, nur daily_slot BINARY(32) darf NULL sein. Eindeutiger Einzelindex uq_daily_slot über die volle Spalte und idx_general_created über created_utc. Bestand wie in Schritt 1 vergleichen. Änderungen an rate_limit durch externe Zugriffe zeitlich aufklären.
- IF NOT EXISTS lässt Bestandsdaten unangetastet und repariert keine fehlerhaften Tabellen. Health und Schreiben prüfen Spalten und eindeutigen Tagesindex. Fünf gesalzene Plätze pro Client-IP und UTC-Tag begrenzen gleichzeitige Einsendungen. Die sechste erhält HTTP 429. Das allgemeine Abruflimit gilt zusätzlich. Den Grenztest ausschließlich isoliert ausführen.
- Täglichen Lauf von `backend/cron/cleanup.php` überwachen. Er entfernt alte Tagesplätze nach dem UTC-Tageswechsel und löscht Ideen ab 179 Tagen, damit sie bei täglichem Lauf spätestens nach 180 Tagen entfallen. Der Verwaltungsabruf blendet Daten ab 180 Tagen aus. Bei ausgefallenem Job sofort nachprüfen.
- Bei Fehlern keine weitere Auslieferung. [DDL kann implizit committen](https://dev.mysql.com/doc/refman/8.4/en/implicit-commit.html). Keine automatische Rücknahme, kein DROP und kein Überschreiben des Bestands. 1.11.0 beibehalten, Fehler ohne private Inhalte sichern. Falls nötig gesondert freigegebene Reparatur oder Wiederherstellung in getrenntem Schema mit Vergleich und Abgleich neuer Schreibvorgänge vor einem freigegebenen Wechsel.

## 3. Datenschutz vorab gesondert freigeben

Die GitHub-APK ist sofort öffentlich. Deshalb vor dem Tag ausschließlich `website/datenschutz.html` und `backend/public/datenschutz.html` aus dem geprüften Commit gezielt bereitstellen. Vorherige Dateien sichern, keine übrigen Website-Dateien austauschen. Falls kein isolierter Weg verfügbar ist, anhalten. Nach Cache-Aktualisierung [Website](https://tagcheck.info/datenschutz.html) und [API-Domain](https://api.tagcheck.info/datenschutz.html) jeweils per HTTPS auf HTTP 200, Textgleichheit und Sprungziele #de, #en, #loeschen und #deletion prüfen.

Prüfinhalte aus [Deutsch](DATENSCHUTZ.md) und [Englisch](PRIVACY.md) im Abgleich mit der Anwendung:

- Chat-Beta und Screenshot-Texterkennung lokal, keine Übermittlung der Chatdaten an TagCheck. Freiwilliges Teilen erfolgt über das gewählte Ziel. Optionaler lokaler Android-Verlauf mit höchstens 50 Einträgen aus 30 Tagen, einzeln oder insgesamt löschbar.
- Regulär nur Anzeigenmetadaten und Prüfsummen für den Abgleich. Bei deaktivierter Speicherung bleibt der Vergleich möglich. Keine reguläre Speicherung von Fotos oder Volltexten. Freiwillige Bewertungsrückmeldungen können eine Momentaufnahme mit Titel und Beschreibung enthalten. Allgemeines Feedback umfasst Kategorie und bis zu 1.000 Zeichen ohne Anzeigenbezug.
- Anzeigen bis 365 Tage seit letzter gespeicherter Prüfung, Bewertungsrückmeldungen 180 Tage nach der letzten Änderung, Ideen höchstens 180 Tage ab Eingang, Tester spätestens nach 90 Tagen. Lokale Löschung, Löschanfrage und Grenzen der Zuordnung anonymer Ideen müssen verständlich bleiben.

## 4. Tag und öffentliches GitHub-Release freigeben

Verbindlicher Ordner `dist/rc-2.0.0-android-chat/`, Paket `info.tagcheck.app`, Version 2.0.0, Code 14. SHA-256 des geprüften Paars und des bisherigen Upload-Zertifikats:

| Objekt | SHA-256 |
| --- | --- |
| tagcheck-2.0.0.apk | `3e358d059c4c74c5891be04afafaf41531eab51cc66a57c7977d64cf28b74315` |
| tagcheck-2.0.0.aab | `df1466a96adc314ca9ed373b87618fa513792029a141278830988b97732b51f0` |
| Zertifikat | `1bd703ea309e21dfbdd5764989a69e1b428cfd0e431363696ad4658f253221b5` |

1. Lokal `node release-app.mjs --chat-apk --pruefen` ausführen. Es prüft beide SHA-256-Werte und Signaturen mit apksigner, jarsigner und keytool. Das selbstsignierte Zertifikat entspricht der bisherigen APK. Den von Google verwendeten Play-Signaturschlüssel hiervon unterscheiden. Bei jeder Abweichung stoppen. Keine Ersatzdatei bauen.
2. **Vor öffentlicher Freigabe** auch die Schritte 5–6 technisch klären. Zwischen GitHub und der Umschaltung auf 1.12.0 kann die APK bereits installiert werden, während `idee` noch fehlt. Zeitfenster ausdrücklich abstimmen. Ist es unzulässig, bleibt die Freigabe gesperrt, bis eine separate Vorab-Bereitstellung des kompatiblen Backends genehmigt und geprüft ist.
3. **Nur nach ausdrücklicher Genehmigung für Tag und Release** ist `node release-app.mjs --chat-apk --github` vorgesehen. Kein nacktes `--github`, kein Standardbuild, kein erneuter Chat-Build. Erwartet werden sauberer lokaler main, korrekter origin, angemeldete GitHub-CLI, bestätigter Datenschutz und unveränderte Artefakte. Das Skript schiebt nur den Tag app-v2.0.0 und erstellt das [GitHub-Release](https://cli.github.com/manual/gh_release_create) als Latest ohne Pre-Release. Nur die APK anhängen. Das AAB bleibt lokal.
4. Commit des Tags, Latest-Status und [APK-Download](https://github.com/schmutzskuz/anzeigen-check/releases/download/app-v2.0.0/tagcheck-2.0.0.apk) unabhängig prüfen. Heruntergeladene Bytes in separatem Verzeichnis mit dem APK-Hash und apksigner vergleichen. Bei Teilfehlern keine Tags ersetzen, keinen Push auslösen und erst nach Bestandsprüfung und erneuter Freigabe fortsetzen.

## 5–6. Push und Plesk getrennt freigeben

Plesk kann direkt auf den Push von main reagieren. Vor dem Push **beide** Freigaben einholen. Die Zuordnung von Repository, Branch, Webhook, Zielpfad, Deployment-Aktionen, ausgeschlossenen Dateien, Webroots `website/` und `backend/public/`, PHP-Version und Cron in Plesk prüfen. Ein Tag allein darf kein Deployment starten. Die internen Einstellungen sind öffentlich nicht einsehbar.

Gegenüber dem kontrollierten Remote-Stand ändern sich im Backend sieben und unter website 33 Dateien. Alle 29 bereits vorhandenen betroffenen Website-Dateien entsprachen beim Abruf dem Remote-Stand, vier neue fehlten. Die Liste zeigt den Git-Unterschied. Was Plesk tatsächlich kopiert, lässt sich erst mit dessen Konfiguration und Deployment-Protokoll belegen.

<details>
<summary>Geänderte und neue Dateien in beiden Verzeichnissen</summary>

```text
M  backend/cron/cleanup.php
A  backend/migrations/1.12.0-ideen.sql
M  backend/public/api.php
M  backend/public/datenschutz.html
M  backend/schema.sql
A  backend/src/Ideen.php
M  backend/src/Validator.php
M  website/app-version.json
M  website/app.html
A  website/assets/app-chat-en.webp
A  website/assets/app-chat.webp
M  website/assets/app-daten-en.webp
M  website/assets/app-daten.webp
M  website/assets/app-ergebnis-en.webp
M  website/assets/app-ergebnis.webp
M  website/assets/app-link-en.webp
M  website/assets/app-link.webp
M  website/assets/app-teilen-en.webp
M  website/assets/app-teilen.webp
M  website/assets/apple-touch-icon.png
M  website/assets/icon-32.png
M  website/assets/icon.svg
M  website/assets/og.png
M  website/assets/produkt/1-gruen.png
M  website/assets/produkt/2-gelb.png
M  website/assets/produkt/3-rot.png
M  website/assets/produkt/ic_launcher_round.png
A  website/assets/produkt/panel-gelb.png
M  website/assets/produkt/screenshot-2-gruen.png
M  website/assets/produkt/screenshot-3-gelb.png
M  website/assets/produkt/screenshot-4-rot.png
A  website/assets/tagcheck-horizontal.svg
M  website/datenschutz.html
M  website/en/app.html
M  website/en/index.html
M  website/en/neu.html
M  website/index.html
M  website/neu.html
M  website/produkt.css
M  website/start.js
```

</details>

**Kein unbeschränktes Deployment des lokalen Baums.** Die aktuelle Startseite bleibt erhalten. Insbesondere würden beide Neuigkeiten-Seiten die Browser-Version zu früh ankündigen. Änderungen an Marketing, Store-Links und Bildern bleiben zurückgestellt.

1. Vor dem Tag mit dem Betreiber die vorhandene selektive Auslieferung verifizieren oder ein getrenntes, zunächst inaktives Auslieferungsverzeichnis auf Basis des geprüften Live-Stands vorbereiten lassen. Bei ungefiltertem Checkout direkt in die Webroots stoppen. Jede nötige Konfigurationsänderung gesondert genehmigen lassen. Sichere Rückschaltung auf den vorherigen Stand mit aktueller Datenschutzerklärung vorsehen.
2. Freigabeliste für die Laufzeit aus dem geprüften Commit: `backend/src/Ideen.php`, `backend/src/Validator.php`, `backend/public/api.php`, `backend/cron/cleanup.php` und die zwei bereits vorab veröffentlichten Datenschutzseiten. Zusammen umschalten, lokale Konfiguration erhalten und PHP-Cache prüfen. SQL-Dateien bleiben außerhalb des Webroots, es gibt keinen automatischen SQL-Import. Den Android-Update-Hinweis `website/app-version.json` erst nach erfolgreicher Kontrolle von APK und Backend aktivieren. Bei den übrigen 31 Website-Dateien bisherigen Online-Stand beibehalten. Dadurch verweisen statische App-Links vorerst weiter auf 1.7.1. Zielgerichtete Aktualisierung der Android-Links separat abstimmen, bevor die Website 2.0.0 bewerben soll.
3. Nur den überprüften main-Commit nach erfolgreichem GitHub-Release und beiden Freigaben ohne Force pushen. Plesk-Protokoll, Commit-ID und Dateivergleich zum vorbereiteten Ziel kontrollieren. Bei Abweichung sofort anhalten. Bei Ausfall die freigegebene vorherige Anwendung und Update-Datei wieder bereitstellen, Datenschutz erhalten, neue Tabelle und eingetroffene Meldungen bewahren. Keine automatische Rücksicherung und kein Zurücksetzen von Git.

## 7. Abnahme und Freigabe des Update-Hinweises

- Health muss HTTP 200 und JSON mit `ok: true`, `version: "1.12.0"` liefern. Beide Datenschutzseiten erneut wie in Schritt 3 prüfen. Tagesjob im nächsten Lauf mit Exitcode, Fristen und anonymen Zählern kontrollieren.
- Mit freigegebenen Testgeräten und Bestandsversionen je eine bewusst geöffnete Anzeige prüfen. Automatisches Browser-Panel, Preis-, Bild-, Text- und Verkäuferprüfung sowie Ergebnis kontrollieren. Lokale Linkprüfung mit Testadresse ohne Netzabruf und Android-Chat-Beta getrennt prüfen. Kein Crawling.
- Echte produktive Schreibtests nur mit zusätzlichem Einverständnis. Dazu zählen auch speichernde Anzeigenprüfungen. Mit synthetischem Inhalt je eine freiwillige Bewertungsrückmeldung und Idee prüfen, erfolgreiche Bestätigung und getrennte Zuordnung kontrollieren. Keine echten Chats, Testermails oder Schlüssel protokollieren. Grenz- und Missbrauchstests bleiben lokal.
- Nach bestandener Abnahme den Update-Hinweis gesondert freigeben und abrufen. 2.0.0, Code 14, beta false und identischer APK-Link sind Pflicht. DE/EN Startseite, Installationsseiten, Datenschutzziele und vorhandene Store- und Downloadlinks öffnen. Versionsunterschiede der zurückgestellten statischen Seiten dokumentieren. Keine 404, kein vorzeitiger Browser-Release.

## 8–9. Google Play und spätere Kanäle

- Den Produktionszugang am 20.12.2026 nur bei verfügbarem Antrag im Dashboard und gesondertem Auftrag beantragen. Bei betroffenen privaten Konten verlangt [Google](https://support.google.com/googleplay/android-developer/answer/14151465?hl=de) mindestens zwölf durchgehend über die letzten 14 Tage angemeldete Tester. Der Einreichungstag allein belegt die Berechtigung nicht.
- Nach Genehmigung und Abnahme die vorgemerkten Änderungen in der [verwalteten Veröffentlichung](https://support.google.com/googleplay/android-developer/answer/9859654?hl=de) kontrollieren. Nur den bereits eingereichten Alpha-Stand einschließlich deutscher Inhalte nach eigener Freigabe veröffentlichen. Produktionszugang und späterer Produktionsrollout sind getrennte Entscheidungen. Kein erneuter Upload.
- Englische Store-Inhalte und Browser-Erweiterungen später jeweils separat freigeben. Erst passend zur tatsächlichen Auslieferung die zurückgestellten Website-Versionen, Neuigkeiten und Downloadziele abgleichen.
