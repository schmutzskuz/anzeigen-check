# TagCheck 2.0 – Entwicklungsplan

## M2.1 – Chat prüfen

Die App und das Popup verwenden `core/chatpruefung.js` und `core/chatansicht.js`. Der Nutzer startet die Prüfung im Textfeld. Sie läuft ohne Netz, Speicherung, Telemetrie, Hintergrundzugriff oder Einfluss auf den Anzeigen-Score. Die bestehende Linkprüfung liefert die Einordnung der Adressen. Es gibt keine Auflösung von Kurzlinks und keine Prüfung eines tatsächlichen Kontostands.

Die Regeln suchen nach typischen Aufforderungen und Kombinationen innerhalb einer Aussage oder zweier benachbarter Aussagen. Wiederholungen zählen einmal. Ein einzelner Hinweis führt zu Vorsicht. Besonders kritische Muster wie die Abfrage von Kartendaten oder mindestens zwei unterschiedliche Hinweise ergeben ein hohes Risiko. Die Anzeige nennt konkrete Gründe und Handlungsmöglichkeiten. Auch ein unauffälliges Ergebnis garantiert keine Sicherheit. Zitate, Verneinungen, andere Sprachen und neuartige Maschen können falsch eingeordnet werden.

Android übernimmt ausdrücklich geteilten Text. Ein einzelner eindeutiger Anzeigenlink führt zur bisherigen Anzeigenprüfung, eine einzelne andere Adresse zur lokalen Linkansicht. Bei Text mit Adressen oder einer möglichen Anzeigennummer wird die Auswahl angeboten. Nur die ausdrücklich gewählte Online-Prüfung einer Anzeige darf in diesem Fall einen Anzeigenabruf auslösen. Im Popup bleibt die Eingabe manuell. Nach der Prüfung, beim Verlassen der Chatansicht oder beim Zuklappen des Popup-Bereichs wird das Eingabefeld geleert.

Vor dem Release die native Übergabe auf Android bei Kaltstart, laufender App und nach der Einführung mit langen synthetischen Nachrichten testen. Auch die Hinweise in Datenschutztexten, Hilfe und Store-Beschreibungen prüfen. Die automatisierten App-Tests simulieren die native Schnittstelle.

## Weitere Meilensteine – separat freigeben

- **Ergebnis teilen** nur auf Wunsch, mit Score, drei wichtigsten Gründen, Link zu tagcheck.info und Hinweis auf die automatische Einschätzung. Keine privaten Chats oder personenbezogenen Angaben ungefragt übernehmen.
- **Lokaler Anzeigenverlauf in der App** mit Einzel- und Gesamtlöschung, Hinweis auf möglicherweise veraltete Bewertungen, ohne neue Serverspeicherung und ohne automatischen Chatverlauf.
- **Freiwilliger Spendenhinweis** nach einer Warnung, höchstens einmal monatlich. Warnung gut sichtbar lassen, kein Tracking, keine Score-Änderung und kein erzwungener Zahlungsdialog. Zuvor Datenschutz und Bedienbarkeit gesondert bewerten.
- **Englische Texte** einschließlich der Beispiele auf der Homepage später von „Inconspicuous“ auf „Looks normal“ und von „Open ad“ auf „Open listing“ umstellen.
- **Gemeinsame Versionierung** vor dem Release mit den bisherigen Regeln abstimmen und die Anpassung von `CLAUDE.md` ausdrücklich freigeben lassen. App und Erweiterung starten gemeinsam mit 2.0.0, danach 2.1.0, 2.2.0 usw. Nur Fehlerkorrekturen dürfen in der dritten Stelle voneinander abweichen. Die Homepage zeigt eine automatisch abgeleitete gemeinsame „Version 2.0“, später „Version 2.1“ usw. Technische Versionsquellen, Android-versionCode und Updateprüfung bleiben erhalten.
- Gestaltung beider Oberflächen und beide Farbschemata bei allen Schritten beibehalten.

Optional bleiben ein Bewertungslink im Popup und in den Einstellungen, genauere Fotoerkennung einschließlich bearbeiteter Bilder und Treffersicherheit, weitere Plattformen sowie zusätzliche Finanzierungsmöglichkeiten.
