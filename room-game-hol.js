// Higher or Lower with friends, with Who's Older and Who's Taller. Three lives each, a wrong answer costs one, the last player left wins.
// In a lobby everyone answers the same pair at once. Passing one phone, the players take a pair each in turn.
(function(root){
  const node = typeof module !== 'undefined' && module.exports;
  const E = node ? require('./fup-room-engine.js') : root.FUPRoomEngine;
  const MS = { intro:3000, guess:15000, turn:20000, reveal:4500 };
  const LIVES = 3;

  const alive = s => E.active(s).filter(p => !p.out);
  const truth = s => s.g.ps[s.g.qi + 1][1] - s.g.ps[s.g.qi][1];
  const right = (s, up) => truth(s) === 0 || (truth(s) > 0) === up;

  function next(s, t){
    const left = alive(s), g = s.g;
    if(E.active(s).length < 2) return E.finish(s, E.active(s)[0] ? E.active(s)[0].id : null, 'left');
    if(left.length === 1) return E.finish(s, left[0].id, 'standing');
    if(g.qi + 2 >= g.ps.length){
      const top = Math.max(...left.map(p => g.lives[p.id])), lead = left.filter(p => g.lives[p.id] === top);
      return E.finish(s, lead.length === 1 ? lead[0].id : null, 'questions');
    }
    g.qi++; g.picks = {}; g.ok = {};
    s.round++; s.turn = g.turns ? left[g.qi % left.length].id : null;
    s.phase = 'hol_guess'; s.total = g.turns ? MS.turn : MS.guess; s.deadline = t + s.total;
  }

  function reveal(s, t){
    const g = s.g, asked = g.turns ? alive(s).filter(p => p.id === s.turn) : alive(s);
    s.idle = asked.some(p => p.id in g.picks) ? 0 : s.idle + 1;
    if(s.idle >= 4) return E.finish(s, null, 'idle');
    asked.forEach(p => {
      g.ok[p.id] = p.id in g.picks && right(s, g.picks[p.id]);
      if(g.ok[p.id]) s.scores[p.id]++; else g.lives[p.id]--;
    });
    if(alive(s).every(p => g.lives[p.id] <= 0)) alive(s).forEach(p => { g.lives[p.id] = 1; });      // everyone at once: nobody is out, one more pair
    alive(s).forEach(p => { if(g.lives[p.id] <= 0) p.out = true; });
    s.phase = 'hol_reveal'; s.total = 0; s.deadline = t + MS.reveal;
  }

  const rules = {
    valid: d => Array.isArray(d.ps) && d.ps.length > 1 && d.ps.every(p => Array.isArray(p) && typeof p[0] === 'string' && Number.isFinite(p[1])),
    start(s, t, d){
      s.g = { ps:d.ps, cat:String(d.cat || ''), deck:String(d.deck || ''), turns:!!d.turns, qi:-1, picks:{}, ok:{}, lives:Object.fromEntries(E.active(s).map(p => [p.id, LIVES])) };
      s.phase = 'hol_intro'; s.deadline = t + MS.intro;
    },
    expire(s, at){
      if(s.phase === 'hol_guess') reveal(s, at);
      else if(s.phase === 'hol_intro' || s.phase === 'hol_reveal') next(s, at);
      else s.deadline = null;
    },
    apply(s, e, me){
      const d = e.data || {}, g = s.g;
      if(e.type === 'go' && g.turns && s.phase === 'hol_reveal') return next(s, e.t);
      if(e.type !== 'answer' || s.phase !== 'hol_guess' || d.q !== g.qi || typeof d.up !== 'boolean' || me.out || me.id in g.picks || g.turns && s.turn !== me.id) return;
      g.picks[me.id] = d.up;
      if(g.turns || alive(s).every(p => p.id in g.picks)) reveal(s, e.t);
    },
    leave(s, player, t){
      if(s.phase !== 'hol_guess') return;
      if(s.g.turns){ if(s.turn === player.id) next(s, t); }
      else if(!alive(s).length || alive(s).every(p => p.id in s.g.picks)) alive(s).length ? reveal(s, t) : next(s, t);
    }
  };
  E.register('hol', rules);
  if(node){ module.exports = { MS, LIVES, rules }; return; }

  // ── screen ──
  const DECKS = { legends:'Legends', era:'2000s era', modern:'Current players' };
  const STATS = () => HOL_SLOT_CATS.map(c => [c.key, c.label]);
  const decksFor = (cat, s) => Object.keys(DECKS).filter(d => holOpen(d, cat) && roomEra.has(s.era, d));
  const any = list => list[Math.floor(Math.random() * list.length)];
  const people = { wo:woPool, wt:wtPool };
  const PAIRS = 30;

  // a chain of players: each one is compared with the one before
  function chain(cat, deck){
    if(people[cat]){
      const pick = cat === 'wo' ? woPick : wtPick, out = [any(people[cat]())];
      for(let tries = 0; out.length < PAIRS && tries < 300; tries++){ const p = pick(out[out.length - 1]); if(!out.includes(p)) out.push(p); }
      return out.map(p => [p.n, cat === 'wo' ? -Date.parse(p.b) / 86400000 : p.ht]);
    }
    const out = [];
    shuffle(holDeck(deck).filter(p => holEligible(p, cat)).slice()).forEach(p => { const v = catValue(p, cat); if(out.length < PAIRS && !(out.length && out[out.length - 1][1] === v)) out.push([p.name, v]); });
    return out;
  }

  function face(s, i, show){
    const g = s.g, [name, value] = g.ps[i];
    if(people[g.cat]){
      const p = people[g.cat]().find(x => x.n === name) || { n:name };
      const now = deckCurrent().find(x => x.name === name);
      return { name, kit:generateKitSVG(name, now && now.kit), pos:p.pos, nat:`${p.fl || ''} ${p.nat || ''}`,
        num:!show ? '?' : g.cat === 'wt' ? displayHt(value) : woPlayerAge(p), under:show && g.cat === 'wo' ? woBday(p.b) : '', label:g.cat === 'wt' ? 'Height' : 'Years Old' };
    }
    const p = holDeck(g.deck).find(x => x.name === name) || {};
    return { name, kit:generateKitSVG(name, p.kit), pos:posName(p.pos), nat:p.nat, num:show ? value.toLocaleString() : '?', under:'', label:holLabel(g.cat) };
  }
  const card = (f, cls, extra) => `<div class="pcard${cls}"><div class="avatar">${f.kit || ''}</div><div class="pname">${esc(f.name)}</div><div class="ppos">${esc(f.pos || '')}</div><div class="pnat">${esc(f.nat || '')}</div>
    <div class="stat-block"><div class="stat-num${f.num === '?' ? ' hidden-num' : ''}">${f.num}</div>${f.under ? `<div class="pborn">${f.under}</div>` : ''}<div class="stat-lbl">${esc(f.label)}</div></div>${extra || ''}</div>`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
  const lives = (s, ui) => `<div class="fr-lives">${E.active(s).map(p => `<span style="${ui.seat(p.id)}">${ui.who(p.id)}${Array.from({ length:LIVES }, (_, i) => `<i class="${s.g.lives[p.id] > i ? '' : 'lost'}">${SXI_HEART_SVG}</i>`).join('')}</span>`).join('')}</div>`;
  const words = cat => cat === 'wo' ? ['Older', 'Younger'] : cat === 'wt' ? ['Taller', 'Shorter'] : ['Higher', 'Lower'];

  root.RoomGames = root.RoomGames || {};
  root.RoomGames.hol = {
    name:'Higher or Lower',
    blurb:'Three lives. The last one left wins.',
    ownScores:true,
    options(s){
      const list = STATS().filter(([key]) => decksFor(key, s).length).map(([key, label]) => [key, label, decksFor(key, s).map(d => DECKS[d]).join(' · '), `<img class="fr-pic" src="${HOL_SLOT_CATS.find(c => c.key === key).img}" alt="">`]);
      const now = !roomEra.has(s.era, 'modern') ? [] : [['wo', "Who's Older?", 'Current players', gameIcon('watch')], ['wt', "Who's Taller?", 'Current players', gameIcon('person')]];
      return { label:'Category', options:[['', 'Random', 'a random category', ''], ...list, ...now] };
    },
    startData(s){
      const keys = this.options(s).options.map(o => o[0]).filter(Boolean), cat = keys.includes(s.chosen) ? s.chosen : any(keys);
      const deck = people[cat] ? '' : any(decksFor(cat, s));
      return { cat, deck, ps:chain(cat, deck) };
    },
    input:() => null,
    submit(){},
    action(name, s, ui){
      if(name === 'go') ui.send('go');
      if((name === 'up' || name === 'down') && s.phase === 'hol_guess' && !(ui.me in s.g.picks)) ui.send('answer', { q:s.g.qi, up:name === 'up' });
    },
    sound(s, ui){
      if(s.phase === 'hol_guess') return s.round === 1 ? 'whistle' : '';
      if(s.phase !== 'hol_reveal') return '';
      const ok = ui.local ? Object.values(s.g.ok)[0] : s.g.ok[ui.me];
      return ok === undefined ? '' : ok ? 'right' : 'wrong';
    },
    render(s, ui){
      const g = s.g, name = g.cat === 'wo' ? "Who's Older?" : g.cat === 'wt' ? "Who's Taller?" : 'Higher or Lower';
      const head = ui.title(name, people[g.cat] ? '' : `${esc(holLabel(g.cat))} · ${DECKS[g.deck] || ''}`) + (s.phase === 'over' ? '' : lives(s, ui));
      if(s.phase === 'hol_intro') return { head, panel:ui.ready(g.turns ? 'Take turns. A wrong answer costs a life, last one left wins.' : 'Everyone answers at once. A wrong answer costs a life, last one left wins.') };
      if(s.phase === 'over') return { head, panel:ui.won(), over:true };
      const guessing = s.phase === 'hol_guess', me = s.players.find(p => p.id === ui.me), mine = ui.me in g.picks, [up, down] = words(g.cat);
      const shown = ui.local ? Object.values(g.ok)[0] : g.ok[ui.me];
      const flash = guessing || shown === undefined ? '' : shown ? ' flash-correct' : ' flash-wrong';
      const buttons = guessing && !mine && !me.out ? `<div class="btns"><button type="button" class="btn btn-higher" data-fr="g" data-a="up">▲ ${up}</button><button type="button" class="btn btn-lower" data-fr="g" data-a="down">▼ ${down}</button></div>` : '';
      let line = '';
      if(guessing) line = g.turns ? ui.turn(s.turn, 'your pair') : me.out ? '<div class="rm-tries">You are out. Watch who wins</div>' : mine ? '<div class="rm-tries">Locked in. Waiting for the others</div>' : '';
      else line = `<div class="rm-picks">${E.active(s).filter(p => p.id in g.ok).map(p => `<span class="${g.ok[p.id] ? 'ok' : 'no'}">${ui.who(p.id)}<b>${p.id in g.picks ? (g.picks[p.id] ? up : down) : 'No answer'}</b></span>`).join('')}</div>`;
      return { head, panel:`${g.turns && guessing ? line : ''}<div class="hol-look"><div class="arena">${card(face(s, g.qi, true), flash)}<div class="vs">VS</div>${card(face(s, g.qi + 1, !guessing), flash, buttons)}</div></div>${g.turns && guessing ? '' : line}`, actions:guessing ? '' : ui.next() };
    }
  };
})(this);
