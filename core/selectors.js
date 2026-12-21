/**
 * ALLE seitenspezifischen Selektoren und Textmuster von Kleinanzeigen.
 * Wenn Kleinanzeigen das Seitenlayout ändert, muss nur diese Datei angepasst werden.
 *
 * Abgeleitet aus einer gespeicherten Anzeigenseite (Astro-Frontend, Stand 11/2026).
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});

  AC.selectors = {
    // Desktop-Nachrichten, anhand anonymisierter Originalelemente bestätigt.
    unterhaltung: {
      liste: '.MessageList',
      eintrag: 'li[data-testid]',
      gruppe: 'ul, ol, div:not([data-testid])',
      zeile: 'li, [role="separator"], time[datetime]',
      verschachtelt: 'li, .MessageList',
      interaktiv: 'a, button, input, textarea, select, iframe, video, audio, [contenteditable="true"], [role="button"], [role="link"], [role="radio"]',
      weitereAktion: 'summary, [onclick], [tabindex]:not([tabindex="-1"]), [role="checkbox"], [role="switch"], [role="menuitem"], [contenteditable]:not([contenteditable="false"])',
      datum: /^(?:Heute|Gestern|(?:Mo|Di|Mi|Do|Fr|Sa|So)\.?\s+\d{1,2}\.\d{1,2}\.\d{4}|\d{1,2}\.\d{1,2}\.\d{4})$/i,
      bewertung: 'section[data-testid="user-feedback-rated-message"]',
      sterne: 'section[data-testid="user-feedback-star-inline-banner"]',
      stern: 'svg[data-title="starOutline"][role="img"]',
      zahlung: {
        zeile: 'li:not([data-testid])',
        karte: 'section.mb-large.break-words',
        transaktionen: 'div#transactions-web.payment-and-shipping-web',
        kopf: '[data-testid="payment-message-header"]',
        erweitert: 'section[data-testid="payment-message-header-extended"]',
        titel: '[data-testid="price-header-eyebrow"]',
        preis: '[data-testid="price-header-price"]',
        inhalt: '[data-testid="payment-message-box-content"]',
        symbol: '[data-testid="send-money-icon"]',
        anfrage: 'Bezahlung angefragt',
        abgelehnt: 'Anfrage abgelehnt',
        preisabsage: /\bPreisvorschlag\b.*\babgelehnt\b/i,
        vorschlag: 'Neuen Preis vorschlagen',
      },
      anhang: 'img, picture, video, audio, iframe, object, embed, canvas, a[download]',
      profil: 'a[href^="/s-bestandsliste.html?userId="], a[href^="https://www.kleinanzeigen.de/s-bestandsliste.html?userId="]',
      system: '[data-testid="SYSTEM"]',
      hinweis: /^(?:Bewertung gespeichert|Artikel gelöscht|Automatische Nachricht)[.!]?$/i,
      geloescht: /^(?:(?:Diese )?Nachricht wurde gelöscht|Nachricht gelöscht)[.!]?$/i,
      nachrichtenId: /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i,
      richtung: 'div[data-testid="INBOUND"], div[data-testid="OUTBOUND"]',
      eingangshuelle: 'overflow-hidden bg-surface text-onSurface rounded-tl-large rounded-tr-large rounded-br-large rounded-bl-none rounded-large'.split(' '),
      folgeEingang: 'div[data-testid="INBOUND"].mt-xxsmall',
      zeitEingang: 'div.mt-xxsmall.text-onSurfaceSubdued',
      bildschutz: {
        marke: '.ImgFraudProtection',
        inhalt: 'div.flex.flex-col.gap-small.break-normal.p-medium',
        titel: 'Vorsicht bei Bildschirmfotos',
        text: 'Betrüger nutzen sie oft, um private Daten zu erfragen. Bei „Sicher bezahlen“ brauchst du keine privaten Daten im Chat teilen.',
        link: 'a[href="https://themen.kleinanzeigen.de/sicherheitshinweise/#Chat-Nachricht"]',
        mehr: 'Mehr erfahren',
        taste: 'button[type="button"]:enabled',
        tastenrahmen: ['div.relative.flex.items-center.justify-center', 'div.flex.items-center.justify-center.gap-xsmall'],
        anzeigen: 'Bild anzeigen',
        profil: 'div.mr-xsmall.cursor-pointer.self-end',
      },
      sicherheit: {
        block: 'div.mt-xxsmall.flex.gap-xxsmall.text-critical',
        symbol: 'svg[data-title="infoOutline"][role="img"][aria-hidden="true"]',
        fremdImSymbol: ':not(g, path, circle, rect, line, polyline, polygon, ellipse)',
        taste: 'span.cursor-pointer.underline[role="button"][tabindex="0"]',
        meldung: 'Achtung, Sicherheitsrisiko!',
        frage: 'Warum?',
      },
      text: 'div.whitespace-pre-wrap',
      verborgen: '[hidden], [inert], [aria-hidden="true"]',
      laedt: '[aria-busy="true"]',
    },

    // Pfad einer Anzeigenseite: /s-anzeige/<titel>/<anzeigenId>-<kategorie>-<ort>
    anzeigenPfad: /^\/s-anzeige\/(?:[^/]*\/)?(\d{6,})(?:-\d+)*\/?$/,

    // Eingebettete JSON-Daten (bevorzugte Quelle, stabiler als das Layout).
    json: {
      insel: 'astro-island[props]',
      // Nur Inseln, deren props diesen Schlüssel enthalten, werden dekodiert.
      anzeigenMerkmal: '"userDetails"',
      bewertungsMerkmal: '"userReputationData"',
    },

    // DOM-Selektoren (Rückfall, wenn die JSON-Daten fehlen)
    titel: '#viewad-title',
    // Versteckte Zusätze im Titel wie "Reserviert •" oder "Gelöscht •"
    titelZusaetze: 'span',
    preis: '#viewad-price',
    preisMeta: '#viewad-main-info meta[itemprop="price"]',
    // Durchgestrichener früherer Preis (älteres Layout; im Astro-Layout: startingPrice)
    alterPreis: '.boxedarticle--old-price',
    // Einstelldatum (älteres Layout; im Astro-Layout: formattedCreationDate)
    eingestellt: '#viewad-extra-info span',
    // Nicht nur direkt hinter dem Preis: Bei gesenktem Preis steht dort erst der alte Preis
    versandText: '#viewad-price ~ span, .boxedarticle--details--shipping',
    beschreibung: '#viewad-description-text',
    ort: '#viewad-locality',
    kategorie: '#vap-brdcrmb [itemprop="itemListElement"] [itemprop="name"]',
    // Erster Breadcrumb-Eintrag ist die Startseite und zählt nicht als Kategorie
    kategorieStartseite: /^kleinanzeigen$/i,
    // Kategorie-Nummer ohne JSON-Daten (älteres Layout): letzter Breadcrumb-Link endet auf
    // "/c279", sonst die Zahl hinter der Anzeigen-ID im Pfad (/<anzeigenId>-279-3605)
    kategorieLinks: '#vap-brdcrmb [itemprop="itemListElement"] a[href]',
    kategorieIdAusLink: /\/c(\d{1,6})\/?(?:[?#]|$)/,
    kategorieIdAusPfad: /\/\d{6,}-(\d{1,6})-\d+\/?$/,
    // Kategorie-Nummern für die Suche nach Geräten (geprüft am 28.11.2026). Steht ein Gerät in
    // einer untypischen Kategorie (Konsole in "Videospiele" 227 oder "Weitere Elektronik" 168),
    // wird in der passenden gesucht.
    kategorien: {
      konsolen: 279, handy: 173, tablets: 285, notebooks: 278, pcs: 228, grafikkarten: 225,
      videospiele: 227,
    },
    anzeigenIdBox: '#viewad-ad-id-box',
    // Alle Fotos der Galerie (data-ix = Position im Karussell)
    galerieBilder: '#viewad-image, div[data-ix] img[src*="/prod-ads/images/"]',

    profil: {
      box: '#viewad-profile-box',
      // Ohne Avatar-Abzeichen (älteres Layout: Link mit dem Anfangsbuchstaben) und ohne "X Anzeigen online"
      name: '#viewad-contact a[href*="userId="]:not([aria-label]):not(.badge):not(#poster-other-ads-link)',
      abzeichen: '#viewad-contact a[href*="/hilfe/"]',
      abzeichenText: /zufriedenheit|freundlich|zuverlässig|\btop\b/i,
      privat: /privater\s+(?:nutzer|anbieter)/i,
      gewerblich: /gewerblicher\s+(?:nutzer|anbieter)/i,
      aktivSeit: /aktiv\s+seit\s*(\d{1,2}\.\d{1,2}\.\d{4})/i,
      anzeigenOnline: '#poster-other-ads-link',
    },

    sicherBezahlen: {
      // Diese Container füllt Kleinanzeigen erst nachträglich
      container: '#buyer-protection-banner, #trxVipSectionContainer',
      text: /sicher\s+bezahlen|käuferschutz|direkt\s+kaufen/i,
    },

    versand: {
      attributName: /^versand$/i,
      nurAbholung: /nur\s+abholung/i,
      moeglich: /versand/i,
    },

    // Zustand aus den Merkmalen der Anzeige ("Neu", "Sehr Gut", "Gut", "In Ordnung", "Defekt").
    // Astro-Daten: localizedAttributes; DOM: Liste in #viewad-details – neues Layout <li><span>Zustand</span>
    // <span>Sehr Gut</span></li>, älteres <li class="addetailslist--detail">Zustand<span class="…--value">Sehr Gut</span></li>
    zustand: {
      attributName: /^zustand$/i,
      zeilen: '#viewad-details li',
      wert: '.addetailslist--detail--value, span:last-child',
      werte: [
        ['neu', /^neu\b/i],
        ['sehr_gut', /^sehr\s+gut\b/i],
        ['gut', /^gut\b/i],
        ['in_ordnung', /^in\s+ordnung\b/i],
        ['defekt', /^defekt/i],
      ],
    },

    // Suche nach ähnlichen Anzeigen (abgeleitet aus einer gespeicherten Ergebnisseite)
    suche: {
      // Adresse des Suchformulars; Kleinanzeigen leitet auf die Ergebnisseite weiter
      // categoryId ist ein Feld des Suchformulars; damit bleibt die Suche in der Kategorie der Anzeige
      url: (suchbegriff, kategorieId) => `https://www.kleinanzeigen.de/s-suchanfrage.html?${kategorieId ? `categoryId=${encodeURIComponent(kategorieId)}&` : ''}keywords=${encodeURIComponent(suchbegriff)}`,
      basisUrl: 'https://www.kleinanzeigen.de',
      // props-Attribut der Insel mit den Ergebnisdaten (roher HTML-Text, daher mit &quot;)
      jsonAttribut: /\sprops="([^"]*&quot;resultAds&quot;[^"]*)"/,
      ergebnisListe: 'resultAds',
      // nur normale Anzeigen, keine Werbung
      anzeige: 'organicAdPreview',
      // Merkmale im HTML: Ergebnisseite erkannt bzw. mindestens eine Anzeige vorhanden
      ergebnisSeite: /id="srchrslt/,
      ergebnisEintrag: /<article\b[^>]*\bdata-adid=/,
    },

    // Alle Anzeigen eines Verkäufers ("Bestandsliste", serverseitig gerendertes HTML; abgeleitet
    // aus einer gespeicherten Seite und live geprüft, Stand 11/2026). 25 Anzeigen je Seite,
    // sortiert nach Sortierdatum (neueste zuerst); abgerufen wird nur die erste Seite.
    verkaeuferListe: {
      url: (userId) => `https://www.kleinanzeigen.de/s-bestandsliste.html?userId=${encodeURIComponent(userId)}`,
      anzeige: /<article\b[^>]*\bdata-adid="(\d{6,20})"[\s\S]*?<\/article>/g,
      // Titel als Link oder (bei manchen Anzeigen) als <span class="ellipsis …">
      titel: /class="ellipsis[^"]*"[^>]*>([^<]*)</,
      preis: /class="aditem-main--middle--price-shipping--price"[^>]*>([^<]*)</,
      datum: /icon-calendar-open[^>]*>\s*<\/i>([^<]*)</,
      beschreibung: /class="aditem-main--middle--description"[^>]*>([^<]*)</,
      // Vorschaubild (erstes Foto der Anzeige); Anzeigen ohne Foto haben keines
      bild: /class="imagebox[^"]*"[^>]*>\s*<img\b[^>]*?\ssrc="(https:\/\/img\.kleinanzeigen\.de\/[^"]+)"/,
      privat: /userprofile-details-text"[^>]*>\s*Privater\s+Nutzer/i,
      gewerblich: /userprofile-details-text"[^>]*>\s*Gewerblicher\s+Nutzer/i,
      weitereSeiten: /class="[^"]*pagination-next/,
      // Seite erkannt: Profilkopf vorhanden
      seiteErkannt: /class="[^"]*userprofile/,
    },

    // Hier wird die Leiste mit den Buttons zur Bildersuche eingefügt (direkt unter der Galerie)
    bildersucheAnker: '#viewad-main-info',

    // Bildgröße in den Bild-URLs: ?rule=$_57.AUTO ist die größte Variante
    bild: {
      host: /^https:\/\/img\.kleinanzeigen\.de\//,
      groessenParameter: /([?&]rule=)\$_\d+\.(\w+)/i,
      groessteRegel: '$_57',
      // kleine Variante für die Vorschaubilder in unserer Leiste
      vorschauRegel: '$_2',
      // Variante für den Bild-Hash: die zeigt auch die Galerie, sie liegt also schon im Browser-Cache
      hashRegel: '$_59',
    },
  };
})();
