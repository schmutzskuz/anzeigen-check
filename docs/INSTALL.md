# TagCheck installieren

**TagCheck – Betrugswarnung für Kleinanzeigen.** TagCheck besteht aus zwei Teilen:

1. der **Erweiterung** für den Browser. Wenn du eine Anzeige auf kleinanzeigen.de öffnest, zeigt
   sie oben rechts eine Ampel mit Gründen, warum die Anzeige verdächtig sein könnte (oder warum
   nicht).
2. dem **Server (Backend)**. Er merkt sich Prüfsummen von Fotos und Texten und erkennt so, wenn
   dieselben Fotos bei einem anderen Verkäufer auftauchen.

Die Erweiterung funktioniert auch ohne Server, dann entfällt nur der Datenbank-Vergleich.

- [Teil A: Server in Plesk einrichten](#teil-a-server-in-plesk-einrichten) (einmalig)
- [Teil B: Erweiterung installieren](#teil-b-erweiterung-installieren)
- [Teil C: Erweiterung und Server verbinden](#teil-c-erweiterung-und-server-verbinden)
- [Teil D: Benutzen](#teil-d-benutzen)

---

## Teil A: Server in Plesk einrichten

Die Anleitung benutzt die Adresse `api.tagcheck.info`. Je nach Plesk-Version heißen einzelne
Menüpunkte etwas anders.

**Voraussetzungen:** Der aktuelle Stand des Projekts ist zu GitHub hochgeladen (Branch `main`),
und in Plesk gibt es PHP 8.2 oder neuer, MySQL oder MariaDB und die Erweiterung „Git“.

### 1. Subdomain anlegen

1. Öffne in Plesk **Websites & Domains** → **Subdomain hinzufügen**.
2. Name: `api`, übergeordnete Domain: `tagcheck.info`.
3. Den vorgeschlagenen Ordner (`api.tagcheck.info`) lässt du so und bestätigst mit **OK**.

Wird deine Domain bei einem anderen Anbieter verwaltet, muss dort zusätzlich ein DNS-Eintrag für
`api` auf die IP-Adresse deines Servers zeigen.

### 2. HTTPS einschalten

1. Bei `api.tagcheck.info` auf **SSL/TLS-Zertifikate** klicken.
2. Ein kostenloses Zertifikat von **Let's Encrypt** ausstellen.
3. **Von HTTP auf HTTPS weiterleiten** einschalten.

Ohne gültiges Zertifikat verbindet sich die Erweiterung nicht.

### 3. PHP-Version wählen

Bei `api.tagcheck.info` auf **PHP** (bzw. **PHP-Einstellungen**) klicken, **8.2 oder neuer** wählen
und speichern. Die PHP-Erweiterung `pdo_mysql` ist normalerweise schon aktiv.

### 4. Programm per Git auf den Server holen

1. Bei `api.tagcheck.info` auf **Git** → **Repository hinzufügen** klicken.
2. Wähle **Remote-Repository** und trage die Adresse ein:
   - **Öffentliches** GitHub-Repository: `https://github.com/schmutzskuz/anzeigen-check.git`
   - **Privates** Repository: `git@github.com:schmutzskuz/anzeigen-check.git`.
     Plesk zeigt dann einen **öffentlichen SSH-Schlüssel**. Kopiere ihn auf GitHub in das
     Repository unter **Settings → Deploy keys → Add deploy key** (Schreibzugriff **nicht**
     ankreuzen).
3. Branch: `main`.
4. Zielordner (Bereitstellungspfad): der Ordner der Subdomain, also `api.tagcheck.info`.
5. Bestätigen. Falls Plesk nicht sofort bereitstellt, klicke auf **Jetzt abrufen** und
   **Bereitstellen**.

Im **Dateimanager** müssen jetzt im Ordner `api.tagcheck.info` die Ordner `backend`, `docs` und
`extension` liegen.

### 5. Document Root setzen

1. Bei `api.tagcheck.info` auf **Hosting-Einstellungen** (bzw. **Hosting**) klicken.
2. Als **Dokumentenstamm** eintragen: `api.tagcheck.info/backend/public`
3. Speichern.

Das ist wichtig: Von außen darf nur der Ordner `public` erreichbar sein. Die Datei mit deinem
Datenbank-Passwort liegt eine Ebene darüber.

### 6. Datenbank anlegen

1. **Websites & Domains** → **Datenbanken** → **Datenbank hinzufügen**.
2. Datenbankname z. B. `anzeigencheck`, zugehörige Website: `api.tagcheck.info`.
3. Einen Datenbankbenutzer anlegen und ein starkes Passwort erzeugen lassen.
   Notiere **Datenbankname, Benutzername und Passwort**.
4. **OK**.

### 7. Tabellen importieren

1. Bei der neuen Datenbank auf **phpMyAdmin** klicken.
2. Links die Datenbank anklicken, oben den Reiter **Importieren** wählen.
3. Die Datei `backend/schema.sql` **von deinem Computer** auswählen und den Import starten.
4. Links erscheinen drei Tabellen: `ads`, `ad_images`, `rate_limit`.

### 8. config.php anlegen

1. Öffne im **Dateimanager** den Ordner `api.tagcheck.info/backend`.
2. Kopiere `config.example.php` und nenne die Kopie `config.php`.
3. Öffne `config.php` zum Bearbeiten und trage ein:

   | Eintrag | Wert |
   |---|---|
   | `host` | `localhost` (oder was Plesk bei der Datenbank anzeigt) |
   | `port` | `3306` |
   | `name` | dein Datenbankname |
   | `user` | dein Datenbankbenutzer |
   | `password` | das Passwort (enthält es `'` oder `\`, setze je ein `\` davor) |
   | `salt` | eine lange Zufallszeichenfolge, siehe unten |
   | `allowed_origins` | die Kennung deiner Erweiterung, siehe Teil C |
   | `feedback_key` | ein geheimer Schlüssel für den Abruf der Rückmeldungen (mindestens 32 Zeichen, siehe unten) |

   Eine Zufallszeichenfolge für `salt` erzeugst du auf deinem Windows-Rechner in der PowerShell:

   ```powershell
   $b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') })
   ```

   Für `feedback_key` erzeugst du mit demselben Befehl eine zweite, **andere** Zeichenfolge. Bleibt
   dort der Platzhalter stehen, ist der Abruf der Rückmeldungen abgeschaltet; alles andere läuft.

4. Speichern.

`config.php` ist nicht Teil von Git. Sie bleibt bei Aktualisierungen auf dem Server erhalten.

### 9. Prüfen

Öffne im Browser: <https://api.tagcheck.info/api.php?action=health>

Richtig ist diese Antwort:

```json
{"ok":true,"version":"1.2.0"}
```

| Du siehst | Ursache und Lösung |
|---|---|
| `config.php fehlt` | Datei liegt nicht in `backend/` oder heißt anders (Schritt 8). |
| `Datenbank-Zugangsdaten fehlen` | `name` oder `user` in `config.php` ist leer. |
| `salt fehlt oder ist kürzer …` | `salt` mit mindestens 32 Zeichen eintragen. |
| `Datenbank nicht erreichbar` | Name, Benutzer, Passwort oder Host stimmen nicht. |
| `wurde schema.sql importiert?` | Schritt 7 wiederholen. |
| Fehler 404 | Dokumentenstamm prüfen (Schritt 5). |
| Quelltext statt Antwort oder Download | PHP ist für die Subdomain nicht aktiv (Schritt 3). |
| Leere Seite oder Fehler 500 | In Plesk unter **Protokolle** nachsehen; meist ein Tippfehler in `config.php`. |

### 10. Täglichen Cronjob einrichten

Er löscht Anzeigen, die seit 365 Tagen niemand mehr geöffnet hat, außerdem Rückmeldungen nach 180 Tagen und
die Adressen der Play-Store-Tester nach 90 Tagen.

1. Bei `api.tagcheck.info` auf **Geplante Aufgaben** → **Aufgabe hinzufügen**.
2. Aufgabentyp: **PHP-Skript ausführen**.
3. Skriptpfad: `api.tagcheck.info/backend/cron/cleanup.php` (am besten über das Ordner-Symbol
   auswählen).
4. PHP-Version: dieselbe wie in Schritt 3.
5. Ausführen: **täglich**, zum Beispiel um 03:15 Uhr.
6. Speichern und einmal **Jetzt ausführen** anklicken. Die Ausgabe lautet etwa:
   `Aufgeräumt: 0 Anzeigen, 1 Rate-Limit-Zeilen gelöscht.`

### Später aktualisieren

Neuen Stand zu GitHub hochladen, dann in Plesk bei **Git** auf **Jetzt abrufen** und
**Bereitstellen** klicken. Danach Schritt 9 wiederholen.

---

## Teil B: Erweiterung installieren

Du brauchst den Projektordner `anzeigen-check` auf deinem Computer. **Chrome und Edge** laden den
Unterordner **`extension`**, **Firefox** den Ordner **`dist/firefox`**. Verschiebe oder lösche den
geladenen Ordner danach nicht, der Browser liest die Erweiterung direkt von dort.

### Vorbereitung (einmalig, für alle Browser)

Erweiterung und Android-App teilen sich einen Teil des Codes (Ordner `core`). Ein kleines Skript
kopiert ihn in den Ordner `extension`. Dafür muss einmalig **Node.js** installiert sein
(kostenlos von <https://nodejs.org>, die „LTS“-Version).

1. Öffne den Ordner `anzeigen-check` im Explorer, klicke mit der rechten Maustaste auf eine freie
   Stelle und wähle **Im Terminal öffnen**.
2. Gib diesen Befehl ein und drücke Enter:

   ```powershell
   node build.mjs
   ```

   Am Ende steht *TagCheck …* mit einer Liste der erzeugten Dateien. Danach gibt es im Ordner
   `extension` die Unterordner `core` und `_locales` und den Ordner `dist/firefox`.

### Chrome (und Edge)

1. Gib oben in die Adresszeile `chrome://extensions` ein und drücke Enter
   (in Edge: `edge://extensions`).
2. Schalte oben rechts den **Entwicklermodus** ein (in Edge links unten).
3. Klicke auf **Entpackte Erweiterung laden** (in Edge: **Entpackte laden**).
4. Wähle den Ordner `extension` aus.
5. Optional: Klicke auf das Puzzleteil-Symbol neben der Adresszeile und hefte
   „TagCheck“ an, damit das Symbol immer sichtbar ist.

### Firefox (ab Version 140)

Firefox braucht eine leicht angepasste Fassung. Die hat `node build.mjs` in der Vorbereitung schon
im Ordner `dist/firefox` erzeugt.

1. Gib in Firefox in die Adresszeile `about:debugging#/runtime/this-firefox` ein und drücke Enter.
2. Klicke auf **Temporäres Add-on laden …**.
3. Öffne den Ordner `dist/firefox` und wähle die Datei `manifest.json` aus. Nimm **nicht** die
   Datei aus `extension` – damit startet Firefox die Erweiterung nicht richtig.

Firefox entfernt temporäre Add-ons beim Beenden. Nach einem Neustart wiederholst du die Schritte.

Erscheint auf Kleinanzeigen kein Panel: Gib `about:addons` ein, öffne „TagCheck“ →
**Berechtigungen** und erlaube den Zugriff auf die Kleinanzeigen-Adressen.

### Nach einer Aktualisierung

Wenn sich `backend/schema.sql` geändert hat (steht im `CHANGELOG.md`, z. B. bei Server-Version
0.7.0, 0.8.0, 0.9.0, 0.10.0, 1.3.0 und 1.4.0): Importiere die Datei wie in Schritt 7 noch einmal. Vorhandene Daten bleiben erhalten, es
kommen nur neue Tabellen dazu.

Wenn sich Dateien in den Ordnern `extension` oder `core` geändert haben: Zuerst wieder
`node build.mjs` ausführen (siehe Vorbereitung), dann

- **Chrome/Edge:** auf der Erweiterungsseite beim TagCheck auf **Neu laden** (Pfeil-Symbol)
  klicken.
- **Firefox:** beim TagCheck auf **Neu laden** klicken.

Lade danach die geöffnete Anzeige neu.

---

## Teil C: Erweiterung und Server verbinden

### Lokal testen

Für die Chatprüfung brauchst du keinen Server. Lade die Entwicklerfassung
in einem separaten Browserprofil und leere in **Einstellungen → Erweitert**
die Server-Adresse. Speichere die Einstellung vor dem ersten Anzeigenaufruf.
Die Chatprüfung funktioniert lokal, beim Anzeigencheck entfällt der
Datenbankvergleich. Für den vollständigen Abgleich eine eigene Test-API mit
separater Datenbank verwenden und nur dort die konkrete Testkennung zulassen.

Bei lokal geladenen Chrome- und Edge-Ordnern hängt die Kennung vom Pfad ab.
Ein lokal entpacktes Store-Paket hat eine feste Server-Adresse, bekommt aber
eine andere Kennung als der Store-Eintrag. Ein HTTP 403 beim Abgleich kann
daran liegen. Für diesen Test keine produktiven Freigaben ändern.

**Direktimport seit Browser 2.0.1**

Die öffentliche 2.0.1 stammt aus M2.17. Der interne Stand M2.19 trägt dieselbe Nummer, enthält aber bereits die für 2.0.2 geplante Datenschutzänderung. In dieser Testfassung erlaubst du in Chrome und Edge zuerst ausdrücklich die Anzeigenprüfung, falls du den Verbindungstest oder die Anzeigenprüfung verwenden möchtest. Für Chat und Links ist diese Freigabe entbehrlich.

Für den lokalen Kandidaten mit `TAGCHECK_RC=browser` gilt bei der Installation
aus Teil B für Chrome und Edge weiterhin `extension/`. Für Firefox wählst du
in diesem Fall `dist/browser-build/firefox/manifest.json`. Verwende jeweils
ein separates Testprofil, damit die Store-Installation unverändert bleibt.

1. Klicke bei der entpackten Chrome-Erweiterung unter `chrome://extensions`
   auf **Neu laden**. Aktualisiere anschließend den Kleinanzeigen-Tab und
   öffne dort eine längere Testunterhaltung mit einer Bewertungsbestätigung.
2. Öffne in diesem Tab **TagCheck → Chat prüfen → Aktuelle Unterhaltung prüfen**.
   Erst der letzte Klick liest die geladenen Nachrichten. Das Menü zeigt
   die Einschätzung und getrennt die Zahl geprüfter und geladener Beiträge.
   Schon geladene Texte außerhalb des Scrollausschnitts zählen mit. TagCheck
   scrollt nicht und fordert keine älteren Nachrichten an. Prüfe bei gleichem
   Ladestand oben, in der Mitte und unten. Die Zahlen sollten gleich bleiben.
   Lade ältere Beiträge bei Bedarf selbst. Erst **Erneut prüfen** übernimmt sie.
3. Wähle **Details und Nachrichten ansehen**. Vergleiche die Nachrichten mit
   dem Stand beim Prüfen. Eigene Beiträge stehen rechts und liefern nur Kontext.
   Zusammengehörige Warnungen nennen die Nummer des jeweils anderen Beitrags.
   Mit **Absender überprüfen** kannst du Rollen korrigieren und neu analysieren.
   Ein Neuladen des Detailtabs stellt keine privaten Nachrichten wieder her.
4. Über **Text einfügen oder Screenshots prüfen** kannst du auch ohne geöffnete
   Unterhaltung arbeiten. Eingefügter Text wird zeilenweise ohne Zuordnung zu
   Personen gezeigt. Kontrolliere bei Bildern den erkannten Ausschnitt und die
   Rollen. Bei unklarer Zuordnung kann ein Hinweis nur im Gesamtergebnis stehen.

Bei einer Zahlungsanfrage mit anschließender Preisabsage siehst du in den
Details zwei neutrale Hinweise an den jeweiligen Stellen. Die Nummerierung
läuft mit der nächsten Chatnachricht weiter. Eine Anfrage bestätigt keinen
Zahlungseingang. Ein abgelehnter Preis bedeutet keine Absage an den Käuferschutz.

Erkannte Datumszeilen, Bewertungsfragen mit fünf Sternen, Bestätigungen und Löschhinweise zählen nicht
als Chatbeiträge. Bei unbekannten Karten, mehreren sichtbaren Listen oder unklarer Struktur
bricht der Import ab. Auch bei mehr als 500 Nachrichten oder über 48.000
Zeichen kannst du stattdessen Text einfügen oder Screenshots auswählen.

**Bei Importproblemen in der Entwicklerfassung** lade in Chrome oder Edge
den Ordner `extension/`. Öffne nach dem Neuladen des Kleinanzeigen-Tabs
„Chat prüfen“. Setze das Häkchen bei „Lokale Diagnose für diese Prüfung“
und klicke auf „Aktuelle Unterhaltung prüfen“ oder „Erneut prüfen“.
Bei einem Abbruch steht unter der Meldung ein technischer Hinweis.
„Eintrag 4“ meint die vierte geladene Zeile einschließlich Systemkarten
und Trennzeilen. Die Position zählt von oben, unabhängig vom Scrollstand.
Für die Fehlersuche genügt dieser Hinweis. Bitte keine privaten Nachrichten
oder vollständigen Chats weitergeben. Das Häkchen gilt für einen Versuch.

### Eigener Server für die Entwicklerfassung

1. Klicke auf das TagCheck-Symbol (Etikett) in der Werkzeugleiste und dann auf **Einstellungen**.
2. Klicke unten auf **Erweitert**. Dort steht die **Kennung dieser Erweiterung**, in Chrome etwa
   `chrome-extension://abcdefgh…`. Klicke auf **Kopieren**.
3. Trage sie auf dem Server in `config.php` unter `allowed_origins` ein:

   ```php
   'allowed_origins' => [
       'chrome-extension://deine-kopierte-kennung',
       'moz-extension://*',
   ],
   ```

   Die Zeile `moz-extension://*` ist für Firefox, dort musst du nichts kopieren. Für Edge oder
   einen zweiten Rechner kommt je eine weitere Zeile dazu, wenn dort eine andere Kennung steht.
4. Zurück in den Einstellungen unter **Erweitert**: Die **Server-Adresse** ist mit
   `https://api.tagcheck.info` vorausgefüllt. Klicke auf **Verbindung testen**.

> Die Store-Fassung (Chrome Web Store, signierte Firefox-Datei) hat die Server-Adresse fest
> eingebaut und zeigt keine Kennung; ihre Kennung trägst du einmalig beim Veröffentlichen ein,
> siehe [VEROEFFENTLICHEN.md](VEROEFFENTLICHEN.md).
5. Richtig ist: *Verbindung in Ordnung (Server-Version 1.2.0).* Steht dort eine ältere Version,
   aktualisiere den Server (Teil A, „Später aktualisieren“).

Prüfe bei einem Ordnerwechsel die lokale Kennung erneut.

### Sprache

Die Erweiterung spricht Deutsch oder Englisch. Standard ist **Automatisch**: Sie folgt der
Sprache deines Browsers (alles außer Deutsch ergibt Englisch). In den Einstellungen kannst du
unter **Sprache** fest **English** oder **Deutsch** wählen; das gilt sofort, auch für schon
geöffnete Anzeigen.

### Vergleichsdaten speichern

Browser 2.0.0 und die öffentliche 2.0.1 verwenden „Anonyme Hashes teilen“ (anfangs an). Für 2.0.2 ist „Vergleichsdaten freiwillig speichern lassen“ vorgesehen (anfangs aus, auch nach einem Update). Auswahl ändern und speichern.

- Auch ohne Beitrag fragt die aktivierte Anzeigenprüfung bei eingerichtetem Server Vergleichswerte mit Anzeigen-IDs, Prüfsummen und Eckdaten ab. Technische Daten für Abrufgrenzen fallen weiterhin an.
- Mit Beitrag speichert der Server auch Vergleichsdaten für spätere Prüfungen. Die Fotoabfrage zur Verkäuferliste vergleicht nur. Der separate Satzabgleich kann Prüfsummen aus Textauszügen weiterer Anzeigen beitragen.
- Der normale Abgleich sendet keine Fotodateien oder Volltexte an TagCheck. Freiwillige Bewertungsmeldungen enthalten auch Titel und Beschreibung. Details zu Freigaben, IP-Prüfsummen und Fristen in der [Datenschutzerklärung](DATENSCHUTZ.md).

---

## Teil D: Benutzen

1. Öffne eine beliebige Anzeige auf [kleinanzeigen.de](https://www.kleinanzeigen.de).
   War der Tab schon vor der Installation offen, lade die Seite einmal neu.
2. Oben rechts erscheint das Panel mit dem **Vertrauens-Score** von 0 bis 100.
   **100 heißt unauffällig**, je niedriger, desto vorsichtiger solltest du sein:
   - **Grün** (70 bis 100): unauffällig
   - **Gelb** (41 bis 69): Vorsicht
   - **Rot** (0 bis 40): hohes Risiko

   Das Ergebnis siehst du auch am **Symbol in der Werkzeugleiste**: Häkchen (grün), Strich (gelb)
   oder Kreuz (rot). Auf anderen Seiten zeigt es ein leeres Etikett.

   Darunter stehen die Gründe: Ein **Minus** senkt den Score, ein **Plus** spricht für die Anzeige.
   Verlangt der Text „Freunde und Familie“, gibt es höchstens 69 Punkte, also nie Grün.
   Treffen mehrere starke Warnsignale zusammen (zum Beispiel ein viel zu niedriger Preis und ein
   möglicherweise gehacktes Konto), gibt es höchstens 35 Punkte, also Rot.
3. Unten im Panel steht, was der **Datenbank-Abgleich** ergeben hat. Er braucht ein paar
   Sekunden. Das Ergebnis wird 24 Stunden gemerkt; **Zwischenspeicher leeren** in den
   Einstellungen erzwingt eine neue Prüfung.
4. Ein Klick auf die Kopfzeile klappt das Panel ein und wieder aus.
5. **Ähnliche Anzeigen suchen** im Panel durchsucht Kleinanzeigen nach dieser Anzeige. Du siehst
   Anzeigen anderer Verkäufer mit **gleichem Foto** oder **ähnlichem Titel**; ein gleiches Foto
   senkt den Vertrauens-Score (nutzen es mehrere Verkäufer, gilt es als Herstellerfoto und senkt
   ihn nur wenig). Außerdem vergleicht die Suche den **Preis**: Liegt er deutlich unter
   vergleichbaren Angeboten, senkt das den Score, und Pluspunkte für Abholung mit „Sicher
   bezahlen“ oder einen langjährigen Verkäufer entfallen. Je billiger, desto mehr Abzug (ab
   unter 70 % des üblichen Preises, bei Neuware wie „neu“, „versiegelt“ oder „OVP“ schon ab
   unter 85 %). Gibt es Zubehör dazu („Konsole + Spiel“, „mit Pro
   Controller und Tasche“) und ist es trotzdem billiger als die Konsole allein, zieht TagCheck
   mehr ab. Gesucht wird in der Kategorie der Anzeige – steht ein Gerät in einer unpassenden
   Kategorie (z. B. eine Konsole unter „Videospiele“), in der passenden („Konsolen“). Zubehör wie
   Controller, Hüllen oder Spiele zählt beim Preisvergleich eines Geräts nicht. Passen die gefundenen Preise gar
   nicht (viel billiger, weil z. B. nur Spiele gefunden wurden), steht im Panel „Vergleich
   unsicher“ und der Preis zählt nicht. Gibt es mindestens drei Anzeigen anderer Verkäufer mit
   **demselben Foto**, vergleicht TagCheck den Preis mit diesen – das trifft Sondereditionen
   genauer als der Titel. Nennt nur die **Beschreibung** die genaue Variante („Switch 2 in der
   Zelda Edition“, „Digital Edition“, „256 GB“), sucht TagCheck nach dieser Variante, vergleicht
   nur mit Anzeigen, die sie ebenfalls nennen, und zeigt „Variante aus Beschreibung erkannt: …“.
   Mit Server kommen Preise solcher Anzeigen aus der Datenbank dazu.
   Der **Preisvergleich läuft bei jeder Anzeige von selbst**. Damit Kleinanzeigen nicht ständig
   abgefragt wird, merkt sich TagCheck jede Suche 24 Stunden und nutzt sie für Anzeigen mit
   derselben Suche weiter; hat ein anderer Nutzer den Marktpreis in den letzten 24 Stunden
   ermittelt – mindestens zwei Nutzer mit ähnlichem Ergebnis –, kommt er vom Server und es wird gar nicht gesucht (dann steht „von anderen
   Nutzern“ dabei – ein Klick auf **Ähnliche Anzeigen suchen** sucht trotzdem selbst).
   Zugeklappt zeigt der Abschnitt nur eine Zeile, z. B. „Preisvergleich durchgeführt ·
   Marktpreis Ø 622 € · 16 vergleichbare Angebote“; grün heißt, der Vergleich hat geklappt.
   Möchtest du das nicht, entferne in den Einstellungen den Haken **Preisvergleich automatisch
   durchführen** und klicke auf **Speichern**; dann wird nur auf Klick gesucht. Es bleibt bei höchstens einer Suche je Anzeige
   und mindestens 10 Sekunden Abstand; dann wartet das Panel kurz. Verglichen wird die erste Seite der Suchergebnisse und je
   Ergebnis das erste Foto. Kein Treffer heißt also nicht, dass es keine Kopie gibt.
6. Im Abschnitt **Weitere Anzeigen (X)** prüft **Weitere Anzeigen des Verkäufers prüfen** die
   anderen Anzeigen dieses Verkäufers: wie viele er in den letzten Tagen eingestellt hat, zu
   welchen Preisen und ob es teure Neuwaren sind. Ein altes Konto, das plötzlich mehrere teure
   Artikel einstellt, kann gehackt sein. Ein ganz neues Konto mit mehreren teuren Geräten
   (Konsolen, Handys …) ist ebenfalls verdächtig. Viele günstige Gebrauchtsachen (Kellerräumung)
   gelten als normal. Bei einem Warnsignal geschieht das von selbst, höchstens einmal je Verkäufer und Tag.
   Ist ein Server eingetragen, vergleicht TagCheck außerdem das erste Foto jeder dieser Anzeigen
   mit der Datenbank. Nutzt ein anderer Verkäufer eines davon, steht das im Abschnitt und senkt
   den Score: um 35 Punkte bei genau einem anderen Verkäufer, um 5 bei einem Herstellerfoto, das
   mehrere nutzen, und um 15, wenn die Anzeige dieses Verkäufers älter ist. Auch bei vielen
   Treffern wird nur einmal abgezogen.
   Der Abschnitt lässt sich mit einem Klick auf die Überschrift einklappen.
7. Unter den Fotos der Anzeige findest du **Fotos rückwärts suchen**. Mit **Lens**, **TinEye**
   oder **Bing** prüfst du, ob ein Foto an anderer Stelle im Internet auftaucht. Erst bei diesem
   Klick wird die Adresse des Fotos an den jeweiligen Suchdienst geschickt.

Am Anfang ist die Datenbank leer. Treffer und Preisvergleiche gibt es erst, wenn schon ähnliche
Anzeigen geprüft wurden (für den Preisvergleich mindestens fünf).

**Wichtig:** Die Einschätzung ist automatisch und kein Beweis. Auch eine grüne Anzeige kann
Betrug sein. Bezahle nie per „Freunde und Familie“ und bleib beim Schreiben auf der Plattform.
