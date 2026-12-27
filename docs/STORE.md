# TagCheck 2.0.2 für Chrome, Edge und Firefox

**Vorbereitung M2.21. Keine Upload- oder Veröffentlichungsfreigabe.** 2.0.0 ist der Vorgänger. Öffentlich ist 2.0.1 (M2.17) mit lokaler Chatprüfung. M2.19 ist ein anderer, intern ebenfalls 2.0.1 genannter Teststand. Die folgenden Zieltexte gelten erst für das geplante Update **2.0.2**. Die Korrektur des laufenden Eintrags steht unten separat. Keine ZIP aus M2.17 oder M2.19 als Update hochladen. [Freigabekriterien](M2.21.md) und [Ablauf](VEROEFFENTLICHEN.md).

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
| 4-chat-201.png | Chatprüfung (Beta) – Absender in der Vorschau des Chat-Tabs kontrollieren | Chat check (beta) – verify senders in the chat tab preview |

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
In Chrome und Edge liest TagCheck geöffnete Kleinanzeigen erst nach deiner Zustimmung zur Anzeigenprüfung. Für Betrugswarnungen und Preisvergleiche sendet es dann Anzeigen-IDs, Prüfsummen und Eckdaten an api.tagcheck.info. Du kannst in den Einstellungen ablehnen oder widerrufen. Das schaltet auch Feedback und Verbindungstest aus. Firefox verwendet eigene Datenfreigaben. Chat- und Linkprüfung bleiben lokal.

Öffne nach der Freigabe eine Anzeige auf kleinanzeigen.de. TagCheck zeigt dir automatisch eine Ampel, einen Vertrauens-Score von 0 bis 100 und die Gründe für die Einschätzung. Je höher der Score, desto weniger Warnsignale hat TagCheck gefunden. Auch bei Grün lohnt sich ein Blick auf die Details.

• Preis vergleichen. Sieh nach, wie viel ähnliche Angebote kosten. TagCheck sucht standardmäßig beim Öffnen einer Anzeige nach ähnlichen Angeboten. Du kannst diese Automatik abschalten.
• Fotos und Text prüfen. Erfahre, ob andere Verkäufer ähnliche Fotos oder Textpassagen verwenden. Ähnlichkeit allein beweist keine Kopie.
• Zahlungsrisiken erkennen. TagCheck achtet etwa auf Vorkasse, Zeitdruck und verschleierte Aufforderungen zur PayPal-Zahlung ohne Käuferschutz.
• Verkäufer einschätzen. Kontoalter, Bewertungen und weitere Angebote helfen, Hinweise einzuordnen.
• Chat prüfen (Beta). Wähle im Erweiterungsmenü „Aktuelle Unterhaltung prüfen“. TagCheck prüft einmalig die geladenen Nachrichten der offenen Kleinanzeigen-Unterhaltung. Eigene Beiträge liefern Kontext. In den Details siehst du, welche Nachrichten auffallen und warum. Geschützte Bilder bleiben geschlossen. Bei erkannten Bildkarten mit Begleittext entscheidest du, ob du nur die Texte prüfen möchtest.
• Du kannst auch Text einfügen oder bis zu zwölf Screenshots auswählen. Kontrolliere den erkannten Text und die Absender. Die Chatprüfung läuft lokal. TagCheck überträgt die Chatdaten nicht und legt keinen Chatverlauf an.

Kopiere eine Kurzfassung im Panel oder im Erweiterungsmenü. Direkt unter dem Score kannst du eine Bewertung kommentieren. Über „Feedback & Ideen“ erreichst du das Projekt auch ohne geöffnete Anzeige.

