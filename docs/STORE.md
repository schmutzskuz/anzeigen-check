# Texte für die Stores

Alles zum Reinkopieren in den Chrome Web Store und bei addons.mozilla.org (AMO). Wie man dort
hinkommt, steht in [VEROEFFENTLICHEN.md](VEROEFFENTLICHEN.md).

Datenschutzerklärung (Webseite): https://tagcheck.info/datenschutz.html
Screenshots (1280 × 800): `docs/store/1-gruen.png`, `2-gelb.png`, `3-rot.png`. Die Anzeigen darauf
sind unkenntlich gemacht (Fotos, Titel, Orte, Anzeigennummern, Verkäufer), damit kein echter
Verkäufer öffentlich als verdächtig erscheint.

---

## Name

- **Deutsch:** TagCheck – Betrugswarnung für Kleinanzeigen
- **English:** TagCheck – Scam alerts for classified ads

Im Manifest heißt die Erweiterung nur „TagCheck“; der Store zeigt den Namen aus dem Manifest. Den
Untertitel bringt die Kurzbeschreibung.

## Kurzbeschreibung (höchstens 132 Zeichen)

Der Chrome Web Store übernimmt sie aus dem Manifest (`appDescription`), sie steht schon drin.

- **Deutsch (129 Zeichen):**
  ```
  Betrugswarnung für Kleinanzeigen: prüft die geöffnete Anzeige auf typische Betrugsmerkmale und zeigt eine Ampel mit Begründungen.
  ```
- **English (128 characters):**
  ```
  Scam alerts for classified ads: checks the open Kleinanzeigen listing for signs of fraud and shows a traffic light with reasons.
  ```

## Ausführliche Beschreibung – Deutsch

```
TagCheck warnt vor Betrug auf Kleinanzeigen. Öffne eine Anzeige auf kleinanzeigen.de – oben rechts erscheint eine Ampel mit einem Vertrauens-Score von 0 bis 100 und den Gründen dafür.

Was TagCheck prüft:
• Preis: vergleicht automatisch mit ähnlichen Angeboten und warnt, wenn der Preis deutlich unter dem Marktpreis liegt – bei Neuware strenger, bei Defektem oder „für Bastler“ gar nicht.
• Fotos: weist auf ähnliche Bilder bei anderen Verkäufern und mögliche Herstellerfotos hin. Eine Ähnlichkeit beweist keine Kopie.
• Text: Kontaktdaten im Text, Vorkasse, „Freunde und Familie“, Zeitdruck, Mitleidsgeschichten, maschinelle Übersetzungen, Textbausteine, die auch andere Verkäufer nutzen, und eine zurückgehaltene Abholadresse mit Versand als Alternative.
• Verkäufer: sehr junge Konten, fehlende Bewertungen, allgemeine Namen wie „Privat“, möglicherweise gehackte Konten und neue Konten mit mehreren teuren Geräten.
• Entlastend: lange online, gesenkter Preis, viele eigene Fotos, etablierte Verkäufer, Abholung mit „Sicher bezahlen“.

Du kannst im Erweiterungsmenü einzelne Chatnachrichten beim Kaufen oder Verkaufen anhand fester Regeln prüfen. TagCheck liest keine Chats mit und speichert oder überträgt den eingegebenen Text nicht. Eine Kurzfassung des Ergebnisses kannst du kopieren. „Feedback & Ideen“ sendet nur nach deinem Klick die Kategorie und deine Nachricht an TagCheck, unabhängig von einer Anzeige. Speicherung für höchstens 180 Tage.

Unter jedem Foto: Rückwärts-Bildersuche bei Google Lens, TinEye und Bing mit einem Klick.

Datenschutz: Fotos und Verkäufernamen verlassen deinen Browser nicht, Anzeigentexte nur, wenn du eine Bewertung aktiv als „Passt“ oder „Falsch bewertet“ meldest. Für den Abgleich mit anderen Anzeigen werden nur Prüfsummen (Hashes) und wenige Angaben wie Preis und Kategorie übertragen. Kein Konto, keine Werbung, kein Tracking. Das Speichern lässt sich abschalten.

Die Einschätzung ist automatisch und kein Beweis. TagCheck ist ein privates Projekt und nicht mit Kleinanzeigen oder der Adevinta-Gruppe verbunden.
```

