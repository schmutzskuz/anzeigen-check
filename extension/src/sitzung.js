// Browsergrenze des gemeinsamen Dienstes. Nur technische Fristen überleben
// die Sitzung. Keine Ausweichspeicherung von Ergebnissen in storage.local.
(() => {
  'use strict';
  const AC = globalThis.AnzeigenCheck;
  const api = globalThis.browser ?? globalThis.chrome;
  const lokal = api.storage.local;
  const sitzung = api.storage.session;
  const cache = k => /^(check|suche|autosuche|verkaeufer|autoverkaeufer|saetze|anfrage|meldung):/.test(k);
  const automatik = k => /^(autosuche|autoverkaeufer):\d+$/.test(k);
  const technisch = ['kleinanzeigenAbrufe', 'kleinanzeigenSperre', 'letzteSuche'];
  const fach = 'abrufpausenV1';

  // Nur die Wiederholungssperren je Anzeige/Verkäufer müssen einen Browserneustart
  // überstehen. Keine lesbaren IDs als Index. Der nicht exportierbare Schlüssel
  // bleibt im Erweiterungsprofil und schützt nicht vor dessen vollständiger Kopie.
  async function schluessel() {
    const neu = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    return new Promise((ok, fehler) => {
      const oeffnen = indexedDB.open('tagcheck-abrufschutz', 1);
      oeffnen.onupgradeneeded = () => oeffnen.result.createObjectStore('schutz');
      oeffnen.onerror = () => fehler(oeffnen.error);
      oeffnen.onsuccess = () => {
        const db = oeffnen.result;
        const tx = db.transaction('schutz', 'readwrite');
        const fach = tx.objectStore('schutz');
        const lese = fach.get(1);
        lese.onsuccess = () => { if (!lese.result) fach.add(neu, 1); };
        tx.oncomplete = () => ok(lese.result || neu);
        tx.onabort = () => fehler(tx.error);
        db.close();
      };
    });
  }

  let schutz;
  let pausen;
  async function sichere(werte) {
    if (Object.keys(werte).length) {
      schutz ??= await schluessel();
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const daten = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, schutz, new TextEncoder().encode(JSON.stringify(werte)));
      await lokal.set({ [fach]: { iv: [...iv], daten: [...new Uint8Array(daten)] } });
    } else await lokal.remove(fach);
    pausen = werte;
  }

  async function vorbereiten() {
    const keys = lokal.getKeys ? await lokal.getKeys() : Object.keys(await lokal.get(null));
    const alt = keys.filter(cache);
    const merker = alt.filter(automatik);
    // Entbehrliche Altbestände auch bei gestörter Schlüsselverwaltung entfernen.
    const entfernen = alt.filter(k => !automatik(k));
    if (entfernen.length) await lokal.remove(entfernen);
    const werte = await lokal.get([fach, ...merker]);
    let bestand = {};
    if (werte[fach]) {
      schutz ??= await schluessel();
      const { iv, daten } = werte[fach];
      const klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(iv) }, schutz, new Uint8Array(daten));
      bestand = JSON.parse(new TextDecoder().decode(klar));
    }
    for (const k of merker) {
      if (Number.isFinite(werte[k]?.zeit)) bestand[k] = { zeit: werte[k].zeit };
    }
    const aktiv = Object.fromEntries(Object.entries(bestand).filter(([k, v]) =>
      automatik(k) && Date.now() - v.zeit < (k.startsWith('autosuche:') ? 60 : 1) * 86400000));
    if (merker.length || Object.keys(aktiv).length !== Object.keys(bestand).length) await sichere(aktiv);
    else pausen = aktiv;
    if (merker.length) await lokal.remove(merker);
  }

  // Serialisiert Migration und Änderungen auch bei mehreren gleichzeitig offenen Tabs.
  let folge = Promise.resolve();
  let bereit = false;
  function reihe(fn) {
    const arbeit = folge.then(async () => {
      if (!bereit) {
        await vorbereiten();
        bereit = true;
      }
      return fn();
    });
    folge = arbeit.catch(() => {});
    return arbeit;
  }

  const entfernen = async liste => {
    const rest = {...pausen};
    if (liste.some(automatik)) {
      for (const k of liste) delete rest[k];
      await sichere(rest);
    }
    await sitzung.remove(liste.filter(k => cache(k) && !automatik(k)));
  };

  function speicher(signal) {
    return {
      get: k => reihe(async () => {
        if (k === null) return { ...await sitzung.get(null), ...pausen };
        if (automatik(k)) return { [k]: pausen[k] };
        return (technisch.includes(k) ? lokal : sitzung).get(k);
      }),
      set: werte => reihe(async () => {
        const [k] = Object.keys(werte);
        if (Object.keys(werte).length !== 1) throw Error('Unerwarteter Speicherauftrag');
        if (technisch.includes(k)) return lokal.set(werte);
        signal.throwIfAborted();
        if (automatik(k)) return sichere({ ...pausen, [k]: { zeit: werte[k].zeit } });
        if (!cache(k)) throw Error('Unbekannter Eintrag');
        try {
          await sitzung.set(werte);
        } catch {
          // Bei Platzmangel nur ersetzbare Ergebnisse verwerfen. Ein erfolgreicher
          // Versand darf durch einen vollen Cache nicht als fehlgeschlagen gelten.
          const liste = Object.keys(await sitzung.get(null)).filter(key => cache(key) && !key.startsWith('meldung:'));
          await sitzung.remove(liste);
          await sitzung.set(werte).catch(() => {});
        }
      }),
      remove: keys => reihe(() => entfernen([].concat(keys))),
    };
  }

  AC.sitzung = {
    speicher,
    bereit: () => reihe(() => true),
    leeren: () => reihe(async () => {
      const liste = Object.keys(await sitzung.get(null)).filter(cache);
      await sitzung.remove(liste);
      return liste.length;
    }),
  };
})();
