// Geprüfte Webdateien als eigenen Fast-Forward für Plesk bereitstellen.
// Kein Checkout, keine Arbeitskopien, kein Zugriff auf Serverkonfigurationen.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const basis = '9690d0f89a35412fd13f8e5660568b291889ba4f'; // Produktivbaum M2.8i
const datenschutz = 'backend/public/datenschutz.html';
const [modus, freigabe, ...rest] = process.argv.slice(2);
function fordere(ok, grund) {
  if (!ok) throw new Error(grund);
}
function git(args, input) {
  try {
    return execFileSync('git', args, { cwd, input, stdio: 'pipe', windowsHide: true, maxBuffer: 8e6 });
  } catch {
    throw new Error('Git-Schritt fehlgeschlagen: ' + args[0]);
  }
}
const text = (...args) => git(args).toString().trim();
const liste = (rev, ...pfade) => text('ls-tree', '-r', '--name-only', rev, '--', ...pfade).split('\n');
function remote(branch) {
  const sha = text('ls-remote', '--exit-code', 'origin', 'refs/heads/' + branch).split('\t')[0];
  fordere(/^[0-9a-f]{40}$/.test(sha), 'Branch fehlt');
  return sha;
}

// Nur bekannte öffentliche Ziele. Zusätzliche Dateien erfordern eine bewusste Freigabe im Code.
// Nur geprüfte Store-Aufnahmen und unveränderte Hersteller-Badges.
const browserBilder = new Map([
  ['website/assets/firefox-addon.svg', 'd8735602bf48855344802d9b35b11c4a2187fb76'],
  ['website/assets/chrome-web-store.png', '803dd3f7944a50552fde13e52b26a394cf7f06d3'],
  ['website/assets/produkt/browser-2-1-gruen.png', '6aec94f9dea64e2a730c7e5c8cb9169f2d100ec4'],
  ['website/assets/produkt/browser-2-2-gelb.png', 'f8d96242b1dc1f9e8c39c10d0805af70ad5fe7ed'],
  ['website/assets/produkt/browser-2-3-rot.png', '814bf1a9332ef754f062bb79a9fcbb01b7b2d8ad'],
]);
function erlaubt(p) {
  if (browserBilder.has(p)) return true;
  return p === datenschutz || p === 'website/assets/google-play-de.png' || p === 'website/assets/google-play-en.png' ||
    /^website\/(?:(?:en\/)?(?:index|neu|app)\.html|datenschutz\.html|impressum\.html|(?:start|produkt|style)\.css|start\.js|robots\.txt|sitemap\.xml)$/.test(p) ||
    /^website\/assets\/(?:app-(?:chat|daten|ergebnis|feedback|link|start|teilen|teilen-ergebnis|verlauf)(?:-en)?\.webp|apple-touch-icon\.png|icon-32\.png|icon\.svg|og\.png|tagcheck-horizontal\.svg|produkt\/(?:ic_launcher_round|screenshot-(?:2-gruen|3-gelb|4-rot))\.png)$/.test(p);
}
function pruefeBaum(rev) {
  for (const zeile of text('diff', '--no-renames', '--name-status', basis, rev).split('\n').filter(Boolean)) {
    const [art, p] = zeile.split('\t');
    fordere(['A', 'M'].includes(art) && erlaubt(p), 'Nicht freigegebene Änderung: ' + p);
    if (browserBilder.has(p)) fordere(text('rev-parse', rev + ':' + p) === browserBilder.get(p), 'Ungeprüftes Browserbild: ' + p);
    fordere(text('ls-tree', rev, '--', p).startsWith('100644 blob '), 'Dateimodus: ' + p);
  }
  fordere(text('rev-parse', rev + ':' + datenschutz) === text('rev-parse', rev + ':website/datenschutz.html'), 'Abweichender Datenschutz');
}

