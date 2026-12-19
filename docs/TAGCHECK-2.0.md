# TagCheck 2.0 – Entwicklungsplan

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
3. `node tools/playstore-grafiken.cjs` erzeugt die Vorstellungsgrafik (1024 × 500) und sieben Aufnahmen der App (1080 × 1920) in `docs/playstore/`. Die Testumgebung ersetzt die nativen Plugins und Serverantworten lokal. Titel und Fotos der Beispielseiten dürfen nicht in die Aufnahmen gelangen. Die bisherigen WebP-Ausgaben der Hilfeseite entstehen nur mit der separaten Option `--webseite` nach entsprechender Freigabe. Das Play-Symbol (512 × 512) entsteht in Schritt 1.
4. `node tools/store-grafiken.cjs` erzeugt die drei echten Panelansichten mit synthetischen Anzeigen und das Chat-Popup (je 1280 × 800) sowie das Werbebild (440 × 280) in `docs/store/`. Der Begleittext steht außerhalb der Oberfläche. Anschließend stellt das Werkzeug die aktuellen Aufnahmen beider Plattformen in `docs/design/tagcheck-2.0-vergleich.png` nebeneinander.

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

## M2.7 – Vollständige Qualitätssicherung und Android-Praxistests · geplant

**Verbindlich vor der Veröffentlichung** alle bis dahin neu eingegangenen und offenen Nutzermeldungen nach Freigabe untersuchen, einschließlich #61 (weiter offen) und #66 (reproduzierter Foto-Fehlalarm). Ursachen nachvollziehen und reproduzieren, kritische Fehler vor Veröffentlichung korrigieren und Regressionstests ergänzen. Ungeklärte Fälle dokumentieren. Geklärte Meldungen nur nach ausdrücklicher Freigabe abschließen. Falls bereits verfügbar, zusätzlich allgemeines Feedback separat auswerten. Vor dem Release auf Nachzügler prüfen. Keine Änderung der Fotoerkennung ohne belastbaren Nachweis gegen Fehlalarme und übersehene echte Kopien.

Gemeinsamen Build, automatisierte Prüfungen einschließlich Chrome-Gesamttest und Praxistests auf den Zielplattformen durchführen. Besonders die Android-Übergabe in beide Richtungen, Abbruch des Teilen-Dialogs, gesperrte Zwischenablage, Datenschutz, beide Sprachen, Hell- und Dunkelmodus sowie die bisherigen Anzeigen-, Link- und Fotoprüfungen prüfen.

Den Verlauf auf einem Android-Gerät mit Neustart, Rückkehr aus dem Hintergrund, Ablauf der Speicherfrist, Offline-Ansicht und Löschdialogen prüfen. Vor Veröffentlichung Datenschutzangaben, Hilfetexte und Store-Beschreibungen abgleichen.

## M2.8 – Release 2.0.0 für alle Plattformen · geplant

Versionen und zweisprachige Neuerungen nach den abgestimmten Regeln pflegen. Die dokumentierte Reihenfolge mit signierter APK und AAB, GitHub-Release vor dem Push auf `main`, automatischer Bereitstellung und manuellen Store-Einreichungen beibehalten. Die Planung erteilt keine Veröffentlichungsfreigabe.

### Google-Play-Versionshinweise · Entwurf in M2.8 abgleichen

```text
<de-DE>
Prüfe einzelne Chatnachrichten beim Kaufen und Verkaufen direkt auf deinem Gerät. TagCheck liest keine Chats mit.
Neues Logo und übersichtlichere Ergebnisse. Teile eine Kurzfassung oder aktiviere den freiwilligen lokalen Verlauf für bis zu 50 Anzeigen.
Bewerte die Einschätzung direkt unter dem Score. Unter „Feedback & Ideen“ kannst du Vorschläge senden. Auch die englischen Texte wurden verbessert.
</de-DE>

<en-US>
Check individual chat messages on your device when buying or selling. TagCheck never monitors your chats.
Explore the new logo and clearer results. Share a summary or turn on optional on-device history for up to 50 listings.
Rate the assessment just below the score. Send suggestions under “Feedback & ideas”. English wording has also been improved.
</en-US>
```

## Optionale Erweiterungen

Optional bleiben ein Bewertungslink im Popup und in den Einstellungen, genauere Fotoerkennung einschließlich bearbeiteter Bilder und Treffersicherheit, weitere Plattformen sowie zusätzliche Finanzierungsmöglichkeiten.
