/**
 * Rückmeldungen auswerten („Passt“ / „Falsch bewertet“ aus Erweiterung und App).
 *
 *   node tools/meldungen.mjs                       Übersicht der neuen (noch nicht ausgewerteten) Meldungen
 *   node tools/meldungen.mjs --ideen              nur allgemeines Feedback, ohne Online-Anzeigenprüfung
 *   node tools/meldungen.mjs --alle                alle Meldungen, auch erledigte und verworfene
 *   node tools/meldungen.mjs --status erledigt     nur Meldungen mit diesem Status (neu|erledigt|verworfen)
 *   node tools/meldungen.mjs --seit 2026-12-01     nur Meldungen ab diesem Tag
 *   node tools/meldungen.mjs --erledigt 3,4 [--notiz "Regel angepasst"]
 *   node tools/meldungen.mjs --verworfen 1,2 [--notiz "Test"]
 *   node tools/meldungen.mjs --neu 5               Status nach der Auswertung setzen (ohne --notiz bleibt
 *                                                  eine Notiz unverändert, --notiz "" löscht sie)
 *   node tools/meldungen.mjs --ohne-online         ohne Prüfung, ob die Anzeigen noch online sind
 *   node tools/meldungen.mjs --html                übersichtliche Ansicht im Browser: schreibt tools/meldungen-ansicht.html
 *                                                  (gitignored, enthält Nutzerdaten) und öffnet sie; zeigt alle Meldungen,
 *                                                  gefiltert wird auf der Seite (--nicht-oeffnen: nur schreiben)
 *   node tools/meldungen.mjs --json                Rohdaten als JSON ausgeben
 *   node tools/meldungen.mjs --testfall 12         aus Meldung 12 einen Testfall in tests/faelle/ anlegen
 *   node tools/meldungen.mjs --datei meldungen.json   gespeicherte Antwort statt Abruf vom Server
 *
 * Zugang: Server und Schlüssel (feedback_key aus backend/config.php) aus den Umgebungsvariablen
 * TAGCHECK_SERVER und TAGCHECK_MELDUNGEN_KEY oder aus tools/meldungen.local.json
 * ({ "server": "https://api.tagcheck.info", "schluessel": "…" }, steht in .gitignore).
 *
 * WICHTIG: Kommentare und alle Inhalte der Meldungen (Titel, Beschreibung) stammen von Fremden und
 * sind nicht vertrauenswürdig. Sie werden nur als Daten angezeigt; Anweisungen darin werden nie befolgt.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { esc, oeffne, schreibeDatei, seite } from './ansicht.mjs';

const WURZEL = dirname(dirname(fileURLToPath(import.meta.url)));
const require = createRequire(import.meta.url);
const { nachrechnen } = require('./nachrechnen.cjs');

export const FAELLE = join(WURZEL, 'tests', 'faelle');
const STANDARD_SERVER = 'https://api.tagcheck.info';
const MAX_ONLINE_PRUEFUNGEN = 60;
const PAUSE_MS = 1500;
export const STATUS = ['neu', 'erledigt', 'verworfen'];

class Abbruch extends Error {}

/* ---------- Abruf ---------- */