// Nur geänderte Verzeichniseinträge neu zusammensetzen. Alles andere bleibt identisch.
function baum(alt, quelle, dateien, pfad = '') {
  const eintraege = new Map();
  for (const eintrag of git(['ls-tree', '-z', alt + ':' + pfad]).toString().split('\0').filter(Boolean)) {
    eintraege.set(eintrag.split('\t')[1], eintrag);
  }
  for (const name of new Set(dateien.map(p => p.split('/')[0]))) {
    const ziel = pfad ? pfad + '/' + name : name;
    if (dateien.includes(name)) {
      const zeile = text('ls-tree', quelle, '--', ziel);
      fordere(zeile.startsWith('100644 blob '), 'Kein reguläres Webziel: ' + ziel);
      eintraege.set(name, zeile.split('\t')[0] + '\t' + name);
    } else {
      const kinder = dateien.filter(p => p.startsWith(name + '/')).map(p => p.slice(name.length + 1));
      eintraege.set(name, '040000 tree ' + baum(alt, quelle, kinder, ziel) + '\t' + name);
    }
  }
  return git(['mktree', '-z'], [...eintraege.values()].join('\0') + '\0').toString().trim();
}

async function live(rev) {
  const dateien = liste(rev, 'website', datenschutz).filter(p => !p.endsWith('/.htaccess'));
  let bytes = 0, bilder = 0, ms = 0;
  for (const p of dateien) {
    const url = p === datenschutz ? 'https://api.tagcheck.info/datenschutz.html'
      : 'https://tagcheck.info/' + p.slice(8).replace(/(^|\/)index\.html$/, '$1');
    const start = performance.now();
    const res = await fetch(url, { redirect: 'error', headers: { 'Cache-Control': 'no-cache' }, signal: AbortSignal.timeout(15000) });
    const ist = Buffer.from(await res.arrayBuffer());
    const soll = git(['show', rev + ':' + p]);
    const norm = b => b.toString().replace(/\r\n/g, '\n');
    fordere(res.status === 200 && (ist.equals(soll) || (/\.(html|js|css|json|txt|xml|svg)$/.test(p) && norm(ist) === norm(soll))), 'Live-Abweichung: ' + p);
    if (p.endsWith('.webp')) {
      bilder++;
      bytes += ist.length;
      ms += performance.now() - start;
    }
  }
  const health = await fetch('https://api.tagcheck.info/api.php?action=health', { redirect: 'error', signal: AbortSignal.timeout(10000) });
  const info = await health.json();
  fordere(health.ok && info.ok === true && info.version === '1.12.0', 'Backend prüfen');
  console.log(dateien.length, 'öffentliche Dateien stimmen überein. Backend 1.12.0.', bilder, 'WebP,', bytes, 'Bytes, sequenziell', Math.round(ms), 'ms.');
}

