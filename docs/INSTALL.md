# Anzeigen-Check installieren

Anzeigen-Check ist eine Erweiterung für den Browser. Wenn du eine Anzeige auf kleinanzeigen.de
öffnest, zeigt sie oben rechts eine Ampel mit Gründen, warum die Anzeige verdächtig sein könnte
(oder warum nicht).

In der aktuellen Version läuft alles in deinem Browser. Es wird kein eigener Server gebraucht, und
die Erweiterung verschickt von sich aus keine Daten.

## Vorbereitung

Du brauchst den Projektordner `anzeigen-check` auf deinem Computer. Wichtig ist der
Unterordner **`extension`** – nur den wählst du gleich aus. Verschiebe oder lösche ihn danach
nicht, der Browser lädt die Erweiterung direkt von dort.

## Chrome (und Edge)

1. Gib oben in die Adresszeile `chrome://extensions` ein und drücke Enter
   (in Edge: `edge://extensions`).
2. Schalte oben rechts den **Entwicklermodus** ein (in Edge links unten).
3. Klicke auf **Entpackte Erweiterung laden** (in Edge: **Entpackte laden**).
4. Wähle den Ordner `extension` aus.
5. Optional: Klicke auf das Puzzleteil-Symbol neben der Adresszeile und hefte
   „Anzeigen-Check“ an, damit das Ampel-Symbol immer sichtbar ist.

## Firefox (ab Version 128)

1. Gib in die Adresszeile `about:debugging#/runtime/this-firefox` ein und drücke Enter.
2. Klicke auf **Temporäres Add-on laden …**.
3. Öffne den Ordner `extension` und wähle die Datei `manifest.json` aus.

Firefox entfernt temporäre Add-ons beim Beenden. Nach einem Neustart wiederholst du die Schritte.

Erscheint auf Kleinanzeigen kein Panel: Gib `about:addons` ein, öffne „Anzeigen-Check“ →
**Berechtigungen** und erlaube den Zugriff auf `www.kleinanzeigen.de`.

## Benutzen

1. Öffne eine beliebige Anzeige auf [kleinanzeigen.de](https://www.kleinanzeigen.de).
   War der Tab schon vor der Installation offen, lade die Seite einmal neu.
2. Oben rechts erscheint das Panel:
   - **Grün** (unter 30 Punkte): unauffällig
   - **Gelb** (30 bis 59 Punkte): Vorsicht
   - **Rot** (ab 60 Punkte): hohes Risiko
3. Ein Klick auf die Kopfzeile klappt das Panel ein und wieder aus.
4. Unter den Fotos der Anzeige findest du **Fotos rückwärts suchen**. Mit **Lens**, **TinEye**
   oder **Bing** prüfst du, ob ein Foto an anderer Stelle im Internet auftaucht. Erst bei diesem
   Klick wird die Adresse des Fotos an den jeweiligen Suchdienst geschickt.

**Wichtig:** Die Einschätzung ist automatisch und kein Beweis. Auch eine grüne Anzeige kann
Betrug sein. Bezahle nie per „Freunde und Familie“ und bleib beim Schreiben auf der Plattform.

## Nach einer Aktualisierung

Wenn sich Dateien im Ordner `extension` geändert haben, klicke auf der Erweiterungsseite beim
Anzeigen-Check auf **Neu laden** (Chrome: Pfeil-Symbol, Firefox: „Neu laden“). Lade danach die
geöffnete Anzeige neu.
