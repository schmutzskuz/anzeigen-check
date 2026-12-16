/**
 * dHash (64 Bit) für Fotos: Bild auf 9×8 Graustufen verkleinern, in jeder Zeile
 * benachbarte Pixel vergleichen. Ergebnis: 16-stelliger Hex-String.
 * Gleiches Bild = Hamming-Distanz ≤ 8, bei Fotos mit einfacher Struktur ≤ 6, bei sehr einfacher ≤ 4
 * (siehe paarZaehlt).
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
  // Gleiches Foto bis zu diesem Abstand (wie MAX_ABSTAND_BILD im Backend). Seit Erweiterung 1.6.0 /
  // App 1.7.0 8 statt 10: Bestätigte echte Treffer lagen bei 0–1, verschiedene Fotos schon ab 5
  // (RAM-Riegel und Radiowecker bei 10).
  const MAX_ABSTAND = 8;
  // Einfache Bildstruktur (heller Gegenstand mittig vor gleichmäßigem Hintergrund): höchstens so
  // viele Bit-Wechsel innerhalb der 8 Zeilen. Solche Hashes ähneln sich, egal was abgebildet ist
  // (gemessen: Thermomix-Zubehör, Game Boy und Gaming-PC lagen bei Abstand 7–10). Median echter
  // Fotos: etwa 21 Wechsel. Gleiche Regel in backend/src/Matcher.php.
  const EINFACH_MAX_WECHSEL = 16;
  const EINFACH_MAX_ABSTAND = 6;
  // Sehr einfache Struktur (z. B. Gerät auf weißer Fläche): Mini-PC und DVD lagen bei 5, Notebook und
  // Fremdfoto bei 6, Jacke und Gaming-PC bei 6 (11–12 Wechsel). Deshalb dort nur bis Abstand 4.
  const SEHR_EINFACH_MAX_WECHSEL = 12;
  const SEHR_EINFACH_MAX_ABSTAND = 4;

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

  // Produktbild: Der Rand (je Seite 5 % der Bildgröße) ist fast überall gleichfarbig,
  // typisch für Herstellerfotos auf weißem oder einfarbigem Hintergrund.
  const RAND_ANTEIL = 0.05;
  const RAND_TOLERANZ = 24;   // Farbabstand (RGB) zum mittleren Randton
  const RAND_GLEICH_AB = 0.92; // Anteil der Randpixel, die so nah am Mittel liegen

  /** Anteil der Randpixel nahe am mittleren Randton (0 … 1). */
  function randGleichheit(pixel, breite, hoehe) {
    const rx = Math.max(1, Math.round(breite * RAND_ANTEIL));
    const ry = Math.max(1, Math.round(hoehe * RAND_ANTEIL));
    const imRand = (x, y) => x < rx || x >= breite - rx || y < ry || y >= hoehe - ry;
    // In großen Bildern genügt jeder zweite Pixel
    const schritt = breite * hoehe > 400000 ? 2 : 1;
    let n = 0;
    const summe = [0, 0, 0];
    for (let y = 0; y < hoehe; y += schritt) {
      for (let x = 0; x < breite; x += schritt) {
        if (!imRand(x, y)) continue;
        const i = (y * breite + x) * 4;
        summe[0] += pixel[i]; summe[1] += pixel[i + 1]; summe[2] += pixel[i + 2];
        n++;
      }
    }
    if (!n) return 0;
    const mittel = summe.map((s) => s / n);
    let nah = 0;
    for (let y = 0; y < hoehe; y += schritt) {
      for (let x = 0; x < breite; x += schritt) {
        if (!imRand(x, y)) continue;
        const i = (y * breite + x) * 4;
        const d = Math.hypot(pixel[i] - mittel[0], pixel[i + 1] - mittel[1], pixel[i + 2] - mittel[2]);
        if (d <= RAND_TOLERANZ) nah++;
      }
    }
    return nah / n;
  }

  const istProduktbildPixel = (pixel, breite, hoehe) => randGleichheit(pixel, breite, hoehe) >= RAND_GLEICH_AB;

  /** @param {Blob} blob Bilddatei */
  async function istProduktbild(blob) {
    const bild = await createImageBitmap(blob);
    try {
      const leinwand = new OffscreenCanvas(bild.width, bild.height);
      const kontext = leinwand.getContext('2d', { willReadFrequently: true });
      kontext.fillStyle = '#fff';
      kontext.fillRect(0, 0, bild.width, bild.height);
      kontext.drawImage(bild, 0, 0);
      return istProduktbildPixel(kontext.getImageData(0, 0, bild.width, bild.height).data, bild.width, bild.height);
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

  /** Bit-Wechsel innerhalb der 8 Zeilen (je Zeile 8 Bit, 7 Nachbarpaare). */
  function bitWechsel(hex) {
    let wechsel = 0;
    for (let zeile = 0; zeile < 8; zeile++) {
      const bits = parseInt(hex.slice(zeile * 2, zeile * 2 + 2), 16);
      // Nachbarbits vergleichen: x XOR (x >> 1), nur die unteren 7 Paare
      let x = (bits ^ (bits >> 1)) & 0x7f;
      while (x) {
        wechsel += x & 1;
        x >>= 1;
      }
    }
    return wechsel;
  }

  /** true bei einfacher Bildstruktur (höchstens EINFACH_MAX_WECHSEL Bit-Wechsel). */
  const istEinfach = (hex) => /^[0-9a-f]{16}$/.test(hex) && bitWechsel(hex) <= EINFACH_MAX_WECHSEL;

  /** Höchster Abstand für ein einzelnes Foto nach seiner Bildstruktur (ungültiger Hash = normal). */
  const grenzeFuer = (hex) => (/^[0-9a-f]{16}$/.test(hex) ? grenzeFuerWechsel(bitWechsel(hex)) : MAX_ABSTAND);

  /** Dasselbe aus der Zahl der Bit-Wechsel (für Rückmeldungen, die nur diese Zahl kennen). */
  function grenzeFuerWechsel(wechsel) {
    if (wechsel <= SEHR_EINFACH_MAX_WECHSEL) return SEHR_EINFACH_MAX_ABSTAND;
    return wechsel <= EINFACH_MAX_WECHSEL ? EINFACH_MAX_ABSTAND : MAX_ABSTAND;
  }

  /** Höchster Abstand, bis zu dem zwei Fotos als gleich gelten (das einfachere der beiden entscheidet). */
  const maxAbstand = (a, b) => Math.min(grenzeFuer(a), grenzeFuer(b));

  /** Zählen die beiden Fotos als gleich? */
  const paarZaehlt = (a, b) => distanz(a, b) <= maxAbstand(a, b);

  AC.bildHash = {
    dHashAusBlob, dHashAusPixeln, istAussagekraeftig, distanz, istProduktbild, istProduktbildPixel, randGleichheit,
    bitWechsel, istEinfach, grenzeFuer, grenzeFuerWechsel, maxAbstand, paarZaehlt, MAX_ABSTAND, EINFACH_MAX_WECHSEL, EINFACH_MAX_ABSTAND,
    SEHR_EINFACH_MAX_WECHSEL, SEHR_EINFACH_MAX_ABSTAND,
  };
})();
