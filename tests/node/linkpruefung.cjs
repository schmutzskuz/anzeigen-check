// Link-Prüfung gegen Chat-Phishing (core/linkpruefung.js, App 1.6.0): reine Logik ohne Netzabruf.
const HILFE = require('../hilfe.cjs');
const fs = require('fs');
const vm = require('vm');
const ctx = { URL };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(`${HILFE.WURZEL}/core/linkpruefung.js`, 'utf8'), ctx);
const L = ctx.AnzeigenCheck.linkpruefung;

let n = 0;
let bad = 0;
const pruefe = (name, ist, soll) => { n++; const ok = JSON.stringify(ist) === JSON.stringify(soll); if (!ok) bad++; console.log(ok ? 'ok    ' : 'FEHLER', name, ok ? '' : `${JSON.stringify(ist)} soll ${JSON.stringify(soll)}`); };
const stufe = (text) => L.pruefe(text).adressen.map((a) => a.stufe);
const grund = (text) => L.pruefe(text).adressen.map((a) => a.grund);

/* ---------- Echte Kleinanzeigen-Adressen ---------- */
pruefe('www.kleinanzeigen.de mit Anzeige', stufe('https://www.kleinanzeigen.de/s-anzeige/ps5/3590661988-279-1234'), ['echt']);
pruefe('kleinanzeigen.de ohne www', stufe('https://kleinanzeigen.de/'), ['echt']);
pruefe('m.kleinanzeigen.de', stufe('https://m.kleinanzeigen.de/s-anzeige/123'), ['echt']);
pruefe('themen.kleinanzeigen.de', stufe('Infos: https://themen.kleinanzeigen.de/hilfe/sicherheit/'), ['echt']);
pruefe('alte Adresse ebay-kleinanzeigen.de', stufe('https://www.ebay-kleinanzeigen.de/s-anzeige/123'), ['echt']);
pruefe('ohne https://', stufe('schau mal www.kleinanzeigen.de/s-anzeige/123'), ['echt']);
pruefe('Großschreibung', stufe('HTTPS://WWW.KLEINANZEIGEN.DE/'), ['echt']);
pruefe('Punkt am Satzende', L.pruefe('Hier: https://www.kleinanzeigen.de/s-anzeige/123.').adressen[0].adresse, 'https://www.kleinanzeigen.de/s-anzeige/123');

/* ---------- Nachgemachte Adressen ---------- */
pruefe('kleinanzeigen.de als Subdomain einer fremden Seite', stufe('https://kleinanzeigen.de.zahlung-xy.com/bestaetigen'), ['falsch']);
pruefe('kleinanzeigen-sicher.de', stufe('kleinanzeigen-sicher.de/zahlung'), ['falsch']);
pruefe('klein-anzeigen.info', stufe('http://klein-anzeigen.info/login'), ['falsch']);
pruefe('kleinanzeige-zahlung.com (Einzahl)', stufe('https://kleinanzeige-zahlung.com/'), ['falsch']);
pruefe('sicher-bezahlen-kleinanzeige.online', stufe('https://sicher-bezahlen-kleinanzeige.online/pay'), ['falsch']);
pruefe('sicherbezahlen.shop', stufe('https://sicherbezahlen.shop/'), ['falsch']);
pruefe('ebay-zahlung.net', stufe('https://ebay-zahlung.net'), ['falsch']);
pruefe('paypal-sicher.com', stufe('https://paypal-sicher.com/login'), ['falsch']);
pruefe('dhl-paket-zustellung.info', stufe('https://dhl-paket-zustellung.info/track'), ['falsch']);
pruefe('hermes-versand.top', stufe('hermes-versand.top'), ['falsch']);
pruefe('Markenwort wird genannt', L.pruefe('https://kleinanzeigen-sicher.de').adressen[0].marke, 'kleinanzeige');
pruefe('Tippfehler kleinanzeign.de', grund('https://kleinanzeign.de/zahlung'), ['tippfehler']);
pruefe('Tippfehler kleinanzeiqen.de', grund('https://www.kleinanzeiqen.de/'), ['tippfehler']);
pruefe('kleinanzeigem.de (enthält das Markenwort)', stufe('https://www.kleinanzeigem.de/'), ['falsch']);
pruefe('Tippfehler k1einanzeigen.com', grund('https://k1einanzeigen.com/'), ['tippfehler']);
pruefe('Tippfehler kleinanzigen-de.com', grund('https://kleinanzigen-de.com/'), ['tippfehler']);
pruefe('Punycode xn--', grund('https://xn--kleinanzeigen-abc.de/'), ['punycode']);
pruefe('Kyrillisches i sieht echt aus', grund('https://www.kleinanzeіgen.de/zahlung'), ['punycode']);
pruefe('@-Trick vor dem Host', grund('https://kleinanzeigen.de@zahlung-bestaetigen.example/'), ['at']);
pruefe('@-Trick: Host ist die fremde Seite', L.pruefe('https://www.kleinanzeigen.de@betrug.example/x').adressen[0].host, 'betrug.example');
pruefe('Host im Text ohne Tarnung', L.pruefe('https://www.kleinanzeigen.de@betrug.example/x').adressen[0].hostImText, 'betrug.example');

