/**
 * Tester-Anmeldungen für den geschlossenen Play-Store-Test (Formular auf tagcheck.info/app.html).
 *
 *   node tools/tester.mjs                 listet alle Adressen und gibt sie kommagetrennt aus
 *                                         (zum Einfügen in die Tester-Liste der Play Console)
 *   node tools/tester.mjs --komma         nur die kommagetrennte Liste, sonst nichts
 *   node tools/tester.mjs --html          einfache Liste im Browser (Nummer, Adresse, Datum) mit Knopf „Alle kopieren
 *                                         (kommagetrennt)“ für die Play Console: schreibt tools/tester-ansicht.html
 *                                         (gitignored, enthält Adressen) und öffnet sie; --nicht-oeffnen schreibt nur
 *   node tools/tester.mjs --json          Rohdaten als JSON
 *   node tools/tester.mjs --loeschen 3,4  löscht nur die Einträge mit diesen Nummern (Spalte vorn in der
 *                                         Liste; höchstens 100) und zeigt danach die verbleibende Liste
 *   node tools/tester.mjs --loeschen-alle löscht alle Adressen auf dem Server (nach dem Test)
 *
 * Zugang wie tools/meldungen.mjs: Server und Schlüssel (feedback_key aus backend/config.php) aus
 * TAGCHECK_SERVER und TAGCHECK_MELDUNGEN_KEY oder aus tools/meldungen.local.json.
 * Die Adressen gehören nicht ins Repo und nicht in Commits, Doku oder Tests.
 */
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { esc, oeffne, schreibeDatei, seite } from './ansicht.mjs';
import { zugang } from './meldungen.mjs';

const WURZEL = dirname(dirname(fileURLToPath(import.meta.url)));
export const HTML_DATEI = join(WURZEL, 'tools', 'tester-ansicht.html');

class Abbruch extends Error {}

const kopf = (schluessel) => ({ 'X-TagCheck-Schluessel': schluessel, Accept: 'application/json' });

async function antwortVon(anfrage) {
  let antwort;
  try {
    antwort = await anfrage;
  } catch (fehler) {
    throw new Abbruch(`Server nicht erreichbar: ${fehler.message}`);
  }
  const json = await antwort.json().catch(() => null);
  if (!antwort.ok || json?.ok !== true) {
    throw new Abbruch(`Anfrage fehlgeschlagen (HTTP ${antwort.status}): ${String(json?.error ?? '').slice(0, 200)}`);
  }
  return json.data;
}

/** @returns {Promise<{id:number, email:string, lang:string, createdAt:string}[]>} */
export async function ladeTester({ server, schluessel }, holen = fetch) {
  const daten = await antwortVon(holen(`${server}/api.php?action=testerListe`, { headers: kopf(schluessel) }));
  if (!Array.isArray(daten?.tester)) throw new Abbruch('Unerwartete Antwort des Servers.');
  return daten.tester;
}

/** @returns {Promise<number>} Zahl der gelöschten Adressen */
export async function loescheAlleTester({ server, schluessel }, holen = fetch) {
  const daten = await antwortVon(holen(`${server}/api.php?action=testerLoeschen`, {
    method: 'POST',
    headers: { ...kopf(schluessel), 'Content-Type': 'application/json' },
    body: JSON.stringify({ alle: true }),
  }));
  if (!Number.isInteger(daten?.geloescht)) throw new Abbruch('Unerwartete Antwort des Servers.');
  return daten.geloescht;
}

/**
 * Wandelt "3,4" in [3, 4] um: nur ganze Zahlen ab 1, höchstens 100, ohne Doppelte.
 * @returns {number[]}
 */
export function leseIds(text) {
  const teile = String(text ?? '').split(',').map((t) => t.trim());
  if (!teile.length || teile.some((t) => !/^[1-9]\d{0,15}$/.test(t))) {
    throw new Abbruch('--loeschen erwartet Nummern wie 3,4 (ganze Zahlen ab 1, kommagetrennt).');
  }
  const ids = [...new Set(teile.map(Number))];
  if (ids.length > 100) throw new Abbruch('--loeschen: höchstens 100 Nummern auf einmal.');
  return ids;
}

/** @returns {Promise<number>} Zahl der gelöschten Adressen (unbekannte Nummern zählen nicht) */
export async function loescheTester(ids, { server, schluessel }, holen = fetch) {
  const daten = await antwortVon(holen(`${server}/api.php?action=testerLoeschen`, {
    method: 'POST',
    headers: { ...kopf(schluessel), 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids }),
  }));
  if (!Number.isInteger(daten?.geloescht)) throw new Abbruch('Unerwartete Antwort des Servers.');
  return daten.geloescht;
}

/** Adressen kommagetrennt, wie sie die Play Console beim Einfügen annimmt. */
export const kommaListe = (tester) => tester.map((t) => t.email).join(',');

