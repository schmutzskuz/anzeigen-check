# TagCheck 2.0.1 für Chrome, Edge und Firefox

**Vorlage für die nächste Einreichung.** Beide bestehenden Einträge aktualisieren,
keine neue Erweiterung anlegen. Ablauf und Freigabegrenzen in
[VEROEFFENTLICHEN.md](VEROEFFENTLICHEN.md). Öffentlich gilt bis zur jeweiligen Umstellung 2.0.0.

## Dateien und Stammdaten

- Manifestname **TagCheck**, Standardsprache Englisch, zusätzlich Deutsch. Vorhandene
  Artikel, Kategorien und Sichtbarkeit beibehalten. Kategorie bei Bedarf Shopping.
- Datenschutz [Deutsch](https://tagcheck.info/datenschutz.html#de) und
  [Englisch](https://tagcheck.info/datenschutz.html#en). Für das gemeinsame URL-Feld
  `https://tagcheck.info/datenschutz.html` verwenden. Support über info@tagcheck.info.
- Logo aus `docs/store/icon-128.png`, weitere Größen 48, 64 und 96. Chrome-Werbebild
  `tagcheck-promo-440x280.png`. Kein Android- oder Beta-Logo.
- Reihenfolge der vorhandenen Aufnahmen (1280 × 800, deutsche Beispieloberfläche).
  Nur diese vier Bilder verwenden. Das vierte zeigt die lokale Vorschau mit erfundenen Nachrichten.
  Die früheren vierten Aufnahmen auslassen. Keine englische Bildfassung vortäuschen.

| Datei in `docs/store/` | Bildunterschrift DE | Caption EN |
|---|---|---|
| 1-gruen.png | Gründe für einen hohen Score | Why a listing scored 100 |
| 2-gelb.png | Ähnliche Fotos bei einem anderen Verkäufer | Similar photos from another seller |
| 3-rot.png | Mehrere Warnsignale im selben Angebot | Several warning signs in one listing |
| 4-chat-direkt.png | Chatprüfung (Beta) – vor der Analyse die importierten Nachrichten und Absender prüfen | Chat check (beta) – review imported messages and senders before analysis |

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

• Preis vergleichen. Sieh nach, wie viel ähnliche Angebote kosten. TagCheck sucht standardmäßig beim Öffnen einer Anzeige nach ähnlichen Angeboten. Du kannst diese Automatik abschalten.
• Fotos und Text prüfen. Erfahre, ob andere Verkäufer ähnliche Fotos oder Textpassagen verwenden. Ähnlichkeit allein beweist keine Kopie.
• Zahlungsrisiken erkennen. TagCheck achtet etwa auf Vorkasse, Zeitdruck und verschleierte Aufforderungen zur PayPal-Zahlung ohne Käuferschutz.
• Verkäufer einschätzen. Kontoalter, Bewertungen und weitere Angebote helfen, Hinweise einzuordnen.
• Chat prüfen (Beta). Öffne in der Kleinanzeigen-Unterhaltung das Erweiterungsmenü und wähle „Chat prüfen“. Erst mit „Aktuelle Unterhaltung prüfen“ prüfst du die geladenen Nachrichten direkt im Menü. Die Details zeigen dir den geprüften Verlauf und erklären auffällige Stellen. Alternativ kannst du Text einfügen oder bis zu zwölf Screenshots auswählen. Prüfe bei Bildern den erkannten Text und die Absender vor der Analyse. Alles läuft lokal. TagCheck überträgt die Chatdaten nicht und legt keinen Chatverlauf an.

Kopiere eine Kurzfassung im Panel oder im Erweiterungsmenü. Direkt unter dem Score kannst du eine Bewertung kommentieren. Über „Feedback & Ideen“ erreichst du das Projekt auch ohne geöffnete Anzeige.

Für den Abgleich sendet TagCheck die Anzeigennummer, Prüfsummen von Bildern, Text und Verkäuferangaben sowie Eckdaten wie Preis, Kategorie und die ersten beiden PLZ-Ziffern an api.tagcheck.info. Du kannst die Speicherung dieser Vergleichsdaten abschalten. Die Abfrage bleibt aktiv. Beim Preisvergleich sucht TagCheck mit Titelwörtern auf Kleinanzeigen. Bei aktivierter Speicherung können auch Marktpreisstatistiken mit einer Prüfsumme der Suchbegriffe an TagCheck gehen. Erst wenn du eine Bewertung sendest, erhält der Entwickler zur manuellen Prüfung auch Titel, Beschreibung, Prüfergebnis, Browsertyp, TagCheck-Version und gegebenenfalls deinen Kommentar. „Feedback & Ideen“ sendet nur deine Kategorie und Nachricht. Der Entwickler kann deine Nachricht lesen. Die Löschfrist für Rückmeldungen beträgt 180 Tage nach Eingang oder letzter Änderung. TagCheck verwendet IP-Prüfsummen zum Schutz vor Missbrauch.

Erst beim Klick auf Google Lens, TinEye oder Bing wird die Bildadresse an den gewählten Suchdienst übergeben. Kein Konto, keine Werbung, kein Tracking. Deutsch und Englisch, helle und dunkle Ansicht.

Die automatische Einschätzung ist kein Beweis und garantiert keine Sicherheit. TagCheck ist ein unabhängiges privates Projekt ohne Verbindung zu Kleinanzeigen oder der Adevinta-Gruppe.
```

## Detailed description – English

```text
Open a listing on kleinanzeigen.de. TagCheck automatically shows a traffic light, a trust score from 0 to 100 and the reasons behind it. A higher score means fewer warning signs. Even with a green light, take a look at the details.

• Compare prices. See what similar items cost. By default, TagCheck searches for similar listings when you open an ad. You can turn off automatic comparisons.
• Check photos and text. Find out if other sellers use similar photos or passages. A match alone does not prove that someone copied the listing.
• Spot risky payment requests. TagCheck looks for advance payment, pressure to act quickly and some disguised requests for PayPal payments without buyer protection.
• Assess the seller. Account age, ratings and other listings help put the findings in context.
• Check a chat (beta). Open the extension menu from a Kleinanzeigen conversation and choose “Check chat”. Click “Check current conversation” to check the loaded messages right in the menu. Open the details to see the checked conversation and explanations for flagged messages. Alternatively, paste text or select up to twelve screenshots. Review recognised text and senders before analysing screenshots. All chat processing runs locally. TagCheck does not send your chat data or keep a chat history.

Copy a short summary from the panel or extension menu. Rate an assessment just below the score. Use “Feedback & ideas” to reach the project even when no listing is open.

For comparisons, TagCheck sends the listing ID, hashes of photos, text and seller details, and facts such as price, category and the first two postcode digits to api.tagcheck.info. You can turn off storage of comparison data while keeping comparisons active. Price checks search Kleinanzeigen using words from the title. With storage enabled, TagCheck may also receive market statistics with a hash of the search terms. When you send assessment feedback, the developer receives a snapshot including the title and description, the assessment, browser type, TagCheck version and any comment for manual review. “Feedback & ideas” sends only the category and message you submit. The developer can read your message. Feedback expires 180 days after receipt or the last edit. TagCheck uses IP hashes to prevent abuse.

Only clicking Google Lens, TinEye or Bing shares the image URL with that search provider. No account, ads or tracking. Available in German and English, with light and dark themes.

The automated assessment is not proof and cannot guarantee safety. TagCheck is an independent private project unaffiliated with Kleinanzeigen or the Adevinta group.
```

## Versionshinweise 2.0.1

**Deutsch**

```text
Neu im Erweiterungsmenü ist „Chat prüfen“ (Beta). Prüfe die geladene Kleinanzeigen-Unterhaltung auf Klick direkt im Menü. In den Details siehst du die geprüften Nachrichten mit Erklärungen zu auffälligen Stellen. Du kannst auch Text einfügen oder Screenshots auswählen und korrigieren. Die Analyse läuft auf deinem Gerät. Kopiere bei Bedarf eine Zusammenfassung ohne private Nachrichten.
```

**English**

```text
Check chats (beta) from the extension menu. Click to check the loaded Kleinanzeigen conversation in the popup. Open the details to see the checked messages and explanations for flagged passages. You can also paste text or select and review screenshots. Analysis runs on your device. Copy a summary without private messages if needed.
```

**Nur bei Firefox an die jeweilige Beschreibung und die Versionshinweise anhängen**

- DE – In Firefox kannst du Nachrichten und technische Angaben für freiwillige Rückmeldungen getrennt in den TagCheck-Einstellungen freigeben. Die Anzeigenprüfung funktioniert ohne diese Freigaben. In privaten Firefox-Fenstern ist TagCheck deaktiviert.
- EN – In Firefox, you can separately allow messages and technical details for optional feedback in TagCheck settings. Listing checks work without these permissions. TagCheck is disabled in private Firefox windows.

## Datenschutz und Berechtigungen

**Einzelzweck / Single purpose**

```text
TagCheck helps users spot scams on Kleinanzeigen by explaining warning signs in open listings and in messages they choose to import, paste or provide as screenshots for local analysis.
```

| Manifest | Begründung DE | Justification EN |
|---|---|---|
| `storage` | Speichert Einstellungen, zeitlich begrenzte Prüfergebnisse und Abrufsperren lokal. | Saves preferences, time-limited comparison results and request limits locally to avoid repeated requests. |
| `https://www.kleinanzeigen.de/*` | Liest die geöffnete Anzeige, zeigt das Panel an und lädt bei Bedarf Vergleichsangebote und weitere Anzeigen des Verkäufers. Liest auf Klick die geladenen Nachrichten der offenen Unterhaltung für die lokale Prüfung. | Reads the open listing, displays the result panel and loads comparable offers and public listings by the seller when needed. On explicit request, reads loaded messages in the open conversation for local review. |
| `https://img.kleinanzeigen.de/*` | Lädt Angebotsbilder und Vorschaubilder für den lokalen Fotovergleich. | Loads listing and preview images to calculate perceptual hashes locally for comparisons. |

Kein extern geladener Code. Der feste Server liefert Daten als JSON. Kein zusätzlicher
Hostzugriff auf alle Seiten. Die Kopie erfolgt auf Klick ohne zusätzliche Manifestberechtigung.

**Angaben zur Datenverwendung für die Prüfer**

```text
The chat check processes messages imported on request from the open conversation, pasted text and selected screenshots locally. It neither uploads them nor keeps a chat history. Only a summary is copied on request. TagCheck compares pseudonymous hashes and listing metadata with https://api.tagcheck.info. Comparison storage is on by default and can be disabled. Listing IDs identify visited listings. Listing records expire 365 days after the last shared check. Price checks use title words on Kleinanzeigen and hashed queries on TagCheck. Market reports include median and count when sharing is enabled. Voluntary assessment reports include a listing snapshot, score, reasons, selection, client type, version and optional comment. The separate Feedback & ideas form sends only category and message. Only explicit submissions allow the developer to review the supplied data. Reports expire 180 days after the last change, suggestions 180 days after receipt. A salted IP hash helps limit abuse. External reverse image searches send the image URL to the provider only when clicked. No sale, advertising, tracking or credit scoring. See https://tagcheck.info/datenschutz.html#en for details.
```

### Auswahl für die Portale

- **Chrome**, bei eigenem Produkt auch **Edge** – Einzelzweck, die drei Begründungen
  und Datenschutz-URL oben eintragen. Remote code **No**, Verarbeitung von Nutzerdaten
  **Yes**. Kein werblicher Einsatz. Die Erklärungen gelten auch für freiwillige Eingaben.
- **Web history** und **Website content** beibehalten (besuchte Anzeigen-IDs,
  Inhalte und davon abgeleitete Prüfsummen). **Personal communications** für
  Kommentare und direkte Nachrichten berücksichtigen. Die lokale Chatprüfung ist von diesen Formularen getrennt. **Location** bei Einschluss von IP-Adressen
  markieren (HTTP-Verbindung, Missbrauchsschutz, mögliche Serverlogs, kein GPS).
  Die PLZ gehört zur Anzeige. **User activity** nur bei Einschluss explizit
  übermittelter Nutzeraktionen markieren (Bewertungsentscheidung), kein Mitschneiden
  von Klicks, Mauswegen oder Tastatureingaben.
- **Personally identifiable information** bei Einschluss von Verkäuferkennungen,
  pseudonymen IDs oder Kontaktdaten in Anzeigentexten vorsorglich angeben.
  Es gibt kein Nutzerkonto. Personenbezug lässt sich bei Freitexten und Titel/Beschreibung
  nicht ausschließen. Keine Abfrage von Login-, Gesundheits-, Zahlungs- oder Bonitätsdaten.
  Die konkreten Hilfetexte im angemeldeten Portal haben Vorrang. Bei abweichender
  Definition vor der Bestätigung klären.
- **Firefox** – [native Datenfreigabe](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/)
  ab Desktop 140 / Android 142. Pflicht wie bisher `websiteContent` und `browsingActivity`.
  Optional `personalCommunications` für direkt übermittelte Nachrichten und Kommentare,
  `technicalAndInteraction` für Browsertyp und Version bei Bewertungsrückmeldungen.
  Das ist eine vorsichtige Einordnung der Formularfelder, keine allgemeine Telemetrie.
  Eine Bewertung mit Kommentar braucht beides. Die Abwahl stoppt künftige Übertragung.
  Private Fenster sind wegen der dauerhaften Caches gesperrt
  ([Mozilla-Regeln](https://extensionworkshop.com/documentation/publish/add-on-policies/)).
  Für die rein lokale Chatprüfung erfolgt keine Übertragung.
  Datenübermittlung angeben und die Firefox-Zusätze sowie die Datenschutzerklärung übernehmen.
- Vor einer Zusicherung durch den Betreiber bestätigen lassen, dass die Daten weder verkauft
  noch zweckfremd oder für Kreditentscheidungen genutzt werden, nur berechtigte Personen
  mit Einwilligung bzw. im engen zulässigen Ausnahmefall Zugriff erhalten und gespeicherte
  Daten ausreichend geschützt sind. Der Code allein belegt keine Verschlüsselung der
  produktiven Datenträger, Protokolle oder Sicherungen. Lokaler Erweiterungsspeicher
  nutzt den Schutz des Browserprofils, keine eigene Verschlüsselung.
  [Chrome-Datenschutzfelder](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy),
  [sichere Speicherung](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq),
  [Microsoft-Richtlinien](https://learn.microsoft.com/en-us/legal/microsoft-edge/extensions/developer-policies).

### Separat freizugebende Ergänzung der öffentlichen Datenschutzerklärung

[Google verlangt eine ausdrückliche Limited-Use-Erklärung](https://developer.chrome.com/docs/webstore/program-policies/limited-use).
Vor Einreichung nach betrieblicher Prüfung in beiden Sprachfassungen beider Domains
veröffentlichen und direkt verifizieren. Im AMO-Text bei Bedarf die vollständige
aktualisierte Datenschutzerklärung einfügen. Diese Vorlage allein genügt nicht.

> Die Nutzung und Weitergabe der durch die TagCheck-Erweiterung erhaltenen Nutzerdaten entspricht der Chrome Web Store User Data Policy einschließlich der Anforderungen zur eingeschränkten Nutzung (Limited Use).

> TagCheck’s use and transfer of user data received through the extension complies with the Chrome Web Store User Data Policy, including the Limited Use requirements.

**Entwurf für 2.0.1** – Den Abschnitt zur Zweckbindung um die lokale Chatprüfung
ergänzen. Im Abschnitt zur Chatprüfung neben der bestehenden Android-Erklärung
folgende Absätze einfügen. Vor Freigabe keine Änderung der öffentlichen Texte.

> In der Browser-Erweiterung prüfst du Chats (Beta) direkt im Menü. Wenn du die Details öffnest, erhält der neue Tab den geprüften Stand einmalig aus dem Arbeitsspeicher. Mit „Aktuelle Unterhaltung prüfen“ übernimmst du einmalig die bereits geladenen Textnachrichten und ihre Absenderrollen aus der offenen Kleinanzeigen-Unterhaltung im Ausgangstab. TagCheck lädt keine Nachrichten nach. Alternativ kannst du Text einfügen oder Screenshots auswählen. Die Texterkennung und die Analyse laufen auf deinem Gerät. TagCheck liest keine Messenger automatisch aus, überträgt die Chatdaten nicht und speichert keinen Chatverlauf. Beim Verlassen verwirft TagCheck die jeweiligen Eingaben und Ergebnisse. Auf Wunsch kopierst du eine Zusammenfassung ohne Chattexte und Bilder in die Zwischenablage. Deine Originaldateien und die Zwischenablage verwaltest du selbst.

> In the browser extension, you can check chats (beta) in the popup. When you open the details, the new tab receives the checked conversation once from memory. “Check current conversation” imports the text messages and sender roles already loaded in the open Kleinanzeigen conversation in the original tab once per click. TagCheck does not load more messages. Alternatively, paste text or select screenshots. Text recognition and analysis run on your device. TagCheck does not automatically read messaging services, send your chat data or keep a chat history. Leaving a view discards its input and results. You can copy a summary without chat text or images to the clipboard. You control your original files and clipboard.

**Reviewer notes**

```text
Open a listing on www.kleinanzeigen.de and grant site access if prompted. The panel appears automatically. Expand the reasons and copy the result. Both rating buttons below the score require confirmation before sending the snapshot for human review. Cancel to avoid sending. In Firefox, optional permissions are in TagCheck settings. Messages require personalCommunications and assessment reports require technicalAndInteraction for browser type and extension version. A commented report requires both. Listing checks work without either. Private Firefox windows are excluded. In the extension menu, open Feedback & ideas and cancel to avoid submitting data. No account is needed. The comparison endpoint is fixed.

Open the chat check (beta) from the extension menu. For direct import, use a test conversation on www.kleinanzeigen.de (requires a Kleinanzeigen login). Click “Check current conversation” to read loaded text messages once from the original tab. Check the summary in the popup and open “View details and messages” to review the same snapshot with explanations. The transfer is in memory only, bound to the new tab and consumed once. Reloading the tab cannot retrieve the messages again. No chat monitoring or automatic loading. Unknown layouts including unsupported system cards stop import. To test without signing in, choose “Paste text or check screenshots”, then paste "Nur PayPal Freunde und Familie" or select a PNG screenshot containing that sample. Review OCR text and senders, then run the check. The worker loads only bundled files. There is no remote code, upload or persistent history for chats. wasm-unsafe-eval allows local WebAssembly for OCR.

Extract the source ZIP and run node build.mjs --browser with Node.js 26.13.0 and TAGCHECK_RC unset. No installation or network required. Compare dist/tagcheck-firefox.zip with the submitted Firefox package. See README.md. TagCheck sources are readable. The following third-party files in chat/ocr are unchanged. The build verifies SHA-256 hashes. Licences and notices are in LICENSE.txt and QUELLEN.txt.
https://github.com/naptha/tesseract.js-core/tree/v6.1.2
https://raw.githubusercontent.com/naptha/tesseract.js-core/v6.1.2/tesseract-core-lstm.js
https://raw.githubusercontent.com/naptha/tesseract.js-core/v6.1.2/tesseract-core-lstm.wasm
https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/deu.traineddata
https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/eng.traineddata
```
