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

## Getrennte Store-Freigaben für 2.0

Am 21.12.2026 bestätigten die öffentliche AMO-API und das ausgelieferte XPI
Firefox 2.0.0 (Freigabe am 20.12.). Der Chrome Web Store und sein CRX lieferten
1.6.1 für Chrome und Edge. Google Play bot Android 2.0.0 an. Die Freigabe
umfasst nur die drei im Helfer mit Git-Objekt-ID hinterlegten Browserbilder.
Die Ankündigung endet unverändert am 16.01.2027 um 00:00 Uhr in Berlin.

Vor der gemeinsamen Ankündigung den öffentlichen Chrome-Eintrag **und** die
Manifestversion des Downloads prüfen. Eine Genehmigung im Portal genügt nicht.
Erst dann den über dem Firefox-Abschnitt stehenden Eintrag „Erweiterung 2.0.0“
im Changelog mit dem tatsächlichen Datum versehen. Der Website-Build setzt den
gemeinsamen Titel, die Browsernamen und die Versionszeilen. Die drei Store-Links sind dauerhaft sichtbar. Im Helfer
und in den Tests die erwarteten Versionen, Titel, Links und Neuigkeiten gezielt
auf diesen Stand umstellen. Den normalen Ablauf samt Baumprüfung beibehalten.
Für reine Website-Arbeiten ohne Paketbau im Testprojekt TAGCHECK_WEB_ONLY=1
setzen und die schnelle Testsuite mit --ohne-build starten.

## Store-Badges und Google-Play-Beta

Die Badges bleiben lokal und unverändert. Für Google Play gelten die
[Größen- und Abstandsregeln](https://partnermarketinghub.withgoogle.com/brands/google-play/google-play/lockups-icons-badges/).
Die Originale für [Firefox](https://extensionworkshop.com/documentation/publish/promoting-your-extension/)
([SVG](https://blog.mozilla.org/addons/files/2020/04/get-the-addon-fx-apr-2020.svg)) und den
[Chrome Web Store](https://developer.chrome.com/docs/webstore/branding)
([großes PNG mit Rand](https://developer.chrome.com/static/docs/webstore/branding/image/HRs9MPufa1J1h5glNhut.png))
sind im Deployment über ihre Git-Objekt-IDs abgesichert. Alle drei Ziele und
die APK müssen auch nach Ende der Ankündigung und ohne Skript sichtbar bleiben.

Der [Teilnahmelink](https://play.google.com/apps/testing/info.tagcheck.app)
führt ohne Konto zur Anmeldung. Erst wenn ein öffentlicher Test aktiv ist
und ein angemeldetes Google-Konto ohne bisherige Testteilnahme die Teilnahmeoption
sieht, den deaktivierten Button mit ausdrücklicher Freigabe auf beiden Seiten
durch diesen Link ersetzen. Dabei nur diesen exakten Link im Beta-Abschnitt
in Tests und Deployment zulassen. Kein Rückgriff auf das frühere Testerformular.

## Ausgangspunkt und Rückfall

Der erste deploy-Commit hat den Elternstand `99a9243`. Gegenüber diesem
Stand enthält der im Helfer verankerte M2.8i-Baum ausschließlich die neun
bereits produktiven Dateien aus `0828dc6` (vier PHP-Dateien, beide
Datenschutzseiten, beide App-Anleitungen und app-version.json). Alle übrigen
Pfade bleiben erhalten. Die erste Umstellung erfolgt noch im manuellen Modus
auf diesen Stand. Erst bei bestätigtem Ziel automatisch bereitstellen.

Es werden keine Dateien entfernt. Konfiguration, .htaccess, Updates, PHP,
SQL und die bisherigen Browser-Beispiele werden vom Website-Helfer nicht überschrieben.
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
