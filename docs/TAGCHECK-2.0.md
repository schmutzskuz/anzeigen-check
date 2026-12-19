# TagCheck 2.0 – Entwicklungsplan

## M2.1 – Chat-Betrugsscan · abgeschlossen

Die App und das Popup verwenden `core/chatpruefung.js` und `core/chatansicht.js`. Der Nutzer startet die Prüfung im Textfeld. Sie läuft ohne Netz, Speicherung, Telemetrie, Hintergrundzugriff oder Einfluss auf den Anzeigen-Score. Die bestehende Linkprüfung liefert die Einordnung der Adressen. Es gibt keine Auflösung von Kurzlinks und keine Prüfung eines tatsächlichen Kontostands.

Die Regeln suchen nach typischen Aufforderungen und Kombinationen innerhalb einer Aussage oder zweier benachbarter Aussagen. Wiederholungen zählen einmal. Ein einzelner Hinweis führt zu Vorsicht. Besonders kritische Muster wie die Abfrage von Kartendaten oder mindestens zwei unterschiedliche Hinweise ergeben ein hohes Risiko. Die Anzeige nennt konkrete Gründe und Handlungsmöglichkeiten. Auch ein unauffälliges Ergebnis garantiert keine Sicherheit. Zitate, Verneinungen, andere Sprachen und neuartige Maschen können falsch eingeordnet werden.

Android übernimmt ausdrücklich geteilten Text. Ein einzelner eindeutiger Anzeigenlink führt zur bisherigen Anzeigenprüfung, eine einzelne andere Adresse zur lokalen Linkansicht. Bei Text mit Adressen oder einer möglichen Anzeigennummer wird die Auswahl angeboten. Nur die ausdrücklich gewählte Online-Prüfung einer Anzeige darf in diesem Fall einen Anzeigenabruf auslösen. Im Popup bleibt die Eingabe manuell. Nach der Prüfung, beim Verlassen der Chatansicht oder beim Zuklappen des Popup-Bereichs wird das Eingabefeld geleert.

Vor dem Release die native Übergabe auf Android bei Kaltstart, laufender App und nach der Einführung mit langen synthetischen Nachrichten testen. Auch die Hinweise in Datenschutztexten, Hilfe und Store-Beschreibungen prüfen. Die automatisierten App-Tests simulieren die native Schnittstelle.

## M2.2 – Prüfergebnisse teilen · abgeschlossen

„Ergebnis teilen“ öffnet in der App über das vorhandene Capacitor-Plugin die Android-Auswahl für Klartext. TagCheck schließt sich selbst als Ziel aus. Das Öffnen des Dialogs bestätigt keinen Versand. „Ergebnis kopieren“ im Erweiterungs-Popup schreibt auf Wunsch in die Zwischenablage. Falls die Übergabe fehlschlägt, steht die Zusammenfassung im markierten Textfeld zum manuellen Kopieren bereit. Die automatische Anzeigenprüfung und das Panel bleiben unverändert.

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

## M2.4 – Freiwillige Unterstützung und englische Übersetzungen · lokal umgesetzt

TagCheck bleibt vollständig kostenlos. Die Idee monatlicher Erinnerungen wurde verworfen. Keine Pop-ups, automatischen Spendenaufrufe, Hinweise nach Prüfungen oder Warnungen, Animationen, Zeitsteuerung oder Tracking.

- Auf Android steht ein dezenter Textlink ganz unten auf der Startseite, unter den Hauptfunktionen und Hinweisen. Er öffnet Ko-fi beim Antippen über die vorhandene externe Linkübergabe.
- Die Erweiterung verwendet den bisherigen Link in der Fußzeile des Popups mit einem kurzen Hinweis. Er öffnet auf Wunsch einen neuen Tab. Das automatisch eingeblendete Panel bleibt in beiden Zuständen frei von Spendenhinweisen.
- Der bisherige Unterstützen-Link in den Einstellungen beider Plattformen bleibt erhalten. Pro Ansicht gibt es höchstens einen Link. Ausschließlich https://ko-fi.com/tagcheck verwenden, ohne Widgets, automatische Abrufe oder zusätzliche Berechtigungen.
- Die englische grüne Bewertung lautet „Looks normal“, die Aktion in der App „Open listing“. Auch Hilfetexte, geteilte Ergebnisse und Verlauf verwenden die passenden Bezeichnungen. Beispiele auf der Homepage erst in M2.6 anpassen.

