// Journeyman in a lobby: one footballer, their clubs hidden. Take turns naming a club; passing moves on.
// When everyone passes in a row, or every club is found, whoever named most takes the round. Five rounds.
(function(root){
  const node = typeof module !== 'undefined' && module.exports;
  const E = node ? require('./fup-room-engine.js') : root.FUPRoomEngine;
  const MS = { intro:3000, turn:30000, result:8000 };
  const ROUNDS = 5;

  function turnAfter(s, id){
    const i = s.players.findIndex(p => p.id === id);
    for(let n = 1; n <= s.players.length; n++){
      const p = s.players[(i + n) % s.players.length];
      if(p.playing && !p.gone) return p.id;
    }
    return null;
  }

  function give(s, id, t){
    s.turn = id; s.g.turnNo++; s.deadline = t + MS.turn;
  }

  function nextRound(s, t){
    const there = E.active(s);
    if(there.length < 2) return E.finish(s, there[0] ? there[0].id : null, 'left');
    if(s.g.r + 1 >= s.g.list.length){
      const best = Math.max(...there.map(p => s.scores[p.id]));
      const top = there.filter(p => s.scores[p.id] === best);
      return E.finish(s, top.length === 1 ? top[0].id : null, 'rounds');
    }
    s.g.r++; s.round++;
    s.g.found = s.g.list[s.g.r][1].map(() => null);
    s.g.passes = 0; s.g.winner = null;
    s.g.starter = turnAfter(s, s.g.starter);
    s.phase = 'jm_turn'; s.total = MS.turn;
    give(s, s.g.starter, t);
  }

  function endRound(s, t){
    const counts = E.active(s).map(p => ({ id:p.id, n:s.g.found.filter(x => x === p.id).length }));
    const best = Math.max(0, ...counts.map(c => c.n));
    const top = counts.filter(c => c.n === best);
    s.g.winner = best && top.length === 1 ? top[0].id : null;
    if(s.g.winner) s.scores[s.g.winner]++;
    s.turn = null; s.phase = 'jm_result'; s.total = 0; s.deadline = t + MS.result;
  }

  function pass(s, t){
    if(++s.g.passes >= E.active(s).length) endRound(s, t);
    else give(s, turnAfter(s, s.turn), t);
  }

  const rules = {
    valid: d => Array.isArray(d.list) && d.list.length > 0 && d.list.every(x => Array.isArray(x) && typeof x[0] === 'string' && Array.isArray(x[1]) && x[1].length > 0),
    start(s, t, d){
      s.g = { list:d.list.slice(0, ROUNDS), r:-1, found:[], passes:0, turnNo:0, starter:null, winner:null, silent:0 };
      s.phase = 'jm_intro'; s.total = 0; s.deadline = t + MS.intro;
    },
    expire(s, at){
      if(s.phase === 'jm_intro' || s.phase === 'jm_result') nextRound(s, at);
      else if(s.phase === 'jm_turn'){
        if(++s.g.silent >= E.active(s).length * 3) return E.finish(s, null, 'idle');   // nobody is there
        pass(s, at);
      } else s.deadline = null;
    },
    apply(s, e, me){
      const d = e.data || {};
      if(s.phase !== 'jm_turn' || s.turn !== me.id || d.r !== s.g.r) return;
      if(e.type === 'answer'){
        if(!Number.isInteger(d.c) || s.g.found[d.c] !== null) return;
        s.g.found[d.c] = me.id; s.g.passes = 0; s.g.silent = 0;
        if(s.g.found.every(x => x !== null)) endRound(s, e.t);
        else give(s, turnAfter(s, me.id), e.t);
      } else if(e.type === 'giveup' && d.n === s.g.turnNo){
        s.g.silent = 0;
        pass(s, e.t);
      }
    },
    leave(s, player, t){
      if(s.phase === 'jm_turn' && s.turn === player.id) give(s, turnAfter(s, player.id), t);
    }
  };
  E.register('jm', rules);
  if(node){ module.exports = { MS, ROUNDS, rules }; return; }

  // ── screen ──
  const careers = era => { const fits = roomEra.player(era); return JM_PLAYERS.filter(p => fits(p.name)); };

  root.RoomGames = root.RoomGames || {};
  root.RoomGames.jm = {
    name:'Journeyman',
    blurb:'Name the clubs a footballer played for.',
    options:() => ({ note:`${ROUNDS} footballers. Take turns naming their clubs.` }),
    startData:s => ({ list:shuffle(careers(s.era).slice()).slice(0, ROUNDS).map(p => [p.name, [...new Set(p.clubs)]]) }),
    input:(s, ui) => s.phase === 'jm_turn' && s.turn === ui.me ? { placeholder:'Name a club', mode:'text', button:'Submit' } : null,
    submit(value, s, ui){
      // the same matching as the pass-and-play game, aliases included
      const guess = jmNorm(value), canon = JM_CLUB_ALIASES[guess] ? jmNorm(JM_CLUB_ALIASES[guess]) : null;
      const clubs = s.g.list[s.g.r][1];
      const c = clubs.findIndex((club, i) => s.g.found[i] === null && (jmNorm(club) === guess || (canon && jmNorm(club) === canon)));
      if(c < 0){ ui.wrong(); ui.note('Not a match. Try again.'); return; }
      ui.send('answer', { r:s.g.r, c });
    },
    action(name, s, ui){
      if(name === 'pass' && s.phase === 'jm_turn' && s.turn === ui.me) ui.send('giveup', { r:s.g.r, n:s.g.turnNo });
    },
    sound:(s, ui) => s.phase === 'jm_turn' && s.turn === ui.me ? 'whistle' : s.phase === 'jm_result' && s.g.winner === ui.me ? 'crowd' : '',
    render(s, ui){
      const g = s.g, over = s.phase === 'over';
      const head = ui.title('Journeyman', over || s.phase === 'jm_intro' ? `${ROUNDS} rounds` : `Round ${g.r + 1} of ${g.list.length}`);
      if(s.phase === 'jm_intro') return { head, panel:'<div class="jm-player-name">Get ready</div><div class="jm-hint">Take turns naming a club. Most clubs named wins the round.</div>' };
      if(over){
        const w = s.result.winner;
        return { head, over:true, panel:ui.ending(w ? (w === ui.me ? 'You win the match' : `${ui.who(w)} wins the match`) : 'Match drawn', s.result.reason === 'left' ? 'Everyone else left' : '') };
      }
      const [name, clubs] = g.list[g.r];
      const done = s.phase === 'jm_result', mine = s.turn === ui.me;
      const loans = (JM_PLAYERS.find(p => p.name === name) || {}).loanOnly || [];
      const chips = clubs.map((club, i) => {
        const by = g.found[i], logo = typeof CLUB_LOGOS !== 'undefined' && CLUB_LOGOS[club];
        if(by === null && !done) return `<div class="jm-club"><div class="jm-club-idx">${i + 1}</div><div class="jm-club-name hidden">?</div></div>`;
        return `<div class="jm-club found${by === null ? ' jm-missed' : ''}"><div class="jm-club-idx">${i + 1}</div>${logo ? `<img class="jm-crest" src="${ui.esc(logo)}" alt="" onerror="this.remove()">` : ''}<div class="jm-club-name">${ui.esc(club)}${loans.includes(club) ? '<span class="jm-loan-tag">(Loan)</span>' : ''}</div><span class="jm-result-tag">${by === null ? 'Missed' : ui.who(by)}</span></div>`;
      }).join('');
      const left = g.found.filter(x => x === null).length;
      const panel = `<div class="jm-player-name">${ui.esc(name)}</div><div class="jm-hint">${left} ${left === 1 ? 'club' : 'clubs'} to find</div>`
        + (done ? `<div class="cw-round-result${g.winner ? '' : ' tie'}">${g.winner ? (g.winner === ui.me ? 'Your round' : `Round to ${ui.who(g.winner)}`) : 'Round drawn'}</div>`
          : ui.turn(s.turn, 'name a club', 'is thinking'));
      return { head, panel, chips, actions:mine && !done ? '<button type="button" class="fm-btn fm-call" data-fr="g" data-a="pass">Pass</button>' : '' };
    }
  };
})(this);
