# TagCheck im Browser aktualisieren

## Stand vor der Freigabe

Version 2.0.1 ist ein lokaler Kandidat für das Update von 2.0.0. Android bleibt bei 2.0.0.
Ein Push auf main aktualisiert weder einen Store noch den von Plesk verwendeten
Branch deploy. **Upload, Einreichung und Veröffentlichung erst nach ausdrücklicher
Freigabe.** Die vorgezogene Datenschutzinformation ist keine Release-Ankündigung.
Für die Ankündigung von 2.0.1 gilt die gesonderte Freigabe nach dem Store-Start.

**[M2.19](M2.19.md)** – [Prüfung und Betrieb](DATENSCHUTZ-PRUEFUNG-2.0.1.md) und
[Portalangaben](STORE.md) haben Vorrang vor den eingefrorenen M2.17-Texten.
Bestehende Einträge ebenfalls auf korrekte Angaben prüfen. Nach Klärung der
gemeinsamen Datenschutz- und Betriebsfragen je Store separat entscheiden.
Chrome und Edge brauchen den Nachweis zu Speicherung und Einwilligung,
Firefox die geklärten Datenkategorien und den zulässigen Prüferzugang
oder die von Mozilla bestätigte Alternative. Die Reihenfolge unten ist eine
Empfehlung. Reine Textänderungen außerhalb der Pakete erfordern keinen Neubau.
Ein Live-Health-Aufruf verändert die Abrufzählung und benötigt entsprechende Freigabe.

