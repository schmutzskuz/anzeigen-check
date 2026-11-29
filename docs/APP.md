# TagCheck als Android-App

Die App prüft Kleinanzeigen-Anzeigen auf dem Handy, mit denselben Regeln wie die
Browser-Erweiterung. Du öffnest eine Anzeige in der Kleinanzeigen-App, tippst auf **Teilen** und
wählst **TagCheck**. Alternativ fügst du in der App einen Link oder die Anzeigennummer ein.

Diese Anleitung zeigt, wie du die App baust, auf dein eigenes Handy bringst und eine Datei für
Freunde erzeugst. Programmierkenntnisse brauchst du dafür nicht.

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

## 6. APK für Freunde erzeugen

Eine APK ist die Installationsdatei einer Android-App.

1. In Android Studio: **Build → Build App Bundle(s) / APK(s) → Build APK(s)**.
2. Unten rechts erscheint „APK(s) generated successfully“. Klicke dort auf **locate**.
3. Die Datei heißt `app-debug.apk` und liegt in
   `anzeigen-check\app\android\app\build\outputs\apk\debug\`.
4. Schick sie deinen Freunden, z. B. per Messenger, E-Mail oder Cloud-Link.

**Ohne Android Studio** geht es auch im Terminal im Ordner `app`:

```powershell
npm run apk
```

Dafür muss die Umgebungsvariable `JAVA_HOME` auf das Java von Android Studio zeigen
(z. B. `C:\Program Files\Android\Android Studio\jbr`).

**So installieren deine Freunde die App:**

1. Die APK auf dem Handy antippen (z. B. im Download-Ordner oder im Messenger).
2. Android fragt, ob die App (Browser, Messenger, Dateien) Apps installieren darf: **Einstellungen**
   tippen, **Aus dieser Quelle zulassen** einschalten, zurück.
3. **Installieren** tippen. Google Play Protect warnt eventuell vor einer unbekannten App; dann
   **Weitere Details → Trotzdem installieren**.

> **Wichtig zu Updates:** Die Debug-APK ist mit einem Schlüssel unterschrieben, den Android Studio
> auf deinem Computer erzeugt hat. Neue Versionen lassen sich nur über die alte Version
> installieren, wenn sie vom **selben Computer** stammen. Sonst meldet Android „App nicht
> installiert“; dann die alte App zuerst deinstallieren (die gespeicherten Ergebnisse gehen dabei
> verloren, sonst nichts).

## 7. Nach Änderungen am Code

Wenn sich etwas in `core`, `app\www` oder an den Texten geändert hat:

1. Im Terminal im Ordner `app`: `npm run sync`
2. In Android Studio wieder auf **Run** (▶) klicken bzw. eine neue APK bauen.

Die Versionsnummer der App steht in `app\android\app\build.gradle` (`versionName`, dazu
`versionCode` um 1 erhöhen).

## Wie die App arbeitet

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
| „App nicht installiert“ beim Update | Alte Version deinstallieren (siehe Hinweis in Abschnitt 6) |
| Im Panel steht „Herkunft nicht erlaubt“ | Abschnitt 3: `android-app://info.tagcheck.app` in `config.php` eintragen |
| TagCheck fehlt im Teilen-Menü | App einmal öffnen; im Teilen-Menü auf **Mehr** tippen |
| „Kleinanzeigen hat die Anzeige nicht geliefert“ | Später noch einmal versuchen; bei Fehler 403 oder 429 hat Kleinanzeigen zu viele Abrufe von deinem Anschluss bemerkt |
| Weiße Seite nach dem Start | Im Play Store **Android System WebView** aktualisieren |
| „Die Anzeige konnte nicht gelesen werden“ bei jeder Anzeige | Kleinanzeigen hat vermutlich den Seitenaufbau geändert; dann müssen die Selektoren in `core/selectors.js` angepasst werden |
