// Google Play 2.0.0. Aus dem freigegebenen Android-Bundle lesen, nie neu bauen.
// Aufruf im Projekt mit node tools/google-play-2.cjs unter Windows.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { WURZEL } = require('../tests/hilfe.cjs');
const zeichne = require('./grafik-browser.cjs');
const basis = path.resolve(WURZEL, 'dist/google-play-2.0.0');
const aab = path.resolve(WURZEL, 'dist/rc-2.0.0-android-chat/tagcheck-2.0.0.aab');
const hash = daten => createHash('sha256').update(daten).digest('hex');
const finger = 'df1466a96adc314ca9ed373b87618fa513792029a141278830988b97732b51f0';
const lese = name => fs.readFileSync(path.join(WURZEL, name));
const pause = ms => new Promise(ok => setTimeout(ok, ms));
const url = (bild, typ = 'png') => 'data:image/' + typ + ';base64,' + bild.toString('base64');
const bilder = new Map();

function webdateien() {
  assert.equal(hash(fs.readFileSync(aab)), finger);
  const daten = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `
    $ErrorActionPreference='Stop'
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $z=[IO.Compression.ZipFile]::OpenRead($env:BUNDLE)
    try {
      foreach($e in $z.Entries) {
        if ($e.FullName -notlike 'base/assets/public/*') {continue}
        $s=$e.Open()
        $m=[IO.MemoryStream]::new()
        try {
          $s.CopyTo($m)
          [Console]::WriteLine($e.FullName.Substring(19)+' '+[Convert]::ToBase64String($m.ToArray()))
        } finally {$m.Dispose();$s.Dispose()}
      }
    } finally {$z.Dispose()}
  `], { windowsHide:true, env:{ ...process.env, BUNDLE:aab }, maxBuffer:32*1024*1024, encoding:'utf8' });
  const dateien = new Map(daten.trim().split(/\r?\n/).map(zeile => {
    const [name, inhalt] = zeile.split(' ');
    return ['/' + name, Buffer.from(inhalt,'base64')];
  }));
  assert(dateien.get('/icons/icon.svg').equals(lese('extension/icons/icon.svg')));
  return dateien;
}

// Nur Transport und native Schnittstellen ersetzen. Der Parser, die Bewertungen,
// der Verlauf, alle Texte und die gesamte Darstellung kommen aus dem AAB.
function bruecke() {
  const leer = async () => ({});
  const plugins = {
    App:{ getInfo:async () => ({version:'2.0.0',build:'14'}), addListener:leer },
    TagCheck:{ installer:async () => ({paket:'com.android.vending'}), geteilterText:leer,
      addListener:(_,fn) => { window.teile = fn; } },
    ChatBilder:{ bereit:async () => ({anzahl:0}), addListener:leer, entfernen:leer, verwerfen:leer },
  };
  let cap;
  Object.defineProperty(window,'capacitorExports',{ get:() => cap, set:wert => {
    cap = wert;
    cap.registerPlugin = name => plugins[name];
    cap.CapacitorHttp = { request:async ({url}) => {
      const daten = { imageMatches:[], textMatches:[], priceMedian:null, priceCount:0,
        variantPrices:[], sentenceMatches:[], market:null };
      const data = url.includes('/api.php?') ? {ok:true,data:daten} : window.muster;
      return {url,status:200,headers:{},data};
    } };
  } });
}

const szenen = [
  ['Schreibtisch aus Eiche','Oak desk',90,'Nur Abholung. Barzahlung vor Ort.'],
  ['Kopfhörer mit Etui','Headphones with case',145,'Versand möglich. Zahlung per PayPal Freunde.'],
  ['Kamera mit Objektiv','Camera with lens',490,'Nur Versand. Keine Abholung. Nur Vorkasse per Überweisung. Zahlung per PayPal Freunde und Familie. Kein Käuferschutz.'],
];

