# Datenschutzerklärung – TagCheck

Stand: 28.11.2026

TagCheck ist eine Browser-Erweiterung, die eine geöffnete Anzeige auf kleinanzeigen.de auf
typische Betrugsmerkmale prüft. Diese Erklärung beschreibt, welche Daten dabei verarbeitet werden.
Verantwortlich für die Verarbeitung auf dem Server ist der Betreiber von `check.qrwa.de`.

## Das Wichtigste in Kürze

- Gelesen wird nur die Anzeige, die du selbst gerade geöffnet hast. Zusätzlich wird eine Seite
  mit Suchergebnissen gelesen, wenn du auf **Ähnliche Anzeigen suchen** klickst oder wenn die
  Anzeige ein **Warnsignal** zeigt. Dasselbe gilt für die Seite mit den **weiteren Anzeigen des
  Verkäufers**. Die automatischen Abrufe kannst du abschalten (siehe unten).
- Fotos, Anzeigentexte und Verkäufernamen werden **nicht** an den Server übertragen.
- Es gibt kein Benutzerkonto, keine Werbung und kein Tracking. Daten werden nicht verkauft.
- Gespeicherte Anzeigendaten werden gelöscht, wenn die Anzeige **365 Tage** lang nicht mehr
  geprüft wurde.

## Was in deinem Browser passiert

Die Erweiterung liest auf der geöffneten Anzeigenseite: Anzeigen-ID, Adresse der Seite, Titel,
Preis, Beschreibung, Adressen der Fotos, Kategorie, Postleitzahl und Ort, Verkäufername und
Nutzernummer des Verkäufers, Art des Anbieters, „Aktiv seit“-Datum, Anzahl der Anzeigen, Abzeichen und Bewertungen sowie Angaben zu
Versand und „Sicher bezahlen“. Die Bewertung findet in deinem Browser statt.

Für den Foto-Vergleich lädt die Erweiterung die Fotos der Anzeige von `img.kleinanzeigen.de`
(ohne Cookies) und berechnet daraus in deinem Browser eine Prüfsumme (Hash). Hat eine Anzeige über
300 € nur ein Foto, prüft sie außerdem in deinem Browser, ob es ein Produktbild mit einfarbigem
Hintergrund ist. Das Ergebnis wird nicht übertragen.

Lokal im Speicher der Erweiterung liegen:

- deine Einstellungen (Server-Adresse, „Anonyme Hashes teilen“, automatische Suche an oder aus,
  Sprache, Panel ein- oder ausgeklappt),
- die Ergebnisse des Server-Abgleichs je Anzeigen-ID. Sie gelten 24 Stunden,
- die Ergebnisse der Suche nach ähnlichen Anzeigen je Anzeigen-ID (Suchwörter sowie Nummer, Titel,
  Preis, Ort, Link und Vorschaubild-Adresse der Treffer, die passenden Foto-Hashes und eine
  laufende Nummer, die zeigt, welche Treffer vom selben Verkäufer stammen, außerdem der
  Vergleichspreis als Median mit der Anzahl der Angebote). Sie gelten 60 Tage,
- der Zeitpunkt der letzten Suche, um den Mindestabstand zwischen zwei Suchen einzuhalten,
- je Suchanfrage die Ergebnisse der ersten Seite (Nummer, Titel, Preis, Ort, Nutzernummer, Link,
  Bildadressen, Textauszug), damit dieselbe Suche bei einer weiteren Anzeige nicht erneut abgerufen
  wird (24 Stunden),
- welche Abschnitte im Panel aufgeklappt sind,
- je Anzeigen-ID ein Vermerk, dass schon einmal automatisch gesucht wurde (60 Tage),
- zu den weiteren Anzeigen eines Verkäufers je Nutzernummer: Nummer, Preis und Datum jeder
  Anzeige, ob sie als Neuware angeboten wird, ob der Titel ein Gerät nennt (Konsole, Handy …), die Prüfsumme ihres Vorschaubilds und die dazu vom
  Server gemeldeten Treffer – keine Titel, Texte oder Bildadressen (24 Stunden), dazu ein Vermerk
  über einen automatischen Abruf (24 Stunden),
