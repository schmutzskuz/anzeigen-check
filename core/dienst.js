/**
 * Gemeinsamer Hintergrunddienst für Erweiterung und App:
 * lädt die Fotos der geöffneten Anzeige, bildet die Hashes und fragt das Backend.
 * Fotos und Texte verlassen das Gerät nicht, nur ihre Hashes.
 * Auf Klick – oder bei einem Warnsignal einmal von selbst – sucht er außerdem auf
 * Kleinanzeigen nach ähnlichen Anzeigen und ruft die weiteren Anzeigen des Verkäufers ab.
 * Die Suchergebnisse bleiben auf dem Gerät; von den weiteren Anzeigen gehen nur die Nummern
 * und die Hashes der Vorschaubilder in einer Sammelabfrage an das Backend.
 *
 * Plattformabhängiges kommt von außen (AC.dienst.erzeuge):
 *   speicher  – wie chrome.storage.local: get(schluessel|null), set(objekt), remove(liste)
 *   holen     – async (url, { methode, json, art: 'text'|'json'|'blob', cookies, zwischenspeicher, timeoutMs })
 *               → { ok, status, daten }; wirft bei Netzwerkfehlern
 *   stand     – Versionsstand (gespeicherte Suchergebnisse gelten nur für dieselbe Version)
 *   client    – 'chrome' | 'firefox' | 'android' (nur für Rückmeldungen)
 *   version   – Versionsnummer wie 1.1.0 (nur für Rückmeldungen)
 * Die Einstellungen liest der Dienst über AC.einstellungen.lade() (je Plattform eigene Datei).
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});

  const PLATTFORM = 'kleinanzeigen';
  const BILD_PRAEFIX = 'https://img.kleinanzeigen.de/';
  // Eigene Fotos je Anzeige: Kopien stecken fast immer in den ersten Fotos (schont Kleinanzeigen)
  const MAX_BILDER = 10;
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

  // Weitere Anzeigen des Verkäufers: höchstens ein Abruf je Verkäufer, Ergebnis 24 h gemerkt.
  // Es gelten dieselben Sperren wie bei der Suche (gemeinsamer Mindestabstand).
  const VERKAEUFER_PRAEFIX = 'verkaeufer:';
  const AUTO_VERKAEUFER_PRAEFIX = 'autoverkaeufer:';
  const VERKAEUFER_MERKEN_MS = 24 * 60 * 60 * 1000;
  const MAX_SAMMEL = 50; // Hashes bzw. Anzeigen-IDs je Sammelabfrage, wie im Backend
  // Satz-Fingerabdrücke: Ergebnis 24 h je Anzeige; Textauszüge anderer Anzeigen (Suche,
  // Verkäuferliste) gehen nur mit aktiver Vergleichsfreigabe mit, je Anfrage höchstens 40
  const SAETZE_PRAEFIX = 'saetze:';
  // Preisvergleich automatisch: Suchergebnisse je Anfrage (normalisierte Suchwörter + Kategorie)
  // 24 h lokal; weitere Anzeigen mit derselben Anfrage nutzen sie ohne neuen Abruf
  const ANFRAGE_PRAEFIX = 'anfrage:';
  const ANFRAGE_MERKEN_MS = 24 * 60 * 60 * 1000;
  // Ab so vielen Vergleichspreisen wird der eigene Marktpreis mit anderen geteilt
  const MARKT_MIN_ANZAHL = 5;
  const MAX_ANDERE_AUSZUEGE = 40;
  // Rückmeldungen ("Passt" / "Falsch bewertet"): je Anzeige gemerkt, so lange wie der Server sie aufhebt
  /*
   * Schonende Abrufe bei Kleinanzeigen (feste Regel, siehe CLAUDE.md): Seiten und Fotos werden
   * nacheinander geladen, nie parallel; zwischen zwei Seiten mindestens 2 s, zwischen zwei Fotos
   * eine kleine Pause; höchstens 10 Seiten- bzw. Suchabrufe und 120 Fotos je Minute über alle
   * Prüfungen. Erkennt TagCheck eine Sperr- oder Fehlerseite (403, 429, Captcha, "IP-Bereich
   * gesperrt", "ungewöhnlicher Datenverkehr"), ruft es 30 Minuten lang nichts mehr von Kleinanzeigen
   * ab und wiederholt nichts; die Prüfung läuft mit den vorhandenen Daten weiter.
   */
  const KA_SEITE = /^https:\/\/www\.kleinanzeigen\.de\//;
  const SEITEN_JE_MINUTE = 10;
  const SEITEN_ABSTAND_MS = 2000;
  const BILDER_JE_MINUTE = 120;
  const BILD_PAUSE_MS = 120;
  const MINUTE_MS = 60 * 1000;
  const SEITEN_PROTOKOLL = 'kleinanzeigenAbrufe';
  const SPERRE_SCHLUESSEL = 'kleinanzeigenSperre';
  const SPERRE_DAUER_MS = 30 * 60 * 1000;
  // Sperrseiten sind klein; echte Seiten (Anzeige, Suche, Verkäuferliste) haben mehrere 100 KB.
  // Text-Merkmale zählen deshalb nur bei kleinen Seiten (eine Beschreibung mit "Captcha" schadet nicht).
  const SPERRSEITE_MAX_ZEICHEN = 50000;
  const SPERR_TEXT = /IP-Bereich|vor(?:ü|&uuml;|ue)bergehend gesperrt|ungew(?:ö|&ouml;|oe)hnliche[nrs]? (?:Daten)?verkehr|unusual traffic|captcha|access denied|zugriff verweigert|too many requests/i;
  const HASH_MERKEN = 400;

  const MELDUNG_PRAEFIX = 'meldung:';
  const MELDUNG_MERKEN_MS = 180 * 24 * 60 * 60 * 1000;
  const URTEILE = ['passt', 'zu_streng', 'zu_mild', 'sonstiges'];
  const MAX_KOMMENTAR = 300;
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

  /** Sperr- oder Fehlerseite von Kleinanzeigen? (HTTP 403/429 oder kleine Seite mit Sperrtext) */
  function istSperrseite(status, text) {
    if (status === 403 || status === 429) return true;
    return typeof text === 'string' && text.length < SPERRSEITE_MAX_ZEICHEN && SPERR_TEXT.test(text);
  }

  /** Uhrzeit "HH:MM" (Ortszeit) für den Hinweis, bis wann Abrufe pausieren. */
  const uhrzeit = (zeit) => {
    const d = new Date(zeit);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  async function sha256Hex(text) {
    const puffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(puffer), (b) => b.toString(16).padStart(2, '0')).join('');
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
        // Backend ab 1.8.0: true = gilt nur wegen einfacher Bildstruktur als gleich (Abstand über 6)
        simple: x.simple === true,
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
    if (aktion === 'feedback' || aktion === 'idee') return { gespeichert: d.gespeichert === true };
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

  /** Erzeugt den Dienst für eine Plattform (Erweiterung oder App). */
  function erzeuge({ speicher, holen, stand, client = 'chrome', version = '0.0.0' }) {
    // Version: gespeicherte Suchergebnisse gelten nur für dieselbe Version
    const STAND = stand;
    const lies = async (schluessel) => (await speicher.get(schluessel))[schluessel];

    // Gleiche Anzeige zweimal geöffnet → nur eine Anfrage
    const laufend = new Map();
    const laufendeSuchen = new Map();
    const laufendeVerkaeufer = new Map();
    const laufendeAbgleiche = new Map();
    const laufendeSaetze = new Map();
    // Reiht die Prüfung des Mindestabstands auf, damit zwei Klicks nicht gleichzeitig durchrutschen
    let suchSperre = Promise.resolve();
    // Foto-Hashes der zuletzt geprüften Anzeigen (für die Momentaufnahme einer Rückmeldung)
    const fotoHashesJeAnzeige = new Map();

    /* ---------- Schonende Abrufe bei Kleinanzeigen ---------- */

    // Alle Abrufe von Kleinanzeigen (Seiten und Fotos) laufen nacheinander durch diese Kette
    let abrufKette = Promise.resolve();
    let letzteSeite = 0;
    const bildZeiten = [];
    const pause = (ms) => new Promise((fertig) => setTimeout(fertig, ms));

    function inReihe(aufgabe) {
      const lauf = abrufKette.then(aufgabe);
      abrufKette = lauf.catch(() => {});
      return lauf;
    }

    /** Zeitpunkt, bis zu dem Abrufe wegen einer Sperrseite pausieren, sonst 0. */
    async function sperreBis() {
      const bis = Number(await lies(SPERRE_SCHLUESSEL)) || 0;
      // Mehr als die Sperrdauer in der Zukunft: Die Systemuhr wurde zurückgestellt
      return bis > Date.now() && bis - Date.now() <= SPERRE_DAUER_MS ? bis : 0;
    }

    const sperrMeldung = (bis) => Object.assign(new Meldung('fehlerKleinanzeigenSperre', uhrzeit(bis)), { sperre: true });

    async function pruefeSperre() {
      const bis = await sperreBis();
      if (bis) throw sperrMeldung(bis);
    }

    /** Sperrseite erkannt: 30 Minuten keine Abrufe mehr. */
    async function setzeSperre() {
      const bis = Date.now() + SPERRE_DAUER_MS;
      await speicher.set({ [SPERRE_SCHLUESSEL]: bis });
      console.warn('[TagCheck] Kleinanzeigen schränkt Abrufe ein – Pause bis', uhrzeit(bis));
      return sperrMeldung(bis);
    }

    /** Seitenabrufe der letzten Minute (über Neustarts hinweg gemerkt). */
    async function seitenDerLetztenMinute() {
      const jetzt = Date.now();
      return ((await lies(SEITEN_PROTOKOLL)) || []).filter((zeit) => jetzt - zeit < MINUTE_MS && zeit <= jetzt);
    }

    /** Sekunden, bis ein weiterer Seitenabruf erlaubt ist (0 = sofort). */
    async function seitenWartezeit() {
      const liste = await seitenDerLetztenMinute();
      if (liste.length < SEITEN_JE_MINUTE) return 0;
      return Math.max(1, Math.ceil((Math.min(...liste) + MINUTE_MS - Date.now()) / 1000));
    }

    /**
     * Ruft eine Seite von www.kleinanzeigen.de ab: nacheinander, mindestens 2 s Abstand, höchstens
     * 10 je Minute (sonst wird gewartet), nie während einer Sperre. Eine Sperrseite setzt die Sperre.
     * @returns die Antwort von holen ({ ok, status, daten, url })
     */
    function seitenAbruf(url, { cookies }) {
      if (!KA_SEITE.test(url)) return Promise.reject(new Error('Unerwartete Adresse'));
      return inReihe(async () => {
        await pruefeSperre();
        const warten = Math.max(letzteSeite + SEITEN_ABSTAND_MS - Date.now(), (await seitenWartezeit()) * 1000);
        if (warten > 0) await pause(Math.min(warten, MINUTE_MS));
        await pruefeSperre();
        letzteSeite = Date.now();
        await speicher.set({ [SEITEN_PROTOKOLL]: [...(await seitenDerLetztenMinute()), letzteSeite] });
        const antwort = await holen(url, { art: 'text', cookies, timeoutMs: SUCHE_TIMEOUT_MS });
        if (istSperrseite(antwort.status, antwort.daten)) throw await setzeSperre();
        return antwort;
      });
    }

    /** Lädt ein Foto von img.kleinanzeigen.de ohne Cookies: nacheinander, kleine Pause, höchstens 120 je Minute. */
    function bildAbruf(url) {
      return inReihe(async () => {
        await pruefeSperre();
        const jetzt = Date.now();
        while (bildZeiten.length && jetzt - bildZeiten[0] >= MINUTE_MS) bildZeiten.shift();
        if (bildZeiten.length >= BILDER_JE_MINUTE) await pause(bildZeiten[0] + MINUTE_MS - jetzt);
        bildZeiten.push(Date.now());
        // Zwischenspeicher: die Galerie hat das Bild meist schon geladen
        const antwort = await holen(url, { art: 'blob', cookies: false, zwischenspeicher: true, timeoutMs: BILD_TIMEOUT_MS });
        // Bei Fotos zählt nur 429 als Sperre (403/404 gibt es auch für gelöschte Bilder)
        if (antwort.status === 429) throw await setzeSperre();
        await pause(BILD_PAUSE_MS);
        return antwort;
      });
    }

    // Zuletzt geladene Fotos (für die Produktbild-Prüfung direkt nach dem Hash) und Hashes je Adresse
    const letzteBilder = new Map();
    const hashJeUrl = new Map();
    const merke = (karte, schluessel, wert, hoechstens) => {
      karte.delete(schluessel);
      karte.set(schluessel, wert);
      if (karte.size > hoechstens) karte.delete(karte.keys().next().value);
    };

    async function ladeBild(url) {
      if (!url.startsWith(BILD_PRAEFIX)) throw new Error('Unerwartete Bildadresse');
      if (letzteBilder.has(url)) return letzteBilder.get(url);
      const antwort = await bildAbruf(url);
      if (!antwort.ok) throw new Error(`Bild: HTTP ${antwort.status}`);
      merke(letzteBilder, url, antwort.daten, 4);
      return antwort.daten;
    }

    /** Hash eines Fotos; jede Adresse wird nur einmal geladen (Prüfung und Suche teilen sich das). */
    async function bildHash(url) {
      if (hashJeUrl.has(url)) return hashJeUrl.get(url);
      const hash = await AC.bildHash.dHashAusBlob(await ladeBild(url));
      merke(hashJeUrl, url, hash, HASH_MERKEN);
      return hash;
    }

    /**
     * Hasht Bilder nacheinander; die Reihenfolge bleibt erhalten. Während einer Sperre wird
     * nichts geladen (bekannte Hashes zählen weiter).
     * @returns jeHash: je URL der Hash oder null (nicht ladbar, ohne Aussagekraft, keine URL);
     *   gesperrtBis: Zeitpunkt, falls Kleinanzeigen Abrufe einschränkt
     */
    async function bildHashes(urls) {
      const jeHash = new Array(urls.length).fill(null);
      let fehlgeschlagen = 0;
      let gesperrtBis = 0;
      for (let i = 0; i < urls.length; i++) {
        if (!urls[i]) continue;
        if (gesperrtBis && !hashJeUrl.has(urls[i])) {
          fehlgeschlagen++;
          continue;
        }
        try {
          const hash = await bildHash(urls[i]);
          if (AC.bildHash.istAussagekraeftig(hash)) jeHash[i] = hash;
        } catch (fehler) {
          fehlgeschlagen++;
          if (fehler?.sperre) gesperrtBis = await sperreBis();
          else console.warn('[TagCheck]', urls[i], fehler.message);
        }
      }
      return { jeHash, hashes: jeHash.filter(Boolean), fehlgeschlagen, gesperrtBis };
    }

    /** Schlüssel eines Verkäufers für die Satz-Hashes: aus der Nutzernummer (für fremde Anzeigen nur die bekannt). */
    const nutzerSchluessel = (userId) => sha256Hex(`${PLATTFORM}:uid:${userId}`);

    /** Der Verkäufer wird nur als Hash übertragen. */
    const verkaeuferHash = ({ name, aktivSeit }) => sha256Hex(`${PLATTFORM}:${name}:${aktivSeit}`);

    /** Baut den Anfrage-Inhalt von action=check. */
    async function baueAnfrage(anzeige, teilen) {
      const { hashes, fehlgeschlagen, gesperrtBis } = await bildHashes((anzeige.bilder || []).slice(0, MAX_BILDER));
      merkeFotoHashes(anzeige.anzeigenId, hashes);
      const kategorie = anzeige.kategorie?.join(' > ').replace(/\p{C}/gu, '') || null;
      // Variante aus der Beschreibung: Der Server liefert Preise von Anzeigen, deren Titel
      // alle Wörter der Variante enthält ("switch 2 zelda edition"), ohne Tausch, Zubehör …
      const variante = AC.suche.varianteAusBeschreibung(anzeige.titel, anzeige.beschreibung);
      // Der Wortabgleich kann das einzelne X und abweichende CPUs nicht ausschließen.
      const mitVariante = variante?.woerter.length > 0 && !AC.suche.allyVariante(anzeige.titel);
      const wortListe = (woerter) => [...new Set(woerter.map(AC.textHash.wortHash))];
      return {
        fehlgeschlagen,
        gesperrtBis,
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
        // Während der Foto-/Satzberechnung kann die Freigabe widerrufen worden sein.
        if (inhalt.share === true && (await AC.einstellungen.lade()).teilen !== true) {
          if (aktion === 'market') return null;
          inhalt.share = false;
          if (aktion === 'sentences') inhalt.others = [];
        }
        antwort = await holen(`${backendUrl}/api.php?action=${aktion}`, {
          methode: 'POST', json: inhalt, art: 'json', cookies: false, timeoutMs: API_TIMEOUT_MS,
        });
      } catch {
        // Auch eine nicht erlaubte Kennung sieht für den Browser so aus (CORS)
        throw new Meldung('fehlerServerNichtErreichbar');
      }
      const json = antwort.daten;
      if (aktion === 'idee' && antwort.status === 429) return { limit: true };
      if (!antwort.ok || json?.ok !== true) {
        const text = serverText(json?.error);
        throw text ? new Meldung(null, [], text) : new Meldung('fehlerServerHttp', antwort.status);
      }
      return bereinigeAntwort(aktion, json.data);
    }

    /** Entfernt abgelaufene Einträge aus dem Zwischenspeicher. */
    function merkeFotoHashes(adId, hashes) {
      fotoHashesJeAnzeige.delete(String(adId));
      fotoHashesJeAnzeige.set(String(adId), hashes);
      if (fotoHashesJeAnzeige.size > 50) fotoHashesJeAnzeige.delete(fotoHashesJeAnzeige.keys().next().value);
    }

    async function raeumeCacheAuf() {
      const alles = await speicher.get(null);
      const dauer = (schluessel) => (schluessel.startsWith(CACHE_PRAEFIX) || schluessel.startsWith(SAETZE_PRAEFIX)
        || schluessel.startsWith(ANFRAGE_PRAEFIX) ? CACHE_DAUER_MS
        : schluessel.startsWith(SUCHE_PRAEFIX) || schluessel.startsWith(AUTO_PRAEFIX) ? SUCHE_MERKEN_MS
          : schluessel.startsWith(VERKAEUFER_PRAEFIX) || schluessel.startsWith(AUTO_VERKAEUFER_PRAEFIX) ? VERKAEUFER_MERKEN_MS
            : schluessel.startsWith(MELDUNG_PRAEFIX) ? MELDUNG_MERKEN_MS
              : null);
      const alt = Object.keys(alles).filter((schluessel) => dauer(schluessel) !== null
        && !(Date.now() - alles[schluessel].zeit < dauer(schluessel)));
      if (alt.length) await speicher.remove(alt);
    }

    /* ---------- Ähnliche Anzeigen ---------- */

    /** Reserviert den nächsten Suchzeitpunkt. @returns Wartezeit in Sekunden, 0 = los */
    function reserviereSuche() {
      const ergebnis = suchSperre.then(async () => {
        const letzte = (await lies(SUCHE_ZEITPUNKT)) || 0;
        const rest = letzte + SUCHE_ABSTAND_MS - Date.now();
        // rest > Abstand heißt: Die Systemuhr wurde zurückgestellt
        if (rest > 0 && rest <= SUCHE_ABSTAND_MS) return Math.ceil(rest / 1000);
        // Höchstens 10 Seitenabrufe je Minute über alle Prüfungen
        const kontingent = await seitenWartezeit();
        if (kontingent) return kontingent;
        await speicher.set({ [SUCHE_ZEITPUNKT]: Date.now() });
        return 0;
      });
      suchSperre = ergebnis.catch(() => {});
      return ergebnis;
    }

    // Kategorie der Suche: bei einem Gerät die passende Gerätekategorie (Konsole in "Videospiele" → "Konsolen")
    const kategorieVon = (anzeige) => AC.suche.zielKategorie(anzeige).id;

    /* ---------- Produktbild (nur ein Foto, teurer Artikel) ---------- */

    const produktbilder = new Map();

    /** Hat das Foto einen einfarbigen Rand wie ein Produktbild? Ergebnis je Adresse gemerkt. */
    async function pruefeProduktbild(url) {
      if (!produktbilder.has(url)) {
        produktbilder.set(url, (async () => AC.bildHash.istProduktbild(await ladeBild(url)))().catch((fehler) => {
          produktbilder.delete(url);
          throw fehler;
        }));
      }
      return produktbilder.get(url);
    }

    /** Ruft eine Seite von Kleinanzeigen ab (Erweiterung: mit den Cookies des Nutzers). */
    async function holeSeite(url, abgelehnt) {
      let antwort;
      try {
        antwort = await seitenAbruf(url, { cookies: true });
      } catch (fehler) {
        if (fehler?.sperre) throw fehler;
        throw new Meldung('fehlerKleinanzeigenNichtErreichbar');
      }
      if (!antwort.ok) throw new Meldung(abgelehnt, antwort.status);
      return antwort.daten;
    }

    /** Ruft die erste Ergebnisseite auf. */
    async function holeSuchergebnisse(begriff, kategorieId) {
      const ergebnisse = AC.suche.leseErgebnisse(await holeSeite(AC.selectors.suche.url(begriff, kategorieId), 'fehlerSucheAbgelehnt'));
      if (!ergebnisse) throw new Meldung('fehlerSucheUnlesbar');
      return ergebnisse;
    }

    /** Anzeigen mit gleichem Foto oder sehr ähnlichem Titel. */
    async function vergleiche(anzeige, ergebnisse) {
      const andere = ergebnisse.filter((e) => e.adId !== String(anzeige.anzeigenId));
      // Eigene Fotos kennt die Prüfung meist schon (Hash je Adresse gemerkt, kein neuer Abruf)
      const eigene = await bildHashes((anzeige.bilder || []).slice(0, MAX_BILDER));
      const fremde = eigene.hashes.length && !eigene.gesperrtBis
        ? await bildHashes(andere.map((e) => e.bildUrl))
        : { jeHash: [], fehlgeschlagen: 0, gesperrtBis: eigene.gesperrtBis };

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
            // bis Abstand 8, bei einfacher Bildstruktur eines der beiden Fotos nur bis 6, bei sehr einfacher bis 4
            .filter((a) => a.distanz <= AC.bildHash.maxAbstand(a.foto, hash))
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
        gesperrtBis: eigene.gesperrtBis || fremde.gesperrtBis || 0,
      };
    }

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

    /** Teilt den selbst ermittelten Marktpreis (nur mit aktiver Vergleichsfreigabe). */
    async function teileMarktpreis(schluessel, { median, anzahl }) {
      const einstellungen = await AC.einstellungen.lade();
      const backendUrl = AC.einstellungen.normalisiereUrl(einstellungen.backendUrl);
      if (!backendUrl || einstellungen.teilen !== true || !(median > 0) || anzahl < MARKT_MIN_ANZAHL) return;
      await frageBackend(backendUrl, 'market', {
        platform: PLATTFORM, queryHash: schluessel, share: true, median, count: Math.min(anzahl, 500),
      }).catch((fehler) => console.warn('[TagCheck] Marktpreis nicht geteilt:', fehler?.message ?? fehler));
    }

    /** Für den Anfrage-Cache nötige Felder eines Suchergebnisses. */
    const fuerAnfrageCache = ({ adId, titel, preis, ort, verkaeuferId, link, bildUrl, vorschauUrl, beschreibung }) => (
      { adId, titel, preis, ort, verkaeuferId, link, bildUrl, vorschauUrl, beschreibung });

    /**
     * @param nurGespeichert nur ein früheres Ergebnis liefern, niemals suchen
     * @param automatisch ohne Klick (Warnsignal): je Anzeige nur ein einziger Versuch
     */
    async function sucheAehnliche(anzeige, { nurGespeichert, automatisch }) {
      const schluessel = SUCHE_PRAEFIX + anzeige.anzeigenId;
      const eintrag = await lies(schluessel);
      const variante = AC.suche.varianteAusBeschreibung(anzeige.titel, anzeige.beschreibung);
      const woerter = AC.suche.suchwoerter(anzeige.titel, variante);
      const kategorie = kategorieVon(anzeige);
      const anfrage = anfrageSchluessel(woerter, kategorie);
      // Gleiche Suchseite, getrennte Marktpreise. Alte Ally-Mediane konnten
      // Angebote ohne SSD-Nachweis enthalten und dürfen nicht wiederverwendet werden.
      const ally = AC.suche.allyVariante(anzeige.titel, variante);
      const prefix = AC.suche.vergleichOhneNeuware(anzeige) ? 'g:' : '';
      const filter = ally ? JSON.stringify(['ally-ssd', ally.modell, ally.cpu, ally.ssd, variante?.pflicht ?? []]) : '';
      const markt = prefix || filter
        ? AC.textHash.fnv1a64(prefix + filter + anfrage).toString(16).padStart(16, '0') : anfrage;
      // Preisvergleich und Treffer werden beim Suchen berechnet. Ergebnisse einer älteren
      // Version gelten deshalb nicht mehr; eine Suche von Hand ist dann wieder möglich.
      // Nur ein Marktpreis anderer Nutzer: Auf Klick wird trotzdem selbst gesucht (Liste, Fotos).
      if (eintrag && Date.now() - eintrag.zeit < SUCHE_MERKEN_MS && eintrag.stand === STAND
        && eintrag.allyMarkt === (ally ? markt : undefined)
        && !(eintrag.marktVonAnderen && !nurGespeichert && !automatisch)) {
        return { ok: true, daten: eintrag };
      }
      if (nurGespeichert) return { ok: false, keine: true };

      if (!woerter.length) return { ok: false, fehler: { schluessel: 'fehlerKeineSuchwoerter', werte: [] } };
      const merker = AUTO_PRAEFIX + anzeige.anzeigenId;
      if (automatisch) {
        if ((await AC.einstellungen.lade()).autoSuche === false) return { ok: false, abgeschaltet: true };
        const frueher = await lies(merker);
        if (frueher && Date.now() - frueher.zeit < SUCHE_MERKEN_MS) return { ok: false, schonVersucht: true };
      }
      const ziel = AC.suche.zielKategorie(anzeige);
      const basis = {
        zeit: Date.now(), stand: STAND, woerter, automatisch,
        ...(ally && { allyMarkt: markt }),
        // Gerät in untypischer Kategorie: Im Panel steht, in welcher Kategorie gesucht wurde
        geraeteKategorie: ziel.geaendert ? ziel.geraet : null,
      };
      const merkeVersuch = () => (automatisch ? speicher.set({ [merker]: { zeit: Date.now() } }) : null);

      // 1. Dieselbe Anfrage wurde in den letzten 24 h schon gestellt: kein neuer Abruf
      const gemerkt = await lies(ANFRAGE_PRAEFIX + anfrage);
      let ergebnisse = gemerkt && Date.now() - gemerkt.zeit < ANFRAGE_MERKEN_MS ? gemerkt.ergebnisse : null;
      const ausAnfrageCache = Boolean(ergebnisse);

      // 2. Automatisch: Marktpreis, den andere Nutzer in den letzten 24 h ermittelt haben
      // Bei mehrdeutiger Ausstattung passt auch kein gespeicherter Variantenpreis.
      if (!ergebnisse && automatisch && !ally?.unklar) {
        const vonAnderen = await marktVomServer(markt);
        if (vonAnderen) {
          await merkeVersuch();
          const daten = {
            ...basis, marktVonAnderen: true, marktAlterSekunden: vonAnderen.ageSeconds,
            geprueft: 0, treffer: [], satzQuellen: [], verkaeuferBekannt: Boolean(anzeige.verkaeufer?.id),
            fotosVerglichen: false, fehlendeFotos: 0,
            preisvergleich: { median: vonAnderen.median, anzahl: vonAnderen.count, preise: [], variante: null, kategorie, vonAnderen: true },
          };
          await speicher.set({ [schluessel]: daten });
          return { ok: true, daten };
        }
      }

      // 3. Selbst bei Kleinanzeigen suchen (Mindestabstand, Minutenlimit, nie während einer Sperre)
      if (!ergebnisse) {
        await pruefeSperre();
        const wartenSekunden = await reserviereSuche();
        if (wartenSekunden) return { ok: false, wartenSekunden };
        // Vor dem Aufruf merken, damit eine abgelehnte Suche nicht bei jedem Besuch wiederholt wird
        await merkeVersuch();
        try {
          ergebnisse = await holeSuchergebnisse(woerter.join(' '), kategorie);
        } catch (fehler) {
          // Wegen einer Sperre ausgefallen: Der automatische Versuch zählt nicht, nach der Pause erneut
          if (fehler?.sperre && automatisch) await speicher.remove(merker);
          throw fehler;
        }
        await speicher.set({ [ANFRAGE_PRAEFIX + anfrage]: { zeit: Date.now(), ergebnisse: ergebnisse.map(fuerAnfrageCache) } });
      } else {
        await merkeVersuch();
      }

      const daten = { ...basis, ausAnfrageCache, ...(await vergleiche(anzeige, ergebnisse)) };
      await speicher.set({ [schluessel]: daten });
      await raeumeCacheAuf();
      // Eigene Suche: Marktpreis für andere Nutzer mit derselben Anfrage
      if (!ausAnfrageCache && !ally?.unklar) teileMarktpreis(markt, daten.preisvergleich);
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
      await speicher.set({ [VERKAEUFER_PRAEFIX + userId]: { ...liste, abgleich: neu } });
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
     * Ruft die erste Seite der Bestandsliste ab und liefert nur wenige Merkmale je Anzeige.
     * Gleiche Regeln wie bei der Suche: automatisch nur einmal, Mindestabstand, Ergebnis wird gemerkt.
     */
    async function pruefeVerkaeufer(anzeige, { nurGespeichert, automatisch }) {
      const userId = anzeige.verkaeufer.id;
      const schluessel = VERKAEUFER_PRAEFIX + userId;
      const eintrag = await lies(schluessel);
      // Listen älterer Versionen fehlen neue Merkmale (z. B. "Gerät"), sie werden neu abgerufen
      if (eintrag && Date.now() - eintrag.zeit < VERKAEUFER_MERKEN_MS && eintrag.stand === STAND) {
        return { ok: true, daten: await abgleichEinmal(eintrag, anzeige) };
      }
      if (nurGespeichert) return { ok: false, keine: true };

      const merker = AUTO_VERKAEUFER_PRAEFIX + userId;
      if (automatisch) {
        if ((await AC.einstellungen.lade()).autoSuche === false) return { ok: false, abgeschaltet: true };
        const frueher = await lies(merker);
        if (frueher && Date.now() - frueher.zeit < VERKAEUFER_MERKEN_MS) return { ok: false, schonVersucht: true };
      }
      await pruefeSperre();
      const wartenSekunden = await reserviereSuche();
      if (wartenSekunden) return { ok: false, wartenSekunden };
      if (automatisch) await speicher.set({ [merker]: { zeit: Date.now() } });

      let html;
      try {
        html = await holeSeite(AC.selectors.verkaeuferListe.url(userId), 'fehlerVerkaeuferAbgelehnt');
      } catch (fehler) {
        if (fehler?.sperre && automatisch) await speicher.remove(merker);
        throw fehler;
      }
      const liste = AC.verkaeuferListe.lese(html, Date.now());
      if (!liste) throw new Meldung('fehlerVerkaeuferUnlesbar');

      const neu = { ...liste, ...(await hasheVorschaubilder(liste.anzeigen)), automatisch, stand: STAND };
      await speicher.set({ [schluessel]: neu });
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
      const suche = await lies(SUCHE_PRAEFIX + id);
      const liste = anzeige.verkaeufer?.id ? await lies(VERKAEUFER_PRAEFIX + anzeige.verkaeufer.id) : null;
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
      const teilen = einstellungen.teilen === true;
      const eigene = AC.textHash.saetze(anzeige.beschreibung, { titel: anzeige.titel }).map((s) => s.hash);
      const sellerKey = await nutzerSchluessel(anzeige.verkaeufer.id);
      const andere = teilen ? await andereAuszuege(anzeige, sellerKey) : [];
      if (!eigene.length && !andere.length) return { ok: true, daten: { sentenceMatches: [] } };

      const schluessel = SAETZE_PRAEFIX + anzeige.anzeigenId;
      const signatur = [STAND, backendUrl, teilen, eigene.join(), andere.map((a) => a.adId).join()].join('|');
      const eintrag = await lies(schluessel);
      if (eintrag && Date.now() - eintrag.zeit < CACHE_DAUER_MS && eintrag.signatur === signatur) {
        return { ok: true, daten: eintrag.daten };
      }
      const daten = await frageBackend(backendUrl, 'sentences', {
        platform: PLATTFORM, adId: anzeige.anzeigenId, sellerKey, sentences: eigene, share: teilen, others: andere,
      });
      await speicher.set({ [schluessel]: { zeit: Date.now(), signatur, daten } });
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
      const teilen = einstellungen.teilen === true;

      const schluessel = CACHE_PRAEFIX + anzeige.anzeigenId;
      const eintrag = await lies(schluessel);
      // Der Titelhash belegt keine konkrete Ally-Ausstattung (z. B. SSD nur
      // in der Beschreibung). Foto- und Texttreffer bleiben unverändert.
      const passendePreise = (daten) => {
        if (!AC.suche.allyVariante(anzeige.titel)) return daten;
        const variante = AC.suche.varianteAusBeschreibung(anzeige.titel, anzeige.beschreibung);
        const ally = AC.suche.allyVariante(anzeige.titel, variante);
        return ally.unklar || ally.ssd || ally.cpu
          ? { ...daten, priceMedian: null, priceCount: 0, variantPrices: [] } : daten;
      };
      // Neu anfragen, wenn das Teilen inzwischen eingeschaltet wurde, der Server ein anderer ist
      // oder die Erweiterung eine andere Version hat (neue Felder in Anfrage und Antwort)
      if (eintrag && Date.now() - eintrag.zeit < CACHE_DAUER_MS
        && eintrag.backendUrl === backendUrl && (eintrag.teilen || !teilen) && eintrag.stand === STAND) {
        return { ok: true, daten: passendePreise(eintrag.daten), fehlendeFotos: 0 };
      }

      const { inhalt, fehlgeschlagen, gesperrtBis } = await baueAnfrage(anzeige, teilen);
      const daten = passendePreise(await frageBackend(backendUrl, 'check', inhalt));
      // Kleinanzeigen schränkt Abrufe ein: mit den vorhandenen Fotos geprüft, Hinweis im Panel
      if (gesperrtBis) return { ok: true, daten, fehlendeFotos: fehlgeschlagen, gesperrt: uhrzeit(gesperrtBis) };
      // Unvollständige Prüfungen nicht merken, damit beim nächsten Aufruf neu versucht wird
      if (!fehlgeschlagen) {
        await speicher.set({ [schluessel]: { zeit: Date.now(), stand: STAND, backendUrl, teilen: inhalt.share, daten } });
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

    /* ---------- Rückmeldung ("Passt" / "Falsch bewertet") ---------- */

    /** Früher gesendete Rückmeldung zu dieser Anzeige oder null. */
    async function meldungsStand(adId) {
      const eintrag = await lies(MELDUNG_PRAEFIX + adId);
      return eintrag && Date.now() - eintrag.zeit < MELDUNG_MERKEN_MS ? { verdict: eintrag.verdict, zeit: eintrag.zeit } : null;
    }

    /**
     * Sendet eine Rückmeldung (nur auf Klick). Die Momentaufnahme baut core/ablauf.js
     * (baueMeldung); hier kommen Plattform, Version und die Foto-Hashes dazu.
     * @param bilder Bildadressen in Hash-Größe, falls die Hashes noch nicht bekannt sind
     */
    async function melde(adId, meldung, bilder) {
      const backendUrl = await backendAdresse();
      if (!backendUrl) return { ok: false, aus: true };
      if (!URTEILE.includes(meldung?.verdict)) return { ok: false, fehler: { text: 'Ungültige Auswahl' } };
      const kommentar = typeof meldung.comment === 'string' ? meldung.comment.trim().slice(0, MAX_KOMMENTAR) : '';
      let fotoHashes = fotoHashesJeAnzeige.get(String(adId));
      if (!fotoHashes && Array.isArray(bilder)) {
        fotoHashes = (await bildHashes(bilder.filter((u) => typeof u === 'string').slice(0, MAX_BILDER))).hashes;
        merkeFotoHashes(adId, fotoHashes);
      }
      const snapshot = meldung.snapshot ?? {};
      const inhalt = {
        platform: PLATTFORM,
        adId: String(adId),
        client,
        version,
        verdict: meldung.verdict,
        score: meldung.score,
        reasons: meldung.reasons,
        comment: kommentar || null,
        snapshot: { ...snapshot, anzeige: { ...snapshot.anzeige, fotoHashes: (fotoHashes ?? []).slice(0, MAX_BILDER) } },
      };
      await frageBackend(backendUrl, 'feedback', inhalt);
      const eintrag = { zeit: Date.now(), verdict: meldung.verdict };
      await speicher.set({ [MELDUNG_PRAEFIX + adId]: eintrag });
      return { ok: true, daten: eintrag };
    }

    /**
     * Bearbeitet einen Auftrag (Nachrichtentypen ac:pruefen, ac:saetze, ac:suchen, ac:verkaeufer,
     * ac:produktbild, ac:melden, ac:meldung-stand). @returns Promise mit der Antwort oder null
     * (unbekannt bzw. ungültig)
     */
    function bearbeite(nachricht) {
      if (!nachricht || typeof nachricht !== 'object') return null;
      const gueltig = /^\d{6,20}$/.test(nachricht?.anzeige?.anzeigenId);
      if (nachricht.typ === 'ac:pruefen' && gueltig) return pruefeEinmal(nachricht.anzeige);
      if (nachricht.typ === 'ac:saetze' && gueltig) return saetzeEinmal(nachricht.anzeige);
      const art = { nurGespeichert: nachricht.nurGespeichert === true, automatisch: nachricht.automatisch === true };
      if (nachricht.typ === 'ac:suchen' && gueltig) return sucheEinmal(nachricht.anzeige, art);
      if (nachricht.typ === 'ac:verkaeufer' && gueltig) {
        if (!/^\d{1,15}$/.test(nachricht.anzeige.verkaeufer?.id)) return null;
        return verkaeuferEinmal(nachricht.anzeige, art);
      }
      if (nachricht.typ === 'ac:melden' && gueltig && nachricht.meldung && typeof nachricht.meldung === 'object') {
        return melde(nachricht.anzeige.anzeigenId, nachricht.meldung, nachricht.bilder)
          .catch((fehler) => ({ ok: false, fehler: alsMeldung(fehler) }));
      }
      if (nachricht.typ === 'ac:meldung-stand' && gueltig) {
        return meldungsStand(nachricht.anzeige.anzeigenId).then((daten) => ({ ok: true, daten }), () => ({ ok: false }));
      }
      if (nachricht.typ === 'ac:produktbild' && typeof nachricht.url === 'string') {
        return pruefeProduktbild(nachricht.url).then((produktbild) => ({ ok: true, produktbild }), () => ({ ok: false }));
      }
      return null;
    }

    /**
     * App: lädt die Anzeigenseite selbst (gleiche Drosselung und Sperre wie Suche und Verkäuferliste).
     * @returns { ok, status, daten, url } oder wirft eine Meldung (Sperre, nicht erreichbar)
     */
    async function holeAnzeige(url) {
      try {
        return await seitenAbruf(url, { cookies: false });
      } catch (fehler) {
        if (fehler?.sperre) throw fehler;
        throw new Meldung('fehlerKleinanzeigenNichtErreichbar');
      }
    }

    /** Pausieren die Abrufe gerade? { bis: "HH:MM" } oder null */
    const sperre = async () => {
      const bis = await sperreBis();
      return bis ? { bis: uhrzeit(bis) } : null;
    };

    // Kein Anzeigenauftrag, kein Cache und keine automatische Wiederholung.
    async function sendeIdee(daten) {
      try {
        const { kategorie, nachricht } = daten;
        if (!['idee', 'design', 'technik', 'sonstiges'].includes(kategorie) ||
            typeof nachricht !== 'string' || !nachricht.trim() || nachricht.length > 1000) return { ok: false };
        const server = await backendAdresse();
        if (!server) return { ok: false, aus: true };
        const antwort = await frageBackend(server, 'idee', { kategorie, nachricht: nachricht.trim() });
        return { ok: antwort.gespeichert === true, limit: antwort.limit === true };
      } catch {
        return { ok: false };
      }
    }

    return { sendeIdee, bearbeite, pruefeEinmal, saetzeEinmal, sucheEinmal, verkaeuferEinmal, pruefeProduktbild, holeAnzeige, sperre };
  }

  AC.dienst = { erzeuge, bereinigeAntwort, Meldung, istSperrseite, SPERRE_DAUER_MS, SEITEN_JE_MINUTE, MAX_BILDER };
})();
