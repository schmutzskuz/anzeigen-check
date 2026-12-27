# Datenschutzerklärung – TagCheck

Stand: 27.12.2026

TagCheck ist eine Browser-Erweiterung und eine Android-App, die eine Anzeige auf kleinanzeigen.de
auf typische Betrugsmerkmale prüfen. Diese Erklärung beschreibt, welche Daten dabei verarbeitet werden.
TagCheck ist ein privates Projekt und nicht mit Kleinanzeigen verbunden.

## Verantwortlicher

<!-- anbieter: von build.mjs aus docs/anbieter.json geschrieben, dort ändern -->
Florian Felsmann\
Westweg 2B\
85375 Neufahrn\
E-Mail: info@tagcheck.info
<!-- /anbieter -->

Verantwortlich ist der Betreiber des Servers `api.tagcheck.info`, mit dem Erweiterung und App
Prüfsummen abgleichen.

## Das Wichtigste in Kürze

- **Android 2.0.1 (Google Play)**, **Chrome und Edge 2.0.2 (Chrome Web Store)** und **Firefox 2.0.2 (Mozilla Add-ons)** bieten die freiwillige Vergleichsspeicherung an. Sie ist standardmäßig ausgeschaltet. Auch ohne eigene Beiträge kannst du Anzeigen prüfen und Preise vergleichen.
- In Chrome und Edge entscheidest du zuerst, ob du die Anzeigenprüfung erlaubst. Firefox fragt seine eigenen Datenfreigaben ab. Die lokale Chat- und Linkprüfung in Chrome und Edge kannst du auch ohne Zustimmung zur Anzeigenprüfung nutzen.
- **Ältere Android-APK 2.0.0 (GitHub-Direktdownload).** Hier ist die Vergleichsspeicherung standardmäßig eingeschaltet. Du kannst sie unter „Anonyme Hashes teilen“ abschalten. Der Abgleich bleibt möglich. Trotz des früheren Namens können die Daten Rückschlüsse auf Personen zulassen.
- Auch die früheren Browser-Versionen 2.0.0 und 2.0.1 hatten diese Voreinstellung. Bei erteiltem Seitenzugriff prüften sie Anzeigen automatisch, in Chrome und Edge ohne gesonderte Zustimmung zur Anzeigenprüfung.
- Gelesen wird die Anzeige, die du selbst gerade geöffnet hast. Für den **Preisvergleich** liest
  die Erweiterung beim Öffnen einer Anzeige bei Bedarf eine Seite mit Suchergebnissen von
  Kleinanzeigen. Die Seite mit den **weiteren Anzeigen des Verkäufers** liest sie nur bei einem
  **Warnsignal** oder auf deinen Klick. Die automatischen Abrufe kannst du abschalten (siehe unten).
- Für den Abgleich erhält TagCheck Anzeigen-IDs, Prüfsummen und Eckdaten. Nur eine ausdrücklich
  gesendete Bewertungsrückmeldung enthält auch eine Momentaufnahme mit Titel und Beschreibung.
  Diese Texte können personenbezogene Angaben enthalten. Bei „Feedback & Ideen“ erhält der
  Entwickler stattdessen deine Kategorie und Nachricht.
- Die frühere Tester-Anmeldung für Google Play ist geschlossen. Einzelheiten zur
  damaligen Verarbeitung findest du unter „Tester-Anmeldung“.
- Du brauchst kein TagCheck-Konto. Die Erweiterung enthält keine Werbung oder Trackingdienste.
  Angaben zu Vergleichsergebnissen, der von dir gestarteten Bildersuche und der
  Tester-Anmeldung findest du unter „Weitergabe an Dritte“.
- Nach **365 Tagen** ohne erneute Prüfung mit Teilen sind die gespeicherten
  Anzeigendaten zur Bereinigung fällig. Siehe „Daten löschen lassen“.
- Die **Android-App** verwendet für den regulären Abgleich dieselben Prüfsummen und Eckdaten. Unterschiede stehen im Abschnitt „Android-App“.

## Wofür die Erweiterung Daten verwendet

Die Erweiterung nutzt Daten zur Betrugswarnung bei Kleinanzeigen. Dazu gehören die
Anzeigenprüfung, der Vergleich mit anderen Angeboten und ab Browser 2.0.1 die lokale Chatprüfung
auf Wunsch. Freiwillige Meldungen dienen der manuellen Prüfung und Verbesserung dieser
Funktionen. Technische Daten helfen, Missbrauch zu verhindern. Nur die unten beschriebenen
Vergleichsergebnisse gehen an andere Nutzer. Für Datenverkauf, Werbung und Bonitätsprüfungen sind die Daten nicht bestimmt. Der Entwickler kann deine ausdrücklich gesendeten Rückmeldungen lesen.

Eine lokale Prüfung kann auch Namen, Kontaktangaben, Zahlungsinformationen oder
Sicherheitscodes erfassen, wenn diese im ausgewählten Text oder Bild stehen. TagCheck
sucht nach Warnzeichen wie der Aufforderung, Bankdaten preiszugeben. Gib keine echten
Zugangsdaten oder Bestätigungscodes ein und decke unnötige Angaben auf Screenshots ab.
Die Chatprüfung fügt solche Inhalte keiner Rückmeldung hinzu.

## Browser 2.0.2 – deine Entscheidung

**Chrome und Edge.** Bei Installation oder Update ohne vorherige Entscheidung öffnen sich die Einstellungen. Erst **Zustimmen und Anzeigen prüfen** erlaubt das Lesen der geöffneten Anzeige und die unten beschriebenen Abrufe bei Kleinanzeigen und TagCheck. Bei **Ablehnen** oder Schließen ohne Zustimmung bleiben Anzeigenprüfung, Verbindungstest und das Senden von Rückmeldungen aus. Chat- und Linkprüfung bleiben lokal nutzbar.

Mit **Einwilligung widerrufen** in den Einstellungen stoppst du die Anzeigenprüfung, aktive Vergleichsbeiträge und weitere Übertragungen dieser Funktionen. TagCheck versucht, laufende Anfragen abzubrechen, und leert die Sitzungsergebnisse. Bereits versandte Daten kannst du damit nicht zurückholen. Für Löschanfragen siehe „Daten löschen lassen“.

**Freiwillige Beiträge in allen drei Browsern.** In Chrome und Edge erscheint die separate Wahl nach deiner Zustimmung zur Anzeigenprüfung. In Firefox findest du sie ebenfalls in den TagCheck-Einstellungen. Erst „Ja, ich möchte beitragen“ erlaubt die Speicherung neuer Vergleichsbeiträge. Mit „Nein danke“ oder beim Schließen ohne Zustimmung bleibt sie aus. Die Wahl gilt sofort. Mit „Beiträge beenden“ stoppst du jederzeit neue Beiträge. Die Anzeigenprüfung bleibt aktiv.

