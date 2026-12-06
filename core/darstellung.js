/**
 * Einstellung "Darstellung": Wie System (Standard), Hell oder Dunkel.
 * Gemeinsam für Panel, Popup, Einstellungen und App. Gespeichert wird nur der Wert
 * ("system" | "hell" | "dunkel"); ob gerade dunkel gilt, rechnet istDunkel() aus.
 */
(() => {
  'use strict';
  const AC = (globalThis.AnzeigenCheck = globalThis.AnzeigenCheck || {});

  const WERTE = Object.freeze(['system', 'hell', 'dunkel']);
  const ABFRAGE = '(prefers-color-scheme: dark)';

  const gueltig = (wert) => (WERTE.includes(wert) ? wert : 'system');

  /** Gilt das dunkle Schema? "system" folgt der Einstellung von Betriebssystem bzw. Browser. */
  function istDunkel(wert) {
    const w = gueltig(wert);
    if (w !== 'system') return w === 'dunkel';
    return typeof matchMedia === 'function' && matchMedia(ABFRAGE).matches;
  }

  /** Ruft rueckruf auf, wenn das System zwischen hell und dunkel wechselt. */
  function beobachteSystem(rueckruf) {
    if (typeof matchMedia !== 'function') return;
    const abfrage = matchMedia(ABFRAGE);
    if (typeof abfrage.addEventListener === 'function') abfrage.addEventListener('change', rueckruf);
    else abfrage.addListener?.(rueckruf);
  }

  /** Eigene Seiten (Popup, Einstellungen, App): Klasse "dunkel" und color-scheme an <html>. */
  function wendeAn(wert, wurzel = document.documentElement) {
    const dunkel = istDunkel(wert);
    wurzel.classList.toggle('dunkel', dunkel);
    wurzel.style.colorScheme = dunkel ? 'dark' : 'light';
    return dunkel;
  }

  AC.darstellung = Object.freeze({ WERTE, gueltig, istDunkel, beobachteSystem, wendeAn });
})();