/** Übersicht als Text: Zahl, eine Zeile je Adresse, darunter die kommagetrennte Liste. */
export function uebersicht(tester) {
  if (!tester.length) return '0 Tester angemeldet.';
  const zeilen = [`${tester.length} Tester angemeldet:`, ''];
  for (const t of tester) {
    zeilen.push(`  ${String(t.id).padStart(4)}  ${String(t.createdAt).slice(0, 16).replace('T', ' ')}  ${t.lang}  ${t.email}`);
  }
  zeilen.push('', 'Kommagetrennt (für die Play Console):', kommaListe(tester));
  return zeilen.join('\n');
}

const TESTER_SKRIPT = `
document.getElementById('alle').addEventListener('click', function () {
  kopiere(document.getElementById('alle').dataset.liste, document.getElementById('meldung'));
});`;

/** Eigenständige HTML-Seite: Liste (Nummer, Adresse, Datum) und Knopf zum Kopieren aller Adressen. */
export function htmlAnsicht(tester, erzeugt = new Date()) {
  const zeilen = tester.map((t) => `<tr><td>${esc(t.id)}</td><td>${esc(t.email)}</td><td>${esc(String(t.createdAt ?? '').slice(0, 16).replace('T', ' '))}</td><td>${esc(t.lang)}</td></tr>`).join('');
  const inhalt = [
    '<h1>TagCheck – Tester für den Play-Store-Test</h1>',
    `<div class="klein">Erstellt am ${esc(erzeugt.toISOString().slice(0, 16).replace('T', ' '))} UTC · enthält E-Mail-Adressen, nicht weitergeben · die Seite schreibt nichts auf den Server</div>`,
    `<div class="zaehler"><div class="zahl"><b>${esc(tester.length)}</b>Tester angemeldet</div></div>`,
    `<div class="aktionen"><button type="button" class="an" id="alle" data-liste="${esc(kommaListe(tester))}"${tester.length ? '' : ' disabled'}>Alle kopieren (kommagetrennt)</button><span class="kopiert" id="meldung" aria-live="polite"></span></div>`,
    tester.length ? `<p></p><table><thead><tr><th>Nr.</th><th>Adresse</th><th>Angemeldet</th><th>Sprache</th></tr></thead><tbody>
${zeilen}
</tbody></table>` : '<p class="klein">Noch keine Anmeldungen.</p>',
  ].join('');
  return seite({ titel: 'TagCheck – Tester', inhalt, skript: TESTER_SKRIPT });
}

async function hauptprogramm(liste) {
  const nummer = liste.indexOf('--loeschen');
  // Die Nummern direkt hinter --loeschen gehören dazu und sind keine unbekannte Angabe
  const rest = liste.filter((a, i) => !(nummer >= 0 && i === nummer + 1));
  const bekannt = new Set(['--komma', '--json', '--html', '--nicht-oeffnen', '--loeschen-alle', '--loeschen']);
  const unbekannt = rest.filter((a) => !bekannt.has(a));
  if (unbekannt.length) throw new Abbruch(`Unbekannte Angabe: ${unbekannt.join(' ')}`);
  if (liste.includes('--nicht-oeffnen') && !liste.includes('--html')) throw new Abbruch('--nicht-oeffnen nur zusammen mit --html.');
  if (liste.includes('--html') && liste.some((a) => !['--html', '--nicht-oeffnen'].includes(a))) throw new Abbruch('--html steht allein (optional mit --nicht-oeffnen).');
  if (liste.includes('--loeschen-alle') && liste.length > 1) throw new Abbruch('--loeschen-alle steht allein.');
  if (nummer >= 0 && liste.length > 2) throw new Abbruch('--loeschen steht allein, mit den Nummern dahinter (z. B. --loeschen 3,4).');
  const ids = nummer >= 0 ? leseIds(liste[nummer + 1]) : null;
  const verbindung = zugang();

  if (ids) {
    const geloescht = await loescheTester(ids, verbindung);
    console.log(`${geloescht} von ${ids.length} Einträgen gelöscht${geloescht < ids.length ? ' (die übrigen Nummern gab es nicht)' : ''}.`);
    console.log('');
    console.log(uebersicht(await ladeTester(verbindung)));
    return;
  }

  if (liste.includes('--loeschen-alle')) {
    const vorher = (await ladeTester(verbindung)).length;
    const geloescht = await loescheAlleTester(verbindung);
    console.log(`${geloescht} Tester-Adressen gelöscht (vorher ${vorher}).`);
    console.log('Nicht vergessen: auch die Tester-Liste in der Play Console leeren bzw. den Test beenden.');
    return;
  }
  const tester = await ladeTester(verbindung);
  if (liste.includes('--html')) {
    const datei = schreibeDatei(HTML_DATEI, htmlAnsicht(tester));
    console.log(`${tester.length} Tester → ${relative(WURZEL, datei)}`);
    if (!liste.includes('--nicht-oeffnen')) oeffne(datei);
    return;
  }
  if (liste.includes('--json')) console.log(JSON.stringify(tester, null, 2));
  else if (liste.includes('--komma')) console.log(kommaListe(tester));
  else console.log(uebersicht(tester));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Auch die Meldungen aus zugang() (fehlender Schlüssel …) sind verständlich genug für die Ausgabe
  hauptprogramm(process.argv.slice(2)).catch((fehler) => {
    console.error(`Abgebrochen: ${fehler.message}`);
    process.exit(1);
  });
}