## Datenfreigaben in Firefox

Für den Abgleich benötigt TagCheck die Firefox-Freigaben für **Website-Inhalte**
und **Surfaktivitäten**. Die Anzeigennummer lässt erkennen, welche Anzeige du prüfst.
TagCheck greift nicht auf die Chronik von Firefox zu. Firefox fragt die erforderlichen Freigaben bei der Installation selbst ab. Sie erlauben den Abgleich, schalten die freiwillige Vergleichsspeicherung aber nicht ein. In Firefox entfällt der zusätzliche Dialog zur Anzeigenprüfung aus Chrome und Edge. Um die Prüfung ganz zu beenden, deaktiviere die Erweiterung. Die folgenden optionalen Freigaben sind davon getrennt.

## Freiwillige Rückmeldungen in der Browser-Erweiterung ab Version 2.0.0

Erst mit „Senden“ erlaubst du dem Entwickler, die unter „Rückmeldungen“ beschriebene
Momentaufnahme und deine Bewertung zu lesen. Für „Feedback & Ideen“ erlaubst du mit
„Feedback senden“ die Prüfung deiner Kategorie und Nachricht.

In Firefox kannst du in den TagCheck-Einstellungen oder unter `about:addons` zwei
optionale Freigaben getrennt erteilen und widerrufen. **Persönliche Kommunikation**
umfasst Kommentare und Nachrichten. **Technische Daten und Interaktionsdaten**
umfassen hier Browsertyp und TagCheck-Version.
Eine Bewertung braucht die technischen Angaben, mit Kommentar zusätzlich die Textfreigabe.
Für „Feedback & Ideen“ genügt die Textfreigabe. Ohne diese Freigaben funktioniert die
Anzeigenprüfung weiterhin. Ein Widerruf stoppt künftige Sendungen der betreffenden Art.
Für frühere Rückmeldungen gelten die Löschfristen unten. In privaten Firefox-Fenstern
ist die Erweiterung ab dieser Version deaktiviert.

## Was in deinem Browser passiert

Die Erweiterung liest auf der geöffneten Anzeigenseite: Anzeigen-ID, Adresse der Seite, Titel,
Preis (auch einen früheren, gesenkten Preis), Beschreibung, Adressen der Fotos, Kategorie,
Postleitzahl und Ort, Einstelldatum, Verkäufername und Nutzernummer des Verkäufers, Art des
Anbieters, „Aktiv seit“-Datum, Anzahl der Anzeigen, Abzeichen und Bewertungen sowie Angaben zu
Versand und „Sicher bezahlen“. Die Bewertung findet in deinem Browser statt.

Für den Foto-Vergleich lädt die Erweiterung die Fotos der Anzeige von `img.kleinanzeigen.de`
(ohne Cookies) und berechnet daraus in deinem Browser eine Prüfsumme (Hash). Hat eine Anzeige über
300 € nur ein Foto, prüft sie außerdem in deinem Browser, ob es ein Produktbild mit einfarbigem
Hintergrund ist. Beim regulären Abgleich bleibt diese Einstufung lokal. Wenn du eine
Bewertungsrückmeldung sendest, kann sie in der Momentaufnahme enthalten sein.

**Frühere Browser-Versionen 2.0.0 und 2.0.1.** Folgende Daten können in diesen Versionen im Erweiterungsprofil einen Neustart überdauern. Für Browser 2.0.2 gelten die Änderungen im nächsten Abschnitt.

- deine Einstellungen (Sprache, „Anonyme Hashes teilen“, automatischer Preisvergleich an oder aus,
  bei der Entwicklerfassung die Server-Adresse),
- Darstellung, Versionshinweise und Zeitmarken für Abrufabstände und vorübergehende Sperren,
- die Ergebnisse des Server-Abgleichs je Anzeigen-ID (24 Stunden),
- die Ergebnisse der Suche nach ähnlichen Anzeigen je Anzeigen-ID (Suchwörter sowie Nummer, Titel,
  Preis, Ort, Link und Vorschaubild-Adresse der Treffer und Vergleichsangebote, die passenden
  Foto-Hashes und eine laufende Nummer, die zeigt, welche Treffer vom selben Verkäufer stammen,
  außerdem der Vergleichspreis als Median mit der Anzahl der Angebote; 60 Tage),
- je Suchanfrage die Ergebnisse der ersten Seite (Nummer, Titel, Preis, Ort, Nutzernummer, Link,
  Bildadressen, Textauszug), damit dieselbe Suche bei einer weiteren Anzeige nicht erneut abgerufen
  wird (24 Stunden),
- der Zeitpunkt der letzten Suche, um den Mindestabstand zwischen zwei Suchen einzuhalten,
- je Anzeigen-ID ein Vermerk, dass schon einmal automatisch gesucht wurde (60 Tage),
- zu den weiteren Anzeigen eines Verkäufers je Nutzernummer: Nummer, Preis und Datum jeder
  Anzeige, ob sie als Neuware angeboten wird, ob der Titel ein Gerät nennt, die Prüfsumme ihres
  Vorschaubilds, Satz-Prüfsummen ihres Textauszugs und die dazu vom Server gemeldeten Treffer –
  keine Titel, Texte oder Bildadressen (24 Stunden), dazu ein Vermerk über einen automatischen
  Abruf (24 Stunden),
- je Anzeigen-ID das Ergebnis des Satz-Abgleichs (Prüfsummen und Trefferzahlen, 24 Stunden),
- je Anzeigen-ID, ob du eine Rückmeldung gegeben hast und welche (180 Tage).

Abgelaufene Einträge werden bei einer späteren Prüfung oder Suche entfernt. **Einstellungen → Erweitert → Zwischenspeicher leeren** entfernt Ergebnisse und automatische Such- und Verkäufermerker. Deine Rückmeldungsauswahl und ihr Zeitpunkt bleiben erhalten. Bei der Deinstallation entfernt der Browser den Erweiterungsspeicher.

### Browser 2.0.2 – Speicher und Wechsel

