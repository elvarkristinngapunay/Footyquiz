// Rules for Under Pressure rooms (play with a code). The server only keeps an ordered, time-stamped
// list of moves; every phone replays it through this file and reaches the same state, so no one phone
// keeps the score. Times are the server's, in ms. `cat` supplies cap(key) and has(key, name).
// The lobby is shared: whoever made it is the host and is the only one who can choose and start a game. Under Pressure is built in; other games
// register their own start/apply/expire/leave with register(key, rules).
(function(root){
  const MS = { intro:4000, turn:30000, bid:30000, ready:20000, attempt:30000, rush:60000, collect:4000, raisePause:6000, rushPause:10000 };
  const TARGET = 5, MAX_PLAYERS = 8, MODES = ['lms','raise','rush'], ERAS = ['legends','era','modern'];

  const games = {};
  const register = (key, rules) => { games[key] = rules; };

  const initial = () => ({ phase:'lobby', owner:null, cap:MAX_PLAYERS, era:'', stage:'gather', surprise:false, game:'fup', variant:null, g:null, total:0, mode:'lms', chosen:null, players:[], keys:[], seed:0, key:null, round:0,
    scores:{}, turn:null, bid:0, bidder:null, caller:null, named:[], lists:{}, golden:false, idle:0, deadline:null, result:null });

  const find = (s, id) => s.players.find(p => p.id === id);
  const active = s => s.players.filter(p => p.playing && !p.gone);
  const alive = s => active(s).filter(p => !p.out);
  const countFor = (s, id) => s.named.filter(n => n.by === id).length;
  // the maker of the lobby; while they are away, whoever has been there longest
  const hostOf = s => find(s, s.owner) && !find(s, s.owner).gone ? find(s, s.owner) : s.players.find(p => !p.gone) || null;

  function after(s, id){
    const order = s.players, from = order.findIndex(p => p.id === id);
    for(let i = 1; i <= order.length; i++){
      const p = order[(from + i) % order.length];
      if(p.playing && !p.gone && !p.out) return p.id;
    }
    return null;
  }

  function shuffled(list, seed){
    const out = list.slice();
    let x = seed >>> 0 || 1;
    for(let i = out.length - 1; i > 0; i--){
      x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
      const j = x % (i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // The chosen category first, then every other one once before any repeats.
  function categoryFor(s, round){
    const first = s.keys.includes(s.chosen) ? s.chosen : shuffled(s.keys, s.seed)[0];
    const order = [first, ...shuffled(s.keys.filter(k => k !== first), s.seed)];
    return order[(round - 1) % order.length];
  }

  function finish(s, winner, reason){
    s.phase = 'over'; s.deadline = null; s.turn = null; s.total = 0; s.result = { winner, reason };
  }

  function newRound(s, at){
    const there = active(s);
    if(there.length < 2) return finish(s, there[0] ? there[0].id : null, 'left');
    s.round++;
    s.key = categoryFor(s, s.round);
    s.players.forEach(p => { p.out = false; });
    Object.assign(s, { phase:'intro', turn:there[(s.round - 1) % there.length].id, bid:0, bidder:null, caller:null,
      named:[], lists:{}, golden:false, result:null, deadline:at + MS.intro });
  }

  function award(s, winner, reason, at, pause){
    if(winner) s.scores[winner] = (s.scores[winner] || 0) + 1;
    if(winner && s.scores[winner] >= TARGET) return finish(s, winner, reason);
    s.phase = 'result'; s.turn = null; s.result = { winner, reason }; s.deadline = at + pause;
  }

  function knockOut(s, at){
    if(s.golden) return finish(s, null, 'golden');
    const loser = find(s, s.turn);
    if(loser) loser.out = true;
    const left = alive(s);
    if(!left.length) return finish(s, null, 'left');
    if(left.length === 1){
      const last = left[0].id;
      if(!loser || loser.gone || countFor(s, last) > countFor(s, loser.id)) return finish(s, last, 'standing');
      s.golden = true; s.turn = last; s.deadline = at + MS.turn;      // level: name one more to win
      return;
    }
    s.turn = after(s, s.turn); s.deadline = at + MS.turn;
  }

  function scoreRush(s, at){
    const counts = active(s).map(p => ({ id:p.id, n:(s.lists[p.id] || []).length }));
    const best = Math.max(0, ...counts.map(c => c.n));
    const top = counts.filter(c => c.n === best);
    s.idle = best ? 0 : s.idle + 1;
    if(s.idle >= 3) return finish(s, null, 'idle');
    award(s, best && top.length === 1 ? top[0].id : null, best ? (top.length === 1 ? 'most' : 'tie') : 'none', at, MS.rushPause);
  }

  function expire(s, at){
    if(s.game !== 'fup') return games[s.game].expire(s, at);
    if(s.phase === 'intro'){
      if(s.mode === 'lms'){ s.phase = 'turn'; s.deadline = at + MS.turn; }
      else if(s.mode === 'raise'){ s.phase = 'bidding'; s.deadline = at + MS.bid; }
      else { s.phase = 'rush'; s.turn = null; s.deadline = at + MS.rush; }
    } else if(s.phase === 'turn') knockOut(s, at);
    else if(s.phase === 'bidding'){
      if(s.bid){ s.caller = s.turn; s.turn = s.bidder; s.phase = 'ready'; s.deadline = at + MS.ready; }   // silence counts as a call
      else if(++s.idle >= active(s).length * 2) finish(s, null, 'idle');
      else { s.turn = after(s, s.turn); s.deadline = at + MS.bid; }
    }
    else if(s.phase === 'ready'){ s.phase = 'attempt'; s.deadline = at + MS.attempt; }
    else if(s.phase === 'attempt') award(s, s.caller, 'time', at, MS.raisePause);
    else if(s.phase === 'rush'){ s.phase = 'collect'; s.deadline = at + MS.collect; }
    else if(s.phase === 'collect') scoreRush(s, at);
    else if(s.phase === 'result') newRound(s, at);
    else s.deadline = null;
  }

  function advance(s, t){
    while(s.deadline !== null && t >= s.deadline) expire(s, s.deadline);
  }

  function apply(s, e, cat){
    const data = e.data || {}, me = find(s, e.player), t = e.t;

    if(e.type === 'join'){
      const name = String(data.name || '').trim().slice(0, 16) || 'Player';
      if(me){ me.name = name; me.gone = false; return; }
      const open = s.phase === 'lobby';
      if(s.players.filter(p => !p.gone).length >= s.cap) return;
      s.players.push({ id:e.player, name, playing:open, gone:false, out:false });
      if(!s.owner){
        s.owner = e.player;
        if(Number.isInteger(data.cap) && data.cap >= 2 && data.cap <= MAX_PLAYERS) s.cap = data.cap;   // the maker's limit
        const eras = ERAS.filter(k => String(data.era || '').split('+').includes(k));                        // and which football the draws use:
        if(eras.length < ERAS.length) s.era = eras.join('+');                                                // one or two eras, all three is the normal game
      }
      return;
    }
    if(!me) return;

    if(e.type === 'leave'){
      if(s.phase === 'lobby'){ s.players = s.players.filter(p => p !== me); return; }
      me.gone = true;
      if(s.phase === 'over') return;
      if(active(s).length < 2) return finish(s, active(s)[0] ? active(s)[0].id : null, 'left');
      if(s.game !== 'fup') return games[s.game].leave(s, me, t);
      if(s.turn === me.id && (s.phase === 'turn' || s.phase === 'bidding')){ s.deadline = t; advance(s, t); }
      else if(s.phase === 'attempt' && s.bidder === me.id) award(s, s.caller, 'left', t, MS.raisePause);
      else if(s.phase === 'ready' && s.bidder === me.id) award(s, s.caller, 'left', t, MS.raisePause);
      return;
    }
    if((e.type === 'setup' || e.type === 'start') && hostOf(s) !== me) return;
    if(e.type === 'setup'){
      if(s.phase !== 'lobby' && s.phase !== 'over') return;
      if('ready' in data) s.stage = data.ready ? 'games' : 'gather';
      if(data.stage === 'games') s.stage = 'games';
      if(data.game === 'random'){ s.surprise = true; s.chosen = null; s.stage = 'setup'; }
      else if(data.game === 'fup' || games[data.game]){
        if(data.game !== s.game){ s.game = data.game; s.chosen = null; s.variant = null; s.g = null; }
        s.surprise = false; s.stage = 'setup';
      }
      if(MODES.includes(data.mode)) s.mode = data.mode;
      if('key' in data) s.chosen = data.key || null;
      if('variant' in data) s.variant = data.variant || null;
      s.phase = 'lobby'; s.result = null;
      s.players = s.players.filter(p => !p.gone);
      s.players.forEach(p => { p.playing = true; });
      return;
    }
    if(e.type === 'start'){
      if(s.phase !== 'lobby' && s.phase !== 'over') return;
      if(data.game === 'fup' || games[data.game]){          // a random game is drawn by the host's phone at the start
        s.game = data.game; s.chosen = null;
        if(MODES.includes(data.mode)) s.mode = data.mode;
      }
      if(s.game !== 'fup'){
        const here = s.players.filter(p => !p.gone);
        if(here.length < 2 || !games[s.game].valid(data, here.length)) return;
        s.players = here;
        s.players.forEach(p => { p.playing = true; p.out = false; });
        Object.assign(s, { round:0, idle:0, result:null, turn:null, total:0, scores:Object.fromEntries(here.map(p => [p.id, 0])) });
        return games[s.game].start(s, t, data);
      }
      const keys = (Array.isArray(data.keys) ? data.keys : []).filter(k => cat.cap(k) > 0);
      const there = s.players.filter(p => !p.gone);
      if(!keys.length || there.length < 2) return;
      s.players = there;
      s.players.forEach(p => { p.playing = true; });
      Object.assign(s, { keys, seed:data.seed >>> 0, round:0, idle:0, scores:{} });
      s.players.forEach(p => { s.scores[p.id] = 0; });
      return newRound(s, t);
    }
    if(!me.playing || me.gone) return;
    if(s.game !== 'fup') return games[s.game].apply(s, e, me);

    if(e.type === 'bid'){
      const n = data.n;
      if(s.phase !== 'bidding' || s.turn !== me.id || !Number.isInteger(n) || n <= s.bid || n > cat.cap(s.key)) return;
      s.bid = n; s.bidder = me.id; s.idle = 0; s.turn = after(s, me.id); s.deadline = t + MS.bid;
    } else if(e.type === 'call'){
      if(s.phase !== 'bidding' || s.turn !== me.id || !s.bid || s.bidder === me.id) return;
      s.caller = me.id; s.turn = s.bidder; s.phase = 'ready'; s.deadline = t + MS.ready;
    } else if(e.type === 'go'){
      if(s.phase !== 'ready' || s.bidder !== me.id) return;
      s.phase = 'attempt'; s.deadline = t + MS.attempt;
    } else if(e.type === 'answer'){
      const name = data.name;
      const mine = (s.phase === 'turn' && s.turn === me.id) || (s.phase === 'attempt' && s.bidder === me.id);
      if(!mine || typeof name !== 'string' || !cat.has(s.key, name) || s.named.some(n => n.name === name)) return;
      s.named.push({ name, by:me.id });
      if(s.phase === 'attempt'){
        if(s.named.length >= s.bid) award(s, s.bidder, 'target', t, MS.raisePause);
        return;
      }
      s.scores[me.id] = countFor(s, me.id);
      if(s.golden) return finish(s, me.id, 'golden-goal');
      if(s.named.length >= cat.cap(s.key)){
        const best = Math.max(...active(s).map(p => countFor(s, p.id)));
        const top = active(s).filter(p => countFor(s, p.id) === best);
        return finish(s, top.length === 1 ? top[0].id : null, 'all');
      }
      s.turn = after(s, me.id); s.deadline = t + MS.turn;
    } else if(e.type === 'giveup'){
      if(s.phase === 'turn' && s.turn === me.id) knockOut(s, t);
      else if(s.phase === 'attempt' && s.bidder === me.id) award(s, s.caller, 'gaveup', t, MS.raisePause);
    } else if(e.type === 'list'){
      if((s.phase !== 'rush' && s.phase !== 'collect') || data.round !== s.round || s.lists[me.id]) return;
      s.lists[me.id] = [...new Set((Array.isArray(data.names) ? data.names : []).filter(n => typeof n === 'string' && cat.has(s.key, n)))];
      if(active(s).every(p => s.lists[p.id])) scoreRush(s, t);
    }
  }

  function replay(events, now, cat){
    const s = initial();
    for(const e of events){ advance(s, e.t); apply(s, e, cat); }
    advance(s, now);
    return s;
  }

  const api = { MS, TARGET, MAX_PLAYERS, replay, categoryFor, active, countFor, hostOf, finish, register };
  if(typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FUPRoomEngine = api;
})(this);
