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
In Chrome und Edge entscheidest du zuerst in den Einstellungen, ob du die Anzeigenprüfung und Feedback erlaubst. Du kannst jederzeit widerrufen. Firefox verwendet seine eigenen Datenfreigaben. Chat und Links kannst du lokal prüfen.

Öffne nach der Freigabe eine Anzeige auf kleinanzeigen.de. TagCheck zeigt dir automatisch eine Ampel, einen Vertrauens-Score von 0 bis 100 und die Gründe für die Einschätzung. Je höher der Score, desto weniger Warnsignale hat TagCheck gefunden. Auch bei Grün lohnt sich ein Blick auf die Details.

• Preis vergleichen. Sieh nach, wie viel ähnliche Angebote kosten. TagCheck sucht standardmäßig beim Öffnen einer Anzeige nach ähnlichen Angeboten. Du kannst diese Automatik abschalten.
• Fotos und Text prüfen. Erfahre, ob andere Verkäufer ähnliche Fotos oder Textpassagen verwenden. Ähnlichkeit allein beweist keine Kopie.
• Zahlungsrisiken erkennen. TagCheck achtet etwa auf Vorkasse, Zeitdruck und verschleierte Aufforderungen zur PayPal-Zahlung ohne Käuferschutz.
• Verkäufer einschätzen. Kontoalter, Bewertungen und weitere Angebote helfen, Hinweise einzuordnen.
• Chat prüfen (Beta). Wähle im Erweiterungsmenü „Aktuelle Unterhaltung prüfen“. TagCheck prüft einmalig die geladenen Nachrichten der offenen Kleinanzeigen-Unterhaltung. Eigene Beiträge liefern Kontext. In den Details siehst du, welche Nachrichten auffallen und warum. Geschützte Bilder bleiben geschlossen. Bei erkannten Bildkarten mit Begleittext entscheidest du, ob du nur die Texte prüfen möchtest.
• Du kannst auch Text einfügen oder bis zu zwölf Screenshots auswählen. Kontrolliere den erkannten Text und die Absender. Die Chatprüfung läuft lokal. TagCheck überträgt die Chatdaten nicht und legt keinen Chatverlauf an.

Kopiere eine Kurzfassung im Panel oder im Erweiterungsmenü. Direkt unter dem Score kannst du eine Bewertung kommentieren. Über „Feedback & Ideen“ erreichst du das Projekt auch ohne geöffnete Anzeige.

Für den Abgleich sendet TagCheck die Anzeigennummer, Prüfsummen von Bildern, Text und Verkäuferangaben sowie Eckdaten wie Preis, Kategorie und die ersten beiden PLZ-Ziffern an api.tagcheck.info. Das Speichern dieser Daten für künftige Vergleiche ist freiwillig und zunächst aus. Die Abfrage funktioniert auch ohne Teilen. Ergebnisse bleiben in der laufenden Browsersitzung. Beim Preisvergleich sucht TagCheck mit Titelwörtern auf Kleinanzeigen. Bei aktivierter Speicherung können auch Marktpreisstatistiken mit einer Prüfsumme der Suchbegriffe an TagCheck gehen. Erst wenn du eine Bewertung sendest, erhält der Entwickler zur manuellen Prüfung auch Titel, Beschreibung, Prüfergebnis, Browsertyp, TagCheck-Version und gegebenenfalls deinen Kommentar. „Feedback & Ideen“ sendet nur deine Kategorie und Nachricht. Der Entwickler kann deine Nachricht lesen. Die tägliche Bereinigung erfasst Bewertungsmeldungen nach 180 Tagen seit der letzten Einsendung und Ideen ab 179 Tagen. Titel und Beschreibung können Kontaktangaben enthalten. TagCheck verwendet IP-Prüfsummen zum Schutz vor Missbrauch.

Erst beim Klick auf Google Lens, TinEye oder Bing wird die Bildadresse an den gewählten Suchdienst übergeben. Du brauchst kein TagCheck-Konto. Für den Direktimport musst du bei Kleinanzeigen angemeldet sein. Keine Werbung, kein Tracking. Deutsch und Englisch, helle und dunkle Ansicht.