async function app(werte, sende, port, sprache, breite, pixel, ordner) {
  const de = sprache === 'de';
  const aktion = s => werte(s + ';true');
  const klick = ziel => aktion("document.querySelector('" + ziel + "').click()");
  const warte = async s => {
    for(let i=0;i<100;i++) {
      if(await werte(s).catch(() => false)) return;
      await pause(80);
    }
    throw Error(s + ' ' + await werte('document.body.innerText.slice(0,400)'));
  };
  await sende('Emulation.setDeviceMetricsOverride', {width:breite,height:breite*16/9,deviceScaleFactor:pixel/breite,mobile:true});
  await sende('Emulation.setLocaleOverride',{locale:de?'de_DE':'en_US'});
  const ziel = 'http://127.0.0.1:' + port + '/index.html';
  await sende('Storage.clearDataForOrigin',{origin:new URL(ziel).origin,storageTypes:'indexeddb'});
  await sende('Page.navigate',{url:ziel});
  await warte('!!window.teile');
  await werte(`AnzeigenCheck.speicher.set({sprache:'${sprache}',darstellung:'hell',teilen:false,autoSuche:false,
    einfuehrungGesehen:true,neuGesehen:'2.0.0',verlaufAktiv:true})`);
  await aktion('window.teile=null');
  await sende('Page.reload');
  await warte('!!window.teile && !document.querySelector("main").inert');
  const thema = dunkel => aktion(`document.querySelector('#darstellung').value='${dunkel?'dunkel':'hell'}';
    document.querySelector('#darstellung').dispatchEvent(new Event('change'))`);
  const foto = async name => {
    await pause(400);
    const inhalt = await werte('document.body.innerText');
    assert(!/TagCheck Test|Diagnose|In development|In Arbeit/.test(inhalt));
    assert(await werte(`document.documentElement.scrollWidth <= innerWidth &&
      !document.querySelector('.kopf-zeile').innerText.includes('Beta') &&
      !document.querySelector('#teststand,#ocr-diagnose') &&
      document.querySelector('.logo').naturalWidth>0`));
    const daten = await sende('Page.captureScreenshot',{format:'png'});
    bild(sprache+'/'+ordner+'/'+name+'.png', Buffer.from(daten.data,'base64'),pixel,pixel*16/9);
  };
  assert.equal(await werte('document.querySelector("#zu-chat:enabled strong").innerText'),de?'Chat prüfen · Beta':'Check chat · Beta');
  await foto('01-start');
  for(const [i,szene] of szenen.entries()) {
    const html = `<div id="viewad-ad-id-box">900000000${i}</div><h1 id="viewad-title">${szene[de?0:1]}</h1><p id="viewad-price">${szene[2]} €</p>
      <p id="viewad-description-text">${szene[3]}</p><div id="viewad-profile-box">Privater Nutzer · Aktiv seit 01.04.2024
      <div id="viewad-contact"><a href="?userId=9999999">Musterkonto</a></div></div>`;
    await aktion(`window.muster=${JSON.stringify(html)};
      window.teile({text:'https://www.kleinanzeigen.de/s-anzeige/beispiel/900000000${i}-245-1234?utm_source=beispiel'})`);
    await warte(`!!document.querySelector('#anzeige-teilen button') && document.body.innerText.includes(${JSON.stringify(szene[de?0:1])})`);
    await pause(2100);
    if(i===2) {
      await warte('!!document.querySelector(".ac-abgleich-fertig")');
      await foto('02-anzeige');
      if(ordner==='phone') {
        await thema(true);
        await aktion(`window.scrollBy(0,document.querySelector('.ac-gruende li:nth-last-child(2)').getBoundingClientRect().top
          - document.querySelector('.kopfleiste').getBoundingClientRect().bottom - 4)`);
        await foto('03-empfehlungen');
      }
    }
    await klick('#zurueck');
  }
  await thema(true);
  await klick('#zu-chat');
  await warte("document.querySelector('.ocr-titel')?.innerText.includes('Beta')");
  const chat = de?'Ich schicke dir einen Link. Gib dort deine Kartendaten ein, um das Geld zu erhalten.':'I’ll send you a link. Enter your card details there to receive the money.';
  await aktion(`document.querySelector('#chat-text').value=${JSON.stringify(chat)}; document.activeElement.blur()`);
  await foto('04-chat-beta');
  await klick('#zurueck');
  await thema(false);
  await klick('#zu-verlauf');
  await warte('document.querySelectorAll("#verlauf-liste li").length===3');
  await foto('05-verlauf');
  await klick('#zurueck');
  if(ordner==='phone') {
    await thema(true);
    await klick('#ideen summary');
    const idee = de?'Könnt ihr einen Filter für den Anzeigenverlauf ergänzen?':'Could you add a filter to the listing history?';
    await aktion(`document.querySelector('#ideen-text').value=${JSON.stringify(idee)};
      document.querySelector('#ideen').scrollIntoView()`);
    await pause(250);
    await aktion(`window.scrollBy(0,document.querySelector('#zu-link').getBoundingClientRect().top
      - document.querySelector('.kopfleiste').getBoundingClientRect().bottom - 5)`);
    await foto('06-feedback');
  }
}

