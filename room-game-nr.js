// Number Rally: the board game. Guess the shirt number, a right answer rolls the die (1, 2 or 3) and moves a piece round the 30 spaces.
// ×2 repeats the roll, +1 adds a space, landing on a rival sends their piece back to START, green spaces are safe. All pieces home wins.
// The die is worked out from the server's time stamp on the answer, so no phone picks its own number and every phone sees the same one.
// Looks and rules are the approved Clubhouse version (tools/build-number-rally.mjs makes the question file, number-rally.css the look).
(function(root){
  const node = typeof module !== 'undefined' && module.exports;
  const E = node ? require('./fup-room-engine.js') : root.FUPRoomEngine;
  const FINISH = 30, SAFE = [0,6,12,18,24,30], DOUBLE = [4,14,20,26], SHORTCUT = [8,17,27], MAX = 4;
  const MS = { intro:3500, ask:31000, right:1000, wrong:2200, roll:2100, pick:15000, hop:470, bonus:820, capture:1000, land:1200 };

  const tile = p => p === FINISH ? 'home' : SAFE.includes(p) ? 'safe' : DOUBLE.includes(p) ? 'double' : SHORTCUT.includes(p) ? 'shortcut' : 'normal';
  function target(from, steps){
    const base = Math.min(FINISH, from + steps), special = tile(base);
    return { base, to:Math.min(FINISH, base + (special === 'double' ? steps : special === 'shortcut' ? 1 : 0)), special };
  }
  function dice(t, salt){
    let x = (Math.floor(t) % 4294967296 ^ Math.imul(salt + 1, 0x9E3779B1)) >>> 0;
    x = Math.imul(x ^ x >>> 16, 0x45d9f3b) >>> 0; x = Math.imul(x ^ x >>> 16, 0x45d9f3b) >>> 0; x = (x ^ x >>> 16) >>> 0;
    return x % 3 + 1;
  }
  const progress = (s, id) => s.g.tokens[id].reduce((a, b) => a + b, 0);
  const movable = (s, id) => s.g.tokens[id].map((pos, i) => i).filter(i => s.g.tokens[id][i] < FINISH);
  // how long the walk takes: a hop per space, a pause on ×2, then the capture and a moment to see where it landed
  const walk = m => (m.to - m.from) * MS.hop + (m.special === 'double' && m.to > m.base ? MS.bonus : 0);
  const moveTime = m => walk(m) + (m.captured.length ? MS.capture : 0) + MS.land;

  function phase(s, name, t, ms){ s.phase = name; s.g.at = t; s.total = name === 'nr_ask' || name === 'nr_pick' ? ms || 0 : 0; s.deadline = ms ? t + ms : null; }

  function next(s, t){
    const g = s.g, there = E.active(s);
    if(there.length < 2) return E.finish(s, there[0] ? there[0].id : null, 'left');
    if(g.qi + 1 >= g.qs.length){
      const best = Math.max(...there.map(p => progress(s, p.id))), top = there.filter(p => progress(s, p.id) === best);
      return E.finish(s, top.length === 1 ? top[0].id : null, 'questions');
    }
    const from = s.players.findIndex(p => p.id === s.turn);
    for(let i = 1; i <= s.players.length; i++){
      const at = (from + i) % s.players.length;
      if(!s.players[at].playing || s.players[at].gone) continue;
      if(from >= 0 && at <= from) g.lap++;
      s.turn = s.players[at].id;
      break;
    }
    g.qi++; s.round = g.qi + 1; g.guess = null; g.said = ''; g.roll = 0; g.move = null;
    phase(s, 'nr_ask', t, g.turns ? 0 : MS.ask);
  }

  function move(s, piece, t){
    const g = s.g, id = s.turn, mine = g.tokens[id], from = mine[piece], m = { id, piece, from, ...target(from, g.roll), captured:[] };
    mine[piece] = m.to;
    if(!SAFE.includes(m.to)) E.active(s).filter(p => p.id !== id).forEach(p => g.tokens[p.id].forEach((pos, i) => {
      if(pos === m.to){ g.tokens[p.id][i] = 0; m.captured.push({ id:p.id, piece:i }); g.captures[id]++; }
    }));
    g.move = m; g.last = m;
    E.active(s).forEach(p => { s.scores[p.id] = progress(s, p.id); });
    phase(s, 'nr_move', t, moveTime(m));
  }

  function answer(s, value, said, t){
    const g = s.g, right = value === g.qs[g.qi][1];
    g.guess = value; g.said = said;
    if(!right) return phase(s, 'nr_wrong', t, MS.wrong);
    g.correct[s.turn]++; g.roll = dice(t, g.qi);
    phase(s, 'nr_right', t, MS.right);
  }

  const rules = {
    // qs: [row in the question file, the right number]
    valid:(d, players) => Array.isArray(d.qs) && d.qs.length > 0 && d.qs.every(q => Array.isArray(q) && Number.isInteger(q[0]) && Number.isInteger(q[1])) && (players === undefined || players <= MAX),
    start(s, t, d){
      const pieces = d.pieces === 2 ? 2 : 1, each = v => Object.fromEntries(E.active(s).map(p => [p.id, typeof v === 'function' ? v() : v]));
      s.g = { qs:d.qs, pieces, turns:!!d.turns, label:String(d.label || ''), qi:-1, lap:1, tokens:each(() => Array(pieces).fill(0)), correct:each(0), captures:each(0), guess:null, said:'', roll:0, move:null, last:null, at:t };
      phase(s, 'nr_intro', t, MS.intro);
    },
    expire(s, at){
      const g = s.g;
      if(s.phase === 'nr_ask'){
        if(++s.idle >= E.active(s).length * 2) return E.finish(s, null, 'idle');
        answer(s, null, 'time', at);
      }
      else if(s.phase === 'nr_right') phase(s, 'nr_roll', at, MS.roll);
      else if(s.phase === 'nr_roll'){
        const open = movable(s, s.turn);
        if(open.length > 1) phase(s, 'nr_pick', at, g.turns ? 0 : MS.pick); else move(s, open[0], at);
      }
      else if(s.phase === 'nr_pick') move(s, movable(s, s.turn).sort((a, b) => g.tokens[s.turn][b] - g.tokens[s.turn][a])[0], at);     // nobody chose: the one in front goes
      else if(s.phase === 'nr_move' && g.tokens[g.move.id].every(p => p === FINISH) && E.active(s).some(p => p.id === g.move.id)) E.finish(s, g.move.id, 'home');
      else if(s.phase === 'nr_intro' || s.phase === 'nr_wrong' || s.phase === 'nr_move') next(s, at);
      else s.deadline = null;
    },
    apply(s, e, me){
      const d = e.data || {}, g = s.g;
      if(s.turn !== me.id || d.q !== g.qi) return;
      if(s.phase === 'nr_ask' && e.type === 'answer' && Number.isInteger(d.v) && d.v >= 0 && d.v <= 99){ s.idle = 0; answer(s, d.v, '', e.t); }
      else if(s.phase === 'nr_ask' && e.type === 'giveup'){ s.idle = 0; answer(s, null, 'pass', e.t); }
      else if(s.phase === 'nr_pick' && e.type === 'go' && movable(s, me.id).includes(d.piece)) move(s, d.piece, e.t);
    },
    leave(s, player, t){
      if(s.turn === player.id && s.phase !== 'nr_move' && s.phase !== 'nr_intro') next(s, t);
    }
  };
  E.register('nr', rules);
  if(node){ module.exports = { MS, FINISH, tile, target, dice, moveTime, rules }; return; }

  // ── screen ──
  const COLORS = ['#e74750','#2680e2','#d9a72e','#8e59d7'];
  const HOP = 340;                                         // the jump inside each hop, the rest is a short stand
  const slow = matchMedia('(prefers-reduced-motion: reduce)');
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const deck = () => window.NR_DECK || [];
  let loading = null, serial = 0, typed = '', typedFor = '', timer = null;

  // the questions and the look are only fetched when somebody opens a lobby or the board game
  function load(){
    if(!loading) loading = new Promise((done, fail) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'number-rally.css?v=1'; document.head.append(css);
      const js = document.createElement('script'); js.src = 'data/number-rally.js?v=1'; js.onload = done;
      js.onerror = () => { loading = null; js.remove(); css.remove(); fail(new Error('questions')); };
      document.head.append(js);
    });
    return loading;
  }

  const LISTS = [
    ['easy', 'Easy', q => q.level === 'Easy'], ['medium', 'Medium', q => q.level === 'Medium'], ['hard', 'Hard', q => q.level === 'Hard'],
    ['90s', '90s', q => q.year < 2000], ['modern', '2000 to today', q => q.year >= 2000],
    ['club', 'Clubs', q => q.type === 'Club'], ['country', 'National teams', q => q.type === 'International']
  ];
  const questions = (s, id) => { const list = LISTS.find(l => l[0] === id); return deck().map((q, i) => ({ q, i })).filter(x => root.roomEra.year(s.era, x.q.year) && (!list || list[2](x.q))); };
  const count = list => new Set(list.map(x => x.q.same)).size;

  function pawn(id){
    const g = 'nrp' + ++serial, c = COLORS[id];
    return `<svg viewBox="0 0 80 80" aria-hidden="true"><defs><linearGradient id="${g}p" x2=".85" y2="1"><stop stop-color="#fff" stop-opacity=".7"/><stop offset=".25" stop-color="${c}"/><stop offset=".95" stop-color="#111b18"/></linearGradient><linearGradient id="${g}r" x2="0" y2="1"><stop stop-color="#faf9df"/><stop offset=".36" stop-color="${c}"/><stop offset="1" stop-color="#14231d"/></linearGradient></defs>
      <ellipse cx="40" cy="69" rx="30" ry="8" fill="#080a09" opacity=".5"/><path d="M12 58 Q40 43 68 58 L68 65 Q40 83 12 65Z" fill="url(#${g}r)" stroke="#14281b" stroke-width="1.5"/><ellipse cx="40" cy="58" rx="28" ry="10" fill="url(#${g}p)" stroke="#fff" stroke-opacity=".45"/><path d="M24 55 C27 48 30 40 29 31 C15 23 15 6 29 3 Q40 -1 51 3 C65 6 65 23 51 31 C50 40 53 48 56 55 Q40 64 24 55Z" fill="url(#${g}p)" stroke="#182d20" stroke-width="1.4"/><path d="M28 8 Q40 2 53 10M29 34 Q40 40 51 34M25 50 Q40 55 55 50" fill="none" stroke="#fff" stroke-opacity=".52" stroke-width="1.8"/><circle cx="40" cy="19" r="10" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.6"/><path d="m40 13 5 4-2 6h-6l-2-6zM40 13v-4m5 8 4-2m-6 8 3 5m-9-5-3 5m1-11-4-2" fill="#fff" stroke="#fff" stroke-width=".6" opacity=".9"/></svg>`;
  }
  const seat = (s, id) => Math.max(0, s.players.findIndex(p => p.id === id)) % MAX;
  const token = (s, id, piece) => `<div class="token" style="--c:${COLORS[seat(s, id)]}">${pawn(seat(s, id))}<span class="piece-number">${s.g.pieces === 2 && piece !== null ? piece + 1 : ''}</span></div>`;

  // what the screen is showing inside a phase
  const since = (s, ui) => ui.now() - s.g.at;
  function step(s, ui){
    const t = since(s, ui);
    if(s.phase === 'nr_ask') return t < 920 && !slow.matches ? 'shirt' : 'ask';
    if(s.phase === 'nr_wrong') return t < 1800 ? 'told' : 'board';
    if(s.phase === 'nr_right') return 'told';
    if(s.phase === 'nr_roll') return t < 1370 ? 'rolling' : 'rolled';
    if(s.phase === 'nr_move'){ const w = walk(s.g.move); return t < w ? 'walk' : s.g.move.captured.length && t < w + MS.capture ? 'capture' : 'landed'; }
    return s.phase;
  }

  const PITCH = '<svg viewBox="0 0 200 290" aria-hidden="true"><rect x="12" y="10" width="176" height="270" rx="2"/><path d="M12 145H188M48 10V53H152V10M76 10V24H124V10M48 280V237H152V280M76 280V266H124V280M78 53a24 24 0 0 0 44 0M78 237a24 24 0 0 1 44 0M91 10V3H109V10M91 280V287H109V280"/><circle cx="100" cy="145" r="25"/><circle cx="100" cy="145" r="1.5" fill="currentColor"/><circle cx="100" cy="39" r="1.5" fill="currentColor"/><circle cx="100" cy="251" r="1.5" fill="currentColor"/></svg>';
  const SHIELD = '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="m12 2 8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5z"/><path d="m8 12 3 3 5-6" stroke="#c8ffe2" fill="none" stroke-width="2"/></svg>';

  function board(s, now, hud){
    const g = s.g, m = g.move, walking = s.phase === 'nr_move' && now !== 'landed';
    // while a piece is in the air it is drawn by fly(), not in its space
    const away = (id, i) => walking && (now === 'walk' && m.id === id && m.piece === i || m.captured.some(c => c.id === id && c.piece === i));
    const spot = {}, home = [], last = s.phase === 'nr_move' ? m : g.last;
    E.active(s).forEach(p => g.tokens[p.id].forEach((pos, i) => {
      if(walking && now === 'walk') { const c = m.captured.find(x => x.id === p.id && x.piece === i); if(c){ (spot[m.to] = spot[m.to] || []).push(token(s, p.id, i)); return; } }
      if(away(p.id, i)) return;
      if(pos === FINISH) home.push(token(s, p.id, i)); else (spot[pos] = spot[pos] || []).push(token(s, p.id, i));
    }));
    const aims = s.phase === 'nr_pick' ? movable(s, s.turn).map(i => target(g.tokens[s.turn][i], g.roll).to) : [];
    const cells = Array.from({ length:FINISH }, (_, i) => {
      const a = i / FINISH * Math.PI * 2 - Math.PI / 2, type = tile(i), here = spot[i] || [];
      const sign = i === 0 ? 'START' : type === 'safe' ? SHIELD : type === 'double' ? '×2' : type === 'shortcut' ? '+1' : i;
      return `<div class="cell ${type}${i === 0 ? ' start' : ''}${here.length ? ' occupied' : ''}${aims.includes(i) ? ' target' : ''}${last && now !== 'walk' && now !== 'capture' && last.to === i ? ' landed' : ''}" data-space="${i}" style="top:${50 + 42.5 * Math.sin(a)}%;left:${50 + 42.5 * Math.cos(a)}%"><span class="num">${i}</span><span class="symbol">${sign}</span><div class="token-stack">${here.join('')}</div></div>`;
    }).join('');
    return `<div id="nr-board" class="board"><div class="track"></div><div class="pitch">${PITCH}<div id="nr-pitchTitle"><b>GOAL</b><div id="nr-homeTokens">${home.join('')}</div></div>${hud ? `<div id="nr-boardHUD" class="board-hud">${hud}</div>` : ''}</div>${cells}</div>`;
  }

  function die(n, rolling){
    const pips = { 1:[4], 2:[0,8], 3:[0,4,8] }, [x, y] = { 1:[0,0], 2:[-90,0], 3:[0,-90] }[n];
    return `<div class="dice physical-die ${rolling ? 'tumbling' : 'settled'}" role="img" aria-label="${rolling ? 'Rolling' : n}" style="--rx:${x}deg;--ry:${y}deg;--endx:${720 + x}deg;--endy:${720 + y}deg"><div class="die-cube">${[['front',1],['back',1],['top',2],['bottom',2],['right',3],['left',3]].map(([side, v]) => `<div class="die-face ${side}">${Array.from({ length:9 }, (_, i) => `<span class="${pips[v].includes(i) ? 'pip-on' : ''}"></span>`).join('')}</div>`).join('')}</div></div>`;
  }

  function shirt(q, shown){
    const kit = { ...q.kit, num:shown ? q.num : null, label:esc(q.kit.label) }, svg = generateKitSVG(q.name, kit);
    return shown ? svg : svg.replace('</svg>', `<text x="170" y="273" font-size="124" font-family="Arial Black,Arial,sans-serif" font-weight="900" fill="${kit.letterColor || kit.accent || '#fff'}" text-anchor="middle" opacity=".9">?</text></svg>`);
  }

  const spaces = n => `${n} ${n === 1 ? 'space' : 'spaces'}`;
  const name = (s, id) => esc(s.players.find(p => p.id === id).name);
  const chip = (s, ui) => `<span id="nr-questionTurn" style="--player-color:${COLORS[seat(s, s.turn)]}">${ui.you(s.turn) ? 'Your turn' : `${name(s, s.turn)}'s turn`}</span>`;

  function scorebar(s, now){
    const there = E.active(s), m = s.g.move;
    // while the piece is still walking the card shows what it was
    const score = id => progress(s, id) + (now !== 'walk' ? 0 : id === m.id ? m.from - m.to : m.captured.filter(c => c.id === id).length * m.to);
    return `<div class="scorebar" style="--players:2;--all:${there.length}">${there.map(p => `<div class="score${p.id === s.turn ? ' active' : ''}" style="--c:${COLORS[seat(s, p.id)]}">${token(s, p.id, null)}<div class="score-label"><b>${esc(p.name)}</b><small>${score(p.id)} / ${FINISH * s.g.pieces}</small></div></div>`).join('')}</div>`;
  }
  const LEGEND = '<div class="legend"><span><i class="legend-safe"></i> Safe</span><span><i class="legend-double">×2</i> Double</span><span><i class="legend-short">+1</i> Shortcut</span><span><i class="legend-normal"></i> Capture</span></div>';

  function question(s, ui, now){
    const g = s.g, q = deck()[g.qs[g.qi][0]], told = now === 'told', right = s.phase === 'nr_right', mine = s.turn === ui.me;
    const key = `${ui.code}|${g.qi}|${g.at}`;
    if(typedFor !== key){ typedFor = key; typed = ''; }
    const pad = `<div class="number-display"><output id="nr-typed" class="${typed ? '' : 'placeholder'}">${typed || 'Number?'}</output><button type="button" data-fr="g" data-a="erase" aria-label="Delete last digit">⌫</button></div>
      <div class="number-pad">${Array.from({ length:10 }, (_, i) => (i + 1) % 10).map(n => `<button type="button" data-fr="g" data-a="d${n}">${n}</button>`).join('')}</div>
      <div class="guess-row"><button type="button" class="primary" id="nr-submitGuess" data-fr="g" data-a="guess"${typed ? '' : ' disabled'}>Guess</button><button type="button" class="secondary" id="nr-skip" data-fr="g" data-a="skip">Pass</button></div>`;
    const result = `<div class="answer-result ${right ? 'right-result' : 'wrong-result'}" role="status"><span class="result-icon">${right ? '✓' : '×'}</span><div><b>${right ? 'CORRECT' : g.said === 'pass' ? 'PASSED' : g.said === 'time' ? 'TIME IS UP' : 'WRONG ANSWER'}</b><strong>${right ? '#' : 'Correct: #'}${q.num}</strong></div></div>`;
    return `<div id="nr-questionPanel" class="question-panel${told ? right ? ' answer-correct' : ' answer-wrong' : ''}"><div class="full-question-head">${chip(s, ui)}</div>
      <div id="nr-kit" class="kit${told ? ' reveal' : ''}">${shirt(q, told)}</div><h2>${esc(q.name)}</h2><div id="nr-club">${esc(q.team)}</div><div id="nr-context">${esc(q.context)}</div>
      <div id="nr-action">${told ? result : mine ? pad : `<div class="nr-wait">${name(s, s.turn)} is guessing</div>`}</div></div>`;
  }

  function hud(s, ui, now){
    const g = s.g, m = g.move;
    if(now === 'rolling') return `${die(g.roll, true)}<div class="hud-label">Rolling…</div>`;
    if(now === 'rolled') return `${die(g.roll)}<div class="hud-count">+${g.roll}</div><div class="hud-label">Dice roll</div>`;
    if(now === 'nr_pick') return `${die(g.roll)}<div class="hud-count">+${g.roll}</div><div class="hud-label">${s.turn === ui.me ? 'Choose a piece' : `${name(s, s.turn)} is choosing`}</div>${s.turn === ui.me ? `<div class="hud-choice">${movable(s, s.turn).map(i => `<button type="button" data-fr="g" data-a="p${i}">Piece ${i + 1}</button>`).join('')}</div>` : ''}`;
    if(now === 'walk') return '<div id="nr-meter"></div>';
    if(now === 'capture') return '<div class="bonus-flash capture-flash"><div class="hud-label">CAPTURE!</div><div class="hud-count">BACK TO START</div></div>';
    if(now === 'landed') return `<div class="hud-label">${m.captured.length ? 'CAPTURE!' : m.to === FINISH ? 'GOAL!' : m.special === 'double' ? 'DOUBLE!' : m.special === 'shortcut' ? 'SHORTCUT!' : 'MOVED'}</div><div class="hud-count">${spaces(m.to - m.from)}</div>`;
    return '';
  }

  function event(s, now){
    const g = s.g, who = s.turn && s.players.some(p => p.id === s.turn) ? name(s, s.turn) : '';
    if(now === 'board') return `${who} stays put`;
    if(now === 'rolling' || now === 'rolled' || now === 'nr_pick') return `${who} rolled ${now === 'rolling' ? '…' : g.roll}`;
    if((now === 'capture' || now === 'landed') && g.move.captured.length) return `${[...new Set(g.move.captured.map(c => name(s, c.id)))].join(', ')} back to START`;
    return now === 'walk' ? `${who} is on the move` : '';
  }

  // ── pieces in the air ──
  const middle = (el, box) => { const a = el.getBoundingClientRect(), b = box.getBoundingClientRect(); return { x:a.x + a.width / 2 - b.x - box.clientLeft, y:a.y + a.height / 2 - b.y - box.clientTop }; };
  function orb(box, html, at, cls){
    const el = document.createElement('div');
    el.className = 'travelling-piece' + (cls || ''); el.innerHTML = html; el.style.left = at.x + 'px'; el.style.top = at.y + 'px';
    box.append(el);
    return el;
  }
  function burst(box, at, kind){
    const el = document.createElement('div');
    el.className = 'tile-burst ' + kind; el.style.left = at.x + 'px'; el.style.top = at.y + 'px';
    el.innerHTML = Array.from({ length:12 }, (_, k) => `<i style="--angle:${k * 30}deg;--delay:${k % 3 * 26}ms"></i>`).join('');
    box.append(el);
    setTimeout(() => el.remove(), 950);
  }

  // The whole walk is one animation that starts at the right moment, so a phone that joins late or redraws is never behind.
  function fly(box, s, ui, now){
    const g = s.g, m = g.move, late = since(s, ui), point = pos => middle(pos === FINISH ? box.querySelector('#nr-pitchTitle') : box.querySelector(`[data-space="${pos}"]`), box);
    if(now === 'walk'){
      const n = m.to - m.from, whole = walk(m), pts = Array.from({ length:n + 1 }, (_, k) => point(m.from + k)), start = k => k * MS.hop + (m.special === 'double' && m.to > m.base && k >= m.base - m.from ? MS.bonus : 0);
      const at = (p, up, size, t) => ({ transform:`translate(calc(-50% + ${p.x - pts[0].x}px),calc(-50% + ${p.y - pts[0].y - up}px)) scale(${size})`, offset:Math.min(1, t / whole), easing:'ease-in-out' });
      const frames = [at(pts[0], 0, 1, 0)];
      for(let k = 0; k < n; k++){
        const a = pts[k], b = pts[k + 1], t = start(k);
        if(k) frames.push(at(a, 0, 1, t));
        frames.push(at({ x:(a.x + b.x) / 2, y:(a.y + b.y) / 2 }, 16, 1.23, t + HOP * .48), at(b, 0, 1, t + HOP));
      }
      frames.push(at(pts[n], 0, 1, whole));
      const el = orb(box, token(s, m.id, m.piece), pts[0]);
      el.animate(frames, { duration:whole, fill:'both' }).currentTime = slow.matches ? whole : late;
      const meter = box.querySelector('#nr-meter'); let shown = -1, flashed = late > start(m.base - m.from);
      const draw = () => {
        const t = since(s, ui); let done = 0;
        while(done < n && t >= start(done) + HOP) done++;
        const atDouble = m.special === 'double' && m.to > m.base && done === m.base - m.from;
        if(atDouble && !flashed){ flashed = true; burst(box, pts[done], 'double'); meter.innerHTML = `<div class="bonus-flash"><div class="hud-label">DOUBLE!</div><div class="hud-count">+${m.to - m.base}</div></div>`; shown = done; }
        if(done === shown) return;
        shown = done;
        const bonus = done > m.base - m.from;
        meter.innerHTML = `<div class="hud-label">${bonus ? m.special === 'double' ? 'DOUBLE BONUS' : 'SHORTCUT BONUS' : `ROLLED ${g.roll}`}</div><div class="hud-count">${done} / ${bonus ? n : m.base - m.from}</div><div class="hud-steps">${Array.from({ length:n }, (_, k) => `<i class="${k < done ? 'active' : ''}"></i>`).join('')}</div>`;
        for(let k = 1; k <= done; k++){ const cell = box.querySelector(`[data-space="${m.from + k}"]`); if(cell) cell.classList.add('trail'); }
      };
      draw();
      return draw;
    }
    if(now === 'capture'){
      const from = point(m.to), to = point(0), dx = to.x - from.x, dy = to.y - from.y, passed = late - walk(m), at = (x, up, turn, size, offset) => ({ transform:`translate(calc(-50% + ${dx * x}px),calc(-50% + ${dy * x - up}px)) rotate(${turn}deg) scale(${size})`, offset });
      if(passed < 250) burst(box, from, 'capture');
      m.captured.forEach((c, k) => {
        orb(box, token(s, c.id, c.piece), from, ' captured-piece').animate([at(0, 0, 0, 1, 0), at(.18, 35, -20, 1.16, .26), at(.62, 58, 22, .92, .62), at(1, 0, 0, .82, 1)], { duration:slow.matches ? 10 : 820, delay:k * 90, easing:'ease-out', fill:'both' }).currentTime = Math.max(0, passed);
      });
    }
    if(now === 'landed' && m.to === FINISH && late - walk(m) < 250) burst(box, point(FINISH), 'double');
    return null;
  }

  root.RoomGames = root.RoomGames || {};
  root.RoomGames.nr = {
    name:'Number Rally',
    blurb:'The board game. Know the number, roll, race home.',
    ownScores:true, max:MAX, load,
    options(s, ui){
      const rules = ui.toggle('Length', [['one', 'Quick, 1 piece'], ['two', 'Classic, 2 pieces']], s.variant || 'one');
      if(!deck().length) return { rules, note:'Getting the shirts ready', options:[] };
      const lists = LISTS.map(([id, title]) => [id, title, `${count(questions(s, id))} shirts`, '']).filter(o => parseInt(o[2], 10) >= 60);
      return { rules, label:'Shirts', options:[['', 'Random', 'every shirt', ''], ...lists], note:s.chosen ? '' : `${count(questions(s))} shirts` };
    },
    async startData(s){
      await load();
      const same = new Set(), all = questions(s, s.chosen), list = LISTS.find(l => l[0] === s.chosen);
      const qs = shuffle(all.slice()).filter(x => !same.has(x.q.same) && same.add(x.q.same)).slice(0, 400).map(x => [x.i, x.q.num]);      // never the same shirt twice in a match
      return { qs, pieces:s.variant === 'two' ? 2 : 1, label:list ? list[1] : '' };
    },
    input:() => null,
    submit(){},
    action(a, s, ui){
      if(a === 'erase' || /^d\d$/.test(a)){
        typed = a === 'erase' ? typed.slice(0, -1) : typed.length < 2 ? typed + a[1] : typed;
        const out = document.getElementById('nr-typed');
        if(!out) return;
        out.textContent = typed || 'Number?'; out.classList.toggle('placeholder', !typed);
        document.getElementById('nr-submitGuess').disabled = !typed;
      }
      if(a === 'guess' && typed) ui.send('answer', { q:s.g.qi, v:Number(typed) });
      if(a === 'skip') ui.send('giveup', { q:s.g.qi });
      if(/^p\d$/.test(a)) ui.send('go', { q:s.g.qi, piece:Number(a[1]) });
    },
    sound:(s, ui) => s.phase === 'nr_ask' && s.turn === ui.me ? 'whistle' : s.phase === 'nr_right' ? 'right' : s.phase === 'nr_wrong' ? 'wrong' : '',
    state:(s, ui) => s.phase === 'over' ? '' : step(s, ui) + deck().length,
    render(s, ui){
      if(!deck().length){ load().catch(() => {}); return { panel:ui.ready('Getting the shirts ready') }; }
      const g = s.g, over = s.phase === 'over', now = over ? 'over' : step(s, ui), late = over ? 0 : Math.max(0, Math.round(since(s, ui)) - (now === 'ask' ? 920 : 0));
      const wrap = (stage, html) => `<div class="nr club" data-stage="${stage}" style="--late:-${late}ms"><section id="nr-game">${html}</section></div>`;
      if(over){
        const w = s.result.winner, there = s.players.filter(p => p.playing && !p.gone).sort((a, b) => (b.id === w) - (a.id === w) || progress(s, b.id) - progress(s, a.id));
        const why = { left:'Everyone else left', idle:'Nobody was playing', questions:'Every shirt has been used' }[s.result.reason] || '';
        const head = wrap('result', `<div class="winner"><div class="win-title">${w ? ui.you(w) ? 'You win!' : `${name(s, w)} wins!` : 'Match drawn'}</div>${why ? `<small>${why}</small>` : ''}</div>
          <div class="nr-table">${there.map(p => `<div style="--c:${COLORS[seat(s, p.id)]}">${token(s, p.id, null)}<b>${esc(p.name)}</b><span>${g.correct[p.id]} correct · ${g.captures[p.id]} ${g.captures[p.id] === 1 ? 'capture' : 'captures'}</span></div>`).join('')}</div>`);
        return { head, panel:wrap('board', `<div class="board-side">${board(s, 'over', '')}</div>`), over:true };
      }
      if(now === 'ask' || now === 'told') return { panel:wrap('question', question(s, ui, now)) };
      const intro = s.phase === 'nr_intro';
      const middleOf = intro ? `<div class="hud-label">Get ready</div><div class="hud-status">Know the number,<br>roll the die</div>` : hud(s, ui, now);
      const q = now === 'shirt' ? deck()[g.qs[g.qi][0]] : null;
      return { panel:wrap('board', `${scorebar(s, now)}<div class="board-side"><div class="board-top"><span>Round ${g.lap}</span><span id="nr-turnText">${intro ? g.label : ui.you(s.turn) ? 'Your turn' : `${name(s, s.turn)}'s turn`}</span></div>${board(s, now, middleOf)}${q ? `<div class="kit-intro"><div class="intro-shirt">${shirt(q)}</div><b>${esc(q.name)}</b></div>` : ''}${LEGEND}<div class="event" aria-live="polite">${intro ? '' : event(s, now)}</div></div>`) };
    },
    mounted(panel, s, ui){
      clearInterval(timer);
      const box = panel.querySelector('#nr-board'), shirtNow = panel.querySelector('.kit-intro');
      if(!box || s.phase === 'over') return;
      if(shirtNow) box.append(shirtNow);
      if(s.phase !== 'nr_move') return;
      const draw = fly(box, s, ui, step(s, ui));
      if(draw) timer = setInterval(() => { if(box.isConnected) draw(); else clearInterval(timer); }, 50);
    }
  };

  // a number key works like the pad
  document.addEventListener('keydown', e => {
    if(!document.getElementById('nr-typed') || e.metaKey || e.ctrlKey || e.altKey) return;
    const a = /^\d$/.test(e.key) ? 'd' + e.key : e.key === 'Backspace' ? 'erase' : e.key === 'Enter' ? 'guess' : '';
    const b = a && document.querySelector(`#nr-action [data-a="${a}"]`);
    if(b && !b.disabled){ e.preventDefault(); b.click(); }
  });
})(this);
