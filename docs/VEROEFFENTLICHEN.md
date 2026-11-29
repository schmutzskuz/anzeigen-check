# TagCheck veröffentlichen (nicht gelistet)

Diese Anleitung führt Schritt für Schritt durch die Veröffentlichung im **Chrome Web Store** und
bei **addons.mozilla.org** (AMO, Firefox) – jeweils **nicht gelistet**. Das heißt: Die Erweiterung
taucht in keiner Suche auf. Installieren kann sie nur, wer den Link kennt (Chrome) bzw. die Datei
bekommt (Firefox).

Alle Texte zum Reinkopieren stehen in [STORE.md](STORE.md).

---

## Vorbereitung (einmalig)

1. **Anbieterangaben prüfen.** Name, Anschrift und E-Mail stehen nur in `docs/anbieter.json`.
   `node build.mjs` überträgt sie ins Impressum und in `docs/DATENSCHUTZ.md` und `docs/PRIVACY.md`.
   Ändert sich die E-Mail, auch unten in `STORE.md` und auf der Webseite (`website/index.html`,
   `website/en/index.html`) anpassen.
2. **Bauen.** Öffne im Projektordner eine Eingabeaufforderung und gib ein:
   ```
   node build.mjs
   ```
   Danach gibt es:
   - `dist/tagcheck-chrome.zip` – für den Chrome Web Store
   - `dist/tagcheck-firefox.zip` – für Firefox
   - `website/datenschutz.html` und `website/impressum.html` – Datenschutzerklärung und Impressum
     für `tagcheck.info`
     (die Datenschutzerklärung zusätzlich in `backend/public/`, also auch unter der Server-Adresse)