function bild(name, daten, b, h, icon=false) {
  assert.equal(daten.readUInt32BE(0),0x89504e47);
  assert.deepEqual([daten.readUInt32BE(16),daten.readUInt32BE(20),daten[24],daten[25]],[b,h,8,icon?6:2],name);
  assert(daten.length <= (icon?1:8)*1024*1024 && !daten.includes(Buffer.from('tRNS')));
  bilder.set(name,daten);
}

async function tafel(werte,sende,b,h,inhalt) {
  await sende('Emulation.setDeviceMetricsOverride',{width:b,height:h,deviceScaleFactor:1,mobile:false});
  await sende('Page.navigate',{url:'about:blank'});
  await pause(120);
  await werte(`(async () => {
    document.open();
    document.write(${JSON.stringify('<!doctype html><meta charset="utf-8"><style>body{margin:0;font-family:Segoe UI,Arial,sans-serif;overflow:hidden}</style>'+inhalt)});
    document.close();
    await Promise.all([...document.images].map(i=>i.decode()));
    await document.fonts.ready;
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
  })()`);
  return Buffer.from((await sende('Page.captureScreenshot',{format:'png'})).data,'base64');
}

async function banner(werte,sende,sprache) {
  const logo=url(lese('docs/design/tagcheck-horizontal.svg'),'svg+xml');
  const start=url(bilder.get(sprache+'/phone/01-start.png'));
  const de=sprache==='de';
  const html=`<style>
    body{height:100vh;background:linear-gradient(112deg,#fff 5%,#f2fbf6 56%,#c9efda 100%);color:#112922}
    main{position:absolute;top:125px;left:81px}
    h1{font-size:44px;line-height:1.13;font-weight:650;letter-spacing:-1.6px;margin:26px 0}
    section{position:absolute;width:292px;left:628px;top:57px;transform:rotate(7deg);
      border:9px solid #142924;border-radius:38px;overflow:hidden;box-shadow:0 24px 44px #002f2345}
    section img{display:block;width:100%}
    aside{position:absolute;width:680px;height:680px;border-radius:50%;background:#0d6547;top:110px;left:536px;
      box-shadow:0 0 0 30px #50ba0015,0 0 0 60px #50ba000c}
  </style><aside></aside><main><img width="388" src="${logo}"><h1>${de?'Warnsignale beim<br>Onlinekauf erkennen':'Spot warning signs<br>when shopping online'}</h1></main>
  <section><img src="${start}"></section>`;
  bild(sprache+'/feature.png',await tafel(werte,sende,1024,500,html),1024,500);
}

