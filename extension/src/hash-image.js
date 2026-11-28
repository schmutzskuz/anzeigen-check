/**
 * dHash (64 Bit) für Fotos: Bild auf 9×8 Graustufen verkleinern, in jeder Zeile
 * benachbarte Pixel vergleichen. Ergebnis: 16-stelliger Hex-String.
 * Gleiches Bild = Hamming-Distanz ≤ 10.
 *
 * Verkleinert wird selbst durch Mittelwerte je Feld, nicht durch den Browser:
 * Chrome und Firefox skalieren unterschiedlich, die Hashes in der Datenbank
 * sollen aber unabhängig vom Browser vergleichbar sein.
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});

  const BREITE = 9;
  const HOEHE = 8;
  // Fast einfarbige Bilder (z. B. weiße Fläche) hätten alle denselben Hash
  const MIN_BITS = 4;

  /** Mittlere Helligkeit je Feld eines 9×8-Rasters aus RGBA-Pixeldaten. */
  function graustufenRaster(pixel, breite, hoehe) {
    const raster = new Float64Array(BREITE * HOEHE);
    for (let fy = 0; fy < HOEHE; fy++) {
      const y0 = Math.floor((fy * hoehe) / HOEHE);
      const y1 = Math.max(y0 + 1, Math.floor(((fy + 1) * hoehe) / HOEHE));
      for (let fx = 0; fx < BREITE; fx++) {
        const x0 = Math.floor((fx * breite) / BREITE);
        const x1 = Math.max(x0 + 1, Math.floor(((fx + 1) * breite) / BREITE));
        let summe = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0, i = (y * breite + x0) * 4; x < x1; x++, i += 4) {
            summe += 0.299 * pixel[i] + 0.587 * pixel[i + 1] + 0.114 * pixel[i + 2];
          }
        }
        raster[fy * BREITE + fx] = summe / ((x1 - x0) * (y1 - y0));
      }
    }
    return raster;
  }

  function dHashAusPixeln(pixel, breite, hoehe) {
    const raster = graustufenRaster(pixel, breite, hoehe);
    let hash = 0n;
    for (let y = 0; y < HOEHE; y++) {
      for (let x = 0; x < BREITE - 1; x++) {
        hash = (hash << 1n) | (raster[y * BREITE + x] > raster[y * BREITE + x + 1] ? 1n : 0n);
      }
    }
    return hash.toString(16).padStart(16, '0');
  }

  /** @param {Blob} blob Bilddatei */
  async function dHashAusBlob(blob) {
    const bild = await createImageBitmap(blob);
    try {
      const leinwand = new OffscreenCanvas(bild.width, bild.height);
      const kontext = leinwand.getContext('2d', { willReadFrequently: true });
      // Transparente Bereiche weiß hinterlegen
      kontext.fillStyle = '#fff';
      kontext.fillRect(0, 0, bild.width, bild.height);
      kontext.drawImage(bild, 0, 0);
      const { data } = kontext.getImageData(0, 0, bild.width, bild.height);
      return dHashAusPixeln(data, bild.width, bild.height);
    } finally {
      bild.close();
    }
  }

  /** false bei Hashes ohne Aussagekraft, die sonst überall Treffer erzeugen würden. */
  function istAussagekraeftig(hex) {
    const einsen = BigInt(`0x${hex}`).toString(2).replace(/0/g, '').length;
    return einsen >= MIN_BITS && einsen <= 64 - MIN_BITS;
  }

  /** Hamming-Distanz zweier Hashes (Anzahl unterschiedlicher Bits). */
  const distanz = (a, b) => (BigInt(`0x${a}`) ^ BigInt(`0x${b}`)).toString(2).replace(/0/g, '').length;

  AC.bildHash = { dHashAusBlob, dHashAusPixeln, istAussagekraeftig, distanz };
})();
