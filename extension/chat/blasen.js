'use strict';
// Bildadapter nach app/test/Blasen.java. Nur Flächenmerkmale weitergeben,
// die Entscheidung über Rollen und Nachrichten trifft das gemeinsame chatbilder.js.
function flaechen(bild) {
  const { width: w, height: h, data } = bild;
  const pixel = (x, y) => (y * w + x) * 4;
  const grau = i => (data[i] + 2 * data[i + 1] + data[i + 2]) >> 2;
  const rand = [];
  for (let i = 0; i < 32; i++) {
    const y = Math.floor((2 * i + 1) * h / 64), x = Math.floor(w / 100);
    rand.push(grau(pixel(x, y)), grau(pixel(w - 1 - x, y)));
  }
  const grund = rand.sort((a, b) => a - b)[32];
  function farbe(i) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (g >= 145 && g - r >= 12 && g - b >= 65 && r - b >= 18) return 1;
    if (Math.max(r, g, b) - Math.min(r, g, b) > 20) return 0;
    const hell = grau(i);
    if (grund <= 55 && hell - grund >= 10 && hell - grund <= 72 && hell <= 95) return 2;
    return grund >= 190 && hell >= 155 && Math.abs(hell - grund) >= 9 ? 3 : 0;
  }
  const s = Math.ceil(w / 360), nx = Math.ceil(w / s), ny = Math.ceil(h / s);
  const raster = new Uint8Array(nx * ny), stapel = new Int32Array(nx * ny);
  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) raster[y * nx + x] = farbe(pixel(x * s, y * s));
  }
  const blasen = [], karten = [];
  for (let start = 0; start < raster.length; start++) {
    const typ = raster[start];
    if (!typ) continue;
    let l = nx, r = 0, o = ny, u = 0, n = 0;
    function besuche(p) {
      if (raster[p] !== typ) return;
      raster[p] = 0;
      stapel[n++] = p;
    }
    besuche(start);
    for (let i = 0; i < n; i++) {
      const p = stapel[i], x = p % nx, y = Math.floor(p / nx);
      l = Math.min(l, x); r = Math.max(r, x + 1);
      o = Math.min(o, y); u = Math.max(u, y + 1);
      if (x) besuche(p - 1);
      if (x + 1 < nx) besuche(p + 1);
      besuche(p - nx);
      besuche(p + nx);
    }
    const anteil = n / ((r - l) * (u - o)), breite = (r - l) / nx;
    if (u - o < .04 * nx || breite < .09) continue;
    const box = { links: l * s, rechts: Math.min(w, r * s), oben: o * s, unten: Math.min(h, u * s) };
    if (breite > .85) {
      if (l / nx <= .085 && r / nx >= .915 && anteil >= .30 && karten.length < 128) {
        karten.push({ ...box, taste: typ === 1 });
      }
      continue;
    }
    if (anteil < .44 || blasen.length >= 512) continue;
    const anker = typ === 1 ? r / nx >= .91 && l / nx >= .18 : l / nx >= .025 && l / nx <= .23 && r / nx <= .82;
    const sicherheit = (grund <= 55 && typ !== 3 ? 35 : 0) + (anker ? 35 : 0) +
      (anteil >= .58 ? 15 : 0) + (l && r < nx && o && u < ny ? 15 : 0);
    blasen.push({ ...box, sicherheit, farbe: ['', 'gruen', 'grau', 'hell'][typ] });
  }
  // Wie auf Android nur bestätigte Avatar-Kreise außerhalb der Blase
  // im OCR-Eingang maskieren. Das Originalbild bleibt unverändert.
  for (const b of blasen) {
    if (b.farbe !== 'grau' || b.links < w * .115 || b.links > w * .17 || b.unten >= h) continue;
    const radius = Math.round(w * .049), x = Math.floor(b.links / 2);
    if (x <= radius || b.unten < 2 * radius) continue;
    for (let delta = 0; delta <= radius / 3; delta += Math.max(1, radius >> 3)) {
      const y = b.unten - radius + delta;
      if (y + radius >= h || grau(pixel(0, y)) > 55) continue;
      let treffer = 0;
      for (let i = 0; i < 12; i++) {
        const winkel = Math.PI * i / 6;
        const p = pixel(x + Math.round(.78 * radius * Math.cos(winkel)), y + Math.round(.78 * radius * Math.sin(winkel)));
        if (grau(p) >= 80 && grau(p) <= 175 && Math.abs(data[p] - data[p + 2]) < 22) treffer++;
      }
      if (treffer < 10) continue;
      const dunkel = (dx, dy) => [-1, 1].every(v => grau(pixel(x + v * Math.floor(dx * radius), y + Math.trunc(dy * radius))) <= 55);
      if (!dunkel(.88, -.88) || !dunkel(.88, .88) || !dunkel(.91, -.65)) continue;
      const hintergrund = data.slice(pixel(0, y), pixel(0, y) + 4);
      for (let j = y - radius; j < b.unten; j++) {
        for (let i = x - radius; i < x + radius; i++) data.set(hintergrund, pixel(i, j));
      }
      break;
    }
  }
  return { blasen, karten };
}