async function uebersicht(werte,sende) {
  const bildTag = name => '<img src="'+url(bilder.get(name))+'">';
  let html=`<style>
    body{background:#e8efeb;color:#133a30;padding:32px}
    header,div{display:flex;align-items:center;justify-content:space-between}
    img{display:block;border-radius:9px;box-shadow:0 3px 8px #082a2017}
    header img{height:220px} h2{margin:22px 0 10px;font-size:21px}
    div img{width:218px}
    article{font-size:20px;line-height:1.5} b{font-size:27px}
    .tablet img{width:159px}
  </style><header>${bildTag('icon-512.png')}<article><b>TagCheck</b><br>Android 2.0.0<br>Google Play<br>DE / EN</article>
    ${bildTag('de/feature.png')}${bildTag('en/feature.png')}</header>`;
  for(const sprache of ['de','en']) {
    html+='<h2>'+ (sprache==='de'?'Deutsch':'English')+' · Smartphone</h2><div>';
    for(const name of bilder.keys()) if(name.startsWith(sprache+'/phone/')) html+=bildTag(name);
    html+='</div>';
  }
  for(const ordner of ['tablet-7','tablet-10']) {
    html+='<h2>'+ordner.slice(7)+' Zoll · Deutsch und Englisch</h2><div class="tablet">';
    for(const name of bilder.keys()) if(name.includes('/'+ordner+'/')) html+=bildTag(name);
    html+='</div>';
  }
  bild('uebersicht.png',await tafel(werte,sende,1440,1864,html),1440,1864);
}

