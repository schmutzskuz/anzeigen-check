# Datenschutzerklärung – TagCheck

Stand: 20.12.2026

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

- Gelesen wird die Anzeige, die du selbst gerade geöffnet hast. Für den **Preisvergleich** liest
  die Erweiterung beim Öffnen einer Anzeige einmal eine Seite mit Suchergebnissen von
  Kleinanzeigen. Die Seite mit den **weiteren Anzeigen des Verkäufers** liest sie nur bei einem
  **Warnsignal** oder auf deinen Klick. Die automatischen Abrufe kannst du abschalten (siehe unten).
- Für den Abgleich erhält TagCheck Anzeigen-IDs, Prüfsummen und Eckdaten. Nur eine ausdrücklich
  gesendete Bewertungsrückmeldung enthält auch eine Momentaufnahme mit Titel und Beschreibung.
  Diese Texte können personenbezogene Angaben enthalten. Bei „Feedback & Ideen“ erhält der
  Entwickler stattdessen deine Kategorie und Nachricht.
- Die frühere Tester-Anmeldung für Google Play ist geschlossen. Einzelheiten zur
  damaligen Verarbeitung findest du unter „Tester-Anmeldung“.
- Es gibt kein Benutzerkonto, keine Werbung und kein Tracking. Wir verkaufen keine Daten.
  Angaben zu Vergleichsergebnissen, der von dir gestarteten Bildersuche und der
  Tester-Anmeldung findest du unter „Weitergabe an Dritte“.
- Gespeicherte Anzeigendaten werden gelöscht, wenn die Anzeige **365 Tage** lang nicht mehr
  mit aktiviertem Teilen geprüft wurde. Wie du die Löschung beantragst, steht unter „Daten löschen lassen“.
- Die **Android-App** überträgt dasselbe wie die Erweiterung; was dort anders ist, steht im
  Abschnitt „Android-App“.

## Zweckbindung der Erweiterungsdaten (Limited Use)

TagCheck verwendet die Daten aus der Erweiterung für die Anzeigenprüfung, den
Schutz vor Missbrauch und die Bearbeitung freiwilliger Rückmeldungen. Die Weitergabe
von Vergleichsergebnissen ist auf die unten genannten Angaben beschränkt. Es gibt
keine Nutzung für Werbung oder Kreditentscheidungen.

## Datenfreigaben in Firefox

Für den Abgleich benötigt TagCheck die Firefox-Freigaben für **Website-Inhalte**
und **Surfaktivitäten**. Die Anzeigennummer lässt erkennen, welche Anzeige du prüfst.
TagCheck greift nicht auf die Chronik von Firefox zu. Schaltest du „Anonyme Hashes teilen“
aus, fragt sie weiter Vergleichsergebnisse ab, speichert aber keine
neuen Vergleichsdaten auf dem Server. Die technischen Daten für den Betrieb sind
unten beschrieben.

## Freiwillige Rückmeldungen in der Browser-Erweiterung ab Version 2.0.0

Erst mit „Senden“ erlaubst du dem Entwickler, die unter „Rückmeldungen“ beschriebene
Momentaufnahme und deine Bewertung zu lesen. Für „Feedback & Ideen“ erlaubst du mit
„Feedback senden“ die Prüfung deiner Kategorie und Nachricht.

In den TagCheck-Einstellungen oder unter `about:addons` in Firefox kannst du zwei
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

Lokal im Speicher der Erweiterung liegen:

- deine Einstellungen (Sprache, „Anonyme Hashes teilen“, automatischer Preisvergleich an oder aus,
  bei der Entwicklerfassung die Server-Adresse),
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

Abgelaufene Einträge werden bei einer späteren Prüfung oder Suche entfernt. Du kannst die
Ergebnisse in den Einstellungen unter **Erweitert** mit **Zwischenspeicher leeren** sofort löschen. Die gespeicherte Auswahl einer
Bewertungsrückmeldung und deren Zeitpunkt bleiben davon unberührt.
Beim Entfernen der Erweiterung löscht der Browser alle diese Daten.

## Preisvergleich (ähnliche Anzeigen suchen)

Die Erweiterung ruft in deinem Browser die Suche von Kleinanzeigen mit einigen Wörtern aus dem
Titel auf, und zwar

