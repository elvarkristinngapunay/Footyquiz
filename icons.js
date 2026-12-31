// Football Rally icons: every emoji the game would show is drawn as one of these instead, wherever it turns up (screens, messages, friends, the daily).
// To add one: draw it on a 64 × 64 square in ICON and point the emoji at it in OF. An emoji mapped to '' is simply left out. Country flags stay as they are.
(function () {
  const solid = (d, fill, dark, edge) => `<path d="${d}" fill="${dark}" transform="translate(0 4)"/><path d="${d}" fill="url(#gi-${fill})" stroke="${edge}" stroke-width="1.500" stroke-linejoin="round"/>`;
  const gold = d => solid(d, 'gold', '#7a4a06', '#fff0b0'), mint = d => solid(d, 'mint', '#1c5c38', '#e9fff1'), red = d => solid(d, 'red', '#6b0f22', '#ffc2cb'),
        steel = d => solid(d, 'steel', '#4b5a55', '#ffffff'), blue = d => solid(d, 'blue', '#123b6b', '#cfe6ff'), wood = d => solid(d, 'wood', '#4a2810', '#e8b98a');
  const shine = (d, w = 3) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="${w}" stroke-linecap="round"/>`;
  const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
  const star = (x, y, R, r) => 'M' + Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; return (x + q * Math.cos(a)).toFixed(1) + ' ' + (y + q * Math.sin(a)).toFixed(1); }).join('L') + 'z';
  const cup = m => `<g fill="none" stroke-width="5" stroke-linecap="round"><path d="M18 15H9c0 11 4 16 12 17M46 15h9c0 11-4 16-12 17" stroke="${m === gold ? '#7a4a06' : '#4b5a55'}" transform="translate(0 3)"/><path d="M18 15H9c0 11 4 16 12 17M46 15h9c0 11-4 16-12 17" stroke="${m === gold ? '#e9a91f' : '#c4d0cb'}"/></g>`
    + m('M28 35h8v11h-8z') + m('M17 7h30v15c0 11-6 18-15 18S17 33 17 22z') + m('M21 45h22a3 3 0 0 1 3 3v7H18v-7a3 3 0 0 1 3-3z') + shine('M23 13v10c0 5 2 8 4 10');
  const card = (fill, dark, edge) => `<g transform="rotate(10 32 32)">${solid('M20 6h24a4 4 0 0 1 4 4v40a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z', fill, dark, edge)}${shine('M22 13v18')}</g>`;
  const pip = (x, y, s) => `<ellipse cx="${x}" cy="${y}" rx="3.400" ry="${s ? 4 : 2.2}" fill="#17402b"${s ? ` transform="skewY(${s * 27})" transform-origin="${x}px ${y}px"` : ''}/>`;
  const shirt = (dx, fill, dark, n) => `<g transform="translate(${dx} 0)">${solid('M22 12c4 5 16 5 20 0l14 7-4 14-7-3v25H19V30l-7 3-4-14z', fill, dark, '#ffffff')}<text x="32" y="44" text-anchor="middle" font-family="Anton,sans-serif" font-size="21" fill="${fill === 'white' ? '#123f26' : '#fff'}">${n}</text></g>`;

  const ICON = {
    trophy: () => cup(gold), bigcup: () => cup(steel),
    star: () => gold(star(32, 32, 27, 12.5)) + shine('M31 13l-4 10', 3), nostar: () => `<path d="${star(32, 32, 27, 12.5)}" fill="#0b2217" fill-opacity=".45" stroke="#cfe9db" stroke-opacity=".6" stroke-width="3" stroke-linejoin="round"/>`,
    medal: () => red('M12 4h14l10 24H24z') + blue('M52 4H38L28 28h12z') + gold(circle(32, 40, 16)) + `<path d="${star(32, 40.5, 9.500, 4.2)}" fill="#8a5608"/>` + shine('M21 36c1-4 4-7 8-8', 2.5),
    globe: () => blue(circle(32, 30, 25)) + '<g fill="#62d58d" stroke="#d9ffe6" stroke-width="1"><path d="M14 18c5-7 12-9 18-9 1 5-4 6-5 10s-6 3-6 8-6 4-9 1c0-4 0-7 2-10z"/><path d="M36 22c5-4 13-3 18 1 3 8 0 16-6 22-4 0-4-5-6-8s-8-2-9-7 0-6 3-8z"/><path d="M20 38c5 0 8 3 7 7s-3 6-5 7c-4-3-6-8-2-14z"/></g>' + shine('M13 24c2-6 6-10 11-12', 2.5),
    goal: () => '<g stroke="#dff5e7" stroke-opacity=".75" stroke-width="1.400" fill="none"><path d="M17 18l-4 34M25 15l-2 34M32 15v34M39 15l2 34M47 18l4 34M11 24h42M11 32h42M11 40h42M12 48h40"/></g><path d="M7 58V13h50v45" fill="none" stroke="#4b5a55" stroke-width="7" stroke-linejoin="round"/><path d="M7 54V10h50v44" fill="none" stroke="#fff" stroke-width="6.500" stroke-linejoin="round" stroke-linecap="round"/>',
    target: () => red(circle(32, 30, 25)) + `<path d="${circle(32, 30, 18)}" fill="#fff"/><path d="${circle(32, 30, 12)}" fill="#dc3049"/><path d="${circle(32, 30, 5.500)}" fill="#fff"/>` + shine('M12 25c2-7 7-12 13-14', 2.5),
    bolt: () => gold('M37 3L11 35h16l-5 24 31-34H35z') + shine('M33 13L20 30', 3),
    yellow: () => card('gold', '#7a4a06', '#fff0b0'), redcard: () => card('red', '#6b0f22', '#ffc2cb'),
    coins: () => [46, 37, 28].map(y => `<ellipse cx="32" cy="${y + 7}" rx="23" ry="10" fill="#7a4a06"/><path d="M9 ${y}v6c0 5.500 10.300 10 23 10s23-4.500 23-10v-6z" fill="url(#gi-gold)"/>`).join('') + '<ellipse cx="32" cy="26" rx="23" ry="10.500" fill="#ffe27a" stroke="#fff0b0" stroke-width="1.500"/><ellipse cx="32" cy="26" rx="16" ry="6.800" fill="none" stroke="#b87a10" stroke-width="2"/>' + shine('M13 22c3-3 7-4 11-5', 2.5),
    dice: () => '<path d="M32 9l25 12v25L32 61 7 46V21z" fill="#1c5c38"/><path d="M32 5l25 12-25 13L7 17z" fill="#fff"/><path d="M7 17l25 13v28L7 43z" fill="url(#gi-mint)"/><path d="M57 17L32 30v28l25-15z" fill="#7fc99b"/><path d="M32 5l25 12-25 13L7 17zM32 30v28" fill="none" stroke="#fff" stroke-width="1.500" stroke-linejoin="round"/>' + pip(20, 17) + pip(32, 17.5) + pip(44, 17) + pip(14, 28, 1) + pip(25, 45, 1) + pip(44.5, 36, -1),
    puzzle: () => mint('M8 20h12c-4-8 1-14 7.500-14S39 12 35 20h11v11c8-4 13 1 13 7.500S54 50 46 46v11H8z') + shine('M13 26h10', 3),
    one: () => shirt(0, 'mint', '#1c5c38', '1'), two: () => `<g transform="scale(.8) translate(0 8)">${shirt(-7, 'red', '#6b0f22', '')}${shirt(23, 'blue', '#123b6b', '')}</g>`,
    person: () => mint(circle(32, 20, 13)) + mint('M8 56c0-13 10-20 24-20s24 7 24 20z') + shine('M24 17c1-3 3-5 6-6', 2.5),
    lock: () => '<path d="M20 30V20a12 12 0 0 1 24 0v10" fill="none" stroke="#4b5a55" stroke-width="7" transform="translate(0 2)"/><path d="M20 30V20a12 12 0 0 1 24 0v10" fill="none" stroke="#dfe8e4" stroke-width="6.500"/>' + gold('M15 27h34a5 5 0 0 1 5 5v20a5 5 0 0 1-5 5H15a5 5 0 0 1-5-5V32a5 5 0 0 1 5-5z') + '<path d="M32 36a4.500 4.500 0 0 1 2.500 8.200V50h-5v-5.800A4.500 4.500 0 0 1 32 36z" fill="#6b4206"/>' + shine('M16 33h9', 2.5),
    gavel: () => wood('M8 51h30a3 3 0 0 1 3 3v3H5v-3a3 3 0 0 1 3-3z') + `<g transform="rotate(38 34 26)">${wood('M31 28h7v31a3.500 3.500 0 0 1-7 0z')}${wood('M18 10h33v20H18z')}${gold('M14 8h7v24h-7z')}${gold('M48 8h7v24h-7z')}${shine('M25 15h18', 2.5)}</g>`,
    hourglass: () => '<path d="M17 10h30c0 12-10 16-10 21s10 9 10 21H17c0-12 10-16 10-21S17 22 17 10z" fill="#dff6ff" fill-opacity=".35" stroke="#e9fbff" stroke-width="2"/><path d="M21 19h22c-3 6-9 8-11 13-2-5-8-7-11-13zM20 51c1-6 8-7 12-11 4 4 11 5 12 11z" fill="#ffc93f"/>' + gold('M13 4h38a2 2 0 0 1 2 2v5H11V6a2 2 0 0 1 2-2z') + gold('M13 50h38a2 2 0 0 1 2 2v5H11v-5a2 2 0 0 1 2-2z'),
    watch: () => steel('M27 2h10v9H27z') + steel(circle(32, 35, 23)) + `<path d="${circle(32, 35, 17)}" fill="#fff"/><g stroke="#17402b" stroke-width="3" stroke-linecap="round"><path d="M32 22v3M32 45v3M19 35h3M42 35h3"/></g><path d="M32 35l8-9" stroke="#dc3049" stroke-width="4" stroke-linecap="round"/><path d="${circle(32, 35, 3)}" fill="#dc3049"/>`,
    heart: () => red('M32 56C12 42 6 32 6 21 6 12 12 6 20 6c5 0 9 3 12 7 3-4 7-7 12-7 8 0 14 6 14 15 0 11-6 21-26 35z') + shine('M14 21c0-4 3-7 6-7', 4),
    crown: () => gold('M6 16l13 12L32 7l13 21 13-12-5 36H11z') + '<g stroke="#fff" stroke-width="1"><circle cx="21" cy="43" r="3.400" fill="#dc3049"/><circle cx="32" cy="43" r="3.400" fill="#3e8fe0"/><circle cx="43" cy="43" r="3.400" fill="#dc3049"/></g>' + shine('M13 26l2 12', 2.5),
    mail: () => steel('M8 12h48a4 4 0 0 1 4 4v32a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V16a4 4 0 0 1 4-4z') + '<path d="M6 16l26 20 26-20" fill="none" stroke="#5e8970" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>',
    flame: () => solid('M33 3c3 11 17 17 17 34 0 12-8 20-18 20s-18-8-18-19c0-8 5-12 7-18 4 2 6 5 7 9 5-7 6-16 5-26z', 'fire', '#7a2106', '#ffd9a0') + '<path d="M32 32c2 6 8 8 8 14 0 5-3 8-8 8s-8-3-8-8 5-7 8-14z" fill="#ffe27a"/>',
    tick: () => '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M11 36l14 14 29-33" stroke="#123f26" stroke-width="13" transform="translate(0 4)"/><path d="M11 34l14 14 29-33" stroke="#e9fff1" stroke-width="13"/><path d="M11 34l14 14 29-33" stroke="url(#gi-mint)" stroke-width="10"/></g>',
    cross: () => '<g fill="none" stroke-linecap="round"><path d="M14 14l36 36M50 14L14 50" stroke="#6b0f22" stroke-width="13" transform="translate(0 3)"/><path d="M14 12l36 36M50 12L14 48" stroke="#ffc2cb" stroke-width="13"/><path d="M14 12l36 36M50 12L14 48" stroke="#dc3049" stroke-width="10"/></g>',
    pitch: () => mint('M14 12h36l10 40H4z') + '<g fill="none" stroke="#fff" stroke-width="2"><path d="M17 16h30l8 32H9zM12 32h40M24 16l-1 6h18l-1-6M20 48l1-7h22l1 7"/><ellipse cx="32" cy="32" rx="7" ry="4"/></g>',
    whistle: () => gold('M4 20h42v11h-4a16 16 0 1 1-22-3l-2-2H4z') + '<circle cx="30" cy="41" r="6" fill="#6b4206"/><path d="M50 14l6-6M53 21h8M46 11V4" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/>'
  };
  const PIC = { ball: 'realistic-football.png', boot: 'realistic-golden-boot.png' };
  const OF = {
    '⚽': 'ball', '👟': 'boot', '🏆': 'trophy', '🏅': 'medal', '🥇': 'medal', '🎖': 'medal', '⭐': 'star', '🌟': 'star', '☆': 'nostar', '🌍': 'globe', '🌐': 'globe', '🥅': 'goal', '🎯': 'target', '⚡': 'bolt',
    '🟨': 'yellow', '🟥': 'redcard', '💰': 'coins', '🎰': 'dice', '🎲': 'dice', '🧩': 'puzzle', '👥': 'two', '🙋': 'one', '👤': 'person', '🔒': 'lock', '🎤': 'gavel', '🔨': 'gavel', '⏳': 'hourglass', '⏱': 'watch',
    '❤': 'heart', '👑': 'crown', '📧': 'mail', '🔥': 'flame', '✅': 'tick', '❌': 'cross', '🏟': 'pitch', '🎮': 'ball', '🧭': 'whistle', '🟠': 'bigcup', '📺': 'star', '🎉': '', '🤷': '', '🎁': ''
  };
  // country flags are drawn too (flags.js); the data keeps the flag character, the page shows the picture
  const flagKey = e => { const c = [...e].map(x => x.codePointAt(0)); return c[0] === 0x1F3F4 ? 'gb-' + c.slice(3, -1).map(x => String.fromCharCode(x - 0xE0000)).join('') : c.map(x => String.fromCharCode(x - 0x1F1E6 + 97)).join(''); };
  const flag = e => { const art = (window.FLAG_ART || {})[flagKey(e)]; return art ? `<svg class="gi gi-flag" viewBox="0 0 60 40" aria-hidden="true">${art}</svg>` : ''; };
  const FLAGS = '[\\u{1F1E6}-\\u{1F1FF}]{2}|\\u{1F3F4}[\\u{E0020}-\\u{E007F}]+', isFlag = new RegExp('^(?:' + FLAGS + ')$', 'u');
  const RE = new RegExp(FLAGS + '|(?:' + Object.keys(OF).join('|') + ')\\uFE0F?', 'gu');
  const html = name => PIC[name] ? `<img class="gi" src="${PIC[name]}" alt="" draggable="false">` : `<svg class="gi" viewBox="0 0 64 64" aria-hidden="true">${ICON[name]()}</svg>`;

  // the shirt a player wears in the game, small enough to be an icon
  window.shirtIcon = name => {
    const p = typeof deckCurrent === 'function' && deckCurrent().find(x => x.name === name);
    return kitIcon(typeof generateKitSVG === 'function' && generateKitSVG(name, p && p.kit));
  };
  const kitIcon = svg => svg ? `<span class="gi gi-shirt">${svg.replace('viewBox="0 0 340 380"', 'viewBox="14 58 308 278"')}</span>` : html('one');
  // a league is its own logo; pos F, M or D adds a small pitch with that line lit up
  const ROWS = [['F', 12, [10, 20, 30]], ['M', 26, [10, 20, 30]], ['D', 40, [7, 15.700, 24.300, 33]]];
  const pitch = pos => `<svg viewBox="0 0 40 52" aria-hidden="true"><rect x="1.500" y="1.500" width="37" height="49" rx="6" fill="#2b7d47" stroke="#fff" stroke-width="3"/><path d="M3 26H37M12 3v5h16V3M12 49v-5h16v5" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.500"/>${
    ROWS.map(([p, y, xs]) => xs.map(x => p === pos ? `<circle cx="${x}" cy="${y}" r="4.300" fill="#ffd23f" stroke="#5a3a04" stroke-width="1.400"/>` : `<circle cx="${x}" cy="${y}" r="2.300" fill="#0f3322" fill-opacity=".55"/>`).join('')).join('')}</svg>`;
  const tile = (pic, sign) => `<span class="gi gi-league${sign ? ' pos' : ''}"><i><img src="badges/${pic}.svg" alt="" draggable="false"></i>${sign || ''}</span>`;
  window.leagueIcon = (key, pos) => tile('league-' + key, pos && pitch(pos));
  // an era belongs to nobody: it is the football of its time (tools/build-era-balls.mjs); sign adds a small golden boot or trophy
  window.eraIcon = (key, sign) => tile('ball-' + key, sign && `<b>${html(sign)}</b>`);
  window.gameIcon = e => { if (isFlag.test(e)) return flag(e); const n = OF[String(e).replace(/\uFE0F/g, '')]; return n ? html(n) : n === '' ? '' : ICON[e] || PIC[e] ? html(e) : e; };
  window.catIcon = def => def.league ? leagueIcon(def.league, def.pos) : def.era ? eraIcon(def.era, def.sign) : def.shirt ? shirtIcon(def.shirt) : gameIcon(def.icon);

  // text that turns up with an emoji in it: the emoji becomes the icon, the words stay as they are
  const madeBy = new WeakMap(), skip = /^(SCRIPT|STYLE|TEXTAREA|OPTION|TITLE|TEMPLATE)$/;
  function dress(node) {
    const t = node.data; RE.lastIndex = 0; if (!RE.test(t)) return;
    const box = node.parentNode; if (!box || skip.test(box.nodeName) || box.namespaceURI !== 'http://www.w3.org/1999/xhtml') return;
    (madeBy.get(node) || []).forEach(x => x.remove());                                    // the same text written again: its old icons go first
    const made = []; let last = 0, text = ''; RE.lastIndex = 0;
    for (const m of t.matchAll(RE)) {
      const before = t.slice(last, m.index), f = isFlag.test(m[0]), n = f ? flag(m[0]) : OF[m[0].replace(/\uFE0F/g, '')]; last = m.index + m[0].length;
      if (before) { const s = document.createTextNode(before); box.insertBefore(s, node); made.push(s); }
      if (n) { const h = document.createElement('template'); h.innerHTML = f ? n : html(n); const el = h.content.firstChild; box.insertBefore(el, node); made.push(el); }
    }
    text = t.slice(last); if (!made.length) text = text.replace(/^\s+/, '');
    madeBy.set(node, made); node.data = text;
  }
  function look(root) {
    if (root.nodeType === 3) return dress(root);
    if (root.nodeType !== 1) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), found = []; while (w.nextNode()) found.push(w.currentNode);
    found.forEach(dress);
  }
  const grad = (id, a, b, c) => `<linearGradient id="gi-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
  function start() {
    document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${grad('gold', '#ffe88a', '#f7bd2e', '#d98d12')}${grad('mint', '#d6ffe4', '#6fdc99', '#3aa766')}${grad('red', '#ff7d8d', '#e2354f', '#b31632')}${grad('steel', '#ffffff', '#d3ded9', '#9fb0a9')}${grad('blue', '#9fd0ff', '#3e8fe0', '#1d5fae')}${grad('wood', '#d99a5f', '#a9652f', '#7a431b')}${grad('fire', '#ffc04a', '#ff7a29', '#e2411c')}</defs></svg>`);
    look(document.body);
    new MutationObserver(list => { for (const m of list) { if (m.type === 'characterData') dress(m.target); else m.addedNodes.forEach(look); } }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.body && document.readyState !== 'loading') start(); else document.addEventListener('DOMContentLoaded', start);
})();
