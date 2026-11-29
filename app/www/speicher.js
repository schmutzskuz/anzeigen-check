/**
 * Lokaler Speicher der App mit derselben Schnittstelle wie chrome.storage.local
 * (get/set/remove), damit core/dienst.js unverändert läuft. Liegt in IndexedDB im
 * App-Speicher des Handys; nichts davon verlässt das Gerät.
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});

  const DB_NAME = 'tagcheck';
  const TABELLE = 'werte';
  let verbindung = null;

  function oeffne() {
    if (!verbindung) {
      verbindung = new Promise((fertig, fehler) => {
        const anfrage = indexedDB.open(DB_NAME, 1);
        anfrage.onupgradeneeded = () => anfrage.result.createObjectStore(TABELLE);
        anfrage.onsuccess = () => fertig(anfrage.result);
        anfrage.onerror = () => fehler(anfrage.error);
      });
      verbindung.catch(() => { verbindung = null; });
    }
    return verbindung;
  }

  /** Führt eine Aktion in einer Transaktion aus und wartet auf deren Abschluss. */
  async function transaktion(modus, aktion) {
    const db = await oeffne();
    return new Promise((fertig, fehler) => {
      const tx = db.transaction(TABELLE, modus);
      const ergebnis = aktion(tx.objectStore(TABELLE));
      tx.oncomplete = () => fertig(ergebnis.wert);
      tx.onerror = () => fehler(tx.error);
      tx.onabort = () => fehler(tx.error);
    });
  }

  /** @param schluessel null (alles), ein Schlüssel oder eine Liste von Schlüsseln */
  function get(schluessel) {
    return transaktion('readonly', (tabelle) => {
      const ergebnis = { wert: {} };
      if (schluessel === null || schluessel === undefined) {
        const anfrage = tabelle.openCursor();
        anfrage.onsuccess = () => {
          const zeiger = anfrage.result;
          if (!zeiger) return;
          ergebnis.wert[zeiger.key] = zeiger.value;
          zeiger.continue();
        };
      } else {
        for (const name of [].concat(schluessel)) {
          const anfrage = tabelle.get(name);
          anfrage.onsuccess = () => {
            if (anfrage.result !== undefined) ergebnis.wert[name] = anfrage.result;
          };
        }
      }
      return ergebnis;
    });
  }

  function set(werte) {
    return transaktion('readwrite', (tabelle) => {
      for (const [name, wert] of Object.entries(werte)) tabelle.put(wert, name);
      return { wert: undefined };
    });
  }

  function remove(schluessel) {
    return transaktion('readwrite', (tabelle) => {
      for (const name of [].concat(schluessel)) tabelle.delete(name);
      return { wert: undefined };
    });
  }

  AC.speicher = { get, set, remove };
})();