## Detailed description – English

```
TagCheck warns about scams on Kleinanzeigen. Open a listing on kleinanzeigen.de – a traffic light with a trust score from 0 to 100 and the reasons appears in the top right corner.

What TagCheck checks:
• Price: automatically compares with similar offers and warns if the price is well below the market price – stricter for new items, not at all for broken items or "for tinkerers".
• Photos: flags similar photos in other sellers’ listings and possible manufacturer shots. Similarity alone does not prove a copy.
• Text: contact details in the text, payment in advance, "friends and family", time pressure, sob stories, machine translation, text passages also used by other sellers, and a withheld pickup address with shipping as an alternative.
• Seller: very new accounts, missing ratings, generic names such as "Privat", possibly hacked accounts and new accounts with several expensive devices.
• In favour: online for a long time, reduced price, many own photos, established sellers, pickup with "Sicher bezahlen" (secure payment).

Paste an individual message into the extension menu to check it for common scam patterns when buying or selling. TagCheck does not monitor chats, store the message or send it to a server. You can copy a short summary. “Feedback & ideas” sends only the category and message you submit to TagCheck, independently of any listing. Messages are kept for up to 180 days.

Below every photo: reverse image search on Google Lens, TinEye and Bing with one click.

Privacy: photos and seller names never leave your browser; listing texts only when you actively report an assessment as “Looks right” or “Wrong assessment”. To compare with other listings, only checksums (hashes) and a few details such as price and category are transmitted. No account, no ads, no tracking. Storing can be switched off.

The assessment is automatic and not proof. TagCheck is a private project and is not affiliated with Kleinanzeigen or the Adevinta group. The interface is available in German and English.
```

## Kategorie

- **Chrome Web Store:** Lifestyle → Shopping
- **AMO:** Shopping (nur bei gelisteten Add-ons; bei „nicht gelistet“ fragt AMO nicht danach)

## Sprache

Standardsprache im Manifest ist Englisch (`default_locale: en`), Deutsch ist enthalten. Im Chrome
Web Store die deutsche Beschreibung unter „Deutsch“ und die englische unter „English“ eintragen.

---

## Begründung der Berechtigungen (Chrome: Reiter „Datenschutz“ → „Begründung der Berechtigungen“)

Jede Berechtigung einzeln eintragen:

**storage**
```
Stores the user's settings (language, automatic price check on/off, sharing on/off) and caches check results locally (server results for 24 hours, search results for up to 60 days) so that the same listing and the same search are not requested again.
```

**Hostberechtigung https://www.kleinanzeigen.de/***
```
The extension's single purpose is to check listings on kleinanzeigen.de. It needs access to read the listing the user has opened, to show the result panel on that page, to load one page of search results for the price comparison and, on a warning sign, the seller's public "all listings" page. It does not run on any other website.
```

**Hostberechtigung https://img.kleinanzeigen.de/***
```
Loads the photos of the opened listing and the preview photos of similar listings from Kleinanzeigen's image server to calculate perceptual hashes in the browser. This can identify similar photos across listings. The photos themselves are never transmitted.
```

**Remote-Code:** Nein. Die Erweiterung lädt und führt keinen fremden Code aus; der Server
liefert nur Daten (JSON).

## Datenschutz-Reiter (Chrome Web Store)

**Einzelzweck (Single purpose):**
```
TagCheck helps users spot signs of fraud on Kleinanzeigen. It checks the listing the user opens, explains the score on that page and can check individual messages pasted into the popup locally.
```

**Welche Nutzerdaten werden erhoben?** Ankreuzen:

- **Websiteinhalte** – Prüfsummen (Hashes) aus Fotos, Titel und Beschreibung der geöffneten
  Anzeige sowie Preis, Kategorie und die ersten zwei Ziffern der Postleitzahl der Anzeige.
- **Webprotokoll** – die Nummer der geöffneten Kleinanzeigen-Anzeige wird für den Abgleich
  übertragen.

