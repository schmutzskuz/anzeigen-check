// Nur in der abgeschotteten Nachbildung. Keine HTTP-Wiederholung oder Weiterleitung.
'use strict';
const H = require('../../hilfe.cjs');
const fs = require('node:fs');
const assert = require('node:assert/strict');
assert.equal(H.WURZEL, '/var/lib/tclab');
assert.ok(fs.existsSync('/run/tclab/isolation'));
const seite = process.argv[2];
assert.ok(['a','b'].includes(seite));
const schluessel = fs.readFileSync('/run/tclab/privat/verwaltung','utf8').trim();
const origins = ['android-app://info.tagcheck.app','chrome-extension://aaaabbbbccccddddeeeeffffgggghhhh',
  'moz-extension://probe','chrome-extension://aaaabbbbccccddddeeeeffffgggghhhh'];
const basisDaten = { platform: 'kleinanzeigen', adId: '880000', sellerHash: 'a'.repeat(64) };
const foto = 'fedcba9876543210';
const anzeige = { ...basisDaten, titleHash: foto, titleWords: [foto], descHash: foto, priceCents: 35700,
  category: '279', plz2: null, imageHashes: [foto], share: true };
const meldung = { platform: 'kleinanzeigen', adId: '810000', version: '2.0.0', client: 'chrome',
  verdict: 'passt', score: 90, reasons: [], comment: 'Labor', snapshot: {
    anzeige: { titel: 'Testkonsole', preisCent: 35700, preisTyp: 'festpreis', preisVorherCent: null,
      eingestellt: '2026-01-01', kategorie: ['Test'], kategorieId: '279', beschreibung: 'Labor',
      bilderAnzahl: 1, fotoHashes: [foto], produktbild: null, abzeichen: [], versandMoeglich: true,
      nurAbholung: false, sicherBezahlen: true },
    konto: { aktivSeit: '2020-01-01', gewerblich: false, impressum: false, anzeigenOnline: 3,
      bewertungen: 12, allgemeinerName: false }, preis: null } };

const routen = new Set();
async function api(aktion, daten, nr = 1) {
  const headers = {};
  if (['ideen','meldungen','meldungStatus','testerListe','testerLoeschen'].includes(aktion)) {
    headers['X-TagCheck-Schluessel'] = schluessel;
  } else if (aktion !== 'health') headers.Origin = origins[nr];
  const formular = aktion === 'testerAnmeldung';
  if (formular) headers.Origin = 'https://tagcheck.info';
  if (daten) headers['Content-Type'] = formular ? 'application/x-www-form-urlencoded' : 'application/json';
  const r = await fetch('http://127.0.0.1:19025/api.php?action=' + aktion, {
    headers, method: daten ? 'POST' : 'GET', redirect: 'manual', signal: AbortSignal.timeout(6000),
    body: daten ? (formular ? new URLSearchParams(daten) : JSON.stringify(daten)) : undefined
  });
  routen.add(aktion);
  if (formular) return assert.ok(r.status === 303 && r.headers.get('location')?.endsWith('#tester-danke'));
  if (r.status !== 200) {
    const body = await r.json().catch(() => null);
    const gruppe = ['Datenbank nicht erreichbar','Datenbankfehler','config.php','Herkunft',
      'Zu viele','Schlüssel','Unbekannte Aktion'].find(x => body?.error?.startsWith(x));
    console.error('M225 HTTP',r.status,aktion,gruppe || 'sonstige');
    assert.fail();
  }
  const j = await r.json();
  assert.ok(j.ok && (aktion === 'health' ? j.version === '1.12.0' : !!j.data));
  return j.data;
}

async function probe() {
  await api('health');
  for (const [nr,client] of ['android','chrome','firefox','chrome'].entries()) {
    const a = await api('check', {...anzeige, priceCents: seite === 'a' ? 35700 : 41800}, nr);
    assert.ok(Array.isArray(a.imageMatches) && Array.isArray(a.textMatches) && 'priceMedian' in a);
    const f = await api('feedback',{...meldung, client, version:nr ? '2.0.1' : '2.0.0',
      adId:String(810000+nr),comment:'Labor ' + seite}, nr);
    assert.ok(f.gespeichert);
  }
  const bilder = await api('checkImages',{...basisDaten,adId:'899999',sellerHash:'c'.repeat(64),imageHashes:[foto]});
  assert.ok(bilder.imageMatches.some(x => x.adId === '880000'));
  assert.ok(Array.isArray((await api('sentences',{platform:'kleinanzeigen', adId:'880000',
    sellerKey:'b'.repeat(64), sentences:[foto], share:true})).sentenceMatches));
  assert.ok('market' in await api('market',{platform:'kleinanzeigen',queryHash:foto,median:13000,count:8,share:true}));
  assert.ok((await api('idee',{kategorie:'idee',nachricht:'Vorschlag ' + seite})).gespeichert);
  assert.equal((await api('ideen')).ideen.length, seite === 'a' ? 1 : 2);
  const eintraege = (await api('meldungen')).meldungen;
  assert.equal(eintraege.length,4);
  const ids = [Number(eintraege[0].id)];
  assert.deepEqual((await api('meldungStatus',{ids,status:'erledigt',notiz:'Labor'})).geaendert,ids);
  await api('testerAnmeldung',{email:'labor@example.invalid',einwilligung:'1',sprache:'de'});
  const liste = (await api('testerListe')).tester;
  assert.equal(liste.length,1);
  assert.equal((await api('testerLoeschen',{ids:[Number(liste[0].id)]})).geloescht,1);
  assert.equal(routen.size,13);
  console.log(seite,'13 Routen über nginx und PHP-FPM, vier Clientprofile');
}
probe().catch(e => { console.error('Schnittstellentest',seite,[...routen].at(-1),e.code || e.name); process.exitCode = 1; });