Die automatische Einschätzung ist kein Beweis und garantiert keine Sicherheit. TagCheck ist ein unabhängiges privates Projekt ohne Verbindung zu Kleinanzeigen oder der Adevinta-Gruppe.
```

## Detailed description – English

```text
In Chrome and Edge, first choose in Settings whether to allow listing checks and feedback. You can withdraw at any time. Firefox uses its own data permissions. Chat and link checks run locally.

Once enabled, open a listing on kleinanzeigen.de. TagCheck automatically shows a traffic light, a trust score from 0 to 100 and the reasons behind it. A higher score means fewer warning signs. Even with a green light, take a look at the details.

• Compare prices. See what similar items cost. By default, TagCheck searches for similar listings when you open an ad. You can turn off automatic comparisons.
• Check photos and text. Find out if other sellers use similar photos or passages. A match alone does not prove that someone copied the listing.
• Spot risky payment requests. TagCheck looks for advance payment, pressure to act quickly and some disguised requests for PayPal payments without buyer protection.
• Assess the seller. Account age, ratings and other listings help put the findings in context.
• Check a chat (beta). Choose “Check current conversation” in the extension menu. TagCheck checks the loaded messages in the open Kleinanzeigen conversation once. Your own messages provide context. Open the details to see which messages were flagged and why. Protected images stay closed. When TagCheck recognises a protected image with accompanying text, you can choose to check text messages only.
• You can also paste text or select up to twelve screenshots. Review the recognised text and senders. All chat processing runs locally. TagCheck does not send your chat data or keep a chat history.

Copy a short summary from the panel or extension menu. Rate an assessment just below the score. Use “Feedback & ideas” to reach the project even when no listing is open.

For comparisons, TagCheck sends the listing ID, hashes of photos, text and seller details, and facts such as price, category and the first two postcode digits to api.tagcheck.info. Contributing data for future comparisons is optional and off by default. You can compare without sharing. Results stay in the current browser session. Price checks search Kleinanzeigen using words from the title. With storage enabled, TagCheck may also receive market statistics with a hash of the search terms. When you send assessment feedback, the developer receives a snapshot including the title and description, the assessment, browser type, TagCheck version and any comment for manual review. “Feedback & ideas” sends only the category and message you submit. The developer can read your message. Daily cleanup targets assessment reports 180 days after the last submission and suggestions from day 179. Listing titles and descriptions can include contact details. TagCheck uses IP hashes to prevent abuse.

Only clicking Google Lens, TinEye or Bing shares the image URL with that search provider. No TagCheck account is required. Direct import requires you to be signed in to Kleinanzeigen. No ads or tracking. Available in German and English, with light and dark themes.

The automated assessment is not proof and cannot guarantee safety. TagCheck is an independent private project unaffiliated with Kleinanzeigen or the Adevinta group.
```

## Versionshinweise 2.0.1

**Deutsch**

```text
In Chrome und Edge aktivierst du die Anzeigenprüfung in den Einstellungen. Das Speichern von Vergleichsdaten ist in allen Browsern zunächst aus.
Mit „Chat prüfen“ (Beta) prüfst du auf Klick die geladenen Nachrichten deiner offenen Kleinanzeigen-Unterhaltung. Die Detailansicht markiert Warnsignale und erklärt sie. Geschützte Bilder bleiben ungeprüft. Du kannst nur den Text prüfen, Text einfügen oder Screenshots lokal auslesen und korrigieren. TagCheck speichert keinen Chatverlauf.
```

**English**

```text
In Chrome and Edge, enable listing checks in Settings. Contributing comparison data is off by default in all browsers.
Use “Check chat” (beta) to check the loaded messages in your open Kleinanzeigen conversation on request. The details highlight warning signs and explain them. Protected images are not analysed. You can check text only, paste a message or review text recognised locally from screenshots. TagCheck keeps no chat history.
```

**Nur bei Firefox an die jeweilige Beschreibung und die Versionshinweise anhängen**

- DE – In Firefox kannst du Freitext und technische Angaben für freiwillige Rückmeldungen getrennt freigeben. Die lokale Chatprüfung und die Anzeigenprüfung funktionieren ohne diese optionalen Freigaben. In privaten Firefox-Fenstern ist TagCheck deaktiviert.
- EN – In Firefox, you can separately allow free text and technical details for optional feedback. Local chat checks and listing checks work without these optional permissions. TagCheck is disabled in private Firefox windows.

## Datenschutz und Berechtigungen

**Einzelzweck / Single purpose**

```text
TagCheck helps users spot scams on Kleinanzeigen by explaining warning signs in open listings and in messages they choose to import, paste or provide as screenshots for local analysis.
```

| Manifest | Begründung DE | Justification EN |
|---|---|---|
| `storage` | Speichert Einstellungen und Abrufsperren lokal. Ergebnisse und Bewertungsmerker bleiben im Sitzungsspeicher. | Stores preferences and request limits locally. Results and rating markers use session storage. |
| `https://www.kleinanzeigen.de/*` | Liest die geöffnete Anzeige, zeigt das Panel an und lädt bei Bedarf Vergleichsangebote und weitere Anzeigen des Verkäufers. Liest auf Klick die geladenen Nachrichten der offenen Unterhaltung für die lokale Prüfung. | Reads the open listing, displays the result panel and loads comparable offers and public listings by the seller when needed. On explicit request, reads loaded messages in the open conversation for local review. |
| `https://img.kleinanzeigen.de/*` | Lädt Angebotsbilder und Vorschaubilder für den lokalen Fotovergleich. | Loads listing and preview images to calculate perceptual hashes locally for comparisons. |

