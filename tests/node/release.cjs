// Android-App: zentrale Version, Prüfung der Signaturdatei, Git-Ausschlüsse und Release-Notizen.
// Baut nichts und liest nie die echte app/android/keystore.properties.
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => { n++; if (JSON.stringify(ist) !== JSON.stringify(soll)) { bad++; console.log('FEHLER', JSON.stringify(name), 'ist', JSON.stringify(ist), 'soll', JSON.stringify(soll)); } };
const fehlerVon = (fn) => { try { fn(); return null; } catch (fehler) { return fehler.message; } };
const lies = (datei) => fs.readFileSync(path.join(HILFE.WURZEL, datei), 'utf8');

(async () => {
  const R = await import(pathToFileURL(path.join(HILFE.WURZEL, 'release-app.mjs')).href);
  const temp = HILFE.tempOrdner('release');
  const schreibe = (name, inhalt) => { const p = path.join(temp, name); fs.writeFileSync(p, inhalt); return p; };

  // ---------- Version aus einer Stelle ----------
  const v = R.leseVersion();
  pruefe('version.json gültig', [typeof v.versionName, Number.isInteger(v.versionCode), typeof v.beta], ['string', true, 'boolean']);
  const gradle = lies('app/android/app/build.gradle');
  pruefe('Gradle liest app/version.json', gradle.includes("rootProject.file('../version.json')"), true);
  pruefe('Gradle ohne feste Version', /versionCode\s+\d|versionName\s+"/.test(gradle), false);
  pruefe('package.json ohne zweite Version', 'version' in JSON.parse(lies('app/package.json')), false);
  pruefe('versionName falsch', /versionName/.test(fehlerVon(() => R.leseVersion(schreibe('a.json', '{"versionName":"1.0","versionCode":1,"beta":true}')))), true);
  pruefe('versionCode falsch', /versionCode/.test(fehlerVon(() => R.leseVersion(schreibe('b.json', '{"versionName":"1.0.0","versionCode":"2","beta":true}')))), true);
  pruefe('beta fehlt', /beta/.test(fehlerVon(() => R.leseVersion(schreibe('c.json', '{"versionName":"1.0.0","versionCode":2}')))), true);
  // Link zum Play-Store-Test: leer (bald verfügbar) oder eine play.google.com-Adresse
  const mitTest = (url) => R.leseVersion(schreibe('t.json', JSON.stringify({ versionName: '1.0.0', versionCode: 2, beta: true, ...(url === undefined ? {} : { playTestUrl: url }) })));
  pruefe('playTestUrl fehlt oder leer: leer', [mitTest(undefined).playTestUrl, mitTest('').playTestUrl], ['', '']);
  pruefe('playTestUrl: Adresse im Play Store', mitTest('https://play.google.com/apps/testing/info.tagcheck.app').playTestUrl, 'https://play.google.com/apps/testing/info.tagcheck.app');
  for (const falsch of ['http://play.google.com/apps/testing/x', 'https://evil.example/play.google.com/x', 'https://play.google.com.evil.example/x', 'javascript:alert(1)', 'https://play.google.com/x"onmouseover="1', 42]) {
    pruefe(`playTestUrl abgelehnt: ${falsch}`, /playTestUrl/.test(fehlerVon(() => mitTest(falsch))), true);
  }
  pruefe('app/version.json hat playTestUrl', typeof v.playTestUrl, 'string');

  // ---------- .properties lesen ----------
  pruefe('Properties mit Kommentar, Leerzeichen, Backslash', R.leseProperties('# x\r\n! y\r\nstoreFile = C:/a b/k.jks\r\nstorePassword=a\\\\b=c#d\r\nsdk.dir=F\\:\\\\Claude\\\\SDK\r\n'),
    { storeFile: 'C:/a b/k.jks', storePassword: 'a\\b=c#d', 'sdk.dir': 'F:\\Claude\\SDK' });

  // ---------- Signaturdatei ----------
  const keystore = schreibe('schluessel.jks', 'kein echter Schlüssel').replace(/\\/g, '/');
  const datei = (felder) => schreibe('k.properties', Object.entries({ storeFile: keystore, keyAlias: 'tagcheck', storePassword: 'x', keyPassword: 'x', ...felder })
    .filter(([, w]) => w !== null).map(([k, w]) => `${k}=${w}`).join('\n'));
  pruefe('vollständig', R.pruefeSignatur(datei({})), { keystore, alias: 'tagcheck' });
  const vorlage = fehlerVon(() => R.pruefeSignatur(path.join(HILFE.WURZEL, 'app/android/keystore.properties.beispiel')));
  pruefe('Vorlage mit Platzhaltern wird abgelehnt', /storePassword, keyPassword/.test(vorlage), true);
  pruefe('Passwort fehlt', /keyPassword/.test(fehlerVon(() => R.pruefeSignatur(datei({ keyPassword: null })))), true);
  pruefe('Datei fehlt', /Signaturdatei fehlt/.test(fehlerVon(() => R.pruefeSignatur(path.join(temp, 'gibtsnicht')))), true);
  pruefe('Keystore fehlt', /Keystore nicht gefunden/.test(fehlerVon(() => R.pruefeSignatur(datei({ storeFile: `${temp.replace(/\\/g, '/')}/weg.jks` })))), true);
  pruefe('Keystore im Projekt wird abgelehnt', /Projektordner/.test(fehlerVon(() => R.pruefeSignatur(datei({ storeFile: `${HILFE.WURZEL}/build.mjs` })))), true);
  pruefe('Meldungen ohne Passwort', [vorlage].some((m) => m.includes('=x')), false);

  // ---------- Nie ins Repo ----------
  const ignoriert = (p) => { try { execFileSync('git', ['check-ignore', '-q', '--no-index', p], { cwd: HILFE.WURZEL }); return true; } catch { return false; } };
  for (const p of ['app/android/keystore.properties', 'app/android/tagcheck-release.jks', 'tagcheck-release.jks', 'app/x.keystore', 'dist/tagcheck.apk', 'dist/tagcheck-1.1.2.apk', 'tagcheck.apk']) {
    pruefe(`ignoriert: ${p}`, ignoriert(p), true);
  }
  pruefe('Vorlage ist nicht ignoriert', ignoriert('app/android/keystore.properties.beispiel'), false);
  const imGit = execFileSync('git', ['ls-files'], { cwd: HILFE.WURZEL, encoding: 'utf8' }).split('\n');
  pruefe('kein Schlüssel, keine Passwortdatei, keine APK im Git', imGit.filter((p) => /\.(jks|keystore|apk)$|keystore\.properties$/.test(p)), []);

  // ---------- Release ----------
  pruefe('APK-Name mit Version', R.apkName('1.1.2'), 'tagcheck-1.1.2.apk');
  pruefe('Bundle-Name mit Version', R.aabName('1.3.0'), 'tagcheck-1.3.0.aab');
  pruefe('Download-Link mit Version', R.downloadUrl('1.1.2'), 'https://github.com/schmutzskuz/anzeigen-check/releases/download/app-v1.1.2/tagcheck-1.1.2.apk');
  pruefe('Notizen nennen die Datei', R.releaseNotizen({ versionName: '1.1.2', beta: true }).includes('tagcheck-1.1.2.apk'), true);
  pruefe('Notizen mit Beta-Satz', /Testphase – Fehler bitte an info@tagcheck\.info melden/.test(R.releaseNotizen({ versionName: '1.0.0', beta: true })), true);
  pruefe('Notizen ohne Beta', /Beta|Testphase/.test(R.releaseNotizen({ versionName: '1.0.0', beta: false })), false);
  const skript = lies('release-app.mjs');
  pruefe('Release ist kein Pre-release (sonst geht der latest-Link nicht)', [skript.includes("'--prerelease'"), skript.includes("'--latest'")], [false, true]);
  pruefe('Release: erst nur den Tag schieben, nie main', [skript.includes("'push', 'origin', `HEAD:refs/tags/${tag}`"), /'push', 'origin', '(main|HEAD)'/.test(skript), skript.includes("'--verify-tag'")], [true, false, true]);

  console.log(`${n - bad} / ${n} bestanden`);
  process.exitCode = bad ? 1 : 0;
})();
