# TagCheck 2.0.0 für Google Play

Diese Texte gelten nur für das signierte Android-Paket mit Chat-Beta, Code 14.
Für die Browser-Erweiterungen und die Variante ohne Chat gelten sie nicht.
Der Generator `node tools/google-play-2.cjs` schreibt die einzelnen Felder als UTF-8
und die gemeinsamen Versionshinweise nach `dist/google-play-2.0.0/`.

## Deutsch

### App-Name

```text
TagCheck – Betrugswarnung
```

### Kurzbeschreibung

```text
Prüfe Anzeigen, Links und Chats auf typische Warnsignale bei Kleinanzeigen.
```

### Vollständige Beschreibung

```text
Der Preis ist auffällig niedrig, der Verkäufer möchte Vorkasse oder ein Link soll dich zur Zahlung führen? TagCheck hilft dir, solche Hinweise bei Kleinanzeigen einzuordnen.

Eine Anzeige prüfen
Teile die Anzeige aus der Kleinanzeigen-App mit TagCheck oder füge den Link oder die Anzeigennummer ein. Du siehst eine Ampel, einen Vertrauens-Score von 0 bis 100 und die Gründe dafür. Je niedriger der Wert, desto mehr Vorsicht ist angebracht.

Was fällt auf?
• Wie passt der Preis zu ähnlichen Angeboten?
• Tauchen Fotos oder Textpassagen auch in anderen Anzeigen auf?
• Gibt es Hinweise auf Zeitdruck oder riskante Zahlungsarten?
• Was verraten die verfügbaren Angaben zum Verkäuferkonto?

TagCheck zeigt dir, welche Punkte du vor einer Zahlung klären kannst. Welche Vergleiche möglich sind, hängt von den verfügbaren Daten ab.

Links und Chats
Die Linkprüfung untersucht eine Adresse auf deinem Gerät, ohne sie zu öffnen. Mit der Chatprüfung (Beta) kannst du außerdem Nachrichten einfügen oder bis zu zwölf Screenshots in Gesprächsreihenfolge auswählen. Die Texterkennung (Beta) kann Text übersehen, Beträge falsch lesen oder Nachrichten der falschen Person zuordnen. Vergleiche die Vorschau mit dem Original und korrigiere sie bei Bedarf. Chattexte und Bilder bleiben bei der Prüfung auf deinem Gerät.

Ergebnisse und Verlauf
Teile eine Kurzfassung des Ergebnisses mit einer Person deiner Wahl. Wenn du den lokalen Anzeigenverlauf aktivierst, findest du bis zu 50 Prüfungen für bis zu 30 Tage wieder. Du kannst Einträge einzeln oder alle auf einmal löschen.

Datenschutz und Feedback
Du brauchst kein Konto. Die App ruft Anzeigen direkt bei Kleinanzeigen ab. Für den Serververgleich überträgt sie Prüfsummen und Angaben wie Anzeigennummer, Preis und Kategorie. Auch wenn du die Speicherung für künftige Vergleiche ausschaltest, findet der Abgleich statt. Eine Rückmeldung zur Bewertung sendet zusätzlich eine Momentaufnahme der Anzeige mit Titel und Beschreibung. Über „Feedback & Ideen“ kannst du unabhängig davon eine Kategorie und eine eigene Nachricht senden.

TagCheck ist ein unabhängiges Projekt. Die automatische Einschätzung kann sich irren. Auch ein hoher Score garantiert keinen sicheren Kauf.
```

### Versionshinweise

```text
TagCheck 2.0.0 hat ein neues Design und Logo. Du kannst Prüfergebnisse teilen, bis zu 50 Anzeigenprüfungen lokal speichern und über „Feedback & Ideen“ Verbesserungen vorschlagen.

Neu als Beta sind die Chatprüfung und die Texterkennung aus Screenshots. Text, Beträge und Absender können falsch erkannt werden. Bitte prüfe die Vorschau.

Wir haben die Erkennung von Betrugsmustern und die englischen Texte verbessert sowie Fehler behoben.
```

