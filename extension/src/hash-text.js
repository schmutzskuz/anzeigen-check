/**
 * SimHash (64 Bit) über Wort-3-Gramme mit FNV-1a-64 als Basis-Hash.
 * Fast gleicher Text = Hamming-Distanz ≤ 10 (Schwellen stehen im Backend, Matcher.php).
 *
 * In Titeln bleiben Zahlen erhalten, damit "iPhone 12" und "iPhone 15" beim
 * Preisvergleich verschieden sind. Aus Beschreibungen werden sie entfernt, damit
 * eine Kopie mit geändertem Preis oder Datum trotzdem erkannt wird.
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});

  const FNV_START = 0xcbf29ce484222325n;
  const FNV_PRIMZAHL = 0x100000001b3n;
  const MASKE_64 = 0xffffffffffffffffn;
  const GRAMM_LAENGE = 3;
  // Kürzere Beschreibungen ("voll funktionsfähig") sind zu allgemein für einen Vergleich
  const MIN_WOERTER_BESCHREIBUNG = 15;

  const UMLAUTE = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };
  const encoder = new TextEncoder();

  /** Kleinbuchstaben, Umlaute ausgeschrieben, ohne Satzzeichen und (außer bei Titeln) ohne Zahlen. */
  function normalisiere(text, { zahlenBehalten = false } = {}) {
    return String(text ?? '')
      .normalize('NFC')
      .toLowerCase()
      .replace(/[äöüß]/g, (zeichen) => UMLAUTE[zeichen])
      .normalize('NFD')
      .replace(/\p{M}+/gu, '')
      .replace(zahlenBehalten ? /[^\p{L}\p{Nd}]+/gu : /[^\p{L}]+/gu, ' ')
      .trim();
  }

  function fnv1a64(text) {
    let hash = FNV_START;
    for (const byte of encoder.encode(text)) {
      hash = ((hash ^ BigInt(byte)) * FNV_PRIMZAHL) & MASKE_64;
    }
    return hash;
  }

  /** Wort-3-Gramme; sehr kurze Texte bilden ein einziges Gramm. */
  function gramme(woerter) {
    if (woerter.length <= GRAMM_LAENGE) return woerter.length ? [woerter.join(' ')] : [];
    return woerter.slice(0, woerter.length - GRAMM_LAENGE + 1)
      .map((_, i) => woerter.slice(i, i + GRAMM_LAENGE).join(' '));
  }

  /** @returns {string|null} 16-stelliger Hex-String, null bei leerem oder zu kurzem Text */
  function simHash(text, { minWoerter = 1, zahlenBehalten = false } = {}) {
    const normal = normalisiere(text, { zahlenBehalten });
    const woerter = normal ? normal.split(' ') : [];
    if (woerter.length < minWoerter) return null;
    const stimmen = new Int32Array(64);
    for (const gramm of gramme(woerter)) {
      let hash = fnv1a64(gramm);
      for (let bit = 0; bit < 64; bit++, hash >>= 1n) stimmen[bit] += hash & 1n ? 1 : -1;
    }
    let ergebnis = 0n;
    for (let bit = 0; bit < 64; bit++) {
      if (stimmen[bit] > 0) ergebnis |= 1n << BigInt(bit);
    }
    return ergebnis.toString(16).padStart(16, '0');
  }

  AC.textHash = {
    normalisiere,
    fnv1a64,
    simHash,
    titelHash: (titel) => simHash(titel, { zahlenBehalten: true }),
    beschreibungsHash: (beschreibung) => simHash(beschreibung, { minWoerter: MIN_WOERTER_BESCHREIBUNG }),
  };
})();