## M2.5 – Gemeinsames neues App- und Erweiterungsdesign · Logo freigegeben

Die vollständige Neugestaltung erfolgt erst in M2.5. Bis dahin bleiben die bestehende Gestaltung, alle Bedienelemente, Logos und Icons erhalten. Die finale grafische Referenz wird separat bereitgestellt.

**Verbindliche Logo-Entscheidung des Projektinhabers**

- Modernes, minimalistisches Preisschild in leuchtendem Grün, farblich an das Kleinanzeigen-Grün angelehnt. Eigenständige Gestaltung ohne Übernahme des Kleinanzeigen-Logos.
- Diagonal ausgerichtetes Preisschild mit abgerundeten Ecken. Gut erkennbarer weißer Haken in einem anderen Winkel als die Ausrichtung des Schilds.
- Kurze schwarze, geschwungene Schnur durch die Öse. Schwarzer Schriftzug „TagCheck“ auf weißem Hintergrund.
- Keine Farbverläufe, Schatten, übermäßig dicken Umrandungen oder zusätzliches umgedrehtes L.

Die einheitliche Designsprache umfasst Android-App-Icon, adaptive Android-Icons, Browser-Erweiterungsicons, grüne, gelbe, rote und neutrale Statusvarianten, Homepage-Logo, Favicons, Store-Grafiken und Produktansichten. Beide Farbschemata, Kontraste, Touch-Bedienung und Tastaturbedienung berücksichtigen.

## M2.6 – Gemeinsame Versionierung und Homepage · geplant

Vor dem Release die neuen Regeln mit den bisherigen Vorgaben abstimmen und die Anpassung von `CLAUDE.md` ausdrücklich freigeben lassen. App und Erweiterung starten gemeinsam mit 2.0.0, danach 2.1.0, 2.2.0 usw. Die ersten beiden Stellen bleiben identisch. Nur bei Fehlerkorrekturen darf die dritte Stelle abweichen. Die Homepage zeigt eine automatisch abgeleitete gemeinsame „Version 2.0“, später „Version 2.1“ usw. Technische Versionsquellen, Android-versionCode und Updateprüfung bleiben erhalten.

Auf der bestehenden Clean-&-Premium-Homepage TagCheck 2.0.0 für begrenzte Zeit prominent ankündigen. Einen eigenen Bereich für die wichtigsten Neuerungen mit Vorstellung des Chat-Betrugsscans einplanen, das freigegebene Logo einbinden und deutsche und englische Veröffentlichungshinweise bereitstellen. Die automatische Aktualisierung durch `build.mjs` beibehalten und den tatsächlichen Google-Play-Teststatus korrekt kennzeichnen.

## M2.7 – Vollständige Qualitätssicherung und Android-Praxistests · geplant

Gemeinsamen Build, automatisierte Prüfungen einschließlich Chrome-Gesamttest und Praxistests auf den Zielplattformen durchführen. Besonders die Android-Übergabe in beide Richtungen, Abbruch des Teilen-Dialogs, gesperrte Zwischenablage, Datenschutz, beide Sprachen, Hell- und Dunkelmodus sowie die bisherigen Anzeigen-, Link- und Fotoprüfungen prüfen.

Den Verlauf auf einem Android-Gerät mit Neustart, Rückkehr aus dem Hintergrund, Ablauf der Speicherfrist, Offline-Ansicht und Löschdialogen prüfen. Vor Veröffentlichung Datenschutzangaben, Hilfetexte und Store-Beschreibungen abgleichen.

## M2.8 – Release 2.0.0 für alle Plattformen · geplant

Versionen und zweisprachige Neuerungen nach den abgestimmten Regeln pflegen. Die dokumentierte Reihenfolge mit signierter APK und AAB, GitHub-Release vor dem Push auf `main`, automatischer Bereitstellung und manuellen Store-Einreichungen beibehalten. Die Planung erteilt keine Veröffentlichungsfreigabe.

## Optionale Erweiterungen

Optional bleiben ein Bewertungslink im Popup und in den Einstellungen, genauere Fotoerkennung einschließlich bearbeiteter Bilder und Treffersicherheit, weitere Plattformen sowie zusätzliche Finanzierungsmöglichkeiten.