- je Anzeigen-ID das Ergebnis des Satz-Abgleichs (Prüfsummen und Trefferzahlen, 24 Stunden); die
  Sätze der Beschreibung selbst werden nur für die Anzeige im Panel neu aus der Seite gelesen.

Abgelaufene Einträge werden bei einer späteren Prüfung oder Suche entfernt. Du kannst die
Ergebnisse in den Einstellungen mit **Zwischenspeicher leeren** sofort löschen. Beim Entfernen der
Erweiterung löscht der Browser alle diese Daten.

## Ähnliche Anzeigen suchen

Die Erweiterung ruft in deinem Browser die Suche von Kleinanzeigen mit einigen Wörtern aus dem
Titel auf, und zwar

- wenn du im Panel auf **Ähnliche Anzeigen suchen** klickst, oder
- **automatisch, ohne Klick,** wenn die geöffnete und sichtbare Anzeige ein Warnsignal zeigt:
  „Freunde und Familie“ im Text, ein Konto, das jünger als 30 Tage ist, Kontaktdaten im Text, eine
  Mitleidsgeschichte, ein allgemeiner Verkäufername wie „Privat“ oder verdächtige Formulierungen („Spedition“ und „Zoll“ allein genügen nicht). Das geschieht je
  Anzeige höchstens einmal, auch wenn der Versuch scheitert. **Abschalten** kannst du das in den
  Einstellungen mit dem Haken **Bei Warnsignalen automatisch nach ähnlichen Anzeigen und weiteren
  Anzeigen des Verkäufers suchen** (voreingestellt: an).

Der Aufruf läuft wie eine eigene Suche: mit deinen Cookies von Kleinanzeigen, also auch mit deiner
dortigen Anmeldung. Kleinanzeigen kann ihn deshalb dir zuordnen; es gelten die
Datenschutzbestimmungen von Kleinanzeigen.

Die Erweiterung liest die erste Ergebnisseite, lädt je Ergebnis das erste Foto (ohne Cookies) und
vergleicht es in deinem Browser mit den Fotos der geöffneten Anzeige. **Nichts davon wird an den
Server übertragen.** Je Anzeige gibt es höchstens eine erfolgreiche Suche, und zwischen zwei
Suchen liegen mindestens 10 Sekunden.

## Weitere Anzeigen des Verkäufers prüfen

Auf Klick auf **Weitere Anzeigen des Verkäufers prüfen** – oder bei einem Warnsignal einmal
automatisch, mit demselben Haken abschaltbar – ruft die Erweiterung in deinem Browser die
öffentliche Seite „Alle Anzeigen“ des Verkäufers auf (erste Seite, mit deinen Cookies von
Kleinanzeigen). Ausgewertet werden Anzahl, Preise, Datum, ob Artikel als Neuware angeboten
werden und ob es Geräte sind – in deinem Browser. Je Verkäufer wird höchstens einmal in 24 Stunden abgerufen; es gilt
derselbe Mindestabstand wie bei der Suche.

Ist eine Server-Adresse eingetragen, lädt die Erweiterung zusätzlich das Vorschaubild jeder dieser
Anzeigen von `img.kleinanzeigen.de` (ohne Cookies), berechnet daraus in deinem Browser eine
Prüfsumme und fragt den Server **in einer einzigen Anfrage**, ob diese Fotos bei anderen
Verkäufern vorkommen. Gesendet werden dabei nur: Plattform, Nummer der geöffneten Anzeige,
Verkäufer-Hash (siehe unten), bis zu 50 Foto-Prüfsummen und die Nummern der aufgelisteten
Anzeigen, damit diese nicht als Treffer zählen. **Der Server speichert nichts davon**, auch wenn
„Anonyme Hashes teilen“ eingeschaltet ist. Preise, Daten und Texte der Liste werden nicht
übertragen. Schlägt die Anfrage fehl, wird sie beim nächsten Öffnen einer Anzeige dieses
Verkäufers wiederholt.

## Was an den Server übertragen wird

