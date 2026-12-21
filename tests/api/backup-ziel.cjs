// Modell für M2.18f. Nur Aufruf aus dem isolierten Exportlabor, keinerlei Netz- oder Löschfunktion.
'use strict';
const fs = require('node:fs');
const { createHash, generateKeyPairSync, sign, verify } = require('node:crypto');
const assert = require('node:assert/strict');

module.exports = function pruefeZiele(tmp, paket) {
  const tag = 86400000, mib = 1024 ** 2, limit = 128 * mib;
  const start = Date.UTC(2026, 11, 21, 2);
  const summe = b => createHash('sha256').update(b).digest('hex');
  // Separater Laborschlüssel für Herkunft und Zuordnung, kein Entschlüsselungsrecht.
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const id = '20261221-' + summe(paket);
  const signatur = sign(null, Buffer.concat([Buffer.from(id), paket]), privateKey);
  const objekt = Buffer.concat([signatur, paket]);
  const soll = summe(objekt);
  function verifiziert(name, bytes) {
    return /^\d{8}-[0-9a-f]{64}$/.test(name) && bytes.length > 64 && bytes.length <= limit &&
      verify(null, Buffer.concat([Buffer.from(name), bytes.subarray(64)]), publicKey, bytes.subarray(0, 64)) &&
      summe(bytes.subarray(64)) === name.slice(9);
  }
  const wartend = tmp + '/wartend';
  fs.writeFileSync(wartend, objekt, { flag: 'wx', mode: 0o600 });
  const lesen = () => fs.readFileSync(wartend);
  const frei = { bytes: 0, anzahl: 0, aufrufe: 0, ausgang: 0, aktuell: true };
  // Konservative Reservierung für alle Versuche vor dem ersten Zugriff.
  function passt(stand, groesse, neu) {
    return stand.aktuell && [stand.bytes, stand.anzahl, stand.aufrufe, stand.ausgang, groesse]
      .every(n => Number.isSafeInteger(n) && n >= 0) && groesse > 0 && groesse <= limit &&
      stand.bytes + (neu ? groesse : 0) <= 8e9 && stand.anzahl + Number(neu) <= 45 &&
      stand.aufrufe + 16 <= 5000 && stand.ausgang + 4 * groesse <= 50e9;
  }
  function ziel() {
    // Atomisches Anlegen oder keine Änderung. Kein Überschreiben, auch nach Antwortverlust.
    const objekte = new Map();
    const pausen = [];
    function sende(ereignisse, stand = frei) {
      const daten = lesen();
      if (!verifiziert(id, daten) || !passt(stand, daten.length, !objekte.has(id))) return 'gesperrt';
      for (let i = 0; i < 4; i++) {
        const fall = ereignisse[i];
        if (fall === 401 || fall === 403) return 'Zugang';
        if (fall === 'voll') return 'Speicher';
        if (fall === undefined || fall === 'antwortverloren') {
          if (!objekte.has(id)) objekte.set(id, Buffer.from(daten));
          if (fall !== 'antwortverloren') {
            const da = objekte.get(id);
            return summe(da) === soll && verifiziert(id, da) ? 'bestätigt' : 'Alarm';
          }
        } else if (![429, 503, 'offline', 'abbruch'].includes(fall)) return 'Alarm';
        if (i < 3) pausen.push([1, 5, 30][i]); // simulierte Minuten, keine echte Wartezeit
      }
      return 'ausstehend';
    }
    return { objekte, pausen, sende };
  }
  for (const [status, grund] of [[401, 'Zugang'], [403, 'Zugang'], ['voll', 'Speicher'], [400, 'Alarm'], ['unbekannt', 'Alarm']]) {
    const z = ziel();
    assert.equal(z.sende([status]), grund);
    assert.equal(z.objekte.size + z.pausen.length, 0);
    assert.equal(summe(lesen()), soll);
  }
  for (const defizit of [{ aktuell:false }, { bytes:8e9 }, { anzahl:45 }, { aufrufe:4985 },
    { ausgang:50e9 }, { anzahl:undefined }]) {
    const z = ziel();
    assert.equal(z.sende([], { ...frei, ...defizit }), 'gesperrt');
    assert.equal(z.objekte.size, 0);
  }
  assert(passt({ ...frei, bytes:8e9-limit, anzahl:44, aufrufe:4984 }, limit, true));
  assert(!passt(frei, limit+1, true));
  const aus = ziel();
  assert.equal(aus.sende(Array(4).fill('offline')), 'ausstehend');
  assert.deepEqual(aus.pausen, [1,5,30]);
  assert.equal(summe(lesen()), soll);
  assert.equal(aus.sende(Array(4).fill('abbruch')), 'ausstehend');
  assert.equal(aus.objekte.size, 0);
  assert.equal(aus.sende(['abbruch', 429, 503]), 'bestätigt');
  const oci = ziel();
  assert.equal(oci.sende(['antwortverloren']), 'bestätigt');
  assert.equal(oci.objekte.size, 1);
  assert.equal(oci.pausen.length, 1);
  assert.equal(oci.sende([]), 'bestätigt');
  const defekt = Buffer.from(objekt);
  defekt[90] ^= 1;
  for (const falsch of [defekt, objekt.subarray(0, -8), Buffer.concat([Buffer.alloc(64), paket])]) {
    const z = ziel();
    z.objekte.set(id, falsch);
    assert(!verifiziert(id, falsch));
    assert.equal(z.sende([]), 'Alarm');
    assert.equal(z.objekte.get(id), falsch);
  }
  assert(!verifiziert('20261220-' + id.slice(9), objekt));
  // Auch eine neue Prüfsumme über manipulierte Bytes ersetzt keine gültige Signatur.
  assert(!verifiziert(id.slice(0, 9) + summe(defekt.subarray(64)), defekt));
  // Alter löst nur eine Meldung aus. Ein expliziter Freigabeprozess bleibt außerhalb dieses Tests.
  const pruefen = jetzt => jetzt - start >= 30 * tag;
  assert(!pruefen(start + 30 * tag - 1));
  assert(pruefen(start + 30 * tag));
  assert(pruefen(start + 60 * tag));
  assert.equal(oci.objekte.size, 1);
  const belegt = { ...frei };
  for (let tagNr = 1; tagNr <= 45; tagNr++) {
    assert(passt(belegt, limit, true));
    belegt.anzahl++;
    belegt.bytes += limit;
  }
  assert(!passt(belegt, limit, true) && passt(belegt, limit, false));
  const warnung = (jetzt, bestaetigt) => !bestaetigt || jetzt - bestaetigt >= 26 * 3600000;
  assert(warnung(start, null) && warnung(start + 26 * 3600000, start) && !warnung(start + tag, start));
  const pi = tmp + '/pi.gpg.bin';
  function kopieren(online, platz) {
    if (!online || platz < 10e9 + objekt.length) return false;
    const kopie = oci.objekte.get(id);
    if (!verifiziert(id, kopie)) return false;
    fs.writeFileSync(pi, kopie, { flag:'wx', mode:0o600 });
    return verifiziert(id, fs.readFileSync(pi));
  }
  assert(!kopieren(false, 52e9) && !kopieren(true, 10e9) && !fs.existsSync(pi));
  assert.equal(summe(oci.objekte.get(id)), soll);
  assert(kopieren(true, 52e9));
  assert.throws(() => kopieren(true, 52e9), { code:'EEXIST' });
  assert.equal(summe(fs.readFileSync(pi)), soll);
  console.log('Simulation OK: Limits, 401/403, Platz, Offline, Retry, Antwortverlust, Integrität, 30 Tage, Alarm und Pi');
  return fs.readFileSync(pi).subarray(64);
};
