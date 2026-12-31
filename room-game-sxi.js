// Starting XI in a lobby: take turns naming the eleven who started. 30 seconds a turn.
// "lives": three each, a wrong name or a slow turn costs one. "clock": wrong names are free, a slow turn puts you out.
// Most players named wins.
(function(root){
  const node = typeof module !== 'undefined' && module.exports;
  const E = node ? require('./fup-room-engine.js') : root.FUPRoomEngine;
  const MS = { intro:4000, turn:30000 };

  const alive = s => E.active(s).filter(p => s.g.lives[p.id] > 0);

  function turnAfter(s, id){
    const i = s.players.findIndex(p => p.id === id);
    for(let n = 1; n <= s.players.length; n++){
      const p = s.players[(i + n) % s.players.length];
      if(p.playing && !p.gone && s.g.lives[p.id] > 0) return p.id;
    }
    return null;
  }

  function give(s, id, t){ s.turn = id; s.g.turnNo++; s.deadline = t + MS.turn; }

  function end(s){
    const there = E.active(s);
    const best = Math.max(0, ...there.map(p => s.scores[p.id]));
    const top = there.filter(p => s.scores[p.id] === best);
    E.finish(s, best && top.length === 1 ? top[0].id : null, 'count');
  }

  // after a turn that did not name anyone
  function moveOn(s, t){
    const left = alive(s);
    if(left.length >= 2) return give(s, turnAfter(s, s.turn), t);
    if(s.g.mode === 'clock' && left.length === 1 && !s.g.golden){
      const last = left[0].id;
      const rest = Math.max(0, ...E.active(s).filter(p => p.id !== last).map(p => s.scores[p.id]));
      if(s.scores[last] === rest){ s.g.golden = true; return give(s, last, t); }   // level: name one more to win
    }
    end(s);
  }

  const rules = {
    valid: d => typeof d.team === 'string' && Number.isInteger(d.n) && d.n > 0 && d.n <= 30,
    start(s, t, d){
      s.g = { team:d.team, title:String(d.title || ''), mode:d.mode === 'clock' ? 'clock' : 'lives', found:Array(d.n).fill(null), lives:{}, turnNo:0, golden:false };
      s.players.forEach(p => { s.g.lives[p.id] = s.g.mode === 'lives' ? 3 : 1; });
      s.phase = 'sxi_intro'; s.total = 0; s.deadline = t + MS.intro;
    },
    expire(s, at){
      if(s.phase === 'sxi_intro'){
        const there = E.active(s);
        if(there.length < 2) return E.finish(s, there[0] ? there[0].id : null, 'left');
        s.phase = 'sxi_turn'; s.total = MS.turn; s.round = 1;
        give(s, there[0].id, at);
      } else if(s.phase === 'sxi_turn'){
        if(s.g.mode === 'clock') s.g.lives[s.turn] = 0; else s.g.lives[s.turn]--;
        moveOn(s, at);
      } else s.deadline = null;
    },
    apply(s, e, me){
      const d = e.data || {};
      if(s.phase !== 'sxi_turn' || s.turn !== me.id || d.n !== s.g.turnNo) return;
      if(e.type === 'answer' && d.c === -1){                    // a name that is not in this team
        if(s.g.mode !== 'lives') return;
        s.g.lives[me.id]--;
        moveOn(s, e.t);
      } else if(e.type === 'answer'){
        if(!Number.isInteger(d.c) || s.g.found[d.c] !== null) return;
        s.g.found[d.c] = me.id; s.scores[me.id]++;
        if(s.g.golden) return E.finish(s, me.id, 'golden-goal');
        if(s.g.found.every(x => x !== null)) return end(s);
        give(s, turnAfter(s, me.id), e.t);
      } else if(e.type === 'giveup'){
        if(s.g.mode === 'clock') s.g.lives[me.id] = 0; else s.g.lives[me.id]--;
        moveOn(s, e.t);
      }
    },
    leave(s, player, t){
      if(s.phase !== 'sxi_turn') return;
      if(s.g.golden && s.turn === player.id) return end(s);
      if(s.turn === player.id) give(s, turnAfter(s, player.id), t);
    }
  };
  E.register('sxi', rules);
  if(node){ module.exports = { MS, rules }; return; }

  // ── screen ──
  const teamName = t => t.opponent === 'Team of the Tournament' ? `Team of the Tournament ${t.year}`
    : t.tournament === 'Premier League Winners' ? `${t.name} ${t.season}` : `${t.name} ${t.year}`;
  const find = id => SXI_TEAMS.find(t => t.id === id);
  const teams = era => SXI_TEAMS.filter(t => roomEra.year(era, t.year));

  function pitch(s, ui){
    const team = find(s.g.team), over = s.phase === 'over';
    const lines = [...document.querySelectorAll('#sxiPitch > :not(.sxi-pos)')].map(x => x.outerHTML).join('');
    const dots = team.starters.map((p, i) => {
      const by = s.g.found[i];
      if(by === null && !over) return `<div class="sxi-pos" style="left:${p.x}%;top:${p.y}%"><div class="sxi-pos-dot">${p.pos}</div></div>`;
      let kit = '';
      try { kit = generateKitSVG(p.name, typeof resolveStarterKit === 'function' ? resolveStarterKit(team.id, p) : null) || ''; } catch(e){}
      return `<div class="sxi-pos sxi-revealed${by === null ? ' missed' : by === ui.me ? ' mine' : ''}" style="left:${p.x}%;top:${p.y}%"><div class="sxi-pos-dot">${kit || p.pos}</div><div class="sxi-pos-name">${ui.esc(p.short)}</div></div>`;
    }).join('');
    return `<div class="sxi-pitch-wrap fr-pitch"><div class="sxi-pitch">${lines}${dots}</div></div>`;
  }

  const lives = (s, ui) => s.g.mode !== 'lives' ? '' : `<div class="fr-lives">${E.active(s).map(p =>
    `<span>${ui.who(p.id)}${[0, 1, 2].map(i => `<i class="${s.g.lives[p.id] > i ? '' : 'lost'}">${SXI_HEART_SVG}</i>`).join('')}</span>`).join('')}</div>`;

  root.RoomGames = root.RoomGames || {};
  root.RoomGames.sxi = {
    name:'Starting XI',
    blurb:'Name the eleven from a famous team.',
    deep:true,
    options(s, ui){
      const all = teams(s.era), team = all.find(t => t.id === s.chosen);
      const open = team ? team.tournament : String(s.chosen || '').startsWith('cat:') ? s.chosen.slice(4) : '';
      const base = { rules:ui.toggle('Rules', [['lives', 'Three lives'], ['clock', '30 second clock']], s.variant || 'lives'), label:open || 'Team', picked:team ? teamName(team) : open ? `Random · ${open}` : '' };
      if(!open) return { ...base, options:[['', 'Random'], ...[...new Set(all.map(t => t.tournament))].map(c => ['cat:' + c, c])] };
      return { ...base, options:[['', 'All tournaments'], ['cat:' + open, 'Random'], ...all.filter(t => t.tournament === open).sort((x, y) => y.year - x.year).map(t => [t.id, teamName(t)])] };
    },
    startData(s){
      const all = teams(s.era), pool = String(s.chosen || '').startsWith('cat:') ? all.filter(t => t.tournament === s.chosen.slice(4)) : all;
      const team = all.find(t => t.id === s.chosen) || pool[Math.floor(Math.random() * pool.length)];
      return { team:team.id, n:team.starters.length, title:teamName(team), mode:s.variant === 'clock' ? 'clock' : 'lives' };
    },
    input:(s, ui) => s.phase === 'sxi_turn' && s.turn === ui.me ? { placeholder:'Name a starter', mode:'text', button:'Submit' } : null,
    submit(value, s, ui){
      // the same name matching as the pass-and-play game
      const guess = sxiNorm(value), team = find(s.g.team);
      const at = team.starters.findIndex((p, i) => s.g.found[i] === null && p.aliases.some(a => sxiNorm(a) === guess));
      if(at >= 0){ ui.send('answer', { n:s.g.turnNo, c:at }); return; }
      if(team.starters.some(p => p.aliases.some(a => sxiNorm(a) === guess))){ ui.note('Already named'); return; }
      ui.wrong(); ui.note(s.g.mode === 'lives' ? 'Not in this team' : 'Not in this team. Try again.');
      if(s.g.mode === 'lives') ui.send('answer', { n:s.g.turnNo, c:-1 });
    },
    action(name, s, ui){
      if(name === 'stuck' && s.phase === 'sxi_turn' && s.turn === ui.me) ui.twoTaps(() => ui.send('giveup', { n:s.g.turnNo }));
    },
    sound:(s, ui) => s.phase === 'sxi_turn' && s.turn === ui.me ? 'whistle' : '',
    render(s, ui){
      const g = s.g, over = s.phase === 'over', mine = s.turn === ui.me;
      const title = ui.title('Starting XI', ui.esc(g.title));
      if(s.phase === 'sxi_intro') return { head:title, panel:`<div class="fr-turn">Take turns naming the starting eleven. ${g.mode === 'lives' ? 'A wrong name or a slow turn costs a life.' : 'A slow turn puts you out.'}</div>` };
      if(over){
        const w = s.result.winner;
        return { head:title, over:true, panel:ui.ending(w ? (w === ui.me ? 'You win the match' : `${ui.who(w)} wins the match`) : 'Match drawn',
          s.result.reason === 'left' ? 'Everyone else left' : `${g.found.filter(x => x !== null).length} of ${g.found.length} named`) + pitch(s, ui) };
      }
      const out = !(g.lives[ui.me] > 0);
      return { head:title + lives(s, ui),
        panel:ui.turn(s.turn, g.golden ? 'golden goal' : 'name a starter', out ? 'is thinking, you are out' : g.golden ? 'golden goal' : 'is thinking') + pitch(s, ui),
        actions:mine ? `<button type="button" class="fm-btn fm-call" data-fr="g" data-a="stuck">${ui.armed() ? 'Tap again to confirm' : g.mode === 'lives' ? 'Pass · costs a life' : 'Give up'}</button>` : '' };
    }
  };
})(this);