- **automatisch** einmal beim Öffnen einer Anzeige (nur für den sichtbaren Tab, je Anzeige
  höchstens einmal, auch wenn der Versuch scheitert), oder
- wenn du im Panel auf **Ähnliche Anzeigen suchen** klickst.

Abschalten kannst du den automatischen Abruf in den Einstellungen mit dem Haken **Preisvergleich
automatisch durchführen** (voreingestellt: an); dann wird nur auf deinen Klick gesucht.

Damit möglichst wenige Abrufe nötig sind, merkt sich die Erweiterung jede Suche 24 Stunden und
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
sind – in deinem Browser. Je Verkäufer wird höchstens einmal in 24 Stunden abgerufen; es gilt
derselbe Mindestabstand wie bei der Suche.

Die Erweiterung lädt zusätzlich das Vorschaubild jeder dieser Anzeigen von `img.kleinanzeigen.de`
(ohne Cookies), berechnet daraus in deinem Browser eine Prüfsumme und fragt den Server **in einer
einzigen Anfrage**, ob diese Fotos bei anderen Verkäufern vorkommen. Gesendet werden dabei nur:
Plattform, Nummer der geöffneten Anzeige, Verkäufer-Hash (siehe unten), bis zu 50
Foto-Prüfsummen und die Nummern der aufgelisteten Anzeigen, damit diese nicht als Treffer zählen.
Die Bildabfrage legt keine Vergleichsdaten der Liste ab. Bei aktiviertem Teilen können
Anzeigennummern und Satz-Prüfsummen in einem separaten Textabgleich gespeichert werden.

## Was an den Server übertragen wird

Die Store-Fassung der Erweiterung gleicht mit dem Server `https://api.tagcheck.info` ab
(verschlüsselte Verbindung). Zu einer geöffneten Anzeige wird gesendet:

| Angabe | Erläuterung |
|---|---|
| Plattform und Anzeigen-ID | z. B. „kleinanzeigen“ und die Nummer der Anzeige |
| Verkäufer-Hash | SHA-256 aus Plattform, Verkäufername und „Aktiv seit“-Datum |
| Titel-Hash und Beschreibungs-Hash | Prüfsummen, aus denen sich der Text nicht zurücklesen lässt |
| Titelwort-Hashes | eine Prüfsumme je Wort des Anzeigentitels (höchstens 20), ohne Reihenfolge |
| Satz-Prüfsummen | eine Prüfsumme je längerem Satz der Beschreibung (ab 8 Wörtern, ohne Zahlen, Titelwörter, Steckbrief-Angaben und übliche Floskeln, höchstens 30), dazu eine Prüfsumme der Nutzernummer des Verkäufers (SHA-256). Mit „Anonyme Hashes teilen“ außerdem dieselben Prüfsummen aus den Textauszügen der gefundenen ähnlichen Anzeigen und der weiteren Anzeigen des Verkäufers (je Anzeige höchstens 8 Sätze) – ohne zusätzliche Abrufe. Der Text selbst wird nicht übertragen |
| Marktpreis | eine Prüfsumme der Suchanfrage und Kategorie; mit „Anonyme Hashes teilen“ nach einer eigenen Suche außerdem der ermittelte Median (in Cent) und die Zahl der Vergleichsangebote |
| Varianten- und Ausschlusswörter | nur bei einer in der Beschreibung erkannten Variante: Prüfsummen der Suchwörter und von Wörtern wie „Tausch“ oder „Hülle“; werden nicht gespeichert |
| Foto-Hashes | eine kurze Prüfsumme je geprüftem Foto der geöffneten Anzeige (höchstens 10) |
| Preis | in Cent |
| Kategorie | z. B. „Elektronik > Konsolen“ |
| Postleitzahl | nur die ersten zwei Ziffern |
| Teilen ja/nein | deine Einstellung „Anonyme Hashes teilen“ |

Die Hashes sind **Pseudonyme**, keine vollständige Anonymisierung: Wer Name und „Aktiv
seit“-Datum eines Verkäufers bereits kennt, kann den zugehörigen Hash nachrechnen. Ebenso lässt
sich prüfen, ob ein bereits bekanntes Foto oder ein bekannter Satz zu einem gespeicherten Hash
passt; aus den Prüfsummen allein lässt sich ein Foto oder Satz nicht zurückgewinnen. Die
Titelwort-Hashes lassen sich mit einer Wortliste zurückrechnen; sie verraten also, welche Wörter
der (ohnehin öffentliche) Anzeigentitel enthält, nicht aber deren Reihenfolge.

