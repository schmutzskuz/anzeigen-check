# Changelog

Versionen: Erweiterung = `extension/manifest.json`, Backend = Health-Antwort (`backend/public/api.php`),
App = `versionName` in `app/version.json`.

Die Abschnitte „Für Nutzer“ / „For users“ in einfacher Sprache erscheinen auf der Webseite unter
„Was ist neu?“ (`website/neu.html`, erzeugt von `build.mjs`). Reine Technik-Änderungen bekommen keinen.

## Datenschutz – 27.12.2026

- M2.30a begrenzt die Bereitstellung auf die beiden geprüften Datenschutzdateien aus M2.30.
- M2.30 bereitet die deutschen und englischen Datenschutzseiten für Android 2.0.1 (Google Play), die ältere GitHub-APK 2.0.0 und Browser 2.0.2 vor. Die Veröffentlichung erfolgt separat.

## Webseite – 27.12.2026

- M2.29 trennt Google Play von der älteren GitHub-APK. Beide Sprachfassungen zeigen die bestätigten Store-Versionen, die separate Wahl für Vergleichsbeiträge und die lokale Chatprüfung.

## Datenschutz – 26.12.2026

- M2.25 integriert den vorbereiteten Datenbankwechsel für API, Verwaltung, Bereinigung und Export. Nur im isolierten Linux-Labor zur Abnahme vorgesehen. Keine produktive Aktivierung oder Änderung des API-Vertrags.

- M2.24 bereitet die separate TagCheck-Datenbank mit lokaler Schlüsselbereitstellung und den an die aktive Zielgeneration gebundenen Export vor. Keine produktive Umstellung.
- M2.18 dokumentiert die aktivierten Backup-Timer laut Betreiber, den offenen echten Restore, die Bindung des Exports an die Datenquelle und die getrennten Freigabekriterien für Browser 2.0.1. Keine Änderung der Anwendungen oder des Serverbetriebs.

## Datenschutz – 24.12.2026

- HTTPS-Alarmierung für das netcup-Archiv auf IPv4 begrenzt. STRATO behält die bisherige Adressauswahl. Keine Änderung der laufenden Server.

## Datenschutz – 23.12.2026

- Getrennte HTTPS-Alarme für den täglichen verschlüsselten Export und die stündliche Archivprüfung vorbereitet. Keine Änderung der laufenden Dienste oder Timer.

## Datenschutz – 21.12.2026

- Backupziel für Debian 13 vorbereitet. Zugangsfilter, SSH-Rollen, Archivdienst, Timer und vollständige synthetische Rücksicherung im Linux-Labor geprüft. Produktivbetrieb unverändert.
- Externes Sicherungsziel bei netcup vorbereitet. Verschlüsselten Export, SSH-Nachlieferung, Manipulationserkennung und isolierte Wiederherstellung aller neun Tabellen mit Testdaten geprüft. Keine produktive Aktivierung oder Schlüsselfreigabe.
- Verschlüsselte externe Sicherung von TagCheck geplant und mit synthetischen Daten geprüft. Übertragungen, Speichergrenzen, Ausfälle und Zweitkopie wurden lokal simuliert. Keine produktive Aktivierung.
- Datenbankwechsel mit dauerhaftem Journal, Prozessabbrüchen, Containerneustarts und verschlüsselter Rücksicherung auf ein separates Ersatzsystem im Labor geprüft. Keine produktive Änderung.
- Linux-Labor für Verschlüsselung, Wiederherstellung und Wechsel unter paralleler API-Nutzung mit systemd, nginx und PHP-FPM ergänzt. Keine produktive Migration.
- Datenbankwechsel mit parallelen API-Anfragen, Warteschlange, Bereinigung, SQL-Fehler und Rückwechsel in zwei isolierten MariaDB-Prozessen erprobt. Messprotokoll und Linux-Prüfplan ergänzt. Keine produktive Umstellung.
- Verschlüsselte Sicherungen, Wiederherstellung mit neuen Schlüsseln, Bereinigungsrechte und lokale Cachefristen mit synthetischen Daten geprüft. Betriebsplan und Linux-Abnahme ergänzt. Keine Änderung an ausgelieferten Paketen oder produktiven Diensten.
- Datenflüsse, Rückmeldungen, Sicherungen und Löschfristen auf Deutsch und Englisch präzisiert. Lokale Chatprüfung der App und geplante Browserfunktion getrennt. Hinweise für die Store-Prüfung und einen isolierten Verschlüsselungsversuch ergänzt.

## Datenschutz und Store-Vorbereitung – 26.12.2026

- M2.21 korrigiert die Zuordnung der Store-Fassungen, aktualisiert beide Datenschutzquellen und bereitet die Chrome-Angaben vor. Die folgenden Änderungen aus M2.19 sind für das nächste Update vorgesehen. Die bestehende Website-Freigabe bleibt unverändert.

## App 2.0.1 (Google Play) – 27.12.2026

- M2.27 (27.12.2026) trennt die freiwillige Vergleichsspeicherung vom früheren Standard. Nur die separate Test-App erhält Testcode 26.
- M2.26 (27.12.2026) hebt nur die separate Test-App auf Testcode 25. Der Wechsel des Debug-Zertifikats erfordert eine Neuinstallation. Die reguläre App und ihre Signatur bleiben unverändert.
- M2.25c (27.12.2026) korrigiert im gemeinsamen Anzeigencheck die Erkennung der Freunde-Zahlung bei fehlendem Schlussbuchstaben von PayPal. Punkte, Boni und Ampelgrenzen bleiben unverändert.

### Für Nutzer
- Nach der Einführung oder dem Update fragt TagCheck, ob du Daten für künftige Vergleiche beitragen möchtest. Ohne dein Ja bleibt das aus. Ein früheres Nein gilt weiter.
- Mit „Beiträge beenden“ in den Einstellungen kannst du jederzeit aufhören. Du kannst weiterhin Anzeigen prüfen.
- TagCheck erkennt weitere Schreibweisen von PayPal Freunde ohne Käuferschutz, etwa wenn das letzte „l“ in PayPal fehlt. Auch kleinere Fehler wurden behoben.

### For users
- After setup or an update, TagCheck asks if you’d like to contribute data for future comparisons. Contributions stay off unless you agree. A previous refusal still applies.
- Choose “Stop contributing” in settings at any time. You can still check listings.
- TagCheck now recognises more ways of disguising PayPal Friends and Family payments without buyer protection, such as leaving off the final “l” in PayPal. This update also fixes minor bugs.

## Erweiterung 2.0.2 – 27.12.2026

- M2.27 (27.12.2026) bietet Vergleichsbeiträge direkt in den Einstellungen an und prüft die Freigabe erneut vor dem Versand.
- M2.19 trennt Sitzungsergebnisse von Einstellungen, übernimmt Abrufpausen verschlüsselt, entfernt alte Ergebniscaches und prüft die Freigabe vor Anzeigenzugriffen und Netzaufträgen. Firefox behält die nativen Freigaben.
- M2.25c (27.12.2026) übernimmt dieselbe Korrektur der Zahlungserkennung wie App 2.0.1.

### Für Nutzer
- In Chrome und Edge startet die Anzeigenprüfung erst nach „Zustimmen und Anzeigen prüfen“. Du kannst die Einwilligung in den Einstellungen widerrufen. Firefox nutzt seine eigenen Datenfreigaben.
- In allen drei Browsern entscheidest du getrennt, ob du Daten für künftige Vergleiche beiträgst. Ohne dein Ja bleibt die Speicherung aus. Mit „Beiträge beenden“ stoppst du neue Beiträge.
- Prüfergebnisse bleiben in der laufenden Browsersitzung. Das Update entfernt alte Ergebnisse und behält Sprache und Darstellung bei. Die Abrufpausen speichert TagCheck verschlüsselt im Browserprofil.
- TagCheck erkennt auch verschleierte Aufforderungen zur Zahlung über PayPal Freunde, etwa wenn das letzte „l“ in PayPal fehlt.
- Wie schon seit Version 2.0.1 kannst du Chats und Screenshots auf Wunsch lokal prüfen. Das geht auch ohne Freigabe zur Anzeigenprüfung in Chrome und Edge.

### For users
- In Chrome and Edge, listing checks start only after you select “Agree and check listings”. You can withdraw consent in settings. Firefox uses its own data permissions.
- In all three browsers, you choose separately whether to contribute data for future comparisons. Contributions stay off unless you agree. Choose “Stop contributing” to end future contributions.
- Results stay in the current browser session. The update removes old results and keeps your language and appearance preferences. TagCheck encrypts request cooldowns in your browser profile.
- TagCheck detects more disguised requests for PayPal Friends and Family payments, including spellings that omit the final “l” in PayPal.
- As in version 2.0.1, you can check chats and screenshots locally on request. In Chrome and Edge, this also works without enabling listing checks.

## Erweiterung 2.0.1 – veröffentlicht (M2.17)

- Veröffentlichung für Chrome, Edge über den Chrome Web Store und Firefox durch den Betreiber bestätigt. Die Store-Pakete enthalten die lokale Chatprüfung. Ein gemeinsames Freigabedatum für die Website ist hier nicht festgelegt.
- Geschlossene ImgFraudProtection-Karte vor einer INBOUND-Textblase erkennen, auch bei „Bild anzeigen“ mit zwei verschachtelten div-Containern. Die eingeschränkte Prüfung des Begleittexts muss ausdrücklich bestätigt werden. Unbekannte Anhänge stoppen den Import.
- Den eingebetteten Kleinanzeigen-Sicherheitshinweis zwischen zweiter INBOUND-Blase und Datum prüfen. Nur die zugehörige „Warum?“-Taste zulassen und den Hinweis getrennt vom Nachrichtentext darstellen.
- Beim Chatimport die belegte leere INBOUND-Hülle vor einer eingehenden Textblase erkennen. Bei mehrdeutigen oder inhaltstragenden Doppelblasen weiterhin abbrechen.
- Beim Direktimport Zahlungsanfragen und abgelehnte Preisvorschläge getrennt von Nachrichten erfassen. Nur Ereignisart und Position für die Detailansicht übernehmen. Die gemeinsamen Bewertungsregeln bleiben unverändert.
- Die interaktive Fünf-Sterne-Karte und die gespeicherte Bewertung anhand ihres Aufbaus erkennen. Abbruchgründe unterscheiden und nur in der Entwicklerfassung auf Wunsch für eine Prüfung Diagnosedetails anzeigen.
- Bereits geladene Chatnachrichten auch außerhalb des Scrollausschnitts berücksichtigen. Bekannte Trennzeilen und Systemhinweise erkennen, bei unbekannten Karten sicher abbrechen.
- Lokale Schnellprüfung im Popup, einmalige Übergabe an den Detailtab und Fundstellen aus den gemeinsamen Chatregeln. Lesbare Unterhaltungen auch während des Seitenaufbaus prüfen. Keine neuen API-Rechte.

### Für Nutzer
- Bei geschützten Bildern mit Begleittext kannst du nur die Textnachrichten prüfen. TagCheck zeigt, welche Bilder ungeprüft bleiben. Screenshots kannst du separat auswählen.
- In den Chatdetails siehst du, wenn Kleinanzeigen bei einer Nachricht auf ein mögliches Sicherheitsrisiko hinweist. Dieser Hinweis allein ändert die Einschätzung von TagCheck nicht.
- TagCheck zählt eine eingehende Nachricht jetzt auch dann genau einmal, wenn Kleinanzeigen direkt davor eine leere Blase anzeigt.
- Im Chatverlauf siehst du Zahlungsanfragen und abgelehnte Preisvorschläge als neutrale Hinweise. Eine Preisabsage allein löst keine Warnung aus.
- Öffne „Chat prüfen“ (Beta) und prüfe die geladene Unterhaltung direkt im Menü. In den Details siehst du die Nachrichten mit Erklärungen zu auffälligen Stellen. Du kannst auch Text einfügen oder Screenshots auswählen und korrigieren.
- Auch lange Chats mit Bewertungskarten lassen sich prüfen. TagCheck liest nur bereits geladene Nachrichten. Wenn der Import abbricht, siehst du den Grund.
- Text und Bilder bleiben auf deinem Gerät. Du kannst eine Zusammenfassung ohne private Nachrichten kopieren.

### For users
- When a protected image comes with a message, you can choose to check text only. TagCheck shows which images were excluded. You can select screenshots separately.
- Chat details show when Kleinanzeigen flags a message as a possible security risk. This notice alone does not affect TagCheck’s assessment.
- TagCheck now counts an incoming message exactly once even when Kleinanzeigen displays an empty bubble immediately before it.
- Payment requests and declined price offers appear as neutral notes in the conversation. A declined offer alone does not trigger a warning.
- Open “Check chat” (beta) and check the loaded conversation right in the menu. View the messages and explanations for flagged passages in the details. You can also paste text or select and review screenshots.
- You can also check long chats with rating cards. TagCheck reads only messages already loaded. If the import stops, you can see why.
- Text and images stay on your device. You can copy a summary without private messages.

