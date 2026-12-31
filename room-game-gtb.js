// Guess the Badge with friends. In a lobby everyone sees the same blurred badge and the first to name it scores, first to five wins.
// Passing one phone, the players take a badge each in turn, five each. Badges start easy and get harder.
(function(root){
  const node = typeof module !== 'undefined' && module.exports;
  const E = node ? require('./fup-room-engine.js') : root.FUPRoomEngine;
  const MS = { intro:3000, guess:25000, turn:25000, reveal:4500, clear:12000 };
  const TARGET = 5, EACH = 5, TRIES = 3;

  function next(s, t){
    const there = E.active(s), g = s.g, played = g.qi + 1;
    if(there.length < 2) return E.finish(s, there[0] ? there[0].id : null, 'left');
    const top = Math.max(...there.map(p => s.scores[p.id])), lead = there.filter(p => s.scores[p.id] === top);
    const enough = g.turns ? played >= EACH * there.length && played % there.length === 0 : top >= TARGET;
    if(enough && lead.length === 1) return E.finish(s, lead[0].id, 'target');
    if(played >= g.qs.length) return E.finish(s, lead.length === 1 ? lead[0].id : null, 'questions');
    g.qi++; g.misses = {}; g.winner = null;
    s.round++; s.turn = g.turns ? there[g.qi % there.length].id : null;
    s.phase = 'gtb_guess'; s.total = g.turns ? MS.turn : MS.guess; s.deadline = t + s.total;
  }

  function reveal(s, t){
    s.idle = s.g.winner || Object.keys(s.g.misses).length ? 0 : s.idle + 1;
    if(s.idle >= 4) return E.finish(s, null, 'idle');
    s.phase = 'gtb_reveal'; s.total = 0; s.deadline = t + MS.reveal;
  }
  const stuck = s => (s.g.turns ? s.players.filter(p => p.id === s.turn) : E.active(s)).every(p => s.g.misses[p.id] >= TRIES);

  const rules = {
    valid: d => Array.isArray(d.qs) && d.qs.length > 0 && d.qs.every(q => typeof q === 'string'),
    start(s, t, d){
      s.g = { qs:d.qs, turns:!!d.turns, label:String(d.label || ''), qi:-1, misses:{}, winner:null };
      s.phase = 'gtb_intro'; s.deadline = t + MS.intro;
    },
    expire(s, at){
      if(s.phase === 'gtb_guess') reveal(s, at);
      else if(s.phase === 'gtb_intro' || s.phase === 'gtb_reveal') next(s, at);
      else s.deadline = null;
    },
    apply(s, e, me){
      const d = e.data || {}, g = s.g;
      if(e.type === 'go' && g.turns && s.phase === 'gtb_reveal') return next(s, e.t);
      if(s.phase !== 'gtb_guess' || d.q !== g.qi || g.turns && s.turn !== me.id || g.misses[me.id] >= TRIES) return;
      if(e.type === 'answer' && d.name === g.qs[g.qi]){ s.scores[me.id]++; g.winner = me.id; return reveal(s, e.t); }
      if(e.type === 'answer') g.misses[me.id] = (g.misses[me.id] || 0) + 1;
      else if(e.type === 'giveup') g.misses[me.id] = TRIES;
      if(stuck(s)) reveal(s, e.t);
    },
    leave(s, player, t){
      if(s.phase === 'gtb_guess' && (s.g.turns ? s.turn === player.id : stuck(s))) reveal(s, t);
    }
  };
  E.register('gtb', rules);
  if(node){ module.exports = { MS, TARGET, EACH, TRIES, rules }; return; }

  // ── screen ──
  const countries = () => [...new Set(GTB_CLUBS.map(c => c.country))].map(name => ({ name, n:GTB_CLUBS.filter(c => c.country === name).length })).filter(c => c.n >= 12).sort((a, b) => b.n - a.n);
  const level = c => GTB_TIER1.has(c.name) ? 0 : GTB_TIER2.has(c.name) ? 1 : 2;
  const club = s => GTB_CLUBS.find(c => c.name === s.g.qs[s.g.qi]) || GTB_CLUBS[0];
  const flag = name => ({ England:'\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}', Spain:'\u{1F1EA}\u{1F1F8}', Italy:'\u{1F1EE}\u{1F1F9}', Germany:'\u{1F1E9}\u{1F1EA}', France:'\u{1F1EB}\u{1F1F7}', Netherlands:'\u{1F1F3}\u{1F1F1}', Portugal:'\u{1F1F5}\u{1F1F9}' }[name] || '');

  root.RoomGames = root.RoomGames || {};
  root.RoomGames.gtb = {
    name:'Guess the Badge',
    blurb:'Name the club from its badge.',
    options:() => ({ label:'Clubs from', options:[['', 'Random', 'clubs from everywhere', ''], ...countries().map(c => [c.name, c.name, `${c.n} badges`, flag(c.name)])] }),
    startData(s){
      const from = countries().find(c => c.name === s.chosen), all = GTB_CLUBS.filter(c => !from || c.country === from.name);
      const pick = (lv, n) => shuffle(all.filter(c => level(c) === lv)).slice(0, n);
      let qs = [...pick(0, 7), ...pick(1, 7), ...pick(2, 6)];
      if(qs.length < 20) qs = [...qs, ...shuffle(all.filter(c => !qs.includes(c))).sort((a, b) => level(a) - level(b)).slice(0, 20 - qs.length)];
      return { label:from ? from.name : '', qs:qs.map(c => c.name) };
    },
    input:(s, ui) => s.phase === 'gtb_guess' && !(s.g.misses[ui.me] >= TRIES) ? { placeholder:'Club name', mode:'text', button:'Guess' } : null,
    submit(value, s, ui){
      const guess = value.toLowerCase().replace(/[’‘`]/g, "'"), c = club(s);
      const right = (GTB_ALIASES[c.name] || [c.name.toLowerCase()]).includes(guess);
      if(!right) ui.wrong();
      ui.clear();
      ui.send('answer', { q:s.g.qi, name:right ? c.name : '' });
    },
    action(name, s, ui){
      if(name === 'stuck' && s.phase === 'gtb_guess') ui.twoTaps(() => ui.send('giveup', { q:s.g.qi }));
      if(name === 'go') ui.send('go');
    },
    sound:(s, ui) => s.phase === 'gtb_guess' ? 'whistle' : s.phase === 'gtb_reveal' && (ui.local ? s.g.winner : s.g.winner === ui.me) ? 'crowd' : '',
    // the country shows up as a hint once half the time is gone
    state:(s, ui) => s.phase === 'gtb_guess' && ui.left() < s.total / 2,
    render(s, ui){
      const g = s.g, tag = `${g.qi < 0 || s.phase === 'over' ? '' : `Badge ${g.qi + 1} · `}${g.turns ? `${EACH} each` : `first to ${TARGET}`}${g.label ? `<br>${ui.esc(g.label)}` : ''}`;
      const head = ui.title('Guess the Badge', tag);
      if(s.phase === 'gtb_intro') return { head, panel:ui.ready(g.turns ? 'Take turns. One badge each, three guesses.' : 'Everyone sees the same badge. First to name it gets the point.') };
      if(s.phase === 'over') return { head, panel:ui.won(), over:true };
      const c = club(s), guessing = s.phase === 'gtb_guess', left = TRIES - (g.misses[ui.me] || 0);
      const blur = guessing && !g.turns ? ` style="animation:rmClear ${MS.clear}ms linear -${Math.max(0, s.total - ui.left())}ms both"` : '';
      const card = `<div class="rm-badge"><img src="${c.badge}" alt="Mystery badge"${blur}></div>`;
      if(!guessing) return { head, panel:`${card}<div class="rm-answer">${ui.esc(c.name)}</div>${ui.point(g.winner, 1)}`, actions:ui.next() };
      return { head,
        panel:`${g.turns ? ui.turn(s.turn, 'name the club') : ''}${card}<div class="rm-hint">${this.state(s, ui) ? ui.esc(c.country) : ''}</div>${left > 0 ? `<div class="rm-tries">${left} ${left === 1 ? 'guess' : 'guesses'} left</div>` : '<div class="rm-tries">Out of guesses. Waiting for the others</div>'}`,
        actions:left > 0 ? `<button type="button" class="fm-btn fm-call" data-fr="g" data-a="stuck">${ui.armed() ? 'Tap again to give up' : 'Give up'}</button>` : '' };
    }
  };
})(this);
