/**
 * Baut die signierte Release-APK der Android-App und kann sie auf GitHub veröffentlichen.
 *
 *   node release-app.mjs                baut dist/tagcheck-<Version>.apk
 *   node release-app.mjs --pruefen      prüft nur die Voraussetzungen (nichts wird gebaut)
 *   node release-app.mjs --chat-apk --pruefen  prüft das vorhandene Paar 2.0.0 ohne Build
 *   node release-app.mjs --chat-apk --github   veröffentlicht nur die geprüfte APK nach Freigabe
 *   node release-app.mjs --github       baut und veröffentlicht andere Versionen
 *                                       (braucht die GitHub-CLI "gh", sonst Anleitung für den Browser)
 *
 * Reihenfolge (docs/APP.md): Änderungen committen, NICHT pushen, dann --github. Das Skript schiebt
 * nur den Tag app-v<Version> zu GitHub (Plesk stellt dabei nichts bereit) und legt das Release an.
 * Erst danach "git push": Die Webseite verlinkt die Datei mit Versionsnummer, die es dann schon gibt.
 *   node release-app.mjs --signatur <datei>
 *                                       Probebuild mit anderer Signaturdatei; die APK heißt dann
 *                                       tagcheck-probe.apk und liegt neben dieser Datei
 *
 * Version und Beta-Schalter: app/version.json. Signatur: app/android/keystore.properties (nicht im Git).
 * Das Skript gibt nie Passwörter aus; gelesen werden sie von Gradle direkt aus der Datei.
 * Java: ein JDK 17 bis 24 (TAGCHECK_JAVA, JAVA_HOME oder ein Ordner unter ~/.jdks bzw. Android Studio).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { vorbereiten } from './tools/chat-android.mjs';
import { constants, mkdtempSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WURZEL = dirname(fileURLToPath(import.meta.url));
const APP = join(WURZEL, 'app');
const ANDROID = join(APP, 'android');
const WINDOWS = process.platform === 'win32';
const REPO = 'schmutzskuz/anzeigen-check';
/** Dateiname der APK mit Version, z. B. tagcheck-1.1.2.apk */
export const aabName = (versionName) => `tagcheck-${versionName}.aab`;
export const apkName = (versionName) => `tagcheck-${versionName}.apk`;
/** Feste Download-Adresse der APK einer Version (Webseite, app-version.json) */
export const downloadUrl = (versionName) => `https://github.com/${REPO}/releases/download/app-v${versionName}/${apkName(versionName)}`;
/** Übersicht aller Releases (immer erreichbar, Rückfall der App) */
export const RELEASES_URL = `https://github.com/${REPO}/releases/latest`;

class Abbruch extends Error {}
const abbrechen = (meldung) => { throw new Abbruch(meldung); };

/** Version und Beta-Schalter aus app/version.json, geprüft. */
export function leseVersion(datei = join(APP, 'version.json')) {
  const v = JSON.parse(readFileSync(datei, 'utf8'));
  if (!/^\d+\.\d+\.\d+$/.test(v.versionName ?? '')) abbrechen('app/version.json: versionName muss wie 1.0.0 aussehen.');
  if (!Number.isInteger(v.versionCode) || v.versionCode < 1) abbrechen('app/version.json: versionCode muss eine ganze Zahl ab 1 sein.');
  if (typeof v.beta !== 'boolean') abbrechen('app/version.json: beta muss true oder false sein.');
  // Link zum geschlossenen Test im Play Store; leer = "bald verfügbar" auf der Webseite (app.html#tester)
  const test = v.playTestUrl ?? '';
  if (typeof test !== 'string' || (test !== '' && !/^https:\/\/play\.google\.com\/[\w\-./?=&%]+$/.test(test))) {
    abbrechen('app/version.json: playTestUrl muss leer sein oder eine https://play.google.com/…-Adresse.');
  }
  // Play-Store-Test auf der Webseite (Hinweis-Kachel, Abschnitt #tester, Menüpunkt); aus = alles weg
  const balken = v.testerBanner ?? false;
  if (typeof balken !== 'boolean') abbrechen('app/version.json: testerBanner muss true oder false sein.');
  // Öffentlicher Play-Store-Eintrag: Ziel des Android-Knopfs, wenn kein Test läuft (leer = app.html)
  const store = v.playStoreUrl ?? '';
  if (typeof store !== 'string' || (store !== '' && !/^https:\/\/play\.google\.com\/[\w\-./?=&%]+$/.test(store))) {
    abbrechen('app/version.json: playStoreUrl muss leer sein oder eine https://play.google.com/…-Adresse.');
  }
  return { ...v, playTestUrl: test, testerBanner: balken, playStoreUrl: store };
}