3. **Webseite hochladen.** Committe und pushe die Änderungen und klicke in Plesk beim Repository
   auf **Jetzt abrufen** und **Bereitstellen**. Damit die Seite unter `tagcheck.info` erscheint,
   braucht die Domain einmalig den Ordner `website` als Dokumentstamm:
   - **Liegt `tagcheck.info` im selben Abonnement wie das Backend** (Normalfall): In Plesk bei
     `tagcheck.info` auf **Hosting-Einstellungen** klicken und als **Dokumentenstamm** den Ordner
     `website` im Repository-Ordner des Backends eintragen, z. B. `api.tagcheck.info/website`.
     Speichern. Ab dann aktualisiert jedes **Bereitstellen** auch die Datenschutz-Seite.
   - **Liegt `tagcheck.info` in einem eigenen Abonnement:** Dort bei `tagcheck.info` unter **Git**
     dasselbe Repository noch einmal hinzufügen (Bereitstellungspfad `tagcheck.info`) und als
     Dokumentenstamm `tagcheck.info/website` eintragen. Hier musst du nach Änderungen an der
     Datenschutzerklärung auch dieses Repository abrufen und bereitstellen.
   - SSL-Zertifikat (Let's Encrypt) für `tagcheck.info` **und** `api.tagcheck.info` ausstellen.

   Prüfe im Browser, dass https://tagcheck.info/datenschutz.html deine Angaben zeigt und
   https://api.tagcheck.info/api.php?action=health eine Versionsnummer meldet.

> Die Store-Fassung hat die Server-Adresse `https://api.tagcheck.info` fest eingebaut. In den
> Einstellungen steht sie unter **Erweitert** nur noch zum Ansehen. Die Entwicklerfassung
> (Ordner `extension/`) nutzt dieselbe Adresse als Standard, lässt sie dort aber ändern.
> `config.php` und die erlaubten Kennungen (`allowed_origins`) gelten für alle Adressen, unter denen
> die Installation erreichbar ist, weil der Server nur die Kennung der Erweiterung prüft, nicht die
> Domain.

---

## Teil A: Chrome Web Store

### 1. Entwicklerkonto anlegen

1. Öffne https://chrome.google.com/webstore/devconsole und melde dich mit deinem Google-Konto an.
2. Stimme der Entwicklervereinbarung zu und bezahle die **einmalige Registrierungsgebühr**
   (5 US-Dollar).
3. Trage unter **Konto** eine Kontakt-E-Mail ein und bestätige sie (Google schickt einen Link).

### 2. Erweiterung hochladen

1. Klicke auf **Neuer Artikel** (oben rechts).
2. Wähle `dist/tagcheck-chrome.zip` aus und lade sie hoch.
3. Chrome legt den Artikel an und zeigt die **Artikel-ID** – 32 Kleinbuchstaben (a bis p), z. B.
   `abcdefghijklmnopabcdefghijklmnop`. Du findest sie auch später in der Adresszeile des
   Dashboards und unter **Paket**.

### 3. Store-ID beim Server eintragen – jetzt, vor dem Einreichen

Die Prüfer bei Google testen die Erweiterung. Damit der Server ihre Anfragen annimmt, muss die
neue Kennung schon jetzt erlaubt sein:

1. Öffne in Plesk **Dateien** und dort `backend/config.php`.
2. Ergänze unter `allowed_origins` eine Zeile mit deiner Artikel-ID:
   ```php
   'allowed_origins' => [
       'chrome-extension://deine-entwickler-kennung',   // bleibt für deine Entwicklerfassung
       'chrome-extension://HIER-DIE-ARTIKEL-ID',        // neu: Chrome Web Store
       'moz-extension://*',                              // Firefox (alle Installationen)
   ],
   ```
3. Speichern. Fertig – ein Neustart ist nicht nötig.

> Für Firefox ist nichts einzutragen: `moz-extension://*` erlaubt bereits alle Firefox-Installationen.

### 4. Store-Eintrag ausfüllen

Im linken Menü:

- **Store-Eintrag**
  - Beschreibung: aus `STORE.md` (Deutsch und English, oben die Sprache umschalten).
  - Kategorie: **Lifestyle → Shopping**.
  - Sprache: Deutsch und Englisch.
  - Symbol: wird aus der ZIP übernommen (128 × 128).
  - Screenshots: `docs/store/1-gruen.png`, `2-gelb.png`, `3-rot.png` (je 1280 × 800).
  - Website: https://github.com/schmutzskuz/anzeigen-check
- **Datenschutz**
  - Einzelzweck, Begründung jeder Berechtigung, „Remote-Code: Nein“, die angekreuzten Daten und
    die drei Bestätigungen: alles aus `STORE.md`.
  - Datenschutzerklärung: https://tagcheck.info/datenschutz.html
- **Vertrieb**
  - **Sichtbarkeit: Nicht gelistet.**
  - Regionen: alle (oder nur Deutschland, Österreich, Schweiz).

### 5. Einreichen

1. Klicke oben auf **Zur Überprüfung einreichen**.
2. Die Prüfung dauert meist wenige Tage, manchmal länger. Google schickt eine E-Mail.
3. Danach findest du unter **Store-Eintrag** den Link zur Erweiterung. Nur wer diesen Link hat,
   kann sie installieren.

---

## Teil B: Firefox (addons.mozilla.org)

Bei Firefox heißt „nicht gelistet“: **selbst verteilen**. Mozilla prüft und signiert die
Erweiterung, zeigt sie aber nirgends an. Du bekommst eine signierte Datei (`.xpi`), die du selbst
weitergibst.

### 1. Konto anlegen

1. Öffne https://addons.mozilla.org/developers/ und melde dich mit einem Firefox-Konto an (kostenlos).
2. Lies und akzeptiere die Entwicklervereinbarung.

### 2. Hochladen

1. Klicke auf **Neues Add-on einreichen**.
2. Wähle **Auf eigene Faust** („On your own“) – das ist die nicht gelistete Variante.
3. Lade `dist/tagcheck-firefox.zip` hoch.
4. Die automatische Prüfung läuft durch. Die Angaben zur Datenerhebung liest Firefox aus der
   Datei; du musst sie nicht eintippen. Warnungen kannst du lesen, Fehler dürfen keine kommen.
5. Frage nach Quellcode: **Nein** (der Code ist weder verkleinert noch gebündelt).
6. Falls ein Feld „Hinweise für Prüfer“ kommt: Text aus `STORE.md` einfügen.
7. Einreichen.

### 3. Signierte Datei herunterladen und weitergeben

1. Nach der Signierung (meist wenige Minuten) erscheint auf der Seite des Add-ons die Version mit
   einem Download-Link für die `.xpi`-Datei.
2. Diese Datei gibst du weiter, zum Beispiel als Anhang eines GitHub-Releases. Nimm dabei den Haken
   bei **Set as the latest release** heraus: Der App-Download der Webseite zeigt auf das neueste
   Release, und das muss `tagcheck.apk` enthalten (siehe [APP.md](APP.md)).
3. Installieren: Datei in Firefox auf ein Fenster ziehen, oder `about:addons` öffnen → Zahnrad →
   **Add-on aus Datei installieren**.

> Firefox ab Version 140 ist nötig (wegen der Angaben zur Datenerhebung).

---

## Links auf tagcheck.info eintragen (nach der Freigabe)

Auf der Webseite zeigen die beiden Knöpfe „Für Chrome & Edge“ und „Für Firefox“ noch ins Leere
(`#bald` bzw. `#soon`). Die Stellen sind mit `STORE-LINK` markiert, und zwar in **zwei** Dateien:
`website/index.html` (Deutsch) und `website/en/index.html` (Englisch).

1. **Chrome & Edge:** Bei `STORE-LINK CHROME` `href="#bald"` (englisch: `href="#soon"`) durch
   die Adresse des Eintrags im Chrome Web Store ersetzen
   (`https://chromewebstore.google.com/detail/…`, steht im Dashboard bei „Store-Eintrag“).
2. **Firefox:** Die signierte `.xpi`-Datei nach `website/` legen, z. B. als
   `website/tagcheck.xpi`, und bei `STORE-LINK FIREFOX` `href="/tagcheck.xpi"` eintragen.
   Damit Firefox die Datei direkt installiert statt sie herunterzuladen, muss der Server sie als
   `application/x-xpinstall` ausliefern. Bei Apache reicht dafür eine Datei `website/.htaccess`
   mit der Zeile `AddType application/x-xpinstall .xpi`.
3. Den Absatz unter `STORE-HINWEIS` („Die Erweiterung wird gerade … geprüft“) in beiden Dateien
   löschen.
4. Committen, pushen, in Plesk **Jetzt abrufen** und **Bereitstellen**.

---

## Neue Version veröffentlichen

1. Version in `extension/manifest.json` erhöhen (macht Claude beim Push automatisch).
2. `node build.mjs`
3. **Chrome:** Dashboard → Artikel → **Paket** → **Neues Paket hochladen** → ZIP wählen →
   **Zur Überprüfung einreichen**. Die Artikel-ID bleibt gleich; `config.php` musst du nicht
   ändern.
4. **Firefox:** Seite des Add-ons → **Neue Version hochladen** → ZIP wählen. Danach die neue
   `.xpi` weitergeben. (Automatische Updates gibt es bei selbst verteilten Add-ons nur mit
   eigener Update-Adresse; das ist noch nicht eingerichtet.)

## Wenn etwas nicht klappt

| Problem | Lösung |
|---|---|
| Im Panel steht „Datenbank-Abgleich nicht möglich: Server nicht erreichbar“ | Artikel-ID in `config.php` prüfen (Schritt A3), genau 32 Buchstaben, mit `chrome-extension://` davor |
| Chrome lehnt ab: Beschreibung zu lang | Die Kurzbeschreibung kommt aus dem Manifest und hat höchstens 132 Zeichen – nicht im Store ändern |
| AMO meldet „data_collection_permissions“ | Mit `node build.mjs` neu bauen; die Angaben stehen nur in der Firefox-Fassung |
| Datenschutz-Seite zeigt noch Platzhalter | Platzhalter in beiden Markdown-Dateien ersetzen, `node build.mjs`, pushen, in Plesk bereitstellen |