Kein extern geladener Code. Der feste Server liefert Daten als JSON. Kein zusätzlicher
Hostzugriff auf alle Seiten. Die Kopie erfolgt auf Klick ohne zusätzliche Manifestberechtigung.

**Angaben zur Datenverwendung für die Prüfer**

```text
The chat check processes messages imported on request from the open conversation, pasted text and selected screenshots locally. It neither uploads them nor keeps a chat history. Recognised protected attachments stay closed and are excluded from text checks. Only a summary is copied on request. TagCheck compares pseudonymous hashes and listing metadata with https://api.tagcheck.info. In Chrome and Edge, automatic listing checks and feedback require prior in-product consent. Firefox uses its native permissions. Contribution to the comparison database is opt-in. The extension keeps results in session storage and encrypts per-listing and per-seller cooldowns in the profile. Listing IDs identify visited listings. Listing records are due for cleanup 365 days after the last shared check. Price checks use title words on Kleinanzeigen and hashed queries on TagCheck. Market reports include median and count when sharing is enabled. Voluntary assessment reports include a listing snapshot, score, reasons, selection, client type, version and optional comment. The separate Feedback & ideas form sends only category and message. Only explicit submissions allow the developer to review the supplied data. Daily cleanup targets reports 180 days after the last submission and suggestions from day 179. A salted IP hash helps limit abuse. External reverse image searches send the image URL to the provider only when clicked. No sale, advertising, tracking or credit scoring. See https://tagcheck.info/datenschutz.html#en for details.
```

### Portalabgleich M2.19 · Freigabe offen

**Vor der Einreichung** die Angaben im bereits bestehenden Eintrag korrigieren. Für den noch öffentlichen Stand 2.0.0 keine Chatfunktion versprechen. Nur für den öffentlichen Stand **2.0.0** gelten die beiden folgenden Absätze. Sie können die zu pauschalen Aussagen zu Texten und Verkäufern in beiden bisherigen Einträgen ersetzen. Die vollständigen Beschreibungen weiter oben sind für 2.0.1 bestimmt.

> Zum Vergleich übermittelt TagCheck Anzeigen-IDs, Prüfsummen und Eckdaten. Die Speicherung von Vergleichsdaten ist voreingestellt und abschaltbar. Nur eine bewusst gesendete Bewertungsmeldung enthält zusätzlich eine Momentaufnahme mit Titel und Beschreibung, Ergebnis, Browsertyp, Version und gegebenenfalls Kommentar. Texte können Kontaktangaben enthalten. Bei „Feedback & Ideen“ erhält der Entwickler die gewählte Kategorie und Nachricht. Der Entwickler kann deine Einsendungen zur Prüfung lesen. Die Anwendung nutzt IP-Prüfsummen zum Schutz vor Missbrauch.