/** Liest eine Java-.properties-Datei (Schlüssel=Wert, Kommentare, Backslash-Escapes). */
export function leseProperties(text) {
  const werte = {};
  const entfessle = (s) => s.replace(/\\(u[0-9a-fA-F]{4}|.)/g, (_, z) => (z.length > 1
    ? String.fromCharCode(parseInt(z.slice(1), 16)) : ({ t: '\t', n: '\n', r: '\r', f: '\f' }[z] ?? z)));
  for (const zeile of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const t = zeile.replace(/^\s+/, '');
    if (!t || t.startsWith('#') || t.startsWith('!')) continue;
    const treffer = t.match(/^((?:\\.|[^=:\s\\])+)\s*[=:\s]\s*(.*)$/);
    if (treffer) werte[entfessle(treffer[1])] = entfessle(treffer[2]);
  }
  return werte;
}

/** Prüft die Signaturdatei; wirft mit verständlicher Meldung. Gibt keine Passwörter zurück. */
export function pruefeSignatur(datei) {
  if (!existsSync(datei)) abbrechen(`Signaturdatei fehlt: ${datei}\nVorlage: app/android/keystore.properties.beispiel`);
  const werte = leseProperties(readFileSync(datei, 'utf8'));
  const felder = ['storeFile', 'keyAlias', 'storePassword', 'keyPassword'];
  const offen = felder.filter((f) => !werte[f] || werte[f].startsWith('HIER-'));
  if (offen.length) abbrechen(`In ${datei} fehlt noch: ${offen.join(', ')}`);
  // Relative Pfade löst Gradle vom Modulordner app/android/app aus auf
  const keystore = isAbsolute(werte.storeFile.trim()) ? werte.storeFile.trim() : resolve(ANDROID, 'app', werte.storeFile.trim());
  if (!existsSync(keystore)) abbrechen(`Keystore nicht gefunden: ${keystore}`);
  const imProjekt = relative(WURZEL, keystore);
  if (imProjekt && !imProjekt.startsWith('..') && !isAbsolute(imProjekt)) abbrechen('Der Keystore liegt im Projektordner. Er gehört nach außerhalb, z. B. F:\\Keys.');
  return { keystore, alias: werte.keyAlias.trim() };
}

