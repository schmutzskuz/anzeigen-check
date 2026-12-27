// Beide Startseiten im isolierten Chrome prüfen.
const HILFE = require('../hilfe.cjs');
const http = require('node:http');
let fehler = 0;
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const S = HILFE.tempOrdner('chrome');
const chrome = spawn(HILFE.chrome(), [
  '--headless=new', `--user-data-dir=${path.join(S, 'chrome-profil-' + Date.now())}`, '--remote-debugging-pipe',
  '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update',
  '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', 'about:blank',
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

let nummer = 0;
const offen = new Map();
let puffer = '';
chrome.stdio[4].on('data', (d) => {
  puffer += d.toString('utf8');
  let i;
  while ((i = puffer.indexOf('\0')) >= 0) {
    const m = JSON.parse(puffer.slice(0, i));
    if (m.method === 'Runtime.exceptionThrown' || (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')) fehler++;
    puffer = puffer.slice(i + 1);
    if (m.id) { offen.get(m.id)?.(m); offen.delete(m.id); }
  }
});
const cdp = (method, params = {}, sessionId) => new Promise((ok, nein) => {
  const id = ++nummer;
  const zeit = setTimeout(() => nein(new Error('Timeout ' + method)), 30000);
  offen.set(id, (m) => { clearTimeout(zeit); m.error ? nein(new Error(method + ': ' + m.error.message)) : ok(m.result); });
  chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
});
const werte = async (sitzung, ausdruck) => {
  const r = await cdp('Runtime.evaluate', { expression: ausdruck, awaitPromise: true, returnByValue: true }, sitzung);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => {
  n++;
  const gut = JSON.stringify(ist) === JSON.stringify(soll);
  if (!gut) bad++;
  console.log(gut ? 'ok    ' : 'FEHLER', name, gut ? '' : `ist ${JSON.stringify(ist)} soll ${JSON.stringify(soll)}`);
};


const web = path.join(HILFE.WURZEL, 'website');
const typ = { html: 'text/html', css: 'text/css', js: 'text/javascript', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', webp: 'image/webp', ico: 'image/x-icon' };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const datei = path.join(web, url.pathname);
  const mime = typ[path.extname(datei).slice(1)];
  if (!mime || !datei.startsWith(web + path.sep) || !fs.existsSync(datei)) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader('Content-Type', mime);
  res.setHeader('Content-Security-Policy', "form-action 'self'; connect-src 'none'; script-src " + (url.searchParams.has('ohne') ? "'none'" : "'self'"));
  fs.createReadStream(datei).pipe(res);
});

(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const basis = 'http://127.0.0.1:' + server.address().port;
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
  const { sessionId: s } = await cdp('Target.attachToTarget', { targetId, flatten: true });
  await cdp('Runtime.enable', {}, s);
  const lies = ausdruck => werte(s, ausdruck);
  async function geladen(pfad) {
    for (let i = 0; i < 200; i++) {
      await new Promise(ok => setTimeout(ok, 50));
      if (await lies("document.readyState === 'complete' && location.href === " + JSON.stringify(basis + pfad)).catch(() => false)) return;
    }
    throw new Error('Nicht geladen: ' + pfad);
  }
  for (const sprache of ['de', 'en']) for (const ohne of [false, true]) {
    const seite = (sprache === 'de' ? '/' : '/en/') + 'index.html' + (ohne ? '?ohne' : '');
    await cdp('Page.navigate', { url: basis + seite }, s);
    await geladen(seite);
    pruefe(seite + ' Bilder', await lies('[...document.images].filter(b => b.loading !== "lazy").every(b => b.naturalWidth > 0)'), true);
    pruefe(seite + ' dauerhaft drei Stores, Beta noch gesperrt', await lies(`
      [...document.querySelectorAll('.stores img')].filter(i => i.offsetWidth && i.naturalWidth).length === 3 &&
      !!document.querySelector('.beta-programm button:disabled').offsetWidth &&
      !document.querySelector('.beta-programm a, a[href*="/apps/testing/"]')`), true);
    if (!ohne) {
      await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false }, s);
      await new Promise(ok => setTimeout(ok, 250));
      pruefe('Automatische Hero-Präsentation mit Pause und Fortsetzen', await lies(`(() => {
        const film = document.querySelector('.vorschau');
        const taste = film.querySelector('button');
        const laeuft = () => film.style.getPropertyValue('--lauf');
        const start = laeuft();
        taste.click();
        const pause = laeuft();
        taste.click();
        return [start, pause, laeuft()];
      })()`), ['running', 'paused', 'running']);
      await lies("window.echt = Date.now; window.banner = document.querySelector('[data-release-start]'); window.startwert = banner.dataset.releaseStart; 'ok'");
      for (const [datum, jetzt, aktiv] of [
        ['2026-12-19', '2026-12-18T22:59Z', false], ['2026-12-19', '2026-12-18T23:00Z', true],
        ['2026-12-19', '2027-01-15T22:59Z', true], ['2026-12-19', '2027-01-15T23:00Z', false],
        ['', '2030-03-20T08:00Z', false], ['2030-03-20', '2030-03-19T22:59Z', false],
        ['2030-03-20', '2030-03-19T23:00Z', true], ['2030-03-20', '2030-04-16T21:59Z', true],
        ['2030-03-20', '2030-04-16T22:00Z', false],
      ]) {
        pruefe('Berlin ' + datum + ' / ' + jetzt, await lies(`(() => {
          banner.dataset.releaseStart = '${datum}';
          Date.now = () => Date.parse('${jetzt}');
          window.dispatchEvent(new Event('pageshow'));
          return [!banner.hidden, !!document.querySelector('.stores .play-badge img').offsetWidth, !!document.querySelector('.stores a[href*="chromewebstore"]').offsetWidth,
            !!document.querySelector('[data-aktion] a[href="#tagcheck-20"]').offsetWidth, !document.querySelector('#tagcheck-20').hidden, document.querySelector('[data-standard]').hidden,
            document.querySelectorAll('.stores a').length,
            !!document.querySelector('#installieren a[href="https://play.google.com/store/apps/details?id=info.tagcheck.app"]').offsetWidth,
            !!document.querySelector('.browser-neu img').offsetWidth, !!document.querySelector('#installieren a[href*="addons.mozilla.org"]').offsetWidth,
            !!document.querySelector('.alternativen a[href$=".apk"]').offsetWidth];
        })()`), [aktiv, true, true, aktiv, true, aktiv, 3, true, true, true, true]);
      }
      await lies("Date.now = echt; banner.dataset.releaseStart = '2030-03-20'; Date.now = () => Date.parse('2030-03-21'); window.dispatchEvent(new Event('pageshow')); 'ok'");
      await cdp('Emulation.setEmulatedMedia', { features: [{name:'prefers-reduced-motion',value:'reduce'}] }, s);
      for (const width of [320, 379, 390, 600, 660, 661, 760, 761, 768, 820, 821, 901, 1299, 1300, 1366]) {
        await cdp('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false }, s);
        await lies("Promise.all([...document.querySelectorAll('.neuheiten img')].map(i => { i.loading = 'eager'; return i.decode(); }))");
        pruefe('Ankündigung, Bild und Downloads ' + width, await lies(`document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll('.auftakt, .stores span, .beta-programm, .beta-programm button, .angebot h1, .browser-neu, .browser-neu img, .app-einblicke, .alternativen a, .app-einblicke img')].every(el => el.offsetWidth && el.getBoundingClientRect().right <= innerWidth + 1 && el.scrollWidth <= el.clientWidth + 1)`), true);
        pruefe('Unverzerrte Store-Badges ohne zusätzliche Flächen ' + width, await lies(`(() => {
          const bilder = [...document.querySelectorAll('.stores img')];
          const links = bilder.map(img => img.closest('a').getBoundingClientRect());
          const [a, b, c] = links;
          return bilder.length === 3 && bilder.every((img, i) => {
            const link = img.closest('a'), l = links[i], r = img.getBoundingClientRect();
            const version = link.nextElementSibling.getBoundingClientRect();
            // Sichtbare Bildgrenzen aus den Originalen ohne transparente Randpixel.
            const [w, h, x, y] = [
              document.documentElement.lang === 'de' ? [646,250,0,29] : [646,250,41,41],
              [172,60,0,0], [496,150,1,1]
            ][i];
            const sichtbar = r.height * (h - 2*y) / h;
            const mitte = el => el.left + el.width / 2;
            return [link, img].every(el => {
              const stil = getComputedStyle(el);
              return stil.backgroundColor === 'rgba(0, 0, 0, 0)' && stil.boxShadow === 'none' &&
                stil.borderWidth === '0px' && stil.borderRadius === '0px' && stil.padding === '0px';
            }) && img.complete && img.naturalWidth && Math.abs(r.width - w / h * r.height) < 0.1 &&
              Math.abs(sichtbar - 54) < 0.1 && Math.abs(l.width - r.width * (w - 2*x) / w) < 1 &&
              Math.abs(mitte(r) - mitte(l)) < 0.1 && Math.abs(r.top + r.bottom - l.top - l.bottom) < 0.1 &&
              r.left >= 0 && r.right <= innerWidth && version.top - l.bottom >= 13.5 &&
              Math.abs(mitte(version) - mitte(r)) < 0.5 &&
              (innerWidth > 660 ? l.y === a.y : Math.abs(mitte(l) - mitte(a)) < 0.1);
          }) && (innerWidth > 660 ? b.left > a.right && b.left - a.right === c.left - b.right
            : b.top > a.bottom && b.top - a.bottom === c.top - b.bottom);
        })()`), true);
        pruefe('Navigation ohne Installationslink ' + width, await lies(`(() => {
          const menue = document.querySelector('.menue-klapp');
          const mobil = innerWidth <= 820;
          if (mobil) menue.querySelector('summary').click();
          const nav = document.querySelector(mobil ? '.menue-liste' : '.menue-zeile');
          const links = [...nav.querySelectorAll('a[href^="#"]')];
          const ok = !document.querySelector('header a[href="#installieren"]') &&
            links.length === 4 && links.every(a => a.offsetWidth && document.querySelector(a.hash));
          if (mobil) menue.querySelector('summary').click();
          return ok && !menue.open;
        })()`), true);
        if (width === 390 || width === 768 || width === 1366) {
          const { data } = await cdp('Page.captureScreenshot', { format:'png', captureBeyondViewport:true,
            clip: { x:0, y:0, width, height: Math.ceil(await lies("document.querySelector('#tagcheck-20').getBoundingClientRect().bottom")), scale:1 } }, s);
          fs.writeFileSync(path.join(S, 'web-' + sprache + width + '.png'), Buffer.from(data, 'base64'));
        }
      }
      await lies("document.querySelector('.release-mehr').focus({preventScroll:true}); true");
      for (let i = 0; i < 3; i++) {
        for (const type of ['keyDown', 'keyUp']) {
          await cdp('Input.dispatchKeyEvent', { type, key:'Tab', code:'Tab', windowsVirtualKeyCode:9 }, s);
        }
        pruefe('Tab-Reihenfolge und sichtbarer Fokus im Store-Link ' + (i + 1), await lies(`(() => {
          const link = document.querySelectorAll('.stores a')[${i}];
          const stil = getComputedStyle(link);
          return link.matches(':focus-visible') && stil.outlineStyle === 'solid' && parseFloat(stil.outlineWidth) >= 2;
        })()`), true);
      }
      await lies("document.activeElement.blur(); window.scrollTo({top:0, behavior:'instant'}); true");
      pruefe('Reduzierte Bewegung mit manuellem Gerätewechsel', await lies(`(() => {
        const film = document.querySelector('.vorschau');
        film.querySelector('button').click();
        return film.classList.contains('desktopwahl') && film.style.getPropertyValue('--lauf') === 'paused';
      })()`), true);
      await new Promise(ok => setTimeout(ok, 300));
      const bild = await cdp('Page.captureScreenshot', { format:'png' }, s);
      fs.writeFileSync(path.join(S, 'web-browser-' + sprache + '.png'), Buffer.from(bild.data, 'base64'));
      pruefe('Manuelle Anleitung, Browser und rotes Beispiel', await lies(`(() => {
        document.querySelector('#hilfe-web').click();
        document.querySelector('.bedienung .weiter').click();
        const stand = document.querySelector('.hilfebild .webfenster').dataset.schritt;
        document.querySelector('.themen a:last-child').click();
        document.querySelector('#fall3').click();
        return [stand, !document.querySelector('#stufen').inert, !document.querySelector('.bilder .erw.beispiel3').inert];
      })()`), ['2', true, true]);
      // Beim Umschalten bleiben Rahmen, Bildschirm und nachfolgender Inhalt am selben Ort.
      await lies("document.querySelector('.themen a:last-child').click()");
      for (const width of [320, 390, 600, 768, 901, 1366]) {
        await cdp('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false }, s);
        for (const typ of ['app', 'web']) {
          const ergebnis = await lies(`(() => {
            document.querySelector('#hilfe-${typ}').click();
            const geraet = document.querySelector('.bilder .${typ === 'app' ? 'mobiltelefon' : 'browserrahmen'}');
            const ort = el => {
              const {x,y,width,height} = el.getBoundingClientRect();
              return [x, y, width, height];
            };
            const formen = [1,2,3,1].map(n => {
              document.querySelector('#fall' + n).click();
              const [link, extra] = document.querySelectorAll('.bilder a:not([inert])');
              const bild = link.querySelector('img');
              const r = bild.getBoundingClientRect();
              if (extra || !geraet.contains(link) || !link.matches('.beispiel' + n) ||
                  getComputedStyle(link).visibility !== 'visible' ||
                  !r.width || !r.height || r.left < 0 || r.right > innerWidth ||
                  Math.abs(r.width - r.height * bild.naturalWidth / bild.naturalHeight) > .1 ||
                  bild.src !== link.href) return null;
              return [...ort(geraet), ...ort(bild), ...ort(document.querySelector('#pruefungen'))];
            });
            return !!formen[0] && new Set(formen.map(f => JSON.stringify(f))).size === 1;
          })()`);
          pruefe('Fester Rahmen, Originalproportionen und Position ' + typ + ' ' + width, ergebnis, true);
        }
      }
      await cdp('Emulation.setEmulatedMedia', { features: [] }, s);
      pruefe('Nur der Bildinhalt wechselt während der Überblendung', await lies(`(async () => {
        document.querySelector('#hilfe-app').click();
        const telefon = document.querySelector('.bilder .mobiltelefon');
        const ort = () => JSON.stringify(telefon.getBoundingClientRect());
        const start = ort();
        for (const n of [2,3,1]) {
          document.querySelector('#fall' + n).click();
          await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
          if (ort() !== start || getComputedStyle(telefon).opacity !== '1' ||
              getComputedStyle(telefon).visibility !== 'visible') return false;
        }
        return true;
      })()`), true);
      await cdp('Emulation.setEmulatedMedia', { features: [{name:'prefers-reduced-motion',value:'reduce'}] }, s);
      await lies("document.querySelector('.themen a:first-child').click(); document.querySelector('#hilfe-app').click()");
      await lies("document.querySelector('.auftakt a[href^=\"#\"]').focus()");
      await cdp('Input.dispatchKeyEvent', { type:'keyDown', key:'Enter', windowsVirtualKeyCode:13 }, s);
      await cdp('Input.dispatchKeyEvent', { type:'keyUp', key:'Enter', windowsVirtualKeyCode:13 }, s);
      pruefe('Tastatur zum Abschnitt', await lies('location.hash'), '#tagcheck-20');
      await lies("window.scrollTo({top: 850, behavior: 'instant'})");
      await new Promise(ok => setTimeout(ok, 150));
      pruefe('Nach oben verfügbar', await lies("!document.querySelector('.nach-oben').disabled"), true);
      await lies("document.querySelector('.nach-oben').click()");
      await new Promise(ok => setTimeout(ok, 150));
      pruefe('Nach oben mit Fokus auf der Marke', await lies("scrollY === 0 && document.activeElement.matches('.marke') && document.querySelector('.nach-oben').disabled"), true);
      pruefe('FAQ und Datenschutz zu freiwilligen Nachrichten', await lies(`(() => {
        const frage = document.querySelector('#faq details');
        frage.querySelector('summary').click();
        return frage.open && /Feedback & (Ideen|ideas)/.test(document.querySelector('#datenschutz').innerText);
      })()`), true);
      await lies("Date.now = echt; banner.dataset.releaseStart = startwert; window.dispatchEvent(new Event('pageshow')); 'ok'");
      await cdp('Emulation.clearDeviceMetricsOverride', {}, s);
      await cdp('Emulation.setEmulatedMedia', { features: [] }, s);
    } else pruefe('Ohne Skript regulärer Einstieg', await lies("!!document.querySelector('[data-standard]').offsetWidth && !document.querySelector('[data-aktion]').offsetWidth"), true);
    pruefe('Keine Tester-Anmeldung', await lies('document.forms.length'), 0);
  }
  for (const pfad of ['/app.html', '/en/app.html']) {
    await cdp('Page.navigate', { url: basis + pfad }, s);
    await geladen(pfad);
    for (const width of [320, 390, 1366]) {
      await cdp('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false }, s);
      pruefe(pfad + ' Downloadwege ' + width, await lies(`document.documentElement.scrollWidth <= innerWidth &&
        document.querySelector('.play-badge img').naturalWidth > 0 &&
        [...document.querySelectorAll('.knoepfe a')].every(a => a.offsetWidth && a.getBoundingClientRect().right <= innerWidth + 1)`), true);
      if (width !== 320) {
        const { data } = await cdp('Page.captureScreenshot', { format:'png' }, s);
        fs.writeFileSync(path.join(S, 'app-' + (pfad.startsWith('/en/') ? 'en' : 'de') + width + '.png'), Buffer.from(data, 'base64'));
      }
    }
  }
  for (const pfad of ['/neu.html', '/en/neu.html']) {
    await cdp('Page.navigate', { url: basis + pfad }, s);
    await geladen(pfad);
    for (const width of [320, 390, 1366]) {
      await cdp('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false }, s);
      pruefe(pfad + ' aktuelle Store-Versionen ' + width, await lies(`document.documentElement.scrollWidth <= innerWidth &&
        document.querySelector('.versionen').innerText.includes('Android 2.0.1 (Google Play)') &&
        document.querySelectorAll('.neu-eintrag h2')[1].innerText.includes('2.0.2')`), true);
    }
  }
  // Sprachanker und direkte Löschlinks funktionieren auch ohne das Skript zur Sprachwahl.
  await cdp('Page.navigate', { url: basis + '/datenschutz.html?ohne#de' }, s);
  await geladen('/datenschutz.html?ohne#de');
  for (const [anker, sprache] of [['de', 'de'], ['en', 'en'], ['deletion', 'en'], ['loeschen', 'de']]) {
    if (anker === sprache) await lies(`document.querySelector('nav a[href="#${anker}"]').click()`);
    else await lies(`location.hash = '${anker}'`);
    await geladen('/datenschutz.html?ohne#' + anker);
    pruefe('Datenschutz #' + anker, await lies(`[...document.querySelectorAll('article')].filter(a => a.offsetWidth).map(a => a.id)`), [sprache]);
    const t = await lies("document.querySelector('article:target, article:has(:target)').innerText");
    const de = sprache === 'de';
    const versionen = ['Android 2.0.1 (Google Play)', 'Firefox 2.0.2 (Mozilla Add-ons)',
      de ? 'Chrome und Edge 2.0.2 (Chrome Web Store)' : 'Chrome and Edge 2.0.2 (Chrome Web Store)',
      de ? 'Android-APK 2.0.0 (GitHub-Direktdownload)' : 'Android APK 2.0.0 (direct download from GitHub)'];
    pruefe('Datenschutz ' + anker + ' veröffentlichte Versionen', versionen.every(wort => t.includes(wort)) &&
      !/(?:geplant|planned)[^.\n]{0,40}2\.0\.[12]|2\.0\.[12][^.\n]{0,40}(?:geplant|planned)/i.test(t), true);
    const wahl = de
      ? ['Zustimmen und Anzeigen prüfen', 'Ja, ich möchte beitragen', 'Beiträge beenden', 'standardmäßig ausgeschaltet', 'standardmäßig eingeschaltet',
        'gilt beim Update nicht als Zustimmung', 'werden dadurch nicht automatisch gelöscht']
      : ['Agree and check listings', 'Yes, I’d like to contribute', 'Stop contributing', 'off by default', 'on by default',
        'does not count as consent', 'does not automatically delete data already sent'];
    pruefe('Datenschutz ' + anker + ' getrennte Freigaben und Widerruf', wahl.every(wort => t.includes(wort)), true);
    pruefe('Datenschutz ' + anker + ' Übergabe und Sicherheit', t.includes(de ? '15 Sekunden' : '15 seconds') &&
      t.includes(de ? 'Datenbankverschlüsselung deaktiviert' : 'database encryption was disabled'), true);
  }
  pruefe('Skriptfehler', fehler, 0);
  console.log(`${n - bad} / ${n} bestanden`);
  if (bad) process.exitCode = 1;
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
}).finally(() => {
  server.close();
  server.closeAllConnections();
  chrome.kill();
});
