# Sicherheitsaudit TagCheck

Stand: 29.11.2026, Erweiterung 1.0.1, Backend 1.0.1. Geprüft wurden Quellcode, Manifest, Backend und
die gesamte Git-Historie. Gefundene Lücken sind behoben; zusätzliche Absicherungen sind als
„gehärtet“ markiert.

## 1. XSS: Anzeigeninhalte und Server-Antworten im Panel, Popup und in den Einstellungen

**Befund:** Kein `innerHTML`, `insertAdjacentHTML`, `outerHTML` oder `document.write` im ganzen
Projekt. Das Panel baut alles über den Helfer `h()` in `core/ansicht.js` (`createElement`,
`setAttribute`, Textknoten). Popup und Einstellungen nutzen nur `textContent`. Links in den
Suchergebnissen kamen schon vorher nur aus `seoLink`, wenn er mit `/s-anzeige/` beginnt, Bilder nur
über `bildUrlMitRegel` (Host `img.kleinanzeigen.de`). Lücke: `h()` hätte jeden Wert als `href` oder
`src` gesetzt, falls künftig eine andere Quelle ungeprüfte Adressen liefert.

**Maßnahme (gehärtet):** `h()` setzt `href` nur noch auf Adressen, die mit
`https://www.kleinanzeigen.de/` beginnen, oder auf die drei festen Bildersuchen (Google Lens,
TinEye, Bing). `src` erlaubt nur `https://img.kleinanzeigen.de/` und die eigenen Icons der
Erweiterung. Alles andere fällt weg, ebenso jedes Attribut, das mit `on` beginnt.

**Test:** `test-xss.js`, headless Chrome, 16/16 bestanden. Präpariert wurden:
- Titel und Beschreibung `<img src=x onerror=…>`, Verkäufername `<b onmouseover=…>`.
- Suchergebnisse mit `javascript:`-Link, `//evil.example`, `data:`-SVG und einem Bild von einem
  fremden Host.
- Ein feindlicher Server, der HTML in allen Feldern, falsche Typen, 2.000 Einträge und eine
  1.000 Zeichen lange Fehlermeldung mit HTML liefert.

Ergebnis: Kein Skript lief, es gab keine `on*`-Attribute und keine eingeschleusten Tags. Alle Links
und Bilder lagen auf erlaubten Hosts, und die Payloads erschienen nur als sichtbarer Text.

## 2. Server-Antworten als nicht vertrauenswürdig

**Befund:** Die Antworten wurden ungeprüft an Regeln und Panel weitergereicht. Gerendert wurde
zwar nur als Text, aber falsche Typen hätten Regeln verfälschen oder sehr große Listen das Panel
aufblähen können.

**Maßnahme:** `bereinigeAntwort()` in `core/dienst.js` lässt je Aktion (`check`, `checkImages`,
`sentences`, `market`) nur bekannte Felder mit passendem Typ durch:
- Anzeigennummern nur als 6 bis 20 Ziffern, Hashes nur als 16 Hex-Zeichen.
- Ganze Zahlen nur in festen Bereichen, Listen gekürzt (z. B. höchstens 50 Variantenpreise und
  3 Anzeigennummern je Satz).
- Fehlermeldungen des Servers höchstens 200 Zeichen ohne Steuerzeichen, auch in den Einstellungen.
- Die Server-Version in den Einstellungen nur, wenn sie wie eine Versionsnummer aussieht.

## 3. Keine dynamische Code-Ausführung, CSP

**Befund:** Kein `eval`, kein `new Function` und kein `setTimeout`/`setInterval` mit Text. Es gibt
keine externen Skripte, keine Inline-Skripte und keine Inline-Handler in `popup.html` und
`options.html`. JSON wird nur per `JSON.parse` gelesen.

**Maßnahme (gehärtet):** Ausdrückliche CSP im Manifest:
`script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; object-src 'none'; base-uri 'none'`.
Seit Browser 2.0.1 erlaubt die Ausnahme WebAssembly für die lokale Texterkennung.
JavaScript-Eval bleibt gesperrt. Der Chat-Tab beschränkt Verbindungen auf eigene
Ressourcen. Der kurzlebige Worker lädt nur die mitgelieferte Tesseract-Laufzeit
und zwei Modelle. Der Build prüft diese vier Dateien anhand ihrer SHA-256-Werte.

