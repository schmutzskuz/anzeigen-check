/**
 * Hintergrundskript (Chrome: Service Worker, Firefox: Event-Page):
 * lädt die Fotos der geöffneten Anzeige, bildet die Hashes und fragt das Backend.
 * Fotos und Texte verlassen den Browser nicht, nur ihre Hashes.
 */
'use strict';

// Chrome lädt nur diese Datei, Firefox lädt alle Dateien über das Manifest
if (typeof importScripts === 'function') {
  importScripts('einstellungen.js', 'hash-image.js', 'hash-text.js');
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

  // Gleiche Anzeige in zwei Tabs → nur eine Anfrage
  const laufend = new Map();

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

  /** Hasht die Fotos mit begrenzter Parallelität; die Reihenfolge bleibt erhalten. */
  async function bildHashes(urls) {
    const ergebnisse = new Array(urls.length).fill(null);
    let naechstes = 0;
    let fehlgeschlagen = 0;
    async function arbeiter() {
      while (naechstes < urls.length) {
        const i = naechstes++;
        try {
          ergebnisse[i] = await bildHash(urls[i]);
        } catch (fehler) {
          fehlgeschlagen++;
          console.warn('[Anzeigen-Check]', urls[i], fehler.message);
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(GLEICHZEITIGE_BILDER, urls.length) }, arbeiter));
    return {
      hashes: ergebnisse.filter((h) => h && AC.bildHash.istAussagekraeftig(h)),
      fehlgeschlagen,
    };
  }

  /** Baut den Anfrage-Inhalt. Der Verkäufer wird nur als Hash übertragen. */
  async function baueAnfrage(anzeige, teilen) {
    const { name, aktivSeit } = anzeige.verkaeufer;
    const { hashes, fehlgeschlagen } = await bildHashes((anzeige.bilder || []).slice(0, MAX_BILDER));
    const kategorie = anzeige.kategorie?.join(' > ').replace(/\p{C}/gu, '') || null;
    return {
      fehlgeschlagen,
      inhalt: {
        platform: PLATTFORM,
        adId: anzeige.anzeigenId,
        sellerHash: await sha256Hex(`${PLATTFORM}:${name}:${aktivSeit}`),
        titleHash: AC.textHash.titelHash(anzeige.titel),
        descHash: AC.textHash.beschreibungsHash(anzeige.beschreibung),
        priceCents: anzeige.preisTyp === 'zu_verschenken' ? null : anzeige.preisCent,
        category: kategorie && Array.from(kategorie).slice(0, 100).join(''),
        plz2: /^\d{5}$/.test(anzeige.plz) ? anzeige.plz.slice(0, 2) : null,
        imageHashes: hashes,
        share: teilen,
      },
    };
  }

  async function frageBackend(backendUrl, inhalt) {
    let antwort;
    try {
      antwort = await fetch(`${backendUrl}/api.php?action=check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(inhalt),
        credentials: 'omit',
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
      });
    } catch {
      // Auch eine nicht erlaubte Kennung sieht für den Browser so aus (CORS)
      throw new Error('Server nicht erreichbar. In den Einstellungen „Verbindung testen“.');
    }
    const json = await antwort.json().catch(() => null);
    if (!antwort.ok || !json?.ok) throw new Error(json?.error || `Server antwortet mit HTTP ${antwort.status}`);
    return json.data;
  }

  /** Entfernt abgelaufene Einträge aus dem Zwischenspeicher. */
  async function raeumeCacheAuf() {
    const alles = await api.storage.local.get(null);
    const alt = Object.keys(alles).filter((schluessel) => schluessel.startsWith(CACHE_PRAEFIX)
      && !(Date.now() - alles[schluessel].zeit < CACHE_DAUER_MS));
    if (alt.length) await api.storage.local.remove(alt);
  }

  async function pruefe(anzeige) {
    const einstellungen = await AC.einstellungen.lade();
    const backendUrl = AC.einstellungen.normalisiereUrl(einstellungen.backendUrl);
    if (backendUrl === '') return { ok: false, aus: true };
    if (backendUrl === null) return { ok: false, fehler: 'Die Server-Adresse in den Einstellungen ist ungültig.' };
    if (!anzeige.verkaeufer?.name || !anzeige.verkaeufer?.aktivSeit) {
      return { ok: false, fehler: 'Verkäuferdaten nicht lesbar.' };
    }
    const teilen = einstellungen.teilen !== false;

    const schluessel = CACHE_PRAEFIX + anzeige.anzeigenId;
    const eintrag = (await api.storage.local.get(schluessel))[schluessel];
    // Neu anfragen, wenn das Teilen inzwischen eingeschaltet wurde oder der Server ein anderer ist
    if (eintrag && Date.now() - eintrag.zeit < CACHE_DAUER_MS
      && eintrag.backendUrl === backendUrl && (eintrag.teilen || !teilen)) {
      return { ok: true, daten: eintrag.daten, fehlendeFotos: 0 };
    }

    const { inhalt, fehlgeschlagen } = await baueAnfrage(anzeige, teilen);
    const daten = await frageBackend(backendUrl, inhalt);
    // Unvollständige Prüfungen nicht merken, damit beim nächsten Aufruf neu versucht wird
    if (!fehlgeschlagen) {
      await api.storage.local.set({ [schluessel]: { zeit: Date.now(), backendUrl, teilen, daten } });
      await raeumeCacheAuf();
    }
    return { ok: true, daten, fehlendeFotos: fehlgeschlagen };
  }

  function pruefeEinmal(anzeige) {
    const id = anzeige.anzeigenId;
    if (!laufend.has(id)) {
      laufend.set(id, pruefe(anzeige)
        .catch((fehler) => ({ ok: false, fehler: fehler.message }))
        .finally(() => laufend.delete(id)));
    }
    return laufend.get(id);
  }

  api.runtime.onMessage.addListener((nachricht, absender, antworte) => {
    if (absender.id !== api.runtime.id) return false;
    if (nachricht?.typ === 'ac:pruefen' && /^\d{6,20}$/.test(nachricht.anzeige?.anzeigenId)) {
      pruefeEinmal(nachricht.anzeige).then(antworte);
      return true; // Antwort folgt asynchron
    }
    // Content Scripts dürfen die Einstellungsseite nicht selbst öffnen
    if (nachricht?.typ === 'ac:einstellungen') api.runtime.openOptionsPage();
    return false;
  });
})();
