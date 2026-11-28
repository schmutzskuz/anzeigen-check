# Datenschutzerklärung – Anzeigen-Check

Stand: 28.11.2026

Anzeigen-Check ist eine Browser-Erweiterung, die eine geöffnete Anzeige auf kleinanzeigen.de auf
typische Betrugsmerkmale prüft. Diese Erklärung beschreibt, welche Daten dabei verarbeitet werden.
Verantwortlich für die Verarbeitung auf dem Server ist der Betreiber von `check.qrwa.de`.

## Das Wichtigste in Kürze

- Gelesen wird nur die Anzeige, die du selbst gerade geöffnet hast.
- Fotos, Anzeigentexte und Verkäufernamen werden **nicht** an den Server übertragen.
- Es gibt kein Benutzerkonto, keine Werbung und kein Tracking. Daten werden nicht verkauft.
- Gespeicherte Anzeigendaten werden gelöscht, wenn die Anzeige **365 Tage** lang nicht mehr
  geprüft wurde.

## Was in deinem Browser passiert

Die Erweiterung liest auf der geöffneten Anzeigenseite: Anzeigen-ID, Adresse der Seite, Titel,
Preis, Beschreibung, Adressen der Fotos, Kategorie, Postleitzahl und Ort, Verkäufername, Art des
Anbieters, „Aktiv seit“-Datum, Anzahl der Anzeigen, Abzeichen und Bewertungen sowie Angaben zu
Versand und „Sicher bezahlen“. Die Bewertung findet in deinem Browser statt.

Für den Foto-Vergleich lädt die Erweiterung die Fotos der Anzeige von `img.kleinanzeigen.de`
(ohne Cookies) und berechnet daraus in deinem Browser eine Prüfsumme (Hash).

Lokal im Speicher der Erweiterung liegen:

- deine Einstellungen (Server-Adresse, „Anonyme Hashes teilen“, Panel ein- oder ausgeklappt),
- die Ergebnisse des Server-Abgleichs je Anzeigen-ID. Sie gelten 24 Stunden; abgelaufene
  Einträge werden bei einer späteren Prüfung entfernt. Du kannst sie in den Einstellungen mit
  **Zwischenspeicher leeren** sofort löschen.

Beim Entfernen der Erweiterung löscht der Browser diese Daten.

## Was an den Server übertragen wird

Ist in den Einstellungen eine Server-Adresse eingetragen (voreingestellt:
`https://check.qrwa.de`), wird zu einer geöffneten Anzeige über eine verschlüsselte Verbindung
Folgendes gesendet:

| Angabe | Erläuterung |
|---|---|
| Plattform und Anzeigen-ID | z. B. „kleinanzeigen“ und die Nummer der Anzeige |
| Verkäufer-Hash | SHA-256 aus Plattform, Verkäufername und „Aktiv seit“-Datum |
| Titel-Hash und Beschreibungs-Hash | Prüfsummen, aus denen sich der Text nicht zurücklesen lässt |
| Foto-Hashes | eine kurze Prüfsumme je Foto (höchstens 20) |
| Preis | in Cent |
| Kategorie | z. B. „Elektronik > Videospiele“ |
| Postleitzahl | nur die ersten zwei Ziffern |
| Teilen ja/nein | deine Einstellung „Anonyme Hashes teilen“ |

Die Hashes sind **Pseudonyme**, keine vollständige Anonymisierung: Wer Name und „Aktiv
seit“-Datum eines Verkäufers bereits kennt, kann den zugehörigen Hash nachrechnen. Ebenso lässt
sich prüfen, ob ein bereits bekanntes Foto zu einem gespeicherten Hash passt.

Die Schaltfläche **Verbindung testen** in den Einstellungen sendet nur eine Probeanfrage ohne
Anzeigendaten.

Ohne Server-Adresse wird nichts an den Server übertragen und es werden keine Fotos zum Vergleich
geladen.

## Was der Server speichert

**„Anonyme Hashes teilen“ eingeschaltet (Voreinstellung):** Der Server speichert die oben
genannten Angaben zur Anzeige sowie den Zeitpunkt der ersten und der letzten Prüfung.

**Ausgeschaltet:** Der Server verwendet die Angaben nur für den Vergleich und speichert sie nicht.

Wer eine Anzeige prüft, erhält vom Server die Nummern anderer Anzeigen mit ähnlichen Fotos oder
Texten, die Information, ob sie vom selben Verkäufer stammen, und einen Vergleichspreis.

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
| IP-Hash | beim nächsten täglichen Aufräumen, frühestens nach einer Stunde |
| Zwischenspeicher im Browser | nach 24 Stunden ungültig, siehe oben |

## Weitergabe an Dritte

Der Server gibt die gespeicherten Daten nur in der oben beschriebenen Form als Prüfergebnis an
Nutzer der Erweiterung weiter.

**Fotos rückwärts suchen:** Erst wenn du auf **Lens**, **TinEye** oder **Bing** klickst, öffnet
sich ein neuer Tab beim jeweiligen Anbieter (Google, TinEye bzw. Microsoft) und die Adresse des
Fotos wird dorthin übermittelt. Dann gelten deren Datenschutzbestimmungen.

## Berechtigungen der Erweiterung

| Berechtigung | Zweck |
|---|---|
| Zugriff auf `www.kleinanzeigen.de` | geöffnete Anzeige lesen und das Prüfergebnis einblenden |
| Zugriff auf `img.kleinanzeigen.de` | Fotos laden, um ihre Prüfsummen zu berechnen |
| Speicher (`storage`) | Einstellungen und Zwischenspeicher |

## Deine Rechte

Nach der Datenschutz-Grundverordnung hast du das Recht auf Auskunft, Berichtigung, Löschung,
Einschränkung der Verarbeitung und Widerspruch sowie das Recht, dich bei einer
Datenschutz-Aufsichtsbehörde zu beschweren. Der Server kennt keine Nutzer; gespeicherte Einträge
lassen sich nur über die Anzeigen-ID zuordnen. Du kannst das Speichern jederzeit beenden, indem
du „Anonyme Hashes teilen“ ausschaltest.