Die Schaltfläche **Verbindung testen** in den Einstellungen sendet nur eine Probeanfrage ohne
Anzeigendaten.

## Was der Server speichert

**„Anonyme Hashes teilen“ eingeschaltet (Voreinstellung):** Der Server speichert die oben
genannten Angaben zur Anzeige sowie den Zeitpunkt der ersten und der letzten Prüfung. Eine
Marktpreis-Meldung speichert er zusammen mit dem IP-Hash (siehe unten), damit sie erst zählt, wenn
ein zweiter Nutzer einen ähnlichen Wert gemeldet hat; je Suchanfrage und Nutzer zählt nur die
letzte Meldung.

**Ausgeschaltet:** Der Server verwendet die Angaben nur für den Vergleich und speichert sie nicht.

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
verschiedene Nutzer übereinstimmende Werte gemeldet haben, und dann deren Mittelwert mit der durchschnittlichen Anzahl der Vergleichsangebote,
der Zahl der übereinstimmenden Meldungen und einer Altersangabe.

### IP-Adresse

Zum Schutz vor Missbrauch (höchstens 60 Anfragen pro Minute), für die Marktpreis-Meldungen und
für Rückmeldungen (eine je Anzeige und Nutzer, höchstens 30 am Tag)
speichert das Programm einen Hash aus deiner IP-Adresse und einem geheimen Zusatzwert, nie die
IP-Adresse selbst. Die Einträge für das Anfragelimit werden beim täglichen Aufräumen gelöscht,
sobald sie älter als eine Stunde sind. Für das Anfragelimit, für Marktpreise und für
Bewertungsrückmeldungen wird derselbe IP-Hash verwendet. Diese Einträge sind daher
untereinander verknüpfbar. Mehrere Personen können dieselbe IP-Adresse nutzen.

Davon unabhängig kann der Webserver, auf dem das Programm läuft, übliche Zugriffs- und
Fehlerprotokolle führen, die IP-Adresse, Zeitpunkt, aufgerufene Adresse und Browserkennung
enthalten. Sie dienen dem sicheren Betrieb.

### Hosting und Zugriffsschutz

TagCheck betreibt den Server bei STRATO. Die Erweiterung überträgt Daten zur TagCheck-API
über HTTPS. Für den Abruf von Rückmeldungen und Testeradressen über die Verwaltungsschnittstelle
ist ein gesonderter Zugangsschlüssel erforderlich. Die IP-Prüfsummen sind pseudonym.
HTTPS schützt die Übertragung. Die Datenbank selbst verschlüsselt die gespeicherten
Daten derzeit nicht. TagCheck verschlüsselt den lokalen
Speicher der Erweiterung nicht zusätzlich.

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

Oben in jedem Ergebnis, direkt unter dem Score, kannst du mit **„Passt“** oder **„Falsch bewertet“** eine Rückmeldung geben,
bei „Falsch bewertet“ mit der Auswahl „zu streng“, „zu mild“ oder „sonstiges“ und auf Wunsch einem
Kommentar (höchstens 300 Zeichen). Nur dann – also erst auf deinen Klick – werden übertragen:

- Anzeigennummer, angezeigter Score, die Gründe (Kennungen und Punkte), deine Auswahl und dein
  Kommentar,
- Plattform (Chrome einschließlich Edge, Firefox oder Android) und Version von TagCheck,
- eine **Momentaufnahme der Anzeige**, damit sich die Bewertung auch nach dem Löschen der Anzeige
  nachvollziehen lässt: Titel, Preis (auch ein früherer) und Preisart, Einstelldatum, Kategorie,
  Zustand, Beschreibung, Zahl der Fotos und Prüfsummen der geprüften Fotos, ob das einzige Foto ein Produktbild ist,
  Abzeichen, Versand oder Abholung, „Sicher bezahlen“, das „Aktiv seit“-Datum des Kontos,
  Privat/Gewerblich, Impressum, Zahl der Anzeigen und Bewertungen, ob der Verkäufername allgemein ist
  (z. B. „Privat“), sowie das Ergebnis des Preisvergleichs (mittlerer Preis, Zahl der Angebote,
  Suchwörter),
