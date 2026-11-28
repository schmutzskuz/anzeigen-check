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

  // Wörter ohne Unterscheidungskraft: Sie fehlen in der Suchanfrage und zählen beim
  // Titelvergleich nicht. Schreibweise normalisiert (Kleinbuchstaben, ae/oe/ue/ss).
  // Nicht eintragen, was zum Produktnamen gehören kann ("Plus", "Verpackung", "Euro").
  const FUELLWOERTER = new Set([
    // Satzbau
    'der die das den dem des ein eine einen einem einer und oder mit ohne fuer von vom zu zum zur in im an am auf '
      + 'aus bei als wie ab bis the of and for with to sehr nur noch wow',
    // Zustand
    'neu neue neuer neues neuen neuem neuwertig neuwertige neuwertiger neuwertiges neuware nagelneu brandneu '
      + 'fabrikneu gebraucht gebrauchte gebrauchter gebrauchtes top topzustand zustand gut gute guter gutem guten '
      + 'gutes toll tolle toller tolles schoen schoene schoener schoenes gepflegt gepflegte gepflegter erhalten '
      + 'makellos unbenutzt unbenutzte unbespielt unbespielte ungeoeffnet ungeoeffnete versiegelt versiegelte '
      + 'versiegelter versiegeltes eingeschweisst sealed mint wenig kaum benutzt bespielt voll funktionsfaehig '
      + 'funktionsfaehige funktioniert einwandfrei',
    // Verpackung und Echtheit
    'ovp originalverpackt originalverpackte originalverpacktes original originale originaler originales originalen '
      + 'verpackt',
    // Händler und Werbung
    'haendler haendlerin fachhaendler haendlerware gewerblich angebot aktion sale rabatt sonderpreis schnaeppchen',
    // Verkauf, Versand, Preis
    'verkaufe verkauf verkaufen biete suche tausche verschenken privat inkl inklusive zzgl versand versandkostenfrei '
      + 'kostenlos gratis abholung abholpreis sofort lieferbar verfuegbar paypal vb vhb fp festpreis preis np '
      + 'neupreis guenstig billig mwst',
    // Belege
    'rechnung originalrechnung kassenbon bon quittung garantie restgarantie herstellergarantie gewaehrleistung',
  ].join(' ').split(' '));

  /**
   * Besteht ein (ggf. zusammengesetztes) Wort nur aus Füllwörtern?
   * "super" ist nur vor einem Füllwort eines: "Super-Zustand" ja, "Super Mario" nein.
   */
  function istFuellwort(form, naechsteForm) {
    const teile = form.split(' ');
    if (form === 'super') return !naechsteForm || istFuellwort(naechsteForm);
    return teile.every((teil, i) => FUELLWOERTER.has(teil) || (teil === 'super' && i < teile.length - 1));
  }

  /** Bedeutungstragende Wörter eines Titels: { wort (Original), form (normalisiert) } ohne Doppelte. */
  function titelWoerter(titel) {
    const alle = [...String(titel ?? '').matchAll(/[\p{L}\p{N}]+(?:[-.][\p{L}\p{N}]+)*/gu)]
      .map(([wort]) => ({ wort, form: AC.textHash.normalisiere(wort, { zahlenBehalten: true }) }))
      .filter((eintrag) => eintrag.form);
    const gesehen = new Set();
    return alle.filter(({ form }, i) => {
      const nutzlos = gesehen.has(form) || (form.length < 2 && !/\d/.test(form))
        || istFuellwort(form, alle[i + 1]?.form);
      gesehen.add(form);
      return !nutzlos;
    });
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

  /* ---------- Preisvergleich ---------- */

  // Preise unter diesem Anteil des Medians sind Ausreißer (Platzhalterpreise, Kleinteile)
  const AUSREISSER_ANTEIL = 0.1;
  // Zubehör, erkannt am Wortende ("Ledertasche", "Ladekabel"). Steht das Wort hinter
  // "mit", "inkl.", "+" usw., gehört das Zubehör nur zum Angebot dazu.
  const ZUBEHOER = /(tasche|huelle|case|cover|folie|schutzglas|panzerglas|kabel|ladegeraet|netzteil|adapter|halterung|staender|zubehoer|gehaeuse|armband|sticker|skin|poster|akku|dock|dockingstation|anleitung|gutschein|attrappe|dummy)[ns]?$/;
  const DAZU = /\b(?:mit|inkl|incl|inklusive|samt|nebst|und|plus)\b|[+&,;|]/i;
  // Gesuche, Vermietung, Defektes und leere Verpackungen verzerren den Preis
  const ANDERES_ANGEBOT = /\b(suche|gesucht|miete|mieten|vermiete|verleih|tausche|tausch|defekte?[rsn]?|kaputte?[rsn]?|bastler|ersatzteile?|leerkarton|leerverpackung|leere (?:ovp|verpackung|karton|schachtel)|nur (?:ovp|verpackung|karton|schachtel|anleitung))\b/g;

  const normal = (text) => AC.textHash.normalisiere(text, { zahlenBehalten: true });

  const zubehoerArten = (titel) => normal(titel).split(' ').map((wort) => wort.match(ZUBEHOER)?.[1]).filter(Boolean);
  const andereArten = (titel) => normal(titel).match(ANDERES_ANGEBOT) || [];

  /** Ist das Ergebnis Zubehör, ein Gesuch, defekt …, die geprüfte Anzeige aber nicht? */
  function istUnvergleichbar(titel, eigenerTitel) {
    const eigeneZubehoer = new Set(zubehoerArten(eigenerTitel));
    const eigeneAndere = new Set(andereArten(eigenerTitel));
    const hauptteil = String(titel).split(DAZU)[0];
    return zubehoerArten(hauptteil).some((art) => !eigeneZubehoer.has(art))
      || andereArten(titel).some((art) => !eigeneAndere.has(art));
  }

  function median(werte) {
    const sortiert = [...werte].sort((a, b) => a - b);
    const mitte = Math.floor(sortiert.length / 2);
    return sortiert.length % 2 ? sortiert[mitte] : Math.round((sortiert[mitte - 1] + sortiert[mitte]) / 2);
  }

  /**
   * Median der Preise vergleichbarer Ergebnisse anderer Verkäufer (ähnlicher Titel,
   * kein Zubehör, ohne Ausreißer nach unten).
   * @returns {{median:number|null, anzahl:number}} Preise in Cent
   */
  function preisVergleich(anzeige, ergebnisse) {
    const eigeneId = anzeige.verkaeufer?.id;
    const preise = ergebnisse
      .filter((e) => e.adId !== String(anzeige.anzeigenId) && !(eigeneId && e.verkaeuferId === eigeneId)
        && titelAehnlich(anzeige.titel, e.titel) && !istUnvergleichbar(e.titel, anzeige.titel))
      .map((e) => (e.preis ? AC.parser.euroTextZuCent(e.preis) : null))
      .filter((cent) => cent > 0);
    if (!preise.length) return { median: null, anzahl: 0 };
    const untergrenze = median(preise) * AUSREISSER_ANTEIL;
    const bereinigt = preise.filter((cent) => cent >= untergrenze);
    return { median: median(bereinigt), anzahl: bereinigt.length };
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

  AC.suche = { suchwoerter, titelAehnlich, leseErgebnisse, preisVergleich, istUnvergleichbar };
})();