## English

### App name

```text
TagCheck – Scam Alerts
```

### Short description

```text
Check listings, links and chats for common signs of scams on Kleinanzeigen.
```

### Full description

```text
Does the price seem unusually low? Is the seller asking for payment in advance or sending you a payment link? TagCheck helps you understand warning signs on Kleinanzeigen.

Check a listing
Share a listing with TagCheck from the Kleinanzeigen app, or paste its link or listing number. You’ll see a color indicator, a trust score from 0 to 100 and the reasons behind it. The lower the score, the more caution is advised.

What stands out?
• How does the price compare with similar offers?
• Do photos or passages of text appear in other listings?
• Does the wording suggest pressure to act quickly or a risky payment method?
• What can you learn from the available seller account details?

TagCheck suggests what to clarify before you pay. The comparisons it can make depend on the information available.

Links and chats
Check a link on your device without opening it. With the chat checker (beta), you can also paste messages or select up to 12 screenshots in conversation order. Screenshot recognition (beta) can miss text, misread amounts or assign messages to the wrong person. Compare the preview with the original and make corrections as needed. Chat messages and images stay on your device during the check.

TagCheck has an English interface. Its wording checks focus on German text.

Results and history
Share a summary of your result with someone you choose. Turn on local history to keep up to 50 listing checks on your device for up to 30 days. Delete individual entries or clear the entire history.

Privacy and feedback
No account is needed. The app retrieves listings directly from Kleinanzeigen. It sends checksums and details such as the listing number, price and category to the TagCheck server for comparison. This comparison still takes place if you turn off storage for future checks. Reporting an assessment also sends a snapshot of the listing, including its title and description. You can send a separate suggestion through “Feedback & ideas” by choosing a category and writing a message.

TagCheck is an independent project. Automated assessments can be wrong. Even a high score does not guarantee a safe purchase.
```

### Release notes

```text
TagCheck 2.0.0 has a new design and logo. You can share results, save up to 50 listing checks on your device and suggest improvements through “Feedback & ideas”.

Chat checks and screenshot recognition are now available in beta. Text, amounts and senders can be misread. Check the preview against the original.

We’ve improved scam detection and English translations and fixed bugs.
```

## Freigabe und Datenschutz

Stand der Prüfung am 19.12.2026. Nur der Projektinhaber hat den Smartphone-Test bestätigt. Die Store-Bilder zeigen die unveränderte Weboberfläche des signierten Android-Kandidaten in Chromium mit simulierten Gerätebreiten und nativen Schnittstellen. Sämtliche Anzeigen, Nachrichten und Rückmeldungen sind synthetisch. Die App berechnet die Scores selbst. Im englischen Ergebnis zitiert sie deutsche Ausdrücke aus dem Angebot. Die Beta betrifft Chat und Screenshot-Erkennung. Die Bildschirmfotos dokumentieren keinen erneuten Test der nativen OCR.

### Technische Kontrolle

Das ausgewählte AAB bleibt unter `dist/rc-2.0.0-android-chat/tagcheck-2.0.0.aab`.
Paket `info.tagcheck.app`, Version 2.0.0, Code 14. Der Inhaber hat 14 als frei
bestätigt. Den SHA-256-Wert des AAB enthält UPLOAD.md. Nicht die Variante unter
`dist/rc-2.0.0/` mit demselben Code auswählen.

- Der Zertifikatsfingerabdruck (SHA-256) ist wie bei 1.7.1
  `1bd703ea309e21dfbdd5764989a69e1b428cfd0e431363696ad4658f253221b5`.
  Mit dem **Upload-Schlüssel** in der Konsole vergleichen. Google kann zur
  Auslieferung einen anderen App-Signaturschlüssel verwenden.
- 520 Nutzdateien über JarFile vollständig gelesen und zertifikatsgeprüft.
  Wie bei 1.7.1 meldet das JDK ein selbstsigniertes Zertifikat ohne öffentliche
  Vertrauenskette, fehlenden Zeitstempel, Dateiattribute sowie eine abweichende
  Manifestreihenfolge beim sequenziellen Lesen. Die Google-Prüfung steht aus.
