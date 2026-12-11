/**
 * Link-Prüfung gegen Chat-Phishing („Zahlung erhalten – hier bestätigen“ mit Link auf eine nachgebaute Seite).
 * Reine Logik: Der Link wird nie geöffnet, aufgelöst oder abgerufen, es geht nichts an einen Server.
 * Eingabe ist beliebiger Text (z. B. eine geteilte Nachricht); jede Adresse darin wird einzeln eingestuft:
 *   echt    – kleinanzeigen.de bzw. ebay-kleinanzeigen.de oder eine Subdomain davon
 *   paypal  – paypal.com / paypal.de (echt, aber Hinweis auf „Freunde und Familie“)
 *   falsch  – gibt sich als Kleinanzeigen oder bekannter Dienst aus (Markenwort, Tippfehler, Punycode, @-Trick)
 *   kurz    – Kurzlink oder reine IP-Adresse: Ziel unbekannt
 *   fremd   – alles andere (keine Kleinanzeigen-Seite)
 * Die Texte dazu stehen in app/texte/{de,en}.json (Schlüssel aus STUFEN und GRUENDE).
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});

  const ECHT = ['kleinanzeigen.de', 'ebay-kleinanzeigen.de'];
  const PAYPAL = ['paypal.com', 'paypal.de'];
  // Wörter, mit denen sich nachgebaute Seiten tarnen (verglichen ohne Bindestriche und Punkte)
  const MARKEN = ['kleinanzeige', 'ebay', 'sicherbezahl', 'paypal', 'dhl', 'hermes', 'dpd'];
  const VORBILD = 'kleinanzeigen';
  const KURZLINKS = new Set(['bit.ly', 't.ly', 'tinyurl.com', 'is.gd', 'cutt.ly', 'rb.gy', 't.co', 'shorturl.at', 'ow.ly',
    'buff.ly', 'tiny.cc', 'v.gd', 'bitly.com', 'rebrand.ly', 'shorte.st', 'goo.gl', 'lnkd.in', 's.id', 'qr.ae', 'urlz.fr',
    'clck.ru', 'surl.li', 'gg.gg', 'short.gy', 'tiny.one', 'bl.ink', 'did.li', 'u.to', 'x.gd', 'shrtco.de']);
  // Endungen, bei denen ein Wort ohne https:// oder www. als Adresse gilt ("kleinanzeigen-sicher.de")
  const ENDUNGEN = new Set(['de', 'com', 'net', 'org', 'info', 'eu', 'io', 'me', 'co', 'ly', 'at', 'ch', 'shop', 'online',
    'site', 'xyz', 'top', 'app', 'link', 'click', 'live', 'store', 'biz', 'cc', 'gd', 'to', 'us', 'uk', 'pl', 'ru', 'cn',
    'nl', 'fr', 'it', 'es', 'be', 'page', 'dev', 'ws', 'su', 'pw', 'tk', 'ml', 'ga', 'cf', 'gq', 'icu', 'vip', 'club', 'fun',
    'work', 'support', 'help', 'services', 'gy', 'li', 'id', 'ae', 'cloud', 'website', 'space', 'pro', 'gl', 'sbs', 'cfd', 'lol']);
  const MAX_ADRESSEN = 20;
  const MAX_LAENGE = 2000;

  /** Levenshtein-Abstand zweier kurzer Wörter. */
  function abstand(a, b) {
    let vorher = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const jetzt = [i];
      for (let j = 1; j <= b.length; j++) {
        jetzt[j] = Math.min(vorher[j] + 1, jetzt[j - 1] + 1, vorher[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      vorher = jetzt;
    }
    return vorher[b.length];
  }

  const istDomainVon = (host, domain) => host === domain || host.endsWith(`.${domain}`);
  const istIpV4 = (host) => /^\d{1,3}(\.\d{1,3}){3}$/.test(host) && host.split('.').every((z) => Number(z) <= 255);

  /**
   * Findet Adressen im Text: mit http(s)://, mit www. oder ein Wort mit bekannter Endung (auch mit Pfad).
   * E-Mail-Adressen ohne http:// zählen nicht. @ und Unicode bleiben erhalten, damit Tarnungen auffallen.
   * @returns string[] die Adressen so, wie sie im Text stehen (ohne Satzzeichen am Rand)
   */
  function findeAdressen(text) {
    const roh = String(text ?? '').slice(0, 20000);
    const gefunden = [];
    for (let wort of roh.split(/[\s<>"“”„«»‚‘’]+/)) {
      wort = wort.replace(/^[(\[{'`]+/, '').replace(/[)\]}.,;:!?'`…]+$/, '');
      if (!wort || wort.length > MAX_LAENGE) continue;
      const mitSchema = /^https?:\/\//i.test(wort);
      if (!mitSchema) {
        // E-Mail-Adresse (name@domain.de) ohne Pfad: keine Webadresse
        if (/^[^/]*@[^/]*$/.test(wort)) continue;
        const host = wort.split(/[/?#]/)[0].replace(/:\d+$/, '');
        const teile = host.split('.');
        const endung = teile.at(-1).toLowerCase();
        const mitWww = /^www\./i.test(host);
        if (teile.length < 2 || teile.some((teil) => !teil)) continue;
        if (!mitWww && !istIpV4(host) && !ENDUNGEN.has(endung) && !endung.startsWith('xn--')) continue;
      }
      if (!gefunden.includes(wort)) gefunden.push(wort);
      if (gefunden.length === MAX_ADRESSEN) break;
    }
    return gefunden;
  }

  /** Teil der Adresse vor dem Pfad ohne Schema, Zugangsdaten und Port, so wie er im Text steht. */
  function hostImText(adresse) {
    const ohneSchema = adresse.replace(/^https?:\/\//i, '');
    const vorPfad = ohneSchema.split(/[/?#]/)[0];
    return vorPfad.slice(vorPfad.lastIndexOf('@') + 1).replace(/:\d+$/, '');
  }

  /**
   * Stuft eine Adresse ein.
   * @returns { adresse, host, hostImText, stufe, grund, marke? } oder null, wenn es keine gültige Adresse ist
   */
  function stufeEin(adresse) {
    let url;
    try {
      url = new URL(/^https?:\/\//i.test(adresse) ? adresse : `https://${adresse}`);
    } catch {
      return null;
    }
    // URL wandelt Unicode im Hostnamen in Punycode (xn--) um
    const host = url.hostname.toLowerCase().replace(/\.$/, '');
    if (!host) return null;
    const ergebnis = { adresse, host, hostImText: hostImText(adresse) };
    const mit = (stufe, grund, extra = {}) => ({ ...ergebnis, stufe, grund, ...extra });

    // "https://kleinanzeigen.de@betrug.example": alles vor dem @ ist nur Tarnung
    if (url.username || url.password) return mit('falsch', 'at');
    if (istIpV4(host) || host.startsWith('[')) return mit('kurz', 'ip');
    if (host.split('.').some((teil) => teil.startsWith('xn--'))) return mit('falsch', 'punycode');
    if (ECHT.some((domain) => istDomainVon(host, domain))) return mit('echt', 'echt');
    if (PAYPAL.some((domain) => istDomainVon(host, domain))) return mit('paypal', 'paypal');
    if (KURZLINKS.has(host) || KURZLINKS.has(host.replace(/^www\./, ''))) return mit('kurz', 'kurzlink');

    const flach = host.replace(/[^a-z0-9]/g, '');
    const marke = MARKEN.find((wort) => flach.includes(wort));
    if (marke) return mit('falsch', 'marke', { marke });
    // Tippfehler: ein Teil der Adresse ist fast "kleinanzeigen" (kleinanzeigem.de, k1einanzeigen.de)
    const teile = host.split('.').flatMap((teil) => [teil, ...teil.split('-'), teil.replace(/-/g, '')]);
    if (teile.some((teil) => teil.length >= VORBILD.length - 2 && abstand(teil, VORBILD) <= 2)) return mit('falsch', 'tippfehler');
    return mit('fremd', 'fremd');
  }

  /**
   * Prüft alle Adressen in einem Text.
   * @returns { adressen: Ergebnis[], schlimmste: Stufe | null } – schlimmste: falsch > kurz > fremd > paypal > echt
   */
  function pruefe(text) {
    const adressen = findeAdressen(text).map(stufeEin).filter(Boolean);
    const rang = ['falsch', 'kurz', 'fremd', 'paypal', 'echt'];
    const schlimmste = adressen.length ? rang.find((stufe) => adressen.some((a) => a.stufe === stufe)) : null;
    return { adressen, schlimmste };
  }

  AC.linkpruefung = { pruefe, stufeEin, findeAdressen, abstand };
})();
