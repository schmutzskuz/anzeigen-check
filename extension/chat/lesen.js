'use strict';
// Ein kurzlebiger Worker pro Auswahl. Keine Dateinamen oder Inhalte protokollieren.
importScripts('ocr/tesseract-core-lstm.js', 'blasen.js');

async function modell() {
  const tess = await TesseractCore({
    locateFile: () => 'ocr/tesseract-core-lstm.wasm',
    print() {}, printErr() {},
  });
  for (const sprache of ['deu', 'eng']) {
    const pfad = sprache + '.traineddata';
    const antwort = await fetch('ocr/' + pfad, { redirect: 'error' });
    if (!antwort.ok) throw new Error();
    tess.FS.writeFile('/' + pfad, new Uint8Array(await antwort.arrayBuffer()));
  }
  const api = new tess.TessBaseAPI();
  if (api.Init('/', 'deu+eng', tess.OEM_LSTM_ONLY)) throw new Error();
  api.SetPageSegMode(tess.PSM_SINGLE_COLUMN);
  api.SetVariable('user_defined_dpi', '300');
  return { tess, api };
}

function erkenne({ tess, api }, bild, ausgabe) {
  const { width, height, data } = bild;
  const p = tess._malloc(width * height);
  if (!p) throw new Error();
  try {
    const heap = tess.HEAPU8;
    for (let i = 0; i < data.length; i += 4) {
      heap[p + (i >> 2)] = (data[i] + 2 * data[i + 1] + data[i + 2]) >> 2;
    }
    api.SetImage(p, width, height, 1, width);
    if (api.Recognize(null)) throw new Error();
    const it = api.GetIterator(), stufe = tess.RIL_TEXTLINE;
    if (!tess.getPointer(it)) return;
    try {
      it.Begin();
      do {
        const text = it.GetUTF8Text(stufe)?.trim();
        if (text) ausgabe(it.getBoundingBox(stufe), text, it.Confidence(stufe) < 70);
      } while (it.Next(stufe));
    } finally { tess.destroy(it); }
  } finally {
    api.Clear();
    tess._free(p);
  }
}

// Größenangaben vor der teuren Dekodierung prüfen. Nur statische Rasterformate.
async function passt(datei) {
  const d = new DataView(await datei.slice(0, 262144).arrayBuffer());
  const ok = (w, h) => w >= 80 && h >= 40 && w <= 8192 && h <= 32000 && w * h <= 24000000;
  if (datei.type === 'image/png' && d.getUint32(0) === 0x89504e47) {
    return ok(d.getUint32(16), d.getUint32(20));
  }
  if (datei.type === 'image/jpeg' && d.getUint16(0) === 0xffd8) {
    for (let i = 2; i + 9 < d.byteLength && d.getUint8(i) === 255;) {
      const typ = d.getUint8(i + 1);
      if (typ === 255) { i++; continue; }
      if ([0xc0, 0xc1, 0xc2].includes(typ)) return ok(d.getUint16(i + 7), d.getUint16(i + 5));
      if (typ === 0xda) break;
      i += 2 + d.getUint16(i + 2);
    }
  }
  if (datei.type === 'image/webp' && d.getUint32(8) === 0x57454250) {
    switch (d.getUint32(12)) {
      case 0x56503820: return ok(d.getUint16(26, true) & 16383, d.getUint16(28, true) & 16383);
      case 0x5650384c: {
        const mass = d.getUint32(21, true);
        return ok(1 + (mass & 16383), 1 + ((mass >>> 14) & 16383));
      }
      case 0x56503858: return !(d.getUint8(20) & 2) &&
        ok(1 + (d.getUint32(24, true) & 0xffffff), 1 + (d.getUint32(27, true) & 0xffffff));
    }
  }
  return false;
}

// Überlappende Kacheln wie im Android-BildPlan. Eine Zeilenmitte zählt genau einmal.
async function seite(datei, ocr, budget) {
  if (!await passt(datei)) return [];
  const bitmap = await createImageBitmap(datei);
  try {
    const { width: w, height: h } = bitmap;
    if (w < 80 || h < 40 || w > 8192 || h > 32000 || w * h > 24000000) return [];
    const skala = w >= 270 && w <= 360 && h <= 1920 ? 3 : Math.min(1, 1440 / w);
    const breite = Math.round(w * skala);
    const schritt = skala === 3 ? 1152 : 1536, rand = skala === 3 ? 336 : 144;
    const hoehe = Math.round(h * skala);
    const zeilen = [];
    for (let y = 0; y < hoehe; y += schritt) {
      if (++budget.kacheln > 64) throw new Error();
      const start = Math.max(0, y - rand), ende = Math.min(hoehe, y + schritt + rand);
      const canvas = new OffscreenCanvas(breite, ende - start);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, breite, canvas.height);
      ctx.drawImage(bitmap, 0, -start, breite, hoehe);
      const bild = ctx.getImageData(0, 0, breite, canvas.height);
      const { blasen, karten } = flaechen(bild);
      const relativ = b => ({ oben: (start + b.oben) / breite, unten: (start + b.unten) / breite });
      erkenne(ocr, bild, ({ x0, x1, y0, y1 }, text, unsicher) => {
        const mitte = (y0 + y1) / 2;
        if (mitte + start < y || mitte + start >= y + schritt || x1 <= x0 || y1 <= y0) return;
        budget.zeichen += text.length;
        if (++budget.zeilen > 800 || budget.zeichen > 48000) throw new Error();
        const zeile = { text, unsicher, bildhoehe: h / w, links: x0 / breite, rechts: x1 / breite,
          oben: (start + y0) / breite, hoehe: (y1 - y0) / breite };
        const k = karten.filter(b => b.oben <= mitte && mitte < b.unten);
        const karte = k.find(b => b.taste) || k.at(-1);
        if (karte) zeile.karte = { ...relativ(karte), taste: karte.taste };
        const passend = blasen.filter(b =>
          Math.min(x1, b.rechts) - Math.max(x0, b.links) >= .66 * (x1 - x0) &&
          Math.min(y1, b.unten) - Math.max(y0, b.oben) >= .72 * (y1 - y0));
        if (passend.length === 1) {
          const [b] = passend;
          const obenOffen = b.oben === 0 && start > 0;
          const untenOffen = b.unten === canvas.height && ende < hoehe;
          zeile.blase = { ...relativ(b), links: b.links / breite, rechts: b.rechts / breite,
            farbe: b.farbe, sicherheit: b.sicherheit, obenOffen, untenOffen,
            innen: b.sicherheit === 85 && (obenOffen || untenOffen) };
        }
        zeilen.push(zeile);
      });
      canvas.width = canvas.height = 0;
    }
    return zeilen;
  } finally { bitmap.close(); }
}

self.onmessage = async ({ data }) => {
  try {
    const ocr = await modell();
    const seiten = [], budget = { kacheln: 0, zeilen: 0, zeichen: 0 };
    for (const datei of data) {
      try {
        const zeilen = await seite(datei, ocr, budget);
        // Nur im Arbeitsspeicher der aktuellen Auswahl, zum Erkennen identischer Dateien.
        const hash = zeilen.length ? new Uint8Array(await crypto.subtle.digest('SHA-256', await datei.arrayBuffer())).join('.') : '';
        seiten.push({ zeilen, hash });
      } catch { seiten.push({ zeilen: [] }); }
    }
    postMessage(seiten);
  } catch { postMessage(null); }
};