- die **Nummern der Anzeigen**, die TagCheck als Gegen-Anzeige zu einem gleichen Foto, Text oder Satz
  gefunden hat (höchstens 10 je Liste), mit dem Abstand der Foto-Prüfsummen und der Art des Treffers.
  Das sind nur öffentliche Anzeigennummern, keine Namen oder sonstigen Angaben zu Personen.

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

Die Einstellung „Anonyme Hashes teilen“ spielt dafür keine Rolle: Eine Rückmeldung sendest du jedes
Mal ausdrücklich selbst.

## Webseite tagcheck.info

Die Webseite https://tagcheck.info setzt keine Cookies, enthält kein Tracking und keine
Analysewerkzeuge und lädt nichts von fremden Servern (keine externen Schriften, Skripte oder
Bilder). Beim Aufruf fallen nur die oben beschriebenen üblichen Zugriffsprotokolle des Webservers
an. Links zu den Stores, zu GitHub (Download der Android-App) oder zu Ko-fi öffnen erst beim Klick die
Seite des jeweiligen Anbieters; dann gelten dessen Datenschutzbestimmungen.

## Tester-Anmeldung für den Play-Store-Test

Die Anmeldung über die Webseite ist geschlossen. Wenn du dich über das frühere Formular
freiwillig angemeldet hast, gelten für deine mit **Einwilligung** an api.tagcheck.info
übermittelten Daten weiterhin die folgenden Angaben.

- **Was gespeichert wird:** die E-Mail-Adresse deines Google-Kontos, der Zeitpunkt der Anmeldung und
  die Sprache der Seite (Deutsch oder Englisch). Es wird keine IP-Adresse gespeichert; für den
  Missbrauchsschutz gilt nur der IP-Hash des Anfragelimits (siehe „IP-Adresse“).
- **Zweck:** Die Adresse wird allein dafür genutzt, dich in die Tester-Liste der Google Play Console
  einzutragen, damit du an dem Test teilnehmen kannst, und dir einmalig eine E-Mail mit dem Link zur
  Teilnahme zu schicken, sobald der Test für dich freigeschaltet ist. Weitere E-Mails (z. B. Werbung oder
  Newsletter) bekommst du nicht.
- **Weitergabe:** Mit dem Eintrag in die Tester-Liste verarbeitet Google (Google Play) deine Adresse
  nach seinen eigenen Datenschutzbestimmungen. Sonst gebe ich sie nicht weiter.
- **Löschung:** Spätestens nach dem Ende des Tests lösche ich alle Adressen auf dem Server; ein
  tägliches Aufräumen löscht sie in jedem Fall nach 90 Tagen. Ich entferne dich dann auch aus der
  Tester-Liste der Play Console.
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

Unterschiede zur Erweiterung:

- Die App lädt die Seite der geteilten Anzeige selbst von `www.kleinanzeigen.de`, direkt von deinem
  Handy und damit mit deiner IP-Adresse, und liest sie auf dem Handy aus. Suchergebnisse und die
  Seite „Alle Anzeigen“ des Verkäufers ruft sie genauso ab wie die Erweiterung, mit denselben
  Abständen und Zwischenspeichern.
- Diese Abrufe laufen **ohne Cookies** und ohne deine Kleinanzeigen-Anmeldung. Kleinanzeigen sieht
  deine IP-Adresse und eine Browserkennung. Damit Kleinanzeigen die vollständige Seite liefert,
  meldet sich die App dabei wie ein Desktop-Browser.
- Der Server ist fest eingestellt (`api.tagcheck.info`). Die App weist sich dort mit der Kennung
  `android-app://info.tagcheck.app` aus.
- Lokal im App-Speicher des Handys liegt dasselbe wie im Browser (siehe „Was in deinem Browser
  passiert“), dazu der Vermerk zur Einführung und bei Aktivierung dein lokaler Anzeigenverlauf. Die Seite der geprüften Anzeige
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