Für den Abgleich sendet TagCheck die Anzeigennummer, Prüfsummen von Bildern, Text und Verkäuferangaben sowie Eckdaten wie Preis, Kategorie und die ersten beiden PLZ-Ziffern an api.tagcheck.info. Das Speichern dieser Daten für künftige Vergleiche ist freiwillig und zunächst aus. Die Abfrage funktioniert auch ohne Teilen. Ergebnisse bleiben in der laufenden Browsersitzung. Abrufpausen für Anzeigen und Verkäufer bleiben verschlüsselt im Profil. Der Schlüssel liegt im selben Profil. Such- und Verkäuferseiten nutzen deine Kleinanzeigen-Sitzung, Bildabrufe keine Cookies. Die Marktpreisabfrage enthält eine Prüfsumme der Suche. Bei aktivierter Speicherung können zusätzlich Median und Anzahl an TagCheck gehen. Erst wenn du eine Bewertung sendest, erhält der Entwickler zur manuellen Prüfung auch Titel, Beschreibung, Prüfergebnis, Browsertyp, TagCheck-Version und gegebenenfalls deinen Kommentar. „Feedback & Ideen“ sendet nur deine Kategorie und Nachricht. Der Entwickler kann deine Nachricht lesen. Die tägliche Bereinigung erfasst Bewertungsmeldungen nach 180 Tagen seit der letzten Einsendung und Ideen ab 179 Tagen. Titel und Beschreibung können Kontaktangaben enthalten. TagCheck verwendet IP-Prüfsummen zum Schutz vor Missbrauch.

Erst beim Klick auf Google Lens, TinEye oder Bing wird die Bildadresse an den gewählten Suchdienst übergeben. Du brauchst kein TagCheck-Konto. Für den Direktimport musst du bei Kleinanzeigen angemeldet sein. Keine Werbung, kein Tracking. Deutsch und Englisch, helle und dunkle Ansicht.

Die automatische Einschätzung ist kein Beweis und garantiert keine Sicherheit. TagCheck ist ein unabhängiges privates Projekt ohne Verbindung zu Kleinanzeigen oder der Adevinta-Gruppe.
```

## Detailed description – English

```text
In Chrome and Edge, TagCheck reads open listings only after you agree to listing checks. It then sends listing IDs, hashes and basic details to api.tagcheck.info for scam alerts and price comparisons. Decline or withdraw in Settings to disable listing checks, feedback and connection tests. Firefox uses its own permissions. Chat and link checks run locally.

Once enabled, open a listing on kleinanzeigen.de. TagCheck automatically shows a traffic light, a trust score from 0 to 100 and the reasons behind it. A higher score means fewer warning signs. Even with a green light, take a look at the details.

• Compare prices. See what similar items cost. By default, TagCheck searches for similar listings when you open an ad. You can turn off automatic comparisons.
• Check photos and text. Find out if other sellers use similar photos or passages. A match alone does not prove that someone copied the listing.
• Spot risky payment requests. TagCheck looks for advance payment, pressure to act quickly and some disguised requests for PayPal payments without buyer protection.
• Assess the seller. Account age, ratings and other listings help put the findings in context.
• Check a chat (beta). Choose “Check current conversation” in the extension menu. TagCheck checks the loaded messages in the open Kleinanzeigen conversation once. Your own messages provide context. Open the details to see which messages were flagged and why. Protected images stay closed. When TagCheck recognises a protected image with accompanying text, you can choose to check text messages only.
• You can also paste text or select up to twelve screenshots. Review the recognised text and senders. All chat processing runs locally. TagCheck does not send your chat data or keep a chat history.

Copy a short summary from the panel or extension menu. Rate an assessment just below the score. Use “Feedback & ideas” to reach the project even when no listing is open.

For comparisons, TagCheck sends the listing ID, hashes of photos, text and seller details, and facts such as price, category and the first two postcode digits to api.tagcheck.info. Contributing data for future comparisons is optional and off by default. You can compare without sharing. Results stay in the current browser session. Encrypted listing and seller request limits persist in the same profile as the key. Searches and seller page requests use your Kleinanzeigen session. Photo requests omit cookies. Market queries include a hash of the search. If you opt in to sharing, TagCheck may also receive the median and count. When you send assessment feedback, the developer receives a snapshot including the title and description, the assessment, browser type, TagCheck version and any comment for manual review. “Feedback & ideas” sends only the category and message you submit. The developer can read your message. Daily cleanup targets assessment reports 180 days after the last submission and suggestions from day 179. Listing titles and descriptions can include contact details. TagCheck uses IP hashes to prevent abuse.