async function baue() {
  const web=webdateien();
  bild('icon-512.png',lese('docs/playstore/icon-512.png'),512,512,true);
  const typen={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
  const server=require('node:http').createServer((req,res)=>{
    const pfad=req.url.split('?')[0];
    const quelle=web.get(pfad);
    if(!quelle) {res.writeHead(404);res.end();return;}
    res.writeHead(200,{'Content-Type':(typen[path.extname(pfad)]||'application/octet-stream')+'; charset=utf-8'});
    res.end(quelle);
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  try {
    await zeichne(async (werte,sende)=>{
      await sende('Page.enable');
      await sende('Page.addScriptToEvaluateOnNewDocument',{source:'('+bruecke.toString()+')()'});
      for(const sprache of ['de','en']) {
        for(const [breite,pixel,ordner] of [[459,1080,'phone'],[630,1440,'tablet-7'],[810,1800,'tablet-10']]) {
          console.log(sprache,ordner);
          await app(werte,sende,server.address().port,sprache,breite,pixel,ordner);
          await sende('Page.navigate',{url:'about:blank'});
          await pause(150);
        }
        await banner(werte,sende,sprache);
      }
      await uebersicht(werte,sende);
    }, true);
  } finally {server.close();}
  assert.equal(hash(fs.readFileSync(aab)),finger);
  assert.equal(bilder.size,32);
  for(const [name,daten] of bilder) {
    const ziel=path.join(basis,name);
    fs.mkdirSync(path.dirname(ziel),{recursive:true});
    fs.writeFileSync(ziel,daten);
  }
}
// Die vorhandenen Grafiken lassen sich nach einer Textkorrektur mit --nur-texte
// erneut validieren. Dabei bleiben auch die Zeitangaben im Verlauf unverändert.
function paket() {
  assert.equal(hash(fs.readFileSync(aab)),finger);
  bilder.clear();
  const pruefe = (name,b,h,icon=false) => bild(name,fs.readFileSync(path.join(basis,name)),b,h,icon);
  pruefe('icon-512.png',512,512,true);
  pruefe('uebersicht.png',1440,1864);
  const anleitung = [
    '# TagCheck 2.0.0 · Upload in die Play Console',
    '',
    '1. Im bestehenden Eintrag info.tagcheck.app den Haupt-Store-Eintrag aufrufen. Deutsch und Englisch (USA) auswählen bzw. ergänzen. Die Inhalte der vier Textdateien pro Sprache kopieren. Die Versionshinweise gehören in den Release-Entwurf.',
    '2. Das gemeinsame Symbol einsetzen. Für jede Sprache die passende Feature Graphic und die sechs Smartphone-Dateien in Nummernfolge wählen. Optional vier Bilder pro Tabletgröße in der jeweiligen Gruppe ergänzen. Die Gesamtübersicht dient nur der Kontrolle.',
    '3. Bei den App-Inhalten die Datensicherheit und die öffentliche Datenschutzseite mit FREIGABE.md abgleichen. Kontakt info@tagcheck.info, Website https://tagcheck.info, Kategorie Tools.',
    '4. Erst mit Upload-Freigabe den vorgesehenen Track und einen Entwurf für 2.0.0 öffnen. Ausschließlich das unten angegebene AAB auswählen. Paket, Version, freien Code 14, Upload-Zertifikat und unterstützte Geräte im Bundle Explorer abgleichen. Beide Sprachblöcke aus versionshinweise.txt zusammen einfügen. Bei abweichenden Sprachcodes die in der Konsole angelegten Sprachfelder einzeln verwenden.',
    '5. Vorschau, Warnungen und Vorabtestbericht prüfen. Als Entwurf belassen. Keine Übermittlung zur Prüfung und kein Rollout ohne gesonderte Freigabe.',
    '',
    '## Android App Bundle · 19.032.976 Byte',
    '', '    '+aab,'','SHA-256 '+finger,'',
    '## Grafiken',
    '',
    'PNG mit 8 Bit pro Kanal. Das Symbol verwendet RGBA, die übrigen Dateien RGB ohne Transparenz. Alle Gerätebilder sind im Hochformat 9∶16. Das Manifest enthält keine spezielle TV-, Wear-, Auto- oder XR-Zielplattform. Google nennt die zusätzlichen Tablet-Gruppen als Option. Gerätefilter und eventuelle Sonderprogramme sind in der Konsole zu bestätigen.',
    '',
  ];
  for(const sprache of ['de','en']) {
    pruefe(sprache+'/feature.png',1024,500);
    for(const [ordner,b] of [['phone',1080],['tablet-7',1440],['tablet-10',1800]]) {
      const liste=['01-start','02-anzeige','03-empfehlungen','04-chat-beta','05-verlauf','06-feedback'];
      for(const datei of liste) {
        if(ordner!=='phone' && /^(03|06)/.test(datei)) continue;
        pruefe(sprache+'/'+ordner+'/'+datei+'.png',b,b*16/9);
      }
    }
  }
  const ziel = name => path.join(basis,name);
  const schreiben = (name,text) => fs.writeFileSync(ziel(name),text,'utf8');
  for(const [name,daten] of bilder) {
    if(name==='uebersicht.png') continue;
    anleitung.push('    '+ziel(name)+'    '+daten.readUInt32BE(16)+' × '+daten.readUInt32BE(20)+'    '+daten.length+' Byte');
  }
  const quelle=lese('docs/GOOGLE-PLAY-2.0.md').toString('utf8').replace(/\r/g,'');
  const texte=[...quelle.matchAll(/^```text\n([^`]+)\n```$/gm)].map(m=>m[1].trim());
  assert.equal(texte.length,8);
  anleitung.push('','## Felder zum Kopieren · Zeichen einschließlich Leerzeichen','');
  for(const [i,text] of texte.entries()) {
    const name=(i<4?'de/':'en/')+['name','kurz','beschreibung','versionshinweise'][i%4]+'.txt';
    const max=[30,80,4000,500][i%4];
    assert(text.length>0 && [...text].length<=max);
    if(i%4>=2) assert(/beta/i.test(text) && /screenshot/i.test(text));
    schreiben(name,text);
    anleitung.push('    '+ziel(name)+'    '+[...text].length+'/'+max);
  }
  schreiben('versionshinweise.txt','<de-DE>\n'+texte[3]+'\n</de-DE>\n\n<en-US>\n'+texte[7]+'\n</en-US>');
  const abschnitt='## Freigabe und Datenschutz';
  assert(quelle.includes(abschnitt));
  schreiben('FREIGABE.md',quelle.slice(quelle.indexOf(abschnitt)+1));
  anleitung.push('','## Beide Sprachblöcke für den Release-Entwurf','','    '+ziel('versionshinweise.txt'),
    '','## Lokale Kontrolle · nicht hochladen','','    '+ziel('uebersicht.png'),'    '+ziel('FREIGABE.md'));
  schreiben('UPLOAD.md',anleitung.join('\n')+'\n');
  console.log('31 Upload-Grafiken, Übersicht, 8 Textfelder, Sprachblöcke und Anleitungen geprüft.');
}

async function start() {
  if(!process.argv.includes('--nur-texte')) await baue();
  paket();
}
start().catch(fehler=>{console.error(fehler);process.exitCode=1;});