Die Verarbeitung erfolgt auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO. Das berechtigte Interesse
liegt darin, Käufer und Verkäufer vor Betrug zu warnen und den Dienst vor Missbrauch zu schützen.
Für den regulären Abgleich werden nur Prüfsummen und die oben genannten Angaben verwendet.
Rückmeldungen übermittelst du ausdrücklich selbst. Sie helfen, Fehleinschätzungen und technische
Probleme zu untersuchen und Verbesserungsvorschläge auszuwerten.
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
3. Ich lösche die Daten und bestätige es dir per E-Mail, in der Regel innerhalb von 7 Tagen, spätestens
   nach einem Monat.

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

**Auf dem Gerät** kannst du unter **Verlauf** einzelne Einträge oder den ganzen Verlauf
löschen. Beim Abschalten des Verlaufs entfernt die App alle Einträge nach Bestätigung.
Unter **Einstellungen** heißt die Aktion bei aktivem Verlauf **Zwischenspeicher und Verlauf leeren**,
sonst **Zwischenspeicher leeren**. Das löscht keine Serverdaten oder Originalbilder.

**Automatische Löschfristen** (auch ohne Anfrage):

- Anzeigendaten und Foto-Hashes: **365 Tage** nach der letzten Prüfung mit aktiviertem Teilen
- Rückmeldungen mit Momentaufnahme: **180 Tage** nach der letzten Übermittlung
- Feedback & Ideen: höchstens **180 Tage** ab Eingang
- Tester-Adressen: nach dem Ende des Play-Store-Tests, spätestens nach **90 Tagen**

Alle Fristen im Überblick stehen unter „Speicherdauer“.

## Speicherdauer

Für die aktive Datenbank ist ein täglicher Bereinigungslauf eingerichtet. Er entfernt
abgelaufene Einträge bei der nächsten erfolgreichen Ausführung. Sicherungskopien und
technische Protokolle werden durch diesen Lauf nicht gelöscht.

| Daten | Löschung |
|---|---|
| Anzeigendaten und Foto-Hashes | 365 Tage nach der letzten Prüfung mit eingeschaltetem Teilen |
| Satz-Prüfsummen | 365 Tage, nachdem der Satz zuletzt übermittelt wurde |
| Marktpreis-Meldungen (mit IP-Hash) | zählen 24 Stunden, nach 2 Tagen gelöscht |
| Feedback & Ideen | höchstens 180 Tage ab Eingang |
| Rückmeldungen mit Momentaufnahme (mit IP-Hash) | 180 Tage nach der letzten Übermittlung |
| Tester-Adresse (E-Mail, Zeitpunkt, Sprache) | nach dem Ende des Play-Store-Tests, spätestens nach 90 Tagen |
| IP-Hash für das Anfragelimit | beim nächsten täglichen Aufräumen, frühestens nach einer Stunde |
| Ergebnisse des Server-Abgleichs im Browser | nach 24 Stunden ungültig, siehe oben |
| Suchergebnisse im Browser | nach 60 Tagen ungültig, siehe oben |

## Weitergabe an Dritte

Der Server gibt die gespeicherten Daten nur in der oben beschriebenen Form als Prüfergebnis an
Nutzer der Erweiterung und der App weiter. Es werden keine Daten verkauft oder für Werbung genutzt.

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
| Zugriff auf `www.kleinanzeigen.de` | geöffnete Anzeige lesen, Prüfergebnis einblenden, für den Preisvergleich nach ähnlichen Anzeigen suchen, bei einem Warnsignal die weiteren Anzeigen des Verkäufers lesen |
| Zugriff auf `img.kleinanzeigen.de` | Fotos laden, um ihre Prüfsummen zu berechnen |
| Speicher (`storage`) | Einstellungen, Zwischenspeicher und Suchergebnisse |

## Deine Rechte

Nach der Datenschutz-Grundverordnung hast du das Recht auf Auskunft, Berichtigung, Löschung,
Einschränkung der Verarbeitung und Widerspruch sowie das Recht, dich bei einer
Datenschutz-Aufsichtsbehörde zu beschweren. Es gibt kein TagCheck-Konto. Wie wir Einträge für eine Löschung
finden können, steht unter „Daten löschen lassen“. Mit „Anonyme Hashes teilen“ schaltest du
die Speicherung neuer Vergleichsdaten ab. Der Abgleich bleibt aktiv. Deine Einwilligung zur Tester-Anmeldung kannst du jederzeit
per E-Mail an info@tagcheck.info widerrufen.
