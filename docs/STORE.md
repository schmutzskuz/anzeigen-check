# TagCheck 2.0.0 für Chrome, Edge und Firefox

**Vorlage für die nächste Einreichung.** Beide bestehenden Einträge aktualisieren,
keine neue Erweiterung anlegen. Ablauf und Freigabegrenzen in
[VEROEFFENTLICHEN.md](VEROEFFENTLICHEN.md). Öffentlich gilt bis zur jeweiligen Umstellung 1.6.1.

## Dateien und Stammdaten

- Manifestname **TagCheck**, Standardsprache Englisch, zusätzlich Deutsch. Vorhandene
  Artikel, Kategorien und Sichtbarkeit beibehalten. Kategorie bei Bedarf Shopping.
- Datenschutz [Deutsch](https://tagcheck.info/datenschutz.html#de) und
  [Englisch](https://tagcheck.info/datenschutz.html#en). Für das gemeinsame URL-Feld
  `https://tagcheck.info/datenschutz.html` verwenden. Support über info@tagcheck.info.
- Logo aus `docs/store/icon-128.png`, weitere Größen 48, 64 und 96. Chrome-Werbebild
  `tagcheck-promo-440x280.png`. Kein Android- oder Beta-Logo.
- Reihenfolge der vorhandenen Aufnahmen (1280 × 800, deutsche Beispieloberfläche).
  Nur diese vier Bilder verwenden. Das vierte zeigt den inaktiven Menüpunkt „In Arbeit“.
  Die alte Datei `4-chat.png` auslassen. Keine englische Bildfassung vortäuschen.

| Datei in `docs/store/` | Bildunterschrift DE | Caption EN |
|---|---|---|
| 1-gruen.png | Gründe für einen hohen Score | Why a listing scored 100 |
| 2-gelb.png | Ähnliche Fotos bei einem anderen Verkäufer | Similar photos from another seller |
| 3-rot.png | Mehrere Warnsignale im selben Angebot | Several warning signs in one listing |
| 4-feedback.png | Einen Verbesserungsvorschlag senden | Send a suggestion from the extension menu |

## Kurzbeschreibung aus dem Manifest

**Deutsch · 129 Zeichen**

```text
Betrugswarnung für Kleinanzeigen: prüft die geöffnete Anzeige auf typische Betrugsmerkmale und zeigt eine Ampel mit Begründungen.
```

**English · 128 characters**

```text
Scam alerts for classified ads: checks the open Kleinanzeigen listing for signs of fraud and shows a traffic light with reasons.
```

## Ausführliche Beschreibung – Deutsch

```text
Öffne eine Anzeige auf kleinanzeigen.de. TagCheck zeigt dir automatisch eine Ampel, einen Vertrauens-Score von 0 bis 100 und die Gründe für die Einschätzung. Je höher der Score, desto weniger Warnsignale hat TagCheck gefunden. Auch bei Grün lohnt sich ein Blick auf die Details.

• Preis vergleichen. Sieh nach, wie viel ähnliche Angebote kosten. Bei Warnsignalen kann TagCheck den Vergleich automatisch starten. Du kannst diese Automatik abschalten.
• Fotos und Text prüfen. Erfahre, ob andere Verkäufer ähnliche Fotos oder Textpassagen verwenden. Ähnlichkeit allein beweist keine Kopie.
• Zahlungsrisiken erkennen. TagCheck achtet etwa auf Vorkasse, Zeitdruck und verschleierte Aufforderungen zur PayPal-Zahlung ohne Käuferschutz.
• Verkäufer einschätzen. Kontoalter, Bewertungen und weitere Angebote helfen, Hinweise einzuordnen.

Am grünen Preisschild erkennst du das neue TagCheck-Logo. Kopiere eine Kurzfassung im Panel oder im Erweiterungsmenü. Direkt unter dem Score kannst du eine Bewertung kommentieren. Über „Feedback & Ideen“ erreichst du das Projekt auch ohne geöffnete Anzeige.

Für den Abgleich sendet TagCheck die Anzeigennummer, Prüfsummen von Bildern, Text und Verkäuferangaben sowie Eckdaten wie Preis, Kategorie und die ersten beiden PLZ-Ziffern an api.tagcheck.info. Du kannst die Speicherung dieser Vergleichsdaten abschalten. Die Abfrage bleibt aktiv. Bei einer freiwilligen Bewertungsrückmeldung werden auch Titel, Beschreibung, Prüfergebnis und ein eventueller Kommentar übermittelt. „Feedback & Ideen“ sendet nur deine Kategorie und Nachricht. Beide Arten von Rückmeldungen werden spätestens nach 180 Tagen gelöscht.

Erst beim Klick auf Google Lens, TinEye oder Bing wird die Bildadresse an den gewählten Suchdienst übergeben. Kein Konto, keine Werbung, kein Tracking. Deutsch und Englisch, helle und dunkle Ansicht.

Die automatische Einschätzung ist kein Beweis und garantiert keine Sicherheit. TagCheck ist ein unabhängiges privates Projekt ohne Verbindung zu Kleinanzeigen oder der Adevinta-Gruppe.
```

## Detailed description – English

```text
Open a listing on kleinanzeigen.de. TagCheck automatically shows a traffic light, a trust score from 0 to 100 and the reasons behind it. A higher score means fewer warning signs. Even with a green light, take a look at the details.

• Compare prices. See what similar items cost. TagCheck can start a comparison when it spots a warning sign. You can turn off automatic comparisons.
• Check photos and text. Find out if other sellers use similar photos or passages. A match alone does not prove that someone copied the listing.
• Spot risky payment requests. TagCheck looks for advance payment, pressure to act quickly and some disguised requests for PayPal payments without buyer protection.
• Assess the seller. Account age, ratings and other listings help put the findings in context.

Look for the new green price tag logo. Copy a short summary from the panel or extension menu. Rate an assessment just below the score. Use “Feedback & ideas” to reach the project even when no listing is open.

For comparisons, TagCheck sends the listing ID, hashes of photos, text and seller details, and facts such as price, category and the first two postcode digits to api.tagcheck.info. You can turn off storage of comparison data while keeping comparisons active. If you choose to rate an assessment, TagCheck also sends a listing snapshot including its title and description, the assessment and any comment. “Feedback & ideas” sends only the category and message you submit. Both types of feedback are deleted within 180 days.

Only clicking Google Lens, TinEye or Bing shares the image URL with that search provider. No account, ads or tracking. Available in German and English, with light and dark themes.

The automated assessment is not proof and cannot guarantee safety. TagCheck is an independent private project unaffiliated with Kleinanzeigen or the Adevinta group.
```

## Versionshinweise 2.0.0

**Deutsch**

```text
Das neue grüne Preisschild und das überarbeitete Panel machen es leichter, den Score und seine Gründe zu finden. Kopiere das Ergebnis direkt im Panel oder im Erweiterungsmenü. Über „Feedback & Ideen“ kannst du Vorschläge und technische Probleme melden. TagCheck erkennt weitere verschleierte Zahlungsaufforderungen. Wir haben die englischen Texte verbessert und Fehler behoben.
```

**English**

```text
The new green price tag and redesigned panel make it easier to find the score and see why a listing received it. Copy a summary from the panel or extension menu. Use “Feedback & ideas” to suggest improvements or report problems. TagCheck recognises more disguised payment requests. We also improved the English wording and fixed bugs.
```

## Datenschutz und Berechtigungen

**Einzelzweck / Single purpose**

```text
TagCheck checks the Kleinanzeigen listing the user opens for signs of fraud and explains the assessment directly on the listing page.
```

| Manifest | Begründung DE | Justification EN |
|---|---|---|
| `storage` | Speichert Einstellungen, zeitlich begrenzte Prüfergebnisse und Abrufsperren lokal. | Saves preferences, time-limited comparison results and request limits locally to avoid repeated requests. |
| `https://www.kleinanzeigen.de/*` | Liest die geöffnete Anzeige, zeigt das Panel an und lädt bei Bedarf Vergleichsangebote und weitere Anzeigen des Verkäufers. | Reads the open listing, displays the result panel and loads comparable offers and public listings by the seller when needed. |
| `https://img.kleinanzeigen.de/*` | Lädt Angebotsbilder und Vorschaubilder für den lokalen Fotovergleich. | Loads listing and preview images to calculate perceptual hashes locally for comparisons. |

Kein extern geladener Code. Der feste Server liefert Daten als JSON. Kein zusätzlicher
Hostzugriff auf alle Seiten. Die Kopie erfolgt auf Klick ohne zusätzliche Manifestberechtigung.

**Angaben zur Datenverwendung für die Prüfer**

```text
TagCheck compares pseudonymous hashes and listing metadata with https://api.tagcheck.info. Comparison storage is on by default and can be disabled. Listing records expire after 365 days without a further check. Voluntary assessment reports include a listing snapshot, score, reasons, selection, client type, version and optional comment. The separate Feedback & ideas form sends only category and message. Both forms have a 180-day retention limit. A salted IP hash helps limit abuse. External reverse image searches send the image URL to the provider only when clicked. No sale, advertising, tracking or credit scoring. See https://tagcheck.info/datenschutz.html#en for details.
```

- **Chrome** – [Datenschutzfelder](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy)
  mit Websiteinhalten und Browserverlauf abgleichen. Auch die freiwilligen Nachrichten und
  Kommentare offenlegen und die Kategorie persönliche Kommunikation im Portal prüfen.
  Die PLZ gehört zur Anzeige. Bestätigungen erst nach tatsächlichem Abgleich abgeben.
- **Firefox** – `websiteContent` und `browsingActivity` sind wie in 1.6.1 Pflichtangaben
  für Inhaltsabgleich und Anzeigen-IDs. Keine Telemetrie. Vor Einreichung die zwei
  freiwilligen Freitexte nach [Mozillas Kategorien](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/)
  prüfen. Die Beispiele zu `personalCommunications` klären die direkte Nachricht an den
  Entwickler nicht ausdrücklich. Bei Unklarheit bei AMO nachfragen. Falls zusätzliche
  Einwilligung nötig ist, Einreichung stoppen, Änderung separat abstimmen und neu testen.
  Keine pauschale Pflichtberechtigung für alle Nutzer ergänzen.

**Reviewer notes**

```text
Open a listing on www.kleinanzeigen.de and grant site access if prompted. The panel appears automatically. Expand the reasons, copy the result and open the feedback form below the score. In the extension menu, open Feedback & ideas and cancel to avoid submitting data. The disabled chat entry is a preview label only. No account is needed. The JavaScript is readable and runs locally. The package uses a fixed comparison endpoint. Run node build.mjs with Node 22 or later from the matching repository revision to generate the store packages.
```