Only clicking Google Lens, TinEye or Bing shares the image URL with that search provider. No TagCheck account is required. Direct import requires you to be signed in to Kleinanzeigen. No ads or tracking. Available in German and English, with light and dark themes.

The automated assessment is not proof and cannot guarantee safety. TagCheck is an independent private project unaffiliated with Kleinanzeigen or the Adevinta group.
```

## Versionshinweise 2.0.2

**Deutsch**

```text
In Chrome und Edge entscheidest du vor der Anzeigenprüfung, ob du sie erlaubst. Du kannst jederzeit widerrufen. Das Speichern für künftige Vergleiche ist in allen Browsern zunächst aus. Die Abfrage bleibt bei erlaubter Prüfung aktiv. Such- und Prüfergebnisse bleiben höchstens bis zum Sitzungsende. Das Update entfernt alte Ergebnisse und verschlüsselt die verbleibenden Abrufpausen. Die lokale Chatprüfung bleibt verfügbar.
```

**English**

```text
In Chrome and Edge, choose whether to enable listing checks before they start. You can withdraw at any time. Contributing to future comparisons is off by default in all browsers. Enabled checks still request comparisons. Search and check results last at most until the browser session ends. The update removes old results and encrypts remaining request limits. Local chat checks remain available.
```

**Nur bei Firefox an die jeweilige Beschreibung und die Versionshinweise anhängen**

- DE – In Firefox kannst du Freitext und technische Angaben für freiwillige Rückmeldungen getrennt freigeben. Die lokale Chatprüfung und die Anzeigenprüfung funktionieren ohne diese optionalen Freigaben. In privaten Firefox-Fenstern ist TagCheck deaktiviert.
- EN – In Firefox, you can separately allow free text and technical details for optional feedback. Local chat checks and listing checks work without these optional permissions. TagCheck is disabled in private Firefox windows.

## Datenschutz und Berechtigungen

**Einzelzweck / Single purpose**

TagCheck hilft, Betrugsrisiken bei Kleinanzeigen zu erkennen. Es erklärt Warnsignale in geöffneten Anzeigen und in Links, Nachrichten und Screenshots, die du zur lokalen Prüfung auswählst.

```text
TagCheck helps users spot scams on Kleinanzeigen by explaining warning signs in open listings and in links or messages they choose to check locally, including selected screenshots.
```

| Manifest | Begründung DE | Justification EN |
|---|---|---|
| `storage` | Speichert Einstellungen und Abrufsperren lokal. Ergebnisse und Bewertungsmerker bleiben im Sitzungsspeicher. | Stores preferences and request limits locally. Results and rating markers use session storage. |
| `https://www.kleinanzeigen.de/*` | Liest die geöffnete Anzeige, zeigt das Panel an und lädt bei Bedarf Vergleichsangebote und weitere Anzeigen des Verkäufers. Liest auf Klick die geladenen Nachrichten der offenen Unterhaltung für die lokale Prüfung. | Reads the open listing, displays the result panel and loads comparable offers and public listings by the seller when needed. On explicit request, reads loaded messages in the open conversation for local review. |
| `https://img.kleinanzeigen.de/*` | Lädt Angebotsbilder und Vorschaubilder für den lokalen Fotovergleich. | Loads listing and preview images to calculate perceptual hashes locally for comparisons. |