- Einstellungen, Freigaben, Darstellung, Versionshinweise, Zeitpunkte und technische Abrufgrenzen bleiben im lokalen Profil. Für den lokalen Browserspeicher insgesamt ist keine starke Verschlüsselung zugesichert.
- Abgleichsergebnisse, Suchtreffer und Textauszüge, Verkäufer- und Satzvergleiche sowie die Rückmeldungsauswahl liegen höchstens für die laufende Browsersitzung im Sitzungsspeicher. Die bisherigen Fristen gelten als Obergrenzen. Bei Platzmangel können Ergebnisse früher verfallen. Ein Neustart des Hintergrunddienstes beendet die Sitzung nicht. Ein Browserneustart oder **Zwischenspeicher leeren** entfernt auch die Rückmeldungsmerker.
- Gegen wiederholte automatische Abrufe speichert TagCheck Art, Kennung und Zeitpunkt der Abfrage mit **AES-256-GCM** verschlüsselt. Die Pause gilt je Anzeige 60 Tage, je Verkäufer 24 Stunden. Sie bleibt beim Leeren des Zwischenspeichers erhalten. Abgelaufene Merker werden beim nächsten Start des Hintergrunddienstes oder beim Aufräumen entfernt. Der nicht exportierbare Schlüssel liegt in IndexedDB im selben Browserprofil. Wer das vollständige Profil oder die laufende Erweiterung kontrolliert, kann unter Umständen auf die Daten zugreifen.
- Schon beim Start nach dem Update bereinigt TagCheck bekannte alte Ergebnis- und Rückmeldungseinträge und übernimmt noch gültige Abrufpausen verschlüsselt, bevor es die alten Merker entfernt. Sprache, Darstellung und deine Wahl zur automatischen Suche bleiben erhalten. Scheitert die Vorbereitung, bleibt die Anzeigenprüfung bis zum erfolgreichen erneuten Versuch aus. Frühere Profilsicherungen und Daten, die der Browser selbst speichert, bleiben davon unberührt.

## Preisvergleich (ähnliche Anzeigen suchen)

Die Erweiterung sucht bei Kleinanzeigen mit Wörtern aus dem Titel und gegebenenfalls
Variantenangaben aus der Beschreibung, etwa der Speichergröße.

- **automatisch** einmal beim Öffnen einer Anzeige (nur für den sichtbaren Tab, je Anzeige
  höchstens einmal, auch wenn der Versuch scheitert), oder
- wenn du im Panel auf **Ähnliche Anzeigen suchen** klickst.

Abschalten kannst du den automatischen Abruf in den Einstellungen mit dem Haken **Preisvergleich automatisch durchführen** (voreingestellt: an); dann wird nur auf deinen Klick gesucht.

Damit möglichst wenige Abrufe nötig sind, merkt sich die Erweiterung die Ergebnisse einer Suchanfrage bis zu 24 Stunden
(in Version 2.0.2 höchstens bis zum Sitzungsende) und
nutzt sie für Anzeigen mit derselben Suche weiter. Außerdem fragt sie den Server nach einem
**Marktpreis**, den andere Nutzer für dieselbe Suche ermittelt haben (siehe unten); liegt einer
vor, entfällt der Abruf bei Kleinanzeigen.

Der Aufruf läuft wie eine eigene Suche: mit deinen Cookies von Kleinanzeigen, also auch mit deiner
dortigen Anmeldung. Kleinanzeigen kann ihn deshalb dir zuordnen; es gelten die
Datenschutzbestimmungen von Kleinanzeigen.

Die Erweiterung liest die erste Ergebnisseite, lädt je Ergebnis das erste Foto (ohne Cookies) und
vergleicht es in deinem Browser mit den Fotos der geöffneten Anzeige. Zwischen zwei Suchen liegen
mindestens 10 Sekunden.

## Weitere Anzeigen des Verkäufers prüfen

Auf Klick auf **Weitere Anzeigen des Verkäufers prüfen** – oder bei einem Warnsignal einmal
automatisch, mit demselben Haken abschaltbar – ruft die Erweiterung in deinem Browser die
öffentliche Seite „Alle Anzeigen“ des Verkäufers auf (erste Seite, mit deinen Cookies von
Kleinanzeigen). Warnsignale sind „Freunde und Familie“ im Text, ein Konto jünger als 30 Tage,
Kontaktdaten im Text, eine Mitleidsgeschichte, ein allgemeiner Verkäufername wie „Privat“, eine
zurückgehaltene Abholadresse mit Versand als Alternative oder verdächtige Formulierungen.
Ausgewertet werden Anzahl, Preise, Datum, ob Artikel als Neuware angeboten werden und ob es Geräte
sind – in deinem Browser. Automatisch wird je Verkäufer höchstens einmal in 24 Stunden abgerufen; es gilt
derselbe Mindestabstand wie bei der Suche.

Die Erweiterung lädt zusätzlich das Vorschaubild jeder dieser Anzeigen von `img.kleinanzeigen.de`
(ohne Cookies), berechnet daraus in deinem Browser eine Prüfsumme und fragt den Server **in einer einzigen Anfrage**, ob diese Fotos bei anderen Verkäufern vorkommen. Gesendet werden dabei nur:
Plattform, Nummer der geöffneten Anzeige, Verkäufer-Hash (siehe unten), bis zu 50
Foto-Prüfsummen und die Nummern der aufgelisteten Anzeigen, damit diese nicht als Treffer zählen.
Die Bildabfrage legt keine Vergleichsdaten der Liste ab. Bei aktiviertem Teilen können
Anzeigennummern und Satz-Prüfsummen in einem separaten Textabgleich gespeichert werden.

## Was an den Server übertragen wird

Für den regulären Abgleich sendet TagCheck weder Fotodateien noch vollständige Anzeigentexte. Die Store-Fassung nutzt `https://api.tagcheck.info` über HTTPS ohne Cookies. Je nach Bedarf fragt sie nach ähnlichen Anzeigen, Fotos, Sätzen und Marktpreisen. Die Tabelle unterscheidet die Abfragedaten von zusätzlichen Angaben bei aktiviertem Teilen.

