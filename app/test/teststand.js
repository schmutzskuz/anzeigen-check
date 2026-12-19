// Der Build liefert die Sprachtexte unabhängig von den geladenen Webdateien.
// Capacitor lädt diese Funktion aus der APK, die HTML-Seite zusätzlich als Rückfall.
function teststand(texte) {
  function bereit() {
    const chat = document.getElementById('ansicht-chat');
    if (!chat || chat.dataset.standPruefung) return;
    chat.dataset.standPruefung = 'ja';
    const code = wert => /^[1-9]\d{0,9}$/.test(String(wert)) ? String(wert) : null;
    let app = null;
    function anzeigen() {
      if (chat.hidden) return;
      const diagnose = chat.querySelector('#ocr-diagnose');
      const kopf = diagnose?.querySelector('summary');
      let ziel = kopf || chat.querySelector('#teststand');
      if (!ziel) {
        ziel = document.createElement('p');
        ziel.id = 'teststand';
        chat.prepend(ziel);
      }
      const t = texte[document.documentElement.lang] || texte.en;
      const html = code(document.documentElement.dataset.testWeb);
      const web = code(globalThis.AnzeigenCheck?.testWeb);
      const bilder = code(globalThis.AnzeigenCheck?.chatbilder?.stand);
      const aktiv = !!kopf && diagnose.dataset.aktiv === 'ja';
      const staende = [app, html, web, bilder];
      const verschieden = new Set(staende.filter(Boolean)).size > 1;
      const fehler = verschieden ? t.testStandAbweichung : staende.includes(null) ? t.testStandUnbekannt : '';
      const titel = document.createElement('strong');
      titel.textContent = 'App ' + (app || '?') + ' · Web ' + (web || '?');
      const status = document.createElement('span');
      status.className = aktiv ? 'stand-text' : 'stand-fehler';
      status.textContent = aktiv ? t.testStandAktiv : t.testStandInaktiv;
      // Alte Seiten kennen die neuen Blockstile noch nicht.
      ziel.replaceChildren(titel, ' ', status);
      if (fehler) {
        const warnung = document.createElement('span');
        warnung.className = 'stand-fehler';
        warnung.textContent = fehler + ' · HTML ' + (html || '?') + ' · Chat ' + (bilder || '?');
        ziel.append(' ', warnung);
      }
    }
    const beobachter = new MutationObserver(anzeigen);
    beobachter.observe(chat, { attributes:true, attributeFilter:['hidden'] });
    beobachter.observe(document.documentElement, { attributes:true, attributeFilter:['lang'] });
    anzeigen();
    // Das App-Plugin liest die installierte Paketversion über den PackageManager.
    // Bei einem Fehler darf keine Build-Konstante als Android-Version einspringen.
    const cap = globalThis.capacitorExports;
    const plugin = cap?.Capacitor?.Plugins?.App || cap?.registerPlugin('App');
    plugin?.getInfo().then(info => {
      app = code(info?.build);
      anzeigen();
    }).catch(() => {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bereit, { once:true });
  else bereit();
}
