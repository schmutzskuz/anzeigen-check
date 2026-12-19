# TagCheck 2.0 – Entwicklungsplan

## M2.1 – Chat-Betrugsscan · abgeschlossen

Die App und das Popup verwenden `core/chatpruefung.js` und `core/chatansicht.js`. Der Nutzer startet die Prüfung im Textfeld. Sie läuft ohne Netz, Speicherung, Telemetrie, Hintergrundzugriff oder Einfluss auf den Anzeigen-Score. Die bestehende Linkprüfung liefert die Einordnung der Adressen. Es gibt keine Auflösung von Kurzlinks und keine Prüfung eines tatsächlichen Kontostands.

Die Regeln suchen nach typischen Aufforderungen und Kombinationen innerhalb einer Aussage oder zweier benachbarter Aussagen. Wiederholungen zählen einmal. Ein einzelner Hinweis führt zu Vorsicht. Besonders kritische Muster wie die Abfrage von Kartendaten oder mindestens zwei unterschiedliche Hinweise ergeben ein hohes Risiko. Die Anzeige nennt konkrete Gründe und Handlungsmöglichkeiten. Auch ein unauffälliges Ergebnis garantiert keine Sicherheit. Zitate, Verneinungen, andere Sprachen und neuartige Maschen können falsch eingeordnet werden.

Android übernimmt ausdrücklich geteilten Text. Ein einzelner eindeutiger Anzeigenlink führt zur bisherigen Anzeigenprüfung, eine einzelne andere Adresse zur lokalen Linkansicht. Bei Text mit Adressen oder einer möglichen Anzeigennummer wird die Auswahl angeboten. Nur die ausdrücklich gewählte Online-Prüfung einer Anzeige darf in diesem Fall einen Anzeigenabruf auslösen. Im Popup bleibt die Eingabe manuell. Nach der Prüfung, beim Verlassen der Chatansicht oder beim Zuklappen des Popup-Bereichs wird das Eingabefeld geleert.

Vor dem Release die native Übergabe auf Android bei Kaltstart, laufender App und nach der Einführung mit langen synthetischen Nachrichten testen. Auch die Hinweise in Datenschutztexten, Hilfe und Store-Beschreibungen prüfen. Die automatisierten App-Tests simulieren die native Schnittstelle.

## M2.2 – Prüfergebnisse teilen · lokal umgesetzt

„Ergebnis teilen“ öffnet in der App über das vorhandene Capacitor-Plugin die Android-Auswahl für Klartext. TagCheck schließt sich selbst als Ziel aus. Das Öffnen des Dialogs bestätigt keinen Versand. „Ergebnis kopieren“ im Erweiterungs-Popup schreibt auf Wunsch in die Zwischenablage. Falls die Übergabe fehlschlägt, steht die Zusammenfassung im markierten Textfeld zum manuellen Kopieren bereit. Die automatische Anzeigenprüfung und das Panel bleiben unverändert.

`core/teilen.js` erstellt die Zusammenfassung erst beim Antippen, auf Deutsch oder Englisch und ohne eigene Netzabrufe, Speicherung oder neue Berechtigungen.

- **Anzeige** mit TagCheck, tatsächlichem Vertrauens-Score, Ampelurteil und höchstens drei unterschiedlichen Gründen in der Priorität des Panels. Belastende Gründe mit den meisten Risikopunkten stehen zuerst, danach Hinweise und entlastende Gründe.
- **Chat** mit eigener Risikostufe und höchstens drei erkannten Warnsignalen, ohne Anzeigen-Score.
- **Beide** enthalten https://tagcheck.info/ und den Hinweis, dass die automatische Einschätzung kein Betrugsnachweis ist. Es werden nur feste Kurztexte zu bekannten Kennungen verwendet. Originalzitate, Anzeigen- und Chattexte, Profile, Kennungen, fremde Links, Bilder, Hashes und interne Daten bleiben außen vor. Neue Regeln brauchen vor der Aufnahme einen geprüften Kurztext in beiden Sprachen.

App- und Browser-Tests simulieren den nativen Dialog sowie die Zwischenablage. Das externe Ziel und die Weitergabe bestimmt der Nutzer.

## M2.3 – Lokaler Verlauf geprüfter Anzeigen · geplant

Zuletzt geprüfte Anzeigen nur auf dem Gerät in der Android-App speichern. Einzelne Einträge und den gesamten Verlauf löschen können. Frühere Einschätzungen als möglicherweise veraltet kennzeichnen. Keine zusätzliche Serverspeicherung und kein automatischer Chatverlauf.

## M2.4 – Monatlicher Spendenhinweis und englische Texte · geplant

- Freiwilliger, dezenter Hinweis nach einer Warnung, höchstens einmal monatlich. Warnung gut sichtbar lassen, kein Tracking, keine Score-Änderung und kein erzwungener Zahlungsdialog. Zuvor Datenschutz und Bedienbarkeit gesondert bewerten.
- „Inconspicuous“ durch „Looks normal“ und „Open ad“ durch „Open listing“ ersetzen. Die entsprechenden Beispiele auf der Homepage bei M2.6 mit anpassen.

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

## M2.7 – Vollständige Qualitätssicherung · geplant

Gemeinsamen Build, automatisierte Prüfungen einschließlich Chrome-Gesamttest und Praxistests auf den Zielplattformen durchführen. Besonders die Android-Übergabe in beide Richtungen, Abbruch des Teilen-Dialogs, gesperrte Zwischenablage, Datenschutz, beide Sprachen, Hell- und Dunkelmodus sowie die bisherigen Anzeigen-, Link- und Fotoprüfungen prüfen.

## M2.8 – Release 2.0.0 für alle Plattformen · geplant

Versionen und zweisprachige Neuerungen nach den abgestimmten Regeln pflegen. Die dokumentierte Reihenfolge mit signierter APK und AAB, GitHub-Release vor dem Push auf `main`, automatischer Bereitstellung und manuellen Store-Einreichungen beibehalten. Die Planung erteilt keine Veröffentlichungsfreigabe.

## Optionale Erweiterungen

Optional bleiben ein Bewertungslink im Popup und in den Einstellungen, genauere Fotoerkennung einschließlich bearbeiteter Bilder und Treffersicherheit, weitere Plattformen sowie zusätzliche Finanzierungsmöglichkeiten.