| Angabe | Erläuterung |
|---|---|
| Plattform und Anzeigen-ID | z. B. „kleinanzeigen“ und die Nummer der Anzeige |
| Verkäufer-Hash | SHA-256 aus Plattform, Verkäufername und „Aktiv seit“-Datum |
| Titel-Hash und Beschreibungs-Hash | Prüfsummen anstelle der vollständigen Texte |
| Titelwort-Hashes | eine Prüfsumme je Wort des Anzeigentitels (höchstens 20), ohne Reihenfolge |
| Satz-Prüfsummen | eine Prüfsumme je längerem Satz der Beschreibung (ab 8 Wörtern, ohne Zahlen, Titelwörter, Steckbrief-Angaben und übliche Floskeln, höchstens 30), dazu eine Prüfsumme der Nutzernummer des Verkäufers (SHA-256). Bei aktiviertem Teilen außerdem dieselben Prüfsummen aus den Textauszügen der gefundenen ähnlichen Anzeigen und der weiteren Anzeigen des Verkäufers (je Anzeige höchstens 8 Sätze) – ohne zusätzliche Abrufe. Der Text selbst wird nicht übertragen |
| Marktpreis | eine Prüfsumme der Suchanfrage und Kategorie; bei aktiviertem Teilen nach einer eigenen Suche außerdem der ermittelte Median (in Cent) und die Zahl der Vergleichsangebote |
| Varianten- und Ausschlusswörter | nur bei einer in der Beschreibung erkannten Variante: Prüfsummen der Suchwörter und von Wörtern wie „Tausch“ oder „Hülle“; werden nicht gespeichert |
| Foto-Hashes | eine kurze Prüfsumme je geprüftem Foto der geöffneten Anzeige (höchstens 10) |
| Preis | in Cent |
| Kategorie | z. B. „Elektronik > Konsolen“ |
| Postleitzahl | nur die ersten zwei Ziffern |
| Teilen ja/nein | ob du die Vergleichsspeicherung aktiviert hast |

Die Prüfsummen sind **Pseudonyme**. Wer den Namen und das „Aktiv seit“-Datum eines Verkäufers kennt, kann den zugehörigen Hash nachrechnen. Auch bekannte Fotos oder Sätze können mit gespeicherten Prüfsummen verglichen werden. Eine Wortliste kann verraten, welche Wörter im Anzeigentitel stehen. Die Reihenfolge wird dabei nicht übermittelt.

**Verbindung testen** prüft die Erreichbarkeit und sendet künstliche Beispieldaten ohne deine Anzeige. Auch dabei fallen technische Verbindungsdaten an.

## Was der Server speichert

**Deine Wahl in Android 2.0.1 und Browser 2.0.2.** Die Vergleichsspeicherung ist standardmäßig aus. Nur deine ausdrückliche Zustimmung schaltet sie ein. TagCheck merkt sich die Entscheidung lokal. Eine früher automatisch aktivierte Einstellung gilt beim Update nicht als Zustimmung. Ein gespeichertes Nein bleibt erhalten.

**Ohne Beiträge** funktioniert die normale Anzeigenprüfung einschließlich Preisvergleich und Datenbankabgleich, sofern du die Anzeigenprüfung selbst erlaubt hast. TagCheck sendet dafür die benötigten Abfragedaten aus der Tabelle. Der Server vergleicht sie, ohne neue Vergleichsbeiträge zu speichern. Satzlisten aus anderen Anzeigen und eigene Marktpreisberichte entfallen. Fotoabfragen bleiben möglich.

**Mit Beiträgen** kann TagCheck die folgenden Daten für spätere Vergleiche speichern. Dafür fragen wir weder deinen persönlichen Namen noch deine E-Mail-Adresse ab und speichern beides nicht als Vergleichsdaten. Vollständige Fotos, Anzeigentexte und Chats gehören nicht zu den Beiträgen. Anzeigen-IDs und Prüfsummen können eine Zuordnung zu Anzeigen oder Verkäufern ermöglichen.

Gespeichert werden Plattform,
Anzeigen-ID, Verkäufer-, Titel- und Beschreibungs-Hash, Preis, Kategorie, PLZ-Anfang,
Zeitpunkt des ersten und letzten Abgleichs mit Teilen, Foto-Hashes mit Reihenfolge sowie
Titelwort-Hashes. Satz-Hashes werden mit Plattform, Anzeigen-ID, Verkäufer-Prüfsumme
und letztem Übermittlungszeitpunkt separat gespeichert, auch für Vergleichsanzeigen.
Bei Marktpreisen bleiben pro Plattform, Such- und IP-Hash der letzte Median, die Anzahl
der Angebote und der Meldezeitpunkt. Mit diesen Angaben lassen sich Datensätze verknüpfen.

**Widerruf.** Du kannst die Teilnahme jederzeit in den Einstellungen beenden. Das verhindert künftige freiwillige Beiträge. Bereits übermittelte Daten werden dadurch nicht automatisch gelöscht. Für sie gelten weiter die Fristen unter „Speicherdauer“. Bereits an die Android-Netzwerkschnittstelle oder den Server übergebene Daten lassen sich nicht zurückrufen.

Unabhängig von der Einstellung fallen technische Daten für die Abrufbegrenzung und
gegebenenfalls Serverprotokolle an. Die Einstellung steuert keine freiwilligen Rückmeldungen.

Wer eine Anzeige prüft, erhält vom Server die Nummern anderer Anzeigen mit ähnlichen Fotos oder
Texten, bei ähnlichen Fotos auch deren gespeicherten Preis, zu welchen der eigenen Fotos sie
passen, die Information, ob sie vom selben Verkäufer stammen wie die geprüfte Anzeige oder
untereinander (ohne den Verkäufer-Hash), ob die geprüfte Anzeige schon länger bekannt ist als
diese, und einen Vergleichspreis. Bei einer erkannten Variante liefert er außerdem Nummer und
Preis von bis zu 50 Anzeigen derselben Kategorie, deren Titel alle Wörter der Variante enthält. Zu
den Satz-Prüfsummen erhält man, bei wie vielen anderen Verkäufern derselbe Satz vorkommt, und bis
zu drei Anzeigennummern. Einen Marktpreis liefert der Server erst, wenn mindestens zwei
Meldungen mit verschiedenen IP-Hashes ähnliche Werte enthalten. Er liefert deren
Mittelwert mit der durchschnittlichen Anzahl der Vergleichsangebote,
der Zahl der übereinstimmenden Meldungen und einer Altersangabe.

### IP-Adresse

Für Anfragelimits, Marktpreise und Bewertungsrückmeldungen speichert die Anwendung
einen Hash aus IP-Adresse und geheimem Zusatz statt der IP im Klartext.
Bei Bewertungen gilt eine Meldung je Anzeige und IP-Hash und ein Tageslimit von 30.
Für das Anfragelimit erfasst die Datenbank Zeitfenster und Anzahl der Abrufe.
Die tägliche Bereinigung erfasst Zeitfenster, die älter als eine Stunde sind.
Für das Anfragelimit, für Marktpreise und für
Bewertungsrückmeldungen wird derselbe IP-Hash verwendet. Diese Einträge sind daher
untereinander verknüpfbar. Mehrere Personen können dieselbe IP-Adresse nutzen.

Davon unabhängig kann der Webserver, auf dem das Programm läuft, übliche Zugriffs- und
Fehlerprotokolle führen, die IP-Adresse, Zeitpunkt, aufgerufene Adresse und Browserkennung
enthalten. Sie dienen dem sicheren Betrieb.

### Hosting und Zugriffsschutz

