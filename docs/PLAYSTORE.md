# TagCheck im Google Play Store

**Android 2.0.0 mit Chat-Beta** – [Texte, Datenschutz und Freigabe](GOOGLE-PLAY-2.0.md).
`node tools/google-play-2.cjs` erzeugt das Paket mit `UPLOAD.md` und allen
Dateipfaden in `dist/google-play-2.0.0/`. Der ältere Grafikgenerator und die
Beispieltexte unten gelten für den früheren Stand.

Die App ist dort
bereits als **„TagCheck – Betrugswarnung“** (Paketname `info.tagcheck.app`) angelegt, der geschlossene
Test „Alpha“ mit Tester-Liste ist eingerichtet.

Grafiken liegen in `docs/playstore/` und lassen sich mit `node tools/playstore-grafiken.cjs` neu erzeugen
(vorher einmal `node build.mjs`):

| Datei | Wofür in der Play Console |
|---|---|
| `icon-512.png` | App-Symbol (512 × 512) |
| `vorstellungsgrafik-1024x500.png` | Vorstellungsgrafik (1024 × 500) |
| `screenshot-1-einfuehrung.png` bis `screenshot-6-start.png` | Handy-Screenshots (je 1080 × 1920): Einführung, grünes, gelbes und rotes Ergebnis, Link-Prüfung mit roter Warnung und Startmenü |

Die Anzeigen auf den Screenshots sind unkenntlich gemacht: neutraler Titel „Spielkonsole mit Zubehör“, keine
Anzeigenfotos, erfundene Anzeigennummern.

---

## Teil 1 – Texte zum Kopieren

### App-Name (höchstens 30 Zeichen)

```
TagCheck – Betrugswarnung
```

Für die englische Fassung des Eintrags (optional):

```
TagCheck – Scam Alerts
```

### Kurzbeschreibung (höchstens 80 Zeichen)

Deutsch:

```
Betrugswarnung für Online-Kleinanzeigen: Ampel, Score und Gründe.
```

Englisch:

```
Scam alerts for online classified ads: traffic light, score and reasons.
```

### Ausführliche Beschreibung – Deutsch (höchstens 4000 Zeichen)