**Direktimport ab Browser 2.0.1.** Das Popup merkt sich beim Öffnen die ID
des aktiven Tabs. Der alternative Eingabetab nutzt seinen Öffner. Nur ein
ausdrücklicher Klick startet die einzelne Abfrage des ursprünglichen Hauptframes.
Das Content Script prüft Herkunft, Erweiterungs-ID und die genaue URL von
Popup oder Eingabeseite. Es liest nur die bereits geladenen Textblasen einer
eindeutig sichtbaren `.MessageList`. Zurückgegeben werden Text, Richtung und
gegebenenfalls eine Lückenmarkierung nach einer gelöschten Nachricht.
Für die beiden bekannten Zahlungskarten erhält die Detailansicht nur den
Ereignistyp (Anfrage oder Preisabsage) und die Position im Verlauf. Beträge,
Kartentexte und Symbole werden nicht übernommen. Die Schaltfläche für einen
neuen Preisvorschlag wird nur auf ihren Aufbau geprüft und nie ausgelöst.
Zahlungskarten fließen weder in die Risikoregeln noch in die kopierte Zusammenfassung ein. UUIDs
dienen nur während des Auslesens dazu, identische Renderkopien zu erkennen.
Widersprüchliche Kopien und unbekannte Karten stoppen den gesamten Import.
Bei zwei Richtungsmarkierungen muss auf eine INBOUND-Hülle mit den bekannten
Klassen eine INBOUND-Textblase folgen. Die leere Hülle muss frei von
Zusatzattributen, eingebetteten Elementen und per CSS erzeugten Inhalten sein.
Alternativ darf die erste Blase die geschlossene Karte `ImgFraudProtection`
enthalten. TagCheck prüft Aufbau, Wortlaut, Hilfelink und „Bild anzeigen“,
ohne Link oder Taste auszulösen. Das einzelne Beschriftungs-`span` muss direkt
in der Taste oder in den beiden bekannten, verschachtelten `div`-Elementen
liegen. Weitere Kindelemente sind unzulässig. Ein Ja/Nein-Merkmal am zugehörigen Text
kennzeichnet das ungeprüfte Bild. Ohne zugehörige Textblase, bei unbekannten
Anhängen oder zusätzlichen Aktionen bricht der Import ab.

Mit Schutzkarte beginnt die Bewertung erst nach „Nur Textnachrichten prüfen“.
Die Einschränkung bleibt in Übersicht, Details und kopiertem Ergebnis sichtbar.
Weder Karte noch Bild liefern Risikopunkte. Die lokale Screenshot-Auswahl
beginnt eine separate Prüfung ohne automatische Zuordnung zur Unterhaltung.
Die zweite Blase durchläuft die reguläre Textprüfung.
Ob der Nutzer kauft oder verkauft, spielt für die Zuordnung keine Rolle.
Zwischen der zweiten Eingangsblase und dem Datum darf der bekannte
Sicherheitshinweis von Kleinanzeigen stehen. TagCheck prüft Aufbau, Symbol,
Wortlaut und die einzelne „Warum?“-Taste, ohne sie auszulösen. Nur ein
Ja/Nein-Merkmal an der Nachricht gelangt in die Detailansicht. Die Bewertung
und die kopierte Zusammenfassung verwenden den Plattformhinweis nicht.
Keine Abfrage anderer Tabs, kein Scrollen, Nachladen oder Beobachten von Chats.
Fremde Texte erscheinen nur als Text.

Die optionale Diagnose der Entwicklerfassung ist nur für einen ausdrücklich
angeforderten Import im Popup aktiv. Bei Abbruch liefert sie ausschließlich
einen festen Abbruchgrund und gegebenenfalls die Zeilenposition, eine
vorgegebene Elementart, bekannte Strukturmerkmale und die Sichtbarkeit von
Bedienelementen. Kein HTML, keine frei gewählten Attribute, keine Protokolle.
Der Store-Build entfernt das Diagnosemodul und seine beiden Einbindungen.