STRATO hostet die TagCheck-Website und die API. App und Erweiterung übertragen Daten
zur API über HTTPS. Die Verwaltungsschnittstelle verlangt für Rückmeldungen, Ideen und
Testeradressen einen gesonderten Zugangsschlüssel. Die Anwendung speichert anstelle der
Verbindungs-IP in den genannten Datenbankfeldern pseudonyme Prüfsummen.

Bei der letzten Prüfung war die Datenbankverschlüsselung deaktiviert. Der Schutz bei der Übertragung und in verschlüsselten Sicherungsdateien erstreckt sich nicht auf die Speicherung in der aktiven Datenbank. Die kontrollierte Inbetriebnahme der verschlüsselten Datenbank und die vollständige Sicherheitsprüfung im produktiven Betrieb einschließlich Wiederanlauf stehen noch aus.

Die Android-App in den Versionen 2.0.0 und 2.0.1 sowie die früheren Browser-Versionen 2.0.0 und 2.0.1 fügen dem lokalen Speicher keine eigene Verschlüsselung hinzu. In Browser 2.0.2 gilt der oben beschriebene Schutz für die automatischen Abrufpausen.

Seit dem 26.12.2026 ist für die Wiederherstellung der automatische Versand eines verschlüsselten Datenbankexports von STRATO an einen Server bei netcup eingerichtet. Er kann auch Rückmeldungen und ältere Daten enthalten. Für die Fehlerüberwachung erhält Healthchecks.io Statussignale und technische Verbindungsdaten der Server. In diesen Meldungen sind keine Datenbankinhalte oder Nutzertexte vorgesehen. Für weitere Kopien gelten unterschiedliche Schutzmaßnahmen. Es gibt auch unverschlüsselte SQL-Exporte.

Webserver- und PHP-Fehlerprotokolle können neben Verbindungsdaten technische
Fehlermeldungen mit Details einer Anfrage enthalten. Sie dienen der Fehleranalyse und
dem sicheren Betrieb. Die genauen Löschfristen für Protokolle und Sicherungskopien und
eine durchgängige Verschlüsselung dieser Bestände sind derzeit nicht bestätigt.
Eine Löschung in der aktiven Datenbank entfernt diese Kopien nicht automatisch. Die vollständige Wiederherstellung einer echten Sicherung in einer isolierten Umgebung und die Überprüfung der tatsächlich eingehaltenen Aufbewahrungsfristen stehen noch aus.

## Feedback & Ideen

Nur mit „Feedback senden“ überträgst du die gewählte Kategorie und deine Nachricht
(bis zu 1.000 Zeichen) an den TagCheck-Server, damit Vorschläge und Fehlerhinweise
ausgewertet werden können. Eine Anmeldung oder E-Mail-Adresse ist nicht erforderlich.
Keine Anzeige, Bewertung, Verkäuferangabe, kein Foto und kein Chat werden angehängt.
Bitte gib solche Inhalte und personenbezogene Daten auch nicht in den Text ein.

Gespeichert werden die Nachricht, Kategorie, eine eigene Nummer und der Eingangszeitpunkt.
Die Verwaltungsschnittstelle liefert keine Nachrichten ab einem Alter von 180 Tagen.
Die tägliche Bereinigung ist so eingerichtet, dass sie Nachrichten bereits ab 179 Tagen löscht. Gegen Spam sind fünf Nachrichten je IP-Adresse und UTC-Tag
möglich. Ein dafür gebildeter Hash mit Tagesdatum, laufendem Platz und geheimem Zusatz
wird beim nächsten täglichen Aufräumen nach Tageswechsel entfernt. Für das allgemeine
Anfragelimit gilt der Abschnitt „IP-Adresse“.

## Linkprüfung, Chatprüfung, Teilen und Verlauf

Die Linkprüfung untersucht Adressen lokal, ohne sie zu öffnen. Teilst du eine
eindeutig erkennbare Anzeige mit TagCheck, ruft die App die Anzeige bei Kleinanzeigen
ab. Dabei übernimmt sie weder den Begleittext noch die Trackingparameter des Links.

**Chatprüfung im Browser ab 2.0.1 (Beta).** Erst mit „Aktuelle Unterhaltung prüfen“ liest TagCheck einmalig die bereits geladenen Texte und Absenderrollen aus deiner offenen Kleinanzeigen-Unterhaltung. Eigene Beiträge liefern Kontext. TagCheck erkennt auch Lücken, bestimmte Sicherheitshinweise, Zahlungsereignisse und geschützte Bildanhänge. Es lädt keine Nachrichten nach und öffnet keine Anhänge. Bei einer erkannten Bildkarte mit Begleittext kannst du die Prüfung auf Texte beschränken. Das Bild bleibt ungeprüft. Alternativ kannst du Text einfügen oder bis zu zwölf Screenshots selbst auswählen. Prüfe den erkannten Text und die Zuordnung. Texterkennung und Auswertung laufen lokal.

Bei unbekanntem Aufbau bricht der Import ab. Die Erweiterung überwacht keine Chats,
sendet die Inhalte der Prüfung an keinen Server und speichert keinen Chatverlauf.
Chattexte und Bilder werden weder im lokalen Erweiterungsspeicher noch im Sitzungsspeicher abgelegt. Die Texterkennung nutzt mitgelieferte Dateien. Für die Detailansicht kann nur der
neue Tab den geprüften Stand einmal innerhalb von **15 Sekunden** aus dem
Arbeitsspeicher abrufen. Diese Frist begrenzt die Übergabe, nicht die Anzeige.
Ein Neuladen ruft die Daten nicht erneut ab. Schließe die Ansicht nach der Prüfung.
Originaldateien und Zwischenablage verwaltest du selbst.

Die Android-App verarbeitet Chattexte und Screenshots lokal auf deinem Gerät.
Für die Texterkennung (Beta) wählst du Bilder aus oder teilst sie mit TagCheck.
Die Chatprüfung (Beta) sendet diese Inhalte nicht an einen Server und legt keinen
Chatverlauf an. Beim Verlassen der Chatprüfung verwirft die App die Vorschau.
Die Originalbilder bleiben an ihrem bisherigen Speicherort.

Beim Teilen oder Kopieren bestimmst du, wohin die Kurzfassung gelangt.
Sie enthält keine Chattexte, Bilder oder Anzeigennummern.

Wenn du in der Android-App den Verlauf einschaltest, bleiben bis zu 50 Prüfungen
mit Anzeigennummer, Kurztitel, Zeitpunkt, Score, Ampel und Kurzgründen lokal auf dem
Gerät für bis zu 30 Tage. Ist die App geschlossen, entfernt sie abgelaufene Einträge
beim nächsten Start. Der Verlauf wird nicht an den Server geschickt.