## Webseite – 21.12.2026

- Nach Prüfung des öffentlichen Chrome-Pakets zeigen beide Startseiten,
  FAQ und Neuigkeiten den gemeinsamen Stand 2.0.0. Der Hinweis läuft
  weiterhin vom 19.12.2026 bis einschließlich 15.01.2027.

- Die Startseiten zeigen die drei originalen Store-Grafiken direkt als Links
  mit zentrierten Versionsangaben. Der doppelte Installationslink entfällt
  in der Desktop- und Mobilnavigation auf Deutsch und Englisch.

- Die drei Store-Links haben auf beiden Startseiten gleich große, sichtbare
  Rahmen und einen gemeinsamen Hover-Effekt. Die Versionsnummern stehen
  auch auf dem Smartphone unter den unveränderten Originalgrafiken.

- Die Startseiten zeigen die drei offiziellen Store-Badges mit Versionsangaben
  dauerhaft nebeneinander oder untereinander. Der direkte APK-Download bleibt
  separat verfügbar. Der Hinweis zum öffentlichen Google-Play-Betatest kündigt
  die Teilnahme an, bis der Beitritt bestätigt ist.

- Startseiten, FAQ und Neuigkeiten unterscheiden Android, Firefox und den gemeinsamen
  Vertriebsweg von Chrome und Edge. Drei Originalaufnahmen zeigen das neue Panel.
  Der Zeitraum der Ankündigung bleibt unverändert.

## Webseite – 20.12.2026

- Datenschutz auf beiden Domains in Deutsch und Englisch präzisiert. Beschrieben sind
  insbesondere die Firefox-Freigaben, freiwillige Rückmeldungen und die Grenzen des Zugriffsschutzes.

- TagCheck für Android ist öffentlich bei Google Play verfügbar. Beide Startseiten
  und Installationsanleitungen verlinken zuerst den Store und alternativ die APK
  auf GitHub. Der hellere Hinweis läuft wie geplant bis einschließlich 15.01.2027.

- Der Hinweis auf beiden Startseiten nennt TagCheck 2.0 ausdrücklich als Android-App.
  Die neuen Versionen für Chrome, Edge und Firefox folgen später.

- Die Ampelbeispiele nutzen je einen festen Smartphone- und Browserrahmen.
  Nur der Bildinhalt wechselt. Die Originalaufnahmen bleiben unverändert.
- Android 2.0 mit direktem APK-Download und dem Stand des Antrags auf
  Google-Play-Produktionszugang hervorgehoben. Der bisherige Zeitraum bleibt bestehen.
- Bei geändertem Produktstil ergänzt der Website-Build dessen Prüfsumme im Cache-Parameter.

## Webseite Android 2.0 – 19.12.2026

- Android-Neuheiten und aktuelle App-Bilder auf beiden Startseiten. Der
  hervorgehobene Hinweis läuft 28 Berliner Kalendertage. Testanmeldung
  entfernt. Die Browser-Version folgt der letzten Veröffentlichung.
- Gezielte Website-Auslieferung über Git und Plesk mit getrennter Freigabe
  für Serveränderungen. Die Startseite wechselt von Cache 1.11.0 auf 1.12.0.

## Erweiterung 2.0.0 – 21.12.2026

- Der Chrome Web Store liefert Version 2.0.0 für Chrome und Edge aus. Firefox ist separat datiert.

- Vor dem Absenden einer Browser-Bewertung wird die manuelle Prüfung der Anzeigenkopie erklärt.
  Firefox trennt optionale Datenfreigaben von der Anzeigenprüfung und schließt private Fenster aus.
- Die Browser-ZIPs enthalten nur die benötigten Laufzeitdateien. Lokale Zusatzdateien und SVG-Vorlagen bleiben draußen.
- Neues Design, Logo, Ergebnis kopieren und Feedback im Erweiterungsmenü.

### Für Nutzer
- TagCheck 2.0 ist jetzt auch für Chrome und Microsoft Edge im Chrome Web Store verfügbar. Beide nutzen dieselbe Erweiterung.
- Wie in Firefox siehst du beim Öffnen einer Anzeige automatisch den neuen Prüfbericht. Du kannst das Ergebnis im Panel oder im Erweiterungsmenü kopieren.
- Direkt unter dem Score kannst du die Einschätzung bewerten. Vor dem Senden bestätigst du, welche Daten du teilst. Für allgemeine Vorschläge gibt es „Feedback & Ideen“.
- Die Chatprüfung ist im Browser noch in Arbeit. Nur die Android-App kann Chatnachrichten aus Screenshots prüfen.

### For users
- TagCheck 2.0 is now available for Chrome and Microsoft Edge in the Chrome Web Store. Both browsers use the same extension.
- As in Firefox, the redesigned report appears automatically when you open a listing. Copy the result from the panel or the extension menu.
- Rate the assessment below the score and confirm what you share before sending it. For general suggestions, use “Feedback & ideas”.
- Chat checks are still in development for browsers. Only the Android app can check chat messages from screenshots.

## Firefox 2.0.0 – 20.12.2026

### Für Nutzer
- Öffnest du eine Anzeige, prüft TagCheck sie automatisch. Im neuen Design siehst du den Vertrauens-Score, die Gründe und konkrete Tipps auf einen Blick.
- Am grünen Preisschild erkennst du das neue Logo. Du kannst zwischen Hell- und Dunkelmodus wechseln. Die deutschen und englischen Texte sind klarer formuliert.
- TagCheck erkennt jetzt auch manche verfremdeten Hinweise auf PayPal-Zahlungen ohne Käuferschutz.
- Kopiere das Ergebnis direkt aus dem Prüfbericht oder dem Erweiterungsmenü.
- Über „Feedback & Ideen“ kannst du Vorschläge und Fehler melden. Die optionalen Datenfreigaben verwaltest du in Firefox.

### For users
- TagCheck checks listings automatically when you open them. The redesigned panel brings the trust score, reasons and practical tips together.
- Look for the new green price tag logo. Choose light or dark mode and read clearer explanations in English and German.
- TagCheck now recognises some disguised requests for PayPal payments without buyer protection.
- Copy results straight from the panel or the extension menu.
- Use “Feedback & ideas” to suggest improvements or report problems. Manage optional data permissions in Firefox.

## App 2.0.0, Backend 1.12.0 – 19.12.2026

- GitHub-Freigabe an die bereits signierte Android-Chat-APK und den öffentlichen
  Datenschutzstand gebunden. Wiederherstellung vor der Migration lokal geprüft.
  Auch beim Speichern von Ideen wird der eindeutige Tagesindex geprüft.
- Android übernimmt eindeutige Anzeigenlinks auch mit Betreff und Begleittext direkt.
  Geteilte Inhalte starten die Chatprüfung nur nach bewusster Auswahl.
- Der für Google Play ausgewählte Android-Kandidat enthält die lokale Chat-Beta.
  Store-Grafiken, Texte und Datenschutz für diesen Stand vorbereitet.
  Die Erweiterung und der Standardbuild bleiben ohne Chatprüfung.
- Gemeinsame Haupt- und Nebenversion, neuer Markenauftritt und zweisprachige Produktpräsentation.
  Die Startseite leitet das Ankündigungsfenster aus dem späteren Veröffentlichungsdatum ab.
- Eigene Schnittstelle für allgemeine Nachrichten, geschützter Lesezugriff und automatische Löschung.
  Vor dem Deployment die separate Migration für general_feedback freigeben und ausführen.