Ist in den Einstellungen eine Server-Adresse eingetragen (voreingestellt:
`https://check.qrwa.de`), wird zu einer geöffneten Anzeige über eine verschlüsselte Verbindung
Folgendes gesendet:

| Angabe | Erläuterung |
|---|---|
| Plattform und Anzeigen-ID | z. B. „kleinanzeigen“ und die Nummer der Anzeige |
| Verkäufer-Hash | SHA-256 aus Plattform, Verkäufername und „Aktiv seit“-Datum |
| Titel-Hash und Beschreibungs-Hash | Prüfsummen, aus denen sich der Text nicht zurücklesen lässt |
| Titelwort-Hashes | eine Prüfsumme je Wort des Anzeigentitels (höchstens 20), ohne Reihenfolge |
| Satz-Prüfsummen | eine Prüfsumme je längerem Satz der Beschreibung (ab 8 Wörtern, ohne Zahlen und übliche Floskeln, höchstens 30), dazu eine Prüfsumme der Nutzernummer des Verkäufers (SHA-256). Mit „Anonyme Hashes teilen“ außerdem dieselben Prüfsummen aus den Textauszügen der gefundenen ähnlichen Anzeigen und der weiteren Anzeigen des Verkäufers (je Anzeige höchstens 8 Sätze) – ohne zusätzliche Abrufe. Der Text selbst wird nicht übertragen |
| Marktpreis | bei der automatischen Suche eine Prüfsumme der Suchanfrage und Kategorie (z. B. aus „Ps5 Digital Slim Edition“); mit „Anonyme Hashes teilen“ nach einer eigenen Suche außerdem der ermittelte Median (in Cent) und die Zahl der Vergleichsangebote. Der Server speichert je Prüfsumme und Nutzer nur die letzte Meldung, zusammen mit dem IP-Hash (siehe unten), damit eine Meldung erst zählt, wenn ein zweiter Nutzer einen ähnlichen Wert gemeldet hat |
| Varianten- und Ausschlusswörter | nur bei einer in der Beschreibung erkannten Variante: Prüfsummen der Suchwörter (z. B. „switch 2 zelda edition“) und von Wörtern wie „Tausch“ oder „Hülle“; werden nicht gespeichert |
| Foto-Hashes | eine kurze Prüfsumme je Foto (höchstens 20) |
| Preis | in Cent |
| Kategorie | z. B. „Elektronik > Videospiele“ |
| Postleitzahl | nur die ersten zwei Ziffern |
| Teilen ja/nein | deine Einstellung „Anonyme Hashes teilen“ |

Die Hashes sind **Pseudonyme**, keine vollständige Anonymisierung: Wer Name und „Aktiv
seit“-Datum eines Verkäufers bereits kennt, kann den zugehörigen Hash nachrechnen. Ebenso lässt
sich prüfen, ob ein bereits bekanntes Foto zu einem gespeicherten Hash passt. Ebenso lässt sich zu
einem bekannten Satz prüfen, ob er gespeichert ist; aus den Prüfsummen allein lässt sich ein Satz
nicht zurückgewinnen. Die
Titelwort-Hashes lassen sich mit einer Wortliste zurückrechnen; sie verraten also, welche Wörter
der (ohnehin öffentliche) Anzeigentitel enthält, nicht aber deren Reihenfolge.

Die Schaltfläche **Verbindung testen** in den Einstellungen sendet nur eine Probeanfrage ohne
Anzeigendaten.

Ohne Server-Adresse wird nichts an den Server übertragen. Fotos lädt die Erweiterung dann nur
noch für die Suche nach ähnlichen Anzeigen, also nach deinem Klick oder bei einem Warnsignal.

## Was der Server speichert

**„Anonyme Hashes teilen“ eingeschaltet (Voreinstellung):** Der Server speichert die oben
genannten Angaben zur Anzeige sowie den Zeitpunkt der ersten und der letzten Prüfung.

**Ausgeschaltet:** Der Server verwendet die Angaben nur für den Vergleich und speichert sie nicht.

Die Anfrage zu den weiteren Anzeigen eines Verkäufers (siehe oben) wird in keinem Fall
gespeichert.