## Rückmeldungen („Passt“ / „Falsch bewertet“)

Unter dem Score kannst du **„Passt“** oder **„Falsch bewertet“** wählen. Im Browser
bestätigst du beides mit „Senden“. **In der Android-App sendet „Passt“ sofort.**
Bei „Falsch bewertet“ wählst du „zu streng“, „zu mild“ oder „sonstiges“ und kannst
einen Kommentar ergänzen (höchstens 300 Zeichen). In allen Fällen übermittelst du
zur manuellen Auswertung die folgenden Daten.

- Anzeigennummer, angezeigter Score, die Gründe (Kennungen und Punkte), deine Auswahl und dein
  Kommentar,
- Plattform (Chrome einschließlich Edge, Firefox oder Android) und Version von TagCheck,
- eine **Momentaufnahme der Anzeige**, damit sich die Bewertung auch nach dem Löschen der Anzeige
  nachvollziehen lässt: Titel (bis 200 Zeichen), Preis (auch ein früherer) und Preisart, Einstelldatum, Kategorie und deren Nummer,
  Zustand, Beschreibung (bis 6.000 Zeichen), Zahl der Fotos und Prüfsummen der geprüften Fotos, ob das einzige Foto ein Produktbild ist,
  Abzeichen, Versand oder Abholung, „Sicher bezahlen“, das „Aktiv seit“-Datum des Kontos,
  Privat/Gewerblich, Impressum, Zahl der Anzeigen und Bewertungen, ob der Verkäufername allgemein ist
  (z. B. „Privat“), sowie das Ergebnis des Preisvergleichs (mittlerer Preis, Zahl der Angebote,
  Kategorie, Suchwörter, Herkunft des Marktpreises sowie gegebenenfalls Median und Anzahl
  der Angebote mit ähnlichem Foto),
- die **Nummern der Anzeigen**, die TagCheck als Gegen-Anzeige zu einem gleichen Foto, Text oder Satz
  gefunden hat (höchstens 10 je Liste), mit Foto-Hash-Abstand, einem Maß für die Bildstruktur
  und Art des Treffers. Die Nummern können eine Zuordnung zur öffentlichen Anzeige ermöglichen.

Die Fotos selbst werden nicht mitgesendet. Verkäufername, Nutzernummer, Postleitzahl und Ort
werden bei einer Bewertung nicht als eigene Felder übertragen. Titel, Beschreibung und
Suchwörter können solche Angaben enthalten. Bitte schreibe keine persönlichen Angaben
in den Kommentar.

Der Server speichert eine Rückmeldung je Anzeige und IP-Hash. Eine neue Rückmeldung
mit derselben Kombination ersetzt die alte. Texte werden ohne HTML gespeichert.
Rückmeldungen dienen nur dazu, Fehleinschätzungen zu finden und die Regeln von Hand zu verbessern.
Sie ändern keine Bewertung automatisch und werden nicht an andere Nutzer ausgeliefert.
Der Verantwortliche kann die Anzeige aufrufen und einen Bearbeitungsstatus sowie eine
interne Notiz bei der Meldung speichern. Das verlängert die Aufbewahrungsfrist nicht.
Beim täglichen Aufräumen werden Rückmeldungen gelöscht, deren letzte Übermittlung
mehr als **180 Tage** zurückliegt.

Eine Rückmeldung sendest du jedes Mal ausdrücklich selbst, unabhängig von der Vergleichsspeicherung.

## Webseite tagcheck.info

Die Webseite https://tagcheck.info setzt selbst keine Cookies, enthält kein Tracking und keine
Analysewerkzeuge und lädt nichts von fremden Servern (keine externen Schriften, Skripte oder
Bilder). Der Webserver verarbeitet die Verbindung und kann die oben beschriebenen
Zugriffs- und Fehlerprotokolle führen. Links zu den Stores, zu GitHub (Download der Android-App) oder zu Ko-fi öffnen erst beim Klick die
Seite des jeweiligen Anbieters; dann gelten dessen Datenschutzbestimmungen.

## Tester-Anmeldung für den Play-Store-Test

Die Anmeldung über die Webseite ist geschlossen. Wenn du dich über das frühere Formular
freiwillig angemeldet hast, gelten für deine mit **Einwilligung** an api.tagcheck.info
übermittelten Daten weiterhin die folgenden Angaben.

- **Was gespeichert wird:** die E-Mail-Adresse deines Google-Kontos, der Zeitpunkt der Anmeldung und
  die Sprache der Seite (Deutsch oder Englisch). Die Testerliste speichert keine IP-Adresse. Für den
  Missbrauchsschutz gilt nur der IP-Hash des Anfragelimits (siehe „IP-Adresse“).
- **Zweck:** Die Adresse wird allein dafür genutzt, dich in die Tester-Liste der Google Play Console
  einzutragen, damit du an dem Test teilnehmen kannst, und dir einmalig eine E-Mail mit dem Link zur
  Teilnahme zu schicken, sobald der Test für dich freigeschaltet ist. Weitere E-Mails (z. B. Werbung oder
  Newsletter) bekommst du nicht.
- **Weitergabe:** Mit dem Eintrag in die Tester-Liste verarbeitet Google (Google Play) deine Adresse
  nach seinen eigenen Datenschutzbestimmungen. Sonst gebe ich sie nicht weiter.
- **Löschung:** Die Löschung ist nach Testende vorgesehen. Der tägliche Lauf erfasst
  Tester-Adressen nach 90 Tagen. Die Entfernung aus der Tester-Liste der Play Console
  ist ein separater Schritt.
- **Widerruf:** Du kannst deine Einwilligung jederzeit mit einer E-Mail an info@tagcheck.info
  widerrufen; dann lösche ich deine Adresse (auch in der Tester-Liste). Bereits erfolgte Verarbeitung
  bleibt davon unberührt.
- **Schutz vor Missbrauch:** Das Formular hat ein verstecktes Feld, das nur Programme ausfüllen, und
  eine Obergrenze für neue Einträge je Stunde. Doppelt eingetragene Adressen werden ignoriert.

## Android-App

Die Android-App „TagCheck“ prüft eine Anzeige, die du ihr aus der Kleinanzeigen-App über
**Teilen → TagCheck** schickst oder deren Link bzw. Nummer du einfügst. Sie nutzt dieselben Regeln
und überträgt beim regulären Abgleich dieselben Prüfsummen und wenigen Angaben wie die
Erweiterung. Nur wenn du ausdrücklich eine Bewertung meldest, geht eine Momentaufnahme mit.
Bei „Feedback & Ideen“ sendest du stattdessen deine eigene Nachricht und die Kategorie.
Es gibt kein Konto, keine Werbung, kein Tracking und keine Analyse- oder Absturzdienste.