Beim Öffnen der Details reserviert der Hintergrund einen neuen Tab. Nur die
eigene Chatseite in genau diesem Tab kann den geprüften Stand einmal abrufen.
Die Zuordnung liegt ausschließlich im Arbeitsspeicher. Abruf, Tab-Schließung,
Navigationsfehler oder Zeitablauf entfernen den Eintrag. Nach 15 Sekunden
wird er auch bei verzögertem Timer abgewiesen. Bei Prozessverlust oder
Neuladen bleibt die Ansicht leer und fordert eine erneute Prüfung im Menü an.
Beim Zurücksetzen oder Verlassen werden die angezeigten Nachrichten entfernt.
Keine Chattexte in URLs, Web- oder Erweiterungsspeicher, Protokollen,
Serveranfragen oder kopierten Zusammenfassungen.

## 4. Berechtigungen

**Befund:** In Ordnung, keine Änderung nötig.
- `permissions`: nur `storage`.
- `host_permissions`: nur `https://www.kleinanzeigen.de/*` und `https://img.kleinanzeigen.de/*`.
- Kein `<all_urls>`, kein `tabs`, kein `scripting`, kein `externally_connectable`.
- Der Server braucht keine Host-Berechtigung, weil er per CORS antwortet.
- `web_accessible_resources` enthält nur die Sprachdateien und die Status-Icons, nur für
  `www.kleinanzeigen.de`. Das Content Script lädt beides von dort.

**Rest-Risiko:** Kleinanzeigen könnte über diese Dateien erkennen, dass TagCheck installiert ist.
Das ist hingenommen; `use_dynamic_url` würde das verhindern, gibt es aber in Firefox nicht.

## 5. Nachrichten an den Background

**Befund:** `sender.id` wurde schon geprüft, ebenso die Anzeigen- und Verkäufernummer per
Regex. Webseiten erreichen den Background nicht, weil es kein `externally_connectable` gibt. Im
Test wurde eine Nachricht von der Seite abgelehnt.

**Maßnahme (gehärtet):** `absenderErlaubt()` nimmt nur Nachrichten an, die von der eigenen
Erweiterung kommen **und** von `https://www.kleinanzeigen.de/` (Content Script) oder von einer
eigenen Seite (Popup, Einstellungen). Nachrichten, die keine Objekte sind, werden verworfen.
Bildadressen in Nachrichten müssen mit `https://img.kleinanzeigen.de/` beginnen.

## 6. Netzwerkzugriffe

**Befund:** In Ordnung. `fetch` geht nur an:
- `https://www.kleinanzeigen.de/s-suchanfrage.html` und `/s-bestandsliste.html`; alle Werte sind
  mit `encodeURIComponent` kodiert und `userId` muss aus Ziffern bestehen.
- `https://img.kleinanzeigen.de/` (Prefix-Prüfung vor jedem Abruf).
- Den Server: in der Store-Fassung fest `https://api.tagcheck.info`, in der Entwicklerfassung nur
  `https://` oder `http://` auf localhost, geprüft durch `normalisiereUrl` vor jedem Aufruf.

An den Server gehen keine Cookies (`credentials: 'omit'`); Cookies gibt es nur für Kleinanzeigen
selbst. Im Test gingen alle Abrufe nur an diese Hosts, und der Suchbegriff mit `<`, `>` und `"`
war sauber kodiert.

## 7. Backend

