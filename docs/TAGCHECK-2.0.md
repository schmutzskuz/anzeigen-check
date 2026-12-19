# TagCheck 2.0 – Entwicklungsplan

**Aktueller Stand für Android 2.0.0** – Nach dem Gerätetest hat der Inhaber
das AAB aus M2.8a (Code 14, Chat-Beta) am 19.12.2026 für Alpha eingereicht.
Verwaltete Veröffentlichung aktiv. APK und AAB bleiben unverändert.
Der [Freigabeplan](RELEASE-2.0.0.md) gilt vor früheren Bauanleitungen.
Die Erweiterungen und der englische Store-Auftritt folgen separat.

## M2.1 – Chat-Betrugsscan · abgeschlossen

Die App und das Popup verwenden `core/chatpruefung.js` und `core/chatansicht.js`. Der Nutzer startet die Prüfung im Textfeld. Sie läuft ohne Netz, Speicherung, Telemetrie, Hintergrundzugriff oder Einfluss auf den Anzeigen-Score. Die bestehende Linkprüfung liefert die Einordnung der Adressen. Es gibt keine Auflösung von Kurzlinks und keine Prüfung eines tatsächlichen Kontostands.

Die Regeln suchen nach typischen Aufforderungen und Kombinationen innerhalb einer Aussage oder zweier benachbarter Aussagen. Wiederholungen zählen einmal. Ein einzelner Hinweis führt zu Vorsicht. Besonders kritische Muster wie die Abfrage von Kartendaten oder mindestens zwei unterschiedliche Hinweise ergeben ein hohes Risiko. Die Anzeige nennt konkrete Gründe und Handlungsmöglichkeiten. Auch ein unauffälliges Ergebnis garantiert keine Sicherheit. Zitate, Verneinungen, andere Sprachen und neuartige Maschen können falsch eingeordnet werden.

Android übernimmt ausdrücklich geteilten Text. Ein einzelner eindeutiger Anzeigenlink führt zur bisherigen Anzeigenprüfung, eine einzelne andere Adresse zur lokalen Linkansicht. Bei Text mit Adressen oder einer möglichen Anzeigennummer wird die Auswahl angeboten. Nur die ausdrücklich gewählte Online-Prüfung einer Anzeige darf in diesem Fall einen Anzeigenabruf auslösen. Im Popup bleibt die Eingabe manuell. Nach der Prüfung, beim Verlassen der Chatansicht oder beim Zuklappen des Popup-Bereichs wird das Eingabefeld geleert.

Vor dem Release die native Übergabe auf Android bei Kaltstart, laufender App und nach der Einführung mit langen synthetischen Nachrichten testen. Auch die Hinweise in Datenschutztexten, Hilfe und Store-Beschreibungen prüfen. Die automatisierten App-Tests simulieren die native Schnittstelle.

## M2.2 – Prüfergebnisse teilen · abgeschlossen

„Ergebnis teilen“ öffnet in der App über das vorhandene Capacitor-Plugin die Android-Auswahl für Klartext. TagCheck schließt sich selbst als Ziel aus. Das Öffnen des Dialogs bestätigt keinen Versand. „Ergebnis kopieren“ im Erweiterungs-Popup und seit M2.5 auch im Panel schreibt auf Wunsch in die Zwischenablage. Falls die Übergabe fehlschlägt, steht die Zusammenfassung im markierten Textfeld zum manuellen Kopieren bereit. Die automatische Anzeigenprüfung bleibt unverändert.

`core/teilen.js` erstellt die Zusammenfassung erst beim Antippen, auf Deutsch oder Englisch und ohne eigene Netzabrufe, Speicherung oder neue Berechtigungen.

- **Anzeige** mit TagCheck, tatsächlichem Vertrauens-Score, Ampelurteil und höchstens drei unterschiedlichen Gründen in der Priorität des Panels. Belastende Gründe mit den meisten Risikopunkten stehen zuerst, danach Hinweise und entlastende Gründe.
- **Chat** mit eigener Risikostufe und höchstens drei erkannten Warnsignalen, ohne Anzeigen-Score.
- **Beide** enthalten https://tagcheck.info/ und den Hinweis, dass die automatische Einschätzung kein Betrugsnachweis ist. Es werden nur feste Kurztexte zu bekannten Kennungen verwendet. Originalzitate, Anzeigen- und Chattexte, Profile, Kennungen, fremde Links, Bilder, Hashes und interne Daten bleiben außen vor. Neue Regeln brauchen vor der Aufnahme einen geprüften Kurztext in beiden Sprachen.

App- und Browser-Tests simulieren den nativen Dialog sowie die Zwischenablage. Das externe Ziel und die Weitergabe bestimmt der Nutzer.

## M2.3 – Lokaler Verlauf geprüfter Anzeigen · abgeschlossen

Der Verlauf ist nur in der Android-App verfügbar und anfangs ausgeschaltet. Erst nach Aktivierung unter „Verlauf“ oder in den Einstellungen werden neu begonnene Anzeigenprüfungen berücksichtigt. Keine Übernahme aus dem Cache. Die Einwilligung zum Datenabgleich bleibt davon unabhängig.

Die bestehende IndexedDB speichert Anzeigen-ID, Kurztitel (höchstens 80 Zeichen), Prüfzeit, Vertrauens-Score, Ampel und bis zu drei feste Kurzgründe aus der Auswahl für „Ergebnis teilen“. Der Anzeigenlink wird aus der ID gebildet. Keine Verkäuferfelder, Bilder, Volltexte, Hashes oder Chats im Verlauf. Keine zusätzliche Übertragung.

- Die 50 zuletzt geprüften Anzeigen stehen mit der neuesten zuerst in der Liste. Eine erneute Prüfung ersetzt den bisherigen Eintrag. Nachgelieferte Ergebnisse derselben Prüfung verlängern die Frist nicht.
- Einträge laufen nach 30 Tagen ab. Die App bereinigt den Speicher im Betrieb per Timer, beim Öffnen des Verlaufs, beim Schreiben und beim Start oder der Rückkehr in den Vordergrund. Bei geschlossener App erfolgt die Löschung beim nächsten Start.
- Liste und Detailansicht bleiben lokal. Das Detail zeigt die frühere Einschätzung mit Datum und Hinweis auf mögliche Änderungen. Nur „Erneut prüfen“ startet die normale Anzeigenprüfung mit allen bisherigen Beschränkungen.
- Einzelne Einträge oder den ganzen Verlauf nach Bestätigung löschen. Auch „Zwischenspeicher und Verlauf leeren“ löscht die Einträge und behält die Einstellungen. Abschalten entfernt nach Bestätigung die Einträge und die Aktivierung.

## M2.4 – Freiwillige Unterstützung und englische Übersetzungen · abgeschlossen

TagCheck bleibt vollständig kostenlos. Die Idee monatlicher Erinnerungen wurde verworfen. Keine Pop-ups, automatischen Spendenaufrufe, Hinweise nach Prüfungen oder Warnungen, Animationen, Zeitsteuerung oder Tracking.

- Auf Android steht ein dezenter Textlink ganz unten auf der Startseite, unter den Hauptfunktionen und Hinweisen. Er öffnet Ko-fi beim Antippen über die vorhandene externe Linkübergabe.
- Die Erweiterung verwendet den bisherigen Link in der Fußzeile des Popups mit einem kurzen Hinweis. Er öffnet auf Wunsch einen neuen Tab. Das automatisch eingeblendete Panel bleibt in beiden Zuständen frei von Spendenhinweisen.
- Der bisherige Unterstützen-Link in den Einstellungen beider Plattformen bleibt erhalten. Pro Ansicht gibt es höchstens einen Link. Ausschließlich https://ko-fi.com/tagcheck verwenden, ohne Widgets, automatische Abrufe oder zusätzliche Berechtigungen.
- Die englische grüne Bewertung lautet „Looks normal“, die Aktion in der App „Open listing“. Auch Hilfetexte, geteilte Ergebnisse und Verlauf verwenden die passenden Bezeichnungen. Die Startseiten zeigen die passenden Bezeichnungen seit M2.6.

## M2.5 – Gemeinsames neues App- und Erweiterungsdesign · lokal umgesetzt

App, Panel, Popup und Einstellungen verwenden Systemschrift, neutrale Hintergründe, grüne Aktionen und eine eigene Fläche für Score, Risikostufe und Titel. Die Stufe ist immer auch als Text erkennbar. Hell, Dunkel, System, Deutsch und Englisch bleiben wählbar. Die neue Gestaltung ersetzt die älteren Gestaltungsvorgaben und Panel-Entwürfe für diese Ansichten. Die fachlichen Regeln gelten weiter.

- **App** – Vier Einstiege für Anzeige, Chat, Link und Verlauf. Anzeige und Link öffnen das jeweilige Eingabefeld mit Tastaturfokus. Die Übergabe aus Android bleibt direkt möglich. Hilfe und Einstellungen sind oben erreichbar, der freiwillige Unterstützen-Link bleibt ganz unten. Die lokale Chat- und Linkprüfung, die gesonderte Chat-Einschätzung und der freiwillige Verlauf mit Löschfunktionen bleiben erhalten.
- **Erweiterung** – Die geöffnete Anzeige startet die Prüfung weiterhin automatisch. Das Panel aktualisiert sich während der Prüfung. Auch eingeklappt bleiben Score und Urteil sichtbar. Das Popup zeigt eine Kurzfassung und ermöglicht die manuelle Chat-Prüfung. Das Panel bietet zusätzlich Einstellungen und die vorhandene datensparsame Kopierfunktion an. Synthetische Seitenklicks lösen keine Kopie aus.
- **Ergebnis** – Seit M2.6 steht die Rückmeldung direkt unter der Bewertung. Danach folgen Warnungen, Hinweise und Entlastungen, aufklappbare Prüfdetails, gegebenenfalls Handlungstipps sowie Teilen beziehungsweise Kopieren. Datenbank-, Foto-, Text-, Preis- und Verkäuferfunktionen bleiben erhalten. Keine Änderung der Bewertungslogik, Abrufe, Speicherfristen oder Berechtigungen.

**Verbindliche Logo-Entscheidung des Projektinhabers**

- Modernes, minimalistisches Preisschild in leuchtendem Grün, farblich an das Kleinanzeigen-Grün angelehnt. Eigenständige Gestaltung ohne Übernahme des Kleinanzeigen-Logos.
- Diagonal ausgerichtetes Preisschild mit abgerundeten Ecken. Gut erkennbarer weißer Haken in einem anderen Winkel als die Ausrichtung des Schilds.
- Kurze schwarze, geschwungene Schnur durch die Öse. Schwarzer Schriftzug „TagCheck“ auf weißem Hintergrund.
- Keine Farbverläufe, Schatten, übermäßig dicken Umrandungen oder zusätzliches umgedrehtes L.

**Grafiken lokal erzeugen**

1. `node tools/marke.cjs` zeichnet die Vektorpfade in `docs/design/tagcheck.svg` und `tagcheck-horizontal.svg`, die Browser- und Store-Symbole sowie Android-Launcher, runde und adaptive Icons und Startgrafiken für beide Ausrichtungen. Die Wortmarke benötigt keine installierte Schrift. Die Browser-Werkzeugleiste startet neutral. Panel und Werkzeugleiste verwenden die zum Ergebnis passende neutrale, grüne, gelbe oder rote Variante. Die PNGs mit 16 und 32 Pixeln haben einen verstärkten Haken und eine etwas kräftigere Schnur.
2. `node build.mjs` verteilt die Quellen. Bei Aufträgen ohne Webseitenänderungen die Webausgabe isolieren, da der reguläre Build auch Webseiten schreibt.
3. `node tools/playstore-grafiken.cjs` erzeugt die Vorstellungsgrafik (1024 × 500) und sechs Aufnahmen der App (1080 × 1920) in `docs/playstore/`. Die Testumgebung ersetzt die nativen Plugins und Serverantworten lokal. Titel und Fotos der Beispielseiten dürfen nicht in die Aufnahmen gelangen. Die bisherigen WebP-Ausgaben der Hilfeseite entstehen nur mit der separaten Option `--webseite` nach entsprechender Freigabe. Das Play-Symbol (512 × 512) entsteht in Schritt 1.
4. `node tools/store-grafiken.cjs` erzeugt die drei echten Panelansichten mit synthetischen Anzeigen und das Feedback-Popup (je 1280 × 800) sowie das Werbebild (440 × 280) in `docs/store/`. Der Begleittext steht außerhalb der Oberfläche. Anschließend stellt das Werkzeug die aktuellen Aufnahmen beider Plattformen in `docs/design/tagcheck-2.0-vergleich.png` nebeneinander.

**Offene Praxistests** – Auf Android Launcher-Masken, Startbild, Systemleisten, Schriftvergrößerung, TalkBack, Bildschirmtastatur, Hoch- und Querformat, Teilen in beide Richtungen und Verlauf nach einem Neustart prüfen. Die simulierten App-Prüfungen ersetzen diese Gerätetests nicht. Auf Firefox einschließlich Android die Anzeige, das Popup und den Kopierdialog praktisch prüfen. Vor einer Einreichung die Store-Aufnahmen mit der endgültigen Fassung vergleichen.

## M2.6 – Gemeinsame Versionierung, Homepage und Feedback · lokal umgesetzt

