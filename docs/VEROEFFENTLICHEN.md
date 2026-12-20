# TagCheck im Browser aktualisieren

## Stand vor der Freigabe

Version 2.0.0 ist ein lokaler Kandidat. Die bestehenden Einträge liefern 1.6.1.
Ein Push auf main aktualisiert weder einen Store noch den von Plesk verwendeten
Branch deploy. **Upload, Einreichung und Veröffentlichung erst nach ausdrücklicher
Freigabe.** Für die Website gilt eine eigene Freigabe nach dem Store-Start.

| Browser | Ziel für das Update | Datei in `dist/browser-2.0.0-m210/` |
|---|---|---|
| Chrome und Edge | [Chrome Web Store](https://chromewebstore.google.com/detail/tagcheck/bndojpogdagfkjfcdjjapgdmgllpmllm) · `bndojpogdagfkjfcdjjapgdmgllpmllm` | `tagcheck-chrome.zip` |
| Firefox | [Mozilla Add-ons](https://addons.mozilla.org/firefox/addon/tagcheck-scam-alerts/) · `tagcheck@schmutzskuz` | `tagcheck-firefox.zip` |

Edge verwendet über die Projektseite denselben Chrome-Web-Store-Eintrag.
[Microsoft beschreibt die Installation aus dem Chrome Web Store](https://support.microsoft.com/en-us/edge/add-turn-off-or-remove-extensions-in-microsoft-edge-9c0ec68c-2fbc-2f2c-9ff0-bdc76f46b026).
Kein drittes ZIP, keine neue Kennung und keine Änderung der erlaubten Server-Ursprünge.
Firefox erhält seine Signatur über den gelisteten AMO-Eintrag. Keine selbst gehostete XPI.

## 1. Lokal prüfen

Im Projektstamm in einer eigenen PowerShell mit Node ab 22 arbeiten.
Die Befehle erstellen Browser-Pakete und aktualisieren generierte Kopien.
Keine Android-Veröffentlichung und kein Hochladen.

```powershell
$env:TAGCHECK_RC = '1'
node build.mjs
node tests/alle.mjs
node tests/chrome.mjs
# TAGCHECK_FIREFOX auf die vorhandene Firefox-Testdatei setzen
node tests/firefox.cjs
# Anschließend TAGCHECK_CHROME auf die vorhandene msedge.exe setzen
node tests/chrome/gesamt.cjs
node tests/chrome/store.cjs
node tests/chrome/rueckmeldung.cjs
Get-FileHash dist/rc-build/tagcheck-*.zip -Algorithm SHA256
```

- Bei einem Fehler anhalten, übersprungene Tests nachholen. Im Release-Ordner
  `SHA256SUMS.txt` gegen die ausgewählten ZIPs prüfen. Bei Abweichung die Ursache
  klären. Keine Kandidaten überschreiben. Nur die beiden geprüften ZIPs hochladen.
- Manifest direkt im ZIP-Stamm, MV3, Version 2.0.0, beide Sprachen, Statusicons,
  festes Backend `https://api.tagcheck.info`. Chrome nutzt einen Service Worker,
  Firefox Hintergrundskripte ab Desktop 140 und Android 142. Keine eigene Chrome-ID
  ins Manifest schreiben. Unveränderte API- und Hostrechte. Die neuen optionalen Firefox-Datenfreigaben
  und den Ausschluss privater Fenster mit STORE.md abgleichen.
- [Datenschutzerklärung](https://tagcheck.info/datenschutz.html) in beiden Sprachen,
  [Health](https://api.tagcheck.info/api.php?action=health) mit Backend 1.12.0 und
  Antworten für die bestehenden Erweiterungsursprünge prüfen. Produktiv keine Testmeldungen.
- [Store-Texte, Datenschutz und Bildauswahl](STORE.md) vor dem Upload mit beiden
  Portalen abgleichen. Auch den freiwilligen Freitext bei Rückmeldungen berücksichtigen.
  Bei ungeklärter Dateneinstufung stoppen. Keine zusätzlichen Berechtigungen ohne
  Abstimmung. Keine Zugangsdaten ins Repository oder in den Chat übernehmen.

## 2. Freigabe und Reihenfolge

0. **Vor jedem Upload.** Nur die korrigierten M2.10-Dateien verwenden. Die M2.9-ZIPs
   bleiben als Vergleich erhalten. Betreiberbestätigung und gesonderte Veröffentlichung
   der angepassten Datenschutzseiten auf tagcheck.info und api.tagcheck.info abwarten.
   Die Homepage bleibt unverändert. Links, Limited Use in beiden Sprachen und den
   Hinweis zur manuellen Prüfung kontrollieren. In Firefox möglichst den Systemdialog
   für beide optionalen Kategorien einzeln, Ablehnung und Widerruf in einem Testprofil
   ausprobieren. Ohne Einreichungsfreigabe keine Daten in Portalen speichern.
   Der lokale Ordner enthält texte/ mit den Formularfeldern und bilder/ mit den
   vier Aufnahmen, dem Logo und dem deutschen Werbebild. Die Firefox-spezifischen
   Texte enthalten den Zusatz bereits. Die Kurzbeschreibung ist die Manifestbeschreibung.
   Nur die beiden ZIPs aus der Tabelle sind Erweiterungspakete.

   **Edge abgleichen.** Im [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/overview)
   nur nach einem bestehenden TagCheck-Produkt suchen. Der dokumentierte Edge-Weg
   läuft über Chrome. Ohne eigenen Eintrag dort aufhören. Falls doch vorhanden,
   Produkt-ID, Erweiterungs-ID und Zulassung des Ursprungs am Server abgleichen.
   Bei Abweichung stoppen. Nur mit eigener Freigabe am vorhandenen Produkt ein Update
   mit dem Chrome-ZIP beginnen, Sprachen, Bilder, Datenschutz und Prüferhinweise
   übernehmen. [Microsoft veröffentlicht nach Zertifizierung](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension).
   Ohne explizit bestätigte Rückstellung erst bei Freigabe zur direkten Veröffentlichung
   zusammen mit Firefox einreichen.


1. **Chrome für Chrome und Edge vorlegen.** Mit dem Inhaberkonto im
   [Chrome Developer Dashboard](https://chrome.google.com/webstore/devconsole)
   TagCheck über die obige ID öffnen. Unter Paket das neue Chrome-ZIP auswählen.
   Unter Store-Eintrag Deutsch und Englisch, Logo und Bilder abgleichen, unter
   Datenschutz Einzelzweck, Hosts und Datenverwendung prüfen. Beim Einreichen
   die automatische Veröffentlichung nach der Prüfung abwählen. Den zurückgestellten
   Status kontrollieren. Für die spätere Veröffentlichung bleiben nach der Genehmigung
   [bis zu 30 Tage](https://developer.chrome.com/docs/webstore/update).
2. **Firefox nach der Chrome-Genehmigung einreichen.** Im
   [AMO Developer Hub](https://addons.mozilla.org/de/developers/addons) den vorhandenen
   TagCheck-Eintrag öffnen, neue Version hochladen, Firefox-ZIP wählen und den
   gelisteten Kanal beibehalten. Nicht den Kanal für Selbstverteilung wählen. Validierungsbericht prüfen. Versionshinweise DE/EN,
   Datenschutz und Prüferhinweise übernehmen. Bei Bedarf Quellnachweis zum geprüften
   Commit bereitstellen. Die [AMO-Einreichung](https://extensionworkshop.com/documentation/publish/submitting-an-add-on/)
   kann direkt zur öffentlichen Auslieferung führen. Änderungen am bestehenden
   Beschreibungstext ebenfalls erst passend zum verfügbaren Funktionsumfang speichern.
3. **Gemeinsamer Start.** Sobald AMO 2.0.0 öffentlich ausliefert, Chrome innerhalb
   der erteilten Freigabe veröffentlichen. Bei einer Verzögerung Status und Frist
   im Dashboard kontrollieren. Keinen exakt gleichzeitigen Start versprechen.
4. **Abnahme.** Beide öffentlichen Einträge, IDs und wirklich installierten Versionen
   in Chrome, Edge und Firefox kontrollieren. In einem Testprofil mit 1.6.1 die
   gespeicherten Werte für Sprache, Darstellung, Teilen und automatische Suche vor
   und nach dem Update vergleichen. Kein Entfernen der Erweiterung. Den einmaligen
   Hinweis und das Panel auf einer bewusst geöffneten Anzeige prüfen. Fotozugriff,
   Preis, Text, Kopieren und Abbrechen beider Formulare kontrollieren. Firefox Android
   zusätzlich auf einem Gerät prüfen. Alte Suchergebnisse sind versionsgebunden.
5. **Störungen.** Bei Ablehnung zuerst den Prüfgrund klären und die übrige
   Veröffentlichung möglichst zurückhalten. Bei einem Fehler nach dem Start die
   weitere Verteilung im jeweiligen Portal soweit möglich stoppen und einen
   geprüften Korrekturstand mit höherer Versionsnummer vorbereiten. Keine neue ID,
   keine automatische Rückstufung und kein Eingriff in Android oder die Datenbank.

## 3. Was sich automatisieren lässt

Der lokale Build, die Tests und die Prüfsummen benötigen keinen Store-Zugang.
Im Projekt ist kein authentifizierter Einreichungsablauf eingerichtet.
Für diesen Stand ist der manuelle Weg über die bestehenden Konten vorgesehen.

- Die [Chrome Web Store API v2](https://developer.chrome.com/docs/webstore/using-api)
  unterstützt OAuth, Paket-Upload und Statusabfrage. Für eine spätere Integration
  die Publisher-ID prüfen und bei `publish` explizit
  [`STAGED_PUBLISH`](https://developer.chrome.com/docs/webstore/api/reference/rest/v2/publishers.items/publish)
  setzen. Ohne diese Option kann die Prüfung direkt zur Veröffentlichung führen.
- Bei Mozilla wären die [AMO-API](https://mozilla.github.io/addons-server/topics/api/addons.html)
  oder [web-ext sign](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/)
  mit gelistetem Kanal und autorisiertem API-Zugang möglich. Ein Signierauftrag ist
  bereits eine Einreichung. Kein Probelauf gegen AMO.
- Die [Edge Add-ons API](https://learn.microsoft.com/en-us/microsoft-edge/extensions/update/api/using-addons-api)
  setzt ein eigenes Produkt im Partner Center voraus. Sie ist für den verwendeten
  Vertrieb über den Chrome Web Store nicht erforderlich.

## 4. Website erst nach bestätigter Auslieferung

Vorlage für die spätere Umstellung. Bis dahin bleiben die Android-Ankündigung,
der Browser-Ausblick, die bisherige Versionszeile und alle Store-Links unverändert.
Bei zeitversetzten Freigaben keine gemeinsame Verfügbarkeit behaupten.
Falls nötig, einen separat freigegebenen Zwischenstand je Store formulieren.

- In `CHANGELOG.md` erst nach Abnahme den Eintrag „Erweiterung 2.0.0“ mit
  dem tatsächlichen Datum der gemeinsamen Freigabe versehen. Die zweisprachigen
  Nutzerhinweise sind vorbereitet. `node build.mjs --webseite` aktualisiert die
  Versionsmarken und beide Neuigkeiten-Seiten aus den Quellen.
- In `website/index.html` und `website/en/index.html` den Ausblick im Android-Banner
  entfernen. Den ursprünglichen Android-Zeitraum, Play-Status und APK-Link erhalten.
  Unabhängig vom zeitlich begrenzten Banner im Browserbereich ergänzen:

  > TagCheck 2.0 für Chrome, Edge und Firefox ist da. Kopiere das Prüfergebnis direkt im Panel oder sende uns über „Feedback & Ideen“ einen Vorschlag.

  > TagCheck 2.0 is here for Chrome, Edge and Firefox. Copy the result directly from the panel or send a suggestion via “Feedback & ideas”.

- Für die Beispiele die drei freigegebenen Store-Panels in beiden Sprachfassungen
  zuordnen. Gelb bleibt bei 65, das rote Browserbeispiel wechselt von 25 auf 35,
  das rote App-Beispiel bleibt bei 5. Rahmen, Ausschnitte, Erklärungen und
  Alternativtexte mit den tatsächlichen Bildern abgleichen. Desktop und Mobilgerät,
  beide Sprachen und die Darstellung ohne JavaScript prüfen.
- Erst im Website-Auftrag die gezielten Versions- und Bildprüfungen in
  `tests/node/webseite.cjs`, den zugehörigen Browsertests und
  `tools/website-deploy.mjs` anpassen. Nur die geprüften Bildpfade zulassen.
  Die Sperren für andere Dateien und den Schutz vor undatierten Einträgen erhalten.
  [Deployment-Ablauf](DEPLOYMENT.md) mit geprüftem Zielbaum, getrennter Freigabe,
  Live-Vergleich und Rückfall auf den letzten bestätigten Webstand befolgen.
