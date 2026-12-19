# TagCheck als Android-App

Die App prüft Kleinanzeigen-Anzeigen auf dem Handy, mit denselben Regeln wie die
Browser-Erweiterung. Du öffnest eine Anzeige in der Kleinanzeigen-App, tippst auf **Teilen** und
wählst **TagCheck**. Alternativ fügst du in der App einen Link oder die Anzeigennummer ein.

Diese Anleitung zeigt, wie du die App baust, auf dein eigenes Handy bringst, eine signierte Datei
für Freunde erzeugst und sie auf GitHub veröffentlichst. Programmierkenntnisse brauchst du dafür
nicht. Die App ist in der Testphase (Beta). Wer sie nur installieren will, findet die Anleitung unter
<https://tagcheck.info/app.html>.

---

## 1. Was du brauchst

- Einen Windows-Computer mit dem Projektordner `anzeigen-check`.
- **Node.js** (kostenlos, <https://nodejs.org>, die Version „LTS“).
- **Android Studio** (kostenlos, <https://developer.android.com/studio>). Beim ersten Start lädt es
  das Android-SDK herunter. Klicke dabei einfach immer auf **Next** und **Finish**.
- Ein Android-Handy (ab Android 7) und ein USB-Kabel, das Daten überträgt (nicht nur Strom).

## 2. Einmalig vorbereiten

1. Öffne den Ordner `anzeigen-check\app` im Explorer, klicke mit der rechten Maustaste auf eine
   freie Stelle und wähle **Im Terminal öffnen**.
2. Lade die Bausteine der App herunter (dauert etwa eine Minute):

   ```powershell
   npm install
   ```

3. Baue die App-Dateien und übertrage sie ins Android-Projekt:

   ```powershell
   npm run sync
   ```

   Das Skript kopiert den gemeinsamen Code aus dem Ordner `core` (Regeln, Suche, Texte …) in die
   App und meldet am Ende *Sync finished*.

## 3. Server freischalten

Der Server nimmt nur Anfragen von bekannten Absendern an. Trage die App einmalig ein:

1. Öffne in Plesk **Dateien** und dort `backend/config.php`.
2. Ergänze unter `allowed_origins` diese Zeile:

   ```php
   'allowed_origins' => [
       'chrome-extension://…',               // wie bisher
       'moz-extension://*',                  // wie bisher
       'android-app://info.tagcheck.app',    // neu: Android-App
   ],
   ```

3. Speichern. Ein Neustart ist nicht nötig.

Ohne diesen Eintrag funktioniert die App trotzdem, im Abschnitt „Datenbank“ steht dann aber
*Herkunft nicht erlaubt*.

## 4. Projekt in Android Studio öffnen

1. Starte Android Studio.
2. Klicke auf **Open** (bzw. **File → Open**).
3. Wähle den Ordner `anzeigen-check\app\android` aus – **nicht** `app` und nicht den ganzen
   Projektordner – und klicke auf **OK**.
4. Fragt Android Studio, ob du dem Projekt vertraust: **Trust Project**.
5. Warte, bis unten rechts kein Fortschrittsbalken mehr läuft („Gradle Sync“). Beim ersten Mal
   kann das einige Minuten dauern.

## 5. Auf dein Handy installieren (per USB)

**Am Handy einmalig die Entwickleroptionen einschalten:**

1. **Einstellungen → Über das Telefon** öffnen (bei Samsung: **Telefoninfo →
   Softwareinformationen**).
2. Sieben Mal auf **Build-Nummer** tippen, bis „Du bist jetzt Entwickler“ erscheint. Eventuell
   fragt das Handy nach deiner PIN.
3. Zurück zu den Einstellungen: **System → Entwickleroptionen** (bei Samsung direkt in den
   Einstellungen ganz unten) und **USB-Debugging** einschalten.

**Installieren:**

1. Handy per USB-Kabel mit dem Computer verbinden.
2. Auf dem Handy erscheint „USB-Debugging zulassen?“: Haken bei **Von diesem Computer immer
   zulassen** setzen und **Zulassen** tippen.
3. In Android Studio steht oben in der Leiste jetzt dein Handy (z. B. „Pixel 8“). Wähle es aus.
4. Klicke auf den grünen Pfeil **Run 'app'** (▶).
5. Nach etwa einer Minute startet TagCheck auf dem Handy. Die App bleibt installiert, auch wenn du
   das Kabel abziehst.

**Ausprobieren:** Öffne in der Kleinanzeigen-App eine Anzeige, tippe auf **Teilen** und wähle
**TagCheck**. Taucht TagCheck nicht direkt auf, tippe auf **Mehr** bzw. scrolle in der Liste.

## 6. Signierte Release-APK zum Weitergeben

Die APK ist die Installationsdatei der App. Zum Weitergeben nimmst du immer die **Release-APK**,
unterschrieben mit deinem eigenen Schlüssel.

> ### ⚠ Den Keystore sicher aufbewahren – Verlust heißt: keine Updates mehr
>
> Android installiert eine neue Version nur dann über die alte, wenn beide mit **demselben
> Schlüssel** unterschrieben sind. Geht die Datei `tagcheck-release.jks` verloren oder vergisst du
> das Passwort, kann niemand mehr aktualisieren: Alle müssen die App löschen und neu installieren,
> und du brauchst einen neuen Schlüssel. Niemand kann ihn wiederherstellen.
>
> - Kopiere Datei **und** Passwort an zwei sichere Orte (z. B. Passwortmanager und ein USB-Stick,
>   der nicht am Computer steckt).
> - Die Datei gehört **nie** in den Projektordner, ins Git, in eine E-Mail oder in einen Chat.

### Einmalig: Schlüssel anlegen

Falls es `F:\Keys\tagcheck-release.jks` noch nicht gibt, im Terminal (Pfad zu `keytool` ggf.
anpassen, es liegt im Ordner `jbr\bin` von Android Studio):

```powershell
& "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore F:\Keys\tagcheck-release.jks -alias tagcheck -keyalg RSA -keysize 4096 -validity 10000
```

`keytool` fragt nach einem Passwort (beim Tippen unsichtbar) und nach ein paar Angaben zu dir. Diese
Angaben stehen später in der APK und sind für jeden lesbar; ein Spitzname oder „TagCheck“ reicht.

### Einmalig: Passwörter eintragen

1. Öffne `anzeigen-check\app\android\keystore.properties` mit einem Texteditor. Fehlt die Datei,
   kopiere `keystore.properties.beispiel` daneben und benenne die Kopie so um.
2. Ersetze `HIER-KEYSTORE-PASSWORT` und `HIER-SCHLUESSEL-PASSWORT` durch dein Passwort (bei einem
   neu mit `keytool` erzeugten Schlüssel zweimal dasselbe). Ohne Anführungszeichen; ein `\` im
   Passwort schreibst du doppelt.
3. Speichern. Die Datei steht in `.gitignore` und wird nie hochgeladen.

### APK bauen

Im Terminal im Ordner `anzeigen-check`:

```powershell
node release-app.mjs
```

Das Skript baut die App, unterschreibt sie, prüft die Signatur und legt die Datei als
`dist\tagcheck-<Version>.apk` ab (z. B. `tagcheck-1.1.2.apk`). Mit `node release-app.mjs --pruefen` prüfst du vorher nur, ob alles da ist.
Es braucht ein Java der Version 17 bis 24 (z. B. JDK 21; Android Studio lädt eins über **Settings →
Build Tools → Gradle → Gradle JDK** nach `%USERPROFILE%\.jdks`). Findet es keins, setze
`TAGCHECK_JAVA` auf dessen Ordner.

Auf deinem eigenen Handy ist vielleicht noch die Testversion aus Abschnitt 5. Die ist anders
unterschrieben: erst deinstallieren, dann die Release-APK installieren.

## 7. Auf GitHub veröffentlichen

**Ausnahme für 2.0.0 (14)** – Ausschließlich das bereits signierte Chat-Paar nach
[Freigabeplan](RELEASE-2.0.0.md) verwenden. Nur `node release-app.mjs --chat-apk --pruefen`
ist eine lokale Paketprüfung. Für diese Version entfallen die folgenden allgemeinen
Build- und Veröffentlichungsanweisungen.

Die Webseite verlinkt die Datei der aktuellen Version direkt, z. B.
<https://github.com/schmutzskuz/anzeigen-check/releases/download/app-v1.1.2/tagcheck-1.1.2.apk>.
`node build.mjs` setzt diese Adresse aus `app\version.json` überall ein (Startseite, `app.html`,
Englisch, `app-version.json` für den Update-Hinweis).

**Wichtig – die Reihenfolge:** Plesk stellt die Webseite beim Push sofort bereit. Würdest du zuerst
pushen, zeigte der Download-Knopf auf eine Datei, die es noch nicht gibt. Deshalb:

1. Änderungen committen, aber **noch nicht pushen**.
2. Release anlegen (siehe unten). Dabei wird nur der Tag `app-v<Version>` zu GitHub geschoben, nicht
   der Zweig `main`.
3. Download-Link im Browser testen.
4. **Erst jetzt** `git push`.

**Mit der GitHub-CLI** (einmalig `winget install GitHub.cli`, dann `gh auth login`):

```powershell
node release-app.mjs --github
```

Das baut die APK neu, schiebt den Tag und legt das Release `app-v<Version>` mit der Datei an. Am
Ende erinnert es an den Push.

**Ohne GitHub-CLI im Browser:**

1. `node release-app.mjs` ausführen.
2. Den Tag schieben: `git push origin HEAD:refs/tags/app-v1.1.2` (Version aus `app/version.json`).
3. <https://github.com/schmutzskuz/anzeigen-check/releases/new> öffnen (angemeldet) und unter
   **Choose a tag** `app-v1.1.2` wählen.
4. **Titel:** `TagCheck Android 1.1.2 (Beta)`.
5. **Beschreibung:** z. B. „Die Android-App ist in der Testphase – Fehler bitte an
   info@tagcheck.info melden. Anleitung: https://tagcheck.info/app.html“.
6. `dist\tagcheck-1.1.2.apk` in den Anhang-Bereich ziehen und warten, bis der Upload fertig ist. Der
   Name muss genau so bleiben.
7. **Set as a pre-release** *nicht* ankreuzen, **Set as the latest release** angekreuzt lassen.
8. **Publish release**, den Download-Link testen und danach `git push`.

> **Warum kein „Pre-release“?** Die Releases-Seite und der Rückfall-Link der App
> (`releases/latest`) überspringen Pre-releases. Die Testphase zeigt stattdessen der Zusatz „(Beta)“.
> Legst du in diesem Projekt noch andere Releases an (z. B. für die Firefox-Datei), nimm dort den
> Haken bei **Set as the latest release** heraus, sonst zeigt der Link auf ein Release ohne APK.

Freunde und Tester schickst du auf <https://tagcheck.info/app.html>; dort steht die Anleitung zum
Installieren. Der Download-Knopf der Webseite funktioniert erst, wenn das Release online ist.

## 8. Neue Version, Beta-Schalter, Änderungen

- **Version:** nur in `app\version.json` ändern: `versionName` (z. B. `1.0.1`) und `versionCode`
  (immer um 1 höher, sonst verweigert Android das Update). Danach Abschnitt 6 und 7.
- **Hinweis „Update verfügbar“:** Die App vergleicht beim Start und beim Zurückkehren in die App
  (Abruf höchstens einmal pro Stunde) ihre
  Version mit `https://tagcheck.info/app-version.json`. Diese Datei schreibt `node build.mjs` aus
  `app\version.json`, und sie geht mit dem Push sofort live. Deshalb immer **erst das Release, dann
  pushen** (Abschnitt 7).
- **Beta-Kennzeichnung abschalten:** in `app\version.json` `"beta": false` setzen und
  `node build.mjs` ausführen. Das entfernt das Schild in der App und auf der Webseite samt Hinweissatz.
- **Nach Änderungen am Code** (`core`, `app\www`, `app\texte`): im Ordner `app` `npm run sync`, dann in
  Android Studio **Run** (▶) bzw. eine neue Release-APK bauen.

## Tester für den Play Store

Google verlangt für die Freigabe im Play Store einen **geschlossenen Test**: mindestens 12 Tester, die die
App 14 Tage lang installiert lassen. Tester trägst du nicht von Hand zusammen, sondern sie melden sich auf
`app.html#tester` selbst an (Startseite und `app.html` verweisen darauf).

1. **Anmeldungen ansehen:** `node tools/tester.mjs` listet alle Adressen und gibt sie darunter kommagetrennt aus.
   Diese Zeile fügst du in der Play Console unter dem Test (Testen → Geschlossener Test → Tester) in die
   Liste der E-Mail-Adressen ein. Nur die Adresse (Zugang wie bei `meldungen.mjs`: `tools/meldungen.local.json`).
2. **Link zur Teilnahme:** Hat die Play Console den Test freigegeben, kopierst du den Teilnahme-Link
   (beginnt mit `https://play.google.com/`) in `app\version.json` bei `playTestUrl`, führst `node build.mjs` aus
   und pushst. Auf `app.html` erscheint dann der Knopf „Jetzt am Test teilnehmen“ statt „bald verfügbar“.
   Dafür braucht es **keine neue APK**: `versionName` und `versionCode` bleiben unverändert.
3. **Nach dem Test:** `node tools/tester.mjs --loeschen-alle` löscht alle Adressen auf dem Server (ein Cronjob
   löscht sie sonst spätestens nach 90 Tagen). Leere auch die Tester-Liste in der Play Console, und setze
   `playTestUrl` wieder auf `""`. Die Datenschutzerklärung verspricht die Löschung „spätestens nach Ende des
   Tests“.
4. **Widerruf:** Schreibt jemand an info@tagcheck.info, dass seine Adresse gelöscht werden soll, löschst du sie
   in der Datenbank (Tabelle `testers`) und in der Play-Console-Liste.

## Wie die App arbeitet

- Beim ersten Start erklärt eine kurze Einführung (3 Seiten) das Teilen, die Ampel und die Daten.
  Das **?** oben öffnet sie wieder. Ein beim ersten Start geteilter Link wird erst danach geprüft.

- Die App lädt die geteilte Anzeige, die Suche für den Preisvergleich und bei Warnsignalen die
  weiteren Anzeigen des Verkäufers **direkt vom Handy**, ohne Cookies und ohne deine
  Kleinanzeigen-Anmeldung. Dabei meldet sie sich wie ein Desktop-Browser, weil Kleinanzeigen
  Handys eine verkürzte Seite ohne die nötigen Daten liefert.
- Regeln, Suche, Preisvergleich, Zwischenspeicher und Sperren sind dieselben wie in der
  Erweiterung (gemeinsamer Ordner `core`). Zwischen zwei Abrufen bei Kleinanzeigen liegen
  mindestens 10 Sekunden.
- An den Server `api.tagcheck.info` gehen nur Prüfsummen und wenige Angaben, genau wie bei der
  Erweiterung (siehe `docs/DATENSCHUTZ.md`, Abschnitt „Android-App“).

## Wenn etwas nicht klappt

| Problem | Lösung |
|---|---|
| Android Studio zeigt das Handy nicht an | Anderes USB-Kabel probieren (manche laden nur), am Handy die Meldung „USB-Debugging zulassen?“ bestätigen, beim Verbinden „Dateiübertragung“ wählen |
| „SDK location not found“ | Android Studio einmal normal starten und das SDK installieren lassen, dann das Projekt neu öffnen |
| „App nicht installiert“ beim Update | Die alte Version ist anders unterschrieben (z. B. die Testversion aus Android Studio): deinstallieren, dann neu installieren. Bei neuen Releases auch prüfen, ob `versionCode` höher ist |
| „Release-Signatur fehlt“ oder „In … fehlt noch: storePassword“ | Passwörter in `app\android\keystore.properties` eintragen (Abschnitt 6) |
| „keystore password was incorrect“ | Passwort in `keystore.properties` prüfen; ein `\` muss doppelt stehen |
| Der Download-Link der Webseite meldet „Not Found“ | Es wurde gepusht, bevor das Release `app-v<Version>` mit `tagcheck-<Version>.apk` stand: Release nachholen (Abschnitt 7) |
| Im Panel steht „Herkunft nicht erlaubt“ | Abschnitt 3: `android-app://info.tagcheck.app` in `config.php` eintragen |
| TagCheck fehlt im Teilen-Menü | App einmal öffnen; im Teilen-Menü auf **Mehr** tippen |
| „Kleinanzeigen hat die Anzeige nicht geliefert“ | Später noch einmal versuchen; bei Fehler 403 oder 429 hat Kleinanzeigen zu viele Abrufe von deinem Anschluss bemerkt |
| Weiße Seite nach dem Start | Im Play Store **Android System WebView** aktualisieren |
| „Die Anzeige konnte nicht gelesen werden“ bei jeder Anzeige | Kleinanzeigen hat vermutlich den Seitenaufbau geändert; dann müssen die Selektoren in `core/selectors.js` angepasst werden |
