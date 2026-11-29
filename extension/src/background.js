/**
 * Hintergrundskript (Chrome: Service Worker, Firefox: Event-Page):
 * lädt die Fotos der geöffneten Anzeige, bildet die Hashes und fragt das Backend.
 * Fotos und Texte verlassen den Browser nicht, nur ihre Hashes.
 * Auf Klick – oder bei einem Warnsignal einmal von selbst – sucht es außerdem auf
 * Kleinanzeigen nach ähnlichen Anzeigen und ruft die weiteren Anzeigen des Verkäufers ab.
 * Die Suchergebnisse bleiben im Browser; von den weiteren Anzeigen gehen nur die Nummern
 * und die Hashes der Vorschaubilder in einer Sammelabfrage an das Backend.
 */
'use strict';

// Chrome lädt nur diese Datei. Für Firefox trägt build.mjs die hier genannten Dateien
// als background.scripts ins Manifest ein – neue Abhängigkeiten also nur hier ergänzen.
if (typeof importScripts === 'function') {
  importScripts('ausgabe.js', 'selectors.js', 'parser.js', 'einstellungen.js', 'hash-image.js', 'hash-text.js', 'suche.js', 'verkaeufer.js');
}

(() => {
  const AC = globalThis.AnzeigenCheck;
  const api = globalThis.browser ?? globalThis.chrome;

  const PLATTFORM = 'kleinanzeigen';
  const BILD_PRAEFIX = 'https://img.kleinanzeigen.de/';
  const MAX_BILDER = 20;
  const GLEICHZEITIGE_BILDER = 4;
  const BILD_TIMEOUT_MS = 15000;
  const API_TIMEOUT_MS = 20000;
  const CACHE_PRAEFIX = 'check:';
  const CACHE_DAUER_MS = 24 * 60 * 60 * 1000;

  // Ähnliche Anzeigen: höchstens eine Suche je Anzeige (Ergebnis so lange gemerkt,
  // wie eine Anzeige üblicherweise online ist) und Mindestabstand zwischen zwei Suchen
  const SUCHE_PRAEFIX = 'suche:';
  const SUCHE_MERKEN_MS = 60 * 24 * 60 * 60 * 1000;
  const SUCHE_ABSTAND_MS = 10000;
  const SUCHE_ZEITPUNKT = 'letzteSuche';
  // Merkt, dass für eine Anzeige schon einmal automatisch gesucht wurde (auch erfolglos)
  const AUTO_PRAEFIX = 'autosuche:';
  const SUCHE_TIMEOUT_MS = 20000;
  const MAX_BILD_DISTANZ = 10; // wie MAX_DISTANZ_BILD im Backend
  // Version der Erweiterung: gespeicherte Suchergebnisse gelten nur für dieselbe Version
  const STAND = api.runtime.getManifest().version;

  // Weitere Anzeigen des Verkäufers: höchstens ein Abruf je Verkäufer, Ergebnis 24 h gemerkt.
  // Es gelten dieselben Sperren wie bei der Suche (gemeinsamer Mindestabstand).
  const VERKAEUFER_PRAEFIX = 'verkaeufer:';
  const AUTO_VERKAEUFER_PRAEFIX = 'autoverkaeufer:';
  const VERKAEUFER_MERKEN_MS = 24 * 60 * 60 * 1000;
  const MAX_SAMMEL = 50; // Hashes bzw. Anzeigen-IDs je Sammelabfrage, wie im Backend
  // Satz-Fingerabdrücke: Ergebnis 24 h je Anzeige; Textauszüge anderer Anzeigen (Suche,
  // Verkäuferliste) gehen nur mit "Anonyme Hashes teilen" mit, je Anfrage höchstens 40
  const SAETZE_PRAEFIX = 'saetze:';
  // Preisvergleich automatisch: Suchergebnisse je Anfrage (normalisierte Suchwörter + Kategorie)
  // 24 h lokal; weitere Anzeigen mit derselben Anfrage nutzen sie ohne neuen Abruf
  const ANFRAGE_PRAEFIX = 'anfrage:';
  const ANFRAGE_MERKEN_MS = 24 * 60 * 60 * 1000;
  // Ab so vielen Vergleichspreisen wird der eigene Marktpreis mit anderen geteilt
  const MARKT_MIN_ANZAHL = 5;
  const MAX_ANDERE_AUSZUEGE = 40;
  const MAX_SAETZE_JE_AUSZUG = 8;

  /**
   * Fehler, die im Panel übersetzt angezeigt werden: { schluessel, werte } für eigene Texte,
   * { text } für Meldungen des Servers (die sind deutsch).
   */
  class Meldung extends Error {
    constructor(schluessel, werte = [], text = null) {
      super(text || schluessel);
      this.meldung = text ? { text } : { schluessel, werte: [].concat(werte) };
    }
  }
  const alsMeldung = (fehler) => fehler?.meldung ?? { text: String(fehler?.message ?? fehler) };

  // Gleiche Anzeige in zwei Tabs → nur eine Anfrage
  const laufend = new Map();
  const laufendeSuchen = new Map();
  const laufendeVerkaeufer = new Map();
  const laufendeAbgleiche = new Map();
  const laufendeSaetze = new Map();
  // Reiht die Prüfung des Mindestabstands auf, damit zwei Klicks nicht gleichzeitig durchrutschen
  let suchSperre = Promise.resolve();

  async function sha256Hex(text) {
    const puffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(puffer), (b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function bildHash(url) {
    if (!url.startsWith(BILD_PRAEFIX)) throw new Error('Unerwartete Bildadresse');
    const antwort = await fetch(url, {
      credentials: 'omit',
      cache: 'force-cache', // die Galerie hat das Bild meist schon geladen
      signal: AbortSignal.timeout(BILD_TIMEOUT_MS),
    });
    if (!antwort.ok) throw new Error(`Bild: HTTP ${antwort.status}`);
    return AC.bildHash.dHashAusBlob(await antwort.blob());
  }

  /**
   * Hasht Bilder mit begrenzter Parallelität; die Reihenfolge bleibt erhalten.
   * @returns jeHash: je URL der Hash oder null (nicht ladbar, ohne Aussagekraft, keine URL)
   */
  async function bildHashes(urls) {
    const jeHash = new Array(urls.length).fill(null);
    let naechstes = 0;
    let fehlgeschlagen = 0;
    async function arbeiter() {
      while (naechstes < urls.length) {
        const i = naechstes++;
        if (!urls[i]) continue;
        try {
          const hash = await bildHash(urls[i]);
          if (AC.bildHash.istAussagekraeftig(hash)) jeHash[i] = hash;
        } catch (fehler) {
          fehlgeschlagen++;
          console.warn('[TagCheck]', urls[i], fehler.message);
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(GLEICHZEITIGE_BILDER, urls.length) }, arbeiter));
    return { jeHash, hashes: jeHash.filter(Boolean), fehlgeschlagen };
  }

  /** Schlüssel eines Verkäufers für die Satz-Hashes: aus der Nutzernummer (für fremde Anzeigen nur die bekannt). */
  const nutzerSchluessel = (userId) => sha256Hex(`${PLATTFORM}:uid:${userId}`);

  /** Der Verkäufer wird nur als Hash übertragen. */
  const verkaeuferHash = ({ name, aktivSeit }) => sha256Hex(`${PLATTFORM}:${name}:${aktivSeit}`);

  /** Baut den Anfrage-Inhalt von action=check. */
  async function baueAnfrage(anzeige, teilen) {
    const { hashes, fehlgeschlagen } = await bildHashes((anzeige.bilder || []).slice(0, MAX_BILDER));
    const kategorie = anzeige.kategorie?.join(' > ').replace(/\p{C}/gu, '') || null;
    // Variante aus der Beschreibung: Der Server liefert Preise von Anzeigen, deren Titel
    // alle Wörter der Variante enthält ("switch 2 zelda edition"), ohne Tausch, Zubehör …
    const variante = AC.suche.varianteAusBeschreibung(anzeige.titel, anzeige.beschreibung);
    const mitVariante = variante?.woerter.length > 0;
    const wortListe = (woerter) => [...new Set(woerter.map(AC.textHash.wortHash))];
    return {
      fehlgeschlagen,
      inhalt: {
        platform: PLATTFORM,
        adId: anzeige.anzeigenId,
        sellerHash: await verkaeuferHash(anzeige.verkaeufer),
        titleHash: AC.textHash.titelHash(anzeige.titel),
        descHash: AC.textHash.beschreibungsHash(anzeige.beschreibung),
        priceCents: anzeige.preisTyp === 'zu_verschenken' ? null : anzeige.preisCent,
        category: kategorie && Array.from(kategorie).slice(0, 100).join(''),
        plz2: /^\d{5}$/.test(anzeige.plz) ? anzeige.plz.slice(0, 2) : null,
        imageHashes: hashes,
        share: teilen,
        titleWords: AC.textHash.wortHashes(anzeige.titel || ''),
        variantWords: mitVariante ? wortListe(AC.suche.kernwoerter(anzeige.titel, variante)).slice(0, 8) : [],
        excludeWords: mitVariante ? wortListe(AC.suche.ausschlussWoerter(anzeige.titel, variante)).slice(0, 80) : [],
      },
    };
  }

  async function frageBackend(backendUrl, aktion, inhalt) {
    let antwort;
    try {
      antwort = await fetch(`${backendUrl}/api.php?action=${aktion}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(inhalt),
        credentials: 'omit',
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
      });
    } catch {
      // Auch eine nicht erlaubte Kennung sieht für den Browser so aus (CORS)
      throw new Meldung('fehlerServerNichtErreichbar');
    }
    const json = await antwort.json().catch(() => null);
    if (!antwort.ok || json?.ok !== true) {
      const text = serverText(json?.error);
      throw text ? new Meldung(null, [], text) : new Meldung('fehlerServerHttp', antwort.status);
    }
    return bereinigeAntwort(aktion, json.data);
  }

  /* ---------- Server-Antworten prüfen ---------- */
  // Der Server gilt als nicht vertrauenswürdig: Nur bekannte Felder mit passendem Typ und
  // begrenzter Länge kommen weiter, alles andere fällt weg.

  /** Fehlermeldung des Servers: höchstens 200 Zeichen, ohne Steuerzeichen. */
  const serverText = (wert) => (typeof wert === 'string' ? wert.replace(/[\p{C}]/gu, ' ').trim().slice(0, 200) : '');
  const liste = (wert, max) => (Array.isArray(wert) ? wert.slice(0, max) : []);
  const ganzzahl = (wert, min, max) => (Number.isInteger(wert) && wert >= min && wert <= max ? wert : null);
  const anzeigenNr = (wert) => (typeof wert === 'string' && /^\d{6,20}$/.test(wert) ? wert : null);
  const hex16 = (wert) => (typeof wert === 'string' && /^[0-9a-f]{16}$/.test(wert) ? wert : null);
  const objekt = (wert) => (wert && typeof wert === 'object' && !Array.isArray(wert) ? wert : {});
  const MAX_PREIS = 2_000_000_000;

  function bildTreffer(roh, mitPreis) {
    return liste(roh, 500).map(objekt).map((x) => {
      const adId = anzeigenNr(x.adId);
      const distance = ganzzahl(x.distance, 0, 64);
      if (!adId || distance === null) return null;
      const treffer = {
        adId, distance, sameSeller: x.sameSeller === true,
        sellerRef: ganzzahl(x.sellerRef, 0, 1_000_000) ?? 0,
        photos: liste(x.photos, 50).map(hex16).filter(Boolean),
      };
      if (mitPreis) {
        treffer.priceCents = ganzzahl(x.priceCents, 0, MAX_PREIS);
        treffer.selfFirst = x.selfFirst === true;
      }
      return treffer;
    }).filter(Boolean);
  }

  function bereinigeAntwort(aktion, roh) {
    const d = objekt(roh);
    if (aktion === 'checkImages') return { imageMatches: bildTreffer(d.imageMatches, false) };
    if (aktion === 'sentences') {
      return {
        sentenceMatches: liste(d.sentenceMatches, 100).map(objekt).map((x) => (hex16(x.hash) ? {
          hash: x.hash,
          sellers: ganzzahl(x.sellers, 0, 1_000_000) ?? 0,
          adIds: liste(x.adIds, 3).map(anzeigenNr).filter(Boolean),
        } : null)).filter(Boolean),
      };
    }
    if (aktion === 'market') {
      const m = objekt(d.market);
      const median = ganzzahl(m.median, 1, MAX_PREIS);
      const count = ganzzahl(m.count, 0, 100_000);
      return {
        market: median && count !== null ? {
          median, count,
          reporters: ganzzahl(m.reporters, 0, 100_000) ?? 0,
          ageSeconds: ganzzahl(m.ageSeconds, 0, 10_000_000) ?? 0,
        } : null,
      };
    }
    // action=check
    const anzahl = ganzzahl(d.priceCount, 0, 1_000_000) ?? 0;
    return {
      imageMatches: bildTreffer(d.imageMatches, true),
      textMatches: liste(d.textMatches, 500).map(objekt).map((x) => {
        const adId = anzeigenNr(x.adId);
        const distance = ganzzahl(x.distance, 0, 64);
        return adId && distance !== null ? { adId, distance, sameSeller: x.sameSeller === true } : null;
      }).filter(Boolean),
      priceMedian: anzahl ? ganzzahl(d.priceMedian, 0, MAX_PREIS) : null,
      priceCount: anzahl,
      variantPrices: liste(d.variantPrices, 50).map(objekt).map((x) => {
        const adId = anzeigenNr(x.adId);
        const priceCents = ganzzahl(x.priceCents, 1, MAX_PREIS);
        return adId && priceCents ? { adId, priceCents } : null;
      }).filter(Boolean),
    };
  }

  /** Entfernt abgelaufene Einträge aus dem Zwischenspeicher. */
  async function raeumeCacheAuf() {
    const alles = await api.storage.local.get(null);
    const dauer = (schluessel) => (schluessel.startsWith(CACHE_PRAEFIX) || schluessel.startsWith(SAETZE_PRAEFIX)
      || schluessel.startsWith(ANFRAGE_PRAEFIX) ? CACHE_DAUER_MS
      : schluessel.startsWith(SUCHE_PRAEFIX) || schluessel.startsWith(AUTO_PRAEFIX) ? SUCHE_MERKEN_MS
        : schluessel.startsWith(VERKAEUFER_PRAEFIX) || schluessel.startsWith(AUTO_VERKAEUFER_PRAEFIX) ? VERKAEUFER_MERKEN_MS
          : null);
    const alt = Object.keys(alles).filter((schluessel) => dauer(schluessel) !== null
      && !(Date.now() - alles[schluessel].zeit < dauer(schluessel)));
    if (alt.length) await api.storage.local.remove(alt);
  }

  /* ---------- Ähnliche Anzeigen ---------- */

  /** Reserviert den nächsten Suchzeitpunkt. @returns Wartezeit in Sekunden, 0 = los */
  function reserviereSuche() {
    const ergebnis = suchSperre.then(async () => {
      const letzte = (await api.storage.local.get(SUCHE_ZEITPUNKT))[SUCHE_ZEITPUNKT] || 0;
      const rest = letzte + SUCHE_ABSTAND_MS - Date.now();
      // rest > Abstand heißt: Die Systemuhr wurde zurückgestellt
      if (rest > 0 && rest <= SUCHE_ABSTAND_MS) return Math.ceil(rest / 1000);
      await api.storage.local.set({ [SUCHE_ZEITPUNKT]: Date.now() });
      return 0;
    });
    suchSperre = ergebnis.catch(() => {});
    return ergebnis;
  }

  /** Kategorie-Nummer der Anzeige oder null. */
  // Kategorie der Suche: bei einem Gerät die passende Gerätekategorie (Konsole in "Videospiele" → "Konsolen")
  const kategorieVon = (anzeige) => AC.suche.zielKategorie(anzeige).id;

  /* ---------- Produktbild (nur ein Foto, teurer Artikel) ---------- */

  const produktbilder = new Map();

  /** Hat das Foto einen einfarbigen Rand wie ein Produktbild? Ergebnis je Adresse gemerkt. */
  async function pruefeProduktbild(url) {
    if (!produktbilder.has(url)) {
      produktbilder.set(url, (async () => {
        if (!url.startsWith(BILD_PRAEFIX)) throw new Error('Unerwartete Bildadresse');
        const antwort = await fetch(url, { credentials: 'omit', cache: 'force-cache', signal: AbortSignal.timeout(BILD_TIMEOUT_MS) });
        if (!antwort.ok) throw new Error(`Bild: HTTP ${antwort.status}`);
        return AC.bildHash.istProduktbild(await antwort.blob());
      })().catch((fehler) => {
        produktbilder.delete(url);
        throw fehler;
      }));
    }
    return produktbilder.get(url);
  }

  /** Ruft die erste Ergebnisseite auf, im Browser des Nutzers mit seinen Cookies. */
  async function holeSuchergebnisse(begriff, kategorieId) {
    let antwort;
    try {
      antwort = await fetch(AC.selectors.suche.url(begriff, kategorieId), {
        credentials: 'include',
        signal: AbortSignal.timeout(SUCHE_TIMEOUT_MS),
      });
    } catch {
      throw new Meldung('fehlerKleinanzeigenNichtErreichbar');
    }
    if (!antwort.ok) throw new Meldung('fehlerSucheAbgelehnt', antwort.status);
    const ergebnisse = AC.suche.leseErgebnisse(await antwort.text());
    if (!ergebnisse) throw new Meldung('fehlerSucheUnlesbar');
    return ergebnisse;
  }

  /** Anzeigen mit gleichem Foto oder sehr ähnlichem Titel. */
  async function vergleiche(anzeige, ergebnisse) {
    const andere = ergebnisse.filter((e) => e.adId !== String(anzeige.anzeigenId));
    const eigene = await bildHashes((anzeige.bilder || []).slice(0, MAX_BILDER));
    const fremde = eigene.hashes.length
      ? await bildHashes(andere.map((e) => e.bildUrl))
      : { jeHash: [], fehlgeschlagen: 0 };

    const treffer = [];
    // Verkäufer nur als laufende Nummer merken: gleiche Nummer = gleicher Verkäufer
    const nummern = new Map();
    const verkaeuferNummer = (id) => {
      if (!id) return null;
      if (!nummern.has(id)) nummern.set(id, nummern.size + 1);
      return nummern.get(id);
    };
    andere.forEach((ergebnis, i) => {
      const hash = fremde.jeHash[i];
      const abstaende = hash
        ? [...new Set(eigene.hashes)].map((h) => ({ foto: h, distanz: AC.bildHash.distanz(h, hash) }))
          .filter((a) => a.distanz <= MAX_BILD_DISTANZ)
        : [];
      const gleichesFoto = abstaende.length > 0;
      const eigeneId = anzeige.verkaeufer?.id;
      const gleicherVerkaeufer = Boolean(eigeneId) && ergebnis.verkaeuferId === eigeneId;
      // Beim selben Verkäufer zählt nur ein gleiches Foto (als Hinweis)
      // Tausch, Gesuch, Zubehör, Defektes … sind keine Kopie dieser Anzeige
      const aehnlicherTitel = !gleicherVerkaeufer && AC.suche.titelAehnlich(anzeige.titel, ergebnis.titel)
        && !AC.suche.istUnvergleichbar(ergebnis.titel, anzeige.titel);
      if (!gleichesFoto && !aehnlicherTitel) return;
      const { adId, titel, preis, ort, link, vorschauUrl } = ergebnis;
      treffer.push({
        adId, titel, preis, ort, link, vorschauUrl, gleichesFoto, aehnlicherTitel, gleicherVerkaeufer,
        distanz: gleichesFoto ? Math.min(...abstaende.map((a) => a.distanz)) : null,
        fotos: abstaende.map((a) => a.foto),
        verkaeufer: verkaeuferNummer(ergebnis.verkaeuferId),
      });
    });
    treffer.sort((a, b) => a.gleicherVerkaeufer - b.gleicherVerkaeufer || b.gleichesFoto - a.gleichesFoto);

    // Satz-Hashes der Textauszüge (nur Hashes und Verkäufer-Schlüssel, keine Texte)
    const satzQuellen = [];
    for (const ergebnis of andere) {
      if (!ergebnis.verkaeuferId || satzQuellen.length >= MAX_ANDERE_AUSZUEGE) continue;
      const saetze = AC.textHash.saetze(ergebnis.beschreibung, { abgeschnitten: true, titel: ergebnis.titel }).map((s) => s.hash);
      if (saetze.length) {
        satzQuellen.push({ adId: ergebnis.adId, sellerKey: await nutzerSchluessel(ergebnis.verkaeuferId), sentences: saetze.slice(0, MAX_SAETZE_JE_AUSZUG) });
      }
    }

    return {
      geprueft: andere.length,
      treffer,
      satzQuellen,
      // kategorie: Die Suche lief nur in der Kategorie der Anzeige (wichtig für die Plausibilität)
      preisvergleich: { ...AC.suche.preisVergleich(anzeige, andere), kategorie: kategorieVon(anzeige) },
      verkaeuferBekannt: Boolean(anzeige.verkaeufer?.id),
      // ohne eigene Fotos war kein Fotovergleich möglich
      fotosVerglichen: eigene.hashes.length > 0,
      fehlendeFotos: eigene.fehlgeschlagen + fremde.fehlgeschlagen,
    };
  }

  /**
   * @param nurGespeichert nur ein früheres Ergebnis liefern, niemals suchen
   * @param automatisch ohne Klick (Warnsignal): je Anzeige nur ein einziger Versuch
   */
  /** Schlüssel einer Suchanfrage: normalisierte Suchwörter und Kategorie (16 Hex-Zeichen). */
  const anfrageSchluessel = (woerter, kategorie) => AC.textHash
    .fnv1a64(`m:${AC.textHash.normalisiere(woerter.join(' '), { zahlenBehalten: true })}|${kategorie ?? ''}`)
    .toString(16).padStart(16, '0');

  /** Frischer Marktpreis anderer Nutzer zu dieser Anfrage oder null (auch bei Serverfehlern). */
  async function marktVomServer(schluessel) {
    const einstellungen = await AC.einstellungen.lade();
    const backendUrl = AC.einstellungen.normalisiereUrl(einstellungen.backendUrl);
    if (!backendUrl) return null;
    try {
      const daten = await frageBackend(backendUrl, 'market', { platform: PLATTFORM, queryHash: schluessel, share: false });
      return daten?.market?.count >= MARKT_MIN_ANZAHL ? daten.market : null;
    } catch {
      return null;
    }
  }

  /** Teilt den selbst ermittelten Marktpreis (nur mit "Anonyme Hashes teilen"). */
  async function teileMarktpreis(schluessel, { median, anzahl }) {
    const einstellungen = await AC.einstellungen.lade();
    const backendUrl = AC.einstellungen.normalisiereUrl(einstellungen.backendUrl);
    if (!backendUrl || einstellungen.teilen === false || !(median > 0) || anzahl < MARKT_MIN_ANZAHL) return;
    await frageBackend(backendUrl, 'market', {
      platform: PLATTFORM, queryHash: schluessel, share: true, median, count: Math.min(anzahl, 500),
    }).catch((fehler) => console.warn('[TagCheck] Marktpreis nicht geteilt:', fehler?.message ?? fehler));
  }

  /** Für den Anfrage-Cache nötige Felder eines Suchergebnisses. */
  const fuerAnfrageCache = ({ adId, titel, preis, ort, verkaeuferId, link, bildUrl, vorschauUrl, beschreibung }) => (
    { adId, titel, preis, ort, verkaeuferId, link, bildUrl, vorschauUrl, beschreibung });

  async function sucheAehnliche(anzeige, { nurGespeichert, automatisch }) {
    const schluessel = SUCHE_PRAEFIX + anzeige.anzeigenId;
    const eintrag = (await api.storage.local.get(schluessel))[schluessel];
    // Preisvergleich und Treffer werden beim Suchen berechnet. Ergebnisse einer älteren
    // Version gelten deshalb nicht mehr; eine Suche von Hand ist dann wieder möglich.
    // Nur ein Marktpreis anderer Nutzer: Auf Klick wird trotzdem selbst gesucht (Liste, Fotos).
    if (eintrag && Date.now() - eintrag.zeit < SUCHE_MERKEN_MS && eintrag.stand === STAND
      && !(eintrag.marktVonAnderen && !nurGespeichert && !automatisch)) {
      return { ok: true, daten: eintrag };
    }
    if (nurGespeichert) return { ok: false, keine: true };

    // Eine Variante aus der Beschreibung ("Zelda Edition") wird Teil der Suchanfrage
    const woerter = AC.suche.suchwoerter(anzeige.titel, AC.suche.varianteAusBeschreibung(anzeige.titel, anzeige.beschreibung));
    if (!woerter.length) return { ok: false, fehler: { schluessel: 'fehlerKeineSuchwoerter', werte: [] } };
    const merker = AUTO_PRAEFIX + anzeige.anzeigenId;
    if (automatisch) {
      if ((await AC.einstellungen.lade()).autoSuche === false) return { ok: false, abgeschaltet: true };
      const frueher = (await api.storage.local.get(merker))[merker];
      if (frueher && Date.now() - frueher.zeit < SUCHE_MERKEN_MS) return { ok: false, schonVersucht: true };
    }
    const kategorie = kategorieVon(anzeige);
    const ziel = AC.suche.zielKategorie(anzeige);
    const basis = {
      zeit: Date.now(), stand: STAND, woerter, automatisch,
      // Gerät in untypischer Kategorie: Im Panel steht, in welcher Kategorie gesucht wurde
      geraeteKategorie: ziel.geaendert ? ziel.geraet : null,
    };
    const anfrage = anfrageSchluessel(woerter, kategorie);
    const merkeVersuch = () => (automatisch ? api.storage.local.set({ [merker]: { zeit: Date.now() } }) : null);

    // 1. Dieselbe Anfrage wurde in den letzten 24 h schon gestellt: kein neuer Abruf
    const gemerkt = (await api.storage.local.get(ANFRAGE_PRAEFIX + anfrage))[ANFRAGE_PRAEFIX + anfrage];
    let ergebnisse = gemerkt && Date.now() - gemerkt.zeit < ANFRAGE_MERKEN_MS ? gemerkt.ergebnisse : null;
    const ausAnfrageCache = Boolean(ergebnisse);

    // 2. Automatisch: Marktpreis, den andere Nutzer in den letzten 24 h ermittelt haben
    if (!ergebnisse && automatisch) {
      const markt = await marktVomServer(anfrage);
      if (markt) {
        await merkeVersuch();
        const daten = {
          ...basis, marktVonAnderen: true, marktAlterSekunden: markt.ageSeconds,
          geprueft: 0, treffer: [], satzQuellen: [], verkaeuferBekannt: Boolean(anzeige.verkaeufer?.id),
          fotosVerglichen: false, fehlendeFotos: 0,
          preisvergleich: { median: markt.median, anzahl: markt.count, preise: [], variante: null, kategorie, vonAnderen: true },
        };
        await api.storage.local.set({ [schluessel]: daten });
        return { ok: true, daten };
      }
    }

    // 3. Selbst bei Kleinanzeigen suchen (Mindestabstand)
    if (!ergebnisse) {
      const wartenSekunden = await reserviereSuche();
      if (wartenSekunden) return { ok: false, wartenSekunden };
      // Vor dem Aufruf merken, damit eine abgelehnte Suche nicht bei jedem Besuch wiederholt wird
      await merkeVersuch();
      ergebnisse = await holeSuchergebnisse(woerter.join(' '), kategorie);
      await api.storage.local.set({ [ANFRAGE_PRAEFIX + anfrage]: { zeit: Date.now(), ergebnisse: ergebnisse.map(fuerAnfrageCache) } });
    } else {
      await merkeVersuch();
    }

    const daten = { ...basis, ausAnfrageCache, ...(await vergleiche(anzeige, ergebnisse)) };
    await api.storage.local.set({ [schluessel]: daten });
    await raeumeCacheAuf();
    // Eigene Suche: Marktpreis für andere Nutzer mit derselben Anfrage
    if (!ausAnfrageCache) teileMarktpreis(anfrage, daten.preisvergleich);
    return { ok: true, daten };
  }

  function sucheEinmal(anzeige, art) {
    const id = anzeige.anzeigenId;
    if (laufendeSuchen.has(id)) return laufendeSuchen.get(id);
    const lauf = sucheAehnliche(anzeige, art)
      .catch((fehler) => ({ ok: false, fehler: alsMeldung(fehler) }));
    if (!art.nurGespeichert) {
      laufendeSuchen.set(id, lauf);
      lauf.finally(() => laufendeSuchen.delete(id));
    }
    return lauf;
  }

  /* ---------- Weitere Anzeigen des Verkäufers ---------- */

  /** Eingestellte Server-Adresse; '' = Abgleich aus, null = ungültig. */
  const backendAdresse = async () => AC.einstellungen.normalisiereUrl((await AC.einstellungen.lade()).backendUrl);

  /**
   * Ersetzt die Adressen der Vorschaubilder durch deren Hashes (nur wenn der
   * Datenbank-Abgleich eingeschaltet ist, sonst werden keine Bilder geladen).
   */
  async function hasheVorschaubilder(anzeigen) {
    const urls = (await backendAdresse()) ? anzeigen.map((a) => a.bildUrl) : [];
    const { jeHash, fehlgeschlagen } = await bildHashes(urls);
    return {
      fehlendeBilder: fehlgeschlagen,
      anzeigen: anzeigen.map(({ bildUrl, ...rest }, i) => (jeHash[i] ? { ...rest, fotoHash: jeHash[i] } : rest)),
    };
  }

  /**
   * Gleicht alle Vorschau-Hashes eines Verkäufers in einer einzigen Anfrage mit der Datenbank
   * ab und merkt das Ergebnis beim Listeneintrag. Ein Fehlschlag wird nicht gemerkt, beim
   * nächsten Aufruf wird erneut gefragt (ohne Kleinanzeigen noch einmal abzurufen).
   * @returns den Eintrag mit fotoAbgleich { status, verglichen?, treffer?, fehler? }
   */
  async function gleicheListeAb(eintrag, anzeige) {
    const { abgleich, ...liste } = eintrag;
    const mit = (fotoAbgleich) => ({ ...liste, fotoAbgleich });
    const backendUrl = await backendAdresse();
    if (!backendUrl) return mit({ status: 'aus' });
    const hashes = [...new Set(liste.anzeigen.map((a) => a.fotoHash).filter(Boolean))].slice(0, MAX_SAMMEL);
    if (!hashes.length) return mit({ status: 'ohneFotos' });
    if (abgleich?.backendUrl === backendUrl) {
      return mit({ status: 'fertig', verglichen: abgleich.verglichen, treffer: abgleich.treffer });
    }
    // Ohne den eigenen Verkäufer-Hash sähen eigene ältere Anzeigen wie fremde aus
    const { name, aktivSeit } = anzeige.verkaeufer;
    if (!name || !aktivSeit) return mit({ status: 'ohneVerkaeufer' });

    const userId = anzeige.verkaeufer.id;
    const daten = await frageBackend(backendUrl, 'checkImages', {
      platform: PLATTFORM,
      adId: anzeige.anzeigenId,
      sellerHash: await verkaeuferHash(anzeige.verkaeufer),
      imageHashes: hashes,
      excludeAdIds: liste.anzeigen.map((a) => a.adId).slice(0, MAX_SAMMEL),
    });
    const neu = { backendUrl, verglichen: hashes.length, treffer: daten.imageMatches };
    await api.storage.local.set({ [VERKAEUFER_PRAEFIX + userId]: { ...liste, abgleich: neu } });
    return mit({ status: 'fertig', verglichen: neu.verglichen, treffer: neu.treffer });
  }

  /** Höchstens eine Sammelabfrage je Verkäufer gleichzeitig; Fehler betreffen nur den Abgleich. */
  function abgleichEinmal(eintrag, anzeige) {
    const userId = anzeige.verkaeufer.id;
    if (!laufendeAbgleiche.has(userId)) {
      laufendeAbgleiche.set(userId, gleicheListeAb(eintrag, anzeige)
        .catch((fehler) => {
          const { abgleich, ...liste } = eintrag;
          return { ...liste, fotoAbgleich: { status: 'fehler', fehler: alsMeldung(fehler) } };
        })
        .finally(() => laufendeAbgleiche.delete(userId)));
    }
    return laufendeAbgleiche.get(userId);
  }

  /**
   * Ruft die erste Seite der Bestandsliste ab (mit den Cookies des Nutzers) und liefert nur
   * wenige Merkmale je Anzeige. Gleiche Regeln wie bei der Suche: automatisch nur einmal,
   * Mindestabstand, Ergebnis wird gemerkt.
   */
  async function pruefeVerkaeufer(anzeige, { nurGespeichert, automatisch }) {
    const userId = anzeige.verkaeufer.id;
    const schluessel = VERKAEUFER_PRAEFIX + userId;
    const eintrag = (await api.storage.local.get(schluessel))[schluessel];
    // Listen älterer Versionen fehlen neue Merkmale (z. B. "Gerät"), sie werden neu abgerufen
    if (eintrag && Date.now() - eintrag.zeit < VERKAEUFER_MERKEN_MS && eintrag.stand === STAND) {
      return { ok: true, daten: await abgleichEinmal(eintrag, anzeige) };
    }
    if (nurGespeichert) return { ok: false, keine: true };

    const merker = AUTO_VERKAEUFER_PRAEFIX + userId;
    if (automatisch) {
      if ((await AC.einstellungen.lade()).autoSuche === false) return { ok: false, abgeschaltet: true };
      const frueher = (await api.storage.local.get(merker))[merker];
      if (frueher && Date.now() - frueher.zeit < VERKAEUFER_MERKEN_MS) return { ok: false, schonVersucht: true };
    }
    const wartenSekunden = await reserviereSuche();
    if (wartenSekunden) return { ok: false, wartenSekunden };
    if (automatisch) await api.storage.local.set({ [merker]: { zeit: Date.now() } });

    let antwort;
    try {
      antwort = await fetch(AC.selectors.verkaeuferListe.url(userId), {
        credentials: 'include',
        signal: AbortSignal.timeout(SUCHE_TIMEOUT_MS),
      });
    } catch {
      throw new Meldung('fehlerKleinanzeigenNichtErreichbar');
    }
    if (!antwort.ok) throw new Meldung('fehlerVerkaeuferAbgelehnt', antwort.status);
    const liste = AC.verkaeuferListe.lese(await antwort.text(), Date.now());
    if (!liste) throw new Meldung('fehlerVerkaeuferUnlesbar');

    const neu = { ...liste, ...(await hasheVorschaubilder(liste.anzeigen)), automatisch, stand: STAND };
    await api.storage.local.set({ [schluessel]: neu });
    await raeumeCacheAuf();
    return { ok: true, daten: await abgleichEinmal(neu, anzeige) };
  }

  function verkaeuferEinmal(anzeige, art) {
    const userId = anzeige.verkaeufer.id;
    if (laufendeVerkaeufer.has(userId)) return laufendeVerkaeufer.get(userId);
    const lauf = pruefeVerkaeufer(anzeige, art).catch((fehler) => ({ ok: false, fehler: alsMeldung(fehler) }));
    if (!art.nurGespeichert) {
      laufendeVerkaeufer.set(userId, lauf);
      lauf.finally(() => laufendeVerkaeufer.delete(userId));
    }
    return lauf;
  }

  /** Textauszüge anderer Anzeigen aus gemerkter Suche und Verkäuferliste (zum Speichern). */
  async function andereAuszuege(anzeige, eigenerSchluessel) {
    const id = String(anzeige.anzeigenId);
    const suche = (await api.storage.local.get(SUCHE_PRAEFIX + id))[SUCHE_PRAEFIX + id];
    const liste = anzeige.verkaeufer?.id
      ? (await api.storage.local.get(VERKAEUFER_PRAEFIX + anzeige.verkaeufer.id))[VERKAEUFER_PRAEFIX + anzeige.verkaeufer.id]
      : null;
    const ausListe = (liste?.anzeigen ?? []).filter((a) => a.saetze?.length)
      .map((a) => ({ adId: String(a.adId), sellerKey: eigenerSchluessel, sentences: a.saetze.slice(0, MAX_SAETZE_JE_AUSZUG) }));
    const alle = [...(suche?.stand === STAND ? suche.satzQuellen ?? [] : []), ...ausListe];
    return alle.filter((a) => a.adId !== id).slice(0, MAX_ANDERE_AUSZUEGE);
  }

  /**
   * Satz-Fingerabdrücke der Anzeige mit der Datenbank abgleichen (mit Teilen auch speichern,
   * dazu die Textauszüge aus Suche und Verkäuferliste). Neu gefragt wird, wenn sich Sätze,
   * Auszüge, Server, Teilen oder Version ändern; sonst 24 h aus dem Zwischenspeicher.
   */
  async function pruefeSaetze(anzeige) {
    const einstellungen = await AC.einstellungen.lade();
    const backendUrl = AC.einstellungen.normalisiereUrl(einstellungen.backendUrl);
    if (!backendUrl) return { ok: false, aus: true };
    if (!/^\d{1,15}$/.test(String(anzeige.verkaeufer?.id ?? ''))) return { ok: false, ohneVerkaeufer: true };
    const teilen = einstellungen.teilen !== false;
    const eigene = AC.textHash.saetze(anzeige.beschreibung, { titel: anzeige.titel }).map((s) => s.hash);
    const sellerKey = await nutzerSchluessel(anzeige.verkaeufer.id);
    const andere = teilen ? await andereAuszuege(anzeige, sellerKey) : [];
    if (!eigene.length && !andere.length) return { ok: true, daten: { sentenceMatches: [] } };

    const schluessel = SAETZE_PRAEFIX + anzeige.anzeigenId;
    const signatur = [STAND, backendUrl, teilen, eigene.join(), andere.map((a) => a.adId).join()].join('|');
    const eintrag = (await api.storage.local.get(schluessel))[schluessel];
    if (eintrag && Date.now() - eintrag.zeit < CACHE_DAUER_MS && eintrag.signatur === signatur) {
      return { ok: true, daten: eintrag.daten };
    }
    const daten = await frageBackend(backendUrl, 'sentences', {
      platform: PLATTFORM, adId: anzeige.anzeigenId, sellerKey, sentences: eigene, share: teilen, others: andere,
    });
    await api.storage.local.set({ [schluessel]: { zeit: Date.now(), signatur, daten } });
    return { ok: true, daten };
  }

  function saetzeEinmal(anzeige) {
    const id = anzeige.anzeigenId;
    if (!laufendeSaetze.has(id)) {
      laufendeSaetze.set(id, pruefeSaetze(anzeige)
        .catch((fehler) => ({ ok: false, fehler: alsMeldung(fehler) }))
        .finally(() => laufendeSaetze.delete(id)));
    }
    return laufendeSaetze.get(id);
  }

  async function pruefe(anzeige) {
    const einstellungen = await AC.einstellungen.lade();
    const backendUrl = AC.einstellungen.normalisiereUrl(einstellungen.backendUrl);
    if (backendUrl === '') return { ok: false, aus: true };
    if (backendUrl === null) return { ok: false, fehler: { schluessel: 'fehlerServerAdresse', werte: [] } };
    if (!anzeige.verkaeufer?.name || !anzeige.verkaeufer?.aktivSeit) {
      return { ok: false, fehler: { schluessel: 'fehlerVerkaeufer', werte: [] } };
    }
    const teilen = einstellungen.teilen !== false;

    const schluessel = CACHE_PRAEFIX + anzeige.anzeigenId;
    const eintrag = (await api.storage.local.get(schluessel))[schluessel];
    // Neu anfragen, wenn das Teilen inzwischen eingeschaltet wurde, der Server ein anderer ist
    // oder die Erweiterung eine andere Version hat (neue Felder in Anfrage und Antwort)
    if (eintrag && Date.now() - eintrag.zeit < CACHE_DAUER_MS
      && eintrag.backendUrl === backendUrl && (eintrag.teilen || !teilen) && eintrag.stand === STAND) {
      return { ok: true, daten: eintrag.daten, fehlendeFotos: 0 };
    }

    const { inhalt, fehlgeschlagen } = await baueAnfrage(anzeige, teilen);
    const daten = await frageBackend(backendUrl, 'check', inhalt);
    // Unvollständige Prüfungen nicht merken, damit beim nächsten Aufruf neu versucht wird
    if (!fehlgeschlagen) {
      await api.storage.local.set({ [schluessel]: { zeit: Date.now(), stand: STAND, backendUrl, teilen, daten } });
      await raeumeCacheAuf();
    }
    return { ok: true, daten, fehlendeFotos: fehlgeschlagen };
  }

  function pruefeEinmal(anzeige) {
    const id = anzeige.anzeigenId;
    if (!laufend.has(id)) {
      laufend.set(id, pruefe(anzeige)
        .catch((fehler) => ({ ok: false, fehler: alsMeldung(fehler) }))
        .finally(() => laufend.delete(id)));
    }
    return laufend.get(id);
  }

  /* ---------- Symbol in der Werkzeugleiste ---------- */

  const STATUS_ICONS = ['gruen', 'gelb', 'rot', 'neutral'];
  const iconPfade = (status) => Object.fromEntries([16, 32, 48, 128].map((g) => [g, `/icons/${status}-${g}.png`]));

  function setzeStatusIcon(tabId, status) {
    const sicher = STATUS_ICONS.includes(status) ? status : 'neutral';
    api.action.setIcon({ tabId, path: iconPfade(sicher) }).catch(() => {});
  }

  // Bei jedem Seitenaufruf zurück auf neutral; auf Kleinanzeigen setzt das Content Script den Status
  api.tabs.onUpdated.addListener((tabId, aenderung) => {
    if (aenderung.status === 'loading') setzeStatusIcon(tabId, 'neutral');
  });

  /**
   * Nur eigene Content Scripts auf Kleinanzeigen und eigene Seiten (Popup, Einstellungen) dürfen
   * Aufträge schicken. Webseiten erreichen den Background ohnehin nicht (kein externally_connectable).
   */
  function absenderErlaubt(absender) {
    if (absender?.id !== api.runtime.id) return false;
    const url = typeof absender.url === 'string' ? absender.url : '';
    return url.startsWith('https://www.kleinanzeigen.de/') || url.startsWith(api.runtime.getURL(''));
  }

  api.runtime.onMessage.addListener((nachricht, absender, antworte) => {
    if (!absenderErlaubt(absender) || !nachricht || typeof nachricht !== 'object') return false;
    const gueltig = /^\d{6,20}$/.test(nachricht?.anzeige?.anzeigenId);
    if (nachricht?.typ === 'ac:pruefen' && gueltig) {
      pruefeEinmal(nachricht.anzeige).then(antworte);
      return true; // Antwort folgt asynchron
    }
    if (nachricht?.typ === 'ac:saetze' && gueltig) {
      saetzeEinmal(nachricht.anzeige).then(antworte);
      return true;
    }
    if (nachricht?.typ === 'ac:suchen' && gueltig) {
      sucheEinmal(nachricht.anzeige, {
        nurGespeichert: nachricht.nurGespeichert === true,
        automatisch: nachricht.automatisch === true,
      }).then(antworte);
      return true;
    }
    if (nachricht?.typ === 'ac:verkaeufer' && gueltig) {
      if (!/^\d{1,15}$/.test(nachricht.anzeige.verkaeufer?.id)) return false;
      verkaeuferEinmal(nachricht.anzeige, {
        nurGespeichert: nachricht.nurGespeichert === true,
        automatisch: nachricht.automatisch === true,
      }).then(antworte);
      return true;
    }
    if (nachricht?.typ === 'ac:produktbild' && typeof nachricht.url === 'string') {
      pruefeProduktbild(nachricht.url).then((produktbild) => antworte({ ok: true, produktbild }),
        () => antworte({ ok: false }));
      return true;
    }
    // Status-Icon in der Werkzeugleiste, nur für den Tab, aus dem die Meldung kommt
    if (nachricht?.typ === 'ac:status-icon' && absender.tab?.id !== undefined) {
      setzeStatusIcon(absender.tab.id, nachricht.status);
      return false;
    }
    // Content Scripts dürfen die Einstellungsseite nicht selbst öffnen
    if (nachricht?.typ === 'ac:einstellungen') api.runtime.openOptionsPage();
    return false;
  });
})();