- Die vorhandene Zahlungswarnung berücksichtigt weitere Schreibweisen der Freunde-Zahlung (#72).
  Risikopunkte, Fotoerkennung, Abrufgrenzen und Daten der Anzeigenrückmeldung bleiben gleich.
- Die lokale Nachberechnung berücksichtigt den gespeicherten Foto-Preisvergleich (#68) und
  kennzeichnet nicht rekonstruierbare Kontowarnungen (#71). Der Healthcheck prüft den
  eindeutigen Index für das Tageslimit. Die App prüft Downloadziele auch aus dem Cache.

### Für Nutzer
- Die Android-App hat ein neues Logo und ein überarbeitetes Design. Du kannst verdächtige Links prüfen, ohne sie zu öffnen.
- Mit der Chatprüfung (Beta) kannst du Nachrichten einfügen oder Text aus Screenshots auf dem Gerät erkennen lassen.
- Teile eine Zusammenfassung des Ergebnisses. Auf Wunsch merkt sich die App bis zu 50 Prüfungen für 30 Tage.
- Über „Feedback & Ideen“ kannst du Vorschläge und technische Probleme melden.
- Die App erkennt mehr Schreibweisen für PayPal-Zahlungen ohne Käuferschutz. Wir haben englische Texte verbessert und Fehler behoben.

### For users
- The Android app has a new logo and a redesigned interface. Check suspicious links without opening them.
- With chat checks (Beta), paste a message or read text from screenshots on your device.
- Share a summary of your result. Optionally keep up to 50 checks for 30 days.
- Send suggestions and report technical issues via “Feedback & ideas”.
- The app recognises more ways of spelling PayPal payments without buyer protection. We improved the English text and fixed bugs.

## Backend 1.11.0 – 19.12.2026

- Deutsche und englische Startseite im freigegebenen Design umgesetzt. Direkte Store-Links,
  Schrittsteuerung und Ampelbeispiele nutzen einen gemeinsamen Produktbereich. Die Testeranmeldung
  bleibt ein natives Formular. Nur die beiden Startseiten laden ein gemeinsames lokales Skript.
- Webseiten-Cache aktualisiert. App, Erweiterung und Bewertungsregeln bleiben unverändert.

### Für Nutzer
- Auf der neuen Startseite kannst du die Bedienung Schritt für Schritt ausprobieren und dir die Ampelfarben für Android und den Browser erklären lassen.

### For users
- On the new homepage you can follow a step-by-step guide and explore the traffic light ratings for Android and desktop browsers.

## Erweiterung 1.6.1, App 1.7.1 (Beta), Backend 1.10.1 – 18.12.2026

- Preisvergleich der ROG-Ally-Familie (#62) in `core/suche.js` und `core/dienst.js` korrigiert.
  Modell, Prozessor und interne SSD werden anhand des Titels und vorhandener Beschreibungsauszüge
  abgeglichen. Bei bekannter SSD zählen für den Variantenvergleich nur Preise mit bestätigter gleicher
  Kapazität. Die Mindestzahl bleibt bei fünf. Getrennte Marktpreisschlüssel schließen alte, ungeprüfte
  Mediane aus. Regressionstests in `tests/node/ally.cjs`.
- Hinweise zu Fotoähnlichkeiten und zum Stand des Preisvergleichs in App und Erweiterung präzisiert.
  Fotoerkennung, Risikopunkte und Ampelgrenzen bleiben unverändert.
- Entwicklung von Claude Code auf OpenAI Codex umgestellt und Testpfade portabel gemacht.
  Backend-Version für die Aktualisierung des Webseiten-Caches erhöht.

### Für Nutzer

- Die Suche unterscheidet die Modelle ROG Ally, Ally X, Xbox Ally und Xbox Ally X auch bei unterschiedlichen Schreibweisen besser.
- Bei diesen Modellen berücksichtigt der Preisvergleich Prozessor und Zubehör genauer. Ist die Größe der internen SSD bekannt, zählen nur Angebote mit derselben bestätigten Größe. Speicherkarten zählen dabei nicht mit.
- TagCheck spricht jetzt von ähnlichen Fotos. Eine Ähnlichkeit allein belegt keine Kopie.
- Du siehst jetzt genauer, ob passende Angebote fehlen oder der Preisvergleich gerade nicht verfügbar ist.
- Für die Entwicklung von TagCheck sind wir von Claude Code auf OpenAI Codex umgestiegen.

### For users

- Search now distinguishes the ROG Ally, Ally X, Xbox Ally and Xbox Ally X more reliably, even when sellers spell the names differently.
- For these models, price comparisons take better account of the processor and accessories. When the internal SSD capacity is known, only listings with the same confirmed capacity count. Memory cards are excluded.
- TagCheck now describes photos as similar. Similarity alone does not prove that a photo was copied.
- You can now see whether there are too few matching listings or the price comparison is temporarily unavailable.
- We switched from Claude Code to OpenAI Codex to develop TagCheck.

## Erweiterung 1.6.0, App 1.7.0 (Beta), Backend 1.10.0 – 16.12.2026

Aus der Auswertung der Rückmeldungen (#40, #44, #45, #54, #56).

- **Foto-Grenze nach Bildstruktur** (`core/hash-image.js`, `backend/src/Matcher.php`): Gleiches Foto bis Abstand **8**
  (vorher 10), bei einfacher Bildstruktur (≤ 16 Bit-Wechsel) bis 6, bei sehr einfacher (≤ 12) bis **4**; das einfachere
  der beiden Fotos entscheidet (`grenzeFuer`, `grenzeFuerWechsel`). Bestätigte echte Treffer lagen bei 0–1, verschiedene
  Fotos (RAM ↔ Radiowecker bei 10, Laptop bzw. Mini-PC ↔ fremde Anzeige bei 5 und 6) gaben bis zu −35. Das Backend sucht
  weiter bis 10 und markiert Paare über der neuen Grenze mit `simple`; Erweiterung/App ab 1.4.0/1.5.0 werten sie nicht.
- Rückmeldung: `snapshot.treffer.fotos[]` hat das optionale Feld `wechsel` (Bit-Wechsel des eigenen Fotos, 0–56),
  damit `tools/nachrechnen.cjs` die Grenze nachbauen kann („Foto-Treffer fällt weg (Abstand 10, Grenze 8, 19 Bit-Wechsel)“).
  Das Content Script lädt dafür `core/hash-image.js`.
- **Defekt-Erkennung:** Das Merkmal „Zustand: Defekt“ zählt wie „defekt“ im Text (kein Preisalarm).
  „defekt“/„kaputt“ mit „sein/ihr (eigenes)“ davor beschreibt eine andere Sache („als ein Käufer
  sein eigenes defektes Teil zurückgeschickt hat“) und schaltet den Preisalarm nicht mehr ab (#40).
- **Zustand der Anzeige:** Der Parser liest das Merkmal „Zustand“ (`zustand`: neu, sehr_gut, gut, in_ordnung, defekt
  oder null) aus den Astro-Daten bzw. der Merkmal-Liste `#viewad-details` (beide Layouts, `selectors.zustand`).
  Es geht als `snapshot.anzeige.zustand` mit der Rückmeldung mit (Backend prüft die Werte). Test `tests/chrome/zustand.cjs`.
- **Gebraucht gegen Neuware:** Drei Fälle (`zustandsArt`): neu (Zustand „Neu“ oder Neuware im Text, strengere Stufen),
  gebraucht (Zustand „Sehr Gut“/„Gut“/„In Ordnung“ oder „gebraucht“, „benutzt“, „Gebrauchsspuren“ im Text, nicht
  verneint), unbekannt (alles wie zuvor). Nur bei gebraucht zählen Vergleichsangebote mit
  Neuware im Titel (NEU, OVP, versiegelt …) im Preisvergleich der Suche nicht. Bleiben weniger als 5 Preise, kein
  Preisalarm aus der Suche; wären nur Neuware-Angebote vergleichbar, Info-Zeile „Vergleich nur mit Neuware möglich –
  nicht gewertet“ (`preisNurNeuware`, DE/EN). Marktpreise anderer Nutzer gebrauchter Anzeigen laufen unter eigenem
  Schlüssel. Neuware vergleicht wie bisher, Datenbank-Preise und Foto-Preisgruppe bleiben unverändert. Live
  (16.12.2026, „Sony PlayStation 5 Slim Digital“ in Konsolen): 16 vergleichbare Angebote, davon 12 Neuware.
- `release-app.mjs`: GitHub-Beschreibung beginnt mit einem Hinweis auf Google Play (DE/EN, `googlePlayAbsatz`): im
  Play-Store-Test Link auf `tagcheck.info/#tester` bzw. `/en/#tester`, danach auf `playStoreUrl`, sonst keiner.
- Testfälle `tests/faelle/meldung-40|44|54|56.json`, Tests `tests/node/fotos-defekt-1.6.cjs`,
  `tests/node/gebraucht-neuware-1.6.cjs`.

### Für Nutzer

- Gleiche Fotos werden strenger erkannt: Ähnlich aussehende, aber verschiedene Fotos gelten nicht mehr als Kopie.
- Gebrauchte Ware (laut Zustand oder Beschreibung) wird beim Preisvergleich nicht mehr mit neuer, originalverpackter Ware verglichen.
- Eine Geschichte über einen defekten Artikel eines Käufers schaltet die Preisprüfung nicht mehr ab.

### For users

- Identical photos are detected more strictly: photos that only look similar no longer count as a copy.
- Used items (by condition or description) are no longer compared with new, boxed items when checking the price.
- A story about a buyer's broken item no longer switches off the price check.

## Backend 1.9.4 (Webseite) – 15.12.2026

- Link zum Quellcode (https://github.com/schmutzskuz/anzeigen-check, `rel="noopener"`) in der Fußzeile aller Seiten
  (DE/EN): Startseite, app.html und neu.html neben Impressum/Datenschutz; Impressum und Datenschutzerklärung bekommen
  dafür eine schlichte Fußzeile je Sprache (Startseite, Impressum, Datenschutz, Quellcode; absolute Adressen, weil die
  Datenschutz-Seite auch auf api.tagcheck.info liegt). Erzeugte Seiten über `build.mjs` (`QUELLCODE_URL`, `rechtsFuss`).
- Startseite, Abschnitt „Datenschutz in einfachen Worten“ / „Privacy in plain words“: Satz „Der Quellcode ist
  öffentlich – wer mag, kann nachsehen, was TagCheck tut.“ mit demselben Link.
- Vorher geprüft: keine privaten Dateien (config.php, keystore.properties, *.jks, meldungen.local.json,
  *-ansicht.html, .env) im Repo oder in der Git-Historie.

## Backend 1.9.3 (Webseite) – 12.12.2026

- Startseite (DE/EN, Desktop und Handy, alle drei Stufen): Das gezeichnete Browser-Panel in der Bühne zeigt jetzt das
  neue Panel der Erweiterung 1.5.1, verkleinert wie in `docs/design/panel-entwurf-*.dc.html` – farbiger Kopf mit
  „TagCheck“, Urteil, Titel, Score „/100“ und Haken/X, darunter graue Fläche mit Gründe-Karte. Browserfenster und
  Bühne sonst unverändert.
- Geprüft: Keine weiteren Bilder der Webseite oder in `docs/` zeigen das alte Panel (`og.png` und die Promo-Grafik
  zeigen nur das Logo, `app-*.webp` und `docs/playstore/` die unveränderte App).

## Erweiterung 1.5.1 – 12.12.2026

Nur die Erweiterung; die App bleibt unverändert (kein App-Release, App-Bilder vorher/nachher pixelgleich verglichen).

- **Panel im Design der App** (Vorlage `docs/design/panel-entwurf-hell|dunkel|rot.dc.html`): farbiger Kopf in der
  Stufenfarbe (rot `#b0564c`, gelb `#8c6418`, grün `#3b7a5a`, während der Prüfung `#1e2b3c`) mit „TagCheck“ und
  Einklapp-Knopf, Urteil und Titel links, Score groß rechts („/100“), darunter „Stimmt die Einschätzung?“ mit zwei
  weißen Knöpfen Haken/X (Inline-SVG mit aria-label; die Emojis 👍 👎 entfallen). Der Hinweis zum Mitsenden steht erst
  im aufgeklappten Formular. Inhalt als Karten auf grauer Fläche: Gründe (Punkte links in Stufenfarbe), „Was jetzt?“,
  Zeilen Preisvergleich / Weitere Anzeigen / Datenbank mit kurzem Ergebnis rechts („Ø 630 € · 19 Angebote“,
  „nicht geprüft“, „keine Treffer“), weiter aufklappbar mit den bisherigen Inhalten. Dunkel: Kopf bleibt farbig,
  Fläche `#17191c`, Karten `#24282d`. Kontraste ≥ 4,5:1 (weiß auf Kopf 4,9–14,3:1).
- Stile der Erweiterung in eigener Datei `extension/src/panel.css` (nur `#ac-panel.ac-erw`); `core/panel.css` ohne die
  alten Kopf- und Melde-Stile. Das Status-Icon im Panel-Kopf entfällt (Toolbar-Icon bleibt).
- Toolbar-Popup: Kopf im selben Stil (Stufenfarbe, Urteil, Titel, Score).
- Texte `kurzPreis*`/`kurzVerkaeufer*` ersetzt durch `zeilePreis` und `wert*` (DE/EN).
- Store-Screenshots `docs/store/1-gruen.png`, `2-gelb.png`, `3-rot.png` neu.

### Für Nutzer

- Erweiterung: Das Ergebnis sieht jetzt aus wie in der App – mit farbigem Kopf und Haken/X zum Bewerten.

### For users

- Extension: The result now looks like in the app – with a coloured header and tick/cross to rate it.

## Backend 1.9.2 (Webseite) – 12.12.2026

- Handy-Bühne der Startseite (< 820 px): Das kompakte Telefon hat jetzt die Proportionen des Desktop-Geräts (300 : 620)
  statt fast quadratisch 228 × 380 px. Beide Geräte werden in Desktop-Größe gebaut und als Ganzes per `zoom` verkleinert
  (Rahmen, Radien und Inhalt proportional, belegte Fläche = verkleinerte Größe): Telefon 184 × 380 px bei 844 px
  Bildschirmhöhe (höchstens ca. 46 %), Browserfenster spaltenbreit (Stufen nach Bildschirmbreite) mit verkleinertem
  Inhalt. Gilt auch für den Rückfall mit festem Gerät je Abschnitt. Desktop unverändert.

## Backend 1.9.1 (Webseite) – 12.12.2026

Nur die Startseite auf dem Handy (< 820 px), DE und EN; am Desktop bleibt alles gleich (pixelgenau verglichen).

- **Kein waagerechtes Verschieben mehr:** Das ausgeblendete Gerät (Browserfenster bzw. Handy) war per `transform`
  zur Seite geschoben und ragte mit `overflow-clip-margin` bis zu 80 px über den Rand (Seite 470 statt 390 px breit,
  „Nach oben“ lag dadurch außerhalb). Auf dem Handy wechseln die Geräte jetzt nur über Deckkraft und `visibility`,
  ohne feste Breiten über der Bildschirmbreite; dazu `overflow-x: clip` auf `html`/`body` als Sicherheitsnetz.
  Gemessen auf 360/390/412 px: `scrollWidth` = Bildschirmbreite, auch mit Browser-Erweiterung und offenem Menü.
- **Bühne auf dem Handy:** ein kompaktes Gerät (Handy ca. 230 px breit, höchstens 46 % der Bildschirmhöhe, per
  `zoom` verkleinert; Browserfenster volle Breite, höchstens 40 %) klebt samt Umschalter oben, darunter laufen
  Grün, Gelb und Rot durch (je ca. 70svh) und das Gerät blendet über – wie am Desktop über die View-Timelines.
  Eine Fläche mit Verlauf lässt den Text unter dem Gerät verschwinden. Ohne Scroll-Animation oder bei reduzierter
  Bewegung bleibt je Abschnitt ein festes Gerät, jetzt ebenfalls in der kleineren Größe.
- Einblend-Animationen der Abschnitte laufen auch auf dem Handy (20 px statt 32 px Strecke).
- **Menü auf dem Handy:** oben nur Logo, Sprache und „Menü“ (`<details>`, ohne JavaScript); die Liste der
  Sprungmarken klappt weich unter dem Kopf auf (Tippflächen 48 px), drei Striche werden zum X. Am Desktop bleibt
  die Menüzeile.
- „Nach oben“ auf dem Handy mit Abstand zur Gestensteuerung (`env(safe-area-inset-bottom)`, `viewport-fit=cover`).
- Geprüft: Server setzt keine Cookies (`/`, `/en/`, `/app.html`, Absenden des Tester-Formulars).

## Backend 1.9.0 (Webseite) – 12.12.2026

- **Neue Startseite** (`website/index.html`, `website/en/index.html`) nach dem Entwurf
  `docs/design/webseite-entwurf.dc.html`: großer Einstieg „Erst prüfen. Dann kaufen.“, Bühne „So funktioniert’s“
  mit klebendem Gerät, das beim Scrollen von Grün über Gelb zu Rot wechselt (benannte View-Timelines; auf dem Handy statt dessen in jedem Abschnitt ein festes Gerät in dessen
  Stufe, ohne Überblendung), Umschalter
  Android-App / Browser-Erweiterung aus zwei Radio-Knöpfen (`:has(:checked)`), Installation in drei Schritten,
  fünf Prüfbereiche, Link-Prüfung, Datenschutz im dunklen Band, Tester-Abschnitt, Fragen und „Was ist neu?“ als
  animierte `<details>`, Knopf „Nach oben“ (`animation-timeline: scroll(root)`). Weiterhin kein JavaScript,
  keine Cookies, keine fremden Ressourcen. Eigene Stildatei `website/start.css`; die übrigen Seiten bleiben bei
  `style.css`. Der Abschnitt „Drei Beispiele“ mit den Panel-Bildern entfällt; die nicht mehr
  verlinkten Bilder `assets/panel-*.png` und `assets/beispiel-*.webp` sind gelöscht.
- Schrift **Inter** selbst gehostet (`website/assets/fonts/inter-latin-var.woff2`, variable Schrift 400–800,
  Latin-Untermenge, `font-display: swap`, Lizenz `OFL.txt`).
- Scroll-Animationen nur hinter `@supports`: ohne Unterstützung ist alles sichtbar und das Gerät zeigt Rot.
  `prefers-reduced-motion: reduce` schaltet Pulsieren, Scroll-Animationen, weiches Scrollen und Aufklappen ab.
- **build.mjs:** Versionen nicht mehr in den Download-Knöpfen, sondern in der Zeile „Erweiterung X · App Y · Was
  ist neu?“ und im Kasten „Was ist neu?“ (Punkte der neuesten Version aus CHANGELOG.md, Markierung
  `<!-- neu:punkte -->`). `testerBanner` in `app/version.json` steuert Hinweis-Kachel, Tester-Abschnitt und
  Menüpunkt (`<!-- tester:… -->`; aus = in `<template>`, nie angezeigt) und das Ziel des Android-Knopfs
  (`<!-- android -->`: `#tester`, sonst das neue Feld `playStoreUrl`, leer = `app.html`). Der grüne
  Tester-Balken über allen Seiten entfällt.
- **Backend:** `testerAnmeldung` kennt das optionale Feld `ziel` („start“ → Startseite `/` bzw. `/en/`, alles
  andere → `app.html`); die Sprungmarken `#tester-danke` usw. bleiben. Test in `tests/api/tester.cjs`.
- Texte ohne Ich-Form auf Start- und Hilfeseiten (Meldung „Einwilligung“ auf `app.html` umformuliert); FAQ zu
  Play Protect an die Play-Store-Lage angepasst. Test `tests/node/webseite.cjs` prüft Aufbau, Schalter,
  Ich-Form, Schrift, reduzierte Bewegung.

## Backend 1.8.4 (Webseite) – 12.12.2026

- Hilfeseite der App (`app.html`, DE/EN): neuer Abschnitt „Link aus dem Chat prüfen“, Hinweis auf „Was jetzt?“,
  Bildschirmfotos `assets/app-*.webp` im neuen Design (erzeugt von `tools/playstore-grafiken.cjs`), dazu
  `app-link(-en).webp`. „Was ist neu?“ mit den Punkten von Erweiterung 1.5.0 / App 1.6.0.

## Backend 1.8.3 (Webseite) – 09.12.2026

- **Firefox-Link:** Die Firefox-Erweiterung ist bei addons.mozilla.org freigegeben. Der Knopf „Für Firefox“ auf der
  Startseite (DE/EN) zeigt jetzt auf https://addons.mozilla.org/firefox/addon/tagcheck-scam-alerts/, der Hinweis
  „wird gerade geprüft“ ist entfernt.

## Erweiterung 1.5.0, App 1.6.0 (Beta) – 12.12.2026

- **Preisalarm erst ab 30 € unter dem Median** (`GRENZEN.preisMinAbstandCent`, auch Foto-Preisgruppe und „gehacktes
  Konto“): Bei günstigen Artikeln findet die Suche oft Sammlungen oder Boxen (Meldung #36: eine DVD für 8 € gegen
  Staffel-Boxen um 31,50 €, vorher −50). Test: `tests/node/regeln-1.5.cjs`, `tests/faelle/meldung-36.json`.
- **„Na ja Zufriedenheit“** (schlechteste Bewertungsstufe) gibt jetzt −10 (`schlechte-bewertung`); vorher zählte das
  Abzeichen sogar gegen „keine Abzeichen“ (Meldung #37). Test: `tests/faelle/meldung-37.json`.
- `tools/nachrechnen.cjs`: Ein „Original“-Foto-Treffer mit älterer Gegen-Anzeige stammt aus der Verkäuferliste und wird
  nicht mehr als eigenes Foto nachgebaut (Meldung #32 wurde sonst fälschlich zu +35 und rot).
- **„Was jetzt?“** (`core/tipps.js`, App und Erweiterung): Bei Gelb und Rot stehen direkt unter den Gründen bis zu
  3 konkrete Tipps zu den schwersten Gründen (F&F, Kontaktdaten, Vorkasse, Preis/gehacktes Konto, fremdes Foto/Text,
  Abhol-Versand-Muster, Zeitdruck), sonst ein allgemeiner Tipp. Test: `tests/node/tipps.cjs`.
- **App: neues Ergebnis-Design** (nur App, Option `app: true` in `AC.ansicht.erzeuge`; die Erweiterung bleibt bis auf
  „Was jetzt?“ unverändert): fester Kopf in der Stufenfarbe (rot `#b0564c`, gelb `#8c6418`, grün `#3b7a5a`, weiße
  Schrift ≥ 4,5:1) mit Urteil, Titel, Score (56 px) und der Rückmeldung als zwei Symbolknöpfe (Haken/X); Inhalt als
  Karten (Gründe mit Punkten links, „Was jetzt?“, zweispaltige Zeilen Preisvergleich / Weitere Anzeigen / Datenbank);
  feste Fußleiste mit „Zur Anzeige“. Einführung: Ergebnisbild im neuen Stil.
- **App: Link-Prüfung gegen Chat-Phishing** (`core/linkpruefung.js`, reine Logik ohne Netzabruf): Geteilter Text ohne
  Anzeigenlink bzw. das neue Feld „Link aus dem Chat prüfen“ auf dem Startbildschirm stuft jede Adresse ein – echt
  (kleinanzeigen.de und Subdomains, PayPal mit Hinweis), nachgemacht (Markenwörter, Tippfehler bis Levenshtein 2,
  Punycode, @-Trick), Kurzlink/IP oder fremde Seite. Die Adresse erscheint nur als Text, der Host hervorgehoben.
  Test: `tests/node/linkpruefung.cjs` (44 Fälle), `tests/chrome/app.cjs`.
- `tools/playstore-grafiken.cjs`: Screenshots im neuen Design, neu `screenshot-5-linkpruefung.png` und die
  Bilder der Hilfeseite `website/assets/app-*.webp`; `TAGCHECK_VORSCHAU=<ordner>` legt zusätzlich Vorschaubilder ab.

### Für Nutzer

- App: Neues, übersichtlicheres Ergebnis – die Farbe oben zeigt sofort, wie die Anzeige eingeschätzt wird, und die Bewertung ist immer sichtbar.
- App: Neue Link-Prüfung – schickt dir jemand im Chat einen Link „Zahlung erhalten – hier bestätigen“, zeigt TagCheck, ob die Seite echt ist.
- Neu „Was jetzt?“: Bei Gelb und Rot stehen unter den Gründen konkrete Tipps, wie du dich schützt.
- Schlechte Bewertungen des Verkäufers fließen jetzt in die Einschätzung ein.
- Weniger Fehlalarme bei günstigen Artikeln: Ein paar Euro unter dem Marktpreis lösen keinen Preisalarm mehr aus.

### For users

- App: new, clearer result – the colour at the top shows the assessment at a glance, and the rating buttons are always visible.
- App: new link check – if someone sends you a “Payment received – confirm here” link in the chat, TagCheck shows whether the site is real.
- New “What now?”: for yellow and red, concrete tips on how to protect yourself appear below the reasons.
- Poor seller ratings now count towards the assessment.
- Fewer false alarms for cheap items: a few euros below the market price no longer trigger a price alert.

## Backend 1.8.2 (Webseite) – 07.12.2026

- **Hauptadresse ohne www:** Nach der Tester-Anmeldung leitet der Server auf `https://tagcheck.info/…` zurück.
  Neu: `sitemap.xml` und `robots.txt` für die Webseite, beide mit der Adresse ohne www.

## Backend 1.8.1 – 07.12.2026

- **API-Subdomain nicht in Suchmaschinen:** `api.tagcheck.info/` leitet per 301 auf `https://tagcheck.info/` weiter
  (vorher die Plesk-Standardseite), alle Antworten der Subdomain tragen `X-Robots-Tag: noindex`, dazu `robots.txt` mit
  `Disallow: /`. `api.php` und `datenschutz.html` bleiben unverändert erreichbar.

## Erweiterung 1.4.0, App 1.5.0 (Beta), Backend 1.8.0 – 06.12.2026

- **Foto-Regel, einfache Bildstruktur:** Hat ein Foto-Hash höchstens 16 Bit-Wechsel (je Hash-Zeile die Wechsel
  zwischen Nachbar-Bits, `bitWechsel` in `core/hash-image.js`), zählt ein gleiches Foto nur bis Abstand 6 statt 10.
  Solche Hashes (große ruhige Flächen, Text auf weißem Grund) kollidierten bei 7–10 mit fremden Fotos (Meldungen
  #30, #24, #22, #15, Bücher). Backend: `imageMatches` in `check` und `checkImages` hat das Feld `simple` (true =
  passt nur über einfache Paare mit Abstand über 6); gibt es gültige Paare, enthalten `distance` und `photos` nur
  diese. Ältere Erweiterungen und Apps ignorieren das Feld. `schema.sql` unverändert (berechnet aus `dhash`).
- **Was ist neu:** `build.mjs` packt die Punkte aus „Für Nutzer“/„For users“ der letzten 8 Versionen je Produkt als
  `core/neuigkeiten.js` in die Kopien (`extension/core/`, `app/www/core/`). Erweiterung: nach einem Update
  (`runtime.onInstalled`, nicht bei der Erstinstallation) einmalig die graue Zeile „Neu in Version X – ansehen“ im
  Panel; „ansehen“ klappt die Punkte im Panel auf, ansehen oder × beendet den Hinweis (`neuHinweis` im Speicher).
  App: Fenster einmal pro Version nach einem Update (`neuGesehen`), nicht bei der ersten Installation; in den
  Einstellungen „Was ist neu“ mit den letzten Versionen. `fassung.js` enthält jetzt auch die App-Version.
- **Darstellung hell/dunkel:** Einstellung „Darstellung“ (Wie System, Hell, Dunkel) in App und Erweiterung
  (Einstellungen, Popup, Panel, Bildersuche), gemeinsam über `core/darstellung.js`; dunkles Schema mit hellen,
  kräftigen Ampelfarben (Kontrast ≥ 4,5:1). Änderungen gelten sofort, auch in offenen Anzeigen.
- **App „Zur Anzeige“:** Hauptknopf über dem Ergebnis, öffnet die Anzeige außerhalb der App (Kleinanzeigen-App,
  sonst Browser) wie „andere Anzeige ansehen“.
- **Suche:** Modell- und Teilenummern („CFI-7121“, „HEG-001“, „MQ6T3ZD/A“) und technische Zusätze („4K“, „UHD“,
  „1080p“, „120Hz“) fallen aus Suchanfrage und Titelvergleich; „Olive“ zählt als Farbe. Produktnamen mit Zahlen
  bleiben („RTX 4090“, „WH-1000XM5“, „i7-12700K“). Live geprüft: „Sony PlayStation 5 Pro CFI-7121 2TB“ sucht ohne
  „7121“, „Sony PS5 Pro 4K“ findet Vergleichspreise (vorher keine), „iPhone 17 Pro 256GB Olive“ 9 statt 5.
- **Schonende Abrufe bei Kleinanzeigen (hohe Priorität):** Ein Tester meldete eine IP-Sperre bei Kleinanzeigen.
  Alle Abrufe von Kleinanzeigen (Seiten und Fotos) laufen jetzt in `core/dienst.js` nacheinander durch eine
  gemeinsame Kette: zwischen zwei Seiten mindestens 2 s, höchstens 10 Seiten- bzw. Suchabrufe je Minute über alle
  Prüfungen (Protokoll `kleinanzeigenAbrufe`, übersteht Neustarts), zwischen zwei Fotos 120 ms, höchstens 120 Fotos
  je Minute; vorher 4 Fotos parallel. Eigene Fotos höchstens 10 statt 20, jedes Foto nur einmal geladen (Hash je
  Adresse gemerkt, die Suche lädt die eigenen Fotos nicht erneut). Die App lädt die Anzeigenseite über denselben
  Dienst (`holeAnzeige`). Sperr- und Fehlerseiten (403/429, bei Fotos nur 429, kleine Seite mit „IP-Bereich“,
  „vorübergehend gesperrt“, „ungewöhnlicher Datenverkehr“, Captcha) setzen `kleinanzeigenSperre`: 30 Minuten keine
  Abrufe, keine Wiederholung, ein automatischer Versuch zählt nicht; die Prüfung läuft mit den vorhandenen Daten
  weiter und zeigt „Kleinanzeigen schränkt gerade Abrufe ein …“. Die App behält die Desktop-Kennung: Mit einer
  mobilen Kennung liefert Kleinanzeigen Anzeige und Suche in einem anderen Aufbau ohne die ausgewerteten Daten
  (live geprüft). Test: `tests/node/drosselung-1.4.cjs`.
- Chrome-Tests laufen jetzt immer im hellen Schema (`--blink-settings=preferredColorScheme=1`), das dunkle wird
  eigens geprüft. Neue Tests: `tests/node/suche-1.4.cjs`, `tests/node/fotos-1.4.cjs`, App und Panel in
  `tests/chrome/app.cjs`, `rueckmeldung.cjs`, `gesamt.cjs`.

### Für Nutzer

- Neu: dunkle Darstellung. In den Einstellungen wählst du „Wie System“, „Hell“ oder „Dunkel“.
- Nach einem Update siehst du kurz, was neu ist.
- Weniger Fehlalarme bei „Gleiches Foto“: Fotos mit wenig Struktur (z. B. Text auf weißem Grund, große einfarbige
  Flächen) werden nicht mehr mit anderen Fotos verwechselt.
- Der Preisvergleich findet mehr passende Angebote, wenn im Titel eine Modellnummer (z. B. „CFI-7121“), „4K“ oder
  eine Farbe wie „Olive“ steht.
- App: Mit dem Knopf „Zur Anzeige“ öffnest du die geprüfte Anzeige direkt in der Kleinanzeigen-App.
- App: In den Einstellungen kannst du unter „Was ist neu“ die letzten Änderungen nachlesen.
- Schonendere Abfragen bei Kleinanzeigen: TagCheck lädt Seiten und Fotos nacheinander, mit Pausen und weniger
  Fotos. Schränkt Kleinanzeigen Abrufe ein, pausiert TagCheck 30 Minuten und prüft mit den vorhandenen Daten weiter.

### For users

- New: dark mode. In the settings, choose “Same as system”, “Light” or “Dark”.
- After an update you briefly see what’s new.
- Fewer false alarms for “Same photo”: photos with little structure (e.g. text on a white background, large plain
  areas) are no longer mixed up with other photos.
- The price comparison finds more matching offers when the title contains a model number (e.g. “CFI-7121”), “4K”
  or a colour such as “Olive”.
- App: The “Open ad” button opens the checked ad directly in the Kleinanzeigen app.
- App: Under “What’s new” in the settings you can read the latest changes.
- Gentler requests to Kleinanzeigen: TagCheck loads pages and photos one after another, with pauses and fewer
  photos. If Kleinanzeigen limits requests, TagCheck pauses for 30 minutes and checks with the data it already has.

## Backend 1.7.5 (Webseite) – 05.12.2026

- Tester-Karte auf app.html (DE/EN) in zwei Schritte geteilt: „1. Eintragen“ (Text, Feld, Einwilligung, dunkler
  Knopf „Als Tester eintragen“) und, durch eine dünne Linie getrennt, „2. Schon eingetragen und freigeschaltet?“
  mit hellem Knopf „Am Test teilnehmen“ und den beiden kleinen Hinweisen. Ohne `playTestUrl` steht bei Schritt 2
  „Link folgt in Kürze“. Einleitender Text gekürzt, ohne Informationen zu verlieren.
- Auf der Danke-Seite steht der E-Mail-Satz nur noch in der grünen Meldung (Schritt 1 wird dort ausgeblendet).
- Die Zeile unter den Download-Knöpfen (Startseite und app.html, DE/EN) lautet mit gesetzter `playTestUrl`
  „Play-Store-Test läuft – als Tester mitmachen“ (Link weiter auf `app.html#tester`), sonst wie bisher; gesetzt
  von `build.mjs` zwischen `<!-- testzeile -->`.
- `.claude/` steht jetzt in der `.gitignore`.
- Nur Webseite, keine neue APK, kein Backend-Update.

## Backend 1.7.4 (Webseite) – 05.12.2026

- Play-Store-Test läuft: `playTestUrl` in `app/version.json` gesetzt
  (`https://play.google.com/apps/testing/info.tagcheck.app`). app.html (DE/EN) zeigt den Knopf „Jetzt am Test
  teilnehmen“ mit zwei Hinweisen (bis zu einem Tag, bis der Link funktioniert; die Fassung von der Webseite vorher
  deinstallieren), der Balken oben lautet „Play-Store-Test läuft – jetzt teilnehmen →“.
- Tester-Abschnitt und Danke-Meldung: statt „keine E-Mail“ jetzt „Sobald der Test für dich freigeschaltet ist,
  bekommst du einmalig eine E-Mail mit dem Link.“
- Datenschutzerklärung (DE/EN), Tester-Anmeldung: Die Adresse wird auch für diese einmalige E-Mail mit dem
  Teilnahme-Link genutzt, sonst keine E-Mails.
- Nur Webseite, keine neue APK; `schema.sql` muss nicht neu importiert werden.

## Erweiterung 1.3.1, App 1.4.0 (Beta), Backend 1.7.3 (Webseite) – 05.12.2026

- **Neuware bei altem Konto:** Der Deckel 69 (Konto über 2 Jahre, höchstens 2 Anzeigen, Neuware-Preisalarm,
  kein „Sicher bezahlen“) greift erst ab der −20-Stufe der Neuware-Preise (unter 75 % des Medians), nicht
  schon bei der −10-Stufe. Ein Wiederverkäufer mit 25 % unter Marktpreis kann damit wieder grün bleiben.
  Tests in `tests/node/regeln-1.3.cjs`.
- **App 1.4.0:** Die App bekommt alle Regeln aus Erweiterung 1.3.0 und 1.3.1 (Wiederverkäufer-Schutz, gehacktes
  Konto nur mit normalen Preisstufen, allgemeiner Name nur Hinweis, strengere Foto-Grenze unter 30 €). Der
  geschlossene Play-Store-Test ist freigegeben; das Release erscheint gleichzeitig auf GitHub und im Play-Test.
- Live geprüft an echten Anzeigen (Neuware von alten Konten, Zelda-Edition zum halben Preis von altem Konto,
  „neue“ PS5 mit Freunde und Familie).
- Backend unverändert, nur die Webseite (Versionen, Was ist neu?); `schema.sql` muss nicht neu importiert werden.

### Für Nutzer

- Die App bewertet jetzt wie die Browser-Erweiterung: Wer neue Ware etwas unter Marktpreis anbietet und
  „Sicher bezahlen“, Bewertungen oder eigene Fotos hat, wird nicht mehr vorschnell rot bewertet.
- Ein allgemeiner Verkäufername wie „Privat“ kostet keine Punkte mehr, er wird nur noch als Hinweis gezeigt.
- Bei günstigen Artikeln (unter 30 €) gelten verschiedene Fotos desselben Produkts nicht mehr als „gleiches Foto“.
- Neue Ware von einem alten Konto, die nur leicht unter Marktpreis liegt (bis 25 %), wird nicht mehr auf Gelb
  begrenzt.

### For users

- The app now rates ads like the browser extension: sellers offering new items slightly below market price with
  “Secure payment”, ratings or their own photos are no longer marked red too quickly.
- A generic seller name such as “Privat” no longer costs points; it is only shown as a note.
- For cheap items (under €30), different photos of the same product no longer count as “same photo”.
- New items from an old account priced only slightly below market (up to 25%) are no longer limited to yellow.

## App 1.3.0 (Beta) – 05.12.2026

- Vorbereitung für Google Play: `node release-app.mjs` baut zusätzlich ein signiertes App Bundle
  `dist/tagcheck-<Version>.aab` (gleicher Schlüssel und gleicher `versionCode` wie die APK; das Skript prüft,
  dass beide denselben Fingerabdruck haben). `targetSdk` ist bereits 36 (Android 16).
- Update-Hinweis: Wurde die App über Google Play installiert (Installer `com.android.vending`, neue
  Plugin-Methode `installer()` in `TagCheckPlugin.java`), zeigt sie den eigenen Hinweis „Update verfügbar“ mit
  GitHub-Download nicht und ruft `app-version.json` nicht mehr ab; Updates kommen dort über Google Play. Bei
  GitHub-Installationen bleibt alles wie bisher. Test in `tests/chrome/app.cjs`.
- `docs/PLAYSTORE.md`: Texte, Antworten für die Fragebögen und Anleitung (Play App Signing mit dem bestehenden
  Schlüssel, erster Test, `playTestUrl`); Grafiken in `docs/playstore/`, erzeugt von
  `tools/playstore-grafiken.cjs`.
- Der Hinweisbalken auf der Webseite war schon in 1.6.3 behoben (Pfeil per geschütztem Leerzeichen, kurzer
  Text unter 600 px).
- Kein Backend-Update, `schema.sql` muss nicht neu importiert werden.

### Für Nutzer

- Wenn du die App künftig über Google Play installierst, bekommst du Updates dort. Der Hinweis „Update
  verfügbar“ mit dem Download von GitHub erscheint dann nicht mehr.

### For users

- If you install the app from Google Play in the future, updates come from there. The “Update available”
  notice with the GitHub download will no longer appear.

## Erweiterung 1.3.0, Backend 1.7.2 (Webseite) – 05.12.2026

- Rückmeldungen und Hinweise von mydealz ausgewertet: ehrliche Wiederverkäufer („Mydealzer“) mit Neuware etwas
  unter Marktpreis landeten bei altem Konto mit wenigen Anzeigen als „mögliches gehacktes Konto“ im Rot.
- **Gehacktes Konto (R1):** Der Schluss aus dem Preis nutzt nur noch die normalen Preisstufen, die strengeren
  Neuware-Stufen zählen dafür nicht. „Alle Anzeigen neu“ aus der Verkäuferliste braucht jetzt einen Preisalarm
  ab −20 (normale Stufen) oder „Freunde und Familie“.
- **Neuware bei altem Konto:** Konto über 2 Jahre, höchstens 2 Anzeigen, Preisalarm bei Neuware und kein
  „Sicher bezahlen“ → höchstens 69 (gelb), auch mit Bewertungen.
- **Wiederverkäufer-Schutz (R2):** Ist der Preis das einzige Warnsignal und gibt es mindestens zwei positive
  Merkmale (davon eins stark: „Sicher bezahlen“, Bewertungen, 5 eigene Fotos; schwach: Abholung, Rechnung oder
  Garantie im Text, Konto über 1 Jahr), sinkt der Score nicht unter 41 und der Extrem-Deckel entfällt.
  „Rechnung“/„Garantie“ werden dafür neu erkannt (nicht verneint).
- **Allgemeiner Verkäufername (R3):** „Privat“, „Anbieter“ … nur noch Hinweis ohne Punkte, kein Verstärker
  mehr, kein Auslöser für „gehacktes Konto“; startet weiter die Verkäuferliste.
- **Foto-Abgleich:** Bei Artikeln unter 30 € zählt ein Foto nur bis Abstand 6 (vorher 10) als gleich
  (Fehlalarme bei verschiedenen Fotos desselben Buchs, Rückmeldungen #11 und #19).
- Neue Tests `tests/node/regeln-1.3.cjs`, angepasst `switch2.cjs` und `regeln-0.23.cjs`. Alle bekannten roten
  Fälle bleiben rot (Borkum 30 → 35, Testfall B 25 → 35).
- Die App bekommt die neuen Regeln erst mit dem nächsten App-Release (App 1.3.0 ist im Play-Store-Test in
  Prüfung). Backend unverändert, nur die Webseite (Was ist neu?), `schema.sql` muss nicht neu importiert werden.

### Für Nutzer

- Wer neue Ware etwas unter Marktpreis anbietet und „Sicher bezahlen“, Bewertungen oder eigene Fotos hat,
  wird nicht mehr vorschnell rot bewertet.
- Ein allgemeiner Verkäufername wie „Privat“ kostet keine Punkte mehr, er wird nur noch als Hinweis gezeigt.
- Bei günstigen Artikeln (unter 30 €) gelten verschiedene Fotos desselben Produkts nicht mehr als „gleiches Foto“.

### For users

- Sellers offering new items slightly below market price with “Secure payment”, ratings or their own photos are
  no longer marked red too quickly.
- A generic seller name such as “Privat” no longer costs points; it is only shown as a note.
- For cheap items (under €30), different photos of the same product no longer count as “same photo”.

## Backend 1.7.1 (Webseite) – 05.12.2026

- Datenschutzerklärung (DE/EN): eigener Abschnitt „Daten löschen lassen“ bzw. „Request data deletion“ mit den
  Sprungmarken `#loeschen` (deutsch) und `#deletion` (englisch; `#loeschen` leitet bei nicht deutschem Browser
  dorthin um). Er nennt die App TagCheck, die Schritte zur Löschanfrage per E-Mail (Anzeigennummer bzw.
  Tester-Adresse), was gelöscht wird, was sich nicht zuordnen lässt und die automatischen Fristen
  (365/180/90 Tage). Link für die Play Console: `https://tagcheck.info/datenschutz.html#loeschen`.
- `build.mjs`: Überschriften in den Markdown-Dateien können mit `{#anker}` eine ID bekommen; ein Anker innerhalb
  eines Artikels blendet automatisch dessen Sprache ein.
- Keine Schema-Änderung. Erweiterung (1.2.0) und App (1.3.0) unverändert.

## Backend 1.7.0 – 04.12.2026

- Tester-Verwaltung: `node tools/tester.mjs --loeschen 3,4` löscht nur einzelne Anmeldungen (Nummern aus der
  Spalte vorn in der Liste) und zeigt danach die verbleibende Liste. Dafür nimmt `POST api.php?action=testerLoeschen`
  neben `{ "alle": true }` auch `{ "ids": [...] }` an (1 bis 100 ganze Zahlen ab 1, nie zusammen mit `alle`;
  weiterhin nur mit dem Schlüssel, ohne fremden Origin). `--loeschen-alle` ist unverändert.
- Keine Schema-Änderung, `schema.sql` muss nicht neu importiert werden. Erweiterung (1.2.0) und App (1.2.0) unverändert.

## Backend 1.6.3 (Webseite) – 04.12.2026

- Hinweisbalken „Tester gesucht“: Am Handy stand der Pfeil allein in der zweiten Zeile. Der Pfeil hängt jetzt per
  geschütztem Leerzeichen am letzten Wort, und unter 600 px Breite zeigt der Balken einen kürzeren Text
  („Android-Tester gesucht – jetzt eintragen →“, EN „Android testers wanted – sign up →“; bei laufendem Test
  „Play-Store-Test läuft – teilnehmen →“), sodass er auch bei 320 px einzeilig bleibt. Die Media-Query steckt im
  Balken selbst und gilt damit auch auf Datenschutz und Impressum (dort ohne `style.css`).
- Erweiterung (1.2.0) und App (1.2.0) unverändert.

## Backend 1.6.2 (Webseite) – 04.12.2026

- Webseite: Schmaler Hinweisbalken ganz oben auf allen Seiten (DE/EN, auch Datenschutz und Impressum):
  „Android-Tester für den Play Store gesucht – jetzt eintragen →“, Link auf `app.html#tester`. Dunkel wie der
  Chrome-Knopf, eine Zeile (am Handy höchstens zwei), ohne Schließen-Knopf. Gesteuert über `testerBanner`
  in `app/version.json` (`false` = kein Balken, ohne Code-Änderung); mit gesetztem `playTestUrl` heißt der
  Text „Play-Store-Test läuft – jetzt teilnehmen →“. Eingebaut von `build.mjs`, Stil inline.
- Die Zeile unter den Download-Knöpfen bleibt. Erweiterung (1.2.0) und App (1.2.0) unverändert.

## Backend 1.6.1 (Webseite) – 04.12.2026

- Webseite: Nach dem Update stand `app.html#tester` ungestylt da (alle Meldungen und das Honeypot-Feld
  sichtbar), bis Strg+F5 gedrückt wurde: Der Browser nahm die alte `style.css` aus dem Zwischenspeicher.
  `build.mjs` hängt jetzt `?v=<Webseiten-Version>` an die Stil-Adresse jeder Seite, und `website/.htaccess`
  lässt Stile, Skripte und Seiten immer prüfen (`Cache-Control: no-cache`).
- Tester-Anmeldung robuster: Die fünf Meldungen sind per `hidden` verborgen und erscheinen nur über
  `:target` (nie mehr als eine); das Honeypot-Feld ist durch `hidden`, `display:none`, `aria-hidden` und
  `tabindex=-1` auch ohne CSS unsichtbar.
- Optik: Der Abschnitt auf `app.html` ist eine saubere Karte wie das Ergebnis-Panel (12 px, weicher Schatten),
  die Erklärung auf drei kurze Sätze gekürzt, die Meldung steht direkt über dem Formular (grün bei Danke,
  dezent rot bei Fehlern); Eingabefeld und Haken ordentlich gestylt.
- Startseite (DE/EN) und Kopf von `app.html`: Die Tester-Zeile ist keine Box mit Strich mehr, sondern eine
  schlichte Zeile im Stil der grauen Hinweise (normale Textfarbe, kleines Android-Symbol, unterstrichener
  Link „hier eintragen“).
- Erweiterung (1.2.0) und App (1.2.0) unverändert.

## Backend 1.6.0 (Webseite) – 03.12.2026

- Neu: Anmeldung für den geschlossenen Test im Google Play Store. `app.html` (DE/EN) hat den Abschnitt
  „Tester für den Play Store gesucht“ (`#tester`) mit Eingabefeld für die Google-Konto-Adresse, Pflicht-Haken
  zur Einwilligung und Bestätigung auf der Seite (kein JavaScript, keine E-Mail; die Meldungen zeigt CSS über
  Sprungmarken). Dazu ein Hinweis ganz oben auf `app.html` und eine Zeile unter den Download-Knöpfen der
  Startseiten (DE/EN). Eine Stelle für den Teilnahme-Link steuert `playTestUrl` in `app/version.json` (leer =
  „bald verfügbar“, sonst Knopf „Jetzt am Test teilnehmen“; nur `https://play.google.com/…`).
- Backend: Tabelle `testers` (**schema.sql neu importieren**), `action=testerAnmeldung` (Formular, Weiterleitung
  zurück auf die Seite), `testerListe` und `testerLoeschen` mit dem Schlüssel von `meldungen`. Schutz: Prüfung der
  Adresse, doppelte Adressen ignoriert, Honeypot, nur Herkunft tagcheck.info, IP-Hash-Rate-Limit, höchstens
  30 neue Adressen je Stunde und 1000 insgesamt; keine IP gespeichert. `cron/cleanup.php` löscht Adressen
  nach 90 Tagen; `health` prüft die neue Tabelle.
- Neues Werkzeug `tools/tester.mjs`: Adressen auflisten (auch kommagetrennt für die Play Console),
  `--loeschen-alle` nach dem Test.
- Datenschutzerklärung (DE/EN): Tester-Anmeldung mit Zweck, Einwilligung, Weitergabe an Google (Play Console),
  Löschung nach dem Test und Widerruf per E-Mail; Speicherdauer und Kurzfassung ergänzt.
- Erweiterung (1.2.0) und App (1.2.0) unverändert; `app/version.json` hat nur das neue Feld, die APK bleibt
  dieselbe.

## Backend 1.5.1 (Webseite) – 03.12.2026

- Webseite (DE/EN): Die Installationsanleitung (`app.html`) erklärt die Meldung von Google Play Protect
  („Play Protect kennt von diesem Entwickler noch keine anderen Apps“) in einem eigenen Schritt:
  „Weitere Details“ → „Trotzdem installieren“, mit Link auf den Quellcode bei GitHub. Neue FAQ-Frage
  „Google Play Protect blockiert die Android-App. Ist das gefährlich?“ auf der Startseite, mit dem
  Hinweis, dass die App später auch im Play Store erscheinen soll.
- Erweiterung (1.2.0) und App (1.2.0) unverändert.

## Erweiterung 1.2.0, App 1.2.0 (Beta), Backend 1.5.0 – 03.12.2026

- Panel (Erweiterung und App): Beim Grund „gleiches Foto“, „fast gleicher Text“, „Herstellerfoto“ oder
  „gleicher Satz“ steht jetzt ein kleiner Link „andere Anzeige ansehen“ zur Gegen-Anzeige auf
  kleinanzeigen.de (bei mehreren „andere Anzeigen ansehen: 1 · 2 · 3“), solange die Nummer bekannt ist.
  Die Erweiterung öffnet einen neuen Tab, die App öffnet extern im Browser bzw. in der Kleinanzeigen-App
  (nie im App-WebView). Nur geprüfte Anzeigen-IDs landen in der Adresse.
- Rückmeldungen: Die Momentaufnahme enthält zusätzlich `treffer` – die Nummern der Gegen-Anzeigen mit
  Foto-Abstand (Hamming) bzw. der Art des Treffers (Gesamttext oder Satz). Nur Anzeigennummern, keine
  Personendaten; Datenschutzerklärung (DE/EN) und Store-Texte ergänzt. Das Backend nimmt `treffer` an und
  prüft es streng; ältere Erweiterungen ohne `treffer` funktionieren weiter (**schema.sql muss nicht
  neu importiert werden**).
- `tools/meldungen.mjs` zeigt die Gegen-Anzeigen je Meldung mit Link, Abstand und Art.
- Tests: `tests/node/treffer-1.2.0.cjs`, ergänzt in API-, Erweiterungs- und App-Test.

### Für Nutzer

- Bei „Gleiches Foto“, „Fast gleicher Text“ und ähnlichen Hinweisen kannst du jetzt mit „andere Anzeige
  ansehen“ direkt die andere Anzeige öffnen und selbst vergleichen.
- Meldest du eine Bewertung als falsch, gehen auch die Nummern dieser anderen Anzeigen mit; so lässt sich
  der Fall besser prüfen.

### For users

- For hints such as “same photo” or “almost identical text” you can now open the other listing with “view
  the other listing” and compare it yourself.
- If you report an assessment as wrong, the numbers of those other listings are sent along so the case
  can be reviewed more easily.

## Backend 1.4.3 (Webseite) – 01.12.2026

- Webseite (DE/EN): neue Frage in der FAQ zur Chrome-Warnung „nicht vertrauenswürdig“ bei
  eingeschaltetem „Erweitertem Safe Browsing“, mit Link auf den Quellcode bei GitHub.
- Erweiterung (1.1.2) und App (1.1.3) unverändert.

## Backend 1.4.2 (Webseite) – 01.12.2026

- Webseite: `https://tagcheck.info/#faq` sprang auf der deutschen Seite nicht zu den Fragen, weil der
  Abschnitt `id="fragen"` hieß (nur die englische Seite hatte `id="faq"`). Jetzt `id="faq"` auf
  Deutsch und Englisch, der alte Anker `#fragen` bleibt erhalten, das Menü verlinkt `#faq`.
  Sprungziele bekommen `scroll-margin-top`. Alle Menü-Anker im Test geprüft.
- Erweiterung (1.1.2) und App (1.1.3) unverändert.

## App 1.1.3 (Beta), Backend 1.4.1 (Webseite) – 01.12.2026

- App: Der Hinweis „Update verfügbar“ kam bei 1.1.1/1.1.2 oft erst sehr spät: Das Ergebnis der
  Prüfung (auch „keine neuere Version“) galt 12 Stunden, und geprüft wurde nur bei einem Neustart der
  App, den Android selten macht. Jetzt prüft die App beim Start und beim Zurückkehren, ruft höchstens
  einmal pro Stunde ab und fragt ohne Zwischenspeicher (`Cache-Control: no-cache`). Bei einem
  Fehler zählt der zuletzt gelesene Stand.
- Webseite: `.htaccess` liefert `app-version.json` mit `Cache-Control: no-cache` aus.
- Webseite: Die Version steht als kleine zweite Zeile in den Download-Knöpfen (Chrome/Edge, Firefox,
  Android-App mit Beta-Schild, auch `app.html`), alle Knöpfe gleich hoch; die Versionszeile darunter
  entfällt, „Was ist neu?“ ist ein eigener Link in den Hinweisen.
- `tools/meldungen.mjs`: Kopfzeile „2 Meldungen (verworfen)“ statt „2 verworfen Meldungen“.
- Erweiterung unverändert (1.1.2).

### Für Nutzer

- Die Android-App zeigt „Update verfügbar“ jetzt zuverlässig, auch wenn sie länger im Hintergrund
  offen war.
- Auf der Webseite steht die aktuelle Version direkt in den Download-Knöpfen.

### For users

- The Android app now reliably shows “Update available”, even if it stayed open in the background.
- The website shows the current version right in the download buttons.

## Erweiterung 1.1.2, App 1.1.2 (Beta), Backend 1.4.0 – 01.12.2026

- Preisvergleich: Ein Bindestrich zwischen zwei Wörtern trennt sie („Wild-ZELDA BOTW-Nintendo“),
  zusammengesetzte Namen wie „Joy-Con“, „USB-C“, „Wi-Fi“, „Mini-PC“ bleiben ein Wort (beide Teile
  mindestens 3 Zeichen, einer mindestens 4). Abkürzungen, die der Titel ausgeschrieben nennt
  („BOTW“ neben „Breath of the Wild“), zählen nicht als Pflichtwort. Live: „Zelda: Breath of the
  Wild-ZELDA BOTW-Nintendo Switch 2.“ jetzt 13 statt 2 Vergleichsangebote. Test
  `tests/node/bindestrich-1.1.2.cjs`.
- Meldungen: Status `neu`/`erledigt`/`verworfen` und Notiz in der Tabelle `feedback`
  (**schema.sql neu importieren**, rüstet bestehende Tabellen nach), geschützter Endpunkt
  `action=meldungStatus`, Abruf mit `&status=`. Eine erneute Meldung setzt den Status wieder auf neu.
  `tools/meldungen.mjs` zeigt standardmäßig nur neue Meldungen (`--alle`, `--status`), setzt den
  Status mit `--erledigt`, `--verworfen`, `--neu` (optional `--notiz`).
- Webseite: Versionen von Erweiterung und App unter den Knöpfen, Seite „Was ist neu?“
  (`neu.html`, `en/neu.html`) aus diesem Changelog.
- App-Download mit Versionsnummer: `release-app.mjs` baut `dist/tagcheck-<Version>.apk`, schiebt nur
  den Tag und legt das Release an; erst danach wird gepusht. Webseite und `app-version.json` verlinken
  die Datei der Version direkt.

### Für Nutzer

- Der Preisvergleich findet bei Titeln mit Bindestrichen oder Abkürzungen (z. B. „BOTW“ für
  „Breath of the Wild“) deutlich mehr passende Angebote.
- Die Webseite zeigt die aktuellen Versionen; die App-Datei trägt jetzt die Versionsnummer im Namen.

### For users

- The price check finds many more matching offers for titles with hyphens or abbreviations (e.g.
  “BOTW” for “Breath of the Wild”).
- The website shows the current versions; the app file now has the version number in its name.

## Erweiterung 1.1.1, App 1.1.1 (Beta), Backend 1.3.1 – 01.12.2026

- Erweiterung und App: Die Rückmeldung steht jetzt oben, direkt unter Score, Urteil und Titel:
  „Stimmt die Einschätzung?“ mit „👍 Passt“ (grün hinterlegt) und „👎 Falsch bewertet“ (rot
  hinterlegt). „Falsch bewertet“ klappt Auswahl und Kommentar darunter auf (zweiter Klick schließt),
  nach dem Senden steht dort „Danke für dein Feedback!“ mit „Ändern“. Unten entfällt der Abschnitt.
- „Ähnliche Anzeigen“ und „Weitere Anzeigen“ starten immer zugeklappt; der Klappzustand wird nicht
  mehr gespeichert, er gilt nur, solange die Anzeige offen ist.
- Datenschutzerklärung (DE/EN) und Webseite: Lage der Rückmeldung angepasst, gespeicherter
  Klappzustand gestrichen.
- Neuer Test `tests/chrome/rueckmeldung.cjs`.
- Firefox-Build: `gecko_android.strict_min_version` 142.0 gegen die AMO-Warnung zu
  `data_collection_permissions` (Desktop bleibt bei 140).

### Für Nutzer

- Die Frage „Stimmt die Einschätzung?“ mit „👍 Passt“ und „👎 Falsch bewertet“ steht jetzt direkt unter dem Score.
- „Ähnliche Anzeigen“ und „Weitere Anzeigen“ sind beim Öffnen einer Anzeige immer zugeklappt.

### For users

- The question “Is this assessment right?” with “👍 Looks right” and “👎 Wrong assessment” now sits right below the score.
- “Similar listings” and “More listings” always start collapsed when you open a listing.

## Erweiterung 1.1.0, App 1.1.0 (Beta), Backend 1.3.0 – 01.12.2026

- Neu in Erweiterung und App: „Passt“ / „Falsch bewertet“ unter jedem Ergebnis, bei „Falsch
  bewertet“ mit „zu streng / zu mild / sonstiges“ und Kommentar (bis 300 Zeichen); Hinweis „Die
  Anzeigedaten werden zur Prüfung mitgesendet.“ Gesendet werden Score, Gründe, Version, Plattform,
  Auswahl, Kommentar und eine Momentaufnahme der Anzeige (Titel, Preis, Kategorie, Beschreibung,
  Konto-Alter, Abzeichen, Anzeigenzahl, Versand/Abholung, Foto-Hashes, Preisvergleich) – ohne
  Verkäufername, Nutzernummer und Fotos. Gemerkt je Anzeige 180 Tage.
- Backend: Tabelle `feedback` (**schema.sql neu importieren**), `action=feedback` (eine Meldung je
  Anzeige und Nutzer, höchstens 30 am Tag, Texte ohne HTML, Größe begrenzt), geschützter Abruf
  `action=meldungen` mit `feedback_key` aus `config.php`, Cronjob löscht Meldungen nach 180 Tagen.
  Meldungen beeinflussen nie automatisch den Score.
- Werkzeug `tools/meldungen.mjs`: Übersicht, Prüfung ob die Anzeige noch online ist (gelöscht +
  „zu streng“ wird markiert), Nachrechnen der Momentaufnahme und dauerhafte Testfälle in
  `tests/faelle/`.
- App: Hinweis „Update verfügbar“ anhand von `https://tagcheck.info/app-version.json` (von
  `build.mjs` aus `app/version.json` erzeugt).
- Datenschutzerklärung (DE/EN), Webseite, Store-Texte und Einführung der App: Titel und
  Beschreibung gehen nur bei einer aktiven Rückmeldung an den Server.

### Für Nutzer

- Neu: Mit „Passt“ oder „Falsch bewertet“ sagst du uns, ob eine Einschätzung stimmt. Bei „Falsch bewertet“ kannst du „zu streng“, „zu mild“ oder „sonstiges“ wählen und kurz etwas dazuschreiben. Die Anzeigedaten gehen dann zur Prüfung mit, ohne Verkäufername und Fotos.
- Die Android-App zeigt an, wenn es eine neue Version gibt.

### For users

- New: with “Looks right” or “Wrong assessment” you tell us whether an assessment is correct. For “Wrong assessment” you can choose “too strict”, “too lenient” or “other” and add a short comment. The listing data is sent along for review, without seller name and photos.
- The Android app tells you when a new version is available.

## Backend 1.2.1 (Webseite) – 30.11.2026

- Webseite (DE/EN): Der Chrome-Knopf führt zum Eintrag im Chrome Web Store. Der Hinweis „Links folgen in Kürze“ gilt nur noch für Firefox.
- Erweiterung und App unverändert.

## App 1.0.0 (Beta), Backend 1.2.0 (Webseite) – 29.11.2026

- Release-Build der App mit eigenem Signaturschlüssel: `node release-app.mjs` baut, prüft die
  Signatur und legt `dist/tagcheck.apk` ab, mit `--github` auch das Release `app-v<Version>`.
  Passwörter stehen nur in der lokalen `app/android/keystore.properties` (nicht im Git).
- Version und Versionscode der App zentral in `app/version.json`.
- App: Einführung beim ersten Start (3 Seiten zum Wischen, „Überspringen“, „Los geht’s“), über „?“
  in der Kopfleiste wieder aufrufbar; ein dabei geteilter Link wird erst danach geprüft.
- App und Webseite: dezentes „Beta“-Schild mit Hinweis auf info@tagcheck.info, zentral abschaltbar
  (`beta` in `app/version.json`). Texte nur für die App in `app/texte/`.
- Webseite: Knopf „Android-App (APK)“, Hilfeseite `app.html` (Deutsch) und `en/app.html` (Englisch),
  FAQ zum Handy angepasst. Datenschutzerklärung nennt den Download über GitHub.
- Browser-Erweiterung unverändert (1.0.4).

### Für Nutzer

- Die Android-App ist da (Testphase): Teile eine Anzeige aus der Kleinanzeigen-App mit „Teilen → TagCheck“ und sieh sofort die Einschätzung.
- Beim ersten Start erklären drei kurze Seiten, wie die App funktioniert; über „?“ kannst du sie wieder aufrufen.

### For users

- The Android app is here (testing phase): share a listing from the Kleinanzeigen app via “Share → TagCheck” and see the assessment right away.
- On first start, three short pages explain how the app works; tap “?” to see them again.

## Erweiterung 1.0.4 – 29.11.2026

- Die Entwicklerfassung (`extension/`) nutzt als Standard-Server jetzt ebenfalls
  `https://api.tagcheck.info`. Eine gespeicherte frühere Standardadresse wird beim Laden der
  Einstellungen automatisch umgestellt; eine selbst eingetragene andere Adresse bleibt.
- Doku: Installationsanleitung und Veröffentlichungsanleitung nennen `api.tagcheck.info`.

## Erweiterung 1.0.3, Backend 1.1.2, App 0.1.0 – 29.11.2026

- Neu: Android-App „TagCheck“ (Capacitor 8, Ordner `app/`, App-ID `info.tagcheck.app`). Nimmt Links
  über „Teilen → TagCheck“ aus der Kleinanzeigen-App oder per Eingabefeld an, lädt Anzeige, Suche,
  Verkäuferliste und Fotos über die native HTTP-Schnittstelle direkt vom Handy (ohne Cookies) und
  zeigt dasselbe Panel wie die Erweiterung. Einstellungen: Sprache, Preisvergleich automatisch,
  Anonyme Hashes teilen, Zwischenspeicher leeren, Datenschutz- und Unterstützen-Link. Anleitung:
  `docs/APP.md`.
- Gemeinsamer Kern `core/`: Parser, Selektoren, Regeln, Hashes, Suche/Preisvergleich,
  Verkäuferliste, Server-Client mit Sperren und Zwischenspeichern (`dienst.js`, vorher in
  `background.js`), Ablauf der Prüfung (`ablauf.js`) und Darstellung des Panels (`ansicht.js`,
  beide vorher in `content.js`), `panel.css` und die Texte (`_locales`). `node build.mjs` kopiert
  den Kern nach `extension/` und `app/www/`; die Erweiterung verhält sich unverändert.
- Build: In die Store-ZIPs kommen nur noch Dateien, die es in `extension/` gibt (alte Reste in
  `dist/` bleiben liegen, werden aber nicht mehr eingepackt).
- Backend: `config.example.php` nennt die Kennung der App (`android-app://info.tagcheck.app`);
  sonst unverändert.
- Datenschutzerklärung (DE/EN): Abschnitt „Android-App“.

## Backend 1.1.1 (Webseite) – 29.11.2026

- Link-Vorschau: eigenes Vorschaubild `website/assets/og.png` in 1200 × 630, Größenangaben und
  Bildbeschreibung in beiden Sprachversionen angepasst.

## Backend 1.1.0 (Webseite) – 29.11.2026

- Landingpage für https://tagcheck.info in `website/` (Deutsch, Englisch unter `/en/`): statisches
  HTML/CSS ohne JavaScript, Cookies, Tracking oder externe Ressourcen; Favicon und Open-Graph-Vorschau
  (Werbekachel). Store-Links noch Platzhalter, markiert mit `STORE-LINK`.
- Impressum `website/impressum.html` (DE/EN). Name, Anschrift und E-Mail stehen nur noch in
  `docs/anbieter.json`; `node build.mjs` schreibt sie in Impressum und Datenschutzerklärung.
- Datenschutzerklärung: Abschnitt zur Webseite tagcheck.info.
- Erweiterung unverändert (1.0.2).

## Erweiterung 1.0.2, Backend 1.0.2 – 29.11.2026

- Eigene Domain: Die Store-Fassung nutzt den Server `https://api.tagcheck.info` (gleiche
  Installation wie `check.qrwa.de`, das für die Entwicklerfassung erreichbar bleibt).
- Datenschutzerklärung unter `https://tagcheck.info/datenschutz.html` (Popup, Einstellungen,
  Store-Texte); `node build.mjs` schreibt sie zusätzlich nach `website/` (Dokumentstamm von
  tagcheck.info). Kontakt überall `info@tagcheck.info`.

## Erweiterung 1.0.1, Backend 1.0.1 – 29.11.2026

- Sicherheitsaudit vor der Veröffentlichung, Ergebnis in `docs/SICHERHEIT.md`.
- Panel: Links nur noch auf www.kleinanzeigen.de und die drei Bildersuchen, Bilder nur von
  img.kleinanzeigen.de und aus der Erweiterung; on*-Attribute werden nie gesetzt.
- Server-Antworten werden je Aktion auf Felder, Typen und Längen geprüft; Fehlertexte höchstens
  200 Zeichen.
- Background nimmt Nachrichten nur von Kleinanzeigen-Seiten und eigenen Seiten an.
- Manifest mit ausdrücklicher Content-Security-Policy.
- Backend: Kopfzeilen Content-Security-Policy und Referrer-Policy, X-Powered-By entfernt.

## Erweiterung 1.0.0, Backend 1.0.0 – 29.11.2026

- Vorbereitung der Veröffentlichung (nicht gelistet) im Chrome Web Store und bei addons.mozilla.org.
- `build.mjs` erzeugt Store-Fassungen mit fest eingebauter Server-Adresse und die ZIPs
  `dist/tagcheck-chrome.zip` und `dist/tagcheck-firefox.zip`.
- Firefox: `data_collection_permissions` (websiteContent, browsingActivity), Mindestversion 140.
- Einstellungen: Entwickleroptionen (Server, Verbindungstest, Zwischenspeicher, Kennung) unter
  „Erweitert“; Link zur Datenschutzerklärung in Einstellungen und Popup.
- Datenschutzerklärung aktualisiert (automatischer Preisvergleich, Marktpreis, Rechtsgrundlage,
  Verantwortlicher) und als Webseite `backend/public/datenschutz.html` (Deutsch/Englisch).
- Neu: `docs/STORE.md` (Store-Texte), `docs/VEROEFFENTLICHEN.md` (Anleitung), Screenshots in `docs/store/`.
- Englische Kurzbeschreibung auf höchstens 132 Zeichen gekürzt (Chrome Web Store).

### Für Nutzer

- Erste veröffentlichte Version der Browser-Erweiterung: Sie prüft jede geöffnete Anzeige auf typische Betrugsmerkmale und zeigt eine Ampel mit den Gründen.
- Preisvergleich mit ähnlichen Anzeigen, Abgleich der Fotos und Texte mit anderen Anzeigen und Buttons für die Rückwärts-Bildersuche.

### For users

- First published version of the browser extension: it checks every listing you open for typical signs of fraud and shows a traffic light with the reasons.
- Price check against similar listings, comparison of photos and texts with other listings, and buttons for reverse image search.

## Erweiterung 0.27.1 – 29.11.2026

- Satz-Fingerabdrücke ohne Produktangaben: Wörter des eigenen Titels fallen vor dem Hashen weg
  (danach mindestens 8 Wörter), Steckbrief-Zeilen „Bezeichnung: Wert“ und Aufzählungspunkte unter
  12 Wörtern werden nicht gehasht. Behebt −25 bei „The Legend of Zelda: Tears of the Kingdom“.
  Alte Hashes dieser Art werden nicht mehr gesendet.

## Erweiterung 0.27.0, Backend 0.10.0 – 29.11.2026

- Preisalarm ab −20 zählt wieder als starkes Signal für den Kombi-Deckel (Fall A und Testfall B
  wieder rot).
- Marktpreis-Austausch abgesichert: Der Server liefert einen Marktpreis erst aus, wenn mindestens
  2 verschiedene Nutzer (IP-Hash) Mediane gemeldet haben, die höchstens 15 % auseinanderliegen,
  und dann deren Mittelwert. Neue Tabelle `market_reports`; **schema.sql neu importieren**.
  `market_prices` wird nicht mehr genutzt.

## Erweiterung 0.26.0, Backend 0.9.0 – 29.11.2026

- Preisstufen verschärft: gebraucht < 70 % −10, < 60 % −20, < 45 % −35, < 30 % −50; Neuware
  < 85 % −10, < 75 % −20, < 60 % −35, < 45 % −50. Starkes Signal erst ab −35, ab −50 Deckel 35
  („Preis extrem weit unter Marktwert“). Kein Preisalarm bei Defekt/Bastler/„für Teile“.
- Preisvergleich bei jeder Anzeige automatisch: Suchergebnisse je Anfrage 24 h lokal, Marktpreis
  anderer Nutzer vom Server (24 h); Verkäuferliste weiter nur bei Warnsignal. Einstellung heißt
  jetzt „Preisvergleich automatisch durchführen“.
- Suchanfrage ohne Zubehörwörter bei Geräten; Speichergröße filtert nur, wenn danach ≥ 5 Preise bleiben.
- Panel: „Ähnliche Anzeigen“ und „Weitere Anzeigen“ zugeklappt mit Kurzzeile, Klappzustand gemerkt.
- Backend: Tabelle `market_prices` und Aktion `market`; **schema.sql neu importieren**.

## Erweiterung 0.25.0, Backend 0.8.0 – 28.11.2026

- Satz-Fingerabdrücke: Jeder längere Satz der Beschreibung (ab 8 Wörtern, ohne Floskeln) wird
  gehasht und mit der Datenbank abgeglichen. Derselbe Satz bei einem anderen Verkäufer: −15
  („Textbaustein identisch …“, mit dem Satz im Panel), ab 2 Sätzen −25 (starkes Signal). Sätze
  bei mehr als 10 Verkäufern gelten als Floskel. Die Textauszüge aus Suche und Verkäuferliste
  werden mit gespeichert.
- Backend: neue Tabelle `ad_sentences` und Aktion `sentences`; **schema.sql neu importieren**.
  Der Cronjob löscht Satz-Hashes nach 365 Tagen.
- Neue Regel „Abhol-Versand-Muster“ (−10): Abholung, aber Adresse erst im Chat, und Versand als
  Alternative; dazu Zeitdruck (−5). Löst Suche und Verkäuferliste aus.

## Erweiterung 0.24.0 – 28.11.2026

- Neue Entlastungen: Anzeige seit über 30 Tagen online (+10), Preis gesenkt (+5), ab 5 eigenen
  Fotos (+5). Der Parser liest dafür Einstelldatum und früheren Preis.
- Bei „Nur Abholung“, Konto älter als 1 Jahr und mindestens 2 Abzeichen ist ein Preisalarm nur
  noch ein Hinweis ohne Punkte („Günstig, aber nur Abholung – du siehst die Ware vor dem Bezahlen“).
- Fehlerbehebung: Im älteren Seitenlayout wurde „Nur Abholung“ nicht erkannt, wenn der Preis
  gesenkt war (der alte Preis steht dort zwischen Preis und Versandangabe).

## Erweiterung 0.23.2 – 28.11.2026

- Preisvergleich: Marke ist nicht mehr Pflicht („iPhone 18 Pro Max“ ohne „Apple“ zählt),
  „256 GB“ gilt wie „256GB“, Farben spielen keine Rolle (auch nicht in der Suchanfrage). Eine
  andere Speichergröße passt nicht, ein Angebot ohne Speicherangabe schon. iPhone-Anzeige live:
  18 statt 1 Vergleichsangebot, jetzt 35 (rot).

## Erweiterung 0.23.1 – 28.11.2026

- Kombi-Deckel „Konto jünger als 30 Tage ohne Abzeichen + Preisalarm“ greift erst ab der
  −20-Stufe; bei einem kleinen Preisalarm (−10) bleibt es beim Deckel 60 (gelb).

## Erweiterung 0.23.0 – 28.11.2026

- Strengere Preisstufen für Neuware (neu, versiegelt, OVP, originalverpackt, ungeöffnet): unter
  85 % −10, unter 75 % −20, unter 60 % −30; Gebrauchtware wie bisher.
- Kombi-Deckel 35 auch bei Konto jünger als 30 Tage ohne Abzeichen und Preisalarm jeder Stufe.
- Suchanfrage: Modellzusätze wie Max, Plus, Ultra, Mini, Pro fallen nicht mehr weg.

## Erweiterung 0.22.0 – 28.11.2026

- Gerätetyp aus dem Titel (Konsolen, Handys, Tablets, Notebooks, PCs, Grafikkarten): Steht ein
  Gerät in einer untypischen Kategorie (Konsole in „Videospiele“ oder „Weitere Elektronik“), sucht
  TagCheck in der passenden Kategorie. Modellbuchstaben wie „Series X“ bleiben in der Suche.
- Bei Geräten zählen Angebote mit Zubehör oder Spielen (Controller, Aufsteller, Hülle …) nicht als
  Vergleich, außer der eigene Titel nennt dasselbe Zubehör.
- Konto jünger als 30 Tage ohne Abzeichen bei Preis über 150 €: Score höchstens 60.
- Neue Regel „Neues Konto mit mehreren teuren Geräten“ (−15, starkes Signal).
- „ich“ gilt als allgemeiner Verkäufername.
- Fehlerbehebung: Im älteren Seitenlayout las der Parser den Anfangsbuchstaben des Avatars („I“)
  statt des Verkäufernamens; das verfälschte Namensregeln und den Verkäufer-Hash.

## Erweiterung 0.21.0 – 28.11.2026

- „Ähnliche Anzeigen“ zeigt die für den Preisvergleich genutzten Vergleichsangebote: die 3
  nächsten am Median, der Rest einklappbar; Angebote aus der Datenbank mit „aus Datenbank“.
- „Keine Anzeige mit gleichem Foto …“ erscheint nur noch, wenn es auch keine Vergleichsangebote gibt.

## Erweiterung 0.20.0, Backend 0.7.0 – 28.11.2026

- Variante aus der Beschreibung („Zelda Edition“, „Digital Edition“, „Pro“, „256 GB“) wird
  erkannt, nicht bei Verneinung oder Bezug („keine Limited Edition“, „passt zur Pro-Version“).
  Sie kommt in die Suchanfrage, und der Preisvergleich nimmt nur Anzeigen mit dieser Variante.
  Panel: „Variante aus Beschreibung erkannt: …“.
- Backend: Titelwort-Hashes (neue Tabelle `ad_words`, **schema.sql neu importieren**) und
  Vergleichspreise von Anzeigen mit derselben Variante im Titel (`variantPrices`); die
  Erweiterung zählt sie zu den Suchpreisen dazu.
- Datenbank-Ergebnisse gelten nur für dieselbe Version der Erweiterung.

## Erweiterung 0.19.1 – 28.11.2026

- Kategorie-Nummer auch im älteren Seitenlayout ohne JSON-Daten (aus Breadcrumb bzw. Adresse);
  vorher lief die Suche dort ohne Kategorie und fand Spiele statt Konsolen.
- Gespeicherte Suchergebnisse gelten nur für dieselbe Version; nach einem Update wird neu gesucht.
- Tausch-, Such-, Zubehör- und Defekt-Anzeigen erscheinen nicht mehr als „ähnlicher Titel“.

## Erweiterung 0.19.0, Backend 0.6.0 – 28.11.2026

- Preisvergleich über gleiches Foto: Anzeigen mit gleichem Foto-Hash aus Datenbank und Suche
  bilden eine eigene Vergleichsgruppe; ab 3 Preisen hat ihr Median Vorrang. Das Panel nennt die
  Basis („Median … aus … Anzeigen mit gleichem Foto“).
- Backend: Foto-Treffer enthalten den gespeicherten Preis (`priceCents`).
- Tausch- und Suchanzeigen sowie fremde Editionen/Bundles fallen aus dem Titel-Preisvergleich.
- Kombi-Deckel auch bei jungem Konto ohne Abzeichen + nur Herstellerfoto + Preisalarm.

## Erweiterung 0.18.0 – 28.11.2026

- Ähnlichkeitssuche nur noch in der Kategorie der Anzeige (Konsolen statt Spiele).
- Plausibilität: Ist die Anzeige mehr als 3-mal so teuer wie der Such-Median (ohne Kategorie auch
  unter einem Drittel), wird der Vergleich nicht gewertet („Vergleich unsicher – andere Produkte
  gefunden“).
- Neue Regel −10 „Nur ein Herstellerfoto bei einem Artikel über 300 €“: einziges Foto mit
  einfarbigem Rand.
- Junges Konto (unter 3 Monaten) ohne Abzeichen bei Preis über 300 € zählt als starkes Signal für
  den Kombi-Deckel.

## Erweiterung 0.17.0 – 28.11.2026

- Preisalarm gestaffelt: unter 70 % des Medians −10, unter 60 % −20, unter 45 % −30. Als starkes
  Signal für den Kombi-Deckel und das gehackte Konto zählt er erst ab −20.
- Zubehör aus Titel und Beschreibung (Pro Controller, Tasche, Spiele, Amiibo …): Liegt ein solches
  Angebot unter dem Median, eine Stufe härter, Text „trotz zusätzlichem Zubehör“.
- „Freunde und Familie“ streicht alle Boni (Etabliert, Gewerbe, Abholung/„Sicher bezahlen“).
- „Gehacktes Konto über neue Anzeigen“ zählt auch zusammen mit „Freunde und Familie“.

## Erweiterung 0.16.0 – 28.11.2026

- Kombi-Deckel: Zwei oder mehr starke Signale (Preisalarm, gehacktes Konto, fremdes Foto,
  „Freunde und Familie“) begrenzen den Vertrauens-Score auf 35 (rot).
- „Allgemeiner Verkäufername“ ohne Initialen: Namen wie „S.N“ zählen nicht mehr.
- „Gehacktes Konto über neue Anzeigen“ nur noch zusammen mit Preisalarm oder allgemeinem
  Verkäufernamen.
- Preisvergleich: Spiele und Zubehör „für“ eine Plattform („Zelda für Switch 2“) zählen nicht
  als Konsolenangebot – und umgekehrt.

## Erweiterung 0.15.0 – 28.11.2026

- Preisvergleich: Als vergleichbar zählen alle Suchergebnisse anderer Verkäufer, deren Titel alle
  Kernwörter der Suchanfrage enthält; andere Varianten (Pro, Max, OLED …) und Modellnummern
  („Switch“ statt „Switch 2“) bleiben draußen.
- Bundles („Konsole + Spiel“): Suche und Preisvergleich mit dem Hauptartikel, Hinweis
  „trotz Zubehör/Spiel“.
- Mögliches gehacktes Konto auch, wenn bei einem über 2 Jahre alten Konto alle 2 bis 5 aktiven
  Anzeigen aus den letzten 3 Tagen stammen.
- Neue Regel „Allgemeiner Verkäufername“ (−5, Warnsignal), zusammen mit Preisalarm oder gehacktem
  Konto zusätzlich −10.
- Bei einem Preisalarm entfallen die Boni für Abholung mit „Sicher bezahlen“ und für etablierte
  Verkäufer.

## Erweiterung 0.14.0, Backend 0.5.0 – 28.11.2026

- Vorschaubilder der weiteren Anzeigen eines Verkäufers in einer Sammelabfrage
  (`checkImages`, höchstens 50 Hashes, speichert nichts) mit der Datenbank abgleichen.
- Treffer bei fremden Verkäufern im Abschnitt „Weitere Anzeigen“, gewertet wie beim Hauptfoto.

## Erweiterung 0.13.0 – 28.11.2026

- „Weitere Anzeigen des Verkäufers prüfen“ mit den Regeln „Plötzlich viele neue Anzeigen“ und
  „Privatnutzer mit teuren Neuwaren“.
