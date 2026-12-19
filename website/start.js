(() => {
  // Berliner Kalendertage zählen, auch über die Zeitumstellung hinweg.
  const standard = document.querySelector('[data-standard]');
  const start = document.querySelector('[data-release-start]');
  const kalender = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit',
  });
  function vorstellung() {
    const datum = start.dataset.releaseStart;
    const tage = (Date.parse(kalender.format(Date.now())) - Date.parse(datum)) / 86400000;
    const aktiv = tage >= 0 && tage < 28;
    standard.hidden = aktiv;
    for (const teil of document.querySelectorAll('[data-aktion]')) teil.hidden = !aktiv;
  }
  vorstellung();
  window.addEventListener('pageshow', vorstellung);
  document.addEventListener('visibilitychange', vorstellung);
  if (start.dataset.releaseStart) setInterval(vorstellung, 60000);

  // Nach dem Sprung darf das ausgeklappte Menü die oberen Downloads nicht überdecken.
  const menue = document.querySelector('.menue-klapp');
  menue.addEventListener('click', ereignis => {
    if (ereignis.target.closest('a[href^="#"]')) menue.open = false;
  });
  const oben = document.querySelector('button.nach-oben');
  const bewegung = matchMedia('(prefers-reduced-motion: reduce)');

  function sichtbarkeit() {
    const aus = window.scrollY < 480;
    if (oben.disabled !== aus) oben.disabled = aus;
  }

  window.addEventListener('scroll', sichtbarkeit, { passive: true });
  oben.addEventListener('click', () => {
    document.querySelector('.marke').focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: bewegung.matches ? 'instant' : 'smooth' });
  });
  sichtbarkeit();
})();