```
TagCheck gibt dir eine erste Einschätzung, ob eine Anzeige auf Kleinanzeigen verdächtig aussieht – bevor du schreibst, überweist oder losfährst.

So geht's: In der Kleinanzeigen-App die Anzeige öffnen, auf „Teilen“ tippen und TagCheck auswählen (oder den Link in TagCheck einfügen). Nach wenigen Sekunden siehst du eine Ampel mit einem Vertrauens-Score von 0 bis 100 und den Gründen dafür.

Was TagCheck prüft:
• Preis: Vergleich mit ähnlichen Angeboten – Warnung, wenn der Preis deutlich unter dem Marktpreis liegt (bei Neuware strenger, bei Defektem oder „für Bastler“ nicht).
• Fotos: ähnliche Fotos bei anderen Verkäufern und mögliche Herstellerbilder. Eine Ähnlichkeit beweist keine Kopie.
• Text: Kontaktdaten im Text, Vorkasse, „Freunde und Familie“, Zeitdruck, Mitleidsgeschichten, maschinelle Übersetzungen, Textbausteine, die auch andere Verkäufer nutzen, zurückgehaltene Abholadresse mit Versand als Alternative.
• Verkäufer: sehr junge Konten, fehlende Bewertungen, allgemeine Namen wie „Privat“, möglicherweise gehackte Konten, neue Konten mit mehreren teuren Geräten.
• Entlastend: lange online, gesenkter Preis, viele eigene Fotos, etablierte Verkäufer, Abholung mit „Sicher bezahlen“.

Zu jedem Grund gibt es, wenn möglich, einen Link zur Anzeige, die denselben Text oder dasselbe Foto nutzt, und unter den Fotos die Rückwärts-Bildersuche (Google Lens, TinEye, Bing). Bei Gelb und Rot sagt dir „Was jetzt?“ in wenigen Sätzen, wie du dich schützt.

In der neu gestalteten App mit dem grünen Preisschild kannst du eine Kurzfassung der Anzeigenprüfung teilen. Der freiwillige Verlauf speichert bis zu 50 Anzeigenprüfungen für 30 Tage auf deinem Gerät. Unter „Feedback & Ideen“ kannst du unabhängig von einer Anzeige eine Kategorie und eine eigene Nachricht schicken. Sie wird höchstens 180 Tage gespeichert.

Link aus dem Chat prüfen: Schreibt dir jemand „Zahlung erhalten – hier bestätigen“ mit einem Link? Füge die Nachricht unter „Link prüfen“ ein. TagCheck zeigt sofort, ob die Adresse wirklich zu Kleinanzeigen gehört, nur so aussieht oder ein Kurzlink mit unbekanntem Ziel ist – ohne den Link zu öffnen und ohne etwas zu senden.

Wichtig:
• Das ist nur eine erste Einschätzung, kein Urteil und kein Beweis. Auch seriöse Anzeigen können auffallen, und Betrüger können durchrutschen. Verlass dich nie allein auf die Ampel.
• TagCheck ist ein privates Projekt und nicht mit Kleinanzeigen oder der Adevinta-Gruppe verbunden.

Datenschutz: Für den Abgleich erhält TagCheck Anzeigen-IDs, Prüfsummen und Eckdaten. Ab 2.0.1 kannst du freiwillig „Ja, ich möchte beitragen“ wählen. In 2.0.0 ist die Speicherung voreingestellt. Du kannst sie jederzeit ausschalten. Abfragen bleiben aktiv. Bewertungen mit Anzeigentext oder eigene Nachrichten sendest du separat.

Die App gibt es auf Deutsch und Englisch. Fehler und Wünsche bitte an info@tagcheck.info.
```

### Ausführliche Beschreibung – Englisch (höchstens 4000 Zeichen)

```
TagCheck gives you a first impression of whether a listing on Kleinanzeigen (German classified ads) looks suspicious – before you write, pay or drive there.

How it works: open the listing in the Kleinanzeigen app, tap “Share” and choose TagCheck (or paste the link into TagCheck). After a few seconds you see a traffic light with a trust score from 0 to 100 and the reasons behind it.

What TagCheck checks:
• Price: compares with similar offers and warns if the price is well below the market price (stricter for new items, not for broken items or “for tinkerers”).
• Photos: similar photos used by other sellers and possible manufacturer shots. Similarity alone does not prove a copy.
• Text: contact details in the text, payment in advance, “friends and family”, time pressure, sob stories, machine translation, text passages also used by other sellers, a withheld pickup address with shipping as an alternative.
• Seller: very new accounts, missing ratings, generic names such as “Privat”, possibly hacked accounts, new accounts with several expensive devices.
• In favour: online for a long time, reduced price, many own photos, established sellers, pickup with “Sicher bezahlen” (secure payment).

Where possible, each reason links to the listing that uses the same text or photo, and below the photos there is a reverse image search (Google Lens, TinEye, Bing). For yellow and red, “What now?” tells you in a few sentences how to protect yourself.

Look for the green price tag in the redesigned app. Share a short summary of a listing check or enable optional on-device history for up to 50 listings over 30 days. “Feedback & ideas” lets you submit a category and a message without checking a listing. Messages are kept for up to 180 days.

Check a link from the chat: someone writes “Payment received – confirm here” and sends a link? Paste the message into “Check link”. TagCheck instantly shows whether the address really belongs to Kleinanzeigen, only looks like it, or is a short link with an unknown destination – without opening the link and without sending anything.

Important:
• This is only a first impression, not a verdict and not proof. Honest listings can stand out, and scammers can slip through. Never rely on the traffic light alone.
• TagCheck is a private project and is not affiliated with Kleinanzeigen or the Adevinta group.

Privacy: TagCheck receives listing IDs, hashes and basic details for comparisons. Starting with 2.0.1, you can opt in by choosing “Yes, I’d like to contribute”. Contributions are on by default in 2.0.0. You can turn them off at any time. Queries continue. You submit reports with listing text or your own messages separately.

The app is available in German and English. Bugs and ideas: info@tagcheck.info.
```

