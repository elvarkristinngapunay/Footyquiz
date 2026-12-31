// Career Path with friends: one mystery player, the clubs open one at a time, and naming the player early is worth more.
// In a lobby everyone races on the same clock. Passing one phone, the players take turns: a wrong name or a pass opens the next club for the other.
(function(root){
  const node = typeof module !== 'undefined' && module.exports;
  const E = node ? require('./fup-room-engine.js') : root.FUPRoomEngine;
  const MS = { intro:3000, step:7000, last:12000, turn:20000, reveal:5000 };
  const TARGET = 15;

  const clubs = s => s.g.qs[s.g.qi][1];
  const worth = s => Math.max(1, clubs(s) - (s.g.shown - 1));                    // the same points as playing alone

  function clock(s, t){
    s.total = s.g.turns ? MS.turn : s.g.shown < clubs(s) ? MS.step : MS.last;
    s.deadline = t + s.total;
  }
  function next(s, t){
    const there = E.active(s), g = s.g;
    if(there.length < 2) return E.finish(s, there[0] ? there[0].id : null, 'left');
    const top = Math.max(...there.map(p => s.scores[p.id])), lead = there.filter(p => s.scores[p.id] === top);
    if(top >= TARGET && lead.length === 1) return E.finish(s, lead[0].id, 'target');
    if(g.qi + 1 >= g.qs.length) return E.finish(s, lead.length === 1 ? lead[0].id : null, 'questions');
    g.qi++; g.shown = 1; g.tried = {}; g.acted = false; g.winner = null; g.points = 0;
    s.round++; s.turn = g.turns ? there[g.qi % there.length].id : null;
    s.phase = 'cp_guess'; clock(s, t);
  }
  function reveal(s, t){
    s.idle = s.g.acted ? 0 : s.idle + 1;
    if(s.idle >= 3) return E.finish(s, null, 'idle');
    s.phase = 'cp_reveal'; s.total = 0; s.deadline = t + MS.reveal;
  }
  // nobody got it with the clubs that are showing
  function open(s, t){
    if(s.g.shown >= clubs(s)) return reveal(s, t);
    s.g.shown++; s.g.tried = {}; clock(s, t);
  }
  function miss(s, id, t){
    const there = E.active(s), g = s.g;
    g.tried[id] = true;
    if(!g.turns){ if(there.every(p => g.tried[p.id])) open(s, t); return; }
    const at = there.findIndex(p => p.id === id), after = there[(at + 1) % there.length].id;
    if(g.shown < clubs(s)) open(s, t);
    else if(there.every(p => g.tried[p.id])) return reveal(s, t);                 // with every club open, each player has had a last go
    else clock(s, t);
    s.turn = after;
  }

  const rules = {
    valid: d => Array.isArray(d.qs) && d.qs.length > 0 && d.qs.every(q => Array.isArray(q) && typeof q[0] === 'string' && Number.isInteger(q[1]) && q[1] > 0),
    start(s, t, d){
      s.g = { qs:d.qs, turns:!!d.turns, qi:-1, shown:0, tried:{}, acted:false, winner:null, points:0 };
      s.phase = 'cp_intro'; s.deadline = t + MS.intro;
    },
    expire(s, at){
      if(s.phase === 'cp_guess') s.g.turns ? miss(s, s.turn, at) : open(s, at);
      else if(s.phase === 'cp_intro' || s.phase === 'cp_reveal') next(s, at);
      else s.deadline = null;
    },
    apply(s, e, me){
      const d = e.data || {}, g = s.g;
      if(e.type === 'go' && g.turns && s.phase === 'cp_reveal') return next(s, e.t);
      if(s.phase !== 'cp_guess' || d.q !== g.qi || d.c !== g.shown || g.turns && s.turn !== me.id || g.tried[me.id]) return;
      if(e.type !== 'answer' && e.type !== 'giveup') return;
      g.acted = true;
      if(e.type === 'answer' && d.name === g.qs[g.qi][0]){
        g.points = worth(s); g.winner = me.id; s.scores[me.id] += g.points;
        return reveal(s, e.t);
      }
      miss(s, me.id, e.t);
    },
    leave(s, player, t){
      if(s.phase !== 'cp_guess') return;
      if(s.g.turns){ if(s.turn === player.id){ s.turn = E.active(s)[0].id; clock(s, t); } }
      else if(E.active(s).every(p => s.g.tried[p.id])) open(s, t);
    }
  };
  E.register('cp', rules);
  if(node){ module.exports = { MS, TARGET, rules }; return; }

  // ── screen ──
  const pool = era => { const fits = roomEra.player(era); return CAREER_PATH_PLAYERS.filter(p => fits(p.name)); };
  const player = s => CAREER_PATH_PLAYERS.find(p => p.name === s.g.qs[s.g.qi][0]) || CAREER_PATH_PLAYERS[0];
  function rows(s, ui, all){
    return `<div class="cp-rows">${player(s).clubs.map((c, i) => i < s.g.shown || all
      ? `<div class="cp-row"><i>${i + 1}</i>${CLUB_LOGOS[c.club] ? `<img src="${CLUB_LOGOS[c.club]}" alt="">` : '<span class="cp-dot"></span>'}<div><b>${ui.esc(c.club)}</b><small>${ui.esc(c.years || '')}</small></div></div>`
      : `<div class="cp-row off"><i>${i + 1}</i><span class="cp-dot">?</span></div>`).join('')}</div>`;
  }

  root.RoomGames = root.RoomGames || {};
  root.RoomGames.cp = {
    name:'Career Path',
    blurb:'Name the player from the clubs.',
    options:s => ({ note:`${pool(s.era).length} mystery players` }),
    startData:s => ({ qs:shuffle(pool(s.era).slice()).slice(0, 25).map(p => [p.name, p.clubs.length]) }),
    input:(s, ui) => s.phase === 'cp_guess' && !s.g.tried[ui.me] ? { placeholder:'Player name', mode:'text', button:'Guess' } : null,
    submit(value, s, ui){
      const guess = cpNormalize(value), p = player(s);
      if(!guess) return;
      const right = cpNormalize(p.name) === guess || (p.aliases || []).some(a => cpNormalize(a) === guess);
      if(!right) ui.wrong();
      ui.clear();
      ui.send('answer', { q:s.g.qi, c:s.g.shown, name:right ? p.name : '' });
    },
    action(name, s, ui){
      if(name === 'pass' && s.phase === 'cp_guess') ui.send('giveup', { q:s.g.qi, c:s.g.shown });
      if(name === 'go') ui.send('go');
    },
    sound:(s, ui) => s.phase === 'cp_guess' && s.g.shown === 1 ? 'whistle' : s.phase === 'cp_reveal' && (ui.local ? s.g.winner : s.g.winner === ui.me) ? 'crowd' : '',
    render(s, ui){
      const g = s.g, head = ui.title('Career Path', `${g.qi < 0 || s.phase === 'over' ? '' : `Player ${g.qi + 1} · `}first to ${TARGET} points`);
      if(s.phase === 'cp_intro') return { head, panel:ui.ready(g.turns ? 'Take turns. A wrong name or a pass opens the next club for the other player.' : 'The clubs open one at a time. Name the player first, early names score more.') };
      if(s.phase === 'over') return { head, panel:ui.won(), over:true };
      if(s.phase === 'cp_reveal') return { head, panel:`<div class="cp-answer${g.winner ? ' right' : ''}"><div class="cp-answer-kit">${generateKitSVG(player(s).name) || ''}</div><div class="cp-answer-txt"><span>${g.winner ? '✓ CORRECT!' : 'The answer was'}</span><b>${ui.esc(player(s).name)}</b></div></div>${ui.point(g.winner, g.points)}${rows(s, ui, true)}`, actions:ui.next() };
      const n = worth(s), out = g.tried[ui.me];
      return { head:`${head}${g.turns ? ui.turn(s.turn, 'who is it?') : ''}<div class="rm-worth">Worth <b>${n}</b> ${n === 1 ? 'point' : 'points'}</div>${out ? '<div class="rm-tries">Wait for the next club</div>' : ''}`,
        panel:rows(s, ui),
        actions:out ? '' : `<button type="button" class="fm-btn fm-call" data-fr="g" data-a="pass">${g.turns ? 'Pass' : 'Skip to the next club'}</button>` };
    }
  };
})(this);