Für Chrome im Feld für Hostzugriff bei Bedarf beide Hostbegründungen zusammen übernehmen. Das Content Script ist auf www.kleinanzeigen.de beschränkt. Es erkennt dort Anzeigenwechsel und unterstützt nach Klick den Import im offenen Chat. Das Bild-Subdomain-Recht erlaubt die benötigten Fotoabrufe. Der API-Abgleich nutzt HTTPS und CORS ohne zusätzliches Hostrecht. Keine Berechtigung für Chronik, Cookies, alle Seiten oder Zwischenablage. Der Browser kann bei Seitenabrufen vorhandene Kleinanzeigen-Cookies mitsenden.

Kein extern geladener Code. Der feste Server liefert Daten als JSON. Kein zusätzlicher
Hostzugriff auf alle Seiten. Die Kopie erfolgt auf Klick ohne zusätzliche Manifestberechtigung.

**Angaben zur Datenverwendung für die Prüfer**

```text
The chat check processes messages imported on request from the open conversation, pasted text and selected screenshots locally. It neither uploads them nor keeps a chat history. Recognised protected attachments stay closed and are excluded from text checks. Only a summary is copied on request. TagCheck compares pseudonymous hashes and listing metadata with https://api.tagcheck.info. In Chrome and Edge, automatic listing checks and feedback require prior in-product consent. Firefox uses its native permissions. Contribution to the comparison database is opt-in. The extension keeps results in session storage and encrypts per-listing and per-seller cooldowns in the profile. Listing IDs identify visited listings. Listing records are due for cleanup 365 days after the last shared check. Price checks use title words on Kleinanzeigen and hashed queries on TagCheck. Market reports include median and count when sharing is enabled. Voluntary assessment reports include a listing snapshot, score, reasons, selection, client type, version and optional comment. The separate Feedback & ideas form sends only category and message. Only explicit submissions allow the developer to review the supplied data. Daily cleanup targets reports 180 days after the last submission and suggestions from day 179. A salted IP hash helps limit abuse. External reverse image searches send the image URL to the provider only when clicked. No sale, advertising, tracking or credit scoring. See https://tagcheck.info/datenschutz.html#en for details.
```

### Chrome Web Store und Edge über denselben Artikel · M2.21