/* ---------- PayPal ---------- */
pruefe('paypal.com ist echt', stufe('https://www.paypal.com/de/home'), ['paypal']);
pruefe('paypal.de ist echt', stufe('https://paypal.de'), ['paypal']);

/* ---------- Kurzlinks und IP ---------- */
pruefe('bit.ly', stufe('Zahlung erhalten: https://bit.ly/3xYzAb'), ['kurz']);
pruefe('t.ly und tinyurl', stufe('t.ly/abc tinyurl.com/xyz'), ['kurz', 'kurz']);
pruefe('is.gd, cutt.ly, rb.gy, shorturl.at', stufe('https://is.gd/a https://cutt.ly/b https://rb.gy/c https://shorturl.at/d'), ['kurz', 'kurz', 'kurz', 'kurz']);
pruefe('reine IP-Adresse', grund('http://185.12.34.56/kleinanzeigen/login'), ['ip']);

/* ---------- Andere Seiten ---------- */
pruefe('fremde Seite', stufe('https://www.example.org/seite'), ['fremd']);
pruefe('google.de', stufe('www.google.de'), ['fremd']);

/* ---------- Text mit mehreren Links, keine Links ---------- */
const nachricht = 'Hallo, Zahlung erhalten! Bitte hier bestätigen: kleinanzeigen-zahlung.de/confirm?id=88 '
  + 'oder über https://www.kleinanzeigen.de/s-anzeige/123. Mail: max@web.de';
pruefe('Nachricht mit zwei Links (E-Mail zählt nicht)', stufe(nachricht), ['falsch', 'echt']);
pruefe('schlimmste Stufe einer Nachricht', L.pruefe(nachricht).schlimmste, 'falsch');
pruefe('kein Link im Text', L.pruefe('Hallo, ist der Artikel noch da? Preis 3.50 Euro, z.B. morgen.'), { adressen: [], schlimmste: null });
pruefe('gleicher Link zweimal nur einmal', stufe('https://bit.ly/x https://bit.ly/x'), ['kurz']);
pruefe('Klammern um den Link', L.pruefe('(siehe https://kleinanzeigen-sicher.de/a)').adressen[0].adresse, 'https://kleinanzeigen-sicher.de/a');

/* ---------- Levenshtein ---------- */
pruefe('Abstand', [L.abstand('kleinanzeigen', 'kleinanzeigen'), L.abstand('kleinanzeign', 'kleinanzeigen'), L.abstand('kitten', 'sitting')], [0, 1, 3]);

/* ---------- Kein Netz: das Modul kennt weder fetch noch XMLHttpRequest ---------- */
const quelle = fs.readFileSync(`${HILFE.WURZEL}/core/linkpruefung.js`, 'utf8');
pruefe('kein Netzabruf im Modul', /fetch\(|XMLHttpRequest|sendBeacon|holen\(/.test(quelle), false);

console.log(`\n${n - bad} / ${n} bestanden`);
process.exit(bad ? 1 : 0);
