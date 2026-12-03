/**
 * Tester-Anmeldungen für den geschlossenen Play-Store-Test (Formular auf tagcheck.info/app.html).
 *
 *   node tools/tester.mjs                 listet alle Adressen und gibt sie kommagetrennt aus
 *                                         (zum Einfügen in die Tester-Liste der Play Console)
 *   node tools/tester.mjs --komma         nur die kommagetrennte Liste, sonst nichts
 *   node tools/tester.mjs --json          Rohdaten als JSON
 *   node tools/tester.mjs --loeschen-alle löscht alle Adressen auf dem Server (nach dem Test)
 *
 * Zugang wie tools/meldungen.mjs: Server und Schlüssel (feedback_key aus backend/config.php) aus
 * TAGCHECK_SERVER und TAGCHECK_MELDUNGEN_KEY oder aus tools/meldungen.local.json.
 * Die Adressen gehören nicht ins Repo und nicht in Commits, Doku oder Tests.
 */
import { pathToFileURL } from 'node:url';
import { zugang } from './meldungen.mjs';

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

async function hauptprogramm(liste) {
  const bekannt = new Set(['--komma', '--json', '--loeschen-alle']);
  const unbekannt = liste.filter((a) => !bekannt.has(a));
  if (unbekannt.length) throw new Abbruch(`Unbekannte Angabe: ${unbekannt.join(' ')}`);
  if (liste.includes('--loeschen-alle') && liste.length > 1) throw new Abbruch('--loeschen-alle steht allein.');
  const verbindung = zugang();

  if (liste.includes('--loeschen-alle')) {
    const vorher = (await ladeTester(verbindung)).length;
    const geloescht = await loescheAlleTester(verbindung);
    console.log(`${geloescht} Tester-Adressen gelöscht (vorher ${vorher}).`);
    console.log('Nicht vergessen: auch die Tester-Liste in der Play Console leeren bzw. den Test beenden.');
    return;
  }
  const tester = await ladeTester(verbindung);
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
