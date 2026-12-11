/**
 * „Was jetzt?“ – kurze, konkrete Tipps zu einer gelben oder roten Einschätzung.
 * Ordnet die Gründe (Regel-IDs aus core/rules.js) Tipp-Texten zu (Schlüssel in den messages.json unter _locales).
 * Höchstens 3 Tipps, schwerster Grund zuerst, keine doppelten; ohne passenden Grund ein allgemeiner Tipp.
 * Bei Grün gibt es keine Tipps.
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});

  const MAX_TIPPS = 3;
  const ALLGEMEIN = 'tippAllgemein';

  /** Regel-ID → Tipp-Schlüssel */
  const TIPPS = {
    'freunde-familie': 'tippFreundeFamilie',
    'deckel-freunde-familie': 'tippFreundeFamilie',
    'kontakt-im-text': 'tippChat',
    'link-im-text': 'tippLink',
    vorkasse: 'tippVorkasse',
    kaution: 'tippVorkasse',
    'preis-auffaellig': 'tippBeweisfoto',
    'deckel-preis-extrem': 'tippBeweisfoto',
    'gehacktes-konto': 'tippBeweisfoto',
    'deckel-neuware-altes-konto': 'tippBeweisfoto',
    'verkaeufer-ploetzlich': 'tippBeweisfoto',
    'nur-herstellerfoto': 'tippBeweisfoto',
    'foto-fremder-verkaeufer': 'tippVergleichen',
    'text-fremder-verkaeufer': 'tippVergleichen',
    textbaustein: 'tippVergleichen',
    'abhol-versand-muster': 'tippAbholung',
    'abhol-versand-zeitdruck': 'tippAbholung',
    zeitdruck: 'tippZeitdruck',
    mitleid: 'tippZeitdruck',
    'konto-sehr-neu': ALLGEMEIN,
    'neues-konto-geraete': ALLGEMEIN,
    formulierungen: ALLGEMEIN,
    'schlechte-bewertung': ALLGEMEIN,
  };

  /**
   * Tipp-Schlüssel zu einem Ergebnis von rules.bewerte.
   * @param ergebnis { ampel, gruende: [{ id, punkte }] }
   * @returns string[] (leer bei Grün bzw. ohne Ergebnis)
   */
  function fuer(ergebnis) {
    if (!ergebnis || !['gelb', 'rot'].includes(ergebnis.ampel)) return [];
    // Schwerster Grund zuerst; Deckel-Zeilen (0 Punkte) zählen nach den Gründen mit Punkten
    const gruende = [...(ergebnis.gruende || [])]
      .filter((g) => g && typeof g.id === 'string' && g.punkte >= 0)
      .map((g, i) => ({ g, i }))
      .sort((a, b) => b.g.punkte - a.g.punkte || a.i - b.i)
      .map(({ g }) => g);
    const tipps = [];
    for (const g of gruende) {
      const tipp = TIPPS[g.id];
      if (tipp && !tipps.includes(tipp)) tipps.push(tipp);
      if (tipps.length === MAX_TIPPS) break;
    }
    return tipps.length ? tipps : [ALLGEMEIN];
  }

  AC.tipps = { fuer, TIPPS, ALLGEMEIN, MAX_TIPPS };
})();