- App 2.0.0 Beta (vorgemerkt ist versionCode 14 nach 13), Erweiterung 2.0.0 und Backend/Webseite 1.12.0. Vor dem Play-Upload den höchsten verwendeten Code in der Play Console prüfen. Keine Freigabe zur Veröffentlichung.
- `build.mjs` vergleicht Haupt- und Nebenversion aus Manifest und App-Version, zeigt auf beiden Startseiten „TagCheck 2.0“ und behält genaue Versionsnummern für Downloads, Updates und Neuigkeiten. Beispiel für spätere Fehlerkorrekturen sind 2.1.1 und 2.1.0 mit der gemeinsamen Anzeige 2.1.
- Der gemeinsame 2.0.0-Eintrag im Changelog bleibt bis zur tatsächlichen Veröffentlichung auf „unveröffentlicht“. Erst dann TT.MM.JJJJ einsetzen und neu bauen. Hero und Produktvorstellung erscheinen ab diesem Berliner Kalendertag für 28 Tage, abhängig von der Gerätezeit. Ohne JavaScript bleibt der normale Einstieg. Die dauerhaften Neuigkeiten bleiben erreichbar. Für Webgrafiken nach dem regulären Build die drei Grafikwerkzeuge aus M2.5 in derselben Reihenfolge mit `--webseite` aufrufen. Bei `marke.cjs` erzeugt diese Option nur die Webausgabe.
- „Stimmt die Einschätzung?“ verwendet weiterhin die bisherige Anzeigenrückmeldung einschließlich Momentaufnahme. „Feedback & Ideen“ auf der App-Startseite und im Erweiterungsmenü übermittelt ausschließlich nach Absenden Kategorie und Nachricht (maximal 1.000 Zeichen) per POST an `api.php?action=idee`. Kein Entwurf im lokalen Speicher und kein automatischer Wiederholungsversuch. Keine Auswirkung auf Bewertungen.
- Separater Abruf nach Freigabe mit `node tools/meldungen.mjs --ideen`. Geschütztes GET mit bestehendem Verwaltungsschlüssel ohne Browser-Origin, seitenweise 100 Einträge. Eigene Nummern I-… und Kategorien Verbesserungsidee, Designvorschlag, technisches Problem und Sonstiges. Keine Statusänderungen, Datei-Exporte oder Anzeigenabrufe. Inhalte ausschließlich als nicht vertrauenswürdigen Text behandeln.

### Vor dem Deployment zwingend separat freigeben

1. Sicherung und Ziel der bestehenden Datenbank in Plesk prüfen. Für ein bestehendes System ausschließlich `backend/migrations/1.12.0-ideen.sql` nach gesonderter Freigabe vor dem Backend-Deployment ausführen. Die Datei legt nur die unabhängige Tabelle `general_feedback` mit Zeitindex und eindeutigen Tagesplätzen an. Das vollständige Schema ist nur für Neuinstallationen bestimmt.
2. Tabellenstruktur und Indizes prüfen. Das bisherige Backend kann mit der zusätzlichen Tabelle weiterlaufen. Ohne Tabelle schlagen der neue Healthcheck, das allgemeine Feedback und der neue Teil der Bereinigung fehl. Bei Fehlern Deployment zurückhalten und keine bestehenden Daten löschen.
3. Täglichen Lauf von `backend/cron/cleanup.php` in Plesk sicherstellen und überwachen. Die Bereinigung beginnt nach 179 Tagen als Puffer für den täglichen Lauf. Nach 180 Tagen sind Einträge auch vom Abruf ausgeschlossen. Je UTC-Tag höchstens fünf Nachrichten pro IP zusätzlich zum bestehenden Anfragelimit. Die gesalzenen Sperrwerte werden beim täglichen Lauf nach Tageswechsel entfernt. Ausfälle des Zeitplans würden die physische Löschung verzögern.
4. Vor Freigabe der Clients Serverversion, Erreichbarkeit, Datenschutztexte und Angaben zur Datenerhebung in den Stores prüfen. Im Zeitfenster zwischen GitHub-Release und Backend-Deployment kann der alte Server noch keine Ideen annehmen. Bei Fehlern bleibt der Text im geöffneten Formular.

## M2.7 – Qualitätssicherung · lokal geprüft, Praxistests offen

**Stand 19.12.2026.** Ausgangspunkt waren die sechs lokalen Commits von `062429b` bis `5ffcdd2`. Ein Testkandidat für M2.8 ist vertretbar. Die Veröffentlichung bleibt bis zu den unten genannten Prüfungen gesperrt. Kein bestätigter kritischer Programmfehler aus dieser Prüfung verbleibt. Das ist keine Freigabe für Signierung, Migration oder Veröffentlichung.

### Anzeigenrückmeldungen