**Android 2.0.1 über Google Play.** Nach der Einführung kannst du entscheiden, ob du beitragen möchtest. Bei einem Update erscheint die Frage gegebenenfalls nach dem Versionshinweis. „Ja, ich möchte beitragen“ erlaubt die Vergleichsspeicherung. „Nein danke“ und die Zurück-Taste gelten als Ablehnung. Unter „Vergleichsdaten freiwillig speichern lassen“ in den Einstellungen kannst du die Teilnahme später ausdrücklich bestätigen oder jederzeit ausschalten. Preisvergleich und Datenbankabgleich funktionieren unabhängig davon.

**Ältere Android-APK 2.0.0 über GitHub.** Diese Version verwendet noch die standardmäßig aktive Einstellung „Anonyme Hashes teilen“. Die neue Abfrage zur Teilnahme fehlt.

**Beide Android-Versionen** prüfen Chattexte, Links und ausgewählte Screenshots lokal. Die Texterkennung (OCR), den optionalen lokalen Anzeigenverlauf und das Teilen von Ergebnissen erklären wir unter „Linkprüfung, Chatprüfung, Teilen und Verlauf“.

Unterschiede zur Erweiterung:

- Die App lädt die Seite der geteilten Anzeige selbst von `www.kleinanzeigen.de`, direkt von deinem
  Handy und damit mit deiner IP-Adresse, und liest sie auf dem Handy aus. Suchergebnisse und die
  Seite „Alle Anzeigen“ des Verkäufers ruft sie genauso ab wie die Erweiterung, mit den Abständen und Zwischenspeichern der Browserfassung 2.0.0.
- Diese Abrufe laufen **ohne Cookies** und ohne deine Kleinanzeigen-Anmeldung. Kleinanzeigen sieht
  deine IP-Adresse und eine Browserkennung. Damit Kleinanzeigen die vollständige Seite liefert,
  meldet sich die App dabei wie ein Desktop-Browser.
- Der Server ist fest eingestellt (`api.tagcheck.info`). Die App weist sich dort mit der Kennung
  `android-app://info.tagcheck.app` aus.
- Lokal im App-Speicher des Handys liegen die für Browser 2.0.0 beschriebenen Vergleichsdaten und Merker (siehe „Was in deinem Browser passiert“), dazu der Vermerk zur Einführung und bei Aktivierung dein lokaler Anzeigenverlauf. Die Seite der geprüften Anzeige
  selbst wird nicht gespeichert. Die App ist von der
  Android-Datensicherung ausgenommen. Unter **Einstellungen → Zwischenspeicher leeren** löschst du
  die Ergebnisse sofort; beim Deinstallieren löscht Android alle Daten der App.
- Die App braucht nur die Berechtigung **Internet**.
- Bei Installation über Google Play übernimmt der Store die Updates. Bei anderen Installationen
  fragt die App beim Start und beim Zurückkehren bei erfolgreichem Abruf höchstens einmal pro Stunde die Datei
  `https://tagcheck.info/app-version.json` ab, um dir eine neuere Version anzuzeigen. Dabei übermittelt die App keine Anzeigendaten. Es fallen die üblichen
  Zugriffsprotokolle des Webservers an. Der Link „Herunterladen“ öffnet erst beim Antippen GitHub.
- Links (Anzeige öffnen, Vergleichsangebote, Fotos rückwärts suchen, Datenschutz, Ko-fi) öffnen sich
  erst beim Antippen im Browser bzw. in der Kleinanzeigen-App; dann gelten deren
  Datenschutzbestimmungen.

## Rechtsgrundlage

Für die lokale Prüfung auf deinen Wunsch, die Anzeigenprüfung und den Vergleich, die Bearbeitung freiwilliger Rückmeldungen
und den sicheren Betrieb einschließlich Fehleranalyse und Wiederherstellung stützt sich
der Betreiber auf Art. 6 Abs. 1 lit. f DSGVO. Die berechtigten Interessen sind der Schutz
vor Betrug, die Verbesserung der Warnungen und die Verfügbarkeit des Dienstes.
Die Anzeigen- und Verkäuferangaben stammen von Kleinanzeigen, auch aus öffentlichen
Angeboten anderer Verkäufer, und aus übermittelten Momentaufnahmen. Der Score ist
ein automatischer Hinweis. TagCheck entscheidet nicht über Käufe oder Kontosperren.
Rückmeldungen sind freiwillig. Ohne die für den Abgleich nötigen Angaben fehlen
Serververgleiche. Die beschriebenen Freigaben in der App und im Browser steuern, welche Funktionen du nutzen und welche Daten du dabei übermitteln möchtest.

Die Tester-Anmeldung beruht auf deiner **Einwilligung** (Art. 6 Abs. 1 lit. a DSGVO), die du mit dem
Haken im Formular erteilt hast und jederzeit widerrufen kannst.

## Daten löschen lassen {#loeschen}

**Du willst, dass Daten aus der App TagCheck (bzw. der Erweiterung) auf dem Server gelöscht werden?** Schreib eine
E-Mail an **info@tagcheck.info**. Eine Anmeldung oder ein Konto gibt es nicht, deshalb brauche ich
eine Angabe, mit der ich die Daten finde:

1. Schreib in den Betreff „TagCheck – Daten löschen“.
2. Bei Anzeigen und Bewertungsrückmeldungen nenne die **Anzeigennummern**.
   Bei der Tester-Anmeldung schreibe von der **E-Mail-Adresse**, die du dafür verwendet hast.
   Bei „Feedback & Ideen“ nenne möglichst den Zeitpunkt, die Kategorie und einen kurzen
   Ausschnitt deiner Nachricht. Schicke keine Screenshots oder privaten Chattexte mit.
3. Ich prüfe die Zuordnung und antworte in der Regel innerhalb von 7 Tagen.
   Die reguläre Antwortfrist beträgt einen Monat. Gesetzliche Ausnahmen bleiben möglich.

**Was gelöscht wird:**

- zu den genannten Anzeigennummern: die gespeicherten Anzeigendaten (Preis, Kategorie, Prüfsummen von
  Titel und Beschreibung, Foto-Hashes, Verkäufer-Prüfsumme, grobe Region), die Satz-Prüfsummen und
  alle Rückmeldungen mit Momentaufnahme
- bei „Feedback & Ideen“ die eindeutig zuordenbare Nachricht. Die Nachrichten sind mit
  keinem Konto und keiner Anzeige verknüpft. Eine Zuordnung ist deshalb nicht immer möglich.
