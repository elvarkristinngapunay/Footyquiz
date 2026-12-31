// Top 10 in a lobby: take turns naming the hidden list. A right name scores, a wrong one passes the turn.
// 30 seconds a turn. Ends when all are named, after three rounds with nothing, or when the host reveals it.
(function(root){
  const node = typeof module !== 'undefined' && module.exports;
  const E = node ? require('./fup-room-engine.js') : root.FUPRoomEngine;
  const MS = { intro:4000, turn:30000 };

  function turnAfter(s, id){
    const i = s.players.findIndex(p => p.id === id);
    for(let n = 1; n <= s.players.length; n++){
      const p = s.players[(i + n) % s.players.length];
      if(p.playing && !p.gone) return p.id;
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

  function miss(s, t){
    if(++s.g.misses >= E.active(s).length * 3) return end(s);
    give(s, turnAfter(s, s.turn), t);
  }

  const rules = {
    valid: d => typeof d.id === 'string' && typeof d.stat === 'string' && Number.isInteger(d.n) && d.n > 0 && d.n <= 30,
    start(s, t, d){
      s.g = { id:d.id, stat:d.stat, title:String(d.title || ''), found:Array(d.n).fill(null), misses:0, turnNo:0 };
      s.phase = 't10_intro'; s.total = 0; s.deadline = t + MS.intro;
    },
    expire(s, at){
      if(s.phase === 't10_intro'){
        const there = E.active(s);
        if(there.length < 2) return E.finish(s, there[0] ? there[0].id : null, 'left');
        s.phase = 't10_turn'; s.total = MS.turn; s.round = 1;
        give(s, there[0].id, at);
      } else if(s.phase === 't10_turn') miss(s, at);
      else s.deadline = null;
    },
    apply(s, e, me){
      const d = e.data || {};
      if(s.phase !== 't10_turn') return;
      if(e.type === 'giveup' && d.all){ if(E.hostOf(s) === me) end(s); return; }
      if(s.turn !== me.id || d.n !== s.g.turnNo) return;
      if(e.type === 'giveup' || (e.type === 'answer' && d.c === -1)) miss(s, e.t);
      else if(e.type === 'answer'){
        if(!Number.isInteger(d.c) || s.g.found[d.c] !== null) return;
        s.g.found[d.c] = me.id; s.scores[me.id]++; s.g.misses = 0;
        if(s.g.found.every(x => x !== null)) return end(s);
        give(s, turnAfter(s, me.id), e.t);
      }
    },
    leave(s, player, t){
      if(s.phase === 't10_turn' && s.turn === player.id) give(s, turnAfter(s, player.id), t);
    }
  };
  E.register('t10', rules);
  if(node){ module.exports = { MS, rules }; return; }

  // ── screen ──
  // this season, recent years and transfer fees are today's football; the all-time lists go with the other two eras
  const recent = (id, stat) => ['now','last3','records','transfers'].includes(id) || stat === 'signings';
  const comps = era => Object.keys(TOP10_DATA).filter(id => stats(id, era).length);
  const stats = (id, era) => Object.keys(T10_STAT_META).filter(k => TOP10_DATA[id][k] && Array.isArray(TOP10_DATA[id][k].players) && (recent(id, k) ? roomEra.has(era, 'modern') : roomEra.has(era, 'legends') || roomEra.has(era, 'era')));
  const listOf = g => TOP10_DATA[g.id][g.stat];
  const matches = (p, norm) => t10Norm(p.name) === norm || (p.aliases || []).some(a => t10Norm(a) === norm);
  // the coloured tag from the Top 10 menu (UCL, PL, ...)
  const badge = id => { const el = document.querySelector(`#top10Screen .t10-league-card[onclick*="'${id}'"] .t10-badge`); return el ? el.outerHTML : ''; };
  const value = (g, p) => g.stat === 'signings' ? `€${p.value}M` : p.value;

  root.RoomGames = root.RoomGames || {};
  root.RoomGames.t10 = {
    name:'Top 10',
    blurb:'Take turns filling a hidden top ten.',
    deep:true,
    options(s){
      const [id, stat] = String(s.chosen || '').split('|');
      if(!comps(s.era).includes(id)) return { label:'Competition', options:[['', 'Random', 'any competition', ''], ...comps(s.era).map(k => [k, TOP10_DATA[k].name, stats(k, s.era).map(x => TOP10_DATA[k][x].label).join(' · '), badge(k)])] };
      const name = TOP10_DATA[id].name;
      return { label:name, picked:stat ? TOP10_DATA[id][stat].label : `Random · ${name}`, options:[['', 'All competitions'], [id, 'Random list'], ...stats(id, s.era).map(k => [`${id}|${k}`, TOP10_DATA[id][k].label])] };
    },
    startData(s){
      const any = list => list[Math.floor(Math.random() * list.length)];
      let [id, stat] = String(s.chosen || '').split('|');
      if(!comps(s.era).includes(id)) id = any(comps(s.era));
      if(!stats(id, s.era).includes(stat)) stat = any(stats(id, s.era));
      return { id, stat, n:TOP10_DATA[id][stat].players.length, title:`${TOP10_DATA[id].name} · ${TOP10_DATA[id][stat].label}` };
    },
    input:(s, ui) => s.phase === 't10_turn' && s.turn === ui.me ? { placeholder:'Name one', mode:'text', button:'Submit' } : null,
    submit(typed, s, ui){
      // the same name matching as the pass-and-play game, "close but no" notes included
      const norm = t10Norm(typed), list = listOf(s.g);
      const at = list.players.findIndex((p, i) => s.g.found[i] === null && matches(p, norm));
      if(at >= 0){ ui.send('answer', { n:s.g.turnNo, c:at }); return; }
      if(list.players.some(p => matches(p, norm))){ ui.note('Already named'); return; }
      const trap = (list.traps || []).find(p => matches(p, norm));
      if(trap){ $('frInput').value = ''; ui.note(String(trap.note).replace(/<[^>]*>/g, '')); return; }
      ui.wrong();
      ui.send('answer', { n:s.g.turnNo, c:-1 });
    },
    action(name, s, ui){
      if(s.phase !== 't10_turn') return;
      if(name === 'pass' && s.turn === ui.me) ui.send('giveup', { n:s.g.turnNo });
      if(name === 'reveal') ui.twoTaps(() => ui.send('giveup', { all:true }));
    },
    sound:(s, ui) => s.phase === 't10_turn' && s.turn === ui.me ? 'whistle' : '',
    render(s, ui){
      const g = s.g, over = s.phase === 'over', mine = s.turn === ui.me;
      const title = ui.title('Top 10', ui.esc(g.title));
      if(s.phase === 't10_intro') return { head:title, panel:'<div class="fr-turn">Take turns. A right name scores, a wrong one passes the turn.</div>' };
      const rows = listOf(g).players.map((p, i) => {
        const by = g.found[i];
        if(by === null && !over) return `<div class="t10-slot"><div class="t10-slot-num">${i + 1}</div><div class="t10-slot-bar"></div></div>`;
        return `<div class="t10-slot ${by === null ? 'revealed' : 'found'}"${by === null ? '' : ` style="${ui.seat(by)}"`}><div class="t10-slot-num">${i + 1}</div>${t10BadgeHtml(p.club || p.name)}<div class="t10-slot-name">${ui.esc(p.name)}</div><div class="fr-by">${by === null ? 'Missed' : ui.who(by)}</div><div class="t10-slot-val">${ui.esc(String(value(g, p)))}</div></div>`;
      }).join('');
      if(over){
        const w = s.result.winner;
        return { head:title, over:true, chips:rows, panel:ui.ending(w ? (w === ui.me ? 'You win the match' : `${ui.who(w)} wins the match`) : 'Match drawn', s.result.reason === 'left' ? 'Everyone else left' : '') };
      }
      const host = E.hostOf(s).id === ui.me;
      return { head:title, panel:ui.turn(s.turn, 'name one', 'is thinking'), chips:rows,
        actions:(mine ? '<button type="button" class="fm-btn fm-call" data-fr="g" data-a="pass">Pass</button>' : '')
          + (host ? `<button type="button" class="fm-btn" data-fr="g" data-a="reveal">${ui.armed() ? 'Tap again to reveal' : 'Reveal the list and finish'}</button>` : '') };
    }
  };
  const $ = id => document.getElementById(id);
})(this);