Über die Lesefunktion von `tools/meldungen.mjs` alle 73 gespeicherten Meldungen (#1–73) ohne Online-Nachschlagen gesichtet und soweit möglich nachgerechnet. 37 erledigt, 28 verworfen und acht offen. Seit #67 kamen sechs hinzu (vier „passt“, eine „zu streng“, eine „zu mild“). Das ist der aktuelle Bestand, keine Historie überschriebener Rückmeldungen. Keine Servernotizen oder Status geändert. Die API zählt die erlaubten Abrufe automatisch. Keine erneute Datenbanksuche nach Fotos und kein produktiver Ideen-Test.

| Nr. | Rückmeldung und ursprünglicher Score | Untersuchung und lokale Maßnahme | Empfehlung nach Freigabe |
| --- | --- | --- | --- |
| #61 | Zu mild, 100 | Weiter 100. Historische Wiederverwendung von Kofferfotos mit neun vorhandenen Hashes nicht belegbar. Erst bei neuen Vergleichsdaten untersuchen. | Offen |
| #66 | Zu streng, 65 | Weiter 65. Früher reproduzierter Fehlalarm bei verschiedenen Fotos, Distanz 4 und 14 horizontalen Wechseln. Auch die aktuelle Grenze 6 lässt ihn durch. Einfaches Verschärfen verlor echte Kopien. Keine neue belastbare Trennung. | Offen |
| #68 | Passt, 50 | Textgleichheit, PayPal Freunde und Herstellerfoto plausibel. Das Werkzeug ergab fälschlich 0, weil der Titelmedian (395 €, 8 Treffer) statt des Fotomedians (219 €, 22 Treffer) verwendet wurde. Gespeicherten Median und Anzahl validieren und vorrangig nachrechnen. Die Live-Preisregel bleibt gleich. | Erledigt |
| #69 | Zu streng, 35 | 49 € gegenüber 90 € aus neun Treffern. Ob alle dieselbe Speicherkonfiguration hatten, bleibt offen. Textbaustein und Freunde-Zahlung allein erklären die Grenze 35. Kein Beleg für eine fehlerhafte Preisregel. | Offen |
| #70 | Passt, 100 | Weiter 100. Etabliertes Konto, eigene Fotos, Abholung und sichere Zahlung erklären die Bewertung. | Erledigt |
| #71 | Passt, 35 | Weiter 35 durch Textbaustein und Freunde-Zahlung. Der zusätzliche Kontohinweis ist ohne damalige Verkäuferliste nicht unabhängig belegbar. Das Werkzeug kennzeichnet diese Lücke jetzt. | Erledigt |
| #72 | Zu mild, 95 | Verschleierte PayPal-Schreibweise und „als Freund“ trotz Ablehnung des Käuferschutzes übersehen. Kyrillische Doppelgänger nur im Zahlungswort, „als Freund“ nur im Zahlungskontext erkennen. Bestehende 20 Punkte und Deckel 69 greifen. | Erledigt nach Auslieferung |
| #73 | Passt, 69 | Weiter 69. Vorhandener Warnhinweis und Deckel für Freunde-Zahlung greifen korrekt. | Erledigt |

Die Nachberechnungen stammen vom Abruf vor der Korrektur. Für #68 und #72 sind 50 bzw. 69 im anonymen Regressionstest belegt, ohne erneuten Abruf nach der Änderung. Gegenproben umfassen harmlose Formulierungen und Verneinung. Keine neue Punktevergabe, keine Änderung an Fotovergleich, Schwellen oder Chatregeln. Kein zusätzlicher allgemeiner Verbesserungsvorschlag in den offenen Fällen.

#62 betraf die bereits korrigierte Gerätesuche. #69 belegt kein Wiederauftreten. #63 und #67 sind Vergleichsfälle zu #70, #64 und #65 zu #68. Ältere Foto-Fälle bleiben unterschiedlich. Bei #59 und #30 überschreiten die Distanzen 9 bzw. 10 die heutige Obergrenze 8. Bei #54 und #56 bleibt der Abzug bestehen. Die früheren Niedrigpreisfälle #11 und #19 verlieren den Abzug. Keine neue pauschale Ausnahme ableiten.

<details>
<summary>65 abgeschlossene Vergleichsfälle mit bisherigem Status</summary>

Jeweils höchstens zwei damalige Regel-IDs zur Orientierung. Der zweite Wert ist die lokale Rekonstruktion aus gespeicherten Angaben. Abweichungen können durch spätere Regeln oder fehlende Daten entstehen. Insbesondere lässt sich eine frühere Suche nicht wiederholen. Keine neue Einzelkorrektur empfohlen, alle folgenden Status beibehalten.

| Nr. | Urteil | Regelauszug | Damals → nachgerechnet | Beibehalten |
| --- | --- | --- | --- | --- |
| #1 | passt | ein-foto, viele-anzeigen-privat | 100 → 100 | verworfen |
| #2 | zu mild | ein-foto, viele-anzeigen-privat | 100 → 100 | verworfen |
| #3 | sonstiges | foto-fremder-verkaeufer, freunde-familie | 35 → 69 (teilweise) | verworfen |
| #4 | passt | viele-eigene-fotos, abholung-sicher-bezahlen | 100 → 100 | verworfen |
| #5 | passt | viele-eigene-fotos, abholung-sicher-bezahlen | 100 → 100 | verworfen |
| #6 | zu streng | preis-auffaellig, deckel-preis-extrem | 35 → 55 | erledigt |
| #7 | passt | allgemeiner-name, etablierter-verkaeufer | 100 → 100 | verworfen |
| #8 | passt | preis-gesenkt, etablierter-verkaeufer | 100 → 100 | verworfen |
| #9 | passt | viele-eigene-fotos, etablierter-verkaeufer | 100 → 100 | verworfen |
| #10 | zu mild | konto-neu, viele-anzeigen-privat | 87 → 87 | verworfen |
| #11 | zu streng | foto-fremder-verkaeufer | 65 → 100 | erledigt |
| #12 | passt | viele-anzeigen-privat | 95 → 95 | verworfen |
| #13 | zu streng | textbaustein, ein-foto | 100 → 100 | verworfen |
| #14 | zu streng | textbaustein, viele-anzeigen-privat | 100 → 100 | verworfen |
| #15 | zu mild | foto-original, etablierter-verkaeufer | 100 → 100 | verworfen |
| #16 | passt | ein-foto, etablierter-verkaeufer | 100 → 100 | verworfen |
| #17 | zu mild | ein-foto, etablierter-verkaeufer | 100 → 100 | verworfen |
| #18 | passt | etablierter-verkaeufer | 100 → 100 | verworfen |
| #19 | zu streng | foto-fremder-verkaeufer, viele-anzeigen-privat | 60 → 100 | erledigt |
| #20 | passt | foto-fremder-verkaeufer, allgemeiner-name | 60 → 65 | verworfen |
| #21 | passt | textbaustein, konto-neu | 87 → 87 | verworfen |
| #22 | sonstiges | foto-original, etablierter-verkaeufer | 100 → 100 | erledigt |
| #23 | passt | konto-sehr-neu, preis-auffaellig | 35 → 35 | verworfen |
| #24 | zu streng | foto-original, keine-abzeichen | 67 → 87 | erledigt |
| #25 | passt | viele-anzeigen-privat, preis-gesenkt | 100 → 100 | verworfen |
| #26 | passt | textbaustein, ein-foto | 80 → 80 | verworfen |
| #27 | passt | textbaustein, etablierter-verkaeufer | 100 → 100 | verworfen |
| #28 | passt | viele-anzeigen-privat, herstellerfoto | 100 → 100 | verworfen |
| #29 | passt | viele-anzeigen-privat, etablierter-verkaeufer | 100 → 100 | verworfen |
| #30 | sonstiges | foto-fremder-verkaeufer | 65 → 100 | erledigt |
| #31 | passt | preis-auffaellig, foto-fremder-verkaeufer | 0 → 0 | erledigt |
| #32 | passt | textbaustein, foto-original | 65 → 80 (teilweise) | erledigt |
| #33 | passt | viele-eigene-fotos | 100 → 100 | erledigt |
| #34 | passt | konto-sehr-neu, keine-abzeichen | 60 → 60 | erledigt |
| #35 | passt | viele-eigene-fotos, abholung-sicher-bezahlen | 100 → 100 | erledigt |
| #36 | zu streng | preis-auffaellig, viele-anzeigen-privat | 45 → 95 | erledigt |
| #37 | zu mild | ohne Gründe | 100 → 90 | erledigt |
| #38 | passt | etablierter-verkaeufer | 100 → 100 | erledigt |
| #39 | passt | ein-foto, etablierter-verkaeufer | 100 → 100 | erledigt |
| #40 | zu mild | freunde-familie, vorkasse | 65 → 10 | erledigt |
| #41 | sonstiges | viele-eigene-fotos, etablierter-verkaeufer | 100 → 100 | verworfen |
| #42 | passt | ohne Gründe | 100 → 100 | erledigt |
| #43 | passt | viele-eigene-fotos | 100 → 100 | erledigt |
| #44 | sonstiges | freunde-familie, foto-original | 50 → 65 | erledigt |
| #45 | zu streng | preis-auffaellig, gehacktes-konto | 35 → 35 | erledigt |
| #46 | passt | viele-eigene-fotos, etablierter-verkaeufer | 100 → 100 | erledigt |
| #47 | passt | preis-auffaellig, foto-fremder-verkaeufer | 10 → 35 | erledigt |
| #48 | passt | konto-sehr-neu, preis-auffaellig | 35 → 35 (teilweise) | erledigt |
| #49 | sonstiges | konto-neu, schreibweise | 87 → 87 | verworfen |
| #50 | passt | text-fremder-verkaeufer, freunde-familie | 50 → 50 | erledigt |
| #51 | zu mild | keine-abzeichen, viele-eigene-fotos | 100 → 100 | verworfen |
| #52 | passt | textbaustein, freunde-familie | 35 → 35 | erledigt |
| #53 | passt | textbaustein, freunde-familie | 35 → 35 | erledigt |
| #54 | zu streng | foto-fremder-verkaeufer | 65 → 65 | erledigt |
| #55 | zu streng | viele-anzeigen-privat, etablierter-verkaeufer | 100 → 100 | verworfen |
| #56 | zu streng | foto-fremder-verkaeufer | 65 → 65 | erledigt |
| #57 | passt | viele-anzeigen-privat, viele-eigene-fotos | 100 → 100 | erledigt |
| #58 | passt | preis-auffaellig, freunde-familie | 10 → 10 | erledigt |
| #59 | zu streng | foto-fremder-verkaeufer | 65 → 100 | erledigt |
| #60 | passt | viele-eigene-fotos, etablierter-verkaeufer | 100 → 100 | erledigt |
| #62 | zu mild | viele-eigene-fotos, etablierter-verkaeufer | 100 → 100 | erledigt |
| #63 | passt | viele-anzeigen-privat, viele-eigene-fotos | 100 → 100 | erledigt |
| #64 | passt | text-fremder-verkaeufer, freunde-familie | 50 → 50 | erledigt |
| #65 | passt | text-fremder-verkaeufer, freunde-familie | 50 → 50 | erledigt |
| #67 | passt | ein-foto, etablierter-verkaeufer | 100 → 100 | erledigt |

</details>

### Tatsächliche Prüfungen

- `node tests/alle.mjs` mit 2.522 Einzelprüfungen in 46 Suiten, keine Fehler oder übersprungenen Suiten. Dazu `node tests/chrome.mjs` mit 129/129. Zusammen **2.651**. In der Suite enthalten sind u. a. 188 App-, 107 Webseiten-, 134 Feedback-API- und 97 Werkzeugprüfungen. Zusätzliche Browserläufe separat zählen.
- Chrome und Edge mit simulierten Anzeigen und Netzwerkantworten. Automatisches Panel, Nachladen, Ein-/Ausklappen, Statusicons, Foto-, Preis-, Text- und Verkäuferprüfung, Rückmeldungen, Kopieren, Einstellungen, Chat, Ideen, Sprachen und Farbschemata geprüft. Edge zusätzlich 129 im Gesamttest sowie 161 für Rückmeldung, Store und Webseite. Der Edge-Gesamtlauf begann vor der letzten Zahlungsanpassung. Keine unerwarteten Übertragungen in den geprüften Abläufen. Keine Live-Anzeigen.
- Firefox Desktop 162 im isolierten Profil, `node tests/firefox.cjs` nach Build mit `TAGCHECK_FIREFOX` auf einer vorhandenen Testversion. 9/9 mit dem entpackten Store-Paket und einer lokal beantworteten Testseite. Automatische Anzeige, verschleierte Zahlung, Logo, Teilen-Schaltfläche, Auf-/Zuklappen, Bewertungsformular ohne Senden, Neubewertung und Öffnen der Einstellungen. Kein Systemzugriff für die Automatisierung. Popup, tatsächliches Kopieren, Bildrechte, vollständiger Abgleich und Einstellungsinhalte in Firefox noch praktisch prüfen. Firefox Android stand nicht zur Verfügung.
- Wiederholter gemeinsamer Build ohne Abweichung bei 330 SHA-256-Vergleichen. ZIPs für Chrome und Firefox je 61 Dateien, 2.0.0, neue Module enthalten, nur bisheriges `storage` und beide Kleinanzeigen-Hosts. Alte lose Dateien aus früheren Builds sind nicht in den ZIPs.
- Android isoliert und offline als Debug-APK gebaut und Debug-Signatur geprüft. Alle 53 Webdateien stimmen mit dem Build überein. Paket `info.tagcheck.app`, Version 1.7.1/13 → 2.0.0 Beta/14, SDK 24–36, Berechtigungen unverändert. Keine Release-Signierung. In Chrome mit simulierten nativen Schnittstellen Startseite, Anzeige, Chat, Link, Teilen, Verlauf samt Löschen, beide Rückmeldungen, DE/EN, hell/dunkel und Übernahme lokaler Einstellungen beim Versionswechsel getestet. Update-Ziele aus Cache und Server sind jetzt auf die exakt passende APK beschränkt, sonst führt der Link zur Release-Übersicht.
- Homepage lokal DE/EN mit Logo, Ansichten, Animation und reduzierter Bewegung, Anleitung, Ampel, Downloads, Testerformular ohne Versand, Feedback, FAQ, Datenschutz, zeitgesteuerter Ankündigung und Fokus beim Sprung nach oben geprüft. Mozilla und GitHub erreichbar, Chrome-Store-Eintrag auffindbar, Play-Test führt zur Anmeldung. Ko-fi lieferte automatisiert HTTP 403. Vor Freigabe manuell prüfen. Mail-Links nur strukturell geprüft. Künftiger 2.0-Download erst nach Veröffentlichung öffentlich prüfbar.

### Datenschutz und Migration

- Chat und freiwilliger Verlauf bleiben lokal. Keine automatische Übernahme in Feedback oder geteilte Kurzfassungen. Allgemeine Nachrichten enthalten nur Kategorie und bewusst eingegebenen Freitext, der persönliche Angaben enthalten kann. Keine neuen Netzwerkziele oder Rechte festgestellt. Eingabegrenzen, HTML-Injektionen, sichere Links, Zugriffsschutz und lokale Löschung geprüft. Datenschutz DE/EN, generierte Seiten sowie Store- und Play-Hinweise lokal aktualisiert. Vor Einreichung Chrome-Datenerklärung, Mozilla-Datenkategorien und Einwilligung für freiwillige Texte sowie Play-Datensicherheit abgleichen. Auch bei deaktivierter Speicherung werden Vergleichsdaten übertragen.
- Nur lokal mit MySQL und synthetischen Daten auf dem bisherigen Repository-Schema geprüft. `backend/migrations/1.12.0-ideen.sql` erstmals und wiederholt ausgeführt. Vorhandene Datensätze, Bewertungsrückmeldungen und neue Ideen blieben erhalten. Die vier Kategorien, Validierung, Tageslimit, allgemeine Drosselung, geschützter Verwaltungsabruf mit getrennten Nummern, Bereinigung und Ausschluss ab 180 Tagen wurden geprüft. Der tatsächliche Produktionsstand und Cronbetrieb sind unbestätigt.
- Fehlerfall reproduziert. `IF NOT EXISTS` repariert einen fehlenden eindeutigen Tagesindex nicht. Der Healthcheck meldet jetzt auch diesen Fehler. Er ersetzt keine vollständige Schemakontrolle. Bei abweichender Struktur stoppen und separat klären.

### Vor M2.8 und Veröffentlichung

1. Kein passendes virtuelles Android-Gerät und kein freigegebenes Testgerät verfügbar. Auf einer freigegebenen Testinstallation den echten Wechsel 1.7.1 → 2.0.0 mit passender Signatur, Einstellungen, Icons, Berechtigungen, TalkBack, native Übergabe in beide Richtungen, Abbruch, Zwischenablage, Hintergrund, Neustart, Offline-Verlauf, Ablauf und Löschen prüfen. Keine Debug-APK über eine Release-App installieren. Fehlende Firefox-Tests auf Desktop und Android nachholen.
2. Neue Meldungen nach Freigabe nachziehen. Store-Angaben, Links, Ankündigungszeitraum, Versionscode und Release-Datum bestätigen. Automatisierte Gesamtläufe vor Push wiederholen.
3. **Nur mit gesonderter Freigabe vor dem Deployment** Ziel und Ist-Schema in Plesk abgleichen, konsistente Datenbanksicherung samt bisherigem Backend- und Cron-Stand sichern, Wiederherstellung isoliert verifizieren. Nur die obige Migration ausführen. Spalten, Primärschlüssel, Zeitindex und eindeutigen Einzelindex auf dem vollständigen `daily_slot` prüfen. Bestandszahlen vergleichen und täglichen Löschlauf sicherstellen. Bei Fehler keine Freigabe der Clients.
4. Signierte APK und AAB erst nach Auftrag erzeugen, Zertifikate, Version, Update und Prüfsummen kontrollieren. GitHub-Release mit APK vor dem separat freizugebenden Push und Plesk-Deployment. Danach Backend 1.12.0, Healthcheck, Download, Datenschutz, beide Sprachseiten und Bereinigung prüfen. Erst dann manuell in den Stores einreichen.
5. Bei Störung Veröffentlichung anhalten. Vorherigen kompatiblen Backendstand wiederherstellen und die zusätzliche Tabelle samt eingegangenen Nachrichten erhalten. Bei altem Cron die fristgerechte Löschung für Ideen gesondert sicherstellen. Keine Tabelle auf Verdacht entfernen. Eine Datenrücksicherung nur kontrolliert nach Freigabe mit Abgleich neuer Eingänge durchführen.

## M2.7a – Chat-Screenshots in TagCheck Test · 19.12.2026

**Umfang.** Nur die getrennte Android-Testfassung enthält die Erweiterung aus `app/test/`. Das reguläre Android-Projekt, die produktiven Versionsquellen, der gemeinsame Betrugsscan, die Anzeigenbewertung und die Browser-Erweiterungen bleiben unverändert. Die Übernahme in die reguläre App braucht eine eigene Entscheidung nach dem Gerätetest.

### Bedienung und Grenzen

1. „Chat prüfen“ → „Screenshots auswählen“. Bis zu zwölf lokal verfügbare Bilder je Auswahl in Lesereihenfolge markieren. AndroidX verwendet die Systembildauswahl, auf älteren Geräten den Systemdokumentdialog. Kein allgemeiner Fotozugriff. Alternativ ein oder mehrere Bilder aus der Galerie an **TagCheck Test** teilen und dort „Geteilte Screenshots lesen“ bestätigen. Ein Bild mit Begleittext darf keine Anzeigenprüfung auslösen.
2. Die OCR verarbeitet Bilder einzeln. Lange Aufnahmen werden mit überlappenden Rändern in Abschnitten von höchstens 1.440 × 1.824 decodierten Pixeln gelesen. Die vertikale Mitte ordnet jede Zeile einem Abschnitt zu. Obergrenzen pro Bild sind 64 MiB bei bekannter Größe, 16.384 Pixel Breite, 100.000 Pixel Höhe und 160 Megapixel. Höchstens 64 Abschnitte je Auswahl, 800 erkannte Zeilen und 48.000 Zeichen. Unlesbare oder übergroße Bilder in kleineren Ausschnitten erneut wählen.
3. Die Vorschau folgt der von Android gelieferten Reihenfolge. Innerhalb eines Bildes bestimmen relative Position und Abstand die Zeilenfolge und mögliche Umbrüche. Pfeile im Auswahlfeld zeigen die Bildseite. Die Zuordnung bleibt zunächst unklar, da die Position allein keinen Autor beweist. „Ich“ schließt den Beitrag aus und trennt benachbarte Aussagen. „Gegenüber“ und unklare Beiträge gehen in die Prüfung ein.
4. Eine längere exakte Folge an der Bildgrenze kann als Überlappung ausgeblendet werden. „Alle Zeilen behalten“ stellt sie wieder her. Einzelne, kurze und unsichere Wiederholungen bleiben erhalten. Automatische Trennung und Zusammenfassung können irren, insbesondere bei Kopfzeilen, Zeitangaben, mehrzeiligen Links, ähnlichen Nachrichten oder geänderter Bildbreite. Texte, Absender und Reihenfolge korrigieren, einzelne Einträge entfernen, weitere Bilder hinzufügen oder alles verwerfen.
5. Erst „Chat analysieren“ übergibt den korrigierten Text an dieselbe lokale M2.1-Prüfung wie bei manueller Eingabe. Erkannte Links werden weder geöffnet noch an den Anzeigenabruf übergeben. „Ergebnis teilen“ verwendet ausschließlich die bestehende Kurzfassung.

### Datenschutz und Technik

Nach ausdrücklicher Entscheidung für eine Lösung ohne Telemetrie wird [Tesseract4Android 4.9.0](https://github.com/adaptech-cz/Tesseract4Android) mit den [Sprachdaten aus tessdata_fast 4.1.0](https://github.com/tesseract-ocr/tessdata_fast/tree/4.1.0) verwendet. Auch bei gebündeltem ML Kit beschreibt [Google](https://developers.google.com/ml-kit/terms) Metrikübermittlungen und mögliche Serverkontakte. Die Test-App benötigt keinen OCR-Dienst und lädt keine Modelle nach. Die gebündelten Modelle Deutsch und Englisch werden beim ersten Einsatz in den privaten Bereich ohne Datensicherung entpackt. Die APK wächst von 4,75 auf 36,65 MB, unter anderem durch vier Prozessorarchitekturen. Zusätzlich belegen die entpackten Sprachdaten rund 5,64 MB.

Bilder bleiben bei ihrer Quelle. Nur beim bestätigten Import werden temporäre Lesezugriffe verwendet. Keine Bildkopien auf Datenträger, persistierten URI-Rechte, Protokolle mit Chattext oder Einträge im Anzeigenverlauf. Die WebView erhält Text und Positionsdaten, keine Bilder. Beim Verlassen, Verwerfen oder Analysieren werden die Vorschau und ihre Eingaben geleert. Bei Abbruch kann die laufende Kachel noch fertig werden, das Ergebnis wird verworfen. Für Tests im Flugmodus vorab lokal verfügbare Screenshots verwenden. Systembildanbieter können selbst Cloud-Inhalte anbieten.

Der isolierte Build sperrt den produktiven API-Zugriff einschließlich Vergleich, Datenteilung und Testeranmeldung. Die Feedbackformulare simulieren die Übermittlung und zeigen dies an. Updateprüfung der regulären App deaktiviert. Reguläre Anzeigen- und Bildabrufe bei Kleinanzeigen bleiben für die ausdrücklich gestartete Anzeigenprüfung möglich. Bewertungen können ohne serverseitige Treffer abweichen.

**Browser.** Die lokalen Beispiele decken Anzeigen, Suche und Verkäuferlisten ab. Es fehlt eine belastbare bereinigte DOM-Referenz einer geöffneten Unterhaltung samt Abgrenzung zur Chatliste. Deshalb bleibt die manuelle Chat-Prüfung bestehen. Kein automatischer Import, keine neuen Selektoren, Netzabrufe oder Rechte. Für eine spätere Umsetzung synthetisch befüllte, strukturgleiche Beispiele mit Sprechern, Zeitstempeln und nur teilweise geladenem Gespräch bereitstellen.

### Build und Aktualisierung

- Datei `dist/tagcheck-test-2.0.0-m27a-debug.apk` neben der unveränderten `dist/tagcheck-test-2.0.0-debug.apk`. Test-ID `info.tagcheck.app.test`, Name „TagCheck Test“, getrennter Android-Speicher und IndexedDB `tagcheck-test`. Nur der Debug-Code steigt von 14 auf 15. Die reguläre 2.0.0 bleibt bei 14.
- Vor der Aktualisierung die Test-App installiert lassen und den neuen APK-Dateinamen auswählen. Android muss die Aktualisierung von **TagCheck Test** anbieten. Bei abweichendem Namen oder Signaturfehler abbrechen. Die bisherige Debug-Umgebung liegt im temporären Arbeitsbereich der ersten Testfassung. Für weitere Updates diesen Schlüssel lokal erhalten. Kein Ersetzen und kein Commit von Schlüsseln.
- Für den lokalen Build einmalig `TAGCHECK_OCR` auf das Verzeichnis mit der [AAR-Datei](https://jitpack.io/cz/adaptech/tesseract4android/tesseract4android/4.9.0/tesseract4android-4.9.0.aar), `deu.traineddata`, `eng.traineddata` und der als `LICENSE-ocr.txt` benannten Lizenz aus dem genannten Sprachdatenstand setzen. Das Werkzeug prüft die vier SHA-256-Werte. Vorhandenes Java 21, Android-SDK und das bisherige `ANDROID_USER_HOME` mit der Debug-Signatur verwenden.
- Nach `node build.mjs` erzeugt `node tools/test-app.mjs` eine neue isolierte Projektkopie. Nur dort in `app/android` über den Wrapper offline `:app:assembleDebug` ausführen. Die Kopie enthält keine Release-Konfiguration mit Zugangsdaten. Das Werkzeug arbeitet mit festen Einfügestellen und bricht bei unpassendem Quellstand ab. Die Prüfung per `tests/android/test-apk.ps1 -Apk <Datei>` ist vor der Weitergabe obligatorisch, insbesondere der Vergleich mit dem ursprünglichen Zertifikat.
- Für die separate UI-Prüfung `TAGCHECK_TEST_WWW` auf `app/android/app/src/main/assets/public` der Kopie setzen und im Projekt `node tests/chrome/app.cjs --chatbilder` starten. Für den Java-Test `app/test/BildPlan.java` und `tests/android/BildPlanTest.java` gemeinsam mit `javac -d <temporärer Ordner>` kompilieren und dort `info.tagcheck.app.BildPlanTest` ausführen.

### Prüfergebnis und offene Schritte

`node tests/alle.mjs` mit gemeinsamem Build ergab 2.583 bestandene Einzelprüfungen in 47 Suiten ohne Fehler und ohne übersprungene Suiten. Der Chrome-Gesamttest bestand 129/129. Die 61 synthetischen Node-Prüfungen zur Rekonstruktion sind im regulären Testlauf enthalten. Zusätzlich 43 Prüfungen der isolierten Testoberfläche mit simulierten nativen Ergebnissen, 24 Java-Prüfungen zur Kachelplanung und 50 Paketprüfungen einschließlich Zertifikat, Manifest, Debug-Code, Android-Bibliotheken, Modellprüfsummen, Logo und Netzschutz bestanden. Die kompilierten nativen Komponenten wurden mangels Emulator-Systemabbild und freigegebenem Gerät noch nicht unter Android ausgeführt.

Vor M2.8 mit synthetischen Chats die Aktualisierung über die erste Testfassung und den Erhalt der Testeinstellungen prüfen. Im Flugmodus gleich beim ersten Start deutsch- und englischsprachige Bilder aus der Galerie wählen. Helle, dunkle, lange und überlappende Aufnahmen, fehlerhafte Dateien, Arbeitsspeicher, Wartezeiten, Rollen, Korrekturen und Abbruch prüfen. Bildfreigaben bei Kaltstart und laufender App sowie Text-, Link- und Ergebnisfreigabe über das native Android-Menü durchspielen. Vor Übernahme in die reguläre App Datenschutz-, Store- und Lizenzangaben erneut prüfen.

## M2.7b – Sprechblasen in TagCheck Test · 19.12.2026

### Befund und Korrektur

M2.7a übernahm die Textrechtecke von Tesseract mit dem Höhenversatz des Bildausschnitts. Die Vorschau nutzte die horizontale Lage nur für einen Pfeil und setzte jeden neuen Beitrag ausdrücklich auf „Unklar“. Es gab keine Auswertung der Blasen und keine Trennung der Oberflächentexte. Das erklärt den Befund auch bei korrekten Koordinaten. Die Genauigkeit der von Android gelieferten Rechtecke muss am Gerät geprüft werden.

- `Blasen.java` schätzt den Hintergrund am Bildrand und sucht zusammenhängende Farbflächen auf einem Raster mit höchstens 360 Spalten. Farbe im Dunkeldesign und seitliche Verankerung zählen je 35 Punkte, ausreichende Füllung und vollständige Kanten je 15. Nur wenn alle Kriterien erfüllt sind, wird automatisch zugeordnet. Die Punkte sind keine statistische Wahrscheinlichkeit.
- Ein Textrechteck muss in der Breite mindestens zu 66 % und in der Höhe zu 72 % in genau einer Blase liegen. `BildLeser.java` übergibt die Grenzen mit dem Versatz der Kachel und relativ zur Bildbreite. Die Vorschau fasst Zeilen derselben Blase zusammen. Eigene Blasen bleiben auch bei gleicher Person getrennt. Bei Überlappungen zählen Text, Seite und Sprecher. Unsichere Wiederholungen bleiben sichtbar.
- Rechts grün bedeutet „Ich“, links dunkelgrau „Gegenüber“. Im Hellmodus, bei angeschnittenen Blasen oder widersprüchlichen Merkmalen bleibt „Unklar“. Ein unbekanntes Design kann ähnlich aussehen. Automatisch gewählte Rollen sind gekennzeichnet und einzeln korrigierbar.
- Profilblöcke, Zeiten, Avatarzeichen und bekannte Hinweise werden anhand von Lage und Kontext ausgeblendet. „Profil, Zeiten und Hinweise wieder einblenden“ stellt sie vor der Analyse wieder her. Fehlt bei der Uhrzeit der Doppelpunkt, müssen auch Größe, Abstand und Rand passen. Eine Uhrzeit innerhalb einer Blase bleibt sichtbar. Ein Warnkasten innerhalb einer Blase darf die folgende Mitteilung nicht entfernen.
- Der unveränderte Betrugsscan prüft unklare und automatisch als „Ich“ zugeordnete Beiträge mit. Nur die freiwillige Layoutbestätigung für den laufenden Import oder die manuelle Wahl von „Ich“ nimmt eigene Beiträge aus. Beim Verwerfen oder Analysieren endet die Bestätigung. Bilder bleiben im nativen Verarbeitungsschritt. Kein Versand, keine Protokollierung oder dauerhafte Ablage von Chatdaten.

### Qualitätsprüfung

`node tests/android/chatbilder.cjs` benötigt Java 21, Windows PowerShell und die lokale deutsche Windows-Texterkennung. Der Test erzeugt im temporären Verzeichnis ausschließlich künstliche Chats mit einem wiederholten Muster aus sechs Beiträgen. Zehn Bildprüfungen bestanden.

| Verfahren | Ergebnis |
| --- | --- |
| Sieben gerenderte Chats mit vorgegebenen Textrechtecken und echter Java-Pixelanalyse | 270 bis 1.440 Pixel breit, PNG und JPEG, 6 bis 30 Nachrichten. 114/114 dunkle Beiträge richtig zugeordnet, 6/6 helle bewusst unklar. |
| Drei derselben Bilder mit nativer Windows-OCR und erkannten Rechtecken | 42/42 Texte korrekt und in Reihenfolge, darunter ein Scrollbild mit 30 Beiträgen. 36/36 dunkle Rollen korrekt, 6/6 helle unklar. 54 Oberflächenzeilen ausgeblendet. Keine verlorenen oder falsch zusammengefassten Nachrichten in dieser Stichprobe. |

Der lange OCR-Test hatte zunächst 30 zusätzliche Einträge durch fehlende Doppelpunkte in den Zeitangaben. Nach der Korrektur blieben genau 30 Nachrichten. Die beiden Testreihen überlappen sich. Sie erlauben keine allgemeine Trefferquote für Android oder private Chats.

Der gemeinsame Build und `node tests/alle.mjs` bestanden mit 2.604 Einzelprüfungen in 47 Suiten ohne Auslassungen. Nach der Zeitkorrektur wurde die betroffene Node-Suite mit 87/87 statt 82/82 erneut ausgeführt. Dazu bestanden der Chrome-Gesamttest (129/129), die isolierte Testoberfläche mit simulierten Android-Eingaben (48/48), die Java-Kachelplanung (24/24) und die Paketprüfung (50/50). Der isolierte Offline-Debug-Build war erfolgreich. Alle 58 Webdateien der APK stimmten mit der geprüften Oberfläche überein. Android-Tesseract selbst wurde mangels Emulator-Systemabbild und freigegebenem Gerät nicht ausgeführt.

### Update und offene Freigaben

`dist/tagcheck-test-2.0.0-m27b-debug.apk` aktualisiert „TagCheck Test“ mit der ID `info.tagcheck.app.test` von Test-Code 15 auf 16. SHA-256 der geprüften APK `90C932134843EDE52ACA6009259F41C417C88E6DB0DE3D92DCBAE820AD98C316`. Dasselbe Debug-Zertifikat, dieselbe lokale Testdatenbank und dieselben deutschen und englischen Modelle wie in M2.7a. Die reguläre App bleibt bei Code 14. Alte Test-APKs erhalten. Keine Deinstallation oder Datenlöschung vor dem Update.

Vor M2.8 die Aktualisierung und den Erhalt der Einstellungen auf Android bestätigen. Im Flugmodus Originalauflösung, Kompression, Hell- und Dunkelmodus, Bildauswahl, Teilen bei Kalt- und Warmstart, überlappende Aufnahmen, Speicherverbrauch und Verwerfen prüfen. Insbesondere die tatsächlichen Tesseract-Rechtecke und Zuordnungen mit dem Bildschirm vergleichen. Fehlende oder beschädigte Zeichen können die Erkennung weiterhin stören. Die Übernahme in die reguläre App, Datenschutz-, Lizenz- und Store-Prüfung sowie die Veröffentlichung bleiben gesonderte Schritte.

## M2.7c – Chatvorschau und Plattformhinweise in TagCheck Test · 19.12.2026

### Bedienung

Die Vorschau zeigt eigene Nachrichten rechts in Grün, fremde links in Grau und nicht zugeordnete mittig mit gestricheltem Rand. „Bitte prüfen“ kennzeichnet unklare Rollen, unsichere Texte, verdächtige Fragmente, mögliche Doppelungen und Geldbeträge, bei denen ein Lesefehler besonders ins Gewicht fällt. Die Anzahl über dem Gespräch springt beim Antippen jeweils zum nächsten fraglichen Eintrag.

Eine Blase öffnet unten einen Dialog. Text, Absender und Position lassen sich gemeinsam ändern. Erst „Übernehmen“ aktualisiert den Chat. Löschen und Abbrechen mit Änderungen benötigen eine Bestätigung. Escape und die Android-Zurück-Taste schließen zuerst den Dialog oder dessen Rückfrage. Alle Funktionen sind mit der Tastatur erreichbar. Bei geöffneter Tastatur berücksichtigt der Dialog den sichtbaren Ausschnitt und ist scrollbar.

Die Zuordnung aus M2.7b bleibt erhalten. Grün rechts kann einmal für die aktuelle Auswahl bestätigt werden. Neue Bilder setzen die Bestätigung zurück. Die Layoutwahl allein überspringt keine unsicheren OCR-Texte. Eine manuelle Sprecherkorrektur gilt für den einzelnen Beitrag. Erst „Chat analysieren“ übergibt die Texte an die unveränderte lokale Chatprüfung. Manuelle Eingabe, Anzeigenbewertung und reguläre App bleiben unverändert.

### Systemtexte und eigentliche Nachricht

Eine graue Fläche kann einen Plattformhinweis, eine umrandete Taste und darunter einen echten Beitrag enthalten. Vor der Zeilengruppierung prüft die Test-App Überschrift, typische Erklärung, Hilfelink, Abstand, Koordinaten und Grenzen benachbarter Blasen. Ein umrandetes „Bild anzeigen“ kann von Tesseract mit Klammern oder ohne eigenes Blasenrechteck gelesen werden. Der Beitrag darunter behält sein eigenes Textrechteck und die Rolle der Blase. Einzelne persönliche Aussagen über solche Tasten bleiben erhalten. Bei uneindeutiger Abgrenzung sind Korrekturen möglich.

„Kleinanzeigen-Sicherheitshinweis“ und „Profil, Zeiten und Hinweise“ sind aufklappbar. Aufklappen allein nimmt den Inhalt nicht in die Analyse auf. Bei einer falschen Trennung kann ein Abschnitt durch Antippen ausdrücklich als Nachricht übernommen werden. Übereinstimmende Zeilen an Bildgrenzen bleiben wie in M2.7b wiederherstellbar. Vor Tesseract werden typische graue Avatar-Kreise außerhalb der Blase anhand von Form, Lage und Kontrast abgedeckt. Wörter und Ziffern werden nicht automatisch erraten.

### Originalvergleich und Datenschutz

„Originalbild ansehen“ zeigt das zum Beitrag gehörende Bild in einem nativen Android-Dialog. Der markierte Höhenbereich folgt den OCR-Zeilen, auch nach dem Verschieben. Er kann bei ungenauer Texterkennung abweichen. Die Vorschau wird beim ersten Lesen aus den bereits decodierten Abschnitten vor der Avatarbereinigung zusammengesetzt. Maximal 1.080 × 8.192 Pixel, vier Megapixel je Bild und 14 Megapixel insgesamt in RGB565. Bei langen Aufnahmen oder Mehrfachauswahl sinkt die Auflösung. Bei zu wenig Speicher kann die Vorschau entfallen. Kein erneuter Abruf und keine Bilddatei im App-Speicher.

Die WebView erhält nur eine temporäre Nummer, Text und Positionsdaten. Die Bildansicht schützt Android mit FLAG_SECURE. Verwerfen, Verlassen, Analyse oder Beenden gibt die Vorschauen frei. Keine persistierten Leserechte, Bild- oder Textuploads, Telemetrie oder neue Netzwerkziele. Ausschließlich künstliche Bild- und Textbeispiele im Projekt.

### Prüfungen und Update

- Die Geometrieprüfung am freigegebenen Referenzbild nutzte 22 vorgegebene Messbereiche in 20 vollständigen Blasen. Alle 22 lagen in der erwarteten Farbklasse. Neun Avatarpositionen erkannt. Dabei wurden keine Texte extrahiert oder gespeichert.
- `node tests/android/chatbilder.cjs` bestand 11/11 Bildprüfungen einschließlich vier Durchläufen mit lokaler Windows-OCR. Das zusätzliche synthetische Bild mit grauer Blase, Avatar, Warnung, Hilfelink, umrandeter Taste und eigenständigem Folgetext lieferte genau eine persönliche Nachricht. Dieser Test prüft die echte Java-Bildauswertung, jedoch keine Android-Tesseract-Laufzeit.
- Gemeinsamer Build und isolierter Debug-Build erfolgreich. `node tests/alle.mjs` bestand 2.645 Einzelprüfungen in 47 Suiten ohne Auslassungen, einschließlich 123 Prüfungen des Chatimports. Dazu kamen 129/129 im Chrome-Gesamttest, 66/66 in der Testoberfläche mit simulierten Android-Eingaben, 24/24 für die Java-Kachelplanung und 52/52 für das APK-Paket. Die Sichtprüfung umfasste helle und dunkle Blasen und den Bearbeitungsdialog. Im Browser wurden auch 50 Beiträge, große Schrift und ein verkleinerter Sichtbereich geprüft. Alle 58 Webdateien stimmen mit der geprüften Oberfläche überein.
- Die isolierte Debug-APK `dist/tagcheck-test-2.0.0-m27c-debug.apk` aktualisiert `info.tagcheck.app.test` („TagCheck Test“) von Code 16 auf 17. SHA-256 `5408FC2D3306C331545DBF6C2E50E6B11B69515041AC6528B0E2C4C822824494`. Dasselbe Debug-Zertifikat wie M2.7b, unveränderte Datenbank `tagcheck-test`, regulärer Code 14. Zur Aktualisierung die alte Test-App installiert lassen und „Aktualisieren“ wählen.

Vor M2.8 auf dem Gerät die Datenübernahme, deutsche und englische Tesseract-Texte, Fehler bei Zahlen, den genauen Übergang vom Bildknopf zur Antwort, Avatarzeichen, lange Bilder und Originalmarkierung überprüfen. Auch das Android-Teilen, Tastatur, Zurück-Taste, Flugmodus und Speicherdruck bleiben Praxistests. App-Übernahme, Datenschutz-, Lizenz- und Store-Prüfung sowie Release benötigen gesonderte Freigaben.

## M2.7d – Profilreste, Absender und Text getrennt prüfen · 19.12.2026

### Befund und Bedienung

M2.7c meldete offene Rollen, niedrige OCR-Sicherheit, kurze Texte ohne Blase, Geldbeträge und mögliche Wiederholungen gemeinsam. Beim Speichern des Dialogs wurde der Text auch nach einer reinen Positions- oder Rollenänderung als geprüft behandelt. Der Profilfilter erwartete für nachlaufende Reste ein Sonderzeichen. Ein „I“ erfüllt diese Bedingung nicht. Der Praxisscreenshot enthält keine Tesseract-Rechtecke oder Messwerte. Ob das Zeichen ursprünglich von einem Avatar, Rand oder Bedienelement stammt, lässt sich daraus nicht nachweisen.

M2.7d trennt vor der ersten Blase schmale Striche ohne Blase bei belegtem Profil und zusätzlichem Indiz ab, etwa schwacher Lesung oder einer angrenzenden Systemzeile. „Profil, Zeiten und Textfragmente“ erlaubt die Rückübernahme. Ein Einzelzeichen in einer echten Blase bleibt erhalten. Ohne ausreichenden Kontext bleibt ein fraglicher Strich sichtbar. Die Länge allein löst keine Textwarnung mehr aus.

- „Absender prüfen“ betrifft ausschließlich die Zuordnung. „Text prüfen“ betrifft die Lesung, etwa eine Tesseract-Zeile unter der unveränderten Grenze von 70 oder einen unsicheren Umbruch. „Absender und Text prüfen“ zählt in beiden Sprunglisten. Die Zähler beziehen sich nur auf sichtbare Nachrichten. Mögliche Wiederholungen sind separat erreichbar.
- „Betrag prüfen“ bedeutet eine vorsorgliche Sichtprüfung des Wertes, auch bei hoher OCR-Sicherheit. Im Kleinbildtest fehlte einmal das Eurozeichen nach einer kurzen Preisangabe. Deshalb werden eng begrenzte Formulierungen wie „Für 180“ ebenfalls zur Prüfung angeboten. Kein Ergänzen von Währung, Schreibweise oder Ziffern, kein neuer Betrugshinweis.
- Ein Text lässt sich korrigieren oder mit „Text geprüft“ bestätigen. Absenderwahl, Verschieben und Abbrechen bestätigen keinen Text. Eine reine Textänderung bestätigt keine unklare Rolle. Die Layoutbestätigung allein schließt fragliche Texte und mögliche Wiederholungen nicht von der Prüfung aus. Die bewusste manuelle Wahl von „Ich“ bleibt maßgeblich.
- Messenger-Ansicht, Originalvergleich und aufklappbare Plattformhinweise bleiben erhalten. Die gemeinsame Chatprüfung, die reguläre App und alle produktiven Regeln bleiben unverändert.

### Bildvergleich und Grenzen

Nur bei 270 bis 360 Pixel breiten und höchstens 1.920 Pixel hohen Eingaben wird nach der Avatarbereinigung für Tesseract dreifach mit Farbinterpolation vergrößert. Die Kacheln umfassen dann 384 Originalzeilen plus bis zu 112 Randzeilen pro Seite. Eine OCR-Kachel ist weiterhin höchstens 1.824 Pixel hoch. Es gelten weiterhin 64 Kacheln je Auswahl, bei gemischten großen Stapeln kann die Grenze früher greifen. Die Zeilenmitte bestimmt den Abschnitt. Die Rechtecke werden auf die ursprüngliche Kachel zurückgerechnet. Blasen und Originalansicht behalten ihre Koordinaten.

`node tests/android/chatbilder.cjs` vergleicht künstliche Chats mit lokaler deutscher Windows-OCR. Je sechs Zeilen bei 270 Pixeln hell und dunkel sowie 360 Pixeln dunkel, darunter je drei Preisangaben. Exakte Zeile schließt Großschreibung, Währung und Satzzeichen ein.

| Variante | Exakte Zeilen von 18 | Zahlen von 9 | Beträge mit € von 9 |
| --- | ---: | ---: | ---: |
| Originalgröße | 0 | 9 | 2 |
| Doppelte Größe | 11 | 9 | 6 |
| Dreifache Größe, auch abschnittsweise | 14 | 9 | 8 |
| Doppelt, Schwarz-Weiß | 3 | 7 | 1 |
| Dreifach, Schwarz-Weiß | 1 | 8 | 0 |

Die harte Schwarz-Weiß-Umwandlung verursachte Ziffernfehler und ist nur im Test enthalten. Die 1.080-Pixel-Kontrolle las 6/6 Zeilen und alle drei Beträge exakt. Die kleine Stichprobe belegt keine allgemeine Verbesserung auf Android. Insbesondere die abweichende Ziffer im hochauflösenden Praxisbeispiel ist damit nicht nachweislich behoben. Vor der Analyse Beträge über „Originalbild ansehen“ vergleichen. Die App speichert keine privaten Testgespräche, überträgt keine Bilder und verwendet weiter gebündeltes Tesseract.

### Prüfung und Aktualisierung

Gemeinsamer Build und isolierter Debug-Build erfolgreich. `node tests/alle.mjs` bestand 2.703 Einzelprüfungen in 47 Suiten ohne Auslassungen. Nach der Ergänzung zur fehlenden Währung wurde die betroffene Node-Suite mit 183/183 statt 181/181 erneut geprüft. Chrome-Gesamttest 129/129, Testoberfläche 80/80, Java-Bildplanung 46/46, Bildtests 16/16 und APK-Prüfung 54/54 bestanden. Alle 58 Webdateien entsprachen dem geprüften Stand. Die Sichtprüfung umfasste beide Farbschemata und den Bearbeitungsdialog. Im Browser wurden die nativen Eingaben, Originalansicht und Teilen-Schnittstelle simuliert. Die Windows-OCR ist eine andere Engine als Tesseract. Kein geeignetes Android-Systemabbild vorhanden, keine Installation auf dem persönlichen Smartphone.

`dist/tagcheck-test-2.0.0-m27d-debug.apk` aktualisiert „TagCheck Test“ (`info.tagcheck.app.test`) von Code 17 auf 18 mit demselben Debug-Zertifikat und unverändertem lokalen Testdatenbereich. SHA-256 `15F9A48B7A7F0E4B86F3DBB98DD9D6EC9602F9A9018FF94B784DAFFFA22F9A3F`. Reguläre Version weiterhin Code 14. M2.7c installiert lassen und „Aktualisieren“ wählen.

Vor der Übernahme in die reguläre App auf Android beide Bildgrößen und Farbschemata, Tesseract-Lesung von Preisen und Sonderzeichen, Strich im Profilbereich, Zähler nach Korrekturen, Teilen, Originalvergleich, Offlinebetrieb und Datenerhalt beim Update prüfen. Kein automatischer Gerätezugriff. Datenschutz-, Store- und Release-Prüfung sowie Freigabe bleiben offen.

## M2.7e – Systemkarten und lokale Linkhinweise in der Test-App · 19.12.2026

### Befund und Korrektur

Im Android-Praxistest von M2.7d waren alle acht vollständig sichtbaren Beiträge vorhanden. Sieben waren richtig zugeordnet. Von 25 offenen Zuordnungen betrafen 24 die Oberfläche oder Lesefragmente und eine betraf eine echte grüne Nachricht. Vier Texte waren zur Kontrolle markiert. Die Betragskontrolle in einem echten Beitrag ist weiterhin erwünscht.

Das Raster verwarf Flächen über 85 Prozent der Bildbreite als mögliche Blasen. Den Zeilen darin fehlte damit der gemeinsame Rahmen. M2.7e gibt breite, zusammenhängende Flächen und breite grüne Tasten als eigene Layoutmerkmale an die Testansicht weiter. Sie prüft Position, Zeilenabstände, Flächengrenzen und Textfolge gemeinsam. Normale Blasen bleiben auch bei ähnlichem Wortlaut bestehen. Ohne hinreichende Belege bleiben fragliche Beiträge sichtbar und bearbeitbar.

- Das Banner mit Zahlungslogos, die Bewertungsbestätigung, die Zahlungsanfrage mit Gesamtbetrag, Käuferschutz und Versand sowie die Ablehnung mit Preisvorschlag erscheinen einzeln aufklappbar. Angrenzende automatische Datumszeilen können dazugehören. Einträge haben keinen Sprecher, zählen bei den offenen Fragen nicht mit und bleiben beim Scan außen vor. Antippen im aufgeklappten Bereich erlaubt die Rückübernahme.
- Profil, Zeitangaben und Sicherheitshinweise bleiben einsehbar. Beim Bildschirmfoto-Hinweis werden Titel, Hilfetext und Bildtaste vom folgenden Beitrag getrennt. Ein verdächtiges Fremdziel kann die Zuordnung zum Hinweis verhindern.
- Im Original endete eine Kachel bei Bildzeile 3216. Die grüne Blase reichte bis 3237. Die Bewertung der abgeschnittenen Fläche mit 85 statt 100 konnte die vollständige Zuordnung der folgenden Kachel aufheben. Jetzt kann die vollständige Ansicht bei übereinstimmender Farbe, Lage, gemeinsamer Kante und Überdeckung den internen Anschnitt bestätigen. Ein Anschnitt am Bildrand allein genügt weiterhin nicht.

### Nachrichten und Links

Die Test-App zeigt direkt nach dem Import, nach der Bearbeitung und bei Texteingabe aufklappbare Hinweise an der Nachricht bzw. je Eingabezeile. Auch eigene Nachrichten sind einsehbar. Die bestehende Entscheidung über „Ich“ im späteren Scan bleibt erhalten. Manuell zugewiesene eigene Beiträge werden ausgelassen, automatische erst nach Layoutbestätigung und unter den bisherigen Voraussetzungen. Unklare Beiträge bleiben im Scan.

`core/chatpruefung.js` verwendet dieselbe Worterkennung, Normalisierung, Paketdienst-Ausnahme und `core/linkpruefung.js` für die Vorschau und den vollständigen Scan. Die Vorschau zeigt nur Host und Kategorie, je Domain und Stufe einmal. Kurzlinks, IP-Adressen und unbekannte externe Seiten sind kein Betrugsnachweis. Ein bekannter Host garantiert keine sichere Unterhaltung. Der vollständige Scan startet erst auf ausdrückliche Aktion. Er prüft den aktuellen Text mit den bestehenden Regeln zu Zitaten, Kontext und eindeutigen Warnsignalen. Die Vorschau addiert keine Warnungen. Anzeigen-Score und Fotoerkennung bleiben unverändert.

OCR-Adressen erfordern einen Vergleich mit dem Original. Bei mehrdeutiger Schreibweise keine Bestätigung als offizielle Domain. Über „Originalbild ansehen“ vergleichen, bei Bedarf korrigieren oder den Text bestätigen. Ein Rollenwechsel oder eine Textänderung neben derselben Domain bestätigt sie nicht. Getrennte Domainteile werden nicht eigenmächtig zusammengesetzt. Manche abgeschnittenen oder verschleierten Adressen lassen sich nicht erkennen. Auch Ziffern und Sonderzeichen können falsch gelesen werden.

Die Prüfung arbeitet lokal mit den gebündelten Tesseract-Modellen. Keine anklickbaren Linkziele, Netz- oder DNS-Abfragen, Weiterleitungen, Telemetrie, Protokollierung oder dauerhafte Speicherung der Unterhaltung durch diese Funktion. Keine neuen Berechtigungen. Die Testfälle verwenden synthetische Inhalte.

### Nachweise und Grenzen

Die lokale Windows-OCR lieferte für das Original 78 Zeilen. Bei gleicher Eingabe zeigte der Vergleich mit `ae289cf` zuvor 28 zusätzliche vermeintliche Beiträge und einen unklaren echten Absender. M2.7e ergab vier neue Systemgruppen, vier eigene und vier fremde Nachrichten in richtiger Reihenfolge, keine zusätzlichen Beiträge und keine unklaren Rollen. Dieser Vergleich prüft das echte Bild mit der Java-Geometrie und einer anderen OCR-Engine. Er misst weder fehlerfreie Zeichenerkennung noch die neue Tesseract-Ausgabe auf Android. Das Original und seine Texte wurden nicht in die Tests übernommen.

Gemeinsamer Build und isolierter Android-Debug-Build erfolgreich. Die 47 Suiten von `node tests/alle.mjs` bestanden mit 2.788 Einzelprüfungen. Nach der letzten Verschärfung bei getrennten Domainteilen und Randzeichen bestand die betroffene Node-Suite erneut mit 268/268 statt 266/266. Chrome-Gesamttest 129/129, Testoberfläche 95/95, Bildplanung 46/46, Bildtests 18/18 und APK-Prüfung 56/56 bestanden. Keine automatisierte Suite übersprungen. Die 58 Webdateien und die fünf Java-Quelldateien der isolierten Testkopie wurden abgeglichen. Sichtprüfung auf Deutsch und Englisch in beiden Farbschemata. Die Android-Brücke war im Browser simuliert.

`dist/tagcheck-test-2.0.0-m27e-debug.apk` aktualisiert „TagCheck Test“ (`info.tagcheck.app.test`) von Code 18 auf 19 mit demselben Debug-Zertifikat. SHA-256 `3CE1CE524B4F2A6F58974FC0DAF1CB3C7DC77E7C6C46866BAD6802ECCC893344`. M2.7d installiert lassen und „Aktualisieren“ wählen. Der Testdatenbereich bleibt gleich. Die reguläre App bleibt bei Code 14.

Vor der Übernahme in die reguläre App auf dem Smartphone Datenerhalt, die acht Beiträge und vier Karten im Original, weitere Layouts, helle und dunkle Chats, OCR-Linkfehler, Bestätigung und Korrektur, Mehrfachimport und Teilen im Flugmodus prüfen. Bei unvollständigen Karten, anderen Sprachfassungen oder schwachem Kontrast können Rollen oder Systemzeilen offen bleiben. Keine Installation oder Veröffentlichung durchgeführt. Die Freigabe für M2.8 steht aus.

## M2.7f – Mehrere Chatbilder und Zahlungsabsprachen · 19.12.2026

### Befund und Korrektur

Die Android-Vorschau von M2.7e zeigte 21 offene Absender und zehn zu prüfende Texte. Die vier Einzelaufnahmen zeigen zwölf persönliche Nachrichten. Statusleiste, Anzeigenkopf, Name und Eingabefeld blieben beim Scrollen stehen. Die OCR lieferte sie auf jedem Bild mit leicht anderen Lesefehlern. Dem bisherigen Vergleich von Beitragsfolgen fehlten dafür die Bildschirmgrenzen. Außerdem waren eine Zahlungskarte am unteren Bildrand und eine lange eigene Blase in beiden inneren Bildkacheln angeschnitten. Einzelne Zeichen am Rand können auch von einem Avatar stammen.

- Die Test-App erfasst die Bildhöhe relativ zur Breite. Lage der Textzeilen, breite Hintergrundflächen und die Kombination von Status, Titel, Werbung oder Eingabe kennzeichnen die festen Leisten. Ein gleichlautender Beitrag in einer Blase bleibt erhalten. Erkannten Plattformtext kann man weiterhin aufklappen und zurückholen. Die Blasen, die Bearbeitung und der Vergleich mit dem Original bleiben erhalten.
- Der Kreis neben einer eingehenden Nachricht darf an der Eingabe leicht versetzt sein. Zusätzliche Stichproben außerhalb des Kreises schützen vor Verwechslungen mit Rechtecken. Zwei sich überlappende Ausschnitte derselben Blase können sich an inneren Kachelgrenzen ergänzen. Ein abgeschnittenes Original allein belegt keine Rolle.
- Bilder in Gesprächsreihenfolge auswählen. Am Übergang zählen Seite, Text, Position, gemeinsamer Versatz und vorhandene Zeitangaben. Bei nur einem vollständigen Beitrag sind zusätzlich Länge, passende Uhrzeit und ein Wechsel vom unteren zum oberen Bereich nötig. Lange eindeutige Randstücke können zugunsten der vollständigen Blase zurücktreten. Unsichere Wiederholungen bleiben prüfbar. Textgleichheit allein löscht keinen Beitrag. Eine mehrfach erkannte Werbung und die zum Gesamtbetrag passende Teilkarte werden unter den zusätzlichen Angaben zusammengefasst.
- „Weitere Bilder“ ergänzt die Auswahl. Eine neue Android-Freigabe beginnt eine neue Unterhaltung. Der native Vergleich verwendet die Maße und einen SHA-256-Wert der dekodierten Kacheln nur im Arbeitsspeicher der aktuellen Vorschau. Die Webansicht erhält bei einer Wiederholung nur die frühere Bildkennung. Verwerfen und Analyse geben die Vorschau frei. Fehlt bei Speichermangel eine Bildkennung, ist der Wiedererkennungsschutz eingeschränkt. Keine Ablage privater Chats, Übermittlung, Cloud-OCR oder Telemetrie.

### Zahlung und Zuordnung

Der gemeinsame Chatkern berücksichtigt die ausdrückliche Beschränkung auf Überweisung, einen entsprechenden Zahlungswunsch beim Versand und den Ausschluss einer geschützten Zahlung. Dieselbe Bedingung zählt neben Vorkasse oder PayPal Freunde nur einmal. Unabhängige Warnzeichen wie Zahlungsdruck oder Phishing bleiben wirksam. Die lokale Linkprüfung einschließlich der Korrekturmöglichkeit bleibt ohne Aufruf der Ziele. Keine Änderung an der Anzeigenbewertung.

Bei Bildimporten trennen Sprecherwechsel, offene Rollen und unsichere Texte benachbarte Aussagen. Für eine knappe Antwort auf ein konkretes eigenes Angebot einer geschützten Zahlung ist ein Klärungshinweis möglich. Automatisch als eigene Beiträge erkannte Nachrichten werden bis zur Bestätigung mitgeprüft. Unsichere Texte, Beträge und fragliche Doppelungen bleiben auch nach Layoutbestätigung in der Prüfung. Manuell als „Ich“ zugewiesene Beiträge werden ausgelassen. Bei Texteingabe ohne Rollen kann die Zuordnung fehlen. Zitate, Verneinungen und Alternativen sind nur in erkannten Formulierungen abgedeckt.

Im Praxisfall lehnt der Käufer die Überweisung ab. Fehlendes PayPal und die nicht eingerichtete Kauffunktion lassen die Zahlungsweise offen. Die Plattform meldet einen abgelehnten Preisvorschlag. Eine Forderung des Verkäufers nach ausschließlich ungeschützter Überweisung ist aus diesen Bildern nicht belegt. Mit und ohne Layoutbestätigung erscheint „Keine eindeutigen Warnsignale erkannt“ mit dem Hinweis, die Zahlungsweise zu klären. Die automatische Prüfung kann Betrug übersehen.

### Nachweise und Grenzen

Die lokale Windows-OCR lieferte 127 Zeilen aus den vier Originalbildern. Mit derselben Eingabe ergab die bisherige Gruppierung 26 zusätzliche Einträge und eine offene Rolle bei den echten Beiträgen. Mit M2.7f blieben alle zwölf Beiträge in Reihenfolge, sechs je Seite, ohne zusätzliche Nachrichten oder unklare Rollen. Ein Betrag bleibt zur Sichtprüfung markiert. Werbung, Zahlungsanfrage, Ablehnung und Bewertung sind als vier Plattformgruppen zugänglich. Die frühere lange Aufnahme lieferte weiterhin acht von acht Beiträgen. Die Java-Bildanalyse erkannte auf den vier Einzelbildern fünf Avatare. Das sind Prüfungen der Gruppierung und Geometrie, keine Messung der Zeichengenauigkeit von Tesseract auf dem Telefon. Die automatisierten Regressionstests verwenden künstliche Daten.

Der gemeinsame Build und der isolierte Android-Debug-Build liefen erfolgreich. Die 47 Suiten von `node tests/alle.mjs` bestanden mit 2.868 Einzelprüfungen, darunter 296 zur Bildaufbereitung und 146 zur Chatprüfung. Keine Suite übersprungen. Hinzu kommen 129/129 Prüfungen im Chrome-Gesamttest, 99/99 Prüfungen der Testansicht mit simulierter Android-Brücke, 46/46 zur Bildplanung, 18/18 Bildtests und 59/59 APK-Prüfungen. Der Randtest unterscheidet angeschnittene Kreise von Rechtecken bei 720, 1.080 und 1.440 Pixeln Breite. Die 58 Webdateien stimmen mit der isolierten Testkopie überein, die fünf Java-Dateien mit dem Quellstand. Sichtkontrolle der Messenger-Vorschau und Linkhinweise auf Deutsch im hellen und auf Englisch im dunklen Modus.

`dist/tagcheck-test-2.0.0-m27f-debug.apk` aktualisiert „TagCheck Test“ (`info.tagcheck.app.test`) von Code 19 auf 20 mit identischem Debug-Zertifikat. SHA-256 `81DC5507E14B3E9B6A3D2141C028C8A5303BC26125145749B54C73B9B0159B22`. M2.7e installiert lassen und „Aktualisieren“ wählen. Keine Änderung der produktiven Versionsnummern oder der Release-Signatur.

Vor M2.8 auf Android die Datenübernahme und die vier Einzelbilder im Flugmodus prüfen. Alle zwölf Nachrichten, vier Plattformgruppen und den Betrag mit dem Original vergleichen. Die Layoutwahl, eine erneute Auswahl, überlappende Aufnahmen, neue Freigaben, beide Farbschemata und längere Chats testen. Chronologie, Erkennung bei schwachem Kontrast und Wortlaut von Zahlungen und Links manuell kontrollieren. Für die reguläre App stehen die Übernahme der Bildfunktion, Datenschutz-, Lizenz- und Store-Prüfung sowie die gesonderte Release-Freigabe aus.

## M2.7g – Automatische Nachrichten, Zahlungsweise und Chat-Beta · 19.12.2026

### Befund aus dem Praxistest

Die drei Ergebnisbilder zeigen erneut Leisten und ein Eingabefeld als Beiträge. Der Wortlaut der Ergebnisansicht stimmt mit der lokalen Test-APK M2.7e (Code 19) überein und weicht von M2.7f (Code 20) ab. Die installierte Version lässt sich aus den Bildern allein nicht feststellen.

Auf einem Ausschnitt ist von der Systemkarte nur noch die Datumszeile zu sehen. Die OCR hat den Trennpunkt als „+»“ gelesen. M2.7e benötigte die benachbarte Karte und unterstützte dort nur ein Trennzeichen. M2.7f erkannte auch diese Zeichenfolge in einer vollständigen, rechts platzierten Zeile. Bei abweichender Lage oder getrennten Textstücken blieb ein vermeintlicher Beitrag zwischen Zahlungsangebot und Antwort. Dadurch konnte der Bezug der kurzen Antwort verloren gehen.

Die Test-App erkennt jetzt das vollständige Muster aus Datum und „Automatische Nachricht“ auch ohne sichtbare Karte. Bis zu drei räumlich benachbarte Stücke können in derselben Zeile oder nach einem Umbruch zusammengehören. Die Erkennung endet an einer Chatblase. Zusätze wie ein Link verhindern den vollständigen Treffer. Erkannte Metadaten bleiben aufklappbar und korrigierbar. Der Import verwendet keine pauschale Sperrliste für Wörter aus Nachrichten.

### Ergebnis und Kennzeichnung

- Ein hinreichend belegter offener Zahlungsweg erhält in der Ansicht und im freiwillig geteilten Kurztext den Titel „Zahlungsweise klären“ bzw. „Clarify payment“. Die Stufe bleibt neutral. Die Ansicht empfiehlt, Käuferschutz oder Barzahlung bei Abholung zu klären. Ein fehlender Hinweis auf die Zahlungsart oder fehlendes PayPal allein genügt dafür nicht.
- Im Testfall erklärt der Vorschlag der Kauffunktion die kurze Antwort zur fehlenden Einrichtung. Abgelehnt wurde laut Plattform ein Preisvorschlag. Die Absage an die Überweisung stammt vom Käufer. Eine ausschließliche Bankforderung des Gegenübers ist nicht belegt.
- Eine spätere eindeutige Zusage in einer eigenen Textzeile kann die offene Frage klären. Beim Bildimport muss sie vom Gegenüber stammen und sicher zugeordnet sein. Die Erkennung deckt nur bestimmte Formulierungen ab. Bereits erkannte Warnsignale wie eine ausschließliche Bankforderung oder ein Phishing-Link bleiben vorrangig. Anzeigenbewertung und Risikostufen bleiben unverändert.
- „Chat prüfen · Beta“ steht am Einstieg und im Chat der App sowie im Popup der Erweiterung. Die Screenshot-Erkennung ist weiterhin nur in der Android-Test-App verfügbar. Dort stehen „Screenshot-Erkennung · Beta“ und ein einmaliger Hinweis zu Lesefehlern, falschen Absendern und fehlenden Nachrichten. Beide Sprachen und Farbschemata verwenden dieselbe Messenger-Ansicht. Die Kennzeichnung erst nach ausreichender Erprobung auf unterschiedlichen Geräten und Chatlayouts entfernen.

### Lokale Prüfung und nächste Schritte

Die Windows-OCR lieferte auf den vier Originalbildern 127 Textzeilen. Mit der Java-Geometrie und den geprüften Webdateien blieben zwölf Beiträge in Reihenfolge, je sechs pro Seite, vier Plattformgruppen und ein zu prüfender Betrag. Keine unklare Rolle. Mit und ohne Bestätigung der rechten Seite erschien „Zahlungsweise klären“. Auf der langen Aufnahme blieben acht Beiträge. Die Tests im Repository verwenden synthetische Daten.

Der gemeinsame Build und der isolierte Android-Debug-Build waren erfolgreich. Im ersten schnellen Lauf schlug eine Prüfung des Minutenlimits der lokalen Tester-Anmeldung fehl. Der vollständige Wiederholungslauf bestand ohne Änderung am Backend mit 47 Suiten und 2.919 Einzelprüfungen, keine übersprungen. Hinzu kommen 132/132 im Chrome-Gesamttest, 101/101 in der Testansicht mit simulierter Android-Brücke, 46/46 zur Bildplanung, 18/18 Bildtests und 62/62 APK-Prüfungen. Die 58 Webdateien und fünf Java-Quellen stimmen mit der isolierten Testkopie überein. Sichtkontrolle von App, Bildvorschau und Popup auf Deutsch und Englisch, hell und dunkel.

`dist/tagcheck-test-2.0.0-m27g-debug.apk` aktualisiert „TagCheck Test“ (`info.tagcheck.app.test`, 2.0.0) von Code 20 auf 21. Die Codes 19, 20 und 21 tragen dasselbe geprüfte Debug-Zertifikat. SHA-256 `47B1057835F91622F60C269FB643E29B654A950E6AA6084AC2C6E344B478D47D`. Auf dem Smartphone „Aktualisieren“ wählen, nicht deinstallieren. Datenerhalt und die vier Bilder im Flugmodus erneut prüfen. Insbesondere Absender, Beträge, Links und abgetrennte Systemzeilen mit dem Original vergleichen. Die lokale Prüfung ersetzt keinen Test der gebündelten Tesseract-Erkennung auf Android. Keine Installation oder Veröffentlichung durchgeführt.

## M2.7h – Paketvergleich und lokale Diagnose der Chatprüfung · 19.12.2026

### Was die Screenshots belegen

Die zuletzt gebaute M2.7g-Test-APK von 17:19 Uhr enthält Code 21, den gemeinsamen Chatkern, die aktuelle Testansicht und die deutschen und englischen Texte aus dem Entwicklungsstand. Die sichtbare Oberfläche von 17:32 Uhr weicht davon ab. „21 Absender unklar“ zählt Beiträge. Unterhalb der ersten 200 Pixel sind die Vorschauen von 16:30, 17:10 und 17:32 Uhr pixelgleich. Auch das Ergebnis von 17:32 Uhr stimmt dort mit dem von 17:10 Uhr überein. Das allgemeine Beta-Schild im Testkopf unterscheidet die Builds nicht.

Für den Vergleich wurden die Webdateien direkt aus den vier lokalen APKs geladen. Die vier freigegebenen Originalbilder lieferten mit deutscher Windows-OCR 127 Zeilen. Die Java-Geometrie ordnete Blasen und Karten zu. Chrome übernahm diese Daten über eine simulierte Android-Brücke. In allen vier Durchläufen blieben die vier entscheidenden Aussagen erhalten. Ohne manuelle Korrektur und ohne Bestätigung der eigenen Seite ergab sich folgender Vergleich.

| Test-Code | Sichtbare Beiträge | Davon automatische Datumszeilen | Zahlungshinweis | Sichtbarer Titel |
| --- | ---: | ---: | --- | --- |
| 19 | 38 | 1 | fehlt | Keine typischen Warnsignale erkannt |
| 20 | 12 | 0 | im Detail | Keine eindeutigen Warnsignale erkannt |
| 21 und 22 | 12 | 0 | im Detail und Titel | Zahlungsweise klären |

Nur Code 19 reproduzierte in diesem Vergleich den alten Wortlaut und die falsche Systemzeile zusammen. Diese Fassung kannte den Klärungshinweis noch nicht. Die abgetrennte Datumszeile mit „+»“ verfehlte den damaligen Abgleich mit der benachbarten Karte. Seit M2.7g werden auch verschobene und geteilte Zeilen räumlich zusammengeführt. Fünf Varianten einschließlich Umbruch blieben bei Code 21 und 22 aus den persönlichen Beiträgen heraus. Die Antwort zur fehlenden Einrichtung blieb erhalten. Es gibt keinen Beleg für einen veralteten lokalen Build oder eine fehlerhafte Ausblendung durch die neutrale Stufe in Code 21. Der installierte Paketstand und die Ursache für den abweichenden Stand auf dem Smartphone sind ungeklärt.

### Übergaben und Diagnose

- Android liest das Bild mit Tesseract und liefert Position, Blasen- und Kartenmerkmale sowie Unsicherheit bei Zeilenkonfidenz unter 70. Die Test-App fasst Nachrichten zusammen und prüft Überschneidungen an Bildgrenzen. Metadaten und ausgeblendete Beiträge entfallen vor der Analyse. Unklare Absender bleiben prüfbar. Ausgelassene eigene Beiträge markieren eine Grenze im Text.
- Der Rollenbezug verbindet den Vorschlag der Kauffunktion mit der direkten Antwort der Gegenseite, auch über Bildgrenzen. Bei absichtlich als unsicher markierter Antwort entfiel der Bezug im Gegenversuch und damit der Hinweis. Der Titel lautete dann „Keine eindeutigen Warnsignale erkannt“. Diese Simulation belegt keinen solchen Lesefehler auf Android. Die Preisablehnung und die Absage des Käufers an eine Überweisung begründen keine zusätzliche Warnung. Keine Änderungen an OCR, Zuordnung oder Risikoregeln.
- Nur die Test-App zeigt unter „Chat prüfen · Beta“ die aufklappbare „Lokale Diagnose“. „App“ kommt aus der nativen Paketinformation, „Web“ aus der geladenen Testoberfläche. Ein Strich steht für eine fehlende Paketangabe. Der Test-Build vergleicht vor dem Verpacken die generierten Chatdateien und Sprachen mit ihren Quellen.
- Die Diagnose enthält nur Zähler und Ja/Nein-Angaben. System- und Metadatenblöcke schließen Zeiten und Leisten ein. Nach der Bildanalyse zeigt sie den Antwortbezug und den Hinweis aus dem bereits berechneten Ergebnis der gemeinsamen Ansicht. Beim Öffnen prüft sie separat den angezeigten Detailtext und seine Höhe. Kein zweiter Scan, keine Chattexte in der Diagnose, keine Speicherung und kein Versand. Eine neue Prüfung setzt die Werte zurück.

### Prüfung und Geräteversuch

`tests/node/chatbilder.cjs` und die regulären Szenarien in `tests/chrome/chatbilder.cjs` verwenden vorbereitete Zeilen. Mit `TAGCHECK_TEST_WWW` auf dem entpackten Verzeichnis `assets/public` reicht `node tests/android/chatbilder.cjs` zusätzlich zwei künstliche PNGs über Windows-OCR und Java-Geometrie bis in die verpackte Oberfläche weiter. Geprüft werden unter anderem vier Rollen in Reihenfolge, die isolierte Systemzeile, die neutrale Stufe, sichtbarer Titel und Detailtext sowie ein absichtlich ausgeblendeter Hinweis. Der Popup-Test prüft die gemeinsame Ansicht unabhängig vom Bildimport. Die Originalbilder und Gesprächsinhalte bleiben außerhalb des Projekts.

Gemeinsamer Build und isolierter Debug-Build erfolgreich. 47/47 schnelle Suiten mit 2.932 Einzelprüfungen, 133/133 im Chrome-Gesamttest, 46/46 zur Bildplanung, 19/19 Bildtests, 111/111 in der Testoberfläche einschließlich lokaler Linkprüfung und Datenschutz sowie 64/64 APK-Prüfungen. Keine übersprungenen Tests in diesen Läufen. Die 58 Webdateien und fünf Java-Quellen stimmen mit der isolierten Testkopie überein. Sichtkontrolle der Diagnose in Deutsch und Englisch, hell und dunkel. Die reguläre App enthält weder die Diagnose noch den Screenshot-Import.

`dist/tagcheck-test-2.0.0-m27h-debug.apk` aktualisiert „TagCheck Test“ (`info.tagcheck.app.test`, 2.0.0) von Code 21 auf 22 mit demselben Debug-Zertifikat. SHA-256 `7BCDA38D255A9606C642A900ADA8E3F020729E5B86BB79B0EFD7A3020657B07E`.

Kein autorisiertes Gerät verfügbar. Installation, Datenerhalt, Android-Bildauswahl, Tesseract samt Konfidenzen, native Übergabe und WebView sind praktisch offen. Auf dem Smartphone „Aktualisieren“ wählen, vorhandene Testdaten prüfen und „App 22 · Web 22“ kontrollieren. Die vier Originale im Flugmodus in derselben Reihenfolge importieren. Nach der Analyse die Diagnose erneut öffnen. Erwartet werden zwölf persönliche Nachrichten, je sechs pro Seite, und dreimal „Ja“ bei Antwortbezug, Berechnung und Sichtbarkeit. Bei Abweichungen reichen zunächst die Diagnosewerte ohne Chatinhalt.

## M2.7i – Android-Paket und geladene Chatoberfläche unterscheiden · 19.12.2026

### Befund zu Code 22

Die Datei `dist/tagcheck-test-2.0.0-m27h-debug.apk` wurde am 19.12.2026 um 17:42:19 Uhr gebaut und um 17:47:50 Uhr nach `dist` kopiert. Sie hat 36.683.595 Byte und den oben dokumentierten SHA-256-Wert. Paket `info.tagcheck.app.test`, versionName 2.0.0, versionCode 22 und Debug-Signatur wurden erneut geprüft. SHA-256 des Signaturzertifikats für 22 und 23 ist `d04ccbe67934158f5d394dfca068f0aeeda30cf6951727eb5d21104de518d6e3`.

`build.mjs` verteilt den gemeinsamen Kern und die Sprachdateien nach `app/www`. `tools/test-app.mjs` erstellt eine neue temporäre Gradle-Kopie, ergänzt dort die Testfunktionen und schreibt die Webdateien nach `app/src/main/assets/public` im Android-Projekt. Die regulären Android-Assets dienen nur als Quelle für die Pluginliste und zwei Cordova-Dateien. Der Debug-Build verpackt die Dateien unter `assets/public`. In der alten temporären Kopie waren beim späteren Vergleich nur noch 51 Dateien vorhanden. Alle 58 Dateien im fertigen APK stimmten bytegenau mit einer frisch erzeugten Vergleichskopie aus `7c1e933` überein. Kein Hinweis auf fehlende oder überschriebene Webdateien im APK.

`index.html` enthält die Beta-Kennzeichnung und lädt `chatbilder.js` vor `app.js`. Die dynamisch erzeugte Diagnose stand in der entpackten Oberfläche bei simulierter Paketinformation bereits vor der Bildauswahl. Auf dem Smartphone-Screenshot von 17:51 Uhr fehlen zugleich die Diagnose, beide fachbezogenen Beta-Kennzeichnungen und der Lesehinweis. Die Ansicht entspricht einer früheren Oberfläche. Aus dem Screenshot lässt sich weder der installierte Code noch ein Cache- oder Installationsfehler beweisen. Die Versionsanzeige in 22 hing selbst vom geladenen Chat-Skript ab. Sie konnte fehlende oder gemischte Komponenten nicht melden.

### Separate Testfassung

- Das native Test-Plugin bindet `teststand.js` direkt aus den APK-Assets über Capacitor ein. Zusätzlich lädt das Test-HTML dasselbe Skript als Rückfall. Die Anzeige wird nur einmal eingerichtet. Sie erscheint auch in einer älteren Chatansicht ohne Diagnosefeld, wenn die native Einbindung funktioniert.
- „App“ stammt aus `App.getInfo().build` des Android-Paketmanagers. „Web“ stammt aus dem ausgeführten Startskript. HTML und Chat-Skript tragen zusätzlich eigene Kennungen aus demselben Test-Build. Fehlende Angaben erscheinen als „?“. Abweichende Werte erzeugen eine ausdrückliche Warnung. Die aufklappbare Diagnose meldet ihre Initialisierung separat.
- Startpfad, Skripte, Stile und Sprachdateien erhalten die Testkennung als URL-Parameter. Der lokale Ursprung und die Testdatenbank bleiben gleich. Kein Leeren von Cache, Verlauf oder Einstellungen. Die Änderungen betreffen nur die Testfassung. OCR, Sprecherzuordnung und Bewertung bleiben unverändert.

### Nachweise und nächster Geräteversuch

Zwei isolierte Offline-Debug-Builds lieferten dieselbe Datei `dist/tagcheck-test-2.0.0-m27i-debug.apk`, 36.685.471 Byte, Code 23, SHA-256 `CB66952F2285254EAC156F3013C106CB11FA5B514119BB65AB2E7F70C1F7E4D8`. Alle 59 Webdateien stimmten mit den Build-Assets überein. 102/102 APK-Prüfungen einschließlich Berechtigungen und Signatur, 47/47 schnelle Suiten mit 2.936 Einzelprüfungen, 46/46 Bildplanprüfungen, 19/19 Bildtests und 119/119 Prüfungen der Testoberfläche. Keine Überspringungen in den Läufen. Der separate Erweiterungs-Gesamttest war für diese Änderung der Test-App nicht erforderlich.

Mit `TAGCHECK_TEST_WWW` auf dem entpackten Webordner aus 23 und `TAGCHECK_TEST_ALT` auf dem aus 22 prüft `node tests/android/chatbilder.cjs` auch den Wechsel unter demselben Ursprung. Die simulierte Brücke deckt abweichende und fehlende Paketangaben, die ältere Oberfläche, den Erhalt von Einstellungen und Verlauf sowie den Einstieg vor der ersten Bildwahl ab. Sichtprüfung auf Deutsch und Englisch, hell und dunkel. Bei den vier Originalbildern ergab Windows-OCR mit Java-Geometrie und den Webdateien aus 23 zwölf Beiträge, keine persönliche Systemzeile und „Zahlungsweise klären“.

Kein autorisiertes Android-Gerät erreichbar. Vor dem Update möglichst den bisherigen Code und danach den neuen Code am bereits autorisierten Rechner in PowerShell im SDK-Ordner `platform-tools` prüfen. `.\adb.exe shell dumpsys package info.tagcheck.app.test | Select-String 'versionCode=|lastUpdateTime='` liest nur Paketinformationen. „TagCheck Test“ aktualisieren, vorhandene Testdaten kontrollieren und den Chat direkt öffnen. Erwartet werden „App 23 · Web 23“ und „Lokale Diagnose aktiv“. Android-Installation, native Skripteinbindung, WebView, tatsächlicher Datenerhalt und Tesseract bleiben praktisch zu bestätigen.

## M2.8 – Lokaler Release-Kandidat 2.0.0 · unveröffentlicht

### Freigabeumfang

Die Berichte vom Smartphone (21 unklare Beiträge, fehlende Versionsdiagnose und
unzuverlässiger Zahlungshinweis) reichen für eine Freigabe der Chatprüfung nicht aus.
Die letzte vorhandene Test-APK ist `info.tagcheck.app.test`, 2.0.0, Code 23.
Die Paketprüfung bestätigt die Diagnose im Paket. Ohne autorisiertes ADB-Gerät
bleiben die installierte Version und die Ursache der Abweichung unbestätigt.

App und Erweiterung zeigen „Chat prüfen · In Arbeit“ bzw. „Check chat · In development“
als deaktivierten Knopf. Die Pakete enthalten weder Chatlogik noch Screenshot-Import.
Nur `tools/test-app.mjs` bindet die Chatmodule und den Import in die isolierte Test-App
ein. Beta steht dort nur bei diesen Funktionen. Die OCR-Regeln bleiben unverändert.
Android prüft einzeln geteilte Anzeigenlinks weiterhin direkt. Bei Text mit Anzeigenlink
wird die bereinigte Adresse zur Bestätigung angezeigt. Andere Links werden lokal geprüft.
Reiner Nachrichtentext startet keine Prüfung.

### Lokal bauen und prüfen

In einer eigenen PowerShell für den lokalen Kandidaten `$env:TAGCHECK_RC = '1'` setzen.
`node build.mjs`, `node tests/alle.mjs`, `node tests/chrome.mjs` und mit vorhandenem
Firefox `node tests/firefox.cjs` verwenden. Der Browser-Build arbeitet in
`dist/rc-build/`. `node release-app.mjs` verwendet dieselbe lokale Signatur und
getrennte Gradle-Ausgaben. Es legt die vier Dateien einmalig in
`dist/rc-2.0.0/` ab. Der Modus sperrt Veröffentlichung und Probeschlüssel.
Vorhandene Kandidaten aufbewahren. Für das spätere Release den regulären Ablauf
außerhalb dieser Sitzung verwenden.

### Nachweise am lokalen Kandidaten

- Android-Paket und Bundle enthalten `info.tagcheck.app`, Version 2.0.0, Code 14.
  Die APK und alle 495 Nutzdateien des AAB wurden mit demselben Zertifikat wie 1.7.1
  verifiziert. Die JDK-Hinweise zum selbstsignierten Zertifikat, zum fehlenden
  Zeitstempel und zur Manifestreihenfolge beim Lesen als Stream treten auch bei
  1.7.1 auf. Die Signaturprüfung mit JarFile und jarsigner war erfolgreich.
- Je 51 Webdateien stimmen mit dem App-Build überein. Beide ZIPs enthalten je
  59 Dateien aus dem Store-Build. Weder Chatmodule noch Testdiagnose wurden verpackt.
  Keine neuen Berechtigungen. Die Firefox-Kennung bleibt `tagcheck@schmutzskuz`.
  Das Chrome-ZIP enthält wie zuvor keinen eigenen Schlüssel. Für Chrome und Edge
  den bestehenden Chrome-Web-Store-Eintrag `bndojpogdagfkjfcdjjapgdmgllpmllm` verwenden.
- Nur die in STORE.md und PLAYSTORE.md genannten Aufnahmen einreichen. Die älteren
  Chat-Entwürfe bleiben ungenutzt. Die Ankündigung und die Produktaufnahmen zeigen
  den freigegebenen Umfang. Die Bildprüfung der Test-App bleibt eine Simulation.

### Reihenfolge bis zur Veröffentlichung

1. Höchsten verwendeten Code in der Play Console einschließlich aller Testkanäle
   abgleichen. Lokal ist 1.7.1 mit Code 13 belegt. Code 14 ist vorläufig.
   Bei Konflikt über `app/version.json` erhöhen und erneut bauen und prüfen.
   Den regulären Kandidaten auf einem autorisierten Gerät testen.
2. Erst zur Freigabe Datum im Changelog setzen. Website-Cache, Neuigkeiten,
   Downloadlinks, Store-Datenschutz und beide Sprachen kontrollieren. Regulär bauen,
   Tests und Signaturen erneut prüfen, lokal committen. Noch kein Push.
3. **Separate Datenbankfreigabe abwarten.** Sicherung und Wiederherstellung prüfen.
   Vor Freischaltung von Feedback und vor dem Backend-Deployment einmal
   `backend/migrations/1.12.0-ideen.sql` ausführen. Die additive Migration legt
   `general_feedback` getrennt von Bewertungsrückmeldungen an. Spalten und Indizes
   prüfen, auch bei bereits vorhandener Tabelle. `IF NOT EXISTS` repariert kein
   abweichendes Schema. Erforderlich sind u. a. der eindeutige Index auf
   `daily_slot` und der Zeitindex auf `created_utc`. Bei Abweichung stoppen.
4. Erst mit Veröffentlichungsfreigabe GitHub-Release `app-v2.0.0` mit der
   signierten APK als Latest erstellen. Download und Prüfsumme kontrollieren.
5. Erst nach erfolgreichem GitHub-Release und ausdrücklicher Push-Freigabe
   `main` pushen. Plesk stellt Backend und Website bereit. Health 1.12.0,
   Feedback-Tabelle, Datenschutzseiten und Downloadziele prüfen.
6. Mit jeweiliger Freigabe passendes AAB bei Google Play und ZIPs für Chrome/Edge
   und Firefox gemäß Store-Ablauf einreichen. Testzugang und Store-Link erst
   bei tatsächlicher Verfügbarkeit umstellen.

## M2.8a – Android und Teilen · unveröffentlicht

### Befund und Korrektur

Der Projektinhaber bestätigte auf dem Smartphone App 23 / Web 23, vier Originalbilder,
zwölf Nachrichten, keine unklaren Absender oder unsicheren Texte und „Zahlungsweise
klären“. Diese Beobachtung korrigiert die frühere Einschätzung zur Erkennung.
Sie ist keine Freigabe für die neue Version. Die OCR-Regeln bleiben unverändert.

Der native Teilen-Empfänger fügt Betreff und Nachricht zusammen. Die frühere
Chatfassung verlangte für den direkten Abruf eine alleinstehende URL. Bereits ein
Begleittext führte zur Chatansicht. Der tatsächliche Intent vom Gerät lag nicht vor.
Jetzt erhält die Anzeigenprüfung bei einem eindeutigen Anzeigenlink nur den
validierten HTTPS-Pfad ohne Betreff, Parameter oder Fragment. Mehrere verschiedene
Ziele bleiben in der lokalen Linkprüfung. Reiner Text startet keine Chatprüfung.
Eine alleinstehende Nummer erfordert die Bestätigung des Nutzers.

ACTION_SEND übernimmt Text oder ersatzweise einen einzelnen Clip ohne Öffnen von
Dateien. ACTION_VIEW ist auf Anzeigenpfade beschränkt. Der Start-Intent wird einmal
verbraucht. Bei laufender App liefert Capacitor das Ereignis an denselben Verteiler.
Beim ersten Start wartet die Prüfung bis nach der Einführung. Chat und Bildimport
erfordern die bewusste Auswahl des Chatmenüs. In der Test-App müssen auch von außen
geteilte Bilder bestätigt werden. Der Release-Kandidat nutzt die Systembildauswahl
im Chat. „Beta“ steht nur an den drei Chat-Einstiegen in beiden Sprachen.

### Lokale Pakete und Prüfung

- `node build.mjs --android` aktualisiert nur die App. Für die isolierte Test-App
  den in M2.7a beschriebenen Debug-Ablauf mit dem bisherigen Android-Benutzer verwenden.
  `dist/tagcheck-test-2.0.0-m28a-debug.apk` hat die Kennung `info.tagcheck.app.test`,
  Code 24 und dasselbe Zertifikat wie 23. Nur diese Variante enthält die lokale
  Diagnose. Prüfung mit `tests/android/test-apk.ps1` und dem Webtest `--chatbilder`.
- `node release-app.mjs --android-chat-rc` verwendet die vorhandenen, per SHA-256
  geprüften lokalen OCR-Dateien aus `TAGCHECK_OCR` und die reguläre Signatur.
  Getrennte Gradle-Ausgabe, keine Browser-Pakete, kein Upload, kein Überschreiben.
  Ein regulärer Build ohne diesen Schalter enthält die Chat-Beta nicht.
- Die APK und das AAB unter `dist/rc-2.0.0-android-chat/` haben die Paketkennung
  `info.tagcheck.app`, Version 2.0.0 und Code 14. Der Projektinhaber bestätigte,
  dass 14 bei Google Play frei ist. Signatur wie 1.7.1, unveränderte Berechtigungen.
  Alle 520 AAB-Nutzdateien verifiziert. Die JDK-Warnungen entsprechen M2.8.
  Je 64 Assets einschließlich der Sprachmodelle und der Capacitor-Brücke geprüft.
  Die acht 64-Bit-Bibliotheken unterstützen die 16-KiB-Ausrichtung.
- SHA-256 der Chat-APK `3e358d059c4c74c5891be04afafaf41531eab51cc66a57c7977d64cf28b74315`
- SHA-256 des Chat-AAB `df1466a96adc314ca9ed373b87618fa513792029a141278830988b97732b51f0`
- Prüfläufe mit `node tests/alle.mjs --ohne-build` und vorhandenen Browserpaketen,
  `node tests/android/intent.cjs`, `node tests/android/chatbilder.cjs` sowie
  `node tests/chrome/app.cjs --android-chat-rc` mit `TAGCHECK_TEST_WWW` auf dem
  entpackten Webordner. Die Brücke, der Versionswechsel und die Bilddaten sind
  dabei simuliert. Kein Android-Gerät war per ADB erreichbar.

### Freigabe vor dem Play-Upload

1. Test 24 über 23 installieren. Daten, App 24 / Web 24, Teilen bei Kaltstart
   und laufender App sowie die vier Originalbilder samt Zahlungsergebnis prüfen.
   Auch „Zur Anzeige“, manuelle Eingabe, Bildauswahl, Abbruch und lokale
   Linkprüfung kontrollieren. Die reguläre APK separat als Update von 1.7.1
   auf einem passenden Gerät prüfen. Kein automatischer Installationsversuch.
2. Chat-Beta und ausgewähltes AAB müssen ausdrücklich freigegeben werden.
   Ohne Chatfreigabe gilt das unveränderte Paket unter `dist/rc-2.0.0/`.
   Es bietet bei einem eingebetteten Link noch die Bestätigung vor dem Abruf an.
   Beide Varianten haben Code 14. Nur die gewählte Variante hochladen.
3. **Blocker für beide Varianten** – der öffentliche Health-Endpunkt meldet am
   19.12.2026 noch 1.11.0. Die produktive Tabelle wurde nicht geprüft.
   Erst nach getrennter Datenbankfreigabe sichern, `backend/migrations/1.12.0-ideen.sql`
   ausführen und die Indizes wie unter M2.8 prüfen. Backend 1.12.0 und die
   Feedback-Funktion müssen vor der Auslieferung bereitstehen.
4. Bei Chatfreigabe vor Auslieferung die derzeitige Aussage „Chatprüfung ist
   deaktiviert“ in den Datenschutztexten DE/EN ersetzen. Die lokale Bildauswahl,
   Verarbeitung und Löschung sowie die freiwillige Ergebnisweitergabe erläutern.
   Keine Bild- oder Chatübertragung durch den Scan. Store-Angaben abgleichen.
   Die Homepage und die Browser-Erweiterungen bleiben in dieser Phase unverändert.
5. Veröffentlichungen weiterhin nur gemäß M2.8 nach Einzelfreigabe. Die freigegebene
   APK muss zum AAB passen. Der gewöhnliche Release-Befehl baut die Fassung ohne Chat.
   Den ausgewählten Paketstand vor jeder Weitergabe anhand der Prüfsummen abgleichen.
   Kein automatischer Upload. Die Browser-Stores folgen separat.

### Datenschutztexte bei Freigabe der Android-Beta

Die folgenden Absätze sind für die Datenschutzseiten vorbereitet. Nur für die
gewählte Variante übernehmen. Vor dem Rollout die App-Angaben in der Play Console
und die veröffentlichten Texte auf Übereinstimmung prüfen.

**Deutsch**

Die Linkprüfung untersucht Adressen lokal, ohne sie zu öffnen. Teilst du eine
eindeutig erkennbare Anzeige mit TagCheck, ruft die App die Anzeige bei Kleinanzeigen
ab. Dabei übernimmt sie weder den Begleittext noch die Trackingparameter des Links.

In der Chatprüfung verarbeitet TagCheck eingegebene Texte und ausgewählte Screenshots
auf deinem Gerät. Die App sendet diese Inhalte nicht an einen Server und legt keinen
Chatverlauf an. Beim Verlassen der Chatprüfung verwirft sie die Vorschau. Die
Originalbilder bleiben an ihrem bisherigen Speicherort. Wenn du das Ergebnis teilst,
bestimmst du das Ziel. Die Kurzfassung enthält keine Originalnachrichten oder Bilder.

**English**

The link checker examines addresses locally without opening them. If you share
a clearly identifiable listing with TagCheck, the app requests the listing from
Kleinanzeigen without including the surrounding text or tracking parameters.

The chat checker processes pasted messages and selected screenshots on your device.
TagCheck does not send this content to a server or keep a chat history. Leaving
the chat checker clears the preview. Your original images stay where you saved
them. If you share the result, you choose the destination. The summary contains
no original messages or images.

### Google-Play-Versionshinweise

**Stand 19.12.2026 nach dem Gerätetest.** Der Projektinhaber bestätigt
Anzeigenprüfung, Android-Teilen, Chat, Screenshot-Erkennung, Zahlungshinweis,
Kennzeichnung und Design. Für Google Play ist der signierte Chat-Kandidat
mit Code 14 ausgewählt. [Store-Texte und Freigabe](GOOGLE-PLAY-2.0.md)
sowie `dist/google-play-2.0.0/versionshinweise.txt` verwenden. Die Datenschutzseiten
sind lokal angepasst. Der produktive Stand und die Migration stehen noch aus.
Browser-Erweiterungen folgen separat.

Die folgenden Hinweise bleiben ausschließlich als Rückfall für die Variante ohne Chat erhalten.

```text
<de-DE>
TagCheck 2.0 hat ein neues Logo und ein vollständig überarbeitetes Design. Teile dein Prüfergebnis oder merke dir auf Wunsch bis zu 50 Anzeigen für 30 Tage auf deinem Gerät.
Bewerte die Einschätzung direkt unter dem Score und schicke uns Vorschläge über „Feedback & Ideen“.
TagCheck erkennt mehr Schreibweisen für PayPal-Zahlungen ohne Käuferschutz. Wir haben die englischen Texte verbessert und Fehler behoben.
</de-DE>

<en-US>
TagCheck 2.0 has a new logo and a redesigned interface. Share your results or choose to keep up to 50 listings on your device for 30 days.
Rate the assessment below the score and send suggestions through “Feedback & ideas”.
TagCheck recognises more ways of asking for PayPal payments without buyer protection. We also improved the English translations and fixed bugs.
</en-US>
```

## Optionale Erweiterungen

Optional bleiben ein Bewertungslink im Popup und in den Einstellungen, genauere Fotoerkennung einschließlich bearbeiteter Bilder und Treffersicherheit, weitere Plattformen sowie zusätzliche Finanzierungsmöglichkeiten.