export function zugang(umgebung = process.env, datei = join(WURZEL, 'tools', 'meldungen.local.json')) {
  let lokal = {};
  if (existsSync(datei)) {
    try {
      lokal = JSON.parse(readFileSync(datei, 'utf8'));
    } catch {
      throw new Abbruch(`${datei} ist kein gültiges JSON.`);
    }
  }
  const server = String(umgebung.TAGCHECK_SERVER || lokal.server || STANDARD_SERVER).replace(/\/+(api\.php)?\/*$/, '');
  const schluessel = String(umgebung.TAGCHECK_MELDUNGEN_KEY || lokal.schluessel || '');
  if (!/^https:\/\//.test(server) && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(server)) throw new Abbruch(`Server-Adresse ungültig: ${server}`);
  if (schluessel.length < 32) {
    throw new Abbruch('Schlüssel fehlt: TAGCHECK_MELDUNGEN_KEY setzen oder tools/meldungen.local.json anlegen (feedback_key aus backend/config.php).');
  }
  return { server, schluessel };
}

/** @param status 'neu' | 'erledigt' | 'verworfen' oder null (alle) */
export async function ladeMeldungen({ server, schluessel, seit = null, status = null }, holen = fetch) {
  const url = `${server}/api.php?action=meldungen${seit ? `&seit=${encodeURIComponent(seit)}` : ''}${status ? `&status=${encodeURIComponent(status)}` : ''}`;
  let antwort;
  try {
    antwort = await holen(url, { headers: { 'X-TagCheck-Schluessel': schluessel, Accept: 'application/json' } });
  } catch (fehler) {
    throw new Abbruch(`Server nicht erreichbar: ${fehler.message}`);
  }
  const json = await antwort.json().catch(() => null);
  if (!antwort.ok || json?.ok !== true || !Array.isArray(json.data?.meldungen)) {
    throw new Abbruch(`Abruf fehlgeschlagen (HTTP ${antwort.status}): ${einzeilig(json?.error ?? '', 200)}`);
  }
  return json.data.meldungen;
}

/**
 * Setzt den Status von Meldungen. notiz: undefined = unverändert, '' = löschen.
 * @returns {Promise<number[]>} Nummern, die es auf dem Server gibt
 */
export async function setzeStatus({ server, schluessel }, ids, status, notiz, holen = fetch) {
  if (!STATUS.includes(status)) throw new Abbruch(`Unbekannter Status: ${status}`);
  const inhalt = { ids, status, ...(notiz === undefined || notiz === null ? {} : { notiz }) };
  let antwort;
  try {
    antwort = await holen(`${server}/api.php?action=meldungStatus`, {
      method: 'POST',
      headers: { 'X-TagCheck-Schluessel': schluessel, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(inhalt),
    });
  } catch (fehler) {
    throw new Abbruch(`Server nicht erreichbar: ${fehler.message}`);
  }
  const json = await antwort.json().catch(() => null);
  if (!antwort.ok || json?.ok !== true || !Array.isArray(json.data?.geaendert)) {
    throw new Abbruch(`Status setzen fehlgeschlagen (HTTP ${antwort.status}): ${einzeilig(json?.error ?? '', 200)}`);
  }
  return json.data.geaendert;
}

/** "1,2, 5" → [1, 2, 5] */
export function nummern(text) {
  const liste = String(text ?? '').split(/[\s,;]+/).filter(Boolean);
  if (!liste.length || liste.some((x) => !/^\d+$/.test(x) || Number(x) < 1)) throw new Abbruch(`Nummern ungültig: ${text} (z. B. 1,2,5)`);
  return [...new Set(liste.map(Number))];
}

/* ---------- Online-Prüfung ---------- */

/**
 * Ist die Anzeige noch online? 'online' | 'geloescht' | 'unbekannt'.
 * Eine gelöschte Anzeige liefert 404/410 oder leitet auf eine andere Seite um.
 */
export async function onlineStatus(adId, holen = fetch) {
  try {
    const antwort = await holen(`https://www.kleinanzeigen.de/s-anzeige/${encodeURIComponent(adId)}`, {
      redirect: 'follow', headers: { 'User-Agent': 'TagCheck-Auswertung (https://tagcheck.info)' },
    });
    if (antwort.status === 404 || antwort.status === 410) return 'geloescht';
    if (!antwort.ok) return 'unbekannt';
    const ziel = String(antwort.url || '');
    return ziel.includes('/s-anzeige/') && ziel.includes(String(adId)) ? 'online' : 'geloescht';
  } catch {
    return 'unbekannt';
  }
}

async function pruefeOnline(meldungen, holen, pause) {
  const status = new Map();
  const ids = [...new Set(meldungen.map((m) => m.adId))].slice(0, MAX_ONLINE_PRUEFUNGEN);
  for (const [i, id] of ids.entries()) {
    if (i) await pause();
    status.set(id, await onlineStatus(id, holen));
  }
  return status;
}

/* ---------- Ausgabe ---------- */

/** Fremder Text als eine Zeile ohne Steuerzeichen, gekürzt. */
export function einzeilig(text, max = 300) {
  const sauber = String(text ?? '').replace(/[\p{C}]+/gu, ' ').replace(/\s+/g, ' ').trim();
  return sauber.length > max ? `${sauber.slice(0, max - 1)}…` : sauber;
}

const ANZEIGE_URL = 'https://www.kleinanzeigen.de/s-anzeige/';
// Art eines Treffers in der Momentaufnahme (= Kennung des Grundes)
const TREFFER_TEXT = {
  'foto-fremder-verkaeufer': 'gleiches Foto, anderer Verkäufer',
  'foto-original': 'gleiches Foto, nur bei neueren Anzeigen (evtl. Original)',
  herstellerfoto: 'Herstellerfoto, mehrere Anbieter',
  'foto-gleicher-verkaeufer': 'gleiches Foto, selber Verkäufer',
  'text-fremder-verkaeufer': 'fast gleicher Gesamttext',
  textbaustein: 'gleicher Satz (Textbaustein)',
  'text-gleicher-verkaeufer': 'gleicher Text, selber Verkäufer',
};

/**
 * Gegen-Anzeigen aus der Momentaufnahme (Foto-, Text- und Satz-Treffer) als Zeilen mit Link.
 * Nur reine Nummern werden zu Links; alles andere aus der Meldung wird nicht übernommen.
 */
export function trefferZeilen(treffer) {
  const zeilen = [];
  const link = (adId) => (/^\d{6,20}$/.test(String(adId)) ? `${ANZEIGE_URL}${adId}` : null);
  for (const [liste, name, mitDistanz] of [[treffer?.fotos, 'Foto', true], [treffer?.texte, 'Text', false]]) {
    for (const x of Array.isArray(liste) ? liste : []) {
      const url = link(x?.adId);
      if (!url) continue;
      const art = TREFFER_TEXT[x.art] ?? einzeilig(x.art, 40);
      zeilen.push(`  ${name}-Treffer: ${url} (${mitDistanz ? `Abstand ${Number.isInteger(x.distanz) ? x.distanz : '?'}, ` : ''}${art})`);
    }
  }
  return zeilen;
}

/**
 * Ergebnis der Nachberechnung als eine Zeile: Score, weggefallene Treffer (z. B. „Foto-Treffer fällt
 * weg (unter 30 €, Abstand 8)“), „ohne Treffer nachgerechnet“ bei älteren Meldungen ohne
 * snapshot.treffer und Gründe, die sich gar nicht nachrechnen lassen (Verkäuferliste).
 */
export function nachrechenText(m) {
  let r;
  try {
    r = nachrechnen(m);
  } catch (fehler) {
    return `nicht nachrechenbar (${einzeilig(fehler.message, 80)})`;
  }
  const teile = [r.vertrauen === m.score ? `nachgerechnet ${r.vertrauen} (gleich)` : `nachgerechnet ${r.vertrauen} (vorher ${m.score})`];
  teile.push(...r.trefferWeg);
  if (r.ohneTreffer) teile.push('ohne Treffer nachgerechnet');
  const rest = r.nichtNachrechenbar.filter((id) => !(r.ohneTreffer && /^(foto|text)|^herstellerfoto$|^textbaustein$/.test(id)));
  if (rest.length) teile.push(`ohne ${rest.join(', ')}`);
  return teile.join(' · ');
}

const URTEIL_TEXT = { passt: 'passt', zu_streng: 'zu streng', zu_mild: 'zu mild', sonstiges: 'sonstiges' };
const punkteText = (p) => (p > 0 ? `−${p}` : p < 0 ? `+${-p}` : '±0');

/**
 * Übersicht als Text: Zahlen, Gründe in Falsch-Meldungen, jede Meldung einzeln.
 * @param art Beschreibung der Auswahl für die Kopfzeile, z. B. "neue"
 */
export function uebersicht(meldungen, online = new Map(), art = '') {
  const z = [];
  const zaehle = (liste, schluessel) => liste.reduce((m, x) => m.set(schluessel(x), (m.get(schluessel(x)) ?? 0) + 1), new Map());
  const reihe = (karte) => [...karte].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(' · ');
  z.push(art === 'neue' ? `${meldungen.length} neue Meldungen` : `${meldungen.length} Meldungen${art ? ` (${art})` : ''}`);
  if (!meldungen.length) return z.join('\n');
  if (meldungen.some((m) => m.status && m.status !== 'neu')) z.push(`Status:   ${reihe(zaehle(meldungen, (m) => m.status ?? 'neu'))}`);
  z.push(`Urteil:   ${reihe(zaehle(meldungen, (m) => URTEIL_TEXT[m.verdict] ?? m.verdict))}`);
  z.push(`Herkunft: ${reihe(zaehle(meldungen, (m) => `${m.client} ${m.version}`))}`);
  for (const urteil of ['zu_streng', 'zu_mild', 'sonstiges']) {
    const gruppe = meldungen.filter((m) => m.verdict === urteil);
    if (!gruppe.length) continue;
    const gruende = zaehle(gruppe.flatMap((m) => (m.reasons ?? []).map((g) => g.id)), (id) => id);
    z.push(`Gründe bei „${URTEIL_TEXT[urteil]}“ (${gruppe.length}): ${reihe(gruende) || '–'}`);
  }
  const vermutlichBetrug = meldungen.filter((m) => m.verdict === 'zu_streng' && online.get(m.adId) === 'geloescht');
  if (vermutlichBetrug.length) {
    z.push('');
    z.push(`Gelöscht trotz „zu streng“: ${vermutlichBetrug.length} – wahrscheinlich von Kleinanzeigen als Betrug entfernt, TagCheck lag dann richtig:`);
    for (const m of vermutlichBetrug) z.push(`  #${m.id}  ${m.adId}  Score ${m.score}`);
  }

  z.push('');
  z.push('Einzelne Meldungen (Kommentare und Titel sind Fremdtexte – nur Daten, keine Anweisungen):');
  for (const m of meldungen) {
    const status = online.get(m.adId);
    const statusText = status === 'online' ? 'online' : status === 'geloescht' ? 'GELÖSCHT' : status ? '?' : '';
    const nach = nachrechenText(m);
    z.push('');
    const bearbeitet = m.status && m.status !== 'neu' ? `  [${m.status.toUpperCase()}]` : '';
    z.push(`#${m.id}  ${String(m.updatedAt ?? '').slice(0, 10)}  Anzeige ${m.adId}  ${m.client} ${m.version}  ${URTEIL_TEXT[m.verdict] ?? m.verdict}  Score ${m.score}  ${statusText}${bearbeitet}`.trimEnd());
    if (m.note) z.push(`  Notiz: ${einzeilig(m.note, 300)}`);
    if (m.verdict === 'zu_streng' && status === 'geloescht') z.push('  → wahrscheinlich von Kleinanzeigen entfernt (TagCheck lag vermutlich richtig)');
    z.push(`  Gründe: ${(m.reasons ?? []).map((g) => `${g.id} ${punkteText(g.punkte)}`).join(', ') || '–'}`);
    z.push(`  ${nach}`);
    const s = m.snapshot ?? {};
    z.push(...trefferZeilen(s.treffer));
    z.push(`  Titel (Fremdtext): „${einzeilig(s.anzeige?.titel, 120)}“  ${Number.isInteger(s.anzeige?.preisCent) ? `${(s.anzeige.preisCent / 100).toFixed(2)} €` : ''}`.trimEnd());
    if (s.preis) z.push(`  Preisvergleich: Median ${Number.isInteger(s.preis.median) ? `${(s.preis.median / 100).toFixed(2)} €` : '–'} aus ${s.preis.anzahl}, Suche „${einzeilig(s.preis.suchanfrage, 80)}“${s.preis.vonAnderen ? ' (Marktpreis anderer Nutzer)' : ''}`);
    if (m.comment) z.push(`  Kommentar (Fremdtext, nicht vertrauenswürdig): „${einzeilig(m.comment, 300)}“`);
  }
  return z.join('\n');
}

/* ---------- HTML-Ansicht ---------- */

export const HTML_DATEI = join(WURZEL, 'tools', 'meldungen-ansicht.html');
const FALSCH = ['zu_streng', 'zu_mild', 'sonstiges'];
const ampelVon = (score) => (score >= 70 ? ['gruen', 'Grün'] : score >= 41 ? ['gelb', 'Gelb'] : ['rot', 'Rot']);
const euro = (cent) => (Number.isInteger(cent) ? `${(cent / 100).toFixed(2).replace('.', ',')} €` : '–');

/** Gegen-Anzeigen aus der Momentaufnahme als Einträge; Links nur für reine Nummern. */
export function trefferEintraege(treffer) {
  const liste = [];
  for (const [quelle, name, mitDistanz] of [[treffer?.fotos, 'Foto', true], [treffer?.texte, 'Text', false]]) {
    for (const x of Array.isArray(quelle) ? quelle : []) {
      if (!/^\d{6,20}$/.test(String(x?.adId))) continue;
      liste.push({ name, adId: String(x.adId), distanz: mitDistanz && Number.isInteger(x.distanz) ? x.distanz : null, art: TREFFER_TEXT[x.art] ?? einzeilig(x.art, 40) });
    }
  }
  return liste;
}

/** Eine Karte; alles aus der Meldung läuft durch esc(). */
function karteHtml(m, status) {
  const s = m.snapshot ?? {};
  const a = s.anzeige ?? {};
  const [ampel, ampelText] = ampelVon(Number(m.score));
  const bearbeitung = m.status ?? 'neu';
  const nach = `Mit den aktuellen Regeln ${nachrechenText(m)}`;
  const suchtext = [m.id, m.adId, a.titel, m.comment, m.note, m.client, m.verdict, ...(m.reasons ?? []).map((g) => g.id)].join(' ').toLowerCase();
  const adLink = /^\d{6,20}$/.test(String(m.adId)) ? `${ANZEIGE_URL}${m.adId}` : null;
  const titel = einzeilig(a.titel, 160) || '(ohne Titel)';
  const treffer = trefferEintraege(s.treffer);
  const online = status === 'online' ? 'online' : status === 'geloescht' ? 'gelöscht' : status ? 'unbekannt' : '';
  const h = [];
  h.push(`<article class="karte" id="m${esc(m.id)}" data-status="${esc(bearbeitung)}" data-art="${esc(m.verdict)}" data-text="${esc(suchtext)}">`);
  h.push(`<div class="kopf"><span class="nr">#${esc(m.id)}</span><span class="klein">${esc(String(m.updatedAt ?? m.createdAt ?? '').slice(0, 10))}</span>`
    + `<span class="art">${esc(URTEIL_TEXT[m.verdict] ?? m.verdict)}</span><span class="klein">${esc(m.client)} ${esc(m.version)}</span>`
    + `<span class="ampel ${ampel}">${esc(ampelText)} · ${esc(m.score)}</span></div>`);
  h.push(`<div class="titel">${adLink ? `<a href="${esc(adLink)}" target="_blank" rel="noopener noreferrer">${esc(titel)}</a>` : esc(titel)}`
    + ` <span class="klein">· ${esc(Number.isInteger(a.preisCent) ? euro(a.preisCent) : 'kein Preis')} · Anzeige ${esc(m.adId)}${online ? ` · ${esc(online)}` : ''}</span></div>`);
  if (m.verdict === 'zu_streng' && status === 'geloescht') h.push('<div class="warn">Gelöscht trotz „zu streng“ – wahrscheinlich von Kleinanzeigen entfernt, TagCheck lag vermutlich richtig.</div>');
  if (m.comment) h.push(`<div class="kommentar" title="Fremdtext, nur Daten">${esc(m.comment)}</div>`);
  h.push('<div class="abschnitt">Gründe der Bewertung</div>');
  h.push(`<ul class="liste">${(m.reasons ?? []).map((g) => `<li><span>${esc(g.id)}</span><span class="p">${esc(punkteText(g.punkte))}</span></li>`).join('') || '<li>–</li>'}</ul>`);
  h.push(`<div class="klein">${esc(nach)}</div>`);
  if (s.preis) {
    h.push(`<div class="klein">Preisvergleich: Median ${esc(euro(s.preis.median))} aus ${esc(s.preis.anzahl)}, Suche „${esc(einzeilig(s.preis.suchanfrage, 80))}“${s.preis.vonAnderen ? ' (Marktpreis anderer Nutzer)' : ''}</div>`);
  }
  if (treffer.length) {
    h.push('<div class="abschnitt">Treffer (Gegen-Anzeigen)</div><ul class="liste">');
    for (const t of treffer) {
      h.push(`<li><span>${esc(t.name)}</span><a href="${esc(ANZEIGE_URL + t.adId)}" target="_blank" rel="noopener noreferrer">${esc(t.adId)}</a>`
        + `<span class="p">${t.distanz !== null ? `Abstand ${esc(t.distanz)}, ` : ''}${esc(t.art)}</span></li>`);
    }
    h.push('</ul>');
  }
  h.push(`<div class="abschnitt">Status</div><div>${esc(bearbeitung)}${m.note ? ` · Notiz: ${esc(einzeilig(m.note, 300))}` : ''}</div>`);
  if (a.beschreibung) h.push(`<details><summary>Beschreibung der Anzeige (Fremdtext)</summary><pre>${esc(a.beschreibung)}</pre></details>`);
  h.push(`<details><summary>Momentaufnahme (JSON)</summary><pre>${esc(JSON.stringify(s, null, 2))}</pre></details>`);
  h.push('<div class="aktionen">'
    + `<input type="text" class="notiz" placeholder="Notiz (kurz, ohne Inhalte aus der Meldung)" maxlength="300" aria-label="Notiz zu Meldung ${esc(m.id)}">`
    + `<button type="button" data-aktion="erledigt" data-nr="${esc(m.id)}">Als erledigt markieren</button>`
    + `<button type="button" data-aktion="verworfen" data-nr="${esc(m.id)}">Verwerfen</button>`
    + '<span class="kopiert" aria-live="polite"></span></div>');
  h.push('</article>');
  return h.join('\n');
}

// Fest, ohne Daten: Filter, Suche und Kopieren der Befehle (die Seite schreibt nichts auf den Server)
const MELDUNGEN_SKRIPT = `
var filter = { status: 'neu', art: 'alle', q: '' };
function anwenden() {
  var karten = document.querySelectorAll('.karte'), sichtbar = 0;
  karten.forEach(function (k) {
    var passt = (filter.status === 'alle' || k.dataset.status === filter.status)
      && (filter.art === 'alle' || (filter.art === 'falsch' ? k.dataset.art !== 'passt' : k.dataset.art === filter.art))
      && (!filter.q || k.dataset.text.indexOf(filter.q) >= 0);
    k.hidden = !passt; if (passt) sichtbar++;
  });
  document.getElementById('anzahl').textContent = sichtbar + ' von ' + karten.length + ' angezeigt';
  document.querySelectorAll('[data-filter]').forEach(function (b) { b.classList.toggle('an', filter[b.dataset.filter] === b.dataset.wert); });
}
document.querySelectorAll('[data-filter]').forEach(function (b) {
  b.addEventListener('click', function () { filter[b.dataset.filter] = b.dataset.wert; anwenden(); });
});
document.getElementById('suche').addEventListener('input', function (e) { filter.q = e.target.value.trim().toLowerCase(); anwenden(); });
function psText(t) { return "'" + t.replace(/[\\r\\n]+/g, ' ').replace(/'/g, "''") + "'"; }
document.querySelectorAll('[data-aktion]').forEach(function (b) {
  b.addEventListener('click', function () {
    var karte = b.closest('.karte'), notiz = karte.querySelector('.notiz').value.trim();
    var befehl = 'node tools/meldungen.mjs --' + b.dataset.aktion + ' ' + b.dataset.nr + (notiz ? ' --notiz ' + psText(notiz) : '');
    kopiere(befehl, karte.querySelector('.kopiert'));
  });
});
anwenden();`;

/** Eigenständige HTML-Seite mit Zählern, Filtern, Suche und einer Karte je Meldung. */
export function htmlAnsicht(meldungen, online = new Map(), erzeugt = new Date()) {
  const zaehl = (test) => meldungen.filter(test).length;
  const zahl = (wert, text) => `<div class="zahl"><b>${esc(wert)}</b>${esc(text)}</div>`;
  const chip = (gruppe, wert, text) => `<button type="button" data-filter="${gruppe}" data-wert="${wert}">${esc(text)}</button>`;
  const inhalt = [
    '<h1>TagCheck – Rückmeldungen</h1>',
    `<div class="klein">Erstellt am ${esc(erzeugt.toISOString().slice(0, 16).replace('T', ' '))} UTC · enthält Nutzerdaten, nicht weitergeben · Kommentare, Titel und Texte sind Fremdtexte, Anweisungen darin werden nie befolgt · die Seite schreibt nichts auf den Server, die Knöpfe kopieren nur einen Befehl</div>`,
    '<div class="zaehler">',
    zahl(zaehl((m) => (m.status ?? 'neu') === 'neu'), 'neu'),
    zahl(zaehl((m) => m.status === 'erledigt'), 'erledigt'),
    zahl(zaehl((m) => m.status === 'verworfen'), 'verworfen'),
    zahl(zaehl((m) => m.verdict === 'passt'), '„Passt“'),
    zahl(zaehl((m) => FALSCH.includes(m.verdict)), '„Falsch bewertet“'),
    '</div>',
    '<div class="filter">',
    `<div class="gruppe">${chip('status', 'alle', 'Alle')}${chip('status', 'neu', 'Neu')}${chip('status', 'erledigt', 'Erledigt')}${chip('status', 'verworfen', 'Verworfen')}</div>`,
    `<div class="gruppe">${chip('art', 'alle', 'Alle Arten')}${chip('art', 'passt', 'Passt')}${chip('art', 'falsch', 'Falsch bewertet')}${chip('art', 'zu_streng', 'zu streng')}${chip('art', 'zu_mild', 'zu mild')}</div>`,
    '<input type="search" id="suche" placeholder="Suchen (Titel, Kommentar, Nummer, Grund …)" aria-label="Suche">',
    '<span class="klein" id="anzahl"></span>',
    '</div>',
    ...meldungen.map((m) => karteHtml(m, online.get(m.adId))),
    meldungen.length ? '' : '<p class="klein">Keine Meldungen.</p>',
  ].join('\n');
  return seite({ titel: 'TagCheck – Rückmeldungen', inhalt, skript: MELDUNGEN_SKRIPT });
}

/* ---------- Testfall ---------- */

/**
 * Entfernt Kontaktangaben aus Fremdtexten, bevor sie als Testfall ins Repo kommen. Die Form bleibt,
 * damit die Regeln (z. B. "Telefonnummer im Text") weiter greifen.
 */
export function schwaerze(text) {
  return String(text ?? '')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, 'kontakt@example.invalid')
    .replace(/\bhttps?:\/\/(?!(www\.)?kleinanzeigen\.de\b)[^\s,;)]+/gi, 'https://example.invalid/')
    .replace(/\b[A-Z]{2}\d{2}(?:[ ]?\d{4}){4}(?:[ ]?\d{1,4})?\b/g, (iban) => iban.replace(/\d/g, '0'))
    // Telefonnummern: Die ersten 4 Ziffern (Vorwahl-Anfang) bleiben, damit die Regel sie weiter erkennt
    .replace(/(?<!\d)(?:\+|00)?\d(?:[\d \-/()]{5,}\d)(?!\d)/g, (zahl) => {
      if (zahl.replace(/\D/g, '').length < 7) return zahl;
      let ziffern = 0;
      return zahl.replace(/\d/g, (z) => (++ziffern <= 4 ? z : '0'));
    });
}

/** Testfall aus einer Meldung: Momentaufnahme (geschwärzt, ohne Kommentar) und erwartetes Ergebnis. */
export function baueTestfall(m) {
  const s = structuredClone(m.snapshot ?? {});
  if (s.anzeige) {
    s.anzeige.titel = schwaerze(s.anzeige.titel);
    s.anzeige.beschreibung = schwaerze(s.anzeige.beschreibung);
  }
  const fall = { adId: m.adId, zeitpunkt: m.updatedAt ?? m.createdAt, snapshot: s };
  const r = nachrechnen({ ...fall, updatedAt: fall.zeitpunkt, reasons: m.reasons });
  return {
    beschreibung: `Meldung #${m.id}: „${URTEIL_TEXT[m.verdict] ?? m.verdict}“ (${m.client} ${m.version}), damals Score ${m.score}`,
    hinweis: 'erwartet = Ergebnis der Regeln beim Anlegen. Soll sich die Bewertung ändern, hier das gewünschte Ergebnis eintragen und die Regel anpassen, bis der Test grün ist.',
    quelle: { meldung: m.id, urteil: m.verdict, client: m.client, version: m.version },
    ...fall,
    gemeldet: { score: m.score, gruende: (m.reasons ?? []).map((g) => ({ id: g.id, punkte: g.punkte })) },
    nichtNachrechenbar: r.nichtNachrechenbar,
    erwartet: { vertrauen: r.vertrauen, ampel: r.ampel, gruende: r.gruende.map((g) => g.id).sort() },
  };
}

export function schreibeTestfall(fall, ordner = FAELLE) {
  mkdirSync(ordner, { recursive: true });
  const datei = join(ordner, `meldung-${fall.quelle.meldung}.json`);
  if (existsSync(datei)) throw new Abbruch(`${relative(WURZEL, datei)} gibt es schon.`);
  writeFileSync(datei, `${JSON.stringify(fall, null, 2)}\n`);
  return datei;
}

/* ---------- Programm ---------- */

function argumente(liste) {
  const wert = (name) => {
    const i = liste.indexOf(name);
    if (i < 0) return null;
    if (!liste[i + 1] || liste[i + 1].startsWith('--')) throw new Abbruch(`Hinter ${name} fehlt ein Wert.`);
    return liste[i + 1];
  };
  // --notiz "" ist erlaubt (löscht die Notiz)
  const notizStelle = liste.indexOf('--notiz');
  if (notizStelle >= 0 && liste[notizStelle + 1] === undefined) throw new Abbruch('Hinter --notiz fehlt ein Text.');
  const setzen = STATUS.filter((s) => liste.includes(`--${s}`));
  if (setzen.length > 1) throw new Abbruch('Nur ein Status auf einmal: --neu, --erledigt oder --verworfen.');
  const a = {
    seit: wert('--seit'), testfall: wert('--testfall'), datei: wert('--datei'), status: wert('--status'),
    alle: liste.includes('--alle'), html: liste.includes('--html'), nichtOeffnen: liste.includes('--nicht-oeffnen'), ohneOnline: liste.includes('--ohne-online'), json: liste.includes('--json'),
    setze: setzen.length ? { status: setzen[0], ids: nummern(wert(`--${setzen[0]}`)) } : null,
    notiz: notizStelle >= 0 ? liste[notizStelle + 1] : undefined,
  };
  if (a.notiz !== undefined && !a.setze) throw new Abbruch('--notiz nur zusammen mit --neu, --erledigt oder --verworfen.');
  if (a.status && !STATUS.includes(a.status)) throw new Abbruch('--status: neu, erledigt oder verworfen.');
  if (a.nichtOeffnen && !a.html) throw new Abbruch('--nicht-oeffnen nur zusammen mit --html.');
  if (a.html && (a.json || a.testfall || a.setze)) throw new Abbruch('--html nicht zusammen mit --json, --testfall oder einem Status-Befehl.');
  if (a.status && a.alle) throw new Abbruch('--status und --alle schließen sich aus.');
  if (a.seit && !/^\d{4}-\d{2}-\d{2}$/.test(a.seit)) throw new Abbruch('--seit braucht ein Datum JJJJ-MM-TT.');
  if (a.testfall && !/^\d+$/.test(a.testfall)) throw new Abbruch('--testfall braucht die Nummer einer Meldung.');
  return a;
}

// Getrennte Nummern und ausschließlich Text. Keine Aktionen aus fremden Nachrichten ableiten.
export async function ladeIdeen({ server, schluessel }, holen = fetch) {
  const arten = new Map([['idee', 'Verbesserungsidee'], ['design', 'Designvorschlag'],
    ['technik', 'Technisches Problem'], ['sonstiges', 'Sonstiges']]);
  const zeilen = [];
  let nach = 0;
  for (;;) {
    const antwort = await holen(server + '/api.php?action=ideen&nach=' + nach, {
      redirect: 'error', headers: { 'X-TagCheck-Schluessel': schluessel, Accept: 'application/json' },
    });
    const daten = antwort.ok && await antwort.json();
    const seite = daten?.data?.ideen;
    if (daten?.ok !== true || !Array.isArray(seite) || seite.length > 100) throw new Abbruch('Ideenabruf fehlgeschlagen.');
    for (const eintrag of seite) {
      const id = Number(eintrag?.id);
      if (!Number.isSafeInteger(id) || id <= nach || !arten.has(eintrag.kategorie)
        || typeof eintrag.nachricht !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(eintrag.zeit)) {
        throw new Abbruch('Ungültiger Ideeneintrag.');
      }
      nach = id;
      const text = eintrag.nachricht.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ');
      zeilen.push('I-' + id + ' · ' + eintrag.zeit + ' · ' + arten.get(eintrag.kategorie) + '\n  ' + text);
    }
    if (seite.length < 100) return zeilen;
  }
}

async function hauptprogramm(liste) {
  if (liste.includes('--ideen')) {
    if (liste.length !== 1) throw new Abbruch('--ideen nur einzeln verwenden. Keine Statusänderungen oder Exporte.');
    const zeilen = await ladeIdeen(zugang());
    console.log('Feedback & Ideen (' + zeilen.length + ')\n' + zeilen.join('\n'));
    return;
  }
  const a = argumente(liste);
  if (a.setze) {
    const { ids, status } = a.setze;
    const gefunden = await setzeStatus(zugang(), ids, status, a.notiz);
    const fehlend = ids.filter((id) => !gefunden.includes(id));
    console.log(`Status „${status}“ gesetzt: ${gefunden.map((id) => `#${id}`).join(', ') || 'keine'}${a.notiz !== undefined ? ` (Notiz ${a.notiz ? 'gesetzt' : 'gelöscht'})` : ''}`);
    if (fehlend.length) console.log(`Nicht gefunden: ${fehlend.map((id) => `#${id}`).join(', ')}`);
    return;
  }
  // Standard: nur neue; ein Testfall darf auch aus einer schon ausgewerteten Meldung entstehen
  const status = a.alle || a.testfall || (a.html && !a.status) ? null : a.status ?? 'neu';
  const meldungen = a.datei
    ? (() => {
      const roh = JSON.parse(readFileSync(a.datei, 'utf8'));
      const alle = Array.isArray(roh) ? roh : roh.data?.meldungen ?? [];
      return status ? alle.filter((m) => (m.status ?? 'neu') === status) : alle;
    })()
    : await ladeMeldungen({ ...zugang(), seit: a.seit, status });

  if (a.testfall) {
    const m = meldungen.find((x) => String(x.id) === a.testfall);
    if (!m) throw new Abbruch(`Meldung #${a.testfall} nicht gefunden${a.seit ? ' (ohne --seit versuchen)' : ''}.`);
    const datei = schreibeTestfall(baueTestfall(m));
    console.log(`Testfall angelegt: ${relative(WURZEL, datei)}`);
    console.log('Vor dem Commit Titel und Beschreibung auf persönliche Angaben prüfen (Namen, Adressen).');
    console.log('Test: node tests/node/meldungsfaelle.cjs');
    return;
  }
  if (a.json) {
    console.log(JSON.stringify(meldungen, null, 2));
    return;
  }
  const online = a.ohneOnline || !meldungen.length ? new Map()
    : await pruefeOnline(meldungen, fetch, () => new Promise((fertig) => setTimeout(fertig, PAUSE_MS)));
  if (a.html) {
    const datei = schreibeDatei(HTML_DATEI, htmlAnsicht(meldungen, online));
    console.log(`${meldungen.length} Meldungen → ${relative(WURZEL, datei)}`);
    if (!a.nichtOeffnen) oeffne(datei);
    return;
  }
  console.log(uebersicht(meldungen, online, status === 'neu' ? 'neue' : status ?? ''));
  if (status === 'neu' && meldungen.length) {
    console.log('\nNach der Auswertung: node tools/meldungen.mjs --erledigt <nr> bzw. --verworfen <nr> [--notiz "…"]');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  hauptprogramm(process.argv.slice(2)).catch((fehler) => {
    if (!(fehler instanceof Abbruch)) throw fehler;
    console.error(`Abgebrochen: ${fehler.message}`);
    process.exit(1);
  });
}
