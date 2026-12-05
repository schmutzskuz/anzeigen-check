/**
 * Gemeinsame Bausteine für die HTML-Ansichten von tools/meldungen.mjs und tools/tester.mjs:
 * Escaping, eigenständige Seite (ohne externe Abhängigkeiten) und Öffnen im Standardbrowser.
 *
 * Alle Inhalte aus Meldungen stammen von Fremden. Sie kommen nur über esc() ins HTML; das Skript
 * der Seite ist fest und enthält keine Daten, und eine Content-Security-Policy sperrt alles Fremde
 * (keine Bilder, keine Verbindungen, keine Formulare).
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/** Text für HTML-Inhalt und Attribute. */
export function esc(wert) {
  return String(wert ?? '').replace(/[&<>"']/g, (z) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[z]);
}

/** Wert als Einzelargument für PowerShell (einfache Anführungszeichen, ' wird verdoppelt). */
export const psText = (text) => `'${String(text ?? '').replace(/[\r\n]+/g, ' ').replace(/'/g, "''")}'`;

// Stil wie die Webseite: hell, abgerundete Karten, Systemschrift, Akzent #1E2B3C
export const STIL = `
:root { --akzent:#1E2B3C; --grau:#667085; --rand:#e4e7ec; --flaeche:#f6f7f9; --gruen:#1a7f4b; --gelb:#a15c07; --rot:#b42318; }
* { box-sizing:border-box; }
body { margin:0; padding:24px 16px 64px; background:var(--flaeche); color:var(--akzent); font:13px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif; font-variant-numeric:tabular-nums; }
main { max-width:860px; margin:0 auto; }
h1 { font-size:20px; margin:0 0 4px; }
.klein { color:var(--grau); font-size:12px; }
.zaehler { display:flex; flex-wrap:wrap; gap:12px; margin:16px 0; }
.zahl { background:#fff; border-radius:12px; padding:12px 16px; box-shadow:0 4px 20px rgba(0,0,0,.08); min-width:96px; }
.zahl b { display:block; font-size:24px; }
.filter { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:12px 0; }
.filter .gruppe { display:flex; gap:6px; align-items:center; margin-right:12px; }
button, input[type=search], input[type=text] { font:inherit; }
button { border:1px solid var(--rand); background:#fff; color:var(--akzent); border-radius:8px; padding:6px 12px; cursor:pointer; }
button:hover { border-color:var(--akzent); }
button.an { background:var(--akzent); color:#fff; border-color:var(--akzent); }
input[type=search], input[type=text] { border:1px solid var(--rand); border-radius:8px; padding:6px 10px; background:#fff; color:var(--akzent); }
input[type=search] { min-width:220px; }
.karte { background:#fff; border-radius:12px; padding:16px; margin:12px 0; box-shadow:0 4px 20px rgba(0,0,0,.08); }
.karte[hidden] { display:none; }
.kopf { display:flex; flex-wrap:wrap; gap:8px 12px; align-items:baseline; }
.nr { font-weight:700; font-size:15px; }
.art { color:var(--grau); }
.ampel { margin-left:auto; font-weight:700; font-size:15px; }
.gruen { color:var(--gruen); } .gelb { color:var(--gelb); } .rot { color:var(--rot); }
.titel { margin:8px 0 4px; font-size:14px; }
a { color:var(--akzent); }
.kommentar { margin:10px 0; padding:8px 12px; background:var(--flaeche); border-radius:8px; white-space:pre-wrap; overflow-wrap:anywhere; }
.abschnitt { margin:12px 0 4px; color:var(--grau); font-size:11px; text-transform:uppercase; letter-spacing:.04em; }
ul.liste { list-style:none; margin:0; padding:0; }
ul.liste li { display:flex; gap:12px; padding:2px 0; }
ul.liste .p { margin-left:auto; color:var(--grau); }
.warn { color:var(--rot); }
details { margin:8px 0; }
summary { cursor:pointer; color:var(--grau); }
pre { white-space:pre-wrap; overflow-wrap:anywhere; background:var(--flaeche); border-radius:8px; padding:8px 12px; margin:6px 0; font:12px/1.5 ui-monospace,Consolas,monospace; }
.aktionen { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-top:12px; }
.aktionen input[type=text] { flex:1; min-width:180px; }
.kopiert { color:var(--gruen); font-size:12px; }
table { border-collapse:collapse; width:100%; background:#fff; border-radius:12px; overflow:hidden; box-shadow:0 4px 20px rgba(0,0,0,.08); }
th, td { text-align:left; padding:8px 12px; border-bottom:1px solid var(--rand); }
th { color:var(--grau); font-weight:600; font-size:11px; text-transform:uppercase; letter-spacing:.04em; }
tr:last-child td { border-bottom:0; }
`;

/** Skript für das Kopieren in die Zwischenablage (fest, ohne Daten). */
export const KOPIER_SKRIPT = `
function kopiere(text, meldung) {
  var fertig = function () { if (meldung) { meldung.textContent = 'In die Zwischenablage kopiert'; setTimeout(function () { meldung.textContent = ''; }, 2500); } };
  var notfall = function () {
    var feld = document.createElement('textarea'); feld.value = text; document.body.appendChild(feld); feld.select();
    try { document.execCommand('copy'); fertig(); } catch (e) { if (meldung) meldung.textContent = 'Kopieren nicht möglich'; }
    feld.remove();
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(fertig, notfall); else notfall();
}`;

/** Vollständige, eigenständige Seite. kopf/inhalt sind schon escapter HTML-Text, skript ist fest. */
export function seite({ titel, inhalt, skript = '' }) {
  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<meta name="robots" content="noindex">
<title>${esc(titel)}</title>
<style>${STIL}</style>
</head>
<body>
<main>
${inhalt}
</main>
<script>${KOPIER_SKRIPT}
${skript}</script>
</body>
</html>
`;
}

export function schreibeDatei(datei, html) {
  mkdirSync(dirname(datei), { recursive: true });
  writeFileSync(datei, html);
  return datei;
}

/** Öffnet eine Datei im Standardbrowser (Windows, macOS, Linux). Gibt die Prozessbeschreibung zurück. */
export function oeffne(datei, starte = spawn) {
  const [befehl, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', `"${datei}"`]]
    : process.platform === 'darwin' ? ['open', [datei]] : ['xdg-open', [datei]];
  const kind = starte(befehl, args, { detached: true, stdio: 'ignore', windowsVerbatimArguments: process.platform === 'win32' });
  kind.on?.('error', () => {});
  kind.unref?.();
  return { befehl, args };
}
