/**
 * Bausteine für "Ähnliche Anzeigen suchen": Suchwörter aus dem Titel wählen,
 * die Ergebnisseite lesen und Titel vergleichen. Ohne DOM, weil der Service Worker
 * keinen DOMParser hat; gelesen werden die in der Seite eingebetteten JSON-Daten.
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});

  const MAX_SUCHWOERTER = 6;
  // Anteil gemeinsamer Wörter, ab dem zwei Titel als "sehr ähnlich" gelten
  const MIN_TITEL_AEHNLICHKEIT = 0.75;
  // Kürzere Titel ("iPhone 12") gibt es zu oft, um daraus etwas zu schließen
  const MIN_TITEL_WOERTER = 3;

  // Wörter ohne Unterscheidungskraft (normalisiert: Kleinbuchstaben, ae/oe/ue/ss)
  const FUELLWOERTER = new Set(('der die das den dem des ein eine einen einem einer und oder mit ohne fuer von vom '
    + 'zu zum zur in im an am auf aus bei als wie ab bis the of and for with to '
    + 'neu neue neuer neues neuwertig neuwertige neuwertiger gebraucht gebrauchte top zustand gut gute guter gutem '
    + 'sehr super toll tolle toller schoen schoene schoener ovp originalverpackt original verpackt unbenutzt '
    + 'unbespielt ungeoeffnet wenig kaum benutzt bespielt voll funktionsfaehig funktioniert einwandfrei '
    + 'verkaufe verkauf verkaufen biete suche tausche verschenken inkl inklusive zzgl plus nur noch versand abholung '
    + 'vb festpreis privat guenstig billig rechnung garantie np neupreis wow').split(' '));

  /** Bedeutungstragende Wörter eines Titels: { wort (Original), formen (normalisiert) } ohne Doppelte. */
  function titelWoerter(titel) {
    const gesehen = new Set();
    const ergebnis = [];
    for (const [wort] of String(titel ?? '').matchAll(/[\p{L}\p{N}]+(?:[-.][\p{L}\p{N}]+)*/gu)) {
      const form = AC.textHash.normalisiere(wort, { zahlenBehalten: true });
      const nutzlos = !form || gesehen.has(form) || (form.length < 2 && !/\d/.test(form))
        || form.split(' ').every((teil) => FUELLWOERTER.has(teil));
      if (nutzlos) continue;
      gesehen.add(form);
      ergebnis.push({ wort, form });
    }
    return ergebnis;
  }

  /** Modellbezeichnungen zählen am meisten, dann Zahlen, dann lange Wörter. */
  function gewicht({ form }) {
    const ziffer = /\d/.test(form);
    if (ziffer && /\p{L}/u.test(form)) return 4;
    if (ziffer) return 3;
    return form.length >= 5 ? 2 : 1;
  }

  /** Die bis zu 6 markantesten Wörter in der Reihenfolge des Titels. */
  function suchwoerter(titel) {
    return titelWoerter(titel)
      .map((eintrag, position) => ({ ...eintrag, position, gewicht: gewicht(eintrag) }))
      .sort((a, b) => b.gewicht - a.gewicht || a.position - b.position)
      .slice(0, MAX_SUCHWOERTER)
      .sort((a, b) => a.position - b.position)
      .map((eintrag) => eintrag.wort);
  }

  /** Sehr ähnlich: fast dieselben Wörter und exakt dieselben Zahlen. */
  function titelAehnlich(titelA, titelB) {
    const menge = (titel) => new Set(titelWoerter(titel).flatMap((w) => w.form.split(' '))
      .filter((teil) => !FUELLWOERTER.has(teil)));
    const a = menge(titelA);
    const b = menge(titelB);
    if (Math.min(a.size, b.size) < MIN_TITEL_WOERTER) return false;
    const zahlen = (m) => [...m].flatMap((teil) => teil.match(/\d+/g) || []).sort().join();
    if (zahlen(a) !== zahlen(b)) return false;
    const gemeinsam = [...a].filter((teil) => b.has(teil)).length;
    return gemeinsam / (a.size + b.size - gemeinsam) >= MIN_TITEL_AEHNLICHKEIT;
  }

  const ZEICHEN = { quot: '"', amp: '&', lt: '<', gt: '>', apos: "'" };
  const entschluessele = (text) => text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (ganz, code) => {
    if (code[0] !== '#') return ZEICHEN[code] ?? ganz;
    return String.fromCodePoint(code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1)));
  });

  /** Ein Ergebnis in die Form bringen, die das Panel braucht. Unbrauchbares ergibt null. */
  function ergebnisAus(roh) {
    const s = AC.selectors.suche;
    if (!/^\d{6,20}$/.test(String(roh?.id)) || typeof roh.title !== 'string') return null;
    const link = typeof roh.seoLink === 'string' && roh.seoLink.startsWith('/s-anzeige/') ? s.basisUrl + roh.seoLink : null;
    const bild = roh.imageList?.[0];
    const ort = [roh.locationName, roh.parentLocationName].filter(Boolean).join(' ');
    return {
      adId: String(roh.id),
      titel: roh.title.trim(),
      preis: typeof roh.price === 'string' ? roh.price.trim() || null : null,
      ort: ort || null,
      verkaeuferId: roh.userId ? String(roh.userId) : null,
      link,
      // dieselbe Bildgröße wie beim Hashen der geöffneten Anzeige
      bildUrl: AC.parser.bildUrlMitRegel(bild?.xLargeUrl || bild?.adTableThumbnailUrl, AC.selectors.bild.hashRegel),
      vorschauUrl: AC.parser.bildUrlMitRegel(bild?.adTableThumbnailUrl || bild?.xLargeUrl, AC.selectors.bild.vorschauRegel),
    };
  }

  /**
   * Liest die erste Ergebnisseite.
   * @returns {object[]|null} null, wenn die Seite nicht als Ergebnisseite lesbar ist
   */
  function leseErgebnisse(html) {
    const s = AC.selectors.suche;
    const treffer = String(html).match(s.jsonAttribut);
    if (treffer) {
      try {
        const props = AC.parser.dekodiereObjekt(JSON.parse(entschluessele(treffer[1])));
        const liste = props[s.ergebnisListe];
        if (Array.isArray(liste)) {
          return liste.map((eintrag) => ergebnisAus(eintrag?.[s.anzeige])).filter(Boolean);
        }
      } catch {
        return null;
      }
    }
    // Ergebnisseite ohne eine einzige Anzeige: keine Treffer, kein Lesefehler
    return s.ergebnisSeite.test(html) && !s.ergebnisEintrag.test(html) ? [] : null;
  }

  AC.suche = { suchwoerter, titelAehnlich, leseErgebnisse };
})();