// Eine manuelle Pause übersteht Tab- und Sichtbarkeitswechsel.
(() => {
  const film = document.querySelector('.vorschau');
  const taste = film.querySelector('button');
  const reduziert = matchMedia('(prefers-reduced-motion: reduce)');
  let pausiert = false;
  let sichtbar = false;

  // Eine gemeinsame Uhr für beide Anleitungen. Bei einer Pause bleibt die Restzeit erhalten.
  const hilfe = document.querySelector('.bedienung');
  const buehne = hilfe.querySelector('.hilfebild');
  const wahl = hilfe.querySelector('.plattform');
  const listen = hilfe.querySelectorAll('.schritte');
  const halt = hilfe.querySelector('.halt');
  const neu = hilfe.querySelector('.neu');
  const ausgabe = hilfe.querySelector('output');
  const zurueck = hilfe.querySelector('.zurueck');
  const weiter = hilfe.querySelector('.weiter');
  const tabs = [...hilfe.querySelectorAll('.themen a')];
  const inhalte = [hilfe.querySelector('#ablauf'), hilfe.querySelector('#stufen')];
  const medien = [buehne, hilfe.querySelector('.produkt')];
  const dauer = 2700;
  let schritt = 0;
  let rest = dauer;
  let gestartet;
  let timer;
  let angehalten = false;
  let imBild = false;
  let heroImFokus = true;
  let bewusstGestartet = false;

  // Die gleichen Beispielanzeigen und unveränderten Ergebnisbilder wie im Einstieg verwenden.
  for (const geraet of film.querySelector('.vorfuehrung').children) {
    buehne.append(geraet.cloneNode(true));
  }
  buehne.querySelector('.display').append(...buehne.querySelectorAll('.teilen, .laden-app'));
  hilfe.classList.add('interaktiv');
  hilfe.querySelector('.steuerung').hidden = false;

  function stopp() {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    rest = Math.max(0, rest - (performance.now() - gestartet));
  }

  function zeigeSchritt(index) {
    stopp();
    schritt = index;
    rest = index === 3 && wahl.querySelector('#hilfe-app').checked ? 1800 : dauer;
    aktualisieren();
  }

  function steuereAnleitung() {
    const web = wahl.querySelector('#hilfe-web').checked;
    const liste = listen[web ? 1 : 0];
    const anzahl = liste.children.length;
    const fertig = schritt === anzahl - 1;
    const spielt = !inhalte[0].inert && imBild && (!heroImFokus || bewusstGestartet) && !document.hidden && !reduziert.matches && !angehalten && !fertig;
    if (spielt && timer === undefined) {
      gestartet = performance.now();
      timer = setTimeout(() => zeigeSchritt(schritt + 1), rest);
    } else if (!spielt) stopp();

    // Das ausblendende Gerät behält sein letztes Bild.
    buehne.querySelector(web ? '.webfenster' : '.mobiltelefon').dataset.schritt = schritt + 1;
    for (const punkt of hilfe.querySelectorAll('li')) {
      const aktiv = punkt === liste.children[schritt];
      punkt.classList.toggle('aktuell', aktiv);
      punkt.inert = !aktiv;
    }
    const stand = ausgabe.dataset.muster.replace('{i}', schritt + 1).replace('{n}', anzahl);
    if (ausgabe.value !== stand) ausgabe.value = stand;
    const fokus = document.activeElement;
    zurueck.disabled = schritt === 0;
    weiter.disabled = fertig;
    if (fokus === weiter && fertig) zurueck.focus({ preventScroll: true });
    if (fokus === zurueck && !schritt) weiter.focus({ preventScroll: true });
    if (fokus === halt && fertig) neu.focus({ preventScroll: true });
    halt.hidden = reduziert.matches;
    halt.disabled = fertig;
    halt.textContent = angehalten && !fertig ? halt.dataset.weiter : 'Pause';
    return spielt;
  }

  function anfang() {
    bewusstGestartet = true;
    angehalten = false;
    zeigeSchritt(0);
  }
  function manuell(delta) {
    angehalten = true;
    zeigeSchritt(schritt + delta);
  }
  zurueck.addEventListener('click', () => manuell(-1));
  weiter.addEventListener('click', () => manuell(1));
  wahl.addEventListener('change', () => zeigeSchritt(0));
  neu.addEventListener('click', anfang);
  halt.addEventListener('click', () => {
    bewusstGestartet = true;
    angehalten = !angehalten;
    aktualisieren();
  });
  // Die Sprungziele funktionieren auch ohne Skript. Mit Skript steuern die Tabs den gemeinsamen Platz.
  const leiste = hilfe.querySelector('.themen');
  function markierung() {
    const aktiv = leiste.querySelector('[aria-selected="true"]');
    leiste.style.setProperty('--anfang', aktiv.offsetLeft + 'px');
    leiste.style.setProperty('--laenge', aktiv.offsetWidth);
  }

  // Beim Überblenden darf nur das gewählte Originalbild als Link erreichbar sein.
  function bildwahl() {
    const geraet = wahl.querySelector('#hilfe-web').checked ? '.erw' : '.app';
    const stufe = hilfe.querySelector('[name="stufe"]:checked').id.slice(-1);
    for (const bild of hilfe.querySelectorAll('.bilder a')) {
      bild.inert = !bild.matches(geraet + '.beispiel' + stufe);
    }
  }
  hilfe.addEventListener('change', bildwahl);
  bildwahl();

  function waehleThema(index) {
    if ([inhalte[1 - index], medien[1 - index]].some(bereich => bereich.contains(document.activeElement))) {
      tabs[index].focus({ preventScroll: true });
    }
    hilfe.classList.toggle('ampel-aktiv', index === 1);
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      inhalte[i].inert = medien[i].inert = i !== index;
    });
    markierung();
    aktualisieren();
  }

  leiste.setAttribute('role', 'tablist');
  tabs.forEach((tab, i) => {
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', inhalte[i].id);
    inhalte[i].setAttribute('role', 'tabpanel');
    inhalte[i].setAttribute('aria-labelledby', tab.id);
    tab.addEventListener('click', (ereignis) => {
      ereignis.preventDefault();
      waehleThema(i);
    });
    tab.addEventListener('keydown', (ereignis) => {
      const ziel = { ArrowRight: 1 - i, ArrowLeft: 1 - i, Home: 0, End: 1, ' ': i }[ereignis.key];
      if (typeof ziel !== 'number') return;
      ereignis.preventDefault();
      waehleThema(ziel);
      tabs[ziel].focus();
    });
  });
  function sprung(ziel) {
    if (ziel === '#ampel' || ziel === '#so-gehts') waehleThema(ziel === '#ampel' ? 1 : 0);
  }
  document.querySelectorAll('a[href="#ampel"]:not([role]), a[href="#so-gehts"]:not([role])')
    .forEach(link => link.addEventListener('click', () => sprung(link.hash)));
  window.addEventListener('hashchange', () => sprung(location.hash));
  waehleThema(location.hash === '#ampel' ? 1 : 0);
  const groesse = new ResizeObserver(markierung);
  for (const element of [leiste, ...tabs]) groesse.observe(element);

  new IntersectionObserver((eintraege) => {
    imBild = eintraege.at(-1).intersectionRatio >= .45;
    if (!imBild) bewusstGestartet = false;
    aktualisieren();
  }, { threshold: .45 }).observe(buehne);


  function aktualisieren() {
    const zeigtHilfe = steuereAnleitung();
    const aktiv = !reduziert.matches && sichtbar && !document.hidden && !pausiert && !zeigtHilfe;
    film.style.setProperty('--lauf', aktiv ? 'running' : 'paused');
    taste.hidden = false;
    taste.toggleAttribute('data-wechsel', reduziert.matches);
    const desktop = film.classList.contains('desktopwahl');
    taste.textContent = reduziert.matches
      ? (desktop ? taste.dataset.app : taste.dataset.browser)
      : (pausiert ? taste.dataset.weiter : taste.dataset.halt);
  }

  taste.addEventListener('click', () => {
    if (reduziert.matches) {
      film.classList.toggle('desktopwahl');
      aktualisieren();
      return;
    }
    pausiert = !pausiert;
    taste.toggleAttribute('data-pause', pausiert);
    aktualisieren();
  });
  document.addEventListener('visibilitychange', aktualisieren);
  reduziert.addEventListener('change', aktualisieren);
  new IntersectionObserver((eintraege) => {
    const eintrag = eintraege.at(-1);
    sichtbar = eintrag.isIntersecting;
    heroImFokus = eintrag.intersectionRatio >= .85;
    aktualisieren();
  }, { threshold: [0, .85] }).observe(film.querySelector('.vorfuehrung'));
  film.classList.add('bereit');
  aktualisieren();
})();
