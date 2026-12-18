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

  // Farben (normalisiert), auch englische und Hersteller-Farbnamen
  const FARBEN = new Set(('schwarz weiss grau silber gold golden blau rot gruen gelb rosa pink lila violett orange braun '
    + 'beige tuerkis burgunder burgundy bordeaux black white grey gray silver blue red green yellow purple '
    + 'titan titanium natur natural space spacegrau graphit graphite mitternacht midnight polarstern starlight '
    + 'polar sierra alpin alpine deep wuestensand desert ultramarin teal cosmic jet sage lavendel lavender '
    + 'creme cream sand anthrazit dunkelblau hellblau dunkelgrau hellgrau mint oliv olive olivgruen').split(' '));

  // Technische Zusätze ohne Unterscheidungskraft für die Suche: Fast jedes Angebot hat sie, nur
  // wenige nennen sie im Titel ("PS5 Pro 4K"). Sie fehlen in Suchanfrage und Titelvergleich.
  const TECHNIK = new Set(('4k 8k uhd hdr hdr10 fhd fullhd qhd 720p 1080p 1440p 2160p').split(' '));
  const istTechnik = (form) => TECHNIK.has(form) || /^\d{2,3}(hz|fps)$/.test(form);

  /**
   * Modell- und Teilenummern des Herstellers ("CFI-7121", "HEG-001", "MQ6T3ZD/A"): Kaum jemand nennt
   * sie im Titel, als Suchwort oder Pflichtwort verhindern sie also fast jeden Treffer.
   * Produktnamen mit Zahlen bleiben ("PS5", "RTX 4090", "WH-1000XM5", "i7-12700K", "Galaxy S24").
   */
  const MODELLNUMMER = /^[a-z]{2,4}-[a-z]?\d{3,5}[a-z]{0,2}$/i;
  const KEINE_MODELLNUMMER = /^(?:rtx|gtx|rx|gt)-/i;
  function istModellnummer(wort) {
    const text = String(wort);
    if (MODELLNUMMER.test(text)) return !KEINE_MODELLNUMMER.test(text);
    // Teilenummern mit vielen Wechseln zwischen Buchstaben und Ziffern ("MQ6T3ZD")
    const roh = text.replace(/[-.]/g, '');
    if (roh.length < 6 || !/\d/.test(roh) || !/\p{L}/u.test(roh)) return false;
    return (roh.match(/\p{L}+|\d+/gu) || []).length >= 5;
  }

  /**
   * Besteht ein (ggf. zusammengesetztes) Wort nur aus Füllwörtern?
   * "super" ist nur vor einem Füllwort eines: "Super-Zustand" ja, "Super Mario" nein.
   */
  function istFuellwort(form, naechsteForm) {
    const teile = form.split(' ');
    if (form === 'super') return !naechsteForm || istFuellwort(naechsteForm);
    return teile.every((teil, i) => FUELLWOERTER.has(teil) || (teil === 'super' && i < teile.length - 1));
  }

  /**
   * Bindestrich als Trenner zwischen Wörtern ("Wild-ZELDA BOTW-Nintendo") statt in einem
   * zusammengesetzten Namen: Beide Teile haben mindestens 3 Zeichen, einer mindestens 4.
   * "Joy-Con", "Wi-Fi", "USB-C", "Mini-PC", "PS5-Pro" bleiben ein Wort.
   */
  function trenneBindestriche(wort) {
    if (!wort.includes('-')) return [wort];
    const teile = wort.split('-');
    const ergebnis = [teile[0]];
    for (const teil of teile.slice(1)) {
      const links = ergebnis[ergebnis.length - 1].split('-').pop();
      const trennen = links.length >= 3 && teil.length >= 3 && Math.max(links.length, teil.length) >= 4;
      if (trennen) ergebnis.push(teil);
      else ergebnis[ergebnis.length - 1] += `-${teil}`;
    }
    return ergebnis;
  }

  /**
   * Ist das Wort eine Abkürzung aus den Anfangsbuchstaben aufeinanderfolgender Wörter des Titels
   * ("botw" = "Breath of the Wild", "totk" = "Tears of the Kingdom")? Dann ist es doppelt.
   * @param alle alle Wörter des Titels als { form }, auch Füllwörter
   */
  function istAbkuerzungImTitel(form, alle, stelle) {
    if (!/^[a-z]{3,6}$/.test(form)) return false;
    for (let start = 0; start + form.length <= alle.length; start++) {
      if (stelle >= start && stelle < start + form.length) continue;
      const anfang = alle.slice(start, start + form.length).map((w) => w.form[0]).join('');
      if (anfang === form) return true;
    }
    return false;
  }

  /** Bedeutungstragende Wörter eines Titels: { wort (Original), form (normalisiert) } ohne Doppelte. */
  function titelWoerter(titel) {
    // "256 GB" und "256GB" sind dieselbe Angabe
    const text = String(titel ?? '').replace(/(\d)\s+(gb|tb)(?![\p{L}\p{N}])/giu, '$1$2')
      // Länderkennung hinter Teilenummern ("MQ6T3ZD/A") gehört zur Nummer
      .replace(/\b([A-Z0-9]{5,})\/[A-Z]{1,2}\b/g, '$1');
    const alle = [...text.matchAll(/[\p{L}\p{N}]+(?:[-.][\p{L}\p{N}]+)*/gu)]
      .filter(([wort]) => !istModellnummer(wort))
      .flatMap(([wort]) => trenneBindestriche(wort))
      .map((wort) => ({ wort, form: AC.textHash.normalisiere(wort, { zahlenBehalten: true }) }))
      .filter((eintrag) => eintrag.form);
    const gesehen = new Set();
    return alle.filter(({ wort, form }, i) => {
      // Abkürzung, die der Titel ausgeschrieben schon nennt ("BOTW" neben "Breath of the Wild")
      if (istAbkuerzungImTitel(form, alle, i)) return false;
      // Einzelne Großbuchstaben hinter dem ersten Wort sind Modellbezeichnungen ("Series X")
      const modellBuchstabe = i > 0 && /^[A-Z]$/.test(wort);
      // Farben und technische Zusätze spielen für Suche und Vergleich keine Rolle ("Burgunder", "4K")
      const nutzlos = gesehen.has(form) || (form.length < 2 && !/\d/.test(form) && !modellBuchstabe) || FARBEN.has(form) || istTechnik(form)
        || istFuellwort(form, alle[i + 1]?.form);
      gesehen.add(form);
      return !nutzlos;
    });
  }

  /** Modellbezeichnungen zählen am meisten, dann Zahlen, dann lange Wörter. */
  function gewicht({ form }) {
    const ziffer = /\d/.test(form);
    if (ziffer && /\p{L}/u.test(form)) return 4;
    // Modellzusätze ("Pro Max", "Plus", "Ultra") bezeichnen ein anderes Gerät und dürfen nicht wegfallen
    if (ziffer || VARIANTEN.has(form)) return 3;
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

  // Bei der Ally-Reihe gehören sowohl "Xbox" als auch das einzelne "X" zum Modell.
  function allyNamen(text) {
    const muster = /\b(?:(?:xbox rog|rog xbox|rog|xbox) ally(?: ?x)?|ally ?x)\b/g;
    return new Set((normal(text).match(muster) || []).map((name) =>
      'ROG ' + (name.includes('xbox') ? 'Xbox ' : '') + (name.endsWith('x') ? 'Ally X' : 'Ally')));
  }

  // Nur das Gerät suchen, damit auch kurze Titel ohne CPU, SSD oder "Handheld" auftauchen.
  function allyModell(titel) {
    if (!/ally/i.test(titel)) return null;
    const haupt = normal(String(titel).split(DAZU)[0]);
    if (!/(?:\b(?:rog|xbox) allyx?\b|^(?:asus )?ally ?x\b)/.test(haupt) || geraeteTyp(titel) !== 'konsolen') return null;
    // Auch nach einem Trenner kann ein zweites, widersprüchliches Modell stehen.
    const modelle = allyNamen(titel);
    const [modell] = modelle;
    const unklar = modelle.size !== 1 || (!modell.includes('Xbox') && /\bxbox\b/.test(haupt));
    return { name: modell, unklar };
  }

  // Im Haupttitel ist „Ally X 2 TB“ üblich. Bei Beigaben und im Fließtext
  // braucht die Kapazität einen ausdrücklichen Bezug zur internen SSD.
  function allyTechnik(text, beschreibung = false) {
    const cpus = new Set();
    const ssds = new Set();
    let unklar = false;
    // „SSD mit 2 TB“ und „Speicherkarte mit 1 TB“ als Einheit lesen.
    const angaben = String(text ?? '').replace(/\b(?:micro\s*sd|sd)(?:xc|hc)?(?:[ -]?karte)?\b/gi, 'Speicherkarte')
      .replace(/\b(ssds?|nvme|speicherkarte|ram)\s+mit\s+(?=\d)/gi, '$1 ');
    for (const [i, roh] of angaben.split(DAZU).entries()) {
      const teil = normal(roh);
      for (const m of teil.matchAll(/\bz\s?([12])\s?(extreme|a|e)?\b/g)) {
        cpus.add(m[1] + (m[2] === 'e' ? 'extreme' : m[2] ?? ''));
      }
      for (const treffer of teil.matchAll(/\b(\d{1,4}) ?(gb|tb)\b/g)) {
        const groesse = allySpeicher(treffer[0]);
        if (!groesse) continue;
        const davor = teil.slice(0, treffer.index).trim();
        const danach = teil.slice(treffer.index + treffer[0].length).trim();
        if (/\b(?:kein[emnsr]?|nicht|ohne|statt|fuer|bis zu|maximal|optional)(?: \w+){0,2}$/.test(davor)) continue;
        if (/\b(?:speicherkarte|extern\w*(?: ssd| nvme| festplatte)?|usb(?: stick| ssd)?|hdd)$/.test(davor)
          || /^(?:speicherkarte|(?:ssd |nvme )?(?:extern\w*|usb|gehaeuse)|hdd|ram|arbeitsspeicher)\b/.test(danach)
          || (/\b(?:ram|arbeitsspeicher)$/.test(davor) && !/\d ?gb (?:ram|arbeitsspeicher)$/.test(davor))) continue;
        const intern = /\b(?:ssd|nvme|intern(?:e[mnrs]?)?)(?: speicher)?$/.test(davor)
          || /^(?:ssd|nvme|intern(?:e[mnrs]?)?)\b/.test(danach);
        if (!intern && (i || beschreibung)) {
          if (!beschreibung || /^(?:oder|bzw)\b/.test(danach) || /\b(?:oder|bzw)$/.test(davor)) unklar = true;
          continue;
        }
        ssds.add(groesse);
      }
    }
    const namen = beschreibung && /\b(?:rog|xbox)\b/i.test(text) ? allyNamen(text) : new Set();
    return { modell: [...namen][0], cpu: [...cpus][0], ssd: [...ssds][0],
      unklar: unklar || namen.size > 1 || cpus.size > 1 || ssds.size > 1 };
  }

  function allyVariante(titel, variante = null) {
    const modell = allyModell(titel);
    if (!modell) return null;
    const haupt = allyTechnik(titel);
    const zusatz = variante?.ally;
    const ssd = zusatz?.ssd ?? variante?.speicher;
    const unklar = modell.unklar || haupt.unklar || zusatz?.unklar
      || (zusatz?.modell && modell.name !== zusatz.modell)
      || (haupt.cpu && zusatz?.cpu && haupt.cpu !== zusatz.cpu)
      || (haupt.ssd && ssd && haupt.ssd !== ssd);
    return {
      modell: unklar ? null : modell.name,
      cpu: unklar ? null : haupt.cpu ?? zusatz?.cpu ?? null,
      ssd: unklar ? null : haupt.ssd ?? ssd ?? null,
      unklar: Boolean(unklar),
    };
  }

  // Kleine GB-Angaben (Arbeitsspeicher) dürfen abweichende SSDs nicht verdecken.
  function allySpeicher(angabe) {
    const wert = angabe.replace(' ', '');
    return wert.endsWith('tb') || parseInt(wert, 10) >= 128 ? wert : null;
  }

  /** Die bis zu 6 markantesten Wörter in der Reihenfolge des Titels (bei Bundles des Hauptartikels). */
  function titelSuchwoerter(titel) {
    // Bei einem Gerät kommt Zubehör nie in die Suche ("Ps5 + Controller Digital Slim Edition"
    // sucht nach "Ps5 Digital Slim Edition"), sonst fände die Suche vor allem Controller
    const geraet = geraeteTyp(titel);
    return titelWoerter(hauptartikel(titel))
      .filter((eintrag) => !geraet || !geraeteZubehoer(eintrag.wort).length)
      .map((eintrag, position) => ({ ...eintrag, position, gewicht: gewicht(eintrag) }))
      .sort((a, b) => b.gewicht - a.gewicht || a.position - b.position)
      .slice(0, MAX_SUCHWOERTER)
      .sort((a, b) => a.position - b.position)
      .map((eintrag) => eintrag.wort);
  }

  /**
   * Suchwörter; mit einer Variante aus der Beschreibung wird die Variante Teil der Suche:
   * Der Titel endet beim letzten Wort, das die Variante schon nennt ("Switch 2 Zelda" +
   * "Zelda Edition" → "Switch 2 Zelda Edition"), sonst wird sie angehängt ("PS5 Digital Edition").
   */
  function suchwoerter(titel, variante = null) {
    const ally = allyModell(titel);
    if (ally && !ally.unklar) return ally.name.split(' ');
    const basis = titelSuchwoerter(titel);
    if (!variante?.woerter?.length) return basis;
    const form = (wort) => normal(wort);
    const letzte = basis.reduce((ende, wort, i) => (variante.woerter.includes(form(wort)) ? i : ende), -1);
    const vorne = letzte >= 0 ? basis.slice(0, letzte + 1) : basis;
    const vorhanden = new Set(vorne.flatMap((wort) => form(wort).split(' ')));
    const dazu = variante.anzeige.filter((wort) => !vorhanden.has(form(wort)));
    return [...vorne.slice(0, Math.max(1, MAX_SUCHWOERTER - dazu.length)), ...dazu].slice(0, MAX_SUCHWOERTER);
  }

  /* ---------- Variante aus der Beschreibung ---------- */

  // Wörter, die eine Edition näher beschreiben; innerhalb derselben Edition kein anderes Produkt
  const EDITIONS_ZUSATZ = new Set(('limited special collectors collector anniversary deluxe premium '
    + 'jubilaeum jubilaeums jahre th').split(' '));
  // Davor stehend heben sie die Variante auf: "keine Limited Edition", "passt auch zur Pro-Version"
  const VERNEINUNG = new Set('kein keine keinen keiner keinem nicht ohne no not non statt anstatt'.split(' '));
  const BEZUG = new Set('fuer for zu zum zur passt passend passende kompatibel auch wie oder bzw'.split(' '));
  // Danach stehend ist das Variantenwort Teil eines Zubehörs oder Hinweises ("Pro Controller")
  const KEINE_VARIANTE_DANACH = new Set('controller version versionen modell joycon joy con'.split(' '));
  const SPEICHER = /^(\d{2,4})(gb|tb)$/;

  /** Wörter der Beschreibung als { wort (Original), form (normalisiert, mit Zahlen) }. */
  function beschreibungsWoerter(text) {
    return [...String(text ?? '').matchAll(/[\p{L}\p{N}]+/gu)]
      .map(([wort]) => ({ wort, form: normal(wort) }))
      .filter((w) => w.form && !w.form.includes(' '));
  }

  /** Steht kurz vor Position i eine Verneinung oder ein Bezug ("für", "passt zu")? */
  function aufgehoben(woerter, i) {
    return woerter.slice(Math.max(0, i - 3), i).some((w) => VERNEINUNG.has(w.form) || BEZUG.has(w.form));
  }

  /**
   * Variante, die nur die Beschreibung nennt: "Zelda Edition", "Digital Edition", "Pro",
   * Speichergröße "256 GB". Nicht bei Verneinung oder Bezug ("keine Limited Edition",
   * "passt auch zur Pro-Version").
   * @returns {{text:string, anzeige:string[], woerter:string[], pflicht:string[], edition:boolean, speicher:string|null}|null}
   *   anzeige: Wörter für Suche und Panel, woerter: normalisiert (zählen wie Titelwörter),
   *   pflicht: müssen Vergleichsanzeigen enthalten, speicher: z. B. "256gb"
   */
  function varianteAusBeschreibung(titel, beschreibung) {
    const ally = allyVariante(titel);
    const eigene = teileVon(titel);
    const kern = new Set(kernwoerter(titel));
    const woerter = beschreibungsWoerter(beschreibung);
    let gefunden = null;
    const technik = ally && allyTechnik(beschreibung, true);
    let speicher = null;
    if (technik?.ssd && !ally.ssd) speicher = allyVariante(titel, { ally: technik }).ssd;
    const titelSpeicher = ally ? Boolean(ally.ssd) : speicherVon(titel).length > 0;

    for (let i = 0; i < woerter.length; i++) {
      const { form } = woerter[i];
      // Edition mit bis zu zwei beschreibenden Wörtern davor
      if (!gefunden && (form === 'edition' || form === 'sonderedition')) {
        let start = i;
        while (start > i - 2 && start > 0) {
          const davor = woerter[start - 1].form;
          if (FUELLWOERTER.has(davor) || VERNEINUNG.has(davor) || BEZUG.has(davor)) break;
          start--;
        }
        const zusatz = woerter.slice(start, i);
        if (zusatz.length && !aufgehoben(woerter, start)) {
          const neu = zusatz.filter((w) => !eigene.has(w.form));
          if (neu.length || !eigene.has(form)) {
            const anzeige = [...zusatz, woerter[i]].map((w) => w.wort);
            gefunden = {
              anzeige, edition: true,
              woerter: [...zusatz, woerter[i]].map((w) => w.form),
              // Neue Beschreibung (z. B. "digital") genügt; nennt der Titel sie schon ("Zelda"),
              // muss die Vergleichsanzeige das Wort "Edition" enthalten
              pflicht: neu.length ? [neu[neu.length - 1].form] : [form],
            };
          }
        }
        continue;
      }
      // Einzelnes Variantenwort direkt hinter einem Kernwort des Titels ("PS5 Pro")
      if (!gefunden && VARIANTEN.has(form) && i > 0 && kern.has(woerter[i - 1].form) && !eigene.has(form)
        // "Pro Hülle" ist Zubehör, "Pro Akku 90 %" beschreibt das Gerät
        && !KEINE_VARIANTE_DANACH.has(woerter[i + 1]?.form)
        && !(ZUBEHOER.test(woerter[i + 1]?.form || '') && woerter[i + 1]?.form !== 'akku')
        && woerter[i + 1]?.form !== 'edition' && !aufgehoben(woerter, i - 1)) {
        gefunden = { anzeige: [woerter[i].wort], woerter: [form], pflicht: [form], edition: false };
        continue;
      }
      // Speichergröße ("256 GB", "1TB"), nur wenn der Titel keine nennt
      if (!ally && !speicher && !titelSpeicher) {
        const zusammen = form.match(SPEICHER);
        const getrennt = /^\d{2,4}$/.test(form) && /^(gb|tb)$/.test(woerter[i + 1]?.form || '');
        if ((zusammen || getrennt) && !aufgehoben(woerter, i)) {
          speicher = zusammen ? form : form + woerter[i + 1].form;
        }
      }
    }
    if (!gefunden && !speicher && !technik?.modell && !technik?.cpu && !technik?.ssd && !technik?.unklar) return null;
    const ergebnis = gefunden || { anzeige: [], woerter: [], pflicht: [], edition: false };
    const speicherText = speicher ? speicher.replace(/(\d+)(gb|tb)/, (_, z, e) => `${z} ${e.toUpperCase()}`) : null;
    return {
      ...ergebnis,
      ...(technik && { ally: technik }),
      speicher,
      text: [ergebnis.anzeige.join(' '), speicherText].filter(Boolean).join(', '),
    };
  }

  /** Speichergrößen in einem Titel ("256gb", auch "256 GB"). */
  const speicherVon = (titel) => [...normal(titel).matchAll(/(\d{1,4})\s?(gb|tb)\b/g)].map((m) => m[1] + m[2]);
  const istSpeicher = (teil) => /^\d{1,4}(gb|tb)$/.test(teil);

  // Marken stehen oft nicht im Titel ("iPhone 18 Pro Max" ohne "Apple"): nicht Pflicht im Vergleich
  const MARKEN = new Set(('apple samsung sony nintendo microsoft google xiaomi huawei honor oneplus oppo motorola '
    + 'nokia lenovo asus acer hp dell lg msi gigabyte nvidia amd intel logitech bose jbl canon nikon fujifilm '
    + 'panasonic philips dyson bosch siemens miele').split(' '));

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

  // Ab so vielen Preisen gilt der Vergleich (wie GRENZEN.preisMinVergleichswerte in rules.js)
  const MIN_VERGLEICHSPREISE = 5;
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
      || andereArten(titel).some((art) => !eigeneAndere.has(art))
      || geraeteZubehoerFremd(titel, eigenerTitel);
  }

  /* ---------- Geräte ---------- */

  // Gerätetyp aus dem Titel (normalisiert). Reihenfolge zählt: Tablet vor Handy ("Galaxy Tab"),
  // Notebook und PC vor Grafikkarte ("Laptop mit RTX 4060" zählt als Notebook)
  const GERAETE = [
    { typ: 'konsolen', muster: /^(?:asus )?ally ?x\b|\b(?:playstation [2-5]|ps[2-5]|xbox|nintendo switch|switch (?:2|oled|lite)|steam ?deck|rog allyx?|legion go|spielkonsole|konsole)\b/ },
    { typ: 'tablets', muster: /\b(?:ipad|tablet|galaxy tab)\b/ },
    { typ: 'notebooks', muster: /\b(?:macbook|laptop|notebook|thinkpad|chromebook)\b/ },
    // "PC" allein ist oft Zubehör oder Möbel ("PC Tisch"): nur mit Hinweis auf die Hardware
    { typ: 'pcs', muster: /\b(?:gaming ?pc|computer)\b|\bpc\b.*\b(?:rtx|gtx|ryzen|intel|i[3579]|ssd)\b/ },
    { typ: 'grafikkarten', muster: /\b(?:rtx ?\d{4}|gtx ?\d{3,4}|radeon|rx ?\d{4}|grafikkarte)\b/ },
    { typ: 'handy', muster: /\b(?:iphone|smartphone|handy|galaxy (?:s|a|z) ?\d+|galaxy z ?(?:fold|flip)|pixel ?\d|oneplus|xiaomi|redmi)\b/ },
  ];
  // In "Videospiele" sind Titel mit Konsolennamen meist Spiele: Dort zählt eine Konsole erst mit
  // einem Hinweis auf die Hardware
  const HARDWARE = /\b(?:konsole|console|slim|digital|disc|pro|series [xs]|one [xs]|oled|lite|\d{2,4} ?gb|\d ?tb|bundle)\b/;
  // Zubehör und Spiele zu einem Gerät, erkannt am Wortende ("Ladekabel", "Konsolenspiel")
  const GERAETE_ZUBEHOER = /(controller|dualsense|joycon|aufsteller|ladestation|ladestaender|staender|standfuss|halterung|spiel|game|amiibo|figur|headset|kopfhoerer|lenkrad|fernbedienung|skin|sticker|tasche|huelle|case|cover|folie|panzerglas|schutzglas|kabel|netzteil|ladegeraet|adapter|dock|dockingstation|akku|ersatzteil|attrappe|dummy|tastatur|maus|stift|pencil|zubehoer|tisch|stuhl|monitor)(?:n|s|e|en)?$/;

  /** Zubehör-Arten in einem Text (am Wortende erkannt, normalisiert). */
  const geraeteZubehoer = (text) => normal(text).replace(/\bjoy con/g, 'joycon').split(' ')
    .map((wort) => wort.match(GERAETE_ZUBEHOER)?.[1]).filter(Boolean);

  /**
   * Gerätetyp des Titels ('konsolen', 'handy', 'tablets', 'notebooks', 'pcs', 'grafikkarten')
   * oder null. Kein Gerät: Zubehör oder Spiel im Hauptteil ("Hülle iPhone 13", "Zelda Spiel")
   * oder ein Bezug wie "für Switch 2". In "Videospiele" braucht eine Konsole einen Hinweis auf
   * die Hardware ("Slim", "Series X", "1 TB", "Konsole" …).
   */
  function geraeteTyp(titel, kategorieId = null) {
    const haupt = normal(String(titel ?? '').split(DAZU)[0]);
    if (!haupt || geraeteZubehoer(haupt).length) return null;
    const woerter = haupt.split(' ');
    if (woerter.some((wort, i) => FUER.has(wort) && i < woerter.length - 1)) return null;
    const typ = GERAETE.find((g) => g.muster.test(haupt))?.typ ?? null;
    if (typ === 'konsolen' && String(kategorieId) === String(AC.selectors.kategorien.videospiele)
      && !HARDWARE.test(normal(titel))) return null;
    return typ;
  }

  /**
   * Kategorie für die Suche: Nennt der Titel ein Gerät, die passende Gerätekategorie (Konsole in
   * "Videospiele" oder "Weitere Elektronik" → "Konsolen"), sonst die Kategorie der Anzeige.
   * @returns {{id:string|null, geraet:string|null, geaendert:boolean}}
   */
  function zielKategorie(anzeige) {
    const eigene = /^\d{1,6}$/.test(String(anzeige.kategorieId ?? '')) ? String(anzeige.kategorieId) : null;
    const geraet = geraeteTyp(anzeige.titel, eigene);
    const ziel = geraet ? String(AC.selectors.kategorien[geraet]) : eigene;
    return { id: ziel, geraet, geaendert: Boolean(geraet) && ziel !== eigene };
  }

  /**
   * Ist der eigene Titel ein Gerät, zählen Angebote mit anderem Zubehör nicht: im Hauptteil gar
   * keins ("Xbox Series X Controller"), dahinter ("mit Aufsteller") nur, was der eigene Titel nennt.
   */
  function geraeteZubehoerFremd(titel, eigenerTitel) {
    if (!geraeteTyp(eigenerTitel)) return false;
    const [eigenerHaupt, ...eigenerRest] = String(eigenerTitel).split(DAZU);
    const imHaupt = new Set(geraeteZubehoer(eigenerHaupt));
    const ueberall = new Set([...imHaupt, ...geraeteZubehoer(eigenerRest.join(' '))]);
    const [haupt, ...rest] = String(titel).split(DAZU);
    return geraeteZubehoer(haupt).some((art) => !imHaupt.has(art))
      || geraeteZubehoer(rest.join(' ')).some((art) => !ueberall.has(art));
  }

  function median(werte) {
    const sortiert = [...werte].sort((a, b) => a - b);
    const mitte = Math.floor(sortiert.length / 2);
    return sortiert.length % 2 ? sortiert[mitte] : Math.round((sortiert[mitte - 1] + sortiert[mitte]) / 2);
  }

  const teileVon = (titel) => new Set(titelWoerter(titel).flatMap((w) => w.form.split(' ')));

  /** Normalisierte Wörter der Suchanfrage ohne Füllwörter (mit Variante aus der Beschreibung). */
  // Von der Variante muss nur der Pflichtteil in der Vergleichsanzeige stehen
  // ("Digital", nicht zusätzlich "Edition": "PS5 Digital" ist dasselbe Produkt)
  const kernwoerter = (titel, variante = null) => {
    const titelTeile = variante ? new Set(normal(titel).split(' ')) : null;
    return [...new Set(suchwoerter(titel, variante)
      .flatMap((wort) => normal(wort).split(' '))
      .filter((teil) => teil && !FUELLWOERTER.has(teil))
      .filter((teil) => !variante || titelTeile.has(teil) || variante.pflicht.includes(teil)
        || !variante.woerter.includes(teil)))];
  };

  /**
   * Pflichtwörter für den Vergleich: Kernwörter ohne Marke und ohne Speicherangabe (die
   * prüft gleichesProdukt eigens: eine andere Größe passt nicht, keine Angabe schon).
   */
  const pflichtwoerter = (titel, variante = null) => {
    const kern = kernwoerter(titel, variante);
    const ohne = kern.filter((teil) => !istSpeicher(teil) && !MARKEN.has(teil));
    return ohne.length >= MIN_KERNWOERTER ? ohne : kern.filter((teil) => !istSpeicher(teil));
  };

  // Innerhalb einer Edition ("Zelda Edition") beschreiben diese Angaben dieselbe Edition genauer
  const istEditionsZusatz = (teil) => EDITIONS_ZUSATZ.has(teil) || /^\d{1,2}(th|st|nd|rd)?$/.test(teil);

  /**
   * Gleiches Produkt: Der Titel enthält alle Kernwörter der Suchanfrage und nennt im
   * Hauptteil keine andere Variante ("Pro", "Max" …) und keine andere kurze Modellnummer.
   * Eine Variante aus der Beschreibung zählt wie ein Teil des eigenen Titels und muss in
   * der Vergleichsanzeige stehen; eine andere Speichergröße passt nicht.
   */
  function gleichesProdukt(eigenerTitel, titel, variante = null, { speicherEgal = false, beschreibung } = {}) {
    const ally = allyVariante(eigenerTitel, variante);
    const andere = allyVariante(titel, ally && beschreibung ? { ally: allyTechnik(beschreibung, true) } : null);
    if (ally || andere) {
      if (ally?.modell !== andere?.modell) return false;
      if (ally.unklar || andere.unklar) return false;
      if (ally.cpu && andere.cpu && ally.cpu !== andere.cpu) return false;
      if (ally.ssd && ally.ssd !== andere.ssd) return false;
    }
    const kern = pflichtwoerter(eigenerTitel, variante);
    if (kern.length < MIN_KERNWOERTER) return false;
    const teile = teileVon(ally ? titel.replace(/\ballyx\b/gi, 'Ally X') : titel);
    // Die Ally-Prüfung oben verlangt bei bekannter SSD auch einen Nachweis im Angebot.
    // Für andere Geräte bleibt eine fehlende Größenangabe zulässig.
    const eigenerSpeicher = speicherVon(eigenerTitel);
    const andererSpeicher = speicherVon(titel);
    if (!ally && !speicherEgal && eigenerSpeicher.length && andererSpeicher.length && !andererSpeicher.some((s) => eigenerSpeicher.includes(s))) return false;
    if (!ally && !kern.every((teil) => teile.has(teil))) return false;
    if (variante?.pflicht?.some((teil) => !teile.has(teil))) return false;
    if (!ally && variante?.speicher && !speicherEgal) {
      const andere = speicherVon(titel);
      if (andere.length && !andere.includes(variante.speicher)) return false;
    }
    const eigene = new Set([...teileVon(eigenerTitel), ...(variante?.woerter ?? [])]);
    const erlaubt = (teil) => eigene.has(teil) || (variante?.edition && istEditionsZusatz(teil));
    const hauptteil = String(titel).split(DAZU)[0];
    const haupt = titelWoerter(ally ? hauptteil.replace(/\b\d{1,4}\s+(?:gb|tb)\b/gi, '') : hauptteil).flatMap((w) => w.form.split(' '));
    const andereEdition = haupt.some((teil, i) => {
      if (!EDITIONEN.has(teil) || eigene.has(teil)) return false;
      let davor = i - 1;
      while (davor >= 0 && EDITIONEN.has(haupt[davor])) davor--;
      return davor < 0 || !eigene.has(haupt[davor]);
    });
    return !andereEdition && !haupt
      .some((teil) => !erlaubt(teil) && (VARIANTEN.has(teil) || /^\d{1,2}$/.test(teil)));
  }

  /**
   * Median der Preise vergleichbarer Ergebnisse anderer Verkäufer (alle Kernwörter oder
   * sehr ähnlicher Titel, kein Zubehör, keine Gesuche, ohne Ausreißer nach unten).
   * Nennt die Beschreibung eine Variante, zählen nur Ergebnisse mit dieser Variante.
   * Ist die eigene Anzeige ausdrücklich gebraucht, zählen Ergebnisse mit Neuware im Titel ("NEU", "OVP",
   * "versiegelt" …) nicht: gebraucht gegen neu ergäbe einen falschen Preisalarm.
   * @returns {{median:number|null, anzahl:number, preise:{adId:string, cent:number}[], variante:string|null,
   *   ohneNeuware:number, nurNeuware:boolean}}
   *   Preise in Cent (preise vor dem Ausreißer-Filter, zum Zusammenführen mit der Datenbank);
   *   ohneNeuware: so viele Neuware-Angebote fielen weg; nurNeuware: vergleichbar wären nur Neuware-Angebote
   */
  function preisVergleich(anzeige, ergebnisse) {
    const eigeneId = anzeige.verkaeufer?.id;
    const variante = varianteAusBeschreibung(anzeige.titel, anzeige.beschreibung);
    const gebraucht = vergleichOhneNeuware(anzeige);
    const ally = allyModell(anzeige.titel);
    // Vergleichbare Angebote; die Neuware-Angebote einer gebrauchten Anzeige getrennt gezählt
    const vergleichbar = (optionen) => ergebnisse
      .filter((e) => e.adId !== String(anzeige.anzeigenId) && !(eigeneId && e.verkaeuferId === eigeneId)
        && (variante || ally ? gleichesProdukt(anzeige.titel, e.titel, variante, { ...optionen, beschreibung: e.beschreibung })
          : titelAehnlich(anzeige.titel, e.titel) || gleichesProdukt(anzeige.titel, e.titel, null, optionen))
        && !istUnvergleichbar(e.titel, anzeige.titel) && !istFuerPlattform(e.titel, anzeige.titel))
      // Für die Liste der Vergleichsangebote im Panel (bleibt im Browser)
      .map(({ adId, titel, preis, ort, link, vorschauUrl }) => ({
        adId, titel, preis, ort, link, vorschauUrl, cent: preis ? AC.parser.euroTextZuCent(preis) : null,
      }))
      .filter((p) => p.cent > 0);
    const auswahl = (optionen) => {
      const alle = vergleichbar(optionen);
      const preise = gebraucht ? alle.filter((p) => !AC.verkaeuferListe.istNeuware(p.titel)) : alle;
      return { preise, ohneNeuware: alle.length - preise.length };
    };
    // Außerhalb der Ally-Reihe darf die Suche bei zu wenigen Preisen den Speicher weglassen.
    let { preise, ohneNeuware } = auswahl({});
    let neuwareHoechstens = ohneNeuware;
    let speicherIgnoriert = false;
    if (!ally && preise.length < MIN_VERGLEICHSPREISE) {
      const ohneSpeicher = auswahl({ speicherEgal: true });
      neuwareHoechstens = Math.max(neuwareHoechstens, ohneSpeicher.ohneNeuware);
      if (ohneSpeicher.preise.length > preise.length) {
        ({ preise, ohneNeuware } = ohneSpeicher);
        speicherIgnoriert = true;
      }
    }
    // Ohne den Neuware-Filter wäre ein Vergleich möglich gewesen, mit ihm bleibt nichts übrig
    const nurNeuware = gebraucht && !preise.length && neuwareHoechstens >= MIN_VERGLEICHSPREISE;
    return {
      ...medianOhneAusreisser(preise.map((p) => p.cent)), preise, variante: variante?.text || null, speicherIgnoriert,
      ohneNeuware, nurNeuware,
    };
  }

  /**
   * Ausdrücklich gebrauchte Anzeige (Zustand "Sehr Gut"/"Gut"/"In Ordnung" oder "gebraucht" im Text):
   * Neuware-Angebote zählen im Preisvergleich nicht. Bei unbekanntem Zustand bleibt alles wie zuvor.
   */
  const vergleichOhneNeuware = (anzeige) => AC.verkaeuferListe?.zustandsArt?.(anzeige) === 'gebraucht';

  /**
   * Vergleichsangebote ohne Ausreißer nach unten, sortiert nach Nähe zum Median.
   * @param {{cent:number}[]} eintraege
   * @returns {{median:number|null, anzahl:number, eintraege:object[]}}
   */
  function bereinigeAngebote(eintraege) {
    if (!eintraege.length) return { median: null, anzahl: 0, eintraege: [] };
    const untergrenze = median(eintraege.map((e) => e.cent)) * AUSREISSER_ANTEIL;
    const bereinigt = eintraege.filter((e) => e.cent >= untergrenze);
    const mitte = median(bereinigt.map((e) => e.cent));
    return {
      median: mitte,
      anzahl: bereinigt.length,
      eintraege: [...bereinigt].sort((a, b) => Math.abs(a.cent - mitte) - Math.abs(b.cent - mitte) || a.cent - b.cent),
    };
  }

  /** Median ohne Ausreißer nach unten (unter 10 % des Medians). */
  function medianOhneAusreisser(werte) {
    if (!werte.length) return { median: null, anzahl: 0 };
    const untergrenze = median(werte) * AUSREISSER_ANTEIL;
    const bereinigt = werte.filter((cent) => cent >= untergrenze);
    return { median: median(bereinigt), anzahl: bereinigt.length };
  }

  /**
   * Wörter, deren Vorkommen eine Anzeige aus dem Datenbank-Preisvergleich nimmt
   * (Gesuche, Tausch, Defektes, Zubehör, andere Varianten), soweit der eigene Titel sie nicht nennt.
   */
  function ausschlussWoerter(titel, variante) {
    const eigene = new Set([...normal(titel).split(' '), ...(variante?.woerter ?? [])]);
    const liste = ['suche', 'gesucht', 'gesuch', 'tausch', 'tausche', 'gegen', 'miete', 'vermiete', 'defekt', 'defekte',
      'defekter', 'kaputt', 'bastler', 'ersatzteil', 'ersatzteile', 'leerkarton', 'leerverpackung', 'fuer', 'for', 'passend',
      'tasche', 'huelle', 'case', 'cover', 'folie', 'panzerglas', 'kabel', 'ladegeraet', 'netzteil', 'adapter', 'halterung',
      'zubehoer', 'controller', 'skin', 'sticker', 'poster', 'dock', 'dockingstation', 'attrappe', 'dummy',
      ...VARIANTEN, ...(variante?.edition ? [] : [...EDITIONEN])];
    return [...new Set(liste)].filter((wort) => !eigene.has(wort)
      && !(variante?.edition && istEditionsZusatz(wort)));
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
      // Textauszug: nur für Satz-Hashes, wird nicht gespeichert
      beschreibung: typeof roh.description === 'string' ? roh.description : null,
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

  AC.suche = {
    vergleichOhneNeuware, allyVariante,
    suchwoerter, titelAehnlich, gleichesProdukt, leseErgebnisse, preisVergleich, istUnvergleichbar, istFuerPlattform,
    istBundle, geraeteTyp, zielKategorie, varianteAusBeschreibung, ausschlussWoerter, medianOhneAusreisser, bereinigeAngebote, kernwoerter,
  };
})();