Wer eine Anzeige prüft, erhält vom Server die Nummern anderer Anzeigen mit ähnlichen Fotos oder
Texten, bei ähnlichen Fotos auch deren gespeicherten Preis, zu welchen der eigenen Fotos sie passen, die Information, ob sie vom selben Verkäufer
stammen wie die geprüfte Anzeige oder untereinander (ohne den Verkäufer-Hash), ob die geprüfte
Anzeige schon länger bekannt ist als diese, und einen Vergleichspreis. Bei einer erkannten
Variante liefert er außerdem Nummer und Preis von bis zu 50 Anzeigen derselben Kategorie, deren
Titel alle Wörter der Variante enthält. Zu den Satz-Prüfsummen erhält man, bei wie vielen
anderen Verkäufern derselbe Satz vorkommt, und bis zu drei Anzeigennummern.

### IP-Adresse

Zum Schutz vor Missbrauch (höchstens 60 Anfragen pro Minute) speichert das Programm einen Hash
aus deiner IP-Adresse und einem geheimen Zusatzwert, nie die IP-Adresse selbst. Diese Einträge
werden beim täglichen Aufräumen gelöscht, sobald sie älter als eine Stunde sind. Sie sind nicht
mit den Anzeigendaten verknüpft.

Davon unabhängig kann der Webserver, auf dem das Programm läuft, übliche Zugriffs- und
Fehlerprotokolle führen, die IP-Adresse, Zeitpunkt, aufgerufene Adresse und Browserkennung
enthalten. Sie dienen dem sicheren Betrieb.

## Speicherdauer

| Daten | Löschung |
|---|---|
| Anzeigendaten und Foto-Hashes | 365 Tage nach der letzten Prüfung mit eingeschaltetem Teilen |
| Satz-Prüfsummen | 365 Tage, nachdem der Satz zuletzt übermittelt wurde |
| Marktpreis-Meldungen (mit IP-Hash) | zählen 24 Stunden, nach 2 Tagen gelöscht |
| IP-Hash | beim nächsten täglichen Aufräumen, frühestens nach einer Stunde |
| Ergebnisse des Server-Abgleichs im Browser | nach 24 Stunden ungültig, siehe oben |
| Suchergebnisse im Browser | nach 60 Tagen ungültig, siehe oben |

## Weitergabe an Dritte

Der Server gibt die gespeicherten Daten nur in der oben beschriebenen Form als Prüfergebnis an
Nutzer der Erweiterung weiter.

**Fotos rückwärts suchen:** Erst wenn du auf **Lens**, **TinEye** oder **Bing** klickst, öffnet
sich ein neuer Tab beim jeweiligen Anbieter (Google, TinEye bzw. Microsoft) und die Adresse des
Fotos wird dorthin übermittelt. Dann gelten deren Datenschutzbestimmungen.

**Projekt unterstützen:** Der Link in den Einstellungen und im Popup öffnet erst beim Klick die
Seite https://ko-fi.com/tagcheck. Dabei werden keine Daten der Erweiterung übertragen; es gelten
die Datenschutzbestimmungen von Ko-fi.

## Berechtigungen der Erweiterung

| Berechtigung | Zweck |
|---|---|
| Zugriff auf `www.kleinanzeigen.de` | geöffnete Anzeige lesen, Prüfergebnis einblenden, auf Klick oder bei einem Warnsignal nach ähnlichen Anzeigen suchen |
| Zugriff auf `img.kleinanzeigen.de` | Fotos laden, um ihre Prüfsummen zu berechnen |
| Speicher (`storage`) | Einstellungen, Zwischenspeicher und Suchergebnisse |

## Deine Rechte

Nach der Datenschutz-Grundverordnung hast du das Recht auf Auskunft, Berichtigung, Löschung,
Einschränkung der Verarbeitung und Widerspruch sowie das Recht, dich bei einer
Datenschutz-Aufsichtsbehörde zu beschweren. Der Server kennt keine Nutzer; gespeicherte Einträge
lassen sich nur über die Anzeigen-ID zuordnen. Du kannst das Speichern jederzeit beenden, indem
du „Anonyme Hashes teilen“ ausschaltest.
