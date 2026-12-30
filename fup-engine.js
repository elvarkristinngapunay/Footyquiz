// Match rules for Raise or Call and Goal Rush. No DOM and no timers: callers pass `now` in ms.
// Answers arrive already matched to their canonical name.
(function(root){
  const GOALS_TO_WIN = 5, RAISE_MS = 30000, RUSH_MS = 60000;
  const other = p => 1 - p;

  function newMatch(mode, cap, starter){
    const s = { mode, scores:[0,0], round:0, starter:other(starter || 0), phase:'roundOver', result:null };
    return nextRound(s, cap);
  }

  function nextRound(s, cap){
    if(s.phase !== 'roundOver' || !(cap > 0)) return s;
    s.round++;
    s.starter = other(s.starter);          // alternates who bids or plays first
    s.cap = cap;
    s.result = null;
    s.turn = s.starter;
    if(s.mode === 'raise'){
      s.phase = 'bidding'; s.bid = 0; s.bidder = null; s.named = []; s.deadline = null;
    } else {
      s.phase = 'playing'; s.lists = [[],[]]; s.deadlines = [null,null]; s.done = [false,false];
    }
    return s;
  }

  function award(s, winner, reason){
    if(winner !== null) s.scores[winner]++;
    const over = winner !== null && s.scores[winner] >= GOALS_TO_WIN;
    s.phase = over ? 'matchOver' : 'roundOver';
    s.result = { winner, reason };
    return s;
  }

  // ── Raise or Call ──
  function bid(s, n){
    if(s.phase !== 'bidding' || !Number.isInteger(n) || n <= s.bid || n > s.cap) return false;
    s.bid = n; s.bidder = s.turn; s.turn = other(s.turn);
    return true;
  }
  function call(s){
    if(s.phase !== 'bidding' || !s.bid) return false;
    s.phase = 'ready'; s.turn = s.bidder;
    return true;
  }
  function startRaise(s, now){
    if(s.phase !== 'ready') return false;
    s.phase = 'attempt'; s.deadline = now + RAISE_MS;
    return true;
  }
  function answerRaise(s, name, now){
    if(s.phase !== 'attempt') return 'closed';
    if(now >= s.deadline){ award(s, other(s.bidder), 'time'); return 'closed'; }
    if(s.named.includes(name)) return 'duplicate';
    s.named.push(name);
    if(s.named.length >= s.bid) award(s, s.bidder, 'target');
    return 'ok';
  }
  function failRaise(s, reason, now){
    if(s.phase !== 'attempt' || (reason === 'time' && now < s.deadline)) return false;
    award(s, other(s.bidder), reason);
    return true;
  }

  // ── Goal Rush ── each player has an own list and clock, so both can run at once.
  function startRush(s, p, now){
    if(s.phase !== 'playing' || s.done[p] || s.deadlines[p]) return false;
    s.deadlines[p] = now + RUSH_MS;
    return true;
  }
  function answerRush(s, p, name, now){
    if(s.phase !== 'playing' || s.done[p] || !s.deadlines[p]) return 'closed';
    if(now >= s.deadlines[p]){ finishRush(s, p); return 'closed'; }
    if(s.lists[p].includes(name)) return 'duplicate';
    s.lists[p].push(name);
    if(s.lists[p].length >= s.cap) finishRush(s, p);
    return 'ok';
  }
  function finishRush(s, p){
    if(s.phase !== 'playing' || s.done[p] || !s.deadlines[p]) return false;
    s.done[p] = true;
    if(!s.done[other(p)]){ s.turn = other(p); return true; }
    const a = s.lists[0].length, b = s.lists[1].length;
    award(s, a === b ? null : (a > b ? 0 : 1), a === b ? 'tie' : 'more');
    return true;
  }

  // Random category not used yet in this match; starts over once every one has been used.
  function nextCategory(keys, used, rng){
    let pool = keys.filter(k => !used.includes(k));
    if(!pool.length){
      const last = used[used.length - 1];
      used.length = 0;
      pool = keys.filter(k => k !== last);
      if(!pool.length) pool = keys.slice();
    }
    return pool[Math.floor((rng || Math.random)() * pool.length)];
  }

  const api = { GOALS_TO_WIN, RAISE_MS, RUSH_MS, newMatch, nextRound, bid, call, startRaise, answerRaise, failRaise, startRush, answerRush, finishRush, nextCategory };
  if(typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FUPEngine = api;
})(this);