Im [Dashboard](https://chrome.google.com/webstore/devconsole) nur den vorhandenen Artikel `bndojpogdagfkjfcdjjapgdmgllpmllm` verwenden. Der [öffentliche Eintrag](https://chromewebstore.google.com/detail/tagcheck/bndojpogdagfkjfcdjjapgdmgllpmllm) nannte beim Abgleich am 26.12.2026 für 2.0.1 nur **Web history** und **Website content**. Die Beschreibung ordnete die Chatprüfung noch allein Android zu. Die ausgelieferte Erweiterung kann Chats bereits lokal prüfen. Das angemeldete Formular wurde nicht eingesehen. Edge nutzt diesen Artikel.

#### Berichtigung für die öffentliche 2.0.1 vor dem Update

Nach gesonderter Freigabe den veralteten Android-Exklusivhinweis ersetzen und die Datenschutzangaben auch für den laufenden Artikel korrigieren. Bis zur Auslieferung von 2.0.2 weder deren Freigabedialog noch Sitzungsspeicherung versprechen.

> TagCheck 2.0.1 prüft geöffnete Anzeigen automatisch. Zum Vergleich gehen Anzeigen-IDs, Prüfsummen und Eckdaten an TagCheck. Die Speicherung für zukünftige Vergleiche ist voreingestellt und abschaltbar. Die Abfragen laufen dann weiter. Ergebnisse können im Browserprofil erhalten bleiben. Chats und Screenshots prüfst du auf Wunsch lokal. Nur wenn du eine Bewertung sendest, erhält der Entwickler zur manuellen Prüfung auch die Anzeigenkopie mit Titel und Beschreibung, Ergebnis, Browsertyp, Version und ggf. Kommentar. Texte können Kontaktdaten enthalten. Bei „Feedback & Ideen“ kann er deine Kategorie und Nachricht lesen.

> TagCheck 2.0.1 automatically checks open listings. TagCheck receives listing IDs, hashes and basic details for comparisons. Storage for future comparisons is on by default. You can disable contributions while keeping comparison requests active. Results can persist in your browser profile. You can check chats and screenshots locally on request. Only if you submit assessment feedback does the developer also receive a snapshot with title and description, result, browser type, version and any comment for manual review. Text may include contact details. With “Feedback & ideas”, the developer can read the category and message you submit.

#### Privacy practices für 2.0.2

M2.27 ersetzt den Haken mit nachträglichem Speichern durch eine sofortige Wahl in den Einstellungen. Chrome und Edge bieten sie nach der allgemeinen Freigabe an. Firefox behält seine nativen Rechte. „Nein danke“ erlaubt weiterhin den Abgleich. Nur „Ja, ich möchte beitragen“ erlaubt neue Beiträge. „Beiträge beenden“ wirkt für die Zukunft. Ein altes Standard-Ja zählt nicht.

Nach [Privacy Practices](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy) bleibt die nachstehende Kategorienprüfung erforderlich. Die Auswahl fügt weder Empfänger noch Berechtigungen oder Datentypen hinzu. Keine Kategorie wegen des neuen Standards streichen. Auch bei Nein werden Anzeigen-IDs, Prüfsummen, Eckdaten und technische Verbindungsdaten verarbeitet. Bei Ja kommen ggf. Satzprüfsummen anderer Anzeigen und Marktpreismeldungen hinzu. Rückmeldungen separat prüfen. Portal, öffentliche Datenschutzerklärung und sichtbare Hinweise vor Einreichung abgleichen.

[Google-Formularhilfe](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy) und [Hinweise zu unzutreffenden Angaben](https://developer.chrome.com/docs/webstore/troubleshooting/). Obigen Einzelzweck, die drei Manifestbegründungen und die Datenschutz-URL verwenden. Im geprüften Stand ist **Remote code → No** zutreffend. OCR einschließlich WASM ist gebündelt. Die API liefert Daten. **Nutzerdaten werden verarbeitet.** Die folgenden Vorschläge gelten fachlich auch für 2.0.1. Erst mit dem Wortlaut der tatsächlichen Felder und dem endgültigen Paket abgleichen. Auch ausschließlich lokale Verarbeitung offenlegen. Keine Kategorie allein wegen denkbarer Inhalte beliebiger Freitexte ankreuzen.

| Feld | Zuordnung und Abgrenzung |
|---|---|
| Web history | Angeben. Anzeigen-ID, Seitenadresse und Vergleichsabrufe zeigen besuchte Angebote. Kein Zugriff auf die gesamte Chronik. |
| Website content | Angeben. Anzeigen, Fotos, Verkäuferseiten, Suchergebnisse und abgeleitete Prüfsummen. Eine freiwillige Bewertungsmeldung enthält auch Titel und Beschreibung. |
| Personally identifiable information | Angeben. Verkäufername und Nutzernummer lokal, verknüpfbare Kennungen und pseudonyme Hashes. Kontaktangaben können in eingesandten Anzeigentexten stehen. |
| Location | Angeben. Ort und PLZ der Anzeige lokal, PLZ-Anfang beim Abgleich, Verbindungs-IP am Server und daraus gebildete Prüfsummen. Keine GPS-Ortung des Nutzers. |
| Personal communications | Angeben. Ausgewählte Chats und OCR lokal. Freiwillige Kommentare und Ideen gehen beim Absenden an den Entwickler. |
| Financial and payment information | Zahlungsanforderungen und Ablehnungen werden im Chat gezielt als Ereignisse verarbeitet. Lokale Verarbeitung offenlegen und bei Erfassung von Zahlungsinformationen im Feld angeben. Angebotspreise allein belegen keine Kontodaten. Kein Kontozugriff. |
| Authentication information | Felddefinition prüfen. Die lokale Prüfung erkennt Aufforderungen zur Herausgabe von Codes. Ausgewählte Texte oder Bilder können echte Codes enthalten. Keine Anmeldung bei TagCheck, keine Extraktion von Passwörtern oder Cookie-Werten. Ein Stichworttreffer allein belegt keine Erhebung von Zugangsdaten. |
| User activity | Keine Verhaltensaufzeichnung von Maus, Tasten oder Scrollen. Freiwillige Bewertungsentscheidung und technische Abrufzeiten offenlegen. Nur zuordnen, wenn das Portal diese Interaktionen einschließt. |
| Health information | Keine vorgesehene Verarbeitung von Gesundheitsmerkmalen. Kein Haken allein aufgrund frei wählbarer Texte. |

Offene Feldgrenzen vor Bestätigung anhand der aktuellen Hilfetexte klären, bei Bedarf über den Store-Support mit synthetischen Beispielen. Prüferhinweise ersetzen keine zutreffende Auswahl.

#### Offenlegung und Zugriff

1. [Disclosure Requirements](https://developer.chrome.com/docs/webstore/program-policies/disclosure-requirements) verlangen vor Installation eine hervorgehobene Information und aktive informierte Zustimmung. Änderungen bei Updates deutlich erklären. Den tatsächlichen Installationsweg und die Einwilligung dokumentieren. M2.20 belegt den Ablauf **nach** Installation im Testprofil. Offene Abgrenzung des Store-Installationsablaufs mit Google klären, wenn dort kein entsprechender Nachweis möglich ist.
2. [User Data FAQ 3, 7–10, 14](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) verlangen auch in der Produktoberfläche eine aktive Wahl vor der betroffenen Verarbeitung. Store-Text und Datenschutzlink allein reichen nicht. M2.19 sperrt die Anzeigenverarbeitung bis zur Zustimmung. Die lokale Bereinigung alter Daten startet bereits beim Worker-Start. Beim Wechsel von der öffentlichen 2.0.1 zusätzlich prüfen, ob der Nutzer die geänderten Voreinstellungen und den Wegfall alter Ergebnisse rechtzeitig erfährt. Chatimport, lokale OCR, externe Bildersuche und beide Sendeaktionen mit ihren eigenen Hinweisen und Auslösern abgleichen.
3. [Limited Use](https://developer.chrome.com/docs/webstore/program-policies/limited-use) gilt auch für abgeleitete Daten. Nur erforderliche Verwendung und Weitergabe zur Betrugswarnung und deren Verbesserung, einschließlich notwendigem Betrieb, oder eine konkret belegte Ausnahme. Keine Verwendung für Werbung, Handel mit Daten, Bonitäts- oder Kreditentscheidungen. Die drei Portalzusicherungen zu Weitergabe, Zweckbindung und Kreditnutzung erst nach Prüfung des realen Betriebs bestätigen.
4. Ein Mensch darf die konkret zur Prüfung freigegebene Einsendung lesen. Bei Bewertung vor „Senden“ Momentaufnahme, Ergebnis, Client, Version, Auswahl und optionalen Kommentar erklären. Bei „Feedback senden“ nur Kategorie und Nachricht zur Prüfung freigeben. Kein allgemeines Leserecht für andere Rohdaten, Logs, Exporte oder Sicherungen. Andere Zugriffe einzeln begründen, etwa notwendige Missbrauchsabwehr, gesetzliche Pflicht oder intern verwendete aggregierte und anonymisierte Daten. Betreiber muss tatsächliche Leser, Dienstleister und Zwecke bestätigen.
5. [Datenschutzrichtlinie](https://developer.chrome.com/docs/webstore/program-policies/privacy) mit allen tatsächlichen Empfängern, Fristen, Datenwegen und Speichergrenzen abgleichen. Starke Verschlüsselung gespeicherter Nutzerdaten ist nach FAQ 9 gesondert nachzuweisen. AES für Abrufpausen im Profil deckt weder den gesamten Profilinhalt noch die Serverbestände ab. [Offene Punkte und Reihenfolge](M2.21.md).

#### Mozilla Add-ons

- Bestehender [gelisteter AMO-Eintrag](https://addons.mozilla.org/firefox/addon/tagcheck-scam-alerts/), ID `tagcheck@schmutzskuz`. **Datenübermittlung ja**. Datenschutzerklärung aktualisieren. [Native Freigabe](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/) ab Firefox Desktop 140 und Android 142. In beiden Manifesten der Versionen 2.0.0 und 2.0.1 erforderlich `websiteContent` und `browsingActivity`, optional `personalCommunications` für Nachrichten und Kommentare und `technicalAndInteraction` für Client und Version bei Bewertungsmeldungen. Kommentar zur Bewertung benötigt beide. Widerruf in den Einstellungen oder about:addons. Private Fenster ausgeschlossen.
- Lokale Chatprüfung ohne externe Übermittlung braucht dafür keine neue Datenfreigabe. Die PLZ gehört zur Anzeige, die erzeugte Suchanfrage stammt aus der Anzeige, nicht aus der Suchchronik. Kontaktangaben im freiwillig gesendeten Anzeigentext bleiben ein Grenzfall. Mit AMO die Zuordnung unter Website-Inhalte gegenüber einer zusätzlichen Freigabe für `personallyIdentifyingInfo` klären, bevor Vollständigkeit zugesichert wird. Bei erforderlicher Zusatzfreigabe oder Redaktion von Feldern Paket erneut entscheiden.
- [Mozilla-Prüfbarkeit, Abschnitt 3](https://extensionworkshop.com/documentation/publish/add-on-policies/) verlangt Testzugang, sobald eine Funktion ein Konto braucht. Die anonymisierte lokale Umgebung prüft Import, Rollen, Bedienung und Fehlerpfade, aber keine tatsächliche Sitzung auf der Plattform. Quelle und Test ersetzen den Testzugang ohne ausdrückliche Mozilla-Bestätigung nicht. Im vertraulichen Prüferkanal einen vom Plattformbetreiber erlaubten, isolierten Testzugang mit ausschließlich erfundenen Daten vorsehen oder vorher schriftlich die Alternative bestätigen lassen. Kein Privatkonto, keine fremden Konten und keine echten Unterhaltungen.
- **Anfrage vor der Einreichung** für die vertrauliche Klärung, bislang nicht versandt.

> Direct import requires a signed-in Kleinanzeigen conversation. Can you explicitly accept our reproducible local Firefox test with synthetic conversations in place of testing credentials for this feature? It exercises the submitted extension with intercepted pages and no real messages. Also, assessment reports intentionally submitted by users include listing titles and descriptions that may contain seller contact details. Does websiteContent cover those fields or do you require a separate personallyIdentifyingInfo permission?


### Separat freizugebende Ergänzung der öffentlichen Datenschutzerklärung

[Google verlangt eine ausdrückliche Limited-Use-Erklärung](https://developer.chrome.com/docs/webstore/program-policies/limited-use).
Den folgenden Wortlaut nur nach bestätigter Einhaltung in beiden Sprachfassungen beider Domains
veröffentlichen und direkt verifizieren. Im AMO-Text bei Bedarf die vollständige
aktualisierte Datenschutzerklärung einfügen. Diese Vorlage allein genügt nicht.

> Die Nutzung und Weitergabe der durch die TagCheck-Erweiterung erhaltenen Nutzerdaten entspricht der Chrome Web Store User Data Policy einschließlich der Anforderungen zur eingeschränkten Nutzung (Limited Use).

> TagCheck’s use and transfer of user data received through the extension complies with the Chrome Web Store User Data Policy, including the Limited Use requirements.

### Chrome · Test instructions

Für das [vertrauliche Prüferfeld](https://developer.chrome.com/docs/webstore/cws-dashboard-test-instructions) diesen Kurztext verwenden. Keine Zugangsdaten in Unterlagen oder ZIPs. Bei nötigem Zugriff auf einen angemeldeten Chat nur einen zulässigen Testweg mit erfundenen Daten nutzen.

```text
No TagCheck account required. In Settings decline listing checks. Open a Kleinanzeigen listing and verify no check starts. In the popup select Check chat, paste “Nur PayPal Freunde und Familie” and run the local check. In Settings choose Agree and check listings, then select No thanks. Verify that contributions remain off. Open a listing on www.kleinanzeigen.de. Inspect the panel and pricing. Cancel the feedback form before sending. Withdraw consent and verify automatic checks stop. Direct chat import requires a signed-in Kleinanzeigen test conversation. Click Check current conversation to read loaded messages once. Protected images remain closed. No upload of chat content.
```

### Mozilla · Reviewer notes

```text
Use Firefox’s native permissions. Leave “Contribute data to future comparisons” unchecked. Open a listing on www.kleinanzeigen.de and grant site access if prompted. The panel appears automatically. Expand the reasons and copy the result. Both rating buttons below the score require confirmation before sending the snapshot for human review. Cancel to avoid sending. In Firefox, optional permissions are in TagCheck settings. Feedback messages require personalCommunications and assessment reports require technicalAndInteraction for browser type and extension version. A commented report requires both. Listing checks work without either. Private Firefox windows are excluded. In the extension menu, open Feedback & ideas and cancel to avoid submitting data. No TagCheck account is needed. The comparison endpoint is fixed.

Open the chat check (beta) from the extension menu. For direct import, use a test conversation on www.kleinanzeigen.de (requires a Kleinanzeigen login). Click “Check current conversation” to read loaded text messages once from the original tab. Check the summary in the popup and open “View details and messages” to review the same snapshot with explanations. The transfer is in memory only, bound to the new tab and consumed once within 15 seconds. Reloading the tab cannot retrieve the messages again. For a supported protected image with accompanying text, verify the unchecked count, choose “Check text messages only” and look for “Image attachment not checked” in the details. There is no need to open the image. Your own messages provide context. No chat monitoring or automatic loading. Unknown layouts including unsupported system cards stop import. To test without signing in, choose “Paste text or check screenshots”, then paste "Nur PayPal Freunde und Familie" or select a PNG screenshot containing that sample. The example flags payment without buyer protection. Review OCR text and senders, then run the check. The worker loads only bundled files. There is no remote code, upload or persistent history for chats. wasm-unsafe-eval allows local WebAssembly for OCR.

The Firefox source archive includes a local functional test for direct import with synthetic conversations. After the build below, leave TAGCHECK_RC and TAGCHECK_VORVERSION unset. Set TAGCHECK_FIREFOX to the absolute path of the Firefox executable (tested on Windows x64 with Firefox 162.0). Run node tests/firefox.cjs from the extracted source directory. The test starts a disposable headless profile, uses WebDriver BiDi to intercept requests and checks sender roles, message order, supported cards, blocked unknown layouts, details handoff and clearing on exit. Expect the final passed count to equal the total. No real conversations are accessed. This does not test the live sign-in.

For Firefox, extract the source ZIP and run node build.mjs --browser with Node.js 26.13.0 and TAGCHECK_RC unset. No installation or network required. Compare dist/tagcheck-firefox.zip with the submitted Firefox package. See README.md. TagCheck sources are readable. The following third-party files in chat/ocr are unchanged. The build verifies SHA-256 hashes. Licences and notices are in LICENSE.txt and QUELLEN.txt.
https://github.com/naptha/tesseract.js-core/tree/v6.1.2
https://raw.githubusercontent.com/naptha/tesseract.js-core/v6.1.2/tesseract-core-lstm.js
https://raw.githubusercontent.com/naptha/tesseract.js-core/v6.1.2/tesseract-core-lstm.wasm
https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/deu.traineddata
https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/eng.traineddata
```
