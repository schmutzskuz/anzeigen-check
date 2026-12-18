# TagCheck – Stand nach der Migration zu Codex

**18.12.2026 · Die lokale technische Migration ist abgeschlossen.**
Die Entwicklungsumgebung kann TagCheck mit dem bisherigen Android-Schlüssel
signieren. Die noch offenen Prüfungen in den Verwaltungsportalen betreffen
die Veröffentlichung. Dieser Stand erteilt keine Veröffentlichungsfreigabe.

## Arbeitsumgebung und Git

- Aktives Projekt: `F:\ChatGPT\anzeigen-check`. Das ursprüngliche Projekt
  `F:\Claude\anzeigen-check` bleibt unangetastet.
- Android Studio bleibt unter `F:\Claude\Android Studio`. TagCheck verwendet
  über `app/android/local.properties` das SDK `F:\DevTools\AndroidSDK`.
  Der globale SDK-Pfad der IDE blieb unverändert. Beim ersten Öffnen der
  migrierten Kopie die SDK-Zuordnung nach der Synchronisierung kontrollieren.
- Vor dem Abschlusscommit war `main` sauber und mit `ff66c0a` einen Commit
  vor `origin/main` (`4cb6cfd`, zugleich GitHub-Tag `app-v1.7.0`).
  Mit dem lokalen Dokumentationscommit, der diese Datei einführt, sind
  zwei Commits unveröffentlicht. Der Tag war auf GitHub, lokal fehlte er.

## Nachgewiesener Stand

| Bereich | Ergebnis der bisherigen Prüfungen |
|---|---|
| Entwicklung | Gemeinsamer Build, 1.897 automatisierte Einzelprüfungen und Chrome-Gesamttest bestanden. |
| Browser | Erweiterung 1.6.0 lokal und öffentlich im Chrome Web Store und bei Firefox Add-ons bestätigt. |
| Android | App 1.7.0 Beta, versionCode 12, Paket `info.tagcheck.app`, Minimum SDK 24, Ziel-SDK 36. Isolierter Debug-Build und Debug-Signatur erfolgreich geprüft. |
| Release | Isolierter Offline-Build mit Java 21.0.11 und Gradle 8.14.3 erfolgreich. APK und AAB gültig signiert, Manifeste geprüft, Debug-Modus aus. |
| Backend und Webseite | Backend lokal 1.10.0, öffentliche CSS-Cache-Version 1.10.0. Sechs öffentliche Webdateien stimmten nach Normalisierung der Zeilenenden mit dem Projekt überein. API antwortete auf OPTIONS mit HTTP 204. |

Die beiden neuen und die beiden bisherigen Android-Dateien der Version
1.7.0 trugen dasselbe Zertifikat. Die bisherige lokale APK stimmte per
SHA-256 mit dem GitHub-Download überein. Die Probe-APK hatte einen anderen
Dateihash, aber identische Inhalte in allen 485 Archiveinträgen. Das
Probe-AAB war bytegleich mit der Referenz. Für beide meldete `jarsigner`
dieselben Warnungen. Alle 18 vorhandenen APK- und AAB-Dateien blieben
unverändert. Der Probelauf nutzte die lokalen Build-Schritte ohne Upload.

## Bisheriger Veröffentlichungsweg

1. Versionen, Changelog, Build und vorgeschriebene Tests gemäß
   [AGENTS.md](../AGENTS.md) und [CLAUDE.md](../CLAUDE.md) abschließen.
   Änderungen prüfen und im freigegebenen Umfang committen. Mit dem Push warten.
2. [release-app.mjs](../release-app.mjs) erzeugt signierte APK und AAB in
   `dist/`. Erst nach ausdrücklicher Freigabe erzeugt der Modus `--github`
   den Tag `app-v<Version>` und das Latest Release mit APK. Download prüfen.
3. Erst danach mit ausdrücklicher Push-Freigabe `main` pushen. Plesk soll
   Webseite und Backend automatisch bereitstellen. GitHub-CLI-Anmeldung,
   zehn Releases und zehn Tags waren bestätigt. Der aktive Push-Webhook
   erhielt für Tag und `main` jeweils HTTP 204. Das belegt die Zustellung.
4. Das passende AAB im freigegebenen Ablauf manuell in der Play Console
   für den geschlossenen Test „Alpha“ einreichen. Testerlisten werden
   ebenfalls manuell übertragen. Siehe [PLAYSTORE.md](PLAYSTORE.md).
5. Bei Browser-Updates die von `build.mjs` erzeugten Pakete
   `dist/tagcheck-chrome.zip` und `dist/tagcheck-firefox.zip` manuell im
   jeweiligen Portal einreichen. Edge nutzt den Chrome Web Store. Firefox
   Desktop ab 140 und Android ab 142 teilen sich den Mozilla-Eintrag.
   Im Repository wurden keine Store-Uploads oder GitHub-Actions-Workflows gefunden.

## Offen und separat freizugeben

- **Google Play:** Der geschlossene Test ist dokumentiert. Aktiven Track,
  höchsten versionCode, Upload- und App-Signaturzertifikat, fortlaufende
  Testteilnahme und Produktionszugang in der Console bestätigen.
- **Plesk:** Branch- und Tag-Verhalten, Deployment-Modus, Zielpfade,
  Server-Commit, Protokolle und Bereinigungsjob prüfen. Live-Backend-Version
  und Datenbankfunktion sind offen. Der Health-GET schreibt einen Abrufzähler
  und wurde bei der rein lesenden Prüfung ausgelassen.
- **Organisation:** Ältere Anleitungen zu Store-Links, Firefox-Verteilung
  und Plesk mit dem aktuellen Stand abgleichen. Firefox für Android am Gerät
  prüfen. Temporäre Build-Verzeichnisse bis zur Löschfreigabe erhalten.
  Vor einem Push lokale Tags, Versions- und Cache-Regeln sowie Freigaben klären.

## Nächstes Entwicklungsziel – kleiner Zwischenrelease vor 2.0.0

1. Nach Freigabe ausschließlich vorhandene Nutzermeldungen auswerten,
   nach Ursachen gruppieren und die Ergebnisse mit dem Projektinhaber besprechen.
2. Vor Codeänderungen ausdrückliche Freigabe einholen. Nur bestätigte
   Fehlalarme und andere gemeldete Bewertungsprobleme beheben.
   Bewertungsregeln anhand der Fälle und bekannten Ausnahmen prüfen.
3. Für bestätigte Probleme anonymisierte Regressionstests ergänzen oder
   anpassen. Erst nach erfolgreichen Tests den Release vorbereiten und
   Versionsnummern nach den bestehenden Projektregeln festlegen.

Größere neue Funktionen bleiben Version 2.0.0 vorbehalten.
