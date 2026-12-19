/** Freiwilliger Verlauf nur für die App. Eigene Schlüssel im vorhandenen IndexedDB-Speicher. */
(() => {
  'use strict';
  const AC = globalThis.AnzeigenCheck;
  const MAXIMAL = 50;
  const DAUER = 30 * 24 * 60 * 60 * 1000;
  const SCHLUESSEL = ['verlaufAktiv', 'anzeigenVerlauf'];

  function kurzerTitel(titel) {
    // Auch im Titel können Kontaktangaben stehen. Keine Links, E-Mails oder langen Nummern übernehmen.
    const text = titel.slice(0, 512).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ')
      .replace(/(?:https?:\/\/|www\.)\S+|\S+@\S+|(?:\+?\d[ ()/.-]?){7,}/gi, '…')
      .replace(/\s+/g, ' ').trim();
    const zeichen = Array.from(text);
    return zeichen.length > 80 ? zeichen.slice(0, 79).join('') + '…' : text;
  }

  // Dasselbe feste Format beim Schreiben und beim Lesen. Den Link ausschließlich
  // aus der ID ableiten, nie einen fremden Pfad oder Suchparameter übernehmen.
  function eintrag(roh, jetzt) {
    if (!roh || typeof roh !== 'object') return null;
    const { id, titel, zeit, vertrauen, ampel, gruende } = roh;
    if (typeof id !== 'string' || !/^\d{6,12}$/.test(id) || typeof titel !== 'string'
      || !Number.isSafeInteger(zeit) || zeit <= 0 || zeit > jetzt || jetzt - zeit >= DAUER
      || !Number.isInteger(vertrauen) || vertrauen < 0 || vertrauen > 100
      || !['gruen', 'gelb', 'rot'].includes(ampel) || !Array.isArray(gruende)) return null;
    const kurz = [...new Set(gruende.filter(AC.teilen.istKurztext))].slice(0, 3);
    return { id, titel: kurzerTitel(titel), zeit, vertrauen, ampel, gruende: kurz };
  }

  function bereinige(roh, jetzt) {
    const jeAnzeige = new Map();
    for (const wert of Array.isArray(roh) ? roh : []) {
      const e = eintrag(wert, jetzt);
      if (e && (!jeAnzeige.has(e.id) || e.zeit > jeAnzeige.get(e.id).zeit)) jeAnzeige.set(e.id, e);
    }
    return [...jeAnzeige.values()].sort((a, b) => b.zeit - a.zeit).slice(0, MAXIMAL);
  }

  function erzeuge(speicher, beiAenderung, jetzt = Date.now) {
    let aktiv = false;
    let liste = [];
    let fehler = false;
    let aktuell = null;
    let kette = Promise.resolve();
    let timer;

    // Späte Teilbewertungen, Löschen und Aufräumen dürfen sich nicht überschreiben.
    function nacheinander(aktion) {
      kette = kette.then(async () => {
        try {
          await aktion();
          fehler = false;
        } catch {
          aktuell = null;
          fehler = true;
        }
        clearTimeout(timer);
        // Höchstens einen Tag planen (30 Tage übersteigen den Timerbereich).
        if (liste.length && !fehler) {
          const rest = liste.at(-1).zeit + DAUER - jetzt();
          timer = setTimeout(lade, Math.min(86400000, Math.max(0, rest)));
        }
        beiAenderung();
        return !fehler;
      });
      return kette;
    }

    async function schreibe(neu) {
      if (neu.length) await speicher.set({ anzeigenVerlauf: neu });
      else await speicher.remove('anzeigenVerlauf');
      liste = neu;
    }

    function lade() {
      return nacheinander(async () => {
        const werte = await speicher.get(SCHLUESSEL);
        aktiv = werte.verlaufAktiv === true;
        if (!aktiv) aktuell = null;
        const roh = werte.anzeigenVerlauf;
        liste = aktiv ? bereinige(roh, jetzt()) : [];
        if (roh === undefined) return;
        // Auch unerwartete Zusatzfelder und beschädigte Daten dauerhaft entfernen.
        let sauber = false;
        try { sauber = liste.length > 0 && JSON.stringify(roh) === JSON.stringify(liste); } catch { /* zyklische Daten */ }
        if (!sauber) await schreibe(liste);
      });
    }

    function schalte(an) {
      aktuell = null;
      return nacheinander(async () => {
        if (an === aktiv) return;
        if (an) await speicher.set({ verlaufAktiv: true, anzeigenVerlauf: [] });
        else await speicher.remove(SCHLUESSEL);
        aktiv = an;
        liste = [];
      });
    }

    function loesche(id) {
      if (id === undefined || aktuell?.id === id) aktuell = null;
      return nacheinander(() => schreibe(id === undefined ? [] : liste.filter((e) => e.id !== id)));
    }

    // Die Einwilligung zählt beim Start der Prüfung, nicht erst beim Eintreffen
    // der Antwort. Ein Sprachwechsel oder Neuzeichnen startet keine neue Prüfung.
    function beginne(id) {
      aktuell = null;
      if (!aktiv || fehler) return null;
      const pruefung = { id, zeit: jetzt() };
      aktuell = pruefung;
      return (titel, ergebnis) => {
        if (pruefung !== aktuell || !Array.isArray(ergebnis?.gruende)) return;
        const neu = eintrag({
          id, titel: titel ?? '', zeit: pruefung.zeit,
          vertrauen: ergebnis.vertrauen, ampel: ergebnis.ampel,
          gruende: AC.teilen.grundSchluessel(ergebnis.gruende),
        }, jetzt());
        if (!neu) return;
        const signatur = JSON.stringify(neu);
        if (pruefung.signatur === signatur) return;
        pruefung.signatur = signatur;
        return nacheinander(async () => {
          // Bereits angenommene Ergebnisse auch bei rascher Folge sichern.
          // Spätere Löschaufträge stehen dahinter in derselben Warteschlange.
          if (!aktiv) return;
          await schreibe(bereinige([neu, ...liste], jetzt()));
        });
      };
    }

    return {
      lade, beginne, schalte, loesche,
      get aktiv() { return aktiv; },
      get fehler() { return fehler; },
      get liste() { return fehler ? [] : liste; },
    };
  }

  AC.verlauf = { erzeuge, SCHLUESSEL };
})();