### „Was ist neu“ (Versionshinweise, höchstens 500 Zeichen je Sprache)

Deutsch:

```
Erste Fassung im Google Play Store: Anzeige aus der Kleinanzeigen-App teilen und eine Ampel mit Score und Gründen bekommen.
```

Englisch:

```
First version on Google Play: share a listing from the Kleinanzeigen app and get a traffic light with score and reasons.
```

### Kontaktdaten und Links

| Feld | Wert |
|---|---|
| E-Mail | `info@tagcheck.info` |
| Website | `https://tagcheck.info` |
| Datenschutzerklärung (URL) | `https://tagcheck.info/datenschutz.html` |
| Kategorie | Tools (Werkzeuge) |
| Tags (falls gefragt) | Einkaufen, Sicherheit, Tools |

---

## Teil 2 – Antworten für die Fragebögen („App-Inhalte“)

Alles unter **Richtlinien → App-Inhalte** (englisch: *Policy → App content*) muss ausgefüllt sein, bevor ein
Test freigegeben wird.

### Datensicherheit (*Data safety*)

M2.27 ist ein Entwurf für 2.0.1. [Google Play](https://support.google.com/googleplay/android-developer/answer/10787469) fasst alle derzeit unter derselben Paketkennung ausgelieferten Versionen zusammen. Auch 2.0.0 mit voreingestellter Speicherung berücksichtigen, solange sie verteilt wird. Vor der Einreichung aktive Gerätevarianten und Testkanäle kontrollieren. Die separate Debug-App zählt hier nicht.

Die Wahl wird lokal gespeichert. Keine neue Datenkategorie allein durch die Auswahl. Den regulären Abgleich mit technischen Verbindungsdaten weiterhin deklarieren. Für irgendeine ausgelieferte Version erforderliche Erhebung bleibt erforderlich. Nur die Speicherung neuer Vergleichsbeiträge wird ab 2.0.1 ausdrücklich bestätigt. Marktpreisberichte mit Median, Anzahl, Such- und IP-Prüfsumme sowie zusätzliche Satzprüfsummen bei Zustimmung mitprüfen. Gesonderte Freitexte, mögliche Kontaktdaten und Zugriffe des Entwicklers bleiben unabhängig. Die folgenden Angaben sind Prüfvorschläge, keine Portalbestätigung.

**Einstiegsfragen**

| Frage | Antwort |
|---|---|
| Erhebt oder teilt deine App Nutzerdaten? | **Ja** |
| Werden alle Nutzerdaten bei der Übertragung verschlüsselt? | **Ja** (nur `https://`, Server `api.tagcheck.info`) |
| Bieten Nutzer eine Möglichkeit, die Löschung ihrer Daten zu beantragen? | **Ja** – per E-Mail an `info@tagcheck.info`; dazu löscht der Server alle Anzeigendaten automatisch 365 Tage nach der letzten Prüfung (Rückmeldungen nach 180 Tagen). Link für die Löschanfrage: `https://tagcheck.info/datenschutz.html` |

**Datentypen vor dem Upload prüfen**

Keine pauschalen Ausschlüsse. Name und E-Mail werden für Vergleichsbeiträge nicht abgefragt oder gespeichert. Diese Einschränkung gilt nicht allgemein für freiwillig übermittelte Inhalte.

1. **App-Aktivität → Sonstige Aktionen in der App** (*App activity → Other actions*)
   - Was: Prüfsummen (Hashes) zu Fotos, Titel, Beschreibung und einzelnen Sätzen einer geprüften Anzeige,
     dazu Anzeigennummer, Preis, Kategorie, die ersten zwei Ziffern der Postleitzahl und ein Hash des
     Verkäufers. Ohne Klartext von Fotos, Texten oder Verkäufernamen.
   - Auch bei ausgeschalteter Vergleichsspeicherung findet die Übertragung zum Vergleich statt.
     Nur die Speicherung für künftige Vergleiche ist abschaltbar. Den Abgleich und die Speicheroption
     bei der Deklaration getrennt betrachten.
   - Weitergegeben: **nein**.
   - Verarbeitung: nicht nur kurzzeitig im Speicher (wird gespeichert).
   - Vor der Einreichung prüfen, ob der reguläre Serververgleich als erforderlich anzugeben ist.
     Das Abschalten der Speicherung unterbindet die Übertragung nicht.
   - Zweck: **App-Funktionen** und **Betrugsprävention, Sicherheit und Einhaltung von Vorschriften**.
2. **App-Aktivität → Sonstige von Nutzern erstellte Inhalte** (*Other user-generated content*)
   - Was: nur wenn der Nutzer selbst „Passt“ oder „Falsch bewertet“ wählt: Auswahl, optionaler Kommentar
     (bis 300 Zeichen), Momentaufnahme der geprüften Anzeige (Titel, Beschreibung, Preis, Kategorie,
     Foto-Prüfsummen, Angaben zum Konto des Verkäufers ohne Namen) und die **Nummern der Gegen-Anzeigen**
     zu gleichen Fotos, Texten und Sätzen (öffentliche Anzeigennummern, keine Personenangaben).
   - Separat „Feedback & Ideen“ mit Kategorie und bis zu 1.000 Zeichen Freitext, ohne Zuordnung zur
     Anzeige und ohne automatische Beigaben. Zweck ist die Auswertung von Vorschlägen und Problemen.
     Löschung innerhalb von 180 Tagen ab Eingang. Die Anzeigenrückmeldung läuft ab der letzten Änderung.
   - Erhoben: ja. Weitergegeben: **nein**. **Optional**: ja (nur auf Knopfdruck).
   - Zweck: **App-Funktionen** (Fehleinschätzungen finden und die Regeln verbessern).
3. **Geräte- oder andere IDs** (*Device or other IDs*)
   - Was: ein Hash aus der IP-Adresse und einem geheimen Zusatzwert (nie die IP-Adresse selbst), nur für
     das Anfragelimit, Marktpreis-Meldungen und Rückmeldungen. Für Ideen zusätzlich
     ein tagesgebundener Sperrwert bis zur nächsten Bereinigung nach Tageswechsel. Wer vorsichtig sein will, setzt diesen
     Haken, weil Google IP-Daten unter Umständen als Kennung wertet.
   - Erhoben: ja. Weitergegeben: **nein**. **Nicht optional** (technisch nötig).
   - Zweck: **Betrugsprävention, Sicherheit und Einhaltung von Vorschriften**.

Vor dem Upload mit dem [aktuellen Datensicherheitsformular](https://support.google.com/googleplay/android-developer/answer/10787469)
abgleichen. Die Linkprüfung läuft lokal. Der freiwillige Verlauf bleibt auf dem Gerät.
Erst auf Wunsch wird eine Kurzfassung der Anzeigenprüfung an die gewählte App weitergegeben.

Nicht anzugeben, weil nur auf dem Handy: Einstellungen, Zwischenspeicher der Prüfergebnisse (IndexedDB,
nicht in der Android-Datensicherung). Die E-Mail-Adresse für den Play-Store-Test wird über die Webseite
erfasst, nicht in der App.

**Zur Weitergabe („Teilen“):** Die App ruft Anzeigen, Suchergebnisse und Fotos direkt von
`www.kleinanzeigen.de` bzw. `img.kleinanzeigen.de` ab. Dabei erfährt Kleinanzeigen die IP-Adresse des
Handys, wie bei jedem Aufruf der Seite; es gehen keine Daten aus der App an Kleinanzeigen. Das ist keine
Weitergabe von Nutzerdaten durch die App im Sinn der Play-Richtlinie. Die Datenschutzerklärung beschreibt es
im Abschnitt „Android-App“.

### Altersfreigabe (Fragebogen der IARC)

- E-Mail-Adresse: `info@tagcheck.info`, Kategorie: **Dienstprogramm, Produktivität, Kommunikation oder
  Sonstiges** (*Utility, Productivity, Communication, or Other*).
- Alle Fragen zu Gewalt, Sexualität, Sprache, Drogen, Glücksspiel und Ängstigendem: **Nein**.
- „Können Nutzer miteinander kommunizieren oder Inhalte austauschen?“ **Nein** (es gibt nur die Rückmeldung an
  den Entwickler).
- „Teilt die App den Standort?“ **Nein**. „Ermöglicht sie digitale Käufe?“ **Nein**.
- Erwartetes Ergebnis: USK 0 / PEGI 3 / „Für alle“.

### Zielgruppe und Inhalte

- Zielaltersgruppe: **nur 18 und älter** (Kleinanzeigen richtet sich an Erwachsene; so greifen auch die
  Familienrichtlinien nicht).
- Spricht die App Kinder an? **Nein**.

### Weitere Erklärungen

| Frage | Antwort |
|---|---|
| Enthält die App Werbung? | **Nein** |
| App-Zugriff (Anmeldung nötig?) | **Alle Funktionen sind ohne Anmeldung nutzbar**, keine Zugangsdaten für die Prüfung nötig |
| Nachrichten-App (News)? | Nein |
| Corona-Kontaktverfolgung / Status? | Nein |
| Finanzfunktionen (Kredite, Zahlungen, Krypto)? | Nein – TagCheck warnt nur vor Betrug, wickelt aber nichts ab |
| Gesundheits-Funktionen? | Nein |
| Behörden-App? | Nein |
| Berechtigungen | nur `INTERNET`, keine „sensiblen“ Berechtigungen |
| Anzeigen-ID (Advertising ID)? | **Nein**, wird nicht genutzt |
| Datenschutzerklärung | `https://tagcheck.info/datenschutz.html` |

---

## Teil 3 – Schritt für Schritt zum ersten Test

### Vorab einmal prüfen

- Die App zielt auf **Android 16 (API 36)** (`app/android/variables.gradle`: `targetSdkVersion = 36`), das
  erfüllt die Vorgabe von Google.
- Jede Datei, die du hochlädst, braucht einen **höheren `versionCode`** als die vorige. Er steht in
  `app/version.json` und zählt für APK (GitHub) und Bundle (Play) gemeinsam. Ein Bundle, das schon
  hochgeladen wurde, kannst du nicht ersetzen; bei einem Fehler also `versionCode` erhöhen und neu bauen.

### 1. Das App Bundle bauen

`node release-app.mjs` baut jetzt zusätzlich zur APK ein signiertes **App Bundle** (`.aab`), das Format, das
Google Play verlangt:

```powershell
node release-app.mjs
```

Ergebnis in `dist/`:

- `tagcheck-<Version>.apk` – für GitHub und Freunde wie bisher,
- `tagcheck-<Version>.aab` – für die Play Console.

Beide sind mit demselben Schlüssel (`F:\Keys\tagcheck-release.jks`, Alias `tagcheck`) signiert; das Skript
bricht ab, wenn die Fingerabdrücke nicht übereinstimmen. Den Schlüssel nie weitergeben und nicht ins Git
legen.

### 2. Play App Signing mit dem bestehenden Schlüssel einrichten

Warum: Bei Google Play signiert Google die Version, die auf die Handys kommt („App-Signaturschlüssel“).
Lädst du **deinen bisherigen Schlüssel** als App-Signaturschlüssel hoch, haben die GitHub-APK und die
Play-Version dieselbe Signatur. Dann lässt sich die App auch von einer Quelle zur anderen aktualisieren, ohne
sie vorher zu deinstallieren. Nimmst du stattdessen einen neuen von Google erzeugten Schlüssel, passen die
beiden Versionen nicht mehr zusammen.

**Das geht nur bei der allerersten Einrichtung, bevor irgendein Bundle hochgeladen wurde – und lässt sich
danach nicht mehr ändern.**

1. Play Console → deine App → **Testen und veröffentlichen → Einrichtung → App-Integrität** (englisch:
   *Test and release → Setup → App integrity*), Reiter **Play-App-Signatur**. Bei einer neuen App erscheint
   die Auswahl auch beim Anlegen des ersten Releases („App-Signatur auswählen“).
2. **Signaturschlüssel ändern** bzw. **Vorhandenen Schlüssel aus Java-Keystore exportieren und hochladen**
   wählen (*Export and upload a key from a Java keystore*).
3. Die Seite bietet zwei Downloads an: das Werkzeug **`pepk.jar`** und den öffentlichen Schlüssel
   **`encryption_public_key.pem`**. Beide in einen Ordner **außerhalb** des Projekts legen, z. B. `F:\Keys\`.
4. Im Terminal (PowerShell) den Schlüssel verschlüsselt exportieren. Das Java-Programm liegt bei dir unter
   `C:\Users\flori\.jdks\jbr-21.0.11\bin\java.exe` (das ist auch das Java, das `release-app.mjs` nutzt).
   Die Passwörter fragt das Werkzeug selbst ab; nicht in den Befehl schreiben:

   ```powershell
   & "C:\Users\flori\.jdks\jbr-21.0.11\bin\java.exe" -jar "F:\Keys\pepk.jar" --keystore="F:\Keys\tagcheck-release.jks" --alias=tagcheck --output="F:\Keys\pepk-ausgabe.zip" --include-cert --rsa-aes-encryption --encryption-key-path="F:\Keys\encryption_public_key.pem"
   ```

5. Die erzeugte `pepk-ausgabe.zip` in der Play Console hochladen („Verschlüsselte Datei hochladen“) und
   bestätigen. Danach zeigt die Console den **SHA-256-Fingerabdruck** des App-Signaturschlüssels: Er muss mit
   dem Fingerabdruck übereinstimmen, den `node release-app.mjs` bei „Fingerabdruck Schlüssel“ ausgibt.
6. Schlüssel zum Hochladen: Bei dieser Variante ist derselbe Schlüssel auch der Upload-Schlüssel. Wenn die
   Console dir anbietet, einen eigenen **Upload-Schlüssel** zu erzeugen, nimm diese Option nicht zwingend
   an; es reicht, mit `tagcheck-release.jks` hochzuladen. (Ein Upload-Schlüssel lässt sich später
   zurücksetzen, falls du den Keystore verlierst – deshalb den Keystore trotzdem sichern.)
7. `pepk-ausgabe.zip` danach löschen (sie enthält deinen verschlüsselten Schlüssel).

### 3. Store-Eintrag ausfüllen

**Wachstum → Store-Präsenz → Haupteintrag im Store** (*Grow → Store presence → Main store listing*):

1. Name, Kurzbeschreibung und ausführliche Beschreibung aus Teil 1 einfügen.
2. **App-Symbol:** `docs/playstore/icon-512.png`.
3. **Vorstellungsgrafik:** `docs/playstore/vorstellungsgrafik-1024x500.png`.
4. **Telefon-Screenshots:** nur die sechs Dateien `screenshot-1-…` bis `screenshot-6-…` in dieser Reihenfolge. Die alte Chat-Vorschau ist nicht für 2.0.0 freigegeben.
5. Optional **Übersetzung** (Englisch) hinzufügen und die englischen Texte einfügen.
6. Speichern.

### 4. App-Inhalte ausfüllen

**Richtlinien → App-Inhalte**: Datenschutzerklärung, Werbung, App-Zugriff, Altersfreigabe, Zielgruppe,
Datensicherheit, Berechtigungen und die übrigen Punkte nach den Antworten in Teil 2 ausfüllen. Das
Dashboard („Richte deine App ein“) zeigt, was noch fehlt.

### 5. Erstes Release im geschlossenen Test „Alpha“

1. **Testen und veröffentlichen → Tests → Geschlossener Test → Alpha → Neues Release erstellen**.
2. **App Bundle hochladen:** `dist/tagcheck-<Version>.aab`. Die Console prüft Version und Signatur.
3. Release-Name (z. B. die Version) und Versionshinweise aus Teil 1 eintragen.
4. Reiter **Tester**: Die eingerichtete Liste ist ausgewählt; die Zahl der Tester muss für den 14-Tage-Test
   erreicht werden (mindestens 12, die während der gesamten Zeit angemeldet bleiben).
5. Reiter **Länder/Regionen**: Deutschland (und was du möchtest) wählen.
6. Weiter → **Änderungen zur Überprüfung senden**. Die Prüfung durch Google dauert meist einige Tage.

### 6. Teilnahme-Link auf die Webseite bringen

Sobald Google den Test freigegeben hat:

1. Im Alpha-Test den Reiter **Tester** öffnen und bei „So nehmen Tester teil“ den **Link zum Teilnehmen im Web**
   kopieren. Er sieht so aus: `https://play.google.com/apps/testing/info.tagcheck.app`
2. In `app/version.json` bei `playTestUrl` einsetzen, z. B.:

   ```json
   {
     "versionName": "1.3.0",
     "versionCode": 8,
     "beta": true,
     "playTestUrl": "https://play.google.com/apps/testing/info.tagcheck.app",
     "testerBanner": true
   }
   ```

   (Erlaubt sind nur Adressen mit `https://play.google.com/…`.)
3. Webseite neu bauen und prüfen:

   ```powershell
   node build.mjs
   ```

   Auf `app.html` steht jetzt der Knopf **„Jetzt am Test teilnehmen“** statt „Link bald verfügbar“, und der
   Balken oben heißt „Play-Store-Test läuft – jetzt teilnehmen →“.
4. Webseiten-Version in `backend/public/api.php` erhöhen (z. B. 1.7.0 → 1.7.1), kurzen Eintrag in
   `CHANGELOG.md` schreiben, committen und pushen. Da nur die Webseite betroffen ist, braucht es **keinen**
   App-Release (kein `--github`).
5. Den Teilnahme-Link kannst du den Testern auch direkt schicken. Ab dem Tag der Freigabe zählen die
   14 Tage.

### 7. Nach dem Test

- Für den Produktionszugang in der Console die Fragen zum abgeschlossenen Test beantworten.
- Tester-Adressen löschen: `node tools/tester.mjs --loeschen-alle` und die Tester-Liste in der Play Console
  leeren.
- Banner abschalten: in `app/version.json` `"testerBanner": false`, `node build.mjs`, Version erhöhen, pushen.

Die zweisprachigen Versionshinweise für 2.0.0 stehen in [M2.8a](TAGCHECK-2.0.md#google-play-versionshinweise).
Für den lokalen Android-Kandidaten mit Chat ist eine zusätzliche Freigabe erforderlich.
Die beiden AAB-Varianten haben denselben Code 14. Nur das freigegebene AAB auswählen.

### Spätere Updates

1. Änderungen machen, `versionName` und **`versionCode` + 1** in `app/version.json`, Changelog.
2. `node release-app.mjs` → neue `.apk` und `.aab`.
3. **GitHub:** `node release-app.mjs --github`, danach `git push` (Reihenfolge wie in `docs/APP.md`).
4. **Play:** `.aab` in der Console als neues Release hochladen.

Wer die App aus dem Play Store installiert hat, bekommt Updates über Google Play. Die App erkennt das
(Installer `com.android.vending`) und zeigt dann **nicht** den eigenen Hinweis „Update verfügbar“ mit dem
GitHub-Download. Bei Installationen von GitHub bleibt der Hinweis wie bisher.