- Gleiche Berechtigungen wie 1.7.1 (Internet und interne Receiver-Berechtigung).
  Alle 15 Launcher-PNGs pixelgleich mit den freigegebenen lokalen Ressourcen.
  64 Assets abgeglichen, einschließlich OCR-Modellen und Weboberfläche.
  Keine Testdiagnose in den geprüften Assets. Der Test mit der Release-Webansicht
  bestätigt den direkten Einstieg über eindeutige Anzeigenlinks, Chat-Beta
  und Zahlungshinweis mit simulierten Eingaben.

### App-Inhalte in der Play Console

Die Antworten betreffen sämtliche aktiven Fassungen und Tracks der App. Die angemeldete Konsole, die dort hinterlegte Upload-Zertifikatsdatei, die vollständige Geräteauswahl und die Protokollierung des Hosters wurden nicht eingesehen. Die folgenden Punkte mit dem bestehenden Formular abgleichen.

- Datenschutzerklärung unter https://tagcheck.info/datenschutz.html und Löschweg über info@tagcheck.info kontrollieren. Die abgerufene Live-Seite enthält noch keine Erklärung zur Screenshot-Verarbeitung. Die lokalen Quellen in docs/DATENSCHUTZ.md und docs/PRIVACY.md sowie beide daraus erzeugten HTML-Seiten enthalten die Android-Beta, Feedback und Verlauf. Nach dem Deployment beide Sprachen, Kontakt und Löschabschnitt öffentlich prüfen.
- Erhebung auf „Ja“ belassen. HTTPS ist für die eingebauten Serverabrufe vorgesehen. Verschlüsselung bei der Übertragung für alle aktiven Fassungen und Dienste bestätigen. Kein Konto, keine Werbe-ID und keine eigene Werbe- oder Analysebibliothek im geprüften Ablauf. Löschanfragen per E-Mail und die tatsächliche Bearbeitung bestätigen. Ein lokales Leeren löscht keine Serverdaten.
- App-Aktivität → Sonstige Aktionen. Anzeigenvergleich als erhoben, für diese Funktion erforderlich, nicht ausschließlich flüchtig, Zwecke App-Funktionen und Betrugsprävention angeben. Übermittelt werden Anzeigen-ID, Kategorie, Preis, PLZ-Präfix der Anzeige, Hashes von Verkäufer, Text, Titelwörtern, Fotos und Sätzen, je nach Vorgang auch Such- und Marktpreisdaten. Die Speicheroption für künftige Vergleiche schaltet den Abruf nicht ab. Die PLZ der Anzeige ist kein ermittelter Gerätestandort. Bei Hoster-Auswertung von IP-Adressen zur Ortsbestimmung die Standortangabe gesondert prüfen.
- App-Aktivität → Sonstige von Nutzern erstellte Inhalte. Erhoben, optional, gespeichert, App-Funktionen. „Feedback & Ideen“ sendet nur nach Bestätigung Kategorie und bis zu 1.000 Zeichen, ohne automatische Anlagen. Davon getrennt übertragen Bewertungsrückmeldungen die Bewertung, ggf. bis zu 300 Zeichen Kommentar, Plattform und Version, Momentaufnahme mit Titel und Beschreibung und ggf. Vergleichs-IDs. Keine automatischen Screenshots. Keine direkte Antwortfunktion. Falls Feedback zusätzlich für Nutzungsanalysen verwendet wird, auch den Analysezweck neu bewerten.
- Geräte- oder andere IDs. IP-basierte pseudonyme Kennungen zur Begrenzung und Missbrauchsabwehr konservativ als erhoben, erforderlich, nicht flüchtig, Zweck Betrugsprävention und Sicherheit prüfen. Der Server verwendet gesalzene IP-Hashes, für Ideen zusätzlich tagesgebundene Plätze. Keine Behauptung vollständiger Anonymität. Reale Zugriffsprotokolle, Auftragsverarbeiter, Zugriffe und Löschfristen beim Betreiber verifizieren.
- Nur lokal verarbeitete Chats, ausgewählte oder geteilte Screenshots und die Linkprüfung lösen für sich keine Meldung als erhobene Fotos, Dateien oder Nachrichten aus. Android-Bildauswahl ohne breiten Medienzugriff. TagCheck verwirft die Vorschau beim Verlassen, die Originale verbleiben beim Nutzer. Der freiwillige Verlauf bleibt lokal mit höchstens 50 Einträgen für 30 Tage, Bereinigung spätestens beim nächsten Start nach Ablauf. Android-Backup ist deaktiviert.
- Weitergabe pro Datenart prüfen. Für den eigenen API-Abgleich ist kein Verkauf oder Werbetransfer erkennbar. Ergebnisweitergabe erfolgt gezielt an ein selbst gewähltes Ziel, ohne Chattext, Originalbild oder Anzeigen-ID. Die Ausnahme für vom Nutzer erwartete Übermittlungen nur auf solche Aktionen anwenden. Die App ruft bei Kleinanzeigen auch Seiten, Suchergebnisse und Bilder direkt ab. Der Anbieter sieht IP, Browserkennung und Anfragen. Bei der externen Rückwärtssuche erhält der ausgewählte Anbieter die Bildadresse. Automatische Abrufe, Weitergaben und Hoster-Rollen vor Bestätigung des Feldes „geteilt“ separat abgleichen.
- Fristen beim Server. Anzeigen und Foto-Hashes 365 Tage seit letzter Prüfung mit Speicherung, Sätze 365 Tage seit letzter Übermittlung. Marktpreisbeiträge zählen 24 Stunden, Löschung nach zwei Tagen. Bewertungsrückmeldungen 180 Tage ab letzter Änderung. Ideen bis zu 180 Tage ab Eingang. Täglicher Löschlauf ab Tag 179, ab Tag 180 auch vom Abruf ausgeschlossen. Tagesplätze nach UTC-Tageswechsel, allgemeine Ratenbegrenzung frühestens nach einer Stunde jeweils beim nächsten täglichen Lauf. Ein ausgefallener Cronjob kann die physische Löschung verzögern.

