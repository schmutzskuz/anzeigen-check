// node tools/store-grafiken.cjs nach Marke und Build. Echte Panelansicht, rein synthetische Eingaben.
// Die linke Seite erläutert das Beispiel und ist kein Nachbau einer Kleinanzeigen-Seite.
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const zeichne = require('./grafik-browser.cjs');
const wurzel = path.join(__dirname, '..');
const lies = name => fs.readFileSync(path.join(wurzel, name), 'utf8');
const manifest = JSON.parse(lies('extension/manifest.json'));
const inhalt = manifest.content_scripts[0];
const beispiele = [
  ['gruen', 'E-Bike mit Zubehör', 'Was für das Angebot spricht', 'Auch bei einem hohen Score lohnt sich der Blick auf die einzelnen Gründe.',
    { verkaeufer: { gewerblich: true, impressum: true } }],
  ['gelb', 'Smartphone 128 GB', 'Ähnliche Fotos vergleichen', 'Ein anderer Verkäufer hat ein ähnliches Foto verwendet. Vergleiche beide Angebote.',
    { beschreibung: 'Sehr gut erhaltenes Smartphone in Hellgrün mit 128 GB Speicher. Abholung oder Versand möglich.',
      bilder: ['a','b','c'], abzeichen: ['beispiel'], verkaeufer: { aktivSeit: '2025-12-17' } }],
  ['rot', 'Spielkonsole mit Controller', 'Mehrere Warnsignale auf einen Blick', 'Lies die Gründe und erfahre, wie du dich vor einem Betrugsversuch schützen kannst.',
    { beschreibung: 'Zahlung nur per PayPal Freunde und Familie.', bilder: ['a','b','c'], abzeichen: ['beispiel'], verkaeufer: { aktivSeit: '2025-12-17' } }],
];
zeichne(async (werte, sende) => {
  const format = (width, height) => sende('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  async function foto(name) {
    await werte('document.fonts.ready.then(() => Promise.all(Array.from(document.images, i => i.decode())))');
    const { data } = await sende('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(wurzel, 'docs/store', name), Buffer.from(data, 'base64'));
    console.log(name);
  }
  await format(1280, 800);
  const lokal = name => pathToFileURL(path.join(wurzel, 'extension', name)).href;
  await sende('Page.enable');
  await sende('Page.navigate', { url: lokal('manifest.json') });
  for (let i = 0; i < 50 && !await werte("location.protocol === 'file:' && document.readyState === 'complete'"); i++) {
    await new Promise(ok => setTimeout(ok, 60));
  }
  const css = inhalt.css.map(name => lies('extension/' + name)).join('\n');
  await werte(`document.documentElement.innerHTML = '<head></head><body></body>';
    document.documentElement.lang = 'de';
    document.head.appendChild(document.createElement('style')).textContent = ${JSON.stringify(css + `
    body { margin: 0; display: flex; align-items: center; height: 100vh; background: #f7f9f8;
      font: 24px/1.45 system-ui; color: #121b22; }
    main { margin-left: 92px; width: 530px; }
    main svg { width: 270px; display: block; margin-bottom: 70px; }
    main b { display: block; color: #126840; font-size: 19px; }
    main h1 { font-size: 55px; line-height: 1.12; letter-spacing: -1.7px; margin: 14px 0 24px; }
    main p { margin: 0; color: #47545d; }
    /* Nur Platzierung und Vergrößerung des unveränderten Panels für das Store-Format. */
    #ac-panel.ac-erw { right: 76px; top: 50%; transform: translateY(-50%) scale(1.24); max-height: 600px; }
    `)};
    document.body.innerHTML = ${JSON.stringify('<main>' + lies('docs/design/tagcheck-horizontal.svg') + '<b>Beispielanzeige</b><h1></h1><p></p></main>')}; true`);
  for (const datei of inhalt.js.filter(name => name.startsWith('core/'))) await werte(lies('extension/' + datei));
  await werte(`AnzeigenCheck.i18n.setze('de', ${lies('core/_locales/de/messages.json')})`);
  for (const [i, beispiel] of beispiele.entries()) {
    const status = await werte(`(() => {
      const [farbe, titel, kopf, text, daten] = ${JSON.stringify(beispiel)};
      document.querySelector('main h1').textContent = kopf;
      document.querySelector('main p').textContent = text;
      const AC = AnzeigenCheck;
      const z = AC.ablauf.leererZustand('3500000000');
      z.titel = titel;
      z.daten = { titel, ...daten };
      z.abgleich = { status: 'fertig', treffer: { imageMatches: [], textMatches: [], priceCount: 0 } };
      if (farbe !== 'gruen') z.abgleich.treffer.imageMatches.push({ adId: '3500000001', sameSeller: false, distance: 2, sellerRef: 1 });
      z.ergebnis = AC.rules.bewerte(z.daten, { treffer: z.abgleich.treffer, jetzt: new Date(2026, 11, 19) });
      const ansicht = AC.ansicht.erzeuge({ eigeneBilder: () => ${JSON.stringify(lokal('icons') + '/')},
        aktionen: { melde() {} }, eingeklappt: { lies: () => false } });
      document.querySelector('#ac-panel')?.remove();
      const p = ansicht.panel(z);
      document.body.append(p);
      if (farbe !== 'gruen') { p.style.maxHeight = '750px'; p.style.transform = 'translateY(-50%)'; }
      const innen = p.querySelector('.ac-inhalt');
      return { stufe: z.ergebnis.ampel, ueberlauf: innen.scrollHeight - innen.clientHeight };
    })()`);
    if (status.stufe !== beispiel[0] || status.ueberlauf > 1) throw Error(JSON.stringify(status));
    const datei = `${i + 1}-${status.stufe}.png`;
    await foto(datei);
    if (process.argv.includes('--webseite')) {
      const ziel = path.join(wurzel, 'website/assets/produkt');
      fs.copyFileSync(path.join(wurzel, 'docs/store', datei), path.join(ziel, datei));
      if (status.stufe === 'gelb') {
        const { x, y, width, height } = await werte("document.querySelector('#ac-panel').getBoundingClientRect().toJSON()");
        const { data } = await sende('Page.captureScreenshot', { format: 'png', clip: { x, y, width, height, scale: 2 } });
        fs.writeFileSync(path.join(ziel, 'panel-gelb.png'), Buffer.from(data, 'base64'));
      }
    }
  }
  // Echtes Popup im selben Format. Nur die Erweiterungs-APIs und die lokale Sprachdatei ersetzen.
  await sende('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.browser = {
      storage: { local: { get: async () => ({ sprache: 'de', darstellung: 'dunkel' }) } },
      runtime: { getURL: p => p },
      tabs: { query: async () => [{ id: 1 }], sendMessage: async () => null }
    };
    window.fetch = async p => {
      if (p !== '_locales/de/messages.json') throw Error('Unerwarteter Abruf');
      return { json: async () => (${lies('core/_locales/de/messages.json')}) };
    };` });
  await sende('Page.navigate', { url: lokal('popup/popup.html') });
  for (let i = 0; i < 50 && !await werte("!!document.querySelector('#chat-text')"); i++) {
    await new Promise(ok => setTimeout(ok, 60));
  }
  await werte(`document.querySelector('#chat-bereich').open = true;
    document.querySelector('#chat-text').value = 'Ich schicke einen Kurier. Du musst die Versicherung vorstrecken.';
    document.querySelector('#chat-start').click();
    document.querySelector('#chat-ergebnis').blur();
    true`);
  if (!await werte("document.querySelector('#chat-ergebnis').dataset.risiko === 'Hoch'")) throw Error('Chat-Ergebnis fehlt');
  await werte(`document.head.appendChild(document.createElement('style')).textContent = 'html{background:#f7f9f8}body{position:absolute;right:110px;top:50%;transform:translateY(-50%) scale(1.3);border-radius:16px;box-shadow:0 6px 24px #172f281c}';
    const hinweis = document.createElement('aside');
    hinweis.style.cssText = 'position:absolute;top:50%;left:92px;width:530px;transform:translateY(-50%);color:#121b22;font:24px/1.45 system-ui';
    hinweis.innerHTML = ${JSON.stringify(lies('docs/design/tagcheck-horizontal.svg').replace('<svg ', '<svg style="width:270px;display:block;margin-bottom:70px" ') +
      '<b style="color:#126840;font-size:19px">Chat-Prüfung im Popup</b><h1 style="font-size:55px;line-height:1.12;letter-spacing:-1.7px;margin:14px 0 24px">Verdächtige Nachrichten prüfen</h1><div style="color:#47545d">Füge den Text selbst ein. Die Prüfung läuft auf deinem Gerät und speichert den Chat nicht.</div>')};
    document.documentElement.append(hinweis);
    true`.trim());
  if (!await werte("document.body.getBoundingClientRect().top > 0 && document.documentElement.scrollWidth <= innerWidth")) throw Error('Popup passt nicht ins Bild');
  await foto('4-chat.png');

  await format(440, 280);
  await werte("document.querySelector('aside').remove(); document.querySelectorAll('style, link').forEach(el => el.remove()); document.body.style.cssText = 'margin:0;display:grid;align-items:center;height:100vh;background:#f7f9f8;color:#121b22;font:24px/1.45 system-ui'; true");
  await werte(`document.body.innerHTML = ${JSON.stringify('<div style="width:100%;text-align:center;font-size:19px;font-weight:600">' +
    lies('docs/design/tagcheck-horizontal.svg').replace('<svg ', '<svg style="width:268px;display:block;margin:0 auto 24px" ') +
    'Betrugsrisiken bei Kleinanzeigen<br>früh erkennen</div>')}; true`);
  await foto('tagcheck-promo-440x280.png');

  // Vergleich für die interne Designprüfung, mit echten Aufnahmen aus beiden Store-Ordnern.
  const bild = name => 'data:image/png;base64,' + fs.readFileSync(path.join(wurzel, 'docs', name)).toString('base64');
  const ansichten = [
    ['App · Start', 'playstore/screenshot-6-start.png'],
    ['App · Ergebnis', 'playstore/screenshot-3-gelb.png'],
    ['Panel · Ergebnis', 'store/2-gelb.png'],
    ['Popup · Chat', 'store/4-chat.png'],
  ];
  await format(1640, 820);
  await werte(`document.body.style.cssText = 'margin:0;display:flex;justify-content:space-evenly;align-items:center;height:100vh;background:#e8eeed;color:#121b22;font:600 19px/1.5 system-ui';
    document.body.innerHTML = ${JSON.stringify(ansichten.map(([titel, datei], i) => {
      const rahmen = 'width:378px;height:672px;overflow:hidden;border-radius:16px;background:#f7f9f8';
      // Auf die Mitte des jeweiligen Fensters zentrieren, ohne das Seitenverhältnis zu ändern.
      const mitte = i === 2 ? 1280 - 76 - 340 / 2 : 1280 - 110 - 320 / 2;
      const stil = i < 2 ? 'width:100%' : 'height:100%;margin-left:' + (378 / 2 - mitte * 672 / 800) + 'px';
      return '<div><div style="margin-bottom:14px">' + titel + '</div><div style="' + rahmen + '"><img style="' + stil + '" src="' + bild(datei) + '"></div></div>';
    }).join(''))}; true`);
  await foto('../design/tagcheck-2.0-vergleich.png');
}).catch(e => { console.error(e); process.exitCode = 1; });