**Vor Einreichung von 2.0 prüfen** – Beide freiwilligen Freitextwege in den Angaben zur Datennutzung
berücksichtigen. Bei einer Anzeigenrückmeldung gehen auch die Momentaufnahme und gegebenenfalls
ein Kommentar an TagCheck. Bei „Feedback & Ideen“ sind es ausschließlich Kategorie und Nachricht.
Die Einordnung dieser Nachrichten im aktuellen Portal insbesondere unter persönlicher Kommunikation
prüfen. Die lokale Chatprüfung sendet keine Chattexte. Die PLZ-Ziffern beziehen sich auf die Anzeige.

**Bestätigungen** – alle drei ankreuzen:
- Ich verkaufe oder übertrage keine Nutzerdaten an Dritte, außer in den zulässigen Fällen.
- Ich verwende oder übertrage keine Nutzerdaten für Zwecke, die nicht mit dem Einzelzweck meines
  Artikels zusammenhängen.
- Ich verwende oder übertrage keine Nutzerdaten, um die Kreditwürdigkeit festzustellen oder für
  Kreditzwecke.

**Link zur Datenschutzerklärung:** https://tagcheck.info/datenschutz.html

Falls ein Freitext zur Datennutzung verlangt wird:
```
Only checksums (hashes) derived from the opened listing (photos, title words, sentences of the description, a hash of the seller's name and user number), the listing number, price, category and the first two postcode digits are sent to the TagCheck server to find identical photos and texts used by other sellers and to compare prices. Photos and seller names never leave the browser. Only when the user actively clicks "Looks right" or "Wrong assessment" at the top of a result, a snapshot of the public listing (title, description, price, category, account age, badges, photo checksums, numbers of listings with identical photos or texts; no seller name, user number or photos) and an optional comment are sent so the developer can review the assessment; such feedback is deleted after 180 days and never changes scores automatically. The separate Feedback & ideas form sends only the category and message submitted by the user, retained for up to 180 days. A daily salted limit prevents spam. Pasted chat text is processed locally and never attached to feedback. Data is not sold, not shared with third parties and not used for advertising. Users can switch off storing in the settings ("share anonymous hashes"). Stored entries are deleted after 365 days without a new check.
```

## Datenerhebung bei Firefox (AMO)

Firefox fragt die Datenerhebung nicht im Formular ab, sondern liest sie aus dem Manifest
(`browser_specific_settings.gecko.data_collection_permissions`, von `build.mjs` eingetragen):

- `websiteContent` – Prüfsummen von Fotos, Titel und Beschreibung, Preis, Kategorie; bei einer
  aktiven Rückmeldung („Passt“ / „Falsch bewertet“) auch Titel und Beschreibung im Klartext
- `browsingActivity` – Nummer der geöffneten Anzeige (bei einer Rückmeldung auch die Nummern von
  Anzeigen mit gleichem Foto oder Text)

Beide stehen unter `required`, weil die Store-Fassung den Server fest eingebaut hat. Firefox zeigt
sie bei der Installation an. Mindestversionen sind Firefox 140 und Firefox für Android 142.

Vor dem Upload die Einordnung der freiwilligen Freitexte nach den
[Mozilla-Vorgaben](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/)
klären. Die beiden bisherigen Einträge beschreiben Anzeigeninhalte und Browseraktivität.
Sie sind keine Bestätigung der Einstufung der neuen Nachrichten. Falls eine zusätzliche
Einwilligung nötig ist, vor der Einreichung separat freigeben, umsetzen und testen.

Wird bei AMO eine Anmerkung für die Prüfer abgefragt:
```
TagCheck only runs on www.kleinanzeigen.de. It reads the listing the user has opened, computes hashes in the browser and compares them with the developer's own server (https://api.tagcheck.info, privacy policy at https://tagcheck.info/datenschutz.html). The code is not minified or bundled; no build step except copying files and adjusting the manifest for Firefox. To test: install, open any listing on https://www.kleinanzeigen.de/ (e.g. a game console) – a panel with a score appears in the top right corner.
```

## Support

- **Webseite / Quellcode:** https://github.com/schmutzskuz/anzeigen-check
- **Unterstützen:** https://ko-fi.com/tagcheck
- **Support-E-Mail:** info@tagcheck.info (dieselbe wie in der Datenschutzerklärung)
