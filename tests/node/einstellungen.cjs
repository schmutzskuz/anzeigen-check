const HILFE = require('../hilfe.cjs');
// Standard-Server der Entwicklerfassung und Umstellung der früheren Standardadresse (1.0.4)
const fs = require('fs'); const vm = require('vm');
let n = 0, bad = 0; const ok = (name, c, info) => { n++; if (!c) bad++; console.log(c ? 'ok    ' : 'FEHLER', name, c ? '' : JSON.stringify(info)); };
(async () => {
  for (const [name, gespeichert, erwartet] of [
    ['nichts gespeichert', {}, 'https://api.tagcheck.info'],
    ['alte Standardadresse', { backendUrl: 'https://check.qrwa.de' }, 'https://api.tagcheck.info'],
    ['alte mit /api.php', { backendUrl: 'https://check.qrwa.de/api.php' }, 'https://api.tagcheck.info'],
    ['eigene Adresse bleibt', { backendUrl: 'https://test.example.de' }, 'https://test.example.de'],
    ['leer = aus bleibt', { backendUrl: '' }, ''],
  ]) {
    const ctx = { URL, chrome: { storage: { local: { get: async () => gespeichert } } } }; vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(`${HILFE.WURZEL}/extension/src/einstellungen.js`, 'utf8'), ctx);
    const w = await ctx.AnzeigenCheck.einstellungen.lade();
    ok(name, w.backendUrl === erwartet, w.backendUrl);
  }
  console.log(`${n - bad} / ${n} bestanden`);
  process.exitCode = bad ? 1 : 0;
})();
