# Öffentliche Website über Git und Plesk

`main` ist der Entwicklungsstand. Plesk veröffentlicht ausschließlich
`deploy` nach `/check.qrwa.de`. Die Dokumentenstämme bleiben `website` und
`backend/public`. Keine zusätzlichen Bereitstellungsaktionen. Der vorhandene
HTTPS-Push-Webhook mit Zertifikatsprüfung kann auch bei anderen Branches und
Tags auslösen. Ausschlaggebend ist der gewählte Plesk-Branch.

## Ablauf bei beauftragten Änderungen

Codex erledigt diese Schritte im normalen Entwicklungsauftrag selbst.
Es gibt keinen zweiten Upload-Auftrag und keinen Schreibschlüssel in einer CI.
Ein beliebiger Push auf main allein darf die Website nicht ersetzen.

1. Lokalen und entfernten Stand vergleichen. Bei Bedarf beide Branches mit
   `git fetch --no-tags origin main deploy` aktualisieren. Webhook und
   Plesk-Ziel prüfen. `node tools/website-deploy.mjs --live` muss vor der
   Änderung den bisherigen Stand bestätigen. Bei Abweichungen anhalten.
2. Quellen bearbeiten. Website mit `node build.mjs --webseite` erzeugen.
   Alle vorgeschriebenen Prüfungen gemäß AGENTS.md inklusive der Website-
   und Browserprüfungen durchführen. Screenshots, Texte, Versionen, Links,
   Cache und Veröffentlichungsdatum in beiden Sprachen kontrollieren.
   Keine undatierten Browser-Neuigkeiten öffentlich aufnehmen.
3. Nur beauftragte Pfade stagen. `git diff --cached --check` und vollständigen
   Diff prüfen. `node tools/website-deploy.mjs --index` zeigt zur Kontrolle
   den kumulierten Umfang gegenüber M2.8i und den Zielbaum. Der Befehl erzeugt
   nur lokale Git-Objekte. Versionen, Browser-Bilder, Serverdateien und neue
   Pfade sind gesperrt, soweit nicht ausdrücklich im Helfer freigegeben.
4. Nach bestandenen Prüfungen committen, aktuellen Remote-Stand abgleichen,
   main ohne Force pushen und kontrollieren. Für reine Entwicklungsänderungen
   ohne öffentliche Webänderung endet der Ablauf nach der Live-Kontrolle.
5. Bei Webänderungen `node tools/website-deploy.mjs --pruefen` ausführen.
   Den vollständigen Unterschied mit `git diff origin/deploy <Zielbaum>`
   prüfen. Der Baum muss zur geprüften Auswahl passen. Insbesondere keine
   fremden, zurückgestellten oder neuen Store-Inhalte übernehmen. Bei Erfolg
   `node tools/website-deploy.mjs --push <Zielbaum>` mit der ausgegebenen
   Baum-ID ausführen. Der Helfer setzt nur auf dem entfernten deploy-Commit
   auf und prüft main, Arbeitsstand und Ergebnis. Keine erzwungenen Pushes.
6. Webhook-Zustellung und nach der Bereitstellung `node tools/website-deploy.mjs --live`
   kontrollieren. Die Prüfung vergleicht die öffentlichen Dateien beider
   Sprachen und die zweite Datenschutzseite mit Git sowie den API-Status.
   Außerdem Downloadziele und geänderte Bedienabläufe prüfen. Bei Fehlern
   keinen automatischen weiteren Push auslösen.

## Ausgangspunkt und Rückfall

Der erste deploy-Commit hat den Elternstand `99a9243`. Gegenüber diesem
Stand enthält der im Helfer verankerte M2.8i-Baum ausschließlich die neun
bereits produktiven Dateien aus `0828dc6` (vier PHP-Dateien, beide
Datenschutzseiten, beide App-Anleitungen und app-version.json). Alle übrigen
Pfade bleiben erhalten. Die erste Umstellung erfolgt noch im manuellen Modus
auf diesen Stand. Erst bei bestätigtem Ziel automatisch bereitstellen.

Es werden keine Dateien entfernt. Konfiguration, .htaccess, Updates, PHP,
SQL und Browser-Beispiele werden vom Website-Helfer nicht überschrieben.
Die gemeinsame Datenschutzseite muss auf beiden Domains identisch bleiben.
Zusätzliche Ziele, neue Produktversionen und Backend-Releases erfordern
eine bewusste Prüfung der Freigabeliste und der jeweiligen Auftragsgrenzen.

Bei einem Fehler zuerst Plesk durch den Inhaber auf manuell stellen lassen.
Letzten bestätigten deploy-Commit und Dateiunterschiede ermitteln. Nach
Kontrolle den betroffenen Web-Commit auf deploy in einer getrennten
Arbeitskopie per Git-Revert zurücknehmen, den Rückfallbaum mit dem zuletzt
bestätigten Baum vergleichen und ohne Force bereitstellen. Vorherigen
Live-Stand erneut prüfen und die Ursache in main korrigieren. Kein Reset
der Produktion auf main und kein Rückgriff auf Datenbank oder Schlüssel.