> TagCheck sends listing IDs, hashes and listing details for comparison. Storage of comparison records is on by default and can be turned off. Only an assessment report you choose to send also includes a snapshot with the title and description, result, browser type, version and any comment. Text may contain contact details. “Feedback & ideas” sends the category and message you choose to submit. The developer can read your submissions for review. The service uses IP hashes to prevent abuse.

#### Chrome Web Store und Edge über denselben Artikel

1. Im [Dashboard](https://chrome.google.com/webstore/devconsole) den bestehenden Artikel mit ID `bndojpogdagfkjfcdjjapgdmgllpmllm` öffnen. Keine zweite Edge-Veröffentlichung. Bei einem separaten Microsoft-Eintrag würden die [Edge-Regeln](https://learn.microsoft.com/en-us/legal/microsoft-edge/extensions/developer-policies) und ein eigener Prüfvorgang gelten.
2. Unter [Privacy practices](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy) für 2.0.1 Einzelzweck, Begründungen und Datenschutz-URL von oben übernehmen. **Remote code → No**, Verarbeitung von Nutzerdaten **Yes**. Lokales WASM ist gebündelt. Die [öffentliche Fassung](https://chromewebstore.google.com/detail/tagcheck/bndojpogdagfkjfcdjjapgdmgllpmllm) nannte beim Abruf nur Web history und Website content. Das angemeldete Formular wurde nicht eingesehen.
3. Felder anhand folgender Zuordnung prüfen. Für sensible Randfälle ist dies eine vorsichtige Empfehlung zur Offenlegung und keine Behauptung, dass TagCheck gezielt Bank- oder Zugangsdaten erhebt.

| Feld | Auswahl für 2.0.1 und Grund |
|---|---|
| Web history | Ja. Welche Anzeigen geöffnet wurden, ist anhand von IDs und Links erkennbar |
| Website content | Ja. Texte, Bilder, Inhalte und abgeleitete Werte |
| Personally identifiable information | Ja. Verkäufername und Kennungen lokal, möglicher Kontakttext in Momentaufnahmen und Freitexten |
| Location | Ja. IP bei Netzwerkzugriffen und PLZ-Anfang der Anzeige. Kein GPS-Zugriff |
| Personal communications | Ja. Auch lokale Chats und OCR, zusätzlich freiwillige Kommentare und Nachrichten |
| User activity | Vorsorglich ja für bewusst übermittelte Bewertungsentscheidungen. Kein Mitschnitt von Tasten, Maus oder Scrollverhalten |
| Financial and payment information | Vorsorglich ja für Zahlungsereignisse und mögliche Zahlungsdaten in ausgewählten Nachrichten und Bildern. Kein Zugriff auf Bankkonten |
| Authentication information | Vorsorglich ja, soweit tatsächliche Codes in ausgewähltem Text oder Bildern verarbeitet werden. Keine Anmeldung bei TagCheck, kein Auslesen von Kennwortfeldern oder Cookie-Werten. Browser kann Sitzungscookies bei Kleinanzeigen mitsenden |
| Health information | Kein vorgesehenes Gesundheitsmerkmal. Keine gezielte Erhebung. Unbeabsichtigte Inhalte in beliebigem Freitext sind nicht sicher auszuschließen |

4. [Offenlegung](https://developer.chrome.com/docs/webstore/program-policies/disclosure-requirements) vor Installation und aktive informierte Zustimmung für die Nutzung von Nutzerdaten belegen. Nach [FAQ 3, 9 und 10](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) auch lokale Verarbeitung berücksichtigen und in der Produktoberfläche vor Verarbeitung deutlich informieren und Zustimmung einholen. Store-Text und Datenschutzerklärung allein reichen dafür nicht. Standardübertragung, Abgleich auch ohne Teilen und Speicherumfang erklären. Bei Änderungen der Datenpraxis bestehende Nutzer deutlich informieren. Bei engerer Felddefinition den konkreten Datenfluss im Prüferfeld erklären und Zweifelsfälle mit dem Store klären.
5. Die Zusicherungen zu Verkauf/Weitergabe, Zweckbindung und Kreditentscheidungen erst bestätigen, wenn der Betreiber alle tatsächlichen Zugriffe und Empfänger geprüft hat. Menschliche Einsicht nur mit konkreter Zustimmung zur jeweiligen Einsendung oder im engen erlaubten Ausnahmefall. Auch Zugriff auf Serverkopien, lokale Auswertungen und Sicherungen einbeziehen. Bis dahin keine Bestätigung oder Einreichung. Unter [Test instructions](https://developer.chrome.com/docs/webstore/cws-dashboard-test-instructions) den angemeldeten Direktimport getrennt vom Test ohne Anmeldung erklären.
6. **Technische Sperre** für die unbedingte Sicherheitszusage. Datenbank, Protokolle, alte Exporte und [lokale Caches](https://developer.chrome.com/docs/extensions/reference/api/storage) getrennt schützen. Browserprofil und `storage.local` belegen keine starke Verschlüsselung. M2.19 verwendet Sitzungsspeicher und gesondert verschlüsselte Abrufpausen. Grenzen und offene Nachweise siehe [Browser-Datenwege](M2.19.md). [Betriebsplan](DATENSCHUTZ-PRUEFUNG-2.0.1.md).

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

**Reviewer notes**

```text
Open a listing on www.kleinanzeigen.de and grant site access if prompted. The panel appears automatically. Expand the reasons and copy the result. Both rating buttons below the score require confirmation before sending the snapshot for human review. Cancel to avoid sending. In Firefox, optional permissions are in TagCheck settings. Feedback messages require personalCommunications and assessment reports require technicalAndInteraction for browser type and extension version. A commented report requires both. Listing checks work without either. Private Firefox windows are excluded. In the extension menu, open Feedback & ideas and cancel to avoid submitting data. No TagCheck account is needed. The comparison endpoint is fixed.

Open the chat check (beta) from the extension menu. For direct import, use a test conversation on www.kleinanzeigen.de (requires a Kleinanzeigen login). Click “Check current conversation” to read loaded text messages once from the original tab. Check the summary in the popup and open “View details and messages” to review the same snapshot with explanations. The transfer is in memory only, bound to the new tab and consumed once within 15 seconds. Reloading the tab cannot retrieve the messages again. For a supported protected image with accompanying text, verify the unchecked count, choose “Check text messages only” and look for “Image attachment not checked” in the details. There is no need to open the image. Your own messages provide context. No chat monitoring or automatic loading. Unknown layouts including unsupported system cards stop import. To test without signing in, choose “Paste text or check screenshots”, then paste "Nur PayPal Freunde und Familie" or select a PNG screenshot containing that sample. The example flags payment without buyer protection. Review OCR text and senders, then run the check. The worker loads only bundled files. There is no remote code, upload or persistent history for chats. wasm-unsafe-eval allows local WebAssembly for OCR.

The Firefox source archive includes a local functional test for direct import with synthetic conversations. After the build below, leave TAGCHECK_RC and TAGCHECK_VORVERSION unset. Set TAGCHECK_FIREFOX to the absolute path of the Firefox executable (tested on Windows x64 with Firefox 162.0). Run node tests/firefox.cjs from the extracted source directory. The test starts a disposable headless profile, uses WebDriver BiDi to intercept requests and checks sender roles, message order, supported cards, blocked unknown layouts, details handoff and clearing on exit. Expect the final passed count to equal the total. No real conversations are accessed. This does not test the live sign-in.

For Firefox, extract the source ZIP and run node build.mjs --browser with Node.js 26.13.0 and TAGCHECK_RC unset. No installation or network required. Compare dist/tagcheck-firefox.zip with the submitted Firefox package. See README.md. TagCheck sources are readable. The following third-party files in chat/ocr are unchanged. The build verifies SHA-256 hashes. Licences and notices are in LICENSE.txt and QUELLEN.txt.
https://github.com/naptha/tesseract.js-core/tree/v6.1.2
https://raw.githubusercontent.com/naptha/tesseract.js-core/v6.1.2/tesseract-core-lstm.js
https://raw.githubusercontent.com/naptha/tesseract.js-core/v6.1.2/tesseract-core-lstm.wasm
https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/deu.traineddata
https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/eng.traineddata
```
