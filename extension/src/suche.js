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

  /* ---------- Bundles ---------- */

  // Hauptartikel plus weiteres Produkt: "Switch 2 + Spiel", "Kamera mit Objektiv", "inkl. Hülle"
  const BUNDLE_TRENNER = /\s+\+\s*|\s+(?:mit|inkl\.?|incl\.?|inklusive)\s+/i;
  // Hinter dem Trenner, aber kein weiteres Produkt ("mit OVP und Rechnung")
  const KEIN_PRODUKT = new Set('verpackung originalverpackung karton schachtel beleg papiere zertifikat'.split(' '));
  const leichtNormal = (text) => String(text).toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');

  /** Teilt den Titel am ersten Bundle-Trenner: { haupt, dazu } (dazu leer ohne Trenner). */
  function teileTitel(titel) {
    const text = String(titel ?? '');
    const treffer = text.match(BUNDLE_TRENNER);
    if (!treffer) return { haupt: text, dazu: '' };
    return { haupt: text.slice(0, treffer.index), dazu: text.slice(treffer.index + treffer[0].length) };
  }

  /** Bietet der Titel zum Hauptartikel ein weiteres Produkt an (Spiel, Zubehör …)? */
  function istBundle(titel) {
    const { haupt, dazu } = teileTitel(titel);
    if (!dazu || !/[\p{L}\p{N}]{2,}/u.test(haupt)) return false;
    return leichtNormal(dazu).split(/[^a-z0-9]+/)
      .some((wort) => wort.length >= 2 && /[a-z]/.test(wort) && !FUELLWOERTER.has(wort) && !KEIN_PRODUKT.has(wort));
  }

  /** Bei einem Bundle zählt für Suche und Preisvergleich nur der Hauptartikel. */
  function hauptartikel(titel) {
    const { haupt } = teileTitel(titel);
    return istBundle(titel) && titelWoerter(haupt).length >= 2 ? haupt : String(titel ?? '');
  }

  /** Die bis zu 6 markantesten Wörter in der Reihenfolge des Titels (bei Bundles des Hauptartikels). */
  function suchwoerter(titel) {
    return titelWoerter(hauptartikel(titel))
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

  // Mindestzahl an Kernwörtern, damit "enthält alle Kernwörter" etwas bedeutet
  const MIN_KERNWOERTER = 2;
  // Varianten, die ein anderes (meist teureres) Modell bezeichnen: "iPhone 13" ≠ "iPhone 13 Pro"
  const VARIANTEN = new Set(('pro max plus ultra mini lite air oled slim xl xxl fe digital '
    + 'limited special collectors sonderedition').split(' '));
  // Sondereditionen ("Zelda Edition", "Mario Kart Bundle") sind ein anderes, meist teureres
  // Produkt – außer der eigene Titel nennt dieselbe Edition (das Wort davor)
  const EDITIONEN = new Set(['edition', 'bundle']);

  // Preise unter diesem Anteil des Medians sind Ausreißer (Platzhalterpreise, Kleinteile)
  const AUSREISSER_ANTEIL = 0.1;
  // Zubehör, erkannt am Wortende ("Ledertasche", "Ladekabel"). Steht das Wort hinter
  // "mit", "inkl.", "+" usw., gehört das Zubehör nur zum Angebot dazu.
  const ZUBEHOER = /(tasche|huelle|case|cover|folie|schutzglas|panzerglas|kabel|ladegeraet|netzteil|adapter|halterung|staender|zubehoer|gehaeuse|armband|sticker|skin|poster|akku|dock|dockingstation|anleitung|gutschein|attrappe|dummy)[ns]?$/;
  const DAZU = /\b(?:mit|inkl|incl|inklusive|samt|nebst|und|plus)\b|[+&,;|]/i;
  // Gesuche, Vermietung, Defektes und leere Verpackungen verzerren den Preis
  const ANDERES_ANGEBOT = /\b(suche|gesucht|gesuch\w*|miete|mieten|vermiete|verleih|tausch\w*|gegen|defekte?[rsn]?|kaputte?[rsn]?|bastler|ersatzteile?|leerkarton|leerverpackung|leere (?:ovp|verpackung|karton|schachtel)|nur (?:ovp|verpackung|karton|schachtel|anleitung))\b/g;

  const normal = (text) => AC.textHash.normalisiere(text, { zahlenBehalten: true });

  const zubehoerArten = (titel) => normal(titel).split(' ').map((wort) => wort.match(ZUBEHOER)?.[1]).filter(Boolean);
  const andereArten = (titel) => normal(titel).match(ANDERES_ANGEBOT) || [];

  /** Ist das Ergebnis Zubehör, ein Gesuch, defekt …, die geprüfte Anzeige aber nicht? */
  // "Zelda für Switch 2", "Hülle passend zu iPhone 13": Spiel oder Zubehör für die Plattform
  const FUER = new Set(['fuer', 'for', 'zu', 'zum', 'zur', 'passend']);

  /**
   * Passen die Angebote nicht zusammen, weil nur einer der beiden Titel ein Kernwort erst hinter
   * "für"/"for"/"zu" nennt? Dann ist das eine ein Spiel/Zubehör, das andere die Plattform selbst –
   * in beide Richtungen: Konsolen zählen nicht für Spiele und Spiele nicht für Konsolen.
   */
  function istFuerPlattform(titel, eigenerTitel) {
    const kern = new Set(kernwoerter(eigenerTitel));
    const fuer = (text) => {
      const woerter = normal(text).split(' ');
      const ab = woerter.findIndex((wort) => FUER.has(wort));
      return ab >= 0 && woerter.slice(ab + 1).some((wort) => kern.has(wort));
    };
    return fuer(titel) !== fuer(eigenerTitel);
  }

  function istUnvergleichbar(titel, eigenerTitel) {
    // Zubehör, das nur zum eigenen Angebot dazukommt ("mit Hülle"), macht Hüllen nicht vergleichbar
    const eigeneZubehoer = new Set(zubehoerArten(String(eigenerTitel).split(DAZU)[0]));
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

  const teileVon = (titel) => new Set(titelWoerter(titel).flatMap((w) => w.form.split(' ')));

  /** Normalisierte Wörter der Suchanfrage ohne Füllwörter. */
  const kernwoerter = (titel) => [...new Set(suchwoerter(titel)
    .flatMap((wort) => normal(wort).split(' ')).filter((teil) => teil && !FUELLWOERTER.has(teil)))];

  /**
   * Gleiches Produkt: Der Titel enthält alle Kernwörter der Suchanfrage und nennt im
   * Hauptteil keine andere Variante ("Pro", "Max" …) und keine andere kurze Modellnummer.
   */
  function gleichesProdukt(eigenerTitel, titel) {
    const kern = kernwoerter(eigenerTitel);
    if (kern.length < MIN_KERNWOERTER) return false;
    const teile = teileVon(titel);
    if (!kern.every((teil) => teile.has(teil))) return false;
    const eigene = teileVon(eigenerTitel);
    const haupt = titelWoerter(String(titel).split(DAZU)[0]).flatMap((w) => w.form.split(' '));
    const andereEdition = haupt.some((teil, i) => {
      if (!EDITIONEN.has(teil) || eigene.has(teil)) return false;
      let davor = i - 1;
      while (davor >= 0 && EDITIONEN.has(haupt[davor])) davor--;
      return davor < 0 || !eigene.has(haupt[davor]);
    });
    return !andereEdition && !haupt
      .some((teil) => !eigene.has(teil) && (VARIANTEN.has(teil) || /^\d{1,2}$/.test(teil)));
  }

  /**
   * Median der Preise vergleichbarer Ergebnisse anderer Verkäufer (alle Kernwörter oder
   * sehr ähnlicher Titel, kein Zubehör, keine Gesuche, ohne Ausreißer nach unten).
   * @returns {{median:number|null, anzahl:number}} Preise in Cent
   */
  function preisVergleich(anzeige, ergebnisse) {
    const eigeneId = anzeige.verkaeufer?.id;
    const preise = ergebnisse
      .filter((e) => e.adId !== String(anzeige.anzeigenId) && !(eigeneId && e.verkaeuferId === eigeneId)
        && (titelAehnlich(anzeige.titel, e.titel) || gleichesProdukt(anzeige.titel, e.titel))
        && !istUnvergleichbar(e.titel, anzeige.titel) && !istFuerPlattform(e.titel, anzeige.titel))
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

  AC.suche = { suchwoerter, titelAehnlich, gleichesProdukt, leseErgebnisse, preisVergleich, istUnvergleichbar, istFuerPlattform, istBundle };
})();