- zur genannten Tester-Adresse: E-Mail-Adresse, Anmeldezeitpunkt und Sprache. Ich entferne dich auch aus
  der Tester-Liste in der Google Play Console.

Die IP-Prüfsummen für die Abrufbegrenzung lassen sich über die Anzeigennummer oder
Tester-Adresse nicht gezielt zuordnen. Sie verfallen automatisch. Für mögliche
Webserver-Protokolle gilt der Abschnitt „IP-Adresse“.

**Im Browser** gelten die oben beschriebenen Löschmöglichkeiten für deine Version. Das Leeren des Zwischenspeichers löscht keine Serverdaten.

**In der Android-App** kannst du unter **Verlauf** einzelne Einträge oder den ganzen Verlauf
löschen. Beim Abschalten des Verlaufs entfernt die App alle Einträge nach Bestätigung.
Unter **Einstellungen** heißt die Aktion bei aktivem Verlauf **Zwischenspeicher und Verlauf leeren**,
sonst **Zwischenspeicher leeren**. Das löscht keine Serverdaten oder Originalbilder.

Die vorgesehenen automatischen Löschfristen für die aktive Datenbank stehen unter „Speicherdauer“.

## Speicherdauer

Für die aktive Datenbank ist ein täglicher Bereinigungslauf eingerichtet. Er entfernt
abgelaufene Einträge bei der nächsten erfolgreichen Ausführung. Sicherungskopien und
technische Protokolle werden durch diesen Lauf nicht gelöscht. Die Fristen betreffen
die aktive Datenbank oder die unten ausdrücklich genannten lokalen Speicher.

| Daten | Löschung |
|---|---|
| Anzeigendaten und Foto-Hashes | 365 Tage nach der letzten Prüfung mit eingeschaltetem Teilen |
| Satz-Prüfsummen | 365 Tage, nachdem der Satz zuletzt mit Teilen übermittelt wurde |
| Marktpreis-Meldungen (mit IP-Hash) | zählen 24 Stunden, nach 2 Tagen zur Bereinigung fällig |
| Feedback & Ideen | Bereinigung ab 179 Tagen, ab 180 Tagen nicht mehr über die Verwaltung abrufbar |
| Rückmeldungen mit Momentaufnahme (mit IP-Hash) | 180 Tage nach der letzten Übermittlung |
| Tester-Adresse (E-Mail, Zeitpunkt, Sprache) | nach Testende, automatische Bereinigung nach 90 Tagen |
| IP-Hash für das Anfragelimit | beim nächsten täglichen Aufräumen, frühestens nach einer Stunde |
| Frühere Browser-Versionen 2.0.0 und 2.0.1 sowie lokaler App-Speicher in Android 2.0.0 und 2.0.1 | Abgleich und Suchseiten 24 Stunden, Suchergebnis je Anzeige 60 Tage, Rückmeldungsmerker 180 Tage gültig. Bereinigung siehe oben |
| Browser 2.0.2 | Ergebnisse und Rückmeldungsmerker höchstens bis Sitzungsende. Automatische Abrufpausen für Anzeigen 60 Tage, für Verkäufer 24 Stunden |
| Optionaler Android-Verlauf | Bis zu 50 Prüfungen für bis zu 30 Tage, Bereinigung spätestens beim nächsten App-Start nach Ablauf |

## Weitergabe an Dritte

Andere Nutzer der Erweiterung und der App erhalten die oben beschriebenen Vergleichsergebnisse. Die beteiligten Dienste für Hosting, Sicherung und Überwachung findest du unter „Hosting und Zugriffsschutz“. Die Vergleichsfunktion sieht keine Übermittlung an Werbedienste oder Datenhändler vor.

**Fotos rückwärts suchen:** Erst wenn du auf **Lens**, **TinEye** oder **Bing** klickst, öffnet
sich ein neuer Tab beim jeweiligen Anbieter (Google, TinEye bzw. Microsoft) und die Adresse des
Fotos wird dorthin übermittelt. Dann gelten deren Datenschutzbestimmungen.

**Play-Store-Test:** Für Adressen in der Tester-Liste der Google Play Console gelten auch die
Datenschutzbestimmungen von Google.

**Projekt unterstützen:** Der Link in den Einstellungen und im Popup öffnet erst beim Klick die
Seite https://ko-fi.com/tagcheck. Dabei werden keine Daten der Erweiterung übertragen; es gelten
die Datenschutzbestimmungen von Ko-fi.

## Berechtigungen der Erweiterung

| Berechtigung | Zweck |
|---|---|
| Zugriff auf `www.kleinanzeigen.de` | geöffnete Anzeige lesen, Prüfergebnis einblenden, für den Preisvergleich nach ähnlichen Anzeigen suchen, bei einem Warnsignal die weiteren Anzeigen des Verkäufers lesen, ab 2.0.1 auf Klick einmalig die geladenen Nachrichten und Absenderrollen der offenen Unterhaltung lesen |
| Zugriff auf `img.kleinanzeigen.de` | Fotos laden, um ihre Prüfsummen zu berechnen |
| Speicher (`storage`) | Einstellungen, Abrufgrenzen, Ergebnisse und Rückmeldungsmerker gemäß dem Abschnitt zum Browserspeicher |

## Deine Rechte

Nach der Datenschutz-Grundverordnung hast du das Recht auf Auskunft, Berichtigung, Löschung,
Einschränkung der Verarbeitung und Widerspruch sowie das Recht, dich bei einer
Datenschutz-Aufsichtsbehörde zu beschweren. Es gibt kein TagCheck-Konto. Wie wir Einträge für eine Löschung
finden können, steht unter „Daten löschen lassen“. Du kannst die Speicherung neuer Vergleichsdaten in den Einstellungen abschalten. Ein freigegebener Abgleich bleibt aktiv. Deine Einwilligung zur Tester-Anmeldung kannst du jederzeit
per E-Mail an info@tagcheck.info widerrufen.

Bei Fragen zu gespeicherten Angaben kannst du die oben genannte Kontaktadresse nutzen.

**Widerspruch:** Bei einer Verarbeitung aufgrund berechtigter Interessen kannst du
aus Gründen deiner besonderen Situation widersprechen. Schreibe dazu an info@tagcheck.info.
Soweit die gesetzlichen Voraussetzungen erfüllt sind, hast du auch ein Recht auf
Datenübertragbarkeit. Eine Beschwerde ist insbesondere bei der Aufsichtsbehörde
deines Aufenthaltsorts, deines Arbeitsplatzes oder des Orts des vermuteten Verstoßes möglich.