### Betrieb und Freigaben

1. **Stand abgleichen.** Vor Veröffentlichung den aktuellen Remote- und Plesk-Stand mit dem lokalen Stand vergleichen. Die bereits aktive Startseite und die veröffentlichten Browserfassungen erhalten. Keine ungeprüfte Übernahme der generierten Browser-Downloads oder der Texte zur Variante ohne Chat. Erst zur tatsächlichen Freigabe Datum, Cache, Neuigkeiten, APK-Ziele und Versionsangaben prüfen. Der Play-Link bleibt bis zur öffentlichen Verfügbarkeit unverändert.
2. **Gesonderte Datenbankfreigabe.** Zieldatenbank und Ist-Schema kontrollieren. Konsistentes Backup mit Struktur und Daten sowie bisherige Backend- und Cron-Fassung sichern. Größe, Prüfsumme, isolierte Wiederherstellung, Indizes und Bestandszahlen kontrollieren. Ohne belegbar nutzbare Sicherung stoppen.
3. **Migration und Kontrolle.** Nur backend/migrations/1.12.0-ideen.sql einmal ausführen. Kein schema.sql auf Bestand. Die additive InnoDB-Tabelle general_feedback ist unabhängig. IF NOT EXISTS korrigiert keine defekte Tabelle. SHOW CREATE TABLE general_feedback und SHOW INDEX FROM general_feedback mit der SQL-Datei vergleichen. Erforderlich sind id als Primärschlüssel mit Auto-Inkrement, category mit vier Werten, message VARCHAR(1000), created_utc DATETIME, daily_slot BINARY(32) NULL, ein eindeutiger Einzelindex auf dem vollständigen daily_slot und ein Zeitindex auf created_utc. utf8mb4 und unveränderte Bestandszahlen prüfen.
4. **GitHub separat freigeben.** Nur die passende signierte Chat-APK als tagcheck-2.0.0.apk an app-v2.0.0, Latest ohne Vorabkennzeichnung. SHA-256 3e358d059c4c74c5891be04afafaf41531eab51cc66a57c7977d64cf28b74315. Der reguläre Aufruf von release-app.mjs mit --github baut die Variante ohne Chat. Dafür vorab einen geprüften Weg zur Verwendung genau der vorhandenen APK vereinbaren. Keine zweite Variante mit Code 14 verwenden. Download nachprüfen.
5. **Backend 1.12.0.** Erst nach erfolgreichem GitHub-Release und separater Push-Freigabe main mit dem geprüften Deployment-Umfang bereitstellen. Plesk kann Backend und Website automatisch aktualisieren. API, Validator, Ideen.php, täglichen Cleanup und Datenschutz zusammen prüfen. Bei Konflikten mit dem Live-Stand stoppen. Keine Browser-Store-Uploads.
6. **Health und Funktion.** https://api.tagcheck.info/api.php?action=health muss ok=true und version=1.12.0 liefern. Der letzte Live-Abruf ergab 1.11.0. Die produktive Tabelle wurde nicht eingesehen. Health prüft auch den eindeutigen Tagesindex, ersetzt aber keinen Funktionstest. Cron kontrollieren. Zuerst isoliert, produktiv nur mit Testfreigabe, eine synthetische Idee senden und den geschützten Abruf prüfen. Leere und überlange Eingaben, fünf Plätze je UTC-Tag, 429 und Entfernung alter Daten isoliert testen. Alte Clients benötigen die neue Aktion nicht. Der Vergleich mit 1.11.0 zeigt additive Aktionen idee und ideen sowie die erweiterte Health-Prüfung. Bestehende Anzeigen- und Bewertungsverträge bleiben erhalten. Android 1.7.1 und bisherige Browserfassungen mit Anzeigenabgleich, Preis, Verkäufer und Bewertungsrückmeldung gegen die bereitgestellte Fassung nachprüfen. Keine produktive Altclient-Prüfung erfolgt. Bei Fehlern Auslieferung stoppen, bisherigen API- und Cron-Stand wiederherstellen, Tabelle erhalten und Daten abgleichen.
7. **Play separat freigeben.** Erst nach erfolgreicher Kontrolle von Datenschutz, Feedback, Download und alten Clients die Veröffentlichung veranlassen. Keine automatische Freigabe durch diese Anleitung.

