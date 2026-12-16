/**
 * Liest die gerade geöffnete Anzeige aus und liefert ein AdData-Objekt.
 * Reihenfolge: eingebettete JSON-Daten (Astro-Inseln) vor DOM-Selektoren.
 * Fehlende Felder sind null – die Funktion wirft nie.
 *
 * AdData:
 * {
 *   anzeigenId, url, titel, preisCent, preisTyp: 'festpreis'|'vb'|'zu_verschenken'|null,
 *   beschreibung, bilder: string[]|null, kategorie: string[]|null, kategorieId, plz, ort,
 *   verkaeufer: { id, name, gewerblich, impressum, aktivSeit: 'JJJJ-MM-TT', anzeigenOnline, bewertungen },
 *   eingestellt: 'JJJJ-MM-TT' (Einstelldatum), preisVorherCent (durchgestrichener früherer Preis),
 *   abzeichen: string[]|null,   // [] = nachweislich keine, null = nicht lesbar
 *   versandMoeglich, nurAbholung, sicherBezahlen
 * }
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});

  // Dekodierte Inseln zwischenspeichern, die props sind groß (> 100 kB)
  const inselCache = new WeakMap();

  /** Führt fn aus und liefert bei Fehlern oder leeren Werten null. */
  function sicher(fn) {
    try {
      const wert = fn();
      if (wert === undefined || wert === '' || (typeof wert === 'number' && !Number.isFinite(wert))) return null;
      return wert;
    } catch {
      return null;
    }
  }

  /** Erster Wert, der nicht null ist. */
  function ersterWert(...funktionen) {
    for (const fn of funktionen) {
      const wert = sicher(fn);
      if (wert !== null) return wert;
    }
    return null;
  }

  const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');

  function anzeigenIdAusUrl(url) {
    return sicher(() => new URL(url).pathname.match(AC.selectors.anzeigenPfad)?.[1] ?? null);
  }

  /* ---------- Eingebettete JSON-Daten ---------- */

  /** Astro serialisiert Werte als [Typ, Wert]. 0 = Wert/Objekt, 1 = Array. */
  function dekodiere(eintrag) {
    if (!Array.isArray(eintrag)) return eintrag;
    const [typ, wert] = eintrag;
    if (typ === 1 && Array.isArray(wert)) return wert.map(dekodiere);
    if (typ === 0 && wert && typeof wert === 'object' && !Array.isArray(wert)) return dekodiereObjekt(wert);
    return wert;
  }

  function dekodiereObjekt(objekt) {
    const ergebnis = {};
    for (const [schluessel, wert] of Object.entries(objekt)) ergebnis[schluessel] = dekodiere(wert);
    return ergebnis;
  }

  function leseInsel(element) {
    const roh = element.getAttribute('props');
    const alt = inselCache.get(element);
    if (alt && alt.roh === roh) return alt.daten;
    const daten = sicher(() => dekodiereObjekt(JSON.parse(roh)));
    inselCache.set(element, { roh, daten });
    return daten;
  }

  /** Sucht die Anzeigendaten, die zur Anzeigen-ID passen (wichtig nach SPA-Navigation). */
  function leseJson(doc, anzeigenId) {
    const { insel, anzeigenMerkmal, bewertungsMerkmal } = AC.selectors.json;
    let anzeige = null;
    let bewertung = null;
    for (const element of doc.querySelectorAll(insel)) {
      const roh = element.getAttribute('props') || '';
      const hatBewertung = roh.includes(bewertungsMerkmal);
      if (!(roh.includes(anzeigenMerkmal) && (!anzeige || (hatBewertung && !bewertung)))) continue;
      const props = leseInsel(element);
      const daten = props?.data;
      if (!daten || (anzeigenId && String(daten.id) !== anzeigenId)) continue;
      anzeige = anzeige || daten;
      if (props.userReputationData) bewertung = props.userReputationData;
      if (anzeige && bewertung) break;
    }
    return { anzeige, bewertung };
  }

  /* ---------- Einzelne Felder ---------- */

  /** "1.234,50 €" → 123450 */
  function euroTextZuCent(wert) {
    const treffer = String(wert).match(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/);
    if (!treffer) return null;
    const euro = Number(treffer[1].replace(/\./g, ''));
    const cent = Number((treffer[2] || '0').padEnd(2, '0'));
    return euro * 100 + cent;
  }

  function lesePreis(doc, json) {
    const s = AC.selectors;
    if (json?.price && json.priceEnabled !== false) {
      const art = String(json.price.type || '').toUpperCase();
      const betrag = Number(json.price.amount);
      if (/GIVE_?AWAY|FREE/.test(art)) return { preisCent: 0, preisTyp: 'zu_verschenken' };
      const preisTyp = art === 'NEGOTIABLE' ? 'vb' : art === 'FIXED' ? 'festpreis' : null;
      const preisCent = Number.isFinite(betrag) && betrag > 0 ? Math.round(betrag * 100) : null;
      if (preisTyp || preisCent !== null) return { preisCent, preisTyp };
    }
    const anzeigeText = text(doc.querySelector(s.preis));
    if (/verschenken/i.test(anzeigeText)) return { preisCent: 0, preisTyp: 'zu_verschenken' };
    let preisCent = euroTextZuCent(anzeigeText);
    if (preisCent === null) {
      const meta = Number.parseFloat(doc.querySelector(s.preisMeta)?.getAttribute('content'));
      if (Number.isFinite(meta) && meta > 0) preisCent = Math.round(meta * 100);
    }
    const preisTyp = /\bVB\b/.test(anzeigeText) ? 'vb' : preisCent !== null ? 'festpreis' : null;
    return { preisCent, preisTyp };
  }

  /** Einstelldatum der Anzeige als 'JJJJ-MM-TT' oder null. */
  function leseEingestellt(doc, json) {
    return ersterWert(
      () => datumZuIso(json.formattedCreationDate),
      () => [...doc.querySelectorAll(AC.selectors.eingestellt)].map((el) => datumZuIso(text(el))).find(Boolean),
    );
  }

  /** Früherer (gesenkter) Preis in Cent, nur wenn er über dem aktuellen liegt, sonst null. */
  function lesePreisVorher(doc, json, preisCent) {
    const vorher = ersterWert(
      () => {
        const betrag = Number(json.startingPrice.amount);
        return betrag > 0 ? Math.round(betrag * 100) : null;
      },
      () => euroTextZuCent(text(doc.querySelector(AC.selectors.alterPreis))),
    );
    return vorher > 0 && preisCent > 0 && vorher > preisCent ? vorher : null;
  }

  function leseTitel(doc, json) {
    return ersterWert(
      () => json.title.trim(),
      () => {
        const el = doc.querySelector(AC.selectors.titel).cloneNode(true);
        el.querySelectorAll(AC.selectors.titelZusaetze).forEach((kind) => kind.remove());
        return text(el);
      },
    );
  }

  function leseBeschreibung(doc, json) {
    const saeubern = (wert) => wert.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').trim();
    return ersterWert(
      () => saeubern(json.description.replace(/<br\s*\/?>/gi, '\n')),
      () => {
        const el = doc.querySelector(AC.selectors.beschreibung).cloneNode(true);
        el.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
        return saeubern(el.textContent);
      },
    );
  }

  /** Setzt die Größenregel einer Bild-URL. Fremde URLs ergeben null. */
  function bildUrlMitRegel(url, regel) {
    const { host, groessenParameter } = AC.selectors.bild;
    if (typeof url !== 'string' || !host.test(url)) return null;
    return url.replace(groessenParameter, (_, anfang, format) => `${anfang}${regel}.${format}`);
  }

  /** Bringt eine Bild-URL auf die größte Auflösung. */
  const groessteBildUrl = (url) => bildUrlMitRegel(url, AC.selectors.bild.groessteRegel);

  function leseBilder(doc, json) {
    const ausListe = (urls) => {
      const eindeutig = [...new Set(urls.map(groessteBildUrl).filter(Boolean))];
      return eindeutig.length ? eindeutig : null;
    };
    return ersterWert(
      () => ausListe(json.imageDetails.imageList.map((b) => b.xxLargeUrl || b.xLargeUrl || b.largeUrl)),
      () => ausListe([...doc.querySelectorAll(AC.selectors.galerieBilder)]
        .map((img) => img.getAttribute('src') || img.getAttribute('data-src'))),
    );
  }

  function leseKategorie(doc, json) {
    return ersterWert(
      () => {
        const namen = [...doc.querySelectorAll(AC.selectors.kategorie)]
          .map(text)
          .filter((name) => name && !AC.selectors.kategorieStartseite.test(name));
        return namen.length ? namen : null;
      },
      () => {
        const info = json.categoryInformation;
        const namen = [info.localizedParentCategoryName, info.localizedCategoryName].filter(Boolean);
        return namen.length ? namen : null;
      },
    );
  }

  /** Nummer der Kategorie (für die Suche in derselben Kategorie) oder null. */
  function leseKategorieId(doc, json, url) {
    const s = AC.selectors;
    return ersterWert(
      () => Number(json.categoryInformation.categoryId),
      () => {
        const nummern = [...doc.querySelectorAll(s.kategorieLinks)]
          .map((a) => a.getAttribute('href').match(s.kategorieIdAusLink)?.[1]).filter(Boolean);
        return nummern.length ? Number(nummern[nummern.length - 1]) : null;
      },
      () => Number(new URL(url).pathname.match(s.kategorieIdAusPfad)[1]),
    );
  }

  function leseOrt(doc, json) {
    const roh = ersterWert(
      () => text(doc.querySelector(AC.selectors.ort)),
      () => json.locationSearchParameters.location,
    );
    if (!roh) return { plz: null, ort: null };
    const treffer = roh.match(/^(\d{5})\s*(.*)$/);
    return treffer ? { plz: treffer[1], ort: treffer[2] || null } : { plz: null, ort: roh };
  }

  /** "30.04.2018" → "2018-04-30" */
  function datumZuIso(wert) {
    const treffer = String(wert).trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (!treffer) return null;
    const [, tag, monat, jahr] = treffer;
    return `${jahr}-${monat.padStart(2, '0')}-${tag.padStart(2, '0')}`;
  }

  function leseVerkaeufer(doc, json, bewertung) {
    const s = AC.selectors.profil;
    const box = doc.querySelector(s.box);
    const boxText = text(box);
    const details = json?.userDetails;
    const gewerblich = ersterWert(
      () => (typeof details.commercial === 'boolean' ? details.commercial : null),
      () => (s.gewerblich.test(boxText) ? true : s.privat.test(boxText) ? false : null),
    );
    return {
      // Nutzernummer, um in Suchergebnissen denselben Verkäufer zu erkennen
      id: ersterWert(
        () => String(details.userId).match(/^\d+$/)[0],
        () => doc.querySelector(s.name).getAttribute('href').match(/userId=(\d+)/)[1],
      ),
      name: ersterWert(() => details.contactName.trim(), () => text(doc.querySelector(s.name))),
      gewerblich,
      impressum: sicher(() => (typeof json.imprint === 'string' ? json.imprint.trim().length > 0 : null)),
      aktivSeit: ersterWert(
        () => datumZuIso(details.userSince),
        () => datumZuIso(boxText.match(s.aktivSeit)[1]),
      ),
      anzeigenOnline: sicher(() => {
        const treffer = text(doc.querySelector(s.anzeigenOnline)).match(/\d[\d.]*/);
        return treffer ? Number(treffer[0].replace(/\./g, '')) : null;
      }),
      bewertungen: sicher(() => Number(bewertung.total.ratingReviewCount)),
    };
  }

  function leseAbzeichen(doc, json) {
    const s = AC.selectors.profil;
    const box = doc.querySelector(s.box);
    const ausDom = box
      ? [...new Set([...doc.querySelectorAll(s.abzeichen)].map(text).filter((t) => s.abzeichenText.test(t)))]
      : [];
    if (ausDom.length) return ausDom;

    const ausJson = sicher(() => {
      const namen = { rating: 'Zufriedenheit', friendliness: 'Freundlich', reliability: 'Zuverlässig' };
      return json.imageDetails.userBadges.map((a) => namen[a.name] || a.name).filter(Boolean);
    });
    if (ausJson) return ausJson;
    // Profilbox sichtbar, aber ohne Abzeichen → es gibt keine
    return box && s.aktivSeit.test(text(box)) ? [] : null;
  }

  function leseVersand(doc, json) {
    const s = AC.selectors.versand;
    const quellen = [
      sicher(() => json.localizedAttributesForLeftColumn.find((a) => s.attributName.test(a.localizedName)).localizedValue),
      sicher(() => json.shippingHeader),
      sicher(() => text(doc.querySelector(AC.selectors.versandText))),
    ];
    for (const quelle of quellen) {
      if (!quelle) continue;
      if (s.nurAbholung.test(quelle)) return { versandMoeglich: false, nurAbholung: true };
      if (s.moeglich.test(quelle)) return { versandMoeglich: true, nurAbholung: false };
    }
    return { versandMoeglich: null, nurAbholung: null };
  }

  /**
   * Zustand aus den Merkmalen: 'neu' | 'sehr_gut' | 'gut' | 'in_ordnung' | 'defekt' | null (fehlt oder unbekannt).
   */
  function leseZustand(doc, json) {
    const s = AC.selectors.zustand;
    const einordnen = (wert) => {
      const sauber = String(wert ?? '').replace(/\s+/g, ' ').trim();
      return sauber ? (s.werte.find(([, muster]) => muster.test(sauber))?.[0] ?? null) : null;
    };
    const ausJson = sicher(() => [...(json.localizedAttributes || []), ...(json.localizedAttributesForLeftColumn || [])]
      .find((a) => s.attributName.test(String(a.localizedName).trim())).localizedValue);
    if (ausJson) return einordnen(ausJson);
    for (const zeile of doc.querySelectorAll(s.zeilen)) {
      const wertEl = zeile.querySelector(s.wert);
      if (!wertEl) continue;
      // Name = Zeile ohne den Wert (steht im älteren Layout als Text davor, im neuen in einem eigenen span)
      const name = text(zeile).slice(0, Math.max(0, text(zeile).length - text(wertEl).length)).trim();
      if (name && s.attributName.test(name)) return einordnen(text(wertEl));
    }
    return null;
  }

  function leseSicherBezahlen(doc, json) {
    return ersterWert(
      () => (typeof json.securePayment === 'boolean' ? json.securePayment : null),
      () => {
        const { container, text: muster } = AC.selectors.sicherBezahlen;
        const inhalt = [...doc.querySelectorAll(container)].map(text).join(' ');
        return muster.test(inhalt) ? true : null;
      },
    );
  }

  /* ---------- Gesamte Anzeige ---------- */

  /**
   * @returns {object|null} null, wenn keine Anzeigenseite oder die Seite noch nicht
   *   zur aufgerufenen Anzeige passt (z. B. mitten in einer SPA-Navigation).
   */
  function leseAnzeige(doc, url) {
    const urlId = anzeigenIdAusUrl(url);
    if (!urlId) return null;

    const { anzeige: json, bewertung } = sicher(() => leseJson(doc, urlId)) || { anzeige: null, bewertung: null };
    const domId = sicher(() => text(doc.querySelector(AC.selectors.anzeigenIdBox)).match(/\d{6,}/)[0]);

    // Steht im DOM noch eine andere Anzeige, wird nichts gelesen.
    if (domId && domId !== urlId) return null;
    if (!json && !domId) return null;

    const titel = leseTitel(doc, json);
    if (!titel) return null;

    const preis = sicher(() => lesePreis(doc, json)) || { preisCent: null, preisTyp: null };
    return {
      anzeigenId: urlId,
      url: sicher(() => { const u = new URL(url); return u.origin + u.pathname; }),
      titel,
      ...preis,
      preisVorherCent: sicher(() => lesePreisVorher(doc, json, preis.preisCent)),
      eingestellt: sicher(() => leseEingestellt(doc, json)),
      beschreibung: leseBeschreibung(doc, json),
      bilder: leseBilder(doc, json),
      kategorie: leseKategorie(doc, json),
      kategorieId: leseKategorieId(doc, json, url),
      ...(sicher(() => leseOrt(doc, json)) || { plz: null, ort: null }),
      verkaeufer: sicher(() => leseVerkaeufer(doc, json, bewertung)) || {
        id: null, name: null, gewerblich: null, impressum: null, aktivSeit: null, anzeigenOnline: null, bewertungen: null,
      },
      abzeichen: sicher(() => leseAbzeichen(doc, json)),
      ...(sicher(() => leseVersand(doc, json)) || { versandMoeglich: null, nurAbholung: null }),
      sicherBezahlen: leseSicherBezahlen(doc, json),
      zustand: sicher(() => leseZustand(doc, json)),
    };
  }

  AC.parser = { leseAnzeige, anzeigenIdAusUrl, euroTextZuCent, groessteBildUrl, bildUrlMitRegel, dekodiereObjekt };
})();
