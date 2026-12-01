/**
 * Abrufe der App über die native HTTP-Schnittstelle von Capacitor (CapacitorHttp):
 * ohne CORS, direkt vom Handy mit der IP des Nutzers, ohne Cookies. Erlaubt sind nur
 * Seiten von www.kleinanzeigen.de, Fotos von img.kleinanzeigen.de und der TagCheck-Server.
 * Gleiche Schnittstelle wie holen() in extension/src/background.js.
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});

  // Herkunft, die der Server in config.php unter allowed_origins kennen muss
  const APP_ORIGIN = 'android-app://info.tagcheck.app';
  // Kleinanzeigen liefert Handys eine mobile Seite ohne die eingebetteten Daten, die Parser und
  // Suche lesen. Deshalb fragt die App wie Chrome mit "Desktopwebsite" nach der Desktop-Seite.
  const DESKTOP_UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';
  const SEITEN = 'https://www.kleinanzeigen.de/';
  const BILDER = 'https://img.kleinanzeigen.de/';
  // Versionsdatei der Webseite für den Hinweis "Update verfügbar" (erzeugt von build.mjs)
  const UPDATE_URL = 'https://tagcheck.info/app-version.json';
  // Fotos bleiben für die Sitzung im Arbeitsspeicher, damit Abgleich, Suche und Produktbild-Prüfung
  // dasselbe Foto nicht mehrfach laden (in der Erweiterung übernimmt das der Browser-Cache)
  const MAX_BILDER_IM_SPEICHER = 120;
  const bildSpeicher = new Map();

  const http = () => globalThis.capacitorExports?.CapacitorHttp;

  /** Base64 → Blob (CapacitorHttp liefert Binärdaten als Base64). */
  function alsBlob(base64, typ) {
    const roh = atob(String(base64 ?? ''));
    const bytes = new Uint8Array(roh.length);
    for (let i = 0; i < roh.length; i++) bytes[i] = roh.charCodeAt(i);
    return new Blob([bytes], { type: typ || 'application/octet-stream' });
  }

  const kopf = (antwort, name) => {
    const eintrag = Object.entries(antwort.headers || {}).find(([k]) => k.toLowerCase() === name);
    return eintrag ? String(eintrag[1]) : '';
  };

  function mitZeitlimit(versprechen, ms) {
    let uhr;
    return Promise.race([
      versprechen,
      new Promise((_, nein) => { uhr = setTimeout(() => nein(new Error('Zeitüberschreitung')), ms); }),
    ]).finally(() => clearTimeout(uhr));
  }

  /**
   * @returns {{ ok, status, daten, url }} daten: Text, JSON oder Blob; url: Adresse nach Weiterleitungen
   * @throws bei Netzwerkfehlern und nicht erlaubten Adressen
   */
  async function holen(url, { methode = 'GET', json, art = 'text', zwischenspeicher = false, timeoutMs = 20000 } = {}) {
    const server = AC.einstellungen.SERVER;
    const istServer = url.startsWith(`${server}/api.php?`);
    const istBild = url.startsWith(BILDER);
    const istUpdate = url === UPDATE_URL;
    if (!istServer && !istBild && !istUpdate && !url.startsWith(SEITEN)) throw new Error('Adresse nicht erlaubt');
    if (art === 'blob' && zwischenspeicher && bildSpeicher.has(url)) return { ok: true, status: 200, daten: bildSpeicher.get(url), url };

    const headers = istServer
      ? { 'Content-Type': 'application/json', Accept: 'application/json', Origin: APP_ORIGIN }
      // Immer den aktuellen Stand, nie eine zwischengespeicherte Antwort
      : istUpdate ? { Accept: 'application/json', 'Cache-Control': 'no-cache' }
        : { 'User-Agent': DESKTOP_UA, 'Accept-Language': 'de-DE,de;q=0.9' };
    const antwort = await mitZeitlimit(http().request({
      url,
      method: methode,
      headers,
      ...(json !== undefined ? { data: json } : {}),
      responseType: art === 'blob' ? 'blob' : art === 'json' ? 'json' : 'text',
      connectTimeout: timeoutMs,
      readTimeout: timeoutMs,
    }), timeoutMs + 2000);

    const ok = antwort.status >= 200 && antwort.status < 300;
    let daten = null;
    if (art === 'json') {
      daten = typeof antwort.data === 'string' ? (() => { try { return JSON.parse(antwort.data); } catch { return null; } })() : antwort.data ?? null;
    } else if (ok) {
      daten = art === 'blob' ? alsBlob(antwort.data, kopf(antwort, 'content-type')) : String(antwort.data ?? '');
    }
    // Weiterleitungen nur innerhalb von Kleinanzeigen
    const ziel = typeof antwort.url === 'string' && antwort.url.startsWith(SEITEN) ? antwort.url : url;
    if (ok && art === 'blob' && zwischenspeicher) {
      bildSpeicher.set(url, daten);
      if (bildSpeicher.size > MAX_BILDER_IM_SPEICHER) bildSpeicher.delete(bildSpeicher.keys().next().value);
    }
    return { ok, status: antwort.status, daten, url: ziel };
  }

  AC.netz = { holen, APP_ORIGIN, DESKTOP_UA, UPDATE_URL };
})();