### Meldungen

Lesender Serverabruf am 19.12.2026. Alle acht stehen auf „neu“. Keine Statusänderung. Die bisherigen fachlichen Vorschläge sind keine serverseitigen Abschlüsse.

- #61, #66 und #69 bleiben fachlich offen. Fehlende Vergleichsdaten, Foto-Fehlalarm und unklare Vergleichbarkeit der Preisvarianten sind getrennte Fälle.
- #68, #70, #71 und #73 waren zur Erledigung vorgeschlagen. Bei #68 wurde die Nachberechnung korrigiert, bei #71 bleibt der historische Kontohinweis eingeschränkt belegbar. Kein automatischer Abschluss.
- #72 erst nach tatsächlicher Auslieferung der Zahlungskorrektur an die betroffene Plattform erneut prüfen. Die Browser folgen später.

### Offizielle Prüfbasis

- [Grafiken und Geräteklassen](https://support.google.com/googleplay/android-developer/answer/9866151?hl=de)
- [App-Symbol](https://developer.android.com/distribute/google-play/resources/icon-design-specifications)
- [Store-Texte](https://support.google.com/googleplay/android-developer/answer/9859152?hl=de)
- [Versionshinweise](https://support.google.com/googleplay/android-developer/answer/9859348?hl=de)
- [Datensicherheit](https://support.google.com/googleplay/android-developer/answer/10787469?hl=de)