/** Hauptversion eines JDK (aus der Datei "release") oder null. */
function javaVersion(ordner) {
  try {
    return Number(readFileSync(join(ordner, 'release'), 'utf8').match(/^JAVA_VERSION="(\d+)/m)?.[1]) || null;
  } catch {
    return null;
  }
}

/** Gradle läuft mit JDK 17 bis 24; neuere (z. B. aus aktuellem Android Studio) kann es noch nicht. */
function findeJdk() {
  const jdks = join(homedir(), '.jdks');
  const kandidaten = [
    process.env.TAGCHECK_JAVA,
    process.env.JAVA_HOME,
    ...(existsSync(jdks) ? readdirSync(jdks).sort().reverse().map((d) => join(jdks, d)) : []),
    'C:/Program Files/Android/Android Studio/jbr',
    '/Applications/Android Studio.app/Contents/jbr/Contents/Home',
  ].filter(Boolean);
  const gefunden = kandidaten.find((k) => {
    const v = javaVersion(k);
    return v !== null && v >= 17 && v <= 24;
  });
  if (!gefunden) abbrechen('Kein passendes Java gefunden (JDK 17 bis 24). Setze TAGCHECK_JAVA auf den Ordner eines JDK 21.');
  return gefunden;
}

/** Neueste build-tools mit apksigner. */
function findeApksigner() {
  const lokal = join(ANDROID, 'local.properties');
  const sdk = (existsSync(lokal) && leseProperties(readFileSync(lokal, 'utf8'))['sdk.dir']) || process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (!sdk || !existsSync(sdk)) abbrechen('Android-SDK nicht gefunden. Öffne app/android einmal in Android Studio (legt local.properties an).');
  const basis = join(sdk, 'build-tools');
  const version = existsSync(basis) && readdirSync(basis).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
    .find((v) => existsSync(join(basis, v, 'lib', 'apksigner.jar')));
  if (!version) abbrechen('apksigner fehlt: In Android Studio unter SDK Manager die "Android SDK Build-Tools" installieren.');
  return join(basis, version, 'lib', 'apksigner.jar');
}

function fuehreAus(programm, argumente, optionen, was) {
  console.log(`\n> ${was}`);
  const lauf = spawnSync(programm, argumente, { stdio: 'inherit', ...optionen });
  if (lauf.status !== 0) abbrechen(`${was} ist fehlgeschlagen (siehe Meldung oben).`);
}

/**
 * Die Punkte aus "### Für Nutzer" (de) bzw. "### For users" (en) des CHANGELOG-Abschnitts, dessen
 * Überschrift "App <Version>" nennt. Kein Abschnitt oder keine Liste → leere Listen.
 */
export function changelogFuerVersion(versionName, text) {
  const ergebnis = { de: [], en: [] };
  const abschnitt = text.replace(/\r\n/g, '\n').split(/^## /m).slice(1)
    .find((a) => new RegExp(`(^|,\\s*)App ${versionName.replace(/\./g, '\\.')}(\\s|,|\\(|$)`).test(a.split('\n')[0].split(/\s+–\s+/)[0]));
  if (!abschnitt) return ergebnis;
  const rest = abschnitt.split('\n').slice(1).join('\n');
  for (const [sprache, unter] of [['de', 'Für Nutzer'], ['en', 'For users']]) {
    const teil = rest.split(/^### /m).find((t) => t.startsWith(`${unter}\n`));
    if (!teil) continue;
    for (const zeile of teil.split('\n').slice(1)) {
      if (zeile.startsWith('- ')) ergebnis[sprache].push(zeile.slice(2).trim());
      else if (/^ {2}\S/.test(zeile) && ergebnis[sprache].length) ergebnis[sprache][ergebnis[sprache].length - 1] += ` ${zeile.trim()}`;
      else if (zeile.trim()) break;
    }
  }
  return ergebnis;
}

/**
 * Hinweis auf Google Play ganz oben in der Release-Beschreibung (DE, dann EN):
 * im Play-Store-Test (testerBanner) der Abschnitt #tester der Startseite, danach der Store-Eintrag
 * (playStoreUrl), sonst nichts. Jeweils mit dem Satz, dass die APK für alle ohne Google Play ist.
 * @returns {string[]} Zeilen (leer = kein Absatz)
 */
export function googlePlayAbsatz({ testerBanner = false, playStoreUrl = '' } = {}) {
  let de;
  let en;
  if (testerBanner) {
    de = 'TagCheck kommt zu Google Play. Den Play-Store-Test kannst du schon jetzt mitmachen: https://tagcheck.info/#tester';
    en = 'TagCheck is coming to Google Play. You can already join the Play Store test: https://tagcheck.info/en/#tester';
  } else if (playStoreUrl) {
    de = `TagCheck gibt es bei Google Play: ${playStoreUrl}`;
    en = `TagCheck is available on Google Play: ${playStoreUrl}`;
  } else {
    return [];
  }
  return [
    `**Google Play:** ${de}. Die APK unten ist für alle ohne Google Play.`, '',
    `**Google Play:** ${en}. The APK below is for anyone without Google Play.`, '',
  ];
}

/**
 * Text der GitHub-Release-Beschreibung: Hinweis auf Google Play, Änderungen der Version (DE, dann EN),
 * darunter die Installationshinweise.
 */
export function releaseNotizen({ versionName, beta, testerBanner, playStoreUrl }, changelog = readFileSync(join(WURZEL, 'CHANGELOG.md'), 'utf8'), chatApk = false) {
  const { de, en } = changelogFuerVersion(versionName, changelog);
  if (chatApk) {
    de.push('Chatprüfung und Screenshot-Erkennung sind als Beta verfügbar. Prüfe erkannte Texte, Beträge und Absender.');
    en.push('Chat checks and screenshot recognition are in beta. Check the detected text, amounts and senders.');
  }
  const liste = (titel, punkte) => (punkte.length ? [`**${titel}**`, '', ...punkte.map((p) => `- ${p}`), ''] : []);
  return [
    ...googlePlayAbsatz({ testerBanner, playStoreUrl }),
    `Android-App TagCheck ${versionName}${beta ? ' (Beta)' : ''}.`,
    '',
    ...liste('Neu in dieser Version', chatApk ? de.filter(p => !p.startsWith('Erweiterung:')) : de),
    ...liste('What’s new', chatApk ? en.filter(p => !p.startsWith('Extension:')) : en),
    ...(beta ? ['Die Android-App ist in der Testphase – Fehler bitte an info@tagcheck.info melden.', ''] : []),
    `Installation Schritt für Schritt: https://tagcheck.info/app.html (English: https://tagcheck.info/en/app.html)`,
    '',
    `Datei \`${apkName(versionName)}\` herunterladen, auf dem Handy öffnen und die Installation aus dieser Quelle erlauben.`,
  ].join('\n');
}

/** Anleitung, wenn "gh" fehlt. */
function anleitungBrowser(version, apk) {
  const { versionName, beta } = version;
  return `
GitHub-Release im Browser anlegen:
  1. https://github.com/${REPO}/releases/new öffnen (angemeldet).
  2. "Choose a tag": app-v${versionName} eintippen, "Create new tag … on publish". Target: main.
  3. Titel: TagCheck Android ${versionName}${beta ? ' (Beta)' : ''}
  4. Beschreibung einfügen:
${releaseNotizen(version).split('\n').map((z) => `       ${z}`).join('\n')}
  5. Datei in den Anhang-Bereich ziehen: ${apk}
     (der Name muss genau ${apkName(versionName)} sein) und warten, bis der Upload fertig ist.
  6. "Set as a pre-release" NICHT ankreuzen, "Set as the latest release" angekreuzt lassen.
  7. "Publish release", danach testen: ${downloadUrl(versionName)}
  8. Erst jetzt "git push" (die Webseite verlinkt genau diese Datei).
`;
}

// Genau das geprüfte Paar für den bereits eingereichten Stand. Die beiden
// Varianten haben dieselbe Version und dasselbe Zertifikat, aber andere Bytes.
const CHAT_APK = '3e358d059c4c74c5891be04afafaf41531eab51cc66a57c7977d64cf28b74315';
const CHAT_AAB = 'df1466a96adc314ca9ed373b87618fa513792029a141278830988b97732b51f0';
const UPLOAD_ZERTIFIKAT = '1bd703ea309e21dfbdd5764989a69e1b428cfd0e431363696ad4658f253221b5';

export function pruefeChatStand(version, apk, aab) {
  if (version.versionName !== '2.0.0' || version.versionCode !== 14 || version.beta !== false) {
    abbrechen('Die vorhandene Chat-APK ist ausschließlich für Android 2.0.0, Code 14 freigegeben.');
  }
  for (const [art, datei, erwartet] of [['APK', apk, CHAT_APK], ['AAB', aab, CHAT_AAB]]) {
    if (!existsSync(datei) || createHash('sha256').update(readFileSync(datei)).digest('hex') !== erwartet) {
      abbrechen(`Chat-${art} fehlt oder SHA-256 weicht ab. Kein Ersatz und kein Neubau.`);
    }
  }
}

function bestaetigteChatApk(version) {
  const ordner = join(WURZEL, 'dist', 'rc-2.0.0-android-chat');
  const apk = join(ordner, apkName(version.versionName));
  const aab = join(ordner, aabName(version.versionName));
  pruefeChatStand(version, apk, aab);
  const jdk = findeJdk();
  const java = (name, args) => execFileSync(join(jdk, 'bin', name + (WINDOWS ? '.exe' : '')),
    args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 8 * 1024 * 1024 });
  const signatur = java('java', ['-jar', findeApksigner(), 'verify', '--print-certs', apk]);
  java('jarsigner', ['-verify', aab]);
  const bundle = java('keytool', ['-printcert', '-jarfile', aab]);
  const finger = signatur.match(/Signer #1 certificate SHA-256 digest:\s*([0-9a-f]+)/i)?.[1];
  const fingerBundle = bundle.match(/SHA256:\s*([0-9A-F:]+)/i)?.[1]?.replaceAll(':', '').toLowerCase();
  if (finger !== UPLOAD_ZERTIFIKAT || fingerBundle !== UPLOAD_ZERTIFIKAT) abbrechen('Unerwartetes Upload-Zertifikat.');
  console.log(`Vorhandenes Chat-Paar 2.0.0 (14) geprüft. APK ${CHAT_APK}, AAB ${CHAT_AAB}. Kein Build.`);
  return apk;
}

export function pruefeChatModus(version, argumente) {
  const vorhanden = argumente.includes('--chat-apk');
  if (vorhanden && (argumente.length !== 2 ||
      !(argumente.includes('--pruefen') || argumente.includes('--github')))) {
    abbrechen('--chat-apk nur mit genau einem Schalter verwenden, --pruefen oder --github.');
  }
  if (!vorhanden && argumente.includes('--github') && version.versionName === '2.0.0') {
    abbrechen('Kein Neubau für GitHub bei Version 2.0.0. Erst --chat-apk --pruefen verwenden.');
  }
  return vorhanden;
}

function veroeffentliche(version, apk, vorhandeneChatApk = false) {
  const gh = spawnSync('gh', ['--version'], { stdio: 'ignore' });
  if (gh.status !== 0) {
    if (vorhandeneChatApk) abbrechen('Chat-Release benötigt die angemeldete GitHub-CLI.');
    console.log('\nDie GitHub-CLI "gh" ist nicht installiert (winget install GitHub.cli, danach gh auth login).');
    console.log(anleitungBrowser(version, apk));
    return;
  }
  if (spawnSync('gh', ['auth', 'status'], { stdio: 'ignore' }).status !== 0) abbrechen('gh ist nicht angemeldet: gh auth login');
  const git = (...a) => execFileSync('git', a, { cwd: WURZEL, encoding: 'utf8' }).trim();
  // Nicht versionierte Dateien (z. B. lokale Notizen) stören Tag und Release nicht
  if (git('status', '--porcelain', '--untracked-files=no')) abbrechen('Es gibt nicht committete Änderungen. Erst committen (nicht pushen), dann erneut.');
  if (vorhandeneChatApk) {
    if (spawnSync('gh', ['auth', 'status', '--hostname', 'github.com'], { stdio: 'ignore' }).status !== 0) {
      abbrechen('GitHub-Anmeldung vor dem Tag prüfen.');
    }
    const ziele = git('remote', 'get-url', '--push', '--all', 'origin').split(/\r?\n/);
    const erlaubt = ['https://github.com/', 'git@github.com:'].flatMap(p => [p + REPO, p + REPO + '.git']);
    if (ziele.length !== 1 || !erlaubt.includes(ziele[0]) || !erlaubt.includes(git('remote', 'get-url', 'origin'))) {
      abbrechen('Unerwartetes GitHub-Ziel.');
    }
    if (git('branch', '--show-current') !== 'main') abbrechen('Chat-Release nur vom geprüften lokalen main.');
    if (process.env.TAGCHECK_RC === '1') abbrechen('Die lokale Testumgebung darf nicht veröffentlichen.');
  }
  git('fetch', '--quiet', 'origin', 'main');
  // Der Stand muss auf origin/main aufbauen; noch nicht gepushte Commits sind erwünscht
  if (spawnSync('git', ['merge-base', '--is-ancestor', 'origin/main', 'HEAD'], { cwd: WURZEL }).status !== 0) {
    abbrechen('Der Stand auf GitHub ist neuer als hier. Erst "git pull", dann erneut.');
  }
  const tag = `app-v${version.versionName}`;
  if (spawnSync('gh', ['release', 'view', tag, '--repo', REPO], { stdio: 'ignore' }).status === 0) {
    if (vorhandeneChatApk) abbrechen(`Das Release ${tag} existiert bereits. Abbruch ohne Änderung.`);
    abbrechen(`Das Release ${tag} gibt es schon. Version in app/version.json erhöhen.`);
  }
  // Nur den Tag schieben: main bleibt, bis das Release steht (Plesk stellt erst beim Push von main bereit)
  const tagStand = git('ls-remote', '--tags', 'origin', `refs/tags/${tag}`).split(/\s/)[0];
  if (vorhandeneChatApk && tagStand && tagStand !== git('rev-parse', 'HEAD')) {
    abbrechen('Vorhandener Tag weicht vom geprüften Commit ab. Keine Änderung.');
  }
  if (!tagStand) {
    fuehreAus('git', ['push', 'origin', `HEAD:refs/tags/${tag}`], { cwd: WURZEL }, `Tag ${tag} zu GitHub schieben`);
  }
  const notizen = join(mkdtempSync(join(tmpdir(), 'tagcheck-release-')), `tagcheck-${tag}.md`);
  writeFileSync(notizen, releaseNotizen(version, undefined, vorhandeneChatApk));
  if (vorhandeneChatApk && bestaetigteChatApk(version) !== apk) abbrechen('Unerwartete APK.');
  fuehreAus('gh', ['release', 'create', tag, apk, '--repo', REPO, '--verify-tag',
    '--title', `TagCheck Android ${version.versionName}${version.beta ? ' (Beta)' : ''}`, '--notes-file', notizen, '--latest'],
  { cwd: WURZEL }, `GitHub-Release ${tag} anlegen`);
  console.log(`\nFertig. Download: ${downloadUrl(version.versionName)}`);
  const offen = Number(git('rev-list', '--count', 'origin/main..HEAD'));
  if (vorhandeneChatApk) {
    console.log('APK-Download und SHA-256 kontrollieren. Für main und Plesk sind getrennte Freigaben nötig.');
    return;
  }
  if (offen) console.log(`Jetzt "git push" (${offen} Commit${offen === 1 ? '' : 's'}): Erst damit zeigt die Webseite auf diese Version.`);
}

// Diese APK wird bereits bei GitHub öffentlich. Auf die spätere Aktualisierung
// durch den Push von main darf der Datenschutz daher nicht angewiesen sein.
export async function pruefeOeffentlichenDatenschutz(holen = fetch) {
  const normalisiere = text => text.replaceAll('\r\n', '\n').trim();
  const lokal = normalisiere(readFileSync(join(WURZEL, 'website', 'datenschutz.html'), 'utf8'));
  for (const host of ['tagcheck.info', 'api.tagcheck.info']) {
    const antwort = await holen('https://' + host + '/datenschutz.html', {
      redirect: 'error', signal: AbortSignal.timeout(15000), cache: 'no-store',
    });
    if (!antwort.ok || normalisiere(await antwort.text()) !== lokal) {
      abbrechen('Datenschutz noch nicht auf dem geprüften Stand bei ' + host + '. Kein Tag und kein Release.');
    }
  }
}

async function hauptprogramm(argumente) {
  const nurPruefen = argumente.includes('--pruefen');
  const github = argumente.includes('--github');
  const i = argumente.indexOf('--signatur');
  const probe = i >= 0;
  const chat = argumente.includes('--android-chat-rc');
  if (chat && (github || probe)) abbrechen('Chat-Kandidat nur lokal und mit der regulären Signatur.');
  const bekannt = new Set(['--android-chat-rc', '--chat-apk', '--pruefen', '--github', '--signatur']);
  const unbekannt = argumente.filter((a, n) => !bekannt.has(a) && !(probe && n === i + 1));
  if (unbekannt.length) abbrechen(`Unbekannte Angabe: ${unbekannt.join(' ')}`);
  if (probe && !argumente[i + 1]) abbrechen('Hinter --signatur fehlt die Datei.');
  if (probe && github) abbrechen('Ein Probebuild (--signatur) wird nicht veröffentlicht.');

  const version = leseVersion();
  if (pruefeChatModus(version, argumente)) {
    const apk = bestaetigteChatApk(version);
    if (github) {
      await pruefeOeffentlichenDatenschutz();
      veroeffentliche(version, apk, true);
    }
    return;
  }
  const signaturDatei = probe ? resolve(argumente[i + 1]) : join(ANDROID, 'keystore.properties');
  const { keystore, alias } = pruefeSignatur(signaturDatei);
  const jdk = findeJdk();
  const apksigner = findeApksigner();
  const capacitor = join(APP, 'node_modules', '@capacitor', 'cli', 'bin', 'capacitor');
  if (!existsSync(capacitor)) abbrechen('Im Ordner app einmal "npm install" ausführen.');

  console.log(`TagCheck-App ${version.versionName} (versionCode ${version.versionCode}${version.beta ? ', Beta' : ''})`);
  console.log(`  Keystore: ${keystore} (Alias ${alias})`);
  console.log(`  Java:     ${jdk}`);
  if (nurPruefen) {
    console.log('\nVoraussetzungen sind erfüllt. Die Passwörter prüft erst der Build.');
    return;
  }

  const kandidat = chat || process.env.TAGCHECK_RC === '1';
  if (kandidat && (github || probe)) abbrechen('Release-Kandidaten nur lokal mit der regulären Signatur bauen.');
  const dist = join(WURZEL, 'dist');
  const zielOrdner = kandidat ? join(dist, 'rc-' + version.versionName + (chat ? '-android-chat' : '')) : dist;
  if (kandidat && existsSync(zielOrdner)) abbrechen('Release-Kandidat bereits vorhanden. Nichts überschrieben.');
  const ausgabe = join(ANDROID, 'app', 'build', chat ? 'rc-chat' : kandidat ? 'rc' : '', 'outputs');
  const start = Date.now();
  fuehreAus(process.execPath, chat ? ['build.mjs', '--android'] : ['build.mjs'], { cwd: WURZEL }, 'node build.mjs');
  fuehreAus(process.execPath, [capacitor, 'sync', 'android'], { cwd: APP }, 'Capacitor sync');
  const gradleArgumente = ['assembleRelease', 'bundleRelease', `-PtagcheckSignatur=${signaturDatei}`, '--console=plain'];
  if (chat) {
    const ordner = mkdtempSync(join(ANDROID, 'app', 'build', 'chat-'));
    vorbereiten(ordner);
    gradleArgumente.push('-PtagcheckChatOrdner=' + ordner, '--offline');
  }
  const umgebung = { ...process.env, JAVA_HOME: jdk };
  fuehreAus(WINDOWS ? 'cmd.exe' : './gradlew', WINDOWS ? ['/d', '/c', '.\\gradlew.bat', ...gradleArgumente] : gradleArgumente,
    { cwd: ANDROID, env: umgebung }, 'Gradle assembleRelease bundleRelease');

  const gebaut = join(ausgabe, 'apk', 'release', 'app-release.apk');
  if (!existsSync(gebaut) || statSync(gebaut).mtimeMs < start - 24 * 60 * 60 * 1000) abbrechen(`Keine signierte APK gefunden: ${gebaut}`);
  const meta = JSON.parse(readFileSync(join(dirname(gebaut), 'output-metadata.json'), 'utf8')).elements?.[0];
  if (meta?.versionName !== version.versionName || meta?.versionCode !== version.versionCode) {
    abbrechen('Die gebaute APK hat eine andere Version als app/version.json.');
  }

  // Signatur prüfen: nur mit eigenem Schlüssel weitergeben
  const java = join(jdk, 'bin', WINDOWS ? 'java.exe' : 'java');
  let zertifikat;
  try {
    zertifikat = execFileSync(java, ['-jar', apksigner, 'verify', '--print-certs', gebaut], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (fehler) {
    abbrechen(`Die Signatur der APK ist ungültig:\n${fehler.stderr || fehler.message}`);
  }
  if (!probe && /CN=Android Debug/i.test(zertifikat)) abbrechen('Die APK ist mit dem Debug-Schlüssel unterschrieben – so nicht weitergeben.');
  const fingerabdruck = zertifikat.match(/certificate SHA-256 digest:\s*([0-9a-f]+)/i)?.[1] ?? 'unbekannt';

  const ziel = probe ? join(dirname(signaturDatei), 'tagcheck-probe.apk') : join(zielOrdner, apkName(version.versionName));
  mkdirSync(dirname(ziel), { recursive: true });
  copyFileSync(gebaut, ziel, kandidat ? constants.COPYFILE_EXCL : 0);
  const inhalt = readFileSync(ziel);
  console.log(`\nSignierte APK: ${ziel} (${(inhalt.length / 1048576).toFixed(1)} MB)`);
  console.log(`  SHA-256 der Datei:       ${createHash('sha256').update(inhalt).digest('hex')}`);
  console.log(`  Fingerabdruck Schlüssel: ${fingerabdruck}`);

  // App Bundle für Google Play (gleicher Schlüssel, gleicher versionCode); die APK bleibt für GitHub
  const bundle = join(ausgabe, 'bundle', 'release', 'app-release.aab');
  if (!existsSync(bundle) || statSync(bundle).mtimeMs < start - 24 * 60 * 60 * 1000) abbrechen(`Kein App Bundle gefunden: ${bundle}`);
  let bundleZertifikat;
  try {
    bundleZertifikat = execFileSync(join(jdk, 'bin', WINDOWS ? 'keytool.exe' : 'keytool'), ['-printcert', '-jarfile', bundle], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (fehler) {
    abbrechen(`Die Signatur des App Bundles ist ungültig:
${fehler.stderr || fehler.message}`);
  }
  if (!probe && /CN=Android Debug/i.test(bundleZertifikat)) abbrechen('Das App Bundle ist mit dem Debug-Schlüssel unterschrieben – so nicht hochladen.');
  const bundleFinger = bundleZertifikat.match(/SHA256:\s*([0-9A-F:]+)/i)?.[1]?.replace(/:/g, '').toLowerCase();
  if (bundleFinger !== fingerabdruck.toLowerCase()) abbrechen('APK und App Bundle sind mit unterschiedlichen Schlüsseln signiert.');
  const bundleZiel = probe ? join(dirname(signaturDatei), 'tagcheck-probe.aab') : join(zielOrdner, aabName(version.versionName));
  copyFileSync(bundle, bundleZiel, kandidat ? constants.COPYFILE_EXCL : 0);
  console.log(`Signiertes App Bundle (Google Play): ${bundleZiel} (${(statSync(bundleZiel).size / 1048576).toFixed(1)} MB)`);
  console.log('  Gleicher Schlüssel und gleicher versionCode wie die APK; versionCode muss bei jedem Upload steigen.');

  if (chat) {
    console.log('Lokaler Android-Kandidat mit Chat-Beta: ' + zielOrdner);
    return;
  }
  if (kandidat) {
    for (const datei of ['tagcheck-chrome.zip', 'tagcheck-firefox.zip']) {
      copyFileSync(join(dist, 'rc-build', datei), join(zielOrdner, datei), constants.COPYFILE_EXCL);
    }
    console.log('Lokaler Release-Kandidat: ' + zielOrdner);
    return;
  }
  if (github) veroeffentliche(version, ziel);
  else if (!probe && version.versionName !== '2.0.0') console.log(`\nVeröffentlichen: node release-app.mjs --github (oder siehe docs/APP.md)`);
}

// Nur als Programm ausführen; die Tests binden einzelne Funktionen ein
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await hauptprogramm(process.argv.slice(2));
  } catch (fehler) {
    if (!(fehler instanceof Abbruch)) throw fehler;
    console.error(`\nAbgebrochen: ${fehler.message}`);
    process.exit(1);
  }
}