| Browser | Ziel für das Update | Datei in `dist/browser-2.0.1-m219/` |
|---|---|---|
| Chrome und Edge | [Chrome Web Store](https://chromewebstore.google.com/detail/tagcheck/bndojpogdagfkjfcdjjapgdmgllpmllm) · `bndojpogdagfkjfcdjjapgdmgllpmllm` | `tagcheck-chrome.zip` |
| Firefox | [Mozilla Add-ons](https://addons.mozilla.org/firefox/addon/tagcheck-scam-alerts/) · `tagcheck@schmutzskuz` | `tagcheck-firefox.zip` |

Edge verwendet über die Projektseite denselben Chrome-Web-Store-Eintrag.
[Microsoft beschreibt die Installation aus dem Chrome Web Store](https://support.microsoft.com/en-us/edge/add-turn-off-or-remove-extensions-in-microsoft-edge-9c0ec68c-2fbc-2f2c-9ff0-bdc76f46b026).
Kein drittes ZIP, keine neue Kennung und keine Änderung der erlaubten Server-Ursprünge.
Firefox erhält seine Signatur über den gelisteten AMO-Eintrag. Keine selbst gehostete XPI.

## 1. Lokal prüfen

Im Projektstamm in einer eigenen PowerShell mit Node 26.13.0 arbeiten.
Die Befehle erstellen Browser-Pakete und aktualisieren generierte Kopien.
Keine Android-Veröffentlichung und kein Hochladen.

```powershell
$env:TAGCHECK_RC = 'browser'
# Entpackte, verifizierte Store-Version 2.0.0 mit chrome/ und firefox/
$env:TAGCHECK_VORVERSION = 'dist/prueflauf/m216/vorher'
node build.mjs
node tests/alle.mjs
node tests/chrome.mjs
# TAGCHECK_FIREFOX auf die vorhandene Firefox-Testdatei setzen
node tests/firefox.cjs
# Anschließend TAGCHECK_CHROME auf die vorhandene msedge.exe setzen
node tests/chrome/gesamt.cjs
node tests/chrome/store.cjs
node tests/chrome/rueckmeldung.cjs
Get-FileHash dist/browser-build/tagcheck-*.zip -Algorithm SHA256
```

- Bei einem Fehler anhalten, übersprungene Tests nachholen. Im Release-Ordner
  `SHA256SUMS.txt` gegen die ausgewählten ZIPs prüfen. Bei Abweichung die Ursache
  klären. Keine Kandidaten überschreiben. Für die Installation nur die beiden
  Browser-ZIPs verwenden. Für AMO zusätzlich das Quellarchiv getrennt prüfen.
  In einem leeren Ordner nach README.md ohne TAGCHECK_RC neu bauen und das
  erzeugte Firefox-ZIP byteweise mit dem geprüften Kandidaten vergleichen.
  ```powershell
  Set-Location dist/browser-2.0.1-m219
  Get-Content SHA256SUMS.txt | ForEach-Object {
    $soll, $name = $_ -split '  ', 2
    if ((Get-FileHash -LiteralPath $name -Algorithm SHA256).Hash -ne $soll) { throw $name }
  }
  ```
- Manifest direkt im ZIP-Stamm, MV3, Version 2.0.1, beide Sprachen, Statusicons,
  festes Backend `https://api.tagcheck.info`. Chrome nutzt einen Service Worker,
  Firefox Hintergrundskripte ab Desktop 140 und Android 142. Keine eigene Chrome-ID
  ins Manifest schreiben. Unveränderte API- und Hostrechte. Die unveränderten optionalen Firefox-Datenfreigaben
  und den Ausschluss privater Fenster mit STORE.md abgleichen.
- [Datenschutzerklärung](https://tagcheck.info/datenschutz.html) in beiden Sprachen,
  [Health](https://api.tagcheck.info/api.php?action=health) mit Backend 1.12.0 und
  Antworten für die bestehenden Erweiterungsursprünge prüfen. Produktiv keine Testmeldungen.
- [Store-Texte, Datenschutz und Bildauswahl](STORE.md) vor dem Upload mit beiden
  Portalen abgleichen. Auch den freiwilligen Freitext bei Rückmeldungen berücksichtigen.
  Bei ungeklärter Dateneinstufung stoppen. Keine zusätzlichen Berechtigungen ohne
  Abstimmung. Keine Zugangsdaten ins Repository oder in den Chat übernehmen.

## 2. Freigabe und Reihenfolge

0. **Vor jedem Upload.** Mit einer eigenen Testunterhaltung auf Kleinanzeigen den
   Direktimport aus dem Erweiterungsmenü prüfen. Erst der Startknopf darf
   Nachrichten lesen. Im Popup Anzahl und Risiko kontrollieren. Nach dem
   Öffnen der Details das Popup schließen und den geprüften Stand, Reihenfolge,
   Absender und Markierungen vergleichen. Nach Neuladen müssen die Inhalte
   verschwunden sein. Keine echten Nachrichten an die Prüfer geben.
   Bei geschütztem Bild mit Begleittext zunächst die Zahl ungeprüfter Bilder,
   dann „Nur Textnachrichten prüfen“ und die Markierung in den Details prüfen.
   Keine Bilder öffnen. Unbekannte Strukturen müssen den Import abbrechen.
   Beide Domains (tagcheck.info und api.tagcheck.info) unter
   `/datenschutz.html#de` und `/datenschutz.html#en` gegen die aktuellen Quellen prüfen.
   Die Änderungen für 2.0.1 aus M2.19 erst nach Freigabe in beide öffentlichen Sprachfassungen übernehmen. Die Limited-Use-Zusage
   erst nach Prüfung der tatsächlichen Einhaltung separat freigeben. Die
   offenen Nachweise aus [STORE.md](STORE.md) beachten. Keine Chatdaten als
   Serverübertragung angeben. Keine Store-Änderungen ohne Freigabe.
   Die archivierten Bilder liegen unter `dist/browser-2.0.1-m217/bilder/`. Vor Verwendung die neue Freigabe und abweichende Texte prüfen. Die vier Aufnahmen in der Reihenfolge aus STORE.md verwenden,
   als vierte die synthetische Chatvorschau. Für Chrome Kurztext, Beschreibung,
   Einzelzweck, Begründungen und Datennutzung abgleichen. Für Firefox die
   Firefox-Beschreibungen und Firefox-Versionshinweise mit Datenfreigaben wählen.
   Nur die ZIPs in der Tabelle sind Erweiterungen. Edge erhält das Chrome-Update.

   **Prüfzugang vorab klären.** Der Live-Direktimport setzt eine angemeldete
   Kleinanzeigen-Unterhaltung voraus. [Mozilla verlangt für zugangsbeschränkte
   Funktionen Testzugang](https://extensionworkshop.com/documentation/publish/add-on-policies/).
   Nur einen hierfür zulässigen Zugang mit erfundenen Testdaten im vertraulichen
   Prüferfeld bereitstellen oder vorab Mozillas Zustimmung zum beigefügten
   Offline-Test einholen. Die Anleitung im Quellarchiv ersetzt diese Zustimmung
   nicht. Keine persönlichen Konten, privaten Unterhaltungen oder Zugangsdaten
   in Paketen, öffentlichen Feldern, Git oder Chat verwenden.

1. **Chrome für Chrome und Edge vorlegen.** Mit dem Inhaberkonto im
   [Chrome Developer Dashboard](https://chrome.google.com/webstore/devconsole)
   TagCheck über die obige ID öffnen. Unter Paket das neue Chrome-ZIP auswählen.
   Unter Store-Eintrag Deutsch und Englisch, Logo und Bilder abgleichen, unter
   Datenschutz Einzelzweck, Hosts und Datenverwendung prüfen. Unter
   [Test instructions](https://developer.chrome.com/docs/webstore/cws-dashboard-test-instructions)
   die aktuellen Hinweise aus STORE.md für Chrome verwenden. Der Chat lässt sich ohne Anmeldung
   mit eingegebenem Text oder Screenshots prüfen. Beim Einreichen
   die automatische Veröffentlichung nach der Prüfung abwählen. Den zurückgestellten
   Status kontrollieren. Für die spätere Veröffentlichung bleiben nach der Genehmigung
   [bis zu 30 Tage](https://developer.chrome.com/docs/webstore/update).
2. **Firefox nach der Chrome-Genehmigung einreichen.** Im
   [AMO Developer Hub](https://addons.mozilla.org/de/developers/addons) den vorhandenen
   TagCheck-Eintrag öffnen, neue Version hochladen, Firefox-ZIP wählen und den
   gelisteten Kanal beibehalten. Nicht den Kanal für Selbstverteilung wählen. Validierungsbericht prüfen. Versionshinweise DE/EN,
   Datenschutz und Prüferhinweise übernehmen. Die beiden Firefox-Beschreibungen
   enthalten den Zusatz zu optionalen Freigaben bereits. Im Quellcodefeld separat `tagcheck-firefox-source.zip`
   mit README.md anhängen. In die Prüferhinweise den vollständigen Inhalt
   aus STORE.md unter „Reviewer notes“ einschließlich Fremdquellen kopieren. Die [AMO-Einreichung](https://extensionworkshop.com/documentation/publish/submitting-an-add-on/)
   kann direkt zur öffentlichen Auslieferung führen. Änderungen am bestehenden
   Beschreibungstext ebenfalls erst passend zum verfügbaren Funktionsumfang speichern.
3. **Gemeinsamer Start.** Sobald AMO 2.0.1 öffentlich ausliefert, Chrome innerhalb
   der erteilten Freigabe veröffentlichen. Bei einer Verzögerung Status und Frist
   im Dashboard kontrollieren. Keinen exakt gleichzeitigen Start versprechen.
4. **Abnahme.** Beide öffentlichen Einträge, IDs und wirklich installierten Versionen
   in Chrome, Edge und Firefox kontrollieren. In einem Testprofil mit 2.0.0 die
   gespeicherten Werte für Sprache, Darstellung, Teilen und automatische Suche vor
   und nach dem Update vergleichen. Kein Entfernen der Erweiterung. Den einmaligen
   Hinweis und das Panel auf einer bewusst geöffneten Anzeige prüfen. Fotozugriff,
   Preis, Text, Kopieren und Abbrechen beider Formulare kontrollieren. Chatprüfung in beiden Sprachen mit
   Direktimport, synthetischem Text und Bild prüfen, Vorschau korrigieren, Ergebnis kopieren.
   Firefox Android zusätzlich auf einem Gerät prüfen. Alte Suchergebnisse sind versionsgebunden.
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

Bis zur getrennten Freigabe bleiben die Website und der deploy-Branch beim bisherigen
Stand. Nach bestätigter Auslieferung das Freigabedatum im Changelog nachtragen,
die Browser-Versionsangaben und die bisher Android-exklusiven Beschreibungen
beider Sprachen prüfen. Den bestehenden [Deployment-Ablauf](DEPLOYMENT.md)
einschließlich der Freigabeliste einhalten.
