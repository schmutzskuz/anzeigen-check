/**
 * Bewertungsregeln: AdData → Risikopunkte, Vertrauens-Score, Ampel und Begründungen.
 * Reine Funktionen ohne DOM- oder Browser-Zugriff. Texte kommen über AnzeigenCheck.i18n
 * (i18n.js muss vorher geladen sein).
 *
 * Gerechnet wird mit Risikopunkten (positiv = verdächtig, negativ = entlastend).
 * Angezeigt wird der Vertrauens-Score = 100 − Risiko (100 = unauffällig); Panel
 * und Popup drehen dafür auch das Vorzeichen jedes Grundes um.
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});
  const t = (schluessel, werte) => AC.i18n.t(schluessel, werte);

  /* ---------- Stellschrauben ---------- */

  const PUNKTE = {
    kontoSehrNeu: 20,          // jünger als 30 Tage
    kontoNeu: 8,               // jünger als 6 Monate
    keineAbzeichen: 10,
    // Bewertungsstufe "Na ja Zufriedenheit" (schlechteste Stufe bei Kleinanzeigen)
    schlechteBewertung: 10,
    // Textanalyse: Signale im Anzeigentext, zusammen höchstens textMax
    kontaktImText: 15,
    zeitdruck: 10,
    mitleid: 10,
    linkImText: 10,
    vorkasse: 15,
    schreibweise: 5,           // viele Großbuchstaben oder Ausrufezeichen
    uebersetzung: 10,          // typische Fehler maschineller Übersetzung
    textMax: 30,
    formulierungJe: 5,
    formulierungMax: 20,
    nurEinFoto: 5,
    nurHerstellerfoto: 10,     // einziges Foto ist ein Produktbild, teurer Artikel
    // Preisalarm gestaffelt nach Anteil am Median (härteste Stufe zuerst). Mit zusätzlichem
    // Zubehör eine Stufe härter. Erst ab preisStarkAb zählt er als starkes Signal.
    preisStufen: [{ anteil: 0.3, punkte: 50 }, { anteil: 0.45, punkte: 35 }, { anteil: 0.6, punkte: 20 }, { anteil: 0.7, punkte: 10 }],
    // Neuware (neu, versiegelt, OVP …) wird selten weit unter Marktpreis verkauft: strengere Stufen
    preisStufenNeuware: [{ anteil: 0.45, punkte: 50 }, { anteil: 0.6, punkte: 35 }, { anteil: 0.75, punkte: 20 }, { anteil: 0.85, punkte: 10 }],
    // Starkes Signal (Kombi-Deckel) ab −20, ebenso "Mögliches gehacktes Konto" und
    // "Konto jünger als 30 Tage + Preisalarm" (preisMittelAb).
    preisStarkAb: 20,
    preisMittelAb: 20,
    // Ab −50: Deckel 35 auch ohne weiteres Signal ("Preis extrem weit unter Marktwert")
    preisExtremAb: 50,
    freundeFamilie: 20,        // Zahlung ohne Käuferschutz verlangt
    gehacktesKonto: 20,        // altes Konto und sehr niedriger Preis oder nur ganz neue Anzeigen
    // "Privat", "Anbieter" …: nur ein Hinweis. Betrüger nehmen eher normale Namen; der Name startet
    // aber weiter die Verkäuferliste (Warnsignal).
    allgemeinerName: 0,
    vieleAnzeigenPrivat: 5,
    // Weitere Anzeigen des Verkäufers (Bestandsliste)
    ploetzlichAktiv: 15,       // altes Konto, plötzlich mehrere neue (nicht billige) Anzeigen
    neuwarePrivat: 10,         // Privatnutzer mit mehreren teuren Neuwaren
    neuesKontoGeraete: 15,     // neues Konto mit mehreren teuren Geräten (Konsolen, Handys …)
    gleichesFoto: 35,          // genau ein anderer Verkäufer nutzt dasselbe Foto
    herstellerfoto: 5,         // zwei oder mehr andere Verkäufer nutzen es
    fotoOriginal: 15,          // ein anderer Verkäufer, aber diese Anzeige war zuerst da
    gleicherText: 25,
    textbaustein: 15,          // ein Satz (ab 8 Wörtern) identisch mit Anzeige eines anderen Verkäufers
    textbausteine: 25,         // ab 2 solchen Sätzen; starkes Signal
    abholVersand: 10,          // Abholung, aber Adresse zurückgehalten, und Versand als Alternative
    abholVersandZeitdruck: 5,  // dazu "solange das Inserat aktiv ist", "ohne Reservierung", "zeitnah"
    gewerblichMitImpressum: -10,
    abholungUndSicherBezahlen: -10,
    etablierterVerkaeufer: -10,
    langeOnline: -10,          // Anzeige seit über 30 Tagen online (Einstelldatum)
    preisGesenkt: -5,          // Preis wurde gesenkt (durchgestrichener früherer Preis)
    vieleEigeneFotos: -5,      // mindestens 5 eigene Fotos (kein Herstellerfoto bekannt)
  };

  const GRENZEN = {
    kontoSehrNeuTage: 30,
    kontoNeuMonate: 6,
    preisMinVergleichswerte: 5,
    gehacktMaxAnzeigen: 2,     // höchstens so viele Anzeigen online (und Konto "etabliert" alt)
    // Gehacktes Konto ohne Preisalarm: alle aktiven Anzeigen (2 bis 5, davon mindestens eine
    // ab verkaeuferAuffaelligAbCent) stammen aus den letzten verkaeuferNeuTage Tagen.
    // Die Obergrenze hält Kellerräumungen mit vielen neuen Kleinteilen heraus.
    gehacktNeuMin: 2,
    gehacktNeuMax: 5,
    privatMaxAnzeigen: 10,     // mehr ist für Privatnutzer auffällig
    // "Plötzlich viele neue Anzeigen": Konto älter als 1 Jahr, mindestens 3 neue Anzeigen
    // ab 100 € in den letzten 3 Tagen und davor höchstens 1 weitere. Günstige Artikel zählen
    // nicht – eine Kellerräumung mit vielen Kleinteilen ist normal.
    ploetzlichKontoJahre: 1,
    ploetzlichMinNeu: 3,
    ploetzlichMaxAeltere: 1,
    verkaeuferNeuTage: 3,
    verkaeuferAuffaelligAbCent: 10000,
    // "Mehrere Neuwaren": mindestens 3 Anzeigen mit neu/OVP/versiegelt über 300 €
    neuwareAbCent: 30000,
    neuwareMinAnzahl: 3,
    // "Neues Konto mit mehreren teuren Geräten": Konto jünger als 90 Tage, mindestens 2 Anzeigen
    // über 150 € für Konsolen, Handys, Notebooks … (aus "Weitere Anzeigen"); starkes Signal
    neuesKontoGeraeteTage: 90,
    geraetAbCent: 15000,
    geraeteMinAnzahl: 2,
    // Konto jünger als 30 Tage ohne Abzeichen bei Preis über 150 €: höchstens dieser Score (gelb)
    maxVertrauenJungTeuer: 60,
    jungTeuerAbCent: 15000,
    // Mit "Freunde und Familie" im Text höchstens dieser Vertrauens-Score (also nie grün)
    maxVertrauenFreundeFamilie: 69,
    // Wiederverkäufer-Schutz: Ist ein günstiger Preis das einzige Warnsignal und liegen mindestens
    // zwei positive Merkmale vor (davon eins stark), sinkt der Score nicht unter diesen Wert
    minVertrauenWiederverkaeufer: 41,
    wiederverkaeuferPositivAb: 2,
    // Konto über 2 Jahre, höchstens 2 Anzeigen online, Neuware-Preisalarm ab −20 (Muster gehackter
    // Konten): ohne "Sicher bezahlen" höchstens dieser Score (also nie grün)
    maxVertrauenNeuwareAltesKonto: 69,
    // Foto-Abgleich bei günstigen Artikeln strenger: verschiedene Fotos desselben Buchs oder
    // Spiels (gleiche Hülle, ähnlicher Bildaufbau) liegen oft bei Abstand 8–10
    billigFotoUnterCent: 3000,
    // Preisalarm erst, wenn der Preis mindestens so weit unter dem Median liegt (bei einer DVD für 8 €
    // findet die Suche Staffel-Boxen; um ein paar Euro lohnt sich kein Betrug)
    preisMinAbstandCent: 3000,
    billigFotoMaxDistanz: 6,
    // "Teuer": Produktbild-Regel und "junges Konto ohne Abzeichen" ab diesem Preis
    teuerAbCent: 30000,
    // Junges Konto ohne Abzeichen bei teurem Artikel zählt als starkes Signal (Kombi-Deckel)
    jungesKontoMonate: 3,
    // Preisvergleich aus der Suche unplausibel: Anzeige teurer als das 3-Fache des Medians
    // oder (Suche ohne Kategorie) billiger als ein Drittel – dann wurden andere Produkte gefunden
    preisUnsicherFaktor: 3,
    // Anzeigen mit gleichem Foto (Datenbank und Suche): ab so vielen Preisen hat ihr Median
    // Vorrang vor dem Titelvergleich
    fotoPreisMin: 3,
    // Mindestens zwei starke Signale zusammen: höchstens dieser Vertrauens-Score (also rot)
    maxVertrauenKombi: 35,
    kombiMinSignale: 2,
    herstellerfotoAbVerkaeufern: 2,
    etabliertJahre: 2,
    etabliertAbzeichen: 2,
    langeOnlineTage: 30,
    textbausteineAb: 2,
    // Ein Satz bei mehr als so vielen anderen Verkäufern ist eine Floskel und zählt nicht
    textbausteinMaxVerkaeufer: 10,
    eigeneFotosAb: 5,
    // Preisalarm bei "Nur Abholung" nur als Hinweis: Konto älter als 1 Jahr, mindestens 2 Abzeichen
    abholungKontoJahre: 1,
    abholungAbzeichen: 2,
    // Ampel, bezogen auf den Vertrauens-Score: dazwischen gelb
    ampelGruenAb: 70,
    ampelRotBis: 40,
  };

  // Schlechte Bewertungsstufe ("Na ja Zufriedenheit") spricht nicht für den Verkäufer
  const NEGATIVES_ABZEICHEN = /\bna\s?ja\b/i;

  // Gründe, bei denen die Erweiterung von sich aus nach ähnlichen Anzeigen sucht
  // (zusätzlich verdächtige Formulierungen, siehe unten)
  // ("mitleid" enthält "Umzug ins Ausland", das früher eine Formulierung war)
  // Gründe, die neben einem Preisalarm den Wiederverkäufer-Schutz nicht verhindern
  const WEICHE_GRUENDE = ['preis-auffaellig', 'keine-abzeichen', 'ein-foto', 'viele-anzeigen-privat', 'allgemeiner-name'];

  const WARNSIGNALE = ['freunde-familie', 'konto-sehr-neu', 'kontakt-im-text', 'mitleid', 'allgemeiner-name',
    'abhol-versand-muster'];
  // Diese Formulierungen sind oft harmlos: Sie zählen im Score, lösen aber keine Suche aus
  const FORMULIERUNGEN_OHNE_SUCHE = ['Spedition', 'Zoll'];

  /* ---------- Textmuster ---------- */

  const KONTAKT_MUSTER = [
    {
      name: 'Telefonnummer',
      muster: [
        // International: +49 …, 0049 …
        /(?:\+\d{2}|(?<![\d.,])00(?:49|43|41))(?:[\s/\-.()]{0,3}\d){7,12}/,
        // Mobilfunk: 015x, 016x, 017x
        /(?<![\d.,])01[5-7]\d(?:[\s/\-.()]{0,2}\d){6,9}/,
        // Festnetz: Vorwahl und Rufnummer, getrennt durch / - oder Leerzeichen
        /(?<![\d.,])0[2-9]\d{1,3}\s?[/-]\s?\d{4,}(?![.\d])/,
        /(?<![\d.,])0[2-9]\d{1,3} \d{5,8}(?![.\d])/,
      ],
    },
    { name: 'E-Mail-Adresse', muster: [/[\w.+-]+\s?(?:@|\(at\)|\[at\]|\{at\})\s?[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/i] },
    { name: 'WhatsApp', muster: [/whats\s?-?app|\bwa\.me\//i] },
    { name: 'Telegram', muster: [/\btelegram\b|\bt\.me\//i] },
    {
      // "Signal" ist auch ein normales Wort, deshalb nur mit eindeutigem Zusammenhang
      name: 'Signal',
      muster: [
        /\b(?:per|via|bei)\s+signal\b/i,
        /(?<!\p{L})über\s+signal\b/iu,
        /\bsignal[\s-]?(?:messenger|app|nummer)\b/i,
        /\bsignal\s*(?::\s*\+?\d|schreiben|erreichbar|kontaktieren)/i,
      ],
    },
  ];

  const VERDAECHTIGE_FORMULIERUNGEN = [
    { name: 'nur Versand', muster: [/(?<!nicht\s)\b(?:nur|ausschlie(?:ß|ss)lich)\s+(?:noch\s+)?(?:(?:per|als)\s+)?versand\b/i] },
    { name: 'keine Abholung', muster: [/\bkeine?\s+(?:selbst)?abholung\b/i, /\babholung\s+(?:ist\s+)?(?:leider\s+)?nicht\s+möglich/i] },
    { name: 'nur Überweisung', muster: [/\b(?:nur|ausschlie(?:ß|ss)lich)\s+(?:(?:per|gegen)\s+)?(?:vorab[\s-]?|bank[\s-]?)?(?:über|ueber)weisung/i] },
    { name: 'bin im Ausland', muster: [/\b(?:bin|befinde\s+mich|lebe|arbeite|wohne)\b[^.!?\n]{0,30}\bim\s+ausland\b/i] },
    { name: 'auf Montage', muster: [/\bauf\s+montage\b/i] },
    // "Umzug ins Ausland" gehört jetzt zur Textanalyse (Mitleidsgeschichten)
    { name: 'Erbschaft', muster: [/\berbschaft/i] },
    {
      // "27 Zoll" (Maßeinheit) darf nicht anschlagen
      name: 'Zoll',
      muster: [
        /\bzoll(?:amt|gebühr|behörde|abfertigung|kontrolle)/i,
        /(?<!(?:\d|["½¼¾(]|\bin|\bpro|\bein|\bzwei|\bdrei|\bhalb|diagonale)[\s\-–:,]{0,3})\bzoll\b(?![\s:\-–]{0,3}(?:\d|display|bildschirm|monitor|felge|gewinde))/i,
      ],
    },
    { name: 'Spedition', muster: [/\bspedition/i] },
  ];

  // PayPal "Freunde und Familie" (eigene Regel). "Spaß für Freunde und Familie" zählt nicht.
  const FREUNDE_FAMILIE = [
    /(?<!für\s(?:die\s|deine\s|eure\s|ihre\s|alle\s|alle\sihre\s)?)freunde\s*(?:und|&|\+|u\.)\s*familie/gi,
    /friends?\s*(?:and|&|\+|n)\s*family/gi,
    // Nur im Zahlungsbegriff auch kyrillische Doppelgänger von p, a und y erkennen.
    // „als Freund“ nur mit Zahlungsbezug, damit das Hinzufügen eines Kontakts nicht zählt.
    /[p\u0440][a\u0430][y\u0443]\s?[p\u0440][a\u0430]l[\s-]*freunde/giu,
    // Fehlendes Schluss-l nur beim Zahlungsbegriff, nicht in Namen oder „Freunde treffen“.
    /(?<![\p{L}\d])(?<!für\s)paypa[ \t-]+freunde(?=[ \t]*(?:$|[.,;:!)/]|(?:oder|zahlen|bezahlen|überweisen|möglich|ohne\s+käuferschutz)\b))/gimu,
    /(?<=(?:\bper|\bmit|\bvia|(?<!\p{L})über|\bzahlung|\bbezahlen)\s)[p\u0440][a\u0430][y\u0443]\s?[p\u0440][a\u0430]l\s+als\s+freunde?(?![\p{L}\d])/giu,
    /(?<![\p{L}\d])f\s?(?:&|\+|u\.)\s?f(?![\p{L}\d])/giu,
    /\bper\s+freunde\b/gi,
  ];
  // "kein Freunde und Familie", "bitte nicht per PayPal F&F" bzw. "F&F ist nicht möglich"
  const VERNEINT_DAVOR = /(?:^|[^\p{L}])(?:kein\p{L}*|nicht|ohne|niemals|nie)\s+(?:(?:per|über|via|an|mit|als|bei|die|das|mehr|paypa|pay\s?pal|zahlung\p{L}*|bezahlung\p{L}*|option)[\s\-„"“]+)*[„"“]?$/iu;
  const VERNEINT_DANACH = /^[“"”]?\s*(?:(?:wird|werden|ist|geht|zahlung\p{L}*|bezahlung\p{L}*)\s+)*(?:nicht|ausgeschlossen)(?!\p{L})/iu;

  /* ---------- Textanalyse ---------- */
  // Alle Muster brauchen das g-Flag (matchAll). \b kennt keine Umlaute, deshalb stehen
  // an Wortgrenzen mit Umlaut Lookarounds.

  const ZEITDRUCK = [
    /\b(?:nur|muss|müssen|soll|sollte)\s+(?:noch\s+)?heute(?:\s+noch)?(?!\p{L})/giu,
    // "heute noch" – aber nicht "kann heute noch abgeholt werden"
    /\bheute\s+noch(?!\p{L})(?!\s+(?:\p{L}+\s+){0,2}(?:abhol|abgeholt|abzuhol|versend|versand|verschick|erreichbar|anschau|anzuschau|besichtig|ansehen|ausprobier|möglich|machbar))/giu,
    /\bschnell\s+sein\b/giu,
    /\b(?:seid|sei|wer)\s+schnell(?:\s+ist)?\b/giu,
    /\bschnell\s+zuschlagen\b/giu,
    /\bwer\s+zuerst\s+kommt\b/giu,
    /\bfirst\s+come\b/giu,
    /\beilt\b/giu,
    /\bletzte\s+chance\b/giu,
    /\bnur\s+noch\s+(?:wenige\s+(?:stunden|minuten)|kurz(?:e\s+zeit)?|bis\s+(?:heute|morgen))\b/giu,
    /\bmuss\s+(?:heute|sofort|dringend|schnell)\s+weg\b/giu,
    /\bdringend\s+(?:abzugeben|zu\s+verkaufen|verkaufen)\b/giu,
  ];

  const MITLEID = [
    /\b(?:wegen|aufgrund|durch)\s+(?:meiner\s+|einer\s+)?(?:schweren\s+)?krankheit\b/giu,
    /\b(?:bin|ist|wurde|wurden|sind)\s+(?:\p{L}+\s+){0,2}?(?:schwer\s+)?(?:krank|erkrankt)\b/giu,
    /\b(?:habe|hat|an)\s+krebs\b|\bkrebs(?:erkrankung|diagnose)\b/giu,
    /\b(?:im|ins)\s+krankenhaus\b/giu,
    /\bchemo(?:therapie)?\b/giu,
    /\b(?:op|operation|behandlung|arztkosten|medikamente)\s+(?:\p{L}+\s+){0,3}?(?:bezahlen|finanzieren|zahlen)\b/giu,
    /\bnotlage\b/giu,
    /\bfinanzielle[nr]?\s+(?:not|schwierigkeiten|probleme)\b/giu,
    /\bgeldnot\b/giu,
    /\bin\s+(?:eine\s+)?not\s+geraten\b/giu,
    /\bbrauche\s+(?:\p{L}+\s+){0,2}?(?:das\s+)?geld\b/giu,
    /\b(?:bin|wurde)\s+arbeitslos\b|\bjob\s+verloren\b/giu,
    /\bumzug[s]?\s+ins\s+ausland\b/giu,
    /\bziehe[n]?\b[^.!?\n]{0,20}\bins\s+ausland\b/giu,
  ];

  // Links und Domains; Kleinanzeigen selbst und Messenger-Kurzlinks zählen hier nicht
  const LINK = /(?:https?:\/\/|www\.)[^\s<>"]+|(?<![\p{L}\d@.\-])(?:[a-z0-9][a-z0-9-]{1,62}\.)+(?:de|com|net|org|eu|info|biz|shop|store|online|site|xyz|io|me|co|at|ch|ly|link|app)(?![\p{L}\d-])(?:\/[^\s<>"]*)?/giu;
  const LINK_AUSNAHMEN = /(?:^|[/.])(?:kleinanzeigen\.de|wa\.me|t\.me)(?:[/:?#]|$)/i;

  const VORKASSE = [
    /\bvorkasse\b/giu,
    /\banzahlung\b/giu,
    /\bkaution\b/giu,
    /\b(?:vorab|im\s+voraus)\s+(?:\p{L}+\s+){0,2}?(?:bezahl|zahl|überweis)\p{L}*/giu,
    /\b(?:reservierungs|versicherungs|bearbeitungs)gebühr\p{L}*/giu,
  ];
  // Bei Vermietung und Verleih ist eine Kaution üblich
  const VERMIETUNG = /vermiet|\bmiete\b|verleih|leihgebühr|ausleihen|zu\s+leihen|mietpreis/i;

  // Grammatische Geschlechtsfehler, wie sie Übersetzungsprogramme machen ("meine Auto")
  const GENUS_FEHLER = [
    /\bmeine\s+(?:auto|handy|fahrrad|sofa|bett|tablet|notebook|telefon|smartphone|iphone|motorrad|klavier|zelt|regal|fernseher|laptop)(?![\p{L}\d-])/giu,
    /\bmein\s+(?:kamera|uhr|konsole|waschmaschine|couch|jacke|tasche|lampe|maschine|kommode|vitrine|gitarre|drohne|playstation|xbox)(?![\p{L}\d-])/giu,
    /\b(?:der|die)\s+(?:handy|auto|fahrrad|sofa|bett|tablet|motorrad)(?![\p{L}\d-])/giu,
  ];
  // Grober Satzbaufehler ("ich bin verkaufen"), zählt wie ein Genusfehler
  const SATZBAU_FEHLER = [/\bich\s+bin\s+(?:verkaufen|verkaufe|verkauft\s+mein)\b/giu];
  // Wendungen, die aus dem Englischen übersetzt klingen
  const UEBERSETZUNGS_WENDUNGEN = [
    /\b(?:liebe[rn]?|sehr\s+geehrte[rn]?)\s+(?:käufer\p{L}*|kunde[n]?|interessent\p{L}*)/giu,
    /\bfür\s+mehr\s+(?:informationen|infos|details)\b/giu,
    /\bist\s+in\s+perfekt(?:er|em)\s+(?:zustand|kondition)\b/giu,
    /\bkondition\b/giu,
  ];

  // Verneinung im selben Satzteil: "keine Vorkasse", "Kaution ist nicht nötig"
  const VERNEINUNG_DAVOR = /(?:^|[^\p{L}])(?:kein\p{L}*|nicht|ohne|niemals|nie)(?:\s+\p{L}+){0,3}\s*$/iu;
  const VERNEINUNG_DANACH = /^\s*(?:\p{L}+\s+){0,3}?(?:nicht|ausgeschlossen|unnötig)(?!\p{L})/iu;
  const SATZGRENZE = /[.,;!?\n]/;

  const AMPEL_TEXT = { gruen: 'ampelGruen', gelb: 'ampelGelb', rot: 'ampelRot' };
  // Nur diese Kontaktarten haben eine Übersetzung, die anderen sind Eigennamen
  const KONTAKT_TEXT = { Telefonnummer: 'kontaktTelefon', 'E-Mail-Adresse': 'kontaktEmail' };

  // Verkäufernamen ohne Person dahinter. "Familie Müller" ist ein Name, "Familie" allein nicht.
  // Initialen ("S.N") zählen nicht: Viele ehrliche Verkäufer zeigen nur ihre Initialen.
  const ALLGEMEINE_NAMEN = /^(?:privat(?:e[rn]?)?(?:\s?(?:anbieter(?:in)?|verkauf|verkäufer(?:in)?|person|nutzer(?:in)?))?|familie|fam\.?|verkäufer(?:in)?|anbieter(?:in)?|verkauf|ich)$/iu;

  // Starke Signale: Zwei davon zusammen deckeln den Vertrauens-Score (siehe GRENZEN.maxVertrauenKombi)
  const STARKE_SIGNALE = ['preis-auffaellig', 'gehacktes-konto', 'foto-fremder-verkaeufer', 'freunde-familie',
    'neues-konto-geraete', 'textbaustein'];

  // Zubehör, das über die Grundausstattung hinausgeht (Titel oder Beschreibung). Ein einzelner
  // "Controller" oder "Joy-Con" gehört meist zur Konsole und zählt nur mit "zweiter", "2" usw.
  // "Spiel(e)" nur großgeschrieben, damit "ich spiele" nicht zählt. Verneintes zählt nicht.
  const ZUSATZ_ZUBEHOER = [
    /\bpro[\s-]?controller\b/giu,
    /(?<!\p{L})(?:zwei|drei|vier|[2-4]|zweite[nmr]?|zus(?:ä|ae)tzliche[nmr]?|extra|weitere[nmr]?)\s+(?:controller|joy[\s-]?cons?)(?!\p{L})/giu,
    /(?<!\p{L})(?:tasche|transporttasche|schutzhülle|hülle|case|amiibos?|ladestation|headset|kopfhörer|schutzfolie|panzerglas)(?!\p{L})/giu,
    /(?<!\p{L})(?:Spiele?|Games?)(?!\p{L})/gu,
  ];

  // Abhol-Versand-Muster: Abholung angeboten …
  const ABHOLUNG = /(?<!\p{L})(?:abholung|abholen|abzuholen|abholbar|vorbeikommen)(?!\p{L})/iu;
  // … aber die genaue Adresse zurückgehalten ("Hausnummer im Chat", "Adresse nach Absprache") …
  const ADRESSE_ZURUECK = /(?<!\p{L})(?:hausnummer|hausnr|genaue\s+adresse|adresse|anschrift|stra(?:ß|ss)e)(?!\p{L})[^.!?\n]{0,60}?(?<!\p{L})(?:im|per|über|ueber|via|in\s+der|nach)\s+(?:dem\s+)?(?:chat|nachricht|pn|privatnachricht|absprache|anfrage|kontakt(?:aufnahme)?)(?!\p{L})/iu;
  // … und Versand als Alternative (im Text, nicht verneint, oder als Angabe "Versand möglich")
  const VERSAND = /(?<!\p{L})(?:versand|versenden|verschicken|versende|verschicke|zuschicken|dhl|hermes|dpd|gls)(?!\p{L})/iu;
  const KEIN_VERSAND = /(?<!\p{L})(?:kein(?:en)?\s+versand|versand\s+(?:ist\s+)?(?:nicht|ausgeschlossen)|nicht\s+(?:versenden|verschicken)|nur\s+abholung)(?!\p{L})/iu;
  // Zeitdruck typisch für diese Masche
  const ABHOL_ZEITDRUCK = /solange\s+(?:das|die)\s+(?:inserat|anzeige)\s+(?:aktiv|online|drin|da)|ohne\s+(?:lange\s+)?reservierung|keine\s+reservierung|(?<!\p{L})zeitnah(?!\p{L})/iu;

  /** Abholung angeboten, genaue Adresse erst im Chat, und gleichzeitig Versand als Alternative? */
  function istAbholVersandMuster(text, ad) {
    if (!ABHOLUNG.test(text) || !ADRESSE_ZURUECK.test(text)) return false;
    const versandImText = VERSAND.test(text) && !KEIN_VERSAND.test(text);
    return versandImText || (ad.versandMoeglich === true && !KEIN_VERSAND.test(text));
  }

  // Defekt, Bastler, für Teile, Ersatzteilspender – nicht bei "nicht defekt", "kein Defekt"
  const DEFEKT = /(?<!\p{L})(?:defekt\p{L}*|kaputt\p{L}*|bastler\p{L}*|f(?:ü|ue)r\s+(?:die\s+)?(?:teile|ersatzteile)|als\s+ersatzteil\p{L}*|ersatzteilspender|teilespender|ohne\s+funktion|nicht\s+funktionsf(?:ä|ae)hig|funktioniert\s+nicht)(?!\p{L})/giu;
  const NICHT_DEFEKT_DAVOR = /(?:nicht|kein\p{L}*|ohne)\s*$/iu;
  // Gehört der Defekt zu einer anderen Sache ("sein eigenes defektes Teil", "ihr kaputtes Handy")?
  // Dann beschreibt er nicht die angebotene Ware (Meldung #40: Geschichte über einen früheren Käufer).
  const FREMDER_DEFEKT_DAVOR = /(?<!\p{L})(?:sein|seine|seinen|seinem|seiner|seines|ihr|ihre|ihren|ihrem|ihrer|ihres)\s+(?:eigen\p{L}*\s+)?$/iu;

  /** Wird die Ware als defekt, für Bastler oder als Ersatzteil angeboten (Merkmal "Zustand: Defekt" oder Text)? */
  function istDefekt(ad) {
    if (ad.zustand === 'defekt') return true;
    const text = [ad.titel, ad.beschreibung].filter(Boolean).join('\n');
    for (const treffer of text.matchAll(DEFEKT)) {
      const davor = text.slice(Math.max(0, treffer.index - 15), treffer.index);
      if (!/^(?:defekt|kaputt)/i.test(treffer[0])) return true;
      if (NICHT_DEFEKT_DAVOR.test(davor)) continue;
      // Für den Besitzer-Bezug etwas weiter zurückschauen ("sein eigenes defektes")
      if (FREMDER_DEFEKT_DAVOR.test(text.slice(Math.max(0, treffer.index - 30), treffer.index))) continue;
      return true;
    }
    return false;
  }

  /** Satz für den Grund im Panel kürzen. */
  const kurzerSatz = (satz) => (satz.length > 140 ? `${satz.slice(0, 137).trimEnd()}…` : satz);

  /* ---------- Hilfsfunktionen ---------- */

  // Rechnung oder Garantie im Text: schwaches positives Merkmal für den Wiederverkäufer-Schutz
  // ("mit Rechnung", "Rechnung vorhanden", "Garantie bis 2027", "noch 18 Monate Garantie";
  // nicht "keine Rechnung", "ohne Garantie", "Privatverkauf, keine Garantie")
  const RECHNUNG_GARANTIE = [
    /(?<!\p{L})(?:mit|inkl\.?|inklusive|samt|plus)\s+(?:der\s+)?(?:original\s*)?(?:rechnung|kaufbeleg|kassenbon|quittung)(?!\p{L})/giu,
    /(?<!\p{L})(?:rechnung|kaufbeleg|kassenbon|quittung)\s+(?:ist\s+|liegt\s+)?(?:vorhanden|bei|vor|dabei|anbei)(?!\p{L})/giu,
    /(?<!\p{L})(?:hersteller|rest)?garantie\s+(?:noch\s+)?(?:bis|vorhanden|l(?:ä|ae)uft|g(?:ü|ue)ltig)(?!\p{L})/giu,
    /(?<!\p{L})noch\s+\d+\s+(?:monate?|jahre?)\s+(?:hersteller)?garantie(?!\p{L})/giu,
  ];

  /** Ist der Verkäufername nur eine allgemeine Bezeichnung wie "Privat" oder "Anbieter"? */
  function istAllgemeinerName(name) {
    const sauber = String(name ?? '').replace(/[-_]+/g, ' ').replace(/[„“"'!]+/g, '').replace(/\s+/g, ' ').trim();
    return Boolean(sauber) && ALLGEMEINE_NAMEN.test(sauber);
  }

  const passt = (text, eintrag) => eintrag.muster.some((muster) => muster.test(text));

  const findeKontakte = (text) => KONTAKT_MUSTER.filter((e) => passt(text, e)).map((e) => e.name);

  const findeFormulierungen = (text) => VERDAECHTIGE_FORMULIERUNGEN.filter((e) => passt(text, e)).map((e) => e.name);

  /** Wird "Freunde und Familie" verlangt (und nicht ausdrücklich abgelehnt)? */
  const verlangtFreundeFamilie = (text) => FREUNDE_FAMILIE.some((muster) => [...text.matchAll(muster)]
    .some((treffer) => !VERNEINT_DAVOR.test(text.slice(Math.max(0, treffer.index - 60), treffer.index))
      && !VERNEINT_DANACH.test(text.slice(treffer.index + treffer[0].length, treffer.index + treffer[0].length + 50))));

  /**
   * Fundstellen der Muster, die im selben Satzteil nicht verneint sind.
   * @param {object} [o] o.folgeNomen=false: Treffer überspringen, auf die ein großgeschriebenes
   *   Wort folgt ("die Handy Hülle" ist ein getrenntes Kompositum, kein Fehler)
   */
  function fundstellen(text, muster, { verneinbar = true, folgeNomen = true } = {}) {
    const funde = [];
    for (const m of muster) {
      for (const treffer of text.matchAll(m)) {
        const vorher = text.slice(Math.max(0, treffer.index - 50), treffer.index);
        const nachher = text.slice(treffer.index + treffer[0].length, treffer.index + treffer[0].length + 50);
        const satzVorher = vorher.split(SATZGRENZE).pop();
        const satzNachher = nachher.split(SATZGRENZE)[0];
        if (verneinbar && (VERNEINUNG_DAVOR.test(satzVorher) || VERNEINUNG_DANACH.test(satzNachher)
          || /(?:^|[^\p{L}])(?:nicht|kein\p{L}*)(?!\p{L})/iu.test(treffer[0]))) continue;
        if (!folgeNomen && /^\s+\p{Lu}/u.test(nachher)) continue;
        funde.push(treffer[0].replace(/\s+/g, ' ').trim());
      }
    }
    return funde;
  }

  const zitat = (funde) => funde.slice(0, 2).map((f) => t('zitat', f.length > 40 ? `${f.slice(0, 39)}…` : f)).join(', ');

  /** Viele Wörter komplett in Großbuchstaben oder viele Ausrufezeichen? */
  function laut(text) {
    const woerter = text.match(/\p{L}{4,}/gu) || [];
    const gross = woerter.filter((w) => w === w.toUpperCase() && w !== w.toLowerCase()).length;
    const ausrufezeichen = (text.match(/!/g) || []).length;
    const ketten = (text.match(/!{2,}/g) || []).length;
    return (gross >= 8 && gross / woerter.length > 0.5) || ausrufezeichen >= 6 || ketten >= 3;
  }

  /** Fehler, die auf eine maschinelle Übersetzung hindeuten (Genusfehler wiegen doppelt). */
  function uebersetzungsFehler(text) {
    const genus = [
      ...fundstellen(text, GENUS_FEHLER, { verneinbar: false, folgeNomen: false }),
      ...fundstellen(text, SATZBAU_FEHLER, { verneinbar: false }),
    ];
    const wendungen = fundstellen(text, UEBERSETZUNGS_WENDUNGEN, { verneinbar: false });
    // Leerzeichen vor ? oder ! (französische Schreibweise)
    const leerzeichen = (text.match(/\p{L} [?!]/gu) || []).length >= 2 ? [t('leerzeichenVorZeichen')] : [];
    const gewicht = genus.length * 2 + new Set(wendungen.map((w) => w.toLowerCase())).size + leerzeichen.length;
    return gewicht >= 2 ? [...genus, ...wendungen, ...leerzeichen] : [];
  }

  /**
   * Signale im Anzeigentext. Jedes zählt einmal; zusammen höchstens PUNKTE.textMax.
   * @returns {{id:string, punkte:number, text:string}[]}
   */
  function textSignale(volltext) {
    const signale = [];
    const signal = (id, punkte, text) => signale.push({ id, punkte, text });

    const kontakte = findeKontakte(volltext);
    if (kontakte.length) signal('kontakt-im-text', PUNKTE.kontaktImText, t('kontaktImText', kontakte.map((k) => (KONTAKT_TEXT[k] ? t(KONTAKT_TEXT[k]) : k)).join(', ')));

    const vorkasse = fundstellen(volltext, VERMIETUNG.test(volltext) ? VORKASSE.filter((m) => !m.source.includes('kaution')) : VORKASSE);
    if (vorkasse.length) signal('vorkasse', PUNKTE.vorkasse, t('vorkasse', zitat(vorkasse)));

    const zeitdruck = fundstellen(volltext, ZEITDRUCK);
    if (zeitdruck.length) signal('zeitdruck', PUNKTE.zeitdruck, t('zeitdruck', zitat(zeitdruck)));

    const mitleid = fundstellen(volltext, MITLEID);
    if (mitleid.length) signal('mitleid', PUNKTE.mitleid, t('mitleid', zitat(mitleid)));

    const links = [...volltext.matchAll(LINK)].map((m) => m[0].replace(/[.,;:!?)]+$/, ''))
      .filter((link) => !LINK_AUSNAHMEN.test(link.replace(/^https?:\/\//i, '/')));
    if (links.length) signal('link-im-text', PUNKTE.linkImText, t('linkImText', [...new Set(links)].slice(0, 2).join(', ')));

    const uebersetzung = uebersetzungsFehler(volltext);
    if (uebersetzung.length) {
      signal('uebersetzung', PUNKTE.uebersetzung, t('uebersetzung', zitat(uebersetzung)));
    }

    if (laut(volltext)) signal('schreibweise', PUNKTE.schreibweise, t('schreibweise'));

    // Deckeln: die schwersten zuerst, was über den Deckel geht, wird gekürzt
    let rest = PUNKTE.textMax;
    return signale.sort((a, b) => b.punkte - a.punkte).map((s) => {
      const punkte = Math.min(s.punkte, rest);
      rest -= punkte;
      if (punkte === s.punkte) return s;
      return { ...s, punkte, text: punkte ? t('textGekuerzt', [s.text, punkte, PUNKTE.textMax]) : t('textGestrichen', [s.text, PUNKTE.textMax]) };
    });
  }



  /** Prüft das Kontoalter. Liefert 'sehrNeu', 'neu' oder null. */
  function kontoAlter(aktivSeit, jetzt) {
    const [jahr, monat, tag] = aktivSeit.split('-').map(Number);
    const start = Date.UTC(jahr, monat - 1, tag);
    const heute = Date.UTC(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
    if ((heute - start) / 86400000 < GRENZEN.kontoSehrNeuTage) return 'sehrNeu';
    const grenze = Date.UTC(jetzt.getFullYear(), jetzt.getMonth() - GRENZEN.kontoNeuMonate, jetzt.getDate());
    return start > grenze ? 'neu' : null;
  }

  /** Ist das Konto jünger als so viele Tage? */
  function kontoJuengerAlsTage(aktivSeit, jetzt, tage) {
    const [jahr, monat, tag] = aktivSeit.split('-').map(Number);
    const heute = Date.UTC(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
    return (heute - Date.UTC(jahr, monat - 1, tag)) / 86400000 < tage;
  }

  /** Ist das Konto älter als die für "etabliert" nötige Zahl von Jahren? */
  function kontoEtabliert(aktivSeit, jetzt, jahre = GRENZEN.etabliertJahre) {
    const [jahr, monat, tag] = aktivSeit.split('-').map(Number);
    const monate = Math.round(jahre * 12);
    const grenze = Date.UTC(jetzt.getFullYear(), jetzt.getMonth() - monate, jetzt.getDate());
    return Date.UTC(jahr, monat - 1, tag) < grenze;
  }

  const ampelFuer = (vertrauen) => (vertrauen >= GRENZEN.ampelGruenAb ? 'gruen'
    : vertrauen <= GRENZEN.ampelRotBis ? 'rot' : 'gelb');

  /* ---------- Bewertung ---------- */

  /**
   * @param {object} ad AdData aus parser.js
   * @param {object} [optionen]
   * @param {Date} [optionen.jetzt]
   * @param {object|null} [optionen.treffer] Vergleichsdaten aus Datenbank und Suche:
   *   { imageMatches, textMatches, priceMedian, priceCount, suchPreis?: { median, anzahl },
   *   verkaeuferListe?: Ergebnis von AnzeigenCheck.verkaeuferListe.lese(), je Anzeige mit
   *   fotoHash? und mit fotoAbgleich?: { treffer: Foto-Treffer der Datenbank } },
   *   ohne Vergleich null.
   *   Foto-Treffer: { adId, sameSeller, quelle?: 'db'|'suche', sellerRef?, photos?: string[], selfFirst? };
   *   sellerRef unterscheidet Verkäufer innerhalb einer Quelle, photos sind die eigenen Foto-Hashes.
   *   selfFirst (Datenbank kennt die geprüfte Anzeige länger) zählt nur, wenn sich die
   *   Anzeigen-IDs nicht vergleichen lassen.
   * @returns {{risiko:number, vertrauen:number, ampel:string, ampelText:string,
   *   gruende:object[], fehlend:string[], warnsignal:boolean}} Die Punkte in gruende sind
   *   Risikopunkte; warnsignal rechtfertigt eine automatische Suche nach ähnlichen Anzeigen.
   */
  /**
   * @param {boolean|null} [optionen.produktbild] Das einzige Foto ist ein Produktbild (einfarbiger Rand)
   */
  function bewerte(ad, { jetzt = new Date(), treffer = null, produktbild = null, fotoPreisAusMeldung = null } = {}) {
    const gruende = [];
    // anzeigen: Gegen-Anzeigen eines Foto-, Text- oder Satz-Treffers (für Links und Rückmeldungen)
    const regel = (id, punkte, text, anzeigen) => gruende.push(anzeigen?.length ? { id, punkte, text, anzeigen } : { id, punkte, text });
    const verkaeufer = ad.verkaeufer || {};
    const volltext = [ad.titel, ad.beschreibung].filter(Boolean).join('\n');

    // Kontoalter
    if (verkaeufer.aktivSeit) {
      const alter = kontoAlter(verkaeufer.aktivSeit, jetzt);
      const seit = AC.i18n.isoDatum(verkaeufer.aktivSeit);
      if (alter === 'sehrNeu') regel('konto-sehr-neu', PUNKTE.kontoSehrNeu, t('kontoSehrNeu', seit));
      else if (alter === 'neu') regel('konto-neu', PUNKTE.kontoNeu, t('kontoNeu', seit));
    }

    // Abzeichen / Bewertungen
    if (Array.isArray(ad.abzeichen) && ad.abzeichen.length === 0 && !(verkaeufer.bewertungen > 0)) {
      regel('keine-abzeichen', PUNKTE.keineAbzeichen, t('keineAbzeichen'));
    }
    if ((ad.abzeichen || []).some((a) => NEGATIVES_ABZEICHEN.test(a))) {
      regel('schlechte-bewertung', PUNKTE.schlechteBewertung, t('schlechteBewertung'));
    }

    // Textanalyse (Kontaktdaten, Vorkasse, Zeitdruck, Mitleid, Links, Übersetzung, Schreibweise)
    for (const s of textSignale(volltext)) regel(s.id, s.punkte, s.text);

    const freundeFamilie = verlangtFreundeFamilie(volltext);
    if (freundeFamilie) {
      regel('freunde-familie', PUNKTE.freundeFamilie,
        t('freundeFamilie'));
    }

    // Verdächtige Formulierungen
    const formulierungen = findeFormulierungen(volltext);
    if (formulierungen.length) {
      regel('formulierungen', Math.min(formulierungen.length * PUNKTE.formulierungJe, PUNKTE.formulierungMax),
        t('formulierungen', formulierungen.map((f) => t('zitat', f)).join(', ')));
    }

    // Abholung angeboten, aber die genaue Adresse erst im Chat – und Versand als Alternative
    if (istAbholVersandMuster(volltext, ad)) {
      regel('abhol-versand-muster', PUNKTE.abholVersand, t('abholVersandMuster'));
      if (ABHOL_ZEITDRUCK.test(volltext) && !gruende.some((g) => g.id === 'zeitdruck')) {
        regel('abhol-versand-zeitdruck', PUNKTE.abholVersandZeitdruck, t('abholVersandZeitdruck'));
      }
    }

    // Fotos
    if (ad.bilder?.length === 1) regel('ein-foto', PUNKTE.nurEinFoto, t('einFoto'));
    const teuer = ad.preisCent > GRENZEN.teuerAbCent && ad.preisTyp !== 'zu_verschenken';
    if (produktbild === true && ad.bilder?.length === 1 && teuer) {
      regel('nur-herstellerfoto', PUNKTE.nurHerstellerfoto, t('nurHerstellerfoto', AC.i18n.euro(GRENZEN.teuerAbCent)));
    }
    // Junges Konto ohne Abzeichen und teurer Artikel: kein eigener Abzug (die gibt es schon),
    // aber ein starkes Signal für den Kombi-Deckel
    const ohneAbzeichen = Array.isArray(ad.abzeichen) && ad.abzeichen.length === 0 && !(verkaeufer.bewertungen > 0);
    const jungOhneAbzeichen = teuer && ohneAbzeichen && Boolean(verkaeufer.aktivSeit)
      && !kontoEtabliert(verkaeufer.aktivSeit, jetzt, GRENZEN.jungesKontoMonate / 12);

    const allgemeinerName = istAllgemeinerName(verkaeufer.name);
    if (allgemeinerName) regel('allgemeiner-name', PUNKTE.allgemeinerName, t('allgemeinerName', verkaeufer.name.trim()));

    if (verkaeufer.gewerblich === false && verkaeufer.anzeigenOnline > GRENZEN.privatMaxAnzeigen) {
      regel('viele-anzeigen-privat', PUNKTE.vieleAnzeigenPrivat,
        t('vieleAnzeigenPrivat'));
    }

    const preisBasis = treffer ? bewerteTreffer(ad, treffer, regel, fotoPreisAusMeldung) : null;
    const liste = treffer?.verkaeuferListe ? bewerteVerkaeufer(ad, treffer.verkaeuferListe, jetzt, regel) : null;
    const ploetzlich = liste?.ploetzlich === true;

    // Günstig, aber nur Abholung bei einem bewährten Konto: Der Käufer sieht die Ware vor dem
    // Bezahlen. Der Preisalarm bleibt dann nur ein Hinweis ohne Punkte (bei neuen Konten voll).
    const guteAbzeichen = (ad.abzeichen || []).filter((a) => !NEGATIVES_ABZEICHEN.test(a));
    const alarmIndex = gruende.findIndex((g) => g.id === 'preis-auffaellig');
    if (alarmIndex >= 0 && ad.nurAbholung === true && !freundeFamilie && verkaeufer.aktivSeit
      && kontoEtabliert(verkaeufer.aktivSeit, jetzt, GRENZEN.abholungKontoJahre)
      && guteAbzeichen.length >= GRENZEN.abholungAbzeichen) {
      gruende.splice(alarmIndex, 1);
      regel('preis-guenstig-abholung', 0, t('preisGuenstigAbholung'));
    }
    const preisGrund = gruende.find((g) => g.id === 'preis-auffaellig');
    const preisAlarm = Boolean(preisGrund);
    const preisStark = preisAlarm && preisGrund.punkte >= PUNKTE.preisStarkAb;
    const preisMittel = preisAlarm && preisGrund.punkte >= PUNKTE.preisMittelAb;

    // Übernommene Konten: altes Konto mit kaum Anzeigen und sehr niedrigem Preis – oder altes
    // Konto, dessen aktive Anzeigen alle erst in den letzten Tagen eingestellt wurden.
    // Zählt einmal; "Plötzlich viele neue Anzeigen" sagt schon dasselbe.
    const altesKonto = Boolean(verkaeufer.aktivSeit) && kontoEtabliert(verkaeufer.aktivSeit, jetzt);
    // Neuware wird nach strengeren Stufen bewertet; für den Schluss auf ein gehacktes Konto zählen
    // aber nur die normalen Stufen (ehrliche Wiederverkäufer bieten Neuware etwas unter Marktpreis an)
    const preisMittelNormal = preisMittel && normalePreisPunkte(ad, preisBasis) >= PUNKTE.preisMittelAb;
    const gehacktPreis = preisMittelNormal && altesKonto
      && typeof verkaeufer.anzeigenOnline === 'number' && verkaeufer.anzeigenOnline <= GRENZEN.gehacktMaxAnzeigen;
    // Nur neue Anzeigen allein sind bei alten Konten häufig harmlos (Gelegenheitsverkäufer, die
    // regelmäßig neu einstellen): Das zählt erst zusammen mit einem Preisalarm ab der +20-Stufe
    // (normale Stufen) oder "Freunde und Familie".
    const gehacktNeu = !gehacktPreis && altesKonto && !ploetzlich && liste?.alleNeu > 0
      && (preisMittelNormal || freundeFamilie);
    if (gehacktPreis) {
      regel('gehacktes-konto', PUNKTE.gehacktesKonto,
        verkaeufer.anzeigenOnline === 1 ? t('gehacktEins', GRENZEN.etabliertJahre)
          : t('gehacktMehr', [GRENZEN.etabliertJahre, verkaeufer.anzeigenOnline]));
    } else if (gehacktNeu) {
      regel('gehacktes-konto', PUNKTE.gehacktesKonto,
        t('gehacktAlleNeu', [GRENZEN.etabliertJahre, liste.alleNeu, GRENZEN.verkaeuferNeuTage]));
    }
    const gehackt = gehacktPreis || gehacktNeu;

    // Entlastendes. Nutzt genau ein anderer Verkäufer dasselbe Foto (volle Punktzahl),
    // entlastet nichts: weder Impressum noch "Etablierter Verkäufer" noch Abholung mit
    // "Sicher bezahlen". Beim Herstellerfoto und beim mutmaßlichen Original bleibt alles.
    // Außerdem: kein Etabliert-Bonus bei möglichem gehacktem Konto, und "Sicher bezahlen"
    // zählt nicht, wenn der Text "Freunde und Familie" verlangt. Bei einem Preisalarm
    // entfallen beide Boni (Etabliert und Abholung mit "Sicher bezahlen"), bei "Freunde und
    // Familie" alle drei (auch das Impressum).
    const fremdesFoto = gruende.some((g) => g.id === 'foto-fremder-verkaeufer');
    if (verkaeufer.gewerblich === true && verkaeufer.impressum === true && !fremdesFoto && !freundeFamilie) {
      regel('gewerblich-impressum', PUNKTE.gewerblichMitImpressum, t('gewerblichImpressum'));
    }
    const abholungAusgeschlossen = formulierungen.includes('nur Versand') || formulierungen.includes('keine Abholung');
    const abholungMoeglich = (ad.nurAbholung === true || ad.versandMoeglich === true) && !abholungAusgeschlossen;
    const abzeichen = (ad.abzeichen || []).filter((a) => !NEGATIVES_ABZEICHEN.test(a));
    if (verkaeufer.aktivSeit && kontoEtabliert(verkaeufer.aktivSeit, jetzt)
      && abzeichen.length >= GRENZEN.etabliertAbzeichen && !fremdesFoto && !gehackt && !ploetzlich && !preisAlarm && !freundeFamilie) {
      regel('etablierter-verkaeufer', PUNKTE.etablierterVerkaeufer,
        t('etabliert', [GRENZEN.etabliertJahre, abzeichen.length]));
    }
    if (abholungMoeglich && ad.sicherBezahlen === true && !fremdesFoto && !freundeFamilie && !preisAlarm) {
      regel('abholung-sicher-bezahlen', PUNKTE.abholungUndSicherBezahlen, t('abholungSicherBezahlen'));
    }
    // Lange online, Preis gesenkt, viele eigene Fotos: typisch für ehrliche Verkäufer, die nicht
    // gleich einen Käufer finden. Nicht bei fremdem Foto, "Freunde und Familie" oder gehacktem Konto.
    if (!fremdesFoto && !freundeFamilie && !gehackt) {
      if (ad.eingestellt && !kontoJuengerAlsTage(ad.eingestellt, jetzt, GRENZEN.langeOnlineTage + 1)) {
        regel('lange-online', PUNKTE.langeOnline, t('langeOnline', [GRENZEN.langeOnlineTage, AC.i18n.isoDatum(ad.eingestellt)]));
      }
      if (ad.preisVorherCent > ad.preisCent && ad.preisCent > 0) {
        regel('preis-gesenkt', PUNKTE.preisGesenkt, t('preisGesenkt', AC.i18n.euro(ad.preisVorherCent)));
      }
      const fremdeFotoRegel = gruende.some((g) => ['foto-original', 'herstellerfoto', 'nur-herstellerfoto'].includes(g.id));
      if (ad.bilder?.length >= GRENZEN.eigeneFotosAb && !fremdeFotoRegel) {
        regel('viele-eigene-fotos', PUNKTE.vieleEigeneFotos, t('vieleEigeneFotos', ad.bilder.length));
      }
    }

    // Wiederverkäufer-Schutz: Der günstige Preis ist das einzige Warnsignal (daneben höchstens keine
    // Abzeichen, ein Foto, viele Anzeigen) und es gibt mindestens zwei positive Merkmale, davon ein
    // starkes. Dann nicht unter gelb und kein Extrem-Deckel.
    const fotoRegelBekannt = gruende.some((g) => ['foto-fremder-verkaeufer', 'foto-original', 'herstellerfoto', 'nur-herstellerfoto'].includes(g.id));
    const positivStark = [
      ad.sicherBezahlen === true,
      guteAbzeichen.length > 0 || verkaeufer.bewertungen > 0,
      ad.bilder?.length >= GRENZEN.eigeneFotosAb && !fotoRegelBekannt,
    ].filter(Boolean).length;
    const positivSchwach = [
      abholungMoeglich,
      fundstellen(volltext, RECHNUNG_GARANTIE).length > 0,
      Boolean(verkaeufer.aktivSeit) && kontoEtabliert(verkaeufer.aktivSeit, jetzt, 1),
    ].filter(Boolean).length;
    const nurPreis = preisAlarm && !freundeFamilie && gruende.every((g) => g.punkte <= 0 || WEICHE_GRUENDE.includes(g.id));
    const wiederverkaeufer = nurPreis && positivStark >= 1 && positivStark + positivSchwach >= GRENZEN.wiederverkaeuferPositivAb;
    // Altes Konto, wenige Anzeigen, Neuware zu günstig: Muster gehackter Konten (seit R1 kein
    // "gehacktes Konto" mehr) – grün nur mit "Sicher bezahlen"
    // Erst ab der −20-Stufe der Neuware-Preise (ein Wiederverkäufer mit −25 % bleibt grün möglich)
    const neuwareAltesKonto = preisMittel && altesKonto && preisStufenFuer(ad) === PUNKTE.preisStufenNeuware
      && typeof verkaeufer.anzeigenOnline === 'number' && verkaeufer.anzeigenOnline <= GRENZEN.gehacktMaxAnzeigen
      && ad.sicherBezahlen !== true;
    const summe = gruende.reduce((s, g) => s + g.punkte, 0);
    let risiko = Math.max(0, Math.min(100, summe));
    // Der Preisalarm zählt erst ab der 60-%-Stufe als starkes Signal
    const starke = new Set(gruende.filter((g) => STARKE_SIGNALE.includes(g.id)
      && (g.id !== 'preis-auffaellig' || g.punkte >= PUNKTE.preisStarkAb)
      && (g.id !== 'textbaustein' || g.punkte >= PUNKTE.textbausteine)).map((g) => g.id));
    // Zusätzlich: junges Konto ohne Abzeichen + nur Herstellerfoto + Preisalarm (jede Stufe)
    const fakeShop = jungOhneAbzeichen && preisAlarm && gruende.some((g) => g.id === 'nur-herstellerfoto');
    // … und Konto jünger als 30 Tage ohne Abzeichen + starker Preisalarm (ab der +20-Stufe)
    const sehrNeuMitPreis = preisMittel && ohneAbzeichen && Boolean(verkaeufer.aktivSeit)
      && kontoAlter(verkaeufer.aktivSeit, jetzt) === 'sehrNeu';
    if (starke.size + (jungOhneAbzeichen ? 1 : 0) >= GRENZEN.kombiMinSignale || fakeShop || sehrNeuMitPreis) {
      risiko = Math.max(risiko, 100 - GRENZEN.maxVertrauenKombi);
      regel('deckel-kombi', 0, t('deckelKombi', GRENZEN.maxVertrauenKombi));
    } else if (preisAlarm && preisGrund.punkte >= PUNKTE.preisExtremAb && !wiederverkaeufer) {
      // Preis extrem weit unter Marktwert: allein schon rot
      risiko = Math.max(risiko, 100 - GRENZEN.maxVertrauenKombi);
      regel('deckel-preis-extrem', 0, t('deckelPreisExtrem', GRENZEN.maxVertrauenKombi));
    }
    // Konto jünger als 30 Tage ohne Abzeichen, Preis über 150 €: höchstens gelb
    const jungTeuer = ohneAbzeichen && verkaeufer.aktivSeit && kontoAlter(verkaeufer.aktivSeit, jetzt) === 'sehrNeu'
      && ad.preisCent > GRENZEN.jungTeuerAbCent && ad.preisTyp !== 'zu_verschenken';
    if (jungTeuer && risiko < 100 - GRENZEN.maxVertrauenJungTeuer) {
      risiko = 100 - GRENZEN.maxVertrauenJungTeuer;
      regel('deckel-jung-teuer', 0, t('deckelJungTeuer', [AC.i18n.euro(GRENZEN.jungTeuerAbCent), GRENZEN.maxVertrauenJungTeuer]));
    }
    const maxRisikoWiederverkaeufer = 100 - GRENZEN.minVertrauenWiederverkaeufer;
    if (wiederverkaeufer && (risiko > maxRisikoWiederverkaeufer || preisGrund.punkte >= PUNKTE.preisExtremAb)) {
      risiko = Math.min(risiko, maxRisikoWiederverkaeufer);
      regel('preis-wiederverkaeufer', 0, t('preisWiederverkaeufer', GRENZEN.minVertrauenWiederverkaeufer));
    }
    const minRisikoNeuware = 100 - GRENZEN.maxVertrauenNeuwareAltesKonto;
    if (neuwareAltesKonto && risiko < minRisikoNeuware) {
      risiko = minRisikoNeuware;
      regel('deckel-neuware-altes-konto', 0, t('deckelNeuwareAltesKonto', GRENZEN.maxVertrauenNeuwareAltesKonto));
    }
    const mindestRisiko = 100 - GRENZEN.maxVertrauenFreundeFamilie;
    if (freundeFamilie && risiko < mindestRisiko) {
      risiko = mindestRisiko;
      // erklärt, warum der Score nicht zur Summe der Gründe passt
      regel('deckel-freunde-familie', 0,
        t('deckelFreundeFamilie', GRENZEN.maxVertrauenFreundeFamilie));
    }
    const vertrauen = 100 - risiko;
    const ampel = ampelFuer(vertrauen);

    // Belastendes zuerst, dann reine Hinweise, dann Entlastendes
    const rang = (g) => (g.punkte > 0 ? 0 : g.punkte === 0 ? 1 : 2);
    gruende.sort((a, b) => rang(a) - rang(b) || b.punkte - a.punkte);

    const fehlend = [
      !verkaeufer.aktivSeit && 'fehltKontoalter',
      ad.abzeichen == null && 'fehltAbzeichen',
      ad.beschreibung == null && 'fehltBeschreibung',
      ad.bilder == null && 'fehltFotos',
    ].filter(Boolean).map((schluessel) => t(schluessel));

    const warnsignal = gruende.some((g) => WARNSIGNALE.includes(g.id))
      || formulierungen.some((f) => !FORMULIERUNGEN_OHNE_SUCHE.includes(f));

    return { risiko, vertrauen, ampel, ampelText: t(AMPEL_TEXT[ampel]), gruende, fehlend, warnsignal, preisBasis };
  }

  const alsAnzeigenId = (wert) => (/^\d+$/.test(String(wert ?? '')) ? BigInt(wert) : null);

  /**
   * Wurde die Treffer-Anzeige später eingestellt als die geprüfte? Kleinanzeigen vergibt
   * die Anzeigen-IDs fortlaufend: niedrigere ID = ältere Anzeige (Hochschieben ändert
   * die ID nicht). Nur ohne vergleichbare IDs gilt, was die Datenbank zuerst gesehen hat.
   */
  function istNeuer(treffer, eigeneId) {
    const eigene = alsAnzeigenId(eigeneId);
    const andere = alsAnzeigenId(treffer.adId);
    return eigene !== null && andere !== null ? andere > eigene : treffer.selfFirst === true;
  }

  /**
   * Teilt Foto-Treffer bei fremden Verkäufern danach, wie viele andere Verkäufer dasselbe
   * Foto nutzen. Datenbank und Suche kennen Verkäufer unter verschiedenen Kennungen,
   * deshalb gilt je Foto die höhere Zahl einer Quelle – gezählt wird nur, was sicher ist.
   * Ein Foto mit nur einem anderen Verkäufer gilt als "Original hier", wenn jede bekannte
   * Anzeige mit diesem Foto später eingestellt wurde als die geprüfte.
   * @returns {{fremd: object[], original: object[], hersteller: boolean, herstellerTreffer: object[]}}
   *   fremd und original = Treffer zu Fotos mit genau einem anderen Verkäufer
   */
  function werteFotos(fremde, eigeneId) {
    const neuere = new Set(fremde.filter((t) => istNeuer(t, eigeneId)).map((t) => String(t.adId)));
    const fotos = new Map(); // eigenes Foto → { treffer, verkaeufer je Quelle }
    for (const t of fremde) {
      for (const foto of t.photos?.length ? t.photos : ['?']) {
        if (!fotos.has(foto)) fotos.set(foto, { treffer: [], quellen: new Map() });
        const eintrag = fotos.get(foto);
        eintrag.treffer.push(t);
        const quelle = t.quelle || 'db';
        if (!eintrag.quellen.has(quelle)) eintrag.quellen.set(quelle, new Set());
        if (t.sellerRef != null) eintrag.quellen.get(quelle).add(t.sellerRef);
      }
    }
    const fremd = [];
    const original = [];
    const herstellerTreffer = [];
    let hersteller = false;
    for (const { treffer, quellen } of fotos.values()) {
      const anzahl = Math.max(...[...quellen.values()].map((verkaeufer) => verkaeufer.size));
      if (anzahl >= GRENZEN.herstellerfotoAbVerkaeufern) {
        hersteller = true;
        herstellerTreffer.push(...treffer);
      }
      else if (treffer.every((t) => neuere.has(String(t.adId)))) original.push(...treffer);
      else fremd.push(...treffer);
    }
    return { fremd, original, hersteller, herstellerTreffer };
  }

  /**
   * Regeln zu den weiteren Anzeigen des Verkäufers.
   * @returns {{ploetzlich: boolean, alleNeu: number}} ploetzlich: "Plötzlich viele neue Anzeigen"
   *   trifft zu; alleNeu: Zahl der aktiven Anzeigen, wenn alle (2 bis 5, mindestens eine nicht
   *   billig) aus den letzten Tagen stammen, sonst 0
   */
  function bewerteVerkaeufer(ad, liste, jetzt, regel) {
    const verkaeufer = ad.verkaeufer || {};
    const kz = AC.verkaeuferListe.auswerten(liste, jetzt.getTime(), {
      neuTage: GRENZEN.verkaeuferNeuTage,
      auffaelligAbCent: GRENZEN.verkaeuferAuffaelligAbCent,
      neuwareAbCent: GRENZEN.neuwareAbCent,
    });

    // Ältere Anzeigen: aus der Liste, bei unvollständiger Liste aus "X Anzeigen online"
    const online = typeof verkaeufer.anzeigenOnline === 'number' ? verkaeufer.anzeigenOnline : null;
    const aeltere = liste.unvollstaendig && online === null
      ? Infinity
      : Math.max(kz.anzahl - kz.neu, (online ?? 0) - kz.neu);
    const ploetzlich = Boolean(verkaeufer.aktivSeit) && kontoEtabliert(verkaeufer.aktivSeit, jetzt, GRENZEN.ploetzlichKontoJahre)
      && kz.neuAuffaellig >= GRENZEN.ploetzlichMinNeu && aeltere <= GRENZEN.ploetzlichMaxAeltere;
    if (ploetzlich) regel('verkaeufer-ploetzlich', PUNKTE.ploetzlichAktiv, t('verkaeuferPloetzlich'));

    const privat = verkaeufer.gewerblich === false || (verkaeufer.gewerblich == null && liste.privat === true);
    if (privat && kz.neuwareTeuer >= GRENZEN.neuwareMinAnzahl) {
      regel('verkaeufer-neuware', PUNKTE.neuwarePrivat, t('verkaeuferNeuware', [kz.neuwareTeuer, AC.i18n.euro(GRENZEN.neuwareAbCent)]));
    }

    // Neues Konto mit mehreren teuren Geräten (die geöffnete Anzeige zählt mit, auch wenn sie in
    // der Liste fehlt)
    if (verkaeufer.aktivSeit && kontoJuengerAlsTage(verkaeufer.aktivSeit, jetzt, GRENZEN.neuesKontoGeraeteTage)) {
      const teuer = (a) => a.geraet === true && a.preisCent > GRENZEN.geraetAbCent;
      const ids = new Set(liste.anzeigen.filter(teuer).map((a) => String(a.adId)));
      if (ad.preisCent > GRENZEN.geraetAbCent && ad.preisTyp !== 'zu_verschenken' && AC.suche?.geraeteTyp?.(ad.titel)) {
        ids.add(String(ad.anzeigenId));
      }
      if (ids.size >= GRENZEN.geraeteMinAnzahl) {
        regel('neues-konto-geraete', PUNKTE.neuesKontoGeraete,
          t('neuesKontoGeraete', [ids.size, AC.i18n.euro(GRENZEN.geraetAbCent)]));
      }
    }

    // Gesamtzahl der aktiven Anzeigen: Liste, bei unvollständiger Liste "X Anzeigen online"
    const gesamt = liste.unvollstaendig ? online : Math.max(kz.anzahl, online ?? 0);
    const alleNeu = typeof gesamt === 'number' && gesamt >= GRENZEN.gehacktNeuMin && gesamt <= GRENZEN.gehacktNeuMax
      && kz.neu >= gesamt && kz.neuAuffaellig >= 1 ? gesamt : 0;
    return { ploetzlich, alleNeu };
  }

  // Reihenfolge nach Schwere
  const FOTO_ARTEN = ['fremd', 'original', 'hersteller'];

  /**
   * Foto-Treffer zu den Vorschaubildern der weiteren Anzeigen des Verkäufers, bewertet wie
   * beim Hauptfoto. Für "Original hier" zählt die älteste eigene Anzeige mit diesem Foto.
   * Fotos, die nur die geöffnete Anzeige zeigt, bewertet schon der Abgleich ihrer Fotos.
   * @returns {{adId:string, preisCent:?number, art:string, andere:string[]}[]} je Foto ein
   *   Eintrag, schwerste zuerst; andere = Anzeigen anderer Verkäufer
   */
  function listenFotos(ad, liste) {
    const treffer = liste?.fotoAbgleich?.treffer;
    if (!treffer?.length) return [];
    const offen = String(ad.anzeigenId);
    const eigene = new Set([offen, ...liste.anzeigen.map((a) => String(a.adId))]);
    // simple: gleich nur wegen einfacher Bildstruktur (Backend ab 1.8.0), zählt nicht
    const fremde = treffer.filter((x) => !x.sameSeller && x.simple !== true && !eigene.has(String(x.adId)));

    const gruppen = new Map(); // Foto-Hash → eigene Anzeigen mit diesem Vorschaubild
    for (const a of liste.anzeigen) {
      if (a.fotoHash) gruppen.set(a.fotoHash, [...(gruppen.get(a.fotoHash) || []), a]);
    }

    const ergebnis = [];
    for (const [hash, anzeigen] of gruppen) {
      const andere = fremde.filter((x) => x.photos?.includes(hash));
      const sichtbar = anzeigen.find((a) => String(a.adId) !== offen);
      if (!andere.length || !sichtbar) continue;
      const aelteste = anzeigen.map((a) => String(a.adId))
        .reduce((min, id) => (alsAnzeigenId(id) < alsAnzeigenId(min) ? id : min));
      const { fremd, original } = werteFotos(andere.map((x) => ({ ...x, quelle: 'db', photos: [hash] })), aelteste);
      ergebnis.push({
        adId: String(sichtbar.adId),
        preisCent: sichtbar.preisCent,
        art: fremd.length ? 'fremd' : original.length ? 'original' : 'hersteller',
        andere: [...new Set(andere.map((x) => String(x.adId)))],
      });
    }
    return ergebnis.sort((a, b) => FOTO_ARTEN.indexOf(a.art) - FOTO_ARTEN.indexOf(b.art));
  }

  /**
   * Preisstufen: strenger bei Neuware (Zustand "Neu" oder neu, versiegelt, OVP, originalverpackt, ungeöffnet in
   * Titel oder Beschreibung; nicht bei "wie neu", "gebraucht" … – Erkennung aus verkaeufer.js).
   */
  function preisStufenFuer(ad) {
    return AC.verkaeuferListe?.zustandsArt?.(ad) === 'neu' ? PUNKTE.preisStufenNeuware : PUNKTE.preisStufen;
  }

  /**
   * Risikopunkte des Preisalarms nach den normalen Stufen (ohne Neuware-Strenge), mit der
   * Zubehör-Verschärfung wie beim Preisalarm. 0 ohne Vergleichsbasis oder über 70 %.
   */
  function normalePreisPunkte(ad, preisBasis) {
    if (!(preisBasis?.median > 0) || !(ad.preisCent > 0)) return 0;
    const stufen = PUNKTE.preisStufen;
    if (preisBasis.median - ad.preisCent < GRENZEN.preisMinAbstandCent) return 0;
    const stufe = stufen.findIndex((s) => ad.preisCent < preisBasis.median * s.anteil);
    if (stufe < 0) return 0;
    return stufen[hatZusatzZubehoer(ad) ? Math.max(0, stufe - 1) : stufe].punkte;
  }

  /** Bietet die Anzeige mehr als den Hauptartikel an (Bundle im Titel oder Zubehör im Text)? */
  function hatZusatzZubehoer(ad) {
    if (AC.suche?.istBundle?.(ad.titel) === true) return true;
    const text = [ad.titel, ad.beschreibung].filter(Boolean).join('\n');
    return fundstellen(text, ZUSATZ_ZUBEHOER).length > 0;
  }

  function median(werte) {
    const s = [...werte].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
  }

  /**
   * Preise anderer Verkäufer mit gleichem Foto (Datenbank: priceCents, Suche: preisCent),
   * ohne Tausch, Gesuche, Zubehör … und ohne Ausreißer unter 10 % des Medians.
   * @returns {{median:number, anzahl:number}|null}
   */
  function fotoPreise(ad, treffer) {
    const preise = new Map();
    for (const x of treffer.imageMatches || []) {
      const cent = x.preisCent ?? x.priceCents;
      if (x.sameSeller || String(x.adId) === String(ad.anzeigenId) || !(cent > 0)) continue;
      if (x.titel && AC.suche?.istUnvergleichbar?.(x.titel, ad.titel)) continue;
      preise.set(String(x.adId), cent);
    }
    if (!preise.size) return null;
    const grob = median([...preise.values()]);
    const bereinigt = [...preise.values()].filter((cent) => cent >= grob * 0.1);
    return { median: median(bereinigt), anzahl: bereinigt.length };
  }

  /**
   * Regeln, die Vergleichsdaten aus Datenbank oder Suche brauchen.
   * @returns {{art:'foto'|'suche'|'datenbank', median:number, anzahl:number}|null} Basis des Preisvergleichs
   */
  function bewerteTreffer(ad, trefferRoh, regel, fotoPreisAusMeldung) {
    // Günstige Artikel: strengere Foto-Grenze (Abstand unbekannt = Treffer bleibt). Treffer, die das
    // Backend als "simple" markiert (gleich nur wegen einfacher Bildstruktur, Abstand über 6), zählen nie.
    const billig = ad.preisCent > 0 && ad.preisCent < GRENZEN.billigFotoUnterCent;
    const treffer = {
      ...trefferRoh,
      imageMatches: (trefferRoh.imageMatches || []).filter((x) => x.simple !== true
        && !(billig && Number.isInteger(x.distance) && x.distance > GRENZEN.billigFotoMaxDistanz)),
    };
    const andereAnzeigen = (liste) => (liste || []).filter((t) => String(t.adId) !== String(ad.anzeigenId));
    const ids = (liste) => [...new Set(liste.map((t) => t.adId))].slice(0, 3).join(', ');
    // Gegen-Anzeigen für Links im Panel und die Rückmeldung (nur Anzeigen-IDs): höchstens 3, bei
    // mehreren Treffern derselben Anzeige zählt der kleinste Foto-Abstand ("distanz", sonst null).
    // "wechsel": Bit-Wechsel des eigenen getroffenen Fotos (bei mehreren das am wenigsten einfache),
    // damit sich die Foto-Grenze beim Nachrechnen einer Rückmeldung anwenden lässt
    const wechselVon = (fotos) => {
      const werte = (Array.isArray(fotos) ? fotos : []).filter((h) => /^[0-9a-f]{16}$/.test(h))
        .map((h) => AC.bildHash?.bitWechsel(h)).filter(Number.isInteger);
      return werte.length ? Math.max(...werte) : null;
    };
    const gegen = (liste) => {
      const je = new Map();
      for (const x of liste) {
        const adId = String(x?.adId ?? '');
        if (!/^\d{6,20}$/.test(adId) || adId === String(ad.anzeigenId)) continue;
        const distanz = Number.isInteger(x.distance) ? x.distance : null;
        const vorher = je.get(adId);
        if (!vorher || (distanz !== null && (vorher.distanz === null || distanz < vorher.distanz))) {
          const wechsel = wechselVon(x.photos);
          je.set(adId, wechsel === null ? { adId, distanz } : { adId, distanz, wechsel });
        }
      }
      return [...je.values()].slice(0, 3);
    };
    // Ohne Foto-Abstand: Text-Treffer (der Abstand dort ist ein anderer), Sätze und weitere Anzeigen
    const nurIds = (liste) => gegen(liste.map((x) => (typeof x === 'object' ? { adId: x?.adId } : { adId: x })))
      .map(({ adId }) => ({ adId }));

    // Preisvergleich: Anzeigen mit gleichem Foto haben Vorrang (gleiches Produkt, auch bei
    // Editionen), sonst Suche und Datenbank über den Titel; zählt höchstens einmal
    let preisBasis = null;
    // Nur die lokale Nachberechnung hat statt der Einzelpreise den damaligen Foto-Median.
    const fotoGruppe = fotoPreisAusMeldung ?? fotoPreise(ad, treffer);
    // Defekte Ware, für Bastler oder als Ersatzteil ist zu Recht billig: kein Preisalarm
    const preisPruefbar = ad.preisCent > 0 && ad.preisTyp !== 'zu_verschenken' && !istDefekt(ad);
    if (preisPruefbar && fotoGruppe?.anzahl >= GRENZEN.fotoPreisMin) {
      preisBasis = { art: 'foto', ...fotoGruppe };
      const stufen = preisStufenFuer(ad);
      const stufe = fotoGruppe.median - ad.preisCent < GRENZEN.preisMinAbstandCent ? -1
        : stufen.findIndex((s) => ad.preisCent < fotoGruppe.median * s.anteil);
      if (stufe >= 0) {
        const zubehoer = hatZusatzZubehoer(ad);
        regel('preis-auffaellig', stufen[zubehoer ? Math.max(0, stufe - 1) : stufe].punkte,
          t(zubehoer ? 'preisAuffaelligFotoBundle' : 'preisAuffaelligFoto', [AC.i18n.euro(fotoGruppe.median), fotoGruppe.anzahl]));
      }
    } else if (preisPruefbar) {
      const genug = (q) => q && q.anzahl >= GRENZEN.preisMinVergleichswerte && q.median > 0;
      // Plausibilität der Suche: viel teurer (oder ohne Kategorie viel billiger) als der Median
      // heißt, die Suche hat andere Produkte gefunden (z. B. das Spiel statt der Konsole)
      const s = treffer.suchPreis;
      const faktor = GRENZEN.preisUnsicherFaktor;
      const unsicher = genug(s) && (ad.preisCent > s.median * faktor || (!s.kategorie && ad.preisCent * faktor < s.median));
      if (unsicher) regel('preis-unsicher', 0, t('preisUnsicher'));
      const quellen = [unsicher ? null : s, { median: treffer.priceMedian, anzahl: treffer.priceCount }].filter(genug);
      const vergleich = quellen.sort((a, b) => b.median - a.median)[0];
      if (vergleich) preisBasis = { art: vergleich === s ? 'suche' : 'datenbank', median: vergleich.median, anzahl: vergleich.anzahl };
      // Gebrauchte Ware: Die Suche fand nur Neuware, die zählt nicht – sagen, warum kein Vergleich
      else if (s?.nurNeuware) regel('preis-nur-neuware', 0, t('preisNurNeuware'));
      const stufen = preisStufenFuer(ad);
      const stufe = vergleich && vergleich.median - ad.preisCent >= GRENZEN.preisMinAbstandCent
        ? stufen.findIndex((s) => ad.preisCent < vergleich.median * s.anteil) : -1;
      if (stufe >= 0) {
        // Mehr Zubehör als die Grundausstattung und trotzdem billiger: eine Stufe härter
        const zubehoer = hatZusatzZubehoer(ad);
        const punkte = stufen[zubehoer ? Math.max(0, stufe - 1) : stufe].punkte;
        regel('preis-auffaellig', punkte,
          t(zubehoer ? 'preisAuffaelligBundle' : 'preisAuffaellig', AC.i18n.euro(vergleich.median)));
      }
    }

    const fotos = andereAnzeigen(treffer.imageMatches);
    const { fremd, original, hersteller, herstellerTreffer } = werteFotos(fotos.filter((t) => !t.sameSeller), ad.anzeigenId);
    const weitere = listenFotos(ad, treffer.verkaeuferListe);
    const weiteres = (art) => weitere.find((w) => w.art === art);
    const weiterText = (schluessel, w) => t(schluessel, [w.adId, w.andere.slice(0, 3).join(', ')]);
    // Je Anzeige zählt nur eine Foto-Regel, die schwerste – über die eigenen Fotos und die
    // Vorschaubilder der weiteren Anzeigen hinweg; bei Gleichstand gilt das eigene Foto
    if (fremd.length) {
      regel('foto-fremder-verkaeufer', PUNKTE.gleichesFoto, t('fotoFremd', ids(fremd)), gegen(fremd));
    } else if (weiteres('fremd')) {
      regel('foto-fremder-verkaeufer', PUNKTE.gleichesFoto, weiterText('listenFotoFremd', weiteres('fremd')), nurIds(weiteres('fremd').andere));
    } else if (original.length) {
      regel('foto-original', PUNKTE.fotoOriginal, t('fotoOriginal'), gegen(original));
    } else if (weiteres('original')) {
      regel('foto-original', PUNKTE.fotoOriginal, weiterText('listenFotoOriginal', weiteres('original')), nurIds(weiteres('original').andere));
    } else if (hersteller) {
      regel('herstellerfoto', PUNKTE.herstellerfoto, t('herstellerfoto'), gegen(herstellerTreffer));
    } else if (weiteres('hersteller')) {
      regel('herstellerfoto', PUNKTE.herstellerfoto, weiterText('listenFotoHersteller', weiteres('hersteller')), nurIds(weiteres('hersteller').andere));
    }

    const texte = andereAnzeigen(treffer.textMatches);
    const fremdeTexte = texte.filter((t) => !t.sameSeller);
    if (fremdeTexte.length) {
      regel('text-fremder-verkaeufer', PUNKTE.gleicherText,
        t('textFremd', ids(fremdeTexte)), nurIds(fremdeTexte));
    }

    // Einzelne Sätze identisch mit Anzeigen anderer Verkäufer (Satz-Fingerabdrücke). Sätze bei
    // mehr als 10 Verkäufern sind Floskeln. Zählt nicht zusätzlich zum fast gleichen Gesamttext.
    const bausteine = (treffer.satzTreffer || [])
      .filter((s) => s.sellers >= 1 && s.sellers <= GRENZEN.textbausteinMaxVerkaeufer && s.satz);
    if (bausteine.length && !fremdeTexte.length) {
      const mehrere = bausteine.length >= GRENZEN.textbausteineAb;
      regel('textbaustein', mehrere ? PUNKTE.textbausteine : PUNKTE.textbaustein,
        mehrere ? t('textbausteine', [bausteine.length, kurzerSatz(bausteine[0].satz)])
          : t('textbaustein', kurzerSatz(bausteine[0].satz)),
        nurIds(bausteine.flatMap((s) => s.adIds || [])));
    }

    for (const [id, liste, textSchluessel] of [['foto', fotos, 'fotoGleicherVerkaeufer'], ['text', texte, 'textGleicherVerkaeufer']]) {
      const eigene = liste.filter((t) => t.sameSeller);
      if (eigene.length) {
        regel(`${id}-gleicher-verkaeufer`, 0, t(textSchluessel, ids(eigene)),
          id === 'foto' ? gegen(eigene) : nurIds(eigene));
      }
    }
    return preisBasis;
  }

  AC.rules = { bewerte, listenFotos, istAllgemeinerName, hatZusatzZubehoer, textSignale, findeKontakte, findeFormulierungen, verlangtFreundeFamilie, istDefekt, PUNKTE, GRENZEN };
})();