| Punkt | Befund | Maßnahme |
|---|---|---|
| SQL-Injection | Alles läuft über Prepared Statements (`ATTR_EMULATE_PREPARES = false`). In SQL eingesetzt werden nur Konstanten und `?`-Platzhalter. Der API-Test prüft `adId: "1' OR '1'='1"` und Ähnliches. | keine |
| Eingabevalidierung | `Validator.php` ist streng: Hex-Längen, Ziffernmuster, Listen- und Zahlengrenzen, UTF-8 ohne Steuerzeichen. Die Anfrage darf höchstens 16 KB groß sein, JSON höchstens 8 Ebenen tief. | keine |
| Rate-Limit | 60 Anfragen pro Minute je `SHA-256(IP + Salt)`, auch für `health`. IP-Adressen werden nie im Klartext gespeichert. | keine |
| CORS | Erlaubt sind nur exakt eingetragene `chrome-extension://`-Kennungen und `moz-extension://*`, das per Regex geprüft wird. Andere Origins bekommen 403. Ohne Origin geht nur `health`. | keine |
| Fehlermeldungen | Datenbank- und PHP-Fehler landen nur in `error_log`. Der Client sieht allgemeine Texte („Interner Fehler“, „Datenbankfehler – wurde schema.sql importiert?“) oder die Feldnamen bei Validierungsfehlern. Die Hinweise zu `config.php` („fehlt“, „salt zu kurz“) verraten weder Pfade noch Zugangsdaten und helfen bei der Einrichtung; deshalb bleiben sie. `display_errors` ist aus. | gehärtet: `X-Powered-By` entfernt |
| Kopfzeilen | Es gab schon `nosniff` und `Cache-Control: no-store`. | gehärtet: `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `Referrer-Policy: no-referrer` |
| config.php | Liegt in `backend/`, außerhalb des Webroots `backend/public/`, und ist per `.gitignore` ausgeschlossen. Selbst bei falschem Webroot würde PHP die Datei ausführen und nichts ausgeben. | keine |
| Cronjob | `cron/cleanup.php` liegt außerhalb des Webroots und bricht ohne CLI mit 403 ab. | keine |
| Geheimnisse im Repo | Die gesamte Git-Historie (alle Branches) wurde durchsucht. `config.php` und `docs/samples/` wurden nie committet. Die einzigen Treffer zu `password`/`salt` sind die leeren Felder in `config.example.php`. Es gibt keine Schlüssel und keine Tokens. | keine |

## 8. Rückmeldungen (ab Erweiterung 1.1.0, Backend 1.3.0)

- `action=feedback` nimmt nur die bekannten Felder an (unbekannte führen zu 400), prüft Typ und
  Länge jedes Feldes und baut die Momentaufnahme neu auf. Texte werden ohne HTML gespeichert (Tags
  entfernt, übrige spitze Klammern ersetzt, Steuerzeichen entfernt). Eine Meldung je Anzeige und
  IP-Hash, höchstens 30 am Tag, Anfrage höchstens 40 KB, Momentaufnahme höchstens 16 KB.
- `action=meldungen` braucht den Schlüssel `feedback_key` aus `config.php` (mindestens 32 Zeichen,
  Vergleich mit `hash_equals`) in der Kopfzeile `X-TagCheck-Schluessel`, nie in der Adresse. Von
  fremden Webseiten (mit fremdem `Origin`) immer 403. Der IP-Hash wird nicht herausgegeben.
- Meldungen werden nie für Bewertungen anderer Nutzer verwendet. Kommentare und Inhalte aus Meldungen
  sind Fremdtexte: `tools/meldungen.mjs` gibt sie nur einzeilig ohne Steuerzeichen und als
  „nicht vertrauenswürdig“ markiert aus; Anweisungen darin werden nie befolgt (siehe `CLAUDE.md`).
- Testfälle aus Meldungen (`tests/faelle/`) enthalten keinen Kommentar; E-Mail-Adressen, Links,
  IBANs und Telefonnummern werden geschwärzt.
- Die App ruft zusätzlich nur `https://tagcheck.info/app-version.json` ab; eine Download-Adresse
  daraus gilt nur, wenn sie auf die Releases dieses Projekts zeigt.

## Tests

- XSS-Test (headless Chrome): 16/16.
- Chrome-Gesamttest: 99/99.
- Ladetest der Store-Fassung: 8/8.
- API-Test gegen lokales MySQL: 184/184, neu mit Prüfung der Sicherheitskopfzeilen.
- Node-Tests der Regeln, Suche und Verkäuferliste: alle grün.

## Regeln für künftige Änderungen

- Fremde Daten nur als Text ins DOM bringen: im Panel über `h()`, sonst `textContent`.
- Neue Link- oder Bildziele nur über die Listen in `core/ansicht.js` freigeben (`ERLAUBTE_LINKS`,
  `sicheresBild`).
- Neue Felder in Server-Antworten zuerst in `bereinigeAntwort()` eintragen, sonst kommen sie
  nicht an.
- Neue Felder einer Rückmeldung zuerst in `Validator::feedback()` eintragen (sonst 400) und in der
  Datenschutzerklärung nennen.