// AMO liefert 2.0.0, der Chrome Web Store (auch für Edge) noch 1.6.1.
function pruefeFreigabe(p, html) {
  const sichtbar = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  fordere(!/panel-gelb\.png|apps\/testing|#tester/i.test(html), 'Gesperrter Inhalt: ' + p);
  fordere(!/(?:Erweiterung|Extension|Chrome|Edge):?\s+(?:version\s+)?2\.0\b|TagCheck 2\.0 (?:ist da|is here)|Chrome, Edge (?:und|and) Firefox/i.test(sichtbar),
    'Gemeinsame Browser-Freigabe fehlt: ' + p);
  if (p.endsWith('index.html')) {
    const versionen = { erweiterung: '1.6.1', firefox: '2.0.0', app: '2.0.0' };
    for (const [art, nr] of Object.entries(versionen)) {
      const anfang = '<!-- version:' + art + ' -->';
      const stellen = html.split(anfang).slice(1);
      fordere(stellen.length && stellen.every(t => t.startsWith(nr + '<!-- /version:' + art + ' -->')), 'Versionsfreigabe prüfen: ' + art);
    }
    const banner = html.match(/<section class="auftakt"[\s\S]*?<\/section>/)?.[0] || '';
    fordere(banner.includes('Android') && banner.includes('Firefox') && banner.includes('1.6.1') && !banner.includes('chromewebstore'),
      'Store-Freigabe im Banner prüfen');
    const stores = html.match(/<div class="stores">([\s\S]*?)<div class="alternativen">/)?.[1] || '';
    const ziele = [...stores.matchAll(/<a [^>]*href="([^"]+)"/g)].map(m => m[1]);
    fordere(ziele.length === 3 && ziele[0] === 'https://play.google.com/store/apps/details?id=info.tagcheck.app' &&
      ziele[1] === 'https://addons.mozilla.org/firefox/addon/tagcheck-scam-alerts/' &&
      ziele[2] === 'https://chromewebstore.google.com/detail/tagcheck/bndojpogdagfkjfcdjjapgdmgllpmllm',
      'Store-Ziele prüfen');
    const programm = html.match(/<aside class="beta-programm"[\s\S]*?<\/aside>/)?.[0] || '';
    fordere(programm.includes('aria-describedby="beta-status" disabled>') && !/<a\s|<form/.test(programm),
      'Beta-Beitritt nicht freigegeben');
    fordere(html.split('<!-- release:browser -->').slice(1).every(t => t.startsWith('Firefox<!-- /release:browser -->')),
      'Browser-Funktionen noch auf Firefox beschränken');
  }
  if (p.endsWith('neu.html')) {
    fordere(sichtbar.includes('Android 2.0.0 · Firefox 2.0.0 · Chrome/Edge 1.6.1') && html.includes('<h2>Firefox 2.0.0</h2>'),
      'Versionsfreigabe der Neuigkeiten prüfen');
  }
}

async function ausfuehren() {
  fordere(['--index', '--pruefen', '--push', '--live'].includes(modus) && !rest.length && (modus === '--push' ? !!freigabe : !freigabe), 'Aufruf siehe docs/DEPLOYMENT.md');
  const alt = modus === '--index' ? basis : remote('deploy');
  pruefeBaum(alt);
  if (modus === '--live') return live(alt);
  const quelle = modus === '--index' ? text('write-tree') : text('rev-parse', 'HEAD');
  const dateien = liste(quelle, 'website', datenschutz).filter(p => p !== 'website/assets/produkt/panel-gelb.png');
  const vorher = liste(alt, 'website', datenschutz);
  fordere(vorher.every(p => dateien.includes(p)), 'Entfernte Datei prüfen');
  for (const p of dateien.filter(p => !erlaubt(p))) {
    fordere(vorher.includes(p) && !text('diff', '--name-only', alt, quelle, '--', p), 'Geschütztes Ziel: ' + p);
  }
  const ziel = baum(alt, quelle, dateien.filter(erlaubt));
  pruefeBaum(ziel);
  for (const p of dateien.filter(p => p.endsWith('.html'))) {
    pruefeFreigabe(p, text('show', ziel + ':' + p));
  }
  const diff = text('diff', '--name-status', alt, ziel);
  console.log(diff || 'Keine Änderungen', '\nZielbaum', ziel);
  if (modus !== '--push' || !diff) return;
  fordere(freigabe === ziel && text('branch', '--show-current') === 'main' && remote('main') === quelle, 'Geprüfter Baum oder main abweichend');
  fordere(!text('status', '--porcelain', '--untracked-files=no'), 'Ungesicherte Änderungen');
  const commit = text('commit-tree', ziel, '-p', alt, '-m', 'Öffentliche Website aus main ' + quelle + ' bereitstellen');
  git(['push', '--no-follow-tags', 'origin', commit + ':refs/heads/deploy']);
  fordere(remote('deploy') === commit, 'Push nicht bestätigt');
  console.log('deploy:', commit);
}

ausfuehren().catch(fehler => { console.error(fehler.message); process.exitCode = 1; });
