// Tungumál / language — translates the whole game on the page itself.
// The English text in the page is the key; the translations live in data/i18n-*.js (I18N_DATA: English → [is, da, sv, no, de, fr, es, pt]).
//  · a piece of text with no entry stays English (nothing breaks when a string is missing)
//  · an entry may hold {0} {1} … for numbers and names, e.g. "Round {0} of {1}"
//  · a sentence that has plain markup inside (<b>older</b>) is translated as one unit, the markup written into the entry
//  · the original English is remembered per node, so switching language (or back to English) always works
//  · I18N.collect() lists what a language is still missing on the current screen — used to build the dictionary
(function () {
  'use strict';
  const LANGS = [['is', 'Íslenska', '🇮🇸'], ['en', 'English', '🇬🇧'], ['da', 'Dansk', '🇩🇰'], ['sv', 'Svenska', '🇸🇪'], ['no', 'Norsk', '🇳🇴'],
    ['de', 'Deutsch', '🇩🇪'], ['fr', 'Français', '🇫🇷'], ['es', 'Español', '🇪🇸'], ['pt', 'Português', '🇵🇹']];
  const COL = { is: 0, da: 1, sv: 2, no: 3, de: 4, fr: 5, es: 6, pt: 7 };
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT', 'SVG', 'CANVAS', 'CODE', 'PRE']);
  const PLAIN = new Set(['B', 'I', 'EM', 'STRONG', 'BR', 'SMALL', 'U', 'SUP', 'SUB', 'MARK']);   // tags that may sit inside a translated sentence
  const ATTRS = ['placeholder', 'title', 'aria-label'];
  const norm = s => s.replace(/\s+/g, ' ').trim();
  const hasLetters = s => /[A-Za-zÀ-ÿ]{2}/.test(s);

  let lang = 'en';                                              // everyone starts in English (the England flag) and can change it with the flag button
  try { lang = localStorage.getItem('fr_lang') || 'en'; } catch (e) { /* private window */ }
  if (lang !== 'en' && !(lang in COL)) lang = 'en';

  let DATA = {}, PATS = [], LOWER = {}, patsFor = 0;
  function index() {
    DATA = window.I18N_DATA || {}; if (patsFor === Object.keys(DATA).length) return;
    PATS = []; LOWER = {};
    for (const k of Object.keys(DATA)) {
      LOWER[k.toLowerCase()] = k;
      if (/\{\d+\}/.test(k)) PATS.push({ k, re: new RegExp('^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\d+)\}/g, '(.+?)') + '$', 's') });
    }
    PATS.sort((a, b) => b.k.length - a.k.length);
    patsFor = Object.keys(DATA).length;
  }
  // a word that is a dictionary entry itself (goals, assists, more …) is translated inside a sentence too; names and numbers are left alone
  const fill = (s, m) => s.replace(/\{(\d+)\}/g, (_, i) => { const v = m[+i]; if (v == null) return ''; const e = DATA[v]; return e && e[COL[lang]] ? e[COL[lang]] : v; });
  const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DATE_RE = new RegExp('^(' + WD.join('|') + ') (\\d{1,2}) (' + MO.join('|') + ')$');
  const LOC = { is: 'is-IS', da: 'da-DK', sv: 'sv-SE', no: 'nb-NO', de: 'de-DE', fr: 'fr-FR', es: 'es-ES', pt: 'pt-PT' };
  function dateText(en) {                                      // "Monday 30 November" → the same date written in the chosen language
    const m = en.match(DATE_RE); if (!m) return undefined;
    try {
      const f = o => new Intl.DateTimeFormat(LOC[lang], Object.assign({ timeZone: 'UTC' }, o));
      const wd = f({ weekday: 'long' }).format(new Date(Date.UTC(2026, 0, 4 + WD.indexOf(m[1])))), mo = f({ month: 'long' }).format(new Date(Date.UTC(2026, MO.indexOf(m[3]), 1))), d = m[2];
      return { de: `${wd}, ${d}. ${mo}`, es: `${wd}, ${d} de ${mo}`, pt: `${wd}, ${d} de ${mo}`, sv: `${wd} ${d} ${mo}`, fr: `${wd} ${d} ${mo}` }[lang] || `${wd} ${d}. ${mo}`;
    } catch (e) { return undefined; }
  }
  // country names (also with the flag in front) come from the browser's own list, so every nation is covered in every language
  let COUNTRY = null;
  const BRIT = { England: ['England', 'England', 'England', 'England', 'England', 'Angleterre', 'Inglaterra', 'Inglaterra'], Scotland: ['Skotland', 'Skotland', 'Skottland', 'Skottland', 'Schottland', 'Écosse', 'Escocia', 'Escócia'],
    Wales: ['Wales', 'Wales', 'Wales', 'Wales', 'Wales', 'Pays de Galles', 'Gales', 'País de Gales'], 'Northern Ireland': ['Norður-Írland', 'Nordirland', 'Nordirland', 'Nord-Irland', 'Nordirland', 'Irlande du Nord', 'Irlanda del Norte', 'Irlanda do Norte'] };
  function countryIndex() {
    if (COUNTRY) return COUNTRY;
    COUNTRY = {};
    try {
      const en = new Intl.DisplayNames(['en'], { type: 'region' }), A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      for (const a of A) for (const b of A) { let n; try { n = en.of(a + b); } catch (e) { continue; } if (n && n !== a + b) COUNTRY[n] = a + b; }
    } catch (e) { /* no Intl.DisplayNames: countries stay English */ }
    Object.assign(COUNTRY, { USA: 'US', 'United States': 'US', 'Czech Republic': 'CZ', 'Ivory Coast': 'CI', 'South Korea': 'KR', 'Korea Republic': 'KR', 'DR Congo': 'CD', 'Cape Verde': 'CV', Turkey: 'TR', Russia: 'RU', Bosnia: 'BA', 'Republic of Ireland': 'IE', Ireland: 'IE', Holland: 'NL', 'Bosnia and Herzegovina': 'BA', "Côte d'Ivoire": 'CI', 'Côte d’Ivoire': 'CI', UAE: 'AE' });
    return COUNTRY;
  }
  const FLAG = /^((?:[\u{1F1E6}-\u{1F1FF}]{2}|\u{1F3F4}[\u{E0020}-\u{E007F}]+)\s*)?(.+)$/u;
  function countryText(en) {
    const m = en.match(FLAG); if (!m || m[2].length < 3 || m[2].length > 30) return undefined;
    const name = m[2], pre = m[1] || '';
    if (BRIT[name]) return pre + BRIT[name][COL[lang]];
    const code = countryIndex()[name]; if (!code) return undefined;
    try { return pre + new Intl.DisplayNames([LOC[lang]], { type: 'region' }).of(code); } catch (e) { return undefined; }
  }
  function lookup(en) {                                        // en is normalised; returns the translation or undefined
    if (lang === 'en') return undefined;
    index();
    const c = COL[lang];
    const dt = dateText(en); if (dt) return dt;
    let e = DATA[en];
    if (e && e[c]) return e[c];
    const alt = LOWER[en.toLowerCase()];                       // THE SAME TEXT IN CAPITALS (or any other case)
    if (alt && DATA[alt][c]) { const t = DATA[alt][c]; return en === en.toUpperCase() ? t.toUpperCase() : t; }
    for (const p of PATS) { const m = en.match(p.re); if (m && DATA[p.k][c]) return fill(DATA[p.k][c], m.slice(1)); }
    const ct = countryText(en); if (ct) return ct;
    if (en.includes(' · ')) {                                  // "Midfielder · England": each part on its own
      const parts = en.split(' · '); let any = false;
      const out = parts.map(x => { const r = lookup(x); if (r !== undefined) any = true; return r === undefined ? x : r; });
      if (any) return out.join(' · ');
    }
    return undefined;
  }

  const textMem = new WeakMap(), unitMem = new WeakMap(), attrMem = new WeakMap();
  let collecting = null;

  function textNode(n) {
    const cur = n.data, mem = textMem.get(n);
    if (mem && cur === mem.out) { if (lang === 'en') { n.data = mem.en; textMem.delete(n); return; } }
    const en = mem && cur === mem.out ? mem.en : cur;          // a new text written by the game is the new English source
    const core = norm(en); if (!hasLetters(core)) { textMem.delete(n); return; }
    const t = lookup(core);
    if (collecting) { if (lang === 'en' || t === undefined) collecting.add(core); return; }
    if (t === undefined) { if (mem) { n.data = en; textMem.delete(n); } return; }
    const lead = (en.match(/^\s*/) || [''])[0], trail = (en.match(/\s*$/) || [''])[0];
    const out = lead + t + trail;
    if (n.data !== out) n.data = out;
    textMem.set(n, { en, out });
  }
  function unit(el) {                                          // a sentence with plain markup inside
    const cur = el.innerHTML, mem = unitMem.get(el);
    if (mem && cur === mem.out && lang === 'en') { el.innerHTML = mem.en; unitMem.delete(el); return false; }
    const en = mem && cur === mem.out ? mem.en : cur;
    const core = norm(en);
    const t = lookup(core);
    if (collecting) { if (lang === 'en' || t === undefined) collecting.add(core); return true; }   // listed as one sentence, not piece by piece
    if (t === undefined) { if (mem) { el.innerHTML = en; unitMem.delete(el); } return false; }
    if (el.innerHTML !== t) el.innerHTML = t;
    unitMem.set(el, { en, out: el.innerHTML });
    return true;
  }
  function attrs(el) {
    for (const a of ATTRS) {
      if (!el.hasAttribute(a)) continue;
      const cur = el.getAttribute(a); let m = attrMem.get(el); const mem = m && m[a];
      const en = mem && cur === mem.out ? mem.en : cur;
      const core = norm(en); if (!hasLetters(core)) continue;
      const t = lookup(core);
      if (collecting) { if (lang === 'en' || t === undefined) collecting.add(core); continue; }
      if (t === undefined) { if (mem) { el.setAttribute(a, en); delete m[a]; } continue; }
      if (cur !== t) el.setAttribute(a, t);
      if (!m) { m = {}; attrMem.set(el, m); } m[a] = { en, out: t };
    }
  }
  const plainInside = el => {                                   // only plain tags (no attributes) below, and at least one of them
    let tags = 0;
    for (const c of el.children) { if (!PLAIN.has(c.tagName) || c.attributes.length || !plainInside(c)) return false; tags++; }
    return tags > 0 || el.children.length === 0;
  };
  function isUnit(el) {
    if (!el.children.length || PLAIN.has(el.tagName) || el.attributes.length > 12) return false;
    for (const c of el.children) if (!PLAIN.has(c.tagName) || c.attributes.length) return false;
    for (const c of el.children) if (c.children.length && !plainInside(c)) return false;
    return hasLetters(el.textContent);
  }
  function visit(n) {
    if (n.nodeType === 3) return textNode(n);
    if (n.nodeType !== 1 || SKIP.has(n.tagName.toUpperCase()) || n.getAttribute('translate') === 'no' || n.classList.contains('notranslate')) return;
    attrs(n);
    if (isUnit(n) && unit(n)) return;
    for (let c = n.firstChild; c; c = c.nextSibling) visit(c);
  }

  // ── keep up with the game: translate whatever it writes later ─────────────────────────────────────────────────
  let pending = new Set(), scheduled = false;
  function flush() {
    scheduled = false; const list = [...pending]; pending = new Set();
    for (const n of list) { const root = n.nodeType === 3 ? n.parentElement : n; if (root && root.isConnected) visit(root); }
  }
  const observer = new MutationObserver(muts => {
    for (const m of muts) {
      if (m.type === 'childList') { for (const a of m.addedNodes) pending.add(a.nodeType === 3 ? a.parentElement || a : a); pending.add(m.target); }
      else if (m.type === 'characterData') pending.add(m.target);
      else if (m.type === 'attributes') pending.add(m.target);
    }
    if (!scheduled) { scheduled = true; requestAnimationFrame(flush); }
  });
  const start = () => observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });

  function setLang(code) {
    if (code !== 'en' && !(code in COL)) return;
    lang = code; try { localStorage.setItem('fr_lang', code); } catch (e) { /* private window */ }
    document.documentElement.lang = code;
    observer.disconnect(); visit(document.body); start();
    paint();
    window.dispatchEvent(new CustomEvent('langchange', { detail: code }));
  }

  // ── the language button in the top right corner ───────────────────────────────────────────────────────────────
  function build() {
    const navs = document.querySelectorAll('.header nav'); const host = navs[navs.length - 1];
    if (!host || document.getElementById('langWrap')) return;
    const w = document.createElement('div'); w.id = 'langWrap'; w.className = 'notranslate'; w.setAttribute('translate', 'no');
    w.innerHTML = '<button class="auth-btn lang-btn" id="langBtn" type="button" aria-haspopup="listbox" aria-label="Language"></button><div class="lang-menu" id="langMenu" role="listbox">'
      + LANGS.map(l => `<button type="button" role="option" data-l="${l[0]}"><span class="lf">${l[2]}</span>${l[1]}</button>`).join('') + '</div>';
    host.appendChild(w);
    const btn = w.querySelector('#langBtn'), menu = w.querySelector('#langMenu');
    btn.onclick = e => { e.stopPropagation(); menu.classList.toggle('open'); };
    menu.querySelectorAll('button').forEach(b => { b.onclick = e => { e.stopPropagation(); menu.classList.remove('open'); setLang(b.dataset.l); }; });
    document.addEventListener('click', () => menu.classList.remove('open'));
    paint();
  }
  function paint() {
    const l = LANGS.find(x => x[0] === lang) || LANGS[1], b = document.getElementById('langBtn');
    if (b) { b.innerHTML = `<span class="lf">${l[2]}</span><span class="lc">▾</span>`; b.title = l[1]; }
    document.querySelectorAll('#langMenu button').forEach(x => x.classList.toggle('on', x.dataset.l === lang));
  }

  // alert()/confirm() text is translated too
  for (const f of ['alert', 'confirm']) { const o = window[f]; window[f] = function (m) { const t = lookup(norm(String(m))); return o.call(window, t === undefined ? m : t); }; }

  window.I18N = {
    langs: LANGS, get lang() { return lang; }, setLang, lookup,
    t: (en, ...a) => { const t = lookup(norm(en)); return fill(t === undefined ? en : t, a); },       // for text that does not go through the page (share text, canvas)
    collect() { const set = new Set(); collecting = set; try { visit(document.body); } finally { collecting = null; } return [...set]; }
  };
  const init = () => { build(); document.documentElement.lang = lang; if (lang !== 'en') visit(document.body); start(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
