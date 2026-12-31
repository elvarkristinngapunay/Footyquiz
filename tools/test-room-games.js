// node tools/test-room-games.js — rules for the games played in a lobby.
const assert = require('assert');
const E = require('../fup-room-engine.js');
const CW = require('../room-game-cw.js');
const AUC = require('../room-game-auc.js');
const JM = require('../room-game-jm.js');
const SXI = require('../room-game-sxi.js');
const T10 = require('../room-game-t10.js');
const HOL = require('../room-game-hol.js');
const GTB = require('../room-game-gtb.js');
const CP = require('../room-game-cp.js');

const cat = { cap:() => 0, has:() => false };
let count = 0;
const test = (name, fn) => { fn(); count++; };

// a little match log: everyone joins, the host-less lobby picks a game and starts it
function room(game, names, startData){
  const events = [];
  let t = 1000;
  const add = (player, type, data) => { events.push({ player, type, data, t }); };
  names.forEach(n => add(n, 'join', { name:n }));
  add(names[0], 'setup', { game });
  add(names[0], 'start', startData);
  return {
    add, now:() => t, wait(ms){ t += ms; return this.at(); }, at:() => E.replay(events, t, cat),
    do(player, type, data){ add(player, type, data); return this.at(); }
  };
}

const items = Array.from({ length:40 }, (_, i) => ['P' + i, i + 1, 'Forward']);
const qs = [['Kane', 10], ['Salah', 20], ['Son', 30], ['Vardy', 40], ['Haaland', 50], ['Isak', 60]];
const cw = names => { const r = room('cw', names, { stat:'goals', label:'GOALS', qs }); r.wait(CW.MS.intro); return r; };

test('cw: closest guess takes one point, exact takes two', () => {
  const r = cw(['a', 'b']);
  assert.equal(r.at().phase, 'cw_guess');
  r.do('a', 'answer', { q:0, v:11 });
  let s = r.do('b', 'answer', { q:0, v:20 });
  assert.equal(s.phase, 'cw_reveal'); assert.deepEqual(s.scores, { a:1, b:0 });
  r.wait(CW.MS.reveal);
  r.do('a', 'answer', { q:1, v:1 });
  s = r.do('b', 'answer', { q:1, v:20 });
  assert.deepEqual(s.scores, { a:1, b:2 });
});

test('cw: one guess per question, and an old question is ignored', () => {
  const r = cw(['a', 'b']);
  r.do('a', 'answer', { q:0, v:99 });
  let s = r.do('a', 'answer', { q:0, v:10 });
  assert.equal(s.g.guesses.a, 99);
  s = r.do('b', 'answer', { q:3, v:10 });
  assert.equal(s.phase, 'cw_guess');
});

test('cw: the clock reveals, first to three wins', () => {
  const r = cw(['a', 'b', 'c']);
  [[0, 10], [1, 20]].forEach(([q, v]) => { r.do('a', 'answer', { q, v }); r.wait(CW.MS.guess); r.wait(CW.MS.reveal); });
  const s = r.at();
  assert.equal(s.phase, 'over'); assert.equal(s.result.winner, 'a'); assert.equal(s.scores.a, 4);
});

test('cw: everyone equally close means no point', () => {
  const r = cw(['a', 'b']);
  r.do('a', 'answer', { q:0, v:8 });
  const s = r.do('b', 'answer', { q:0, v:12 });
  assert.deepEqual(s.g.winners, []); assert.deepEqual(s.scores, { a:0, b:0 });
});

test('cw: nobody answering three times ends it', () => {
  const r = cw(['a', 'b']);
  for(let i = 0; i < 3; i++){ r.wait(CW.MS.guess); r.wait(CW.MS.reveal); }
  assert.equal(r.at().result.reason, 'idle');
});

test('cw: someone leaving does not hold up the others', () => {
  const r = cw(['a', 'b', 'c']);
  r.do('a', 'answer', { q:0, v:10 });
  r.do('b', 'answer', { q:0, v:12 });
  assert.equal(r.do('c', 'leave', {}).phase, 'cw_reveal');
  r.do('b', 'leave', {});
  assert.equal(r.at().result.reason, 'left');
});

// ── Number Rally ──
const NR = require('../room-game-nr.js');
const nrQs = Array.from({ length:40 }, (_, i) => [i, i % 30 + 1]);
const nr = (ids, more) => room('nr', ids, { qs:nrQs, ...more });
const nrNext = r => { let s = r.at(); while(!['nr_ask','nr_pick','over'].includes(s.phase)) s = r.wait(s.deadline - r.now()); return s; };
const nrRight = r => { const s = nrNext(r); return r.do(s.turn, 'answer', { q:s.g.qi, v:s.g.qs[s.g.qi][1] }); };

test('nr: the board: double repeats the roll, shortcut adds one, bonuses do not chain, home stops at 30', () => {
  assert.deepEqual(NR.target(2, 2), { base:4, to:6, special:'double' });
  assert.deepEqual(NR.target(7, 1), { base:8, to:9, special:'shortcut' });
  assert.deepEqual(NR.target(13, 1), { base:14, to:15, special:'double' });
  assert.deepEqual(NR.target(29, 3), { base:30, to:30, special:'home' });
  assert.equal(NR.target(1, 3).to, 7);
});

test('nr: a right answer rolls 1 to 3 from the time stamp and moves, then the turn passes', () => {
  const r = nr(['a', 'b']);
  assert.equal(r.at().phase, 'nr_intro');
  const s = nrRight(r), roll = s.g.roll;
  assert.equal(s.phase, 'nr_right'); assert.ok([1, 2, 3].includes(roll)); assert.equal(roll, NR.dice(r.now(), 0));
  const after = nrNext(r);
  assert.equal(after.g.tokens.a[0], NR.target(0, roll).to); assert.equal(after.scores.a, after.g.tokens.a[0]);
  assert.equal(after.turn, 'b'); assert.equal(after.g.correct.a, 1);
});

test('nr: a wrong answer, a pass and silence do not move', () => {
  const r = nr(['a', 'b']);
  nrNext(r);
  assert.equal(r.do('a', 'answer', { q:0, v:99 }).phase, 'nr_wrong');
  assert.equal(nrNext(r).turn, 'b');
  assert.equal(r.do('b', 'giveup', { q:1 }).g.said, 'pass');
  assert.equal(nrNext(r).turn, 'a');
  assert.equal(r.wait(NR.MS.ask).g.said, 'time');
  assert.deepEqual(nrNext(r).g.tokens, { a:[0], b:[0] });
});

test('nr: only the one whose turn it is, once, and only for this question', () => {
  const r = nr(['a', 'b']);
  nrNext(r);
  assert.equal(r.do('b', 'answer', { q:0, v:1 }).phase, 'nr_ask');
  assert.equal(r.do('a', 'answer', { q:3, v:4 }).phase, 'nr_ask');
  assert.equal(r.do('a', 'answer', { q:0, v:'1' }).phase, 'nr_ask');
  assert.equal(r.do('a', 'answer', { q:0, v:1 }).phase, 'nr_right');
  const again = r.do('a', 'answer', { q:0, v:1 });                     // the same tap sent twice
  assert.equal(again.g.correct.a, 1); assert.equal(nrNext(r).g.correct.a, 1);
});

test('nr: landing on a rival sends them back to start, but not on a safe space', () => {
  let hit = 0, safe = 0;
  for(let i = 0; i < 60; i++){
    const r = nr(['a', 'b'], { qs:nrQs.slice(i % 9) });
    let before = null, s = nrNext(r);
    s = r.wait(i * 37);                                                  // answer a little later each time so every match rolls differently
    for(let k = 0; k < 12 && s.phase !== 'over'; k++){
      before = JSON.parse(JSON.stringify(s.g.tokens));
      const who = s.turn, other = who === 'a' ? 'b' : 'a';
      nrRight(r); s = nrNext(r);
      const m = s.g.last;
      if(!m || m.id !== who || m.to >= 30) continue;
      if(before[other][0] === m.to && m.to % 6){ hit++; assert.equal(s.g.tokens[other][0], 0); assert.deepEqual(m.captured, [{ id:other, piece:0 }]); }
      else { if(before[other][0] === m.to) safe++; assert.equal(s.g.tokens[other][0], before[other][0]); }
    }
  }
  assert.ok(hit > 5 && safe > 0, `captures ${hit}, shared safe spaces ${safe}`);
});

test('nr: first one home wins, with two pieces both have to get there', () => {
  for(const pieces of [1, 2]){
    const r = nr(['a', 'b'], { pieces, qs:Array.from({ length:300 }, (_, i) => [i, 7]) });
    let s = nrNext(r), turns = 0;
    while(s.phase !== 'over' && turns++ < 300){
      if(s.phase === 'nr_pick'){ const i = s.g.tokens[s.turn].findIndex(p => p < 30); r.do(s.turn, 'go', { q:s.g.qi, piece:i }); }
      else if(s.turn === 'a') r.do('a', 'answer', { q:s.g.qi, v:7 });
      else r.do('b', 'giveup', { q:s.g.qi });
      s = nrNext(r);
    }
    assert.equal(s.result.winner, 'a'); assert.equal(s.result.reason, 'home'); assert.equal(s.scores.a, 30 * pieces);
  }
});

test('nr: nobody picks a piece: the one in front goes', () => {
  const r = nr(['a', 'b'], { pieces:2 });
  nrRight(r); let s = r.at(); while(s.phase !== 'nr_pick') s = r.wait(s.deadline - r.now());
  assert.equal(r.do('b', 'go', { q:0, piece:1 }).phase, 'nr_pick');
  assert.equal(r.do('a', 'go', { q:0, piece:5 }).phase, 'nr_pick');
  assert.equal(r.wait(NR.MS.pick).phase, 'nr_move');
});

test('nr: two to four players, silence ends it, leaving passes the turn on', () => {
  assert.equal(nr(['a', 'b', 'c', 'd', 'e']).at().phase, 'lobby');
  const q = nr(['a', 'b']);
  let s = nrNext(q);
  for(let i = 0; i < 4 && s.phase !== 'over'; i++){ q.wait(NR.MS.ask); s = nrNext(q); }
  assert.equal(s.result.reason, 'idle');
  const r = nr(['a', 'b', 'c']);
  nrNext(r);
  assert.equal(r.do('a', 'leave', {}).turn, 'b');
  assert.equal(r.do('b', 'leave', {}).result.winner, 'c');
});

test('nr: on one phone there is no clock on the question', () => {
  const r = nr(['a', 'b'], { turns:true });
  const s = nrNext(r);
  assert.equal(s.deadline, null); assert.equal(r.wait(600000).phase, 'nr_ask');
});

test('nr: the questions run out: the one furthest round wins', () => {
  const r = nr(['a', 'b'], { qs:nrQs.slice(0, 2) });
  nrRight(r); nrNext(r);
  r.do('b', 'giveup', { q:1 });
  const s = nrNext(r);
  assert.equal(s.result.reason, 'questions'); assert.equal(s.result.winner, 'a');
});

test('nr: the question file: 984 shirts, one number for each shirt', () => {
  const box = { window:{} };
  require('vm').runInNewContext(require('fs').readFileSync(require('path').join(__dirname, '../data/number-rally.js'), 'utf8'), box);
  const list = box.window.NR_DECK, seen = {};
  assert.equal(list.length, 984);
  list.forEach(q => { assert.ok(Number.isInteger(q.num) && q.num > 0 && q.num < 100 && q.kit && q.kit.body, q.name); assert.ok(!(q.same in seen) || seen[q.same] === q.num, q.name); seen[q.same] = q.num; });
});

test('lobby: the maker can limit how many join', () => {
  const join = (player, data) => ({ player, type:'join', t:1000, data:{ name:player, ...data } });
  const here = events => E.replay(events, 1000, cat).players.map(p => p.id);
  assert.deepEqual(here([join('a', { cap:2 }), join('b'), join('c')]), ['a', 'b']);
  assert.deepEqual(here([join('a'), join('b', { cap:2 }), join('c')]), ['a', 'b', 'c']);        // only the maker's limit counts
  assert.equal(here(['a','b','c','d','e','f','g','h','i'].map(p => join(p, { cap:99 }))).length, E.MAX_PLAYERS);
});

test('lobby: the maker chooses one or two eras, nobody else can', () => {
  const join = (player, data) => ({ player, type:'join', t:1000, data:{ name:player, ...data } });
  const era = events => E.replay(events, 1000, cat).era;
  assert.equal(era([join('a'), join('b')]), '');
  assert.equal(era([join('a', { era:'legends' }), join('b', { era:'modern' })]), 'legends');
  assert.equal(era([join('a', { era:'modern+era' })]), 'era+modern');                              // two eras, always in the same order
  assert.equal(era([join('a', { era:'legends+era+modern' })]), '');                                // all three is the normal game
  assert.equal(era([join('a'), join('b', { era:'modern' })]), '');
  assert.equal(era([join('a', { era:'something' })]), '');
});

test('lobby: only the host can get ready, choose and start', () => {
  const r = room('cw', ['a', 'b'], {});
  assert.equal(r.do('b', 'setup', { ready:false }).stage, 'setup');
  assert.equal(r.do('b', 'start', { stat:'goals', label:'G', qs }).phase, 'lobby');
  assert.equal(r.do('a', 'setup', { stage:'games' }).stage, 'games');
  assert.equal(r.do('a', 'start', { stat:'goals', label:'G', qs }).phase, 'cw_intro');
});

test('lobby: the host seat passes on when they leave, and comes back with them', () => {
  const r = room('cw', ['a', 'b'], {});
  assert.equal(E.hostOf(r.do('a', 'leave', {})).id, 'b');
  assert.equal(E.hostOf(r.do('a', 'join', { name:'a' })).id, 'a');
});

test('lobby: a random game is drawn when the host starts', () => {
  const r = room('random', ['a', 'b'], {});
  assert.equal(r.at().surprise, true); assert.equal(r.at().stage, 'setup');
  const s = r.do('a', 'start', { game:'auc', stat:'goals', label:'G', items });
  assert.equal(s.game, 'auc'); assert.equal(s.phase, 'auc_intro'); assert.equal(s.surprise, true);
});

test('lobby: a game needs two players and real questions', () => {
  assert.equal(room('cw', ['a'], { qs }).at().phase, 'lobby');
  assert.equal(room('cw', ['a', 'b'], { qs:[] }).at().phase, 'lobby');
  assert.equal(room('cw', ['a', 'b'], {}).at().phase, 'lobby');
});

const auc = names => { const r = room('auc', names, { stat:'goals', label:'GOALS', items }); r.wait(AUC.MS.intro); return r; };
const bid = (r, who, n) => r.do(who, 'bid', { i:r.at().g.i, n });
const pass = (r, who) => r.do(who, 'giveup', { i:r.at().g.i });
const nextUp = r => r.wait(AUC.MS.sold);

test('auc: the last bidder left pays and gets the footballer', () => {
  const r = auc(['a', 'b', 'c']);
  assert.equal(r.at().turn, 'a');
  bid(r, 'a', 1); bid(r, 'b', 3); pass(r, 'c');
  assert.equal(r.at().turn, 'a');
  const s = pass(r, 'a');
  assert.equal(s.phase, 'auc_sold'); assert.equal(s.g.sold.id, 'b');
  assert.equal(s.scores.b, 17); assert.deepEqual(s.g.squads.b, [['P0', 1, 3]]);
});

test('auc: passing before any bid does not shut you out', () => {
  const r = auc(['a', 'b']);
  pass(r, 'a');
  const s = bid(r, 'b', 2);
  assert.equal(s.phase, 'auc_bid'); assert.equal(s.turn, 'a');
});

test('auc: with no bids whoever was asked first gets the footballer free, and the opener moves on', () => {
  const r = auc(['a', 'b']);
  pass(r, 'a');
  const s = pass(r, 'b');
  assert.deepEqual(s.g.sold, { id:'a', price:0, free:true, first:true });
  assert.deepEqual(s.g.squads.a, [['P0', 1, 0]]); assert.equal(s.g.coins.a, 20);
  nextUp(r);
  assert.equal(r.at().turn, 'b'); assert.equal(r.at().g.i, 1);
  r.wait(AUC.MS.bid);                                         // running out of time is a pass too
  assert.equal(r.wait(AUC.MS.bid).g.sold.id, 'b');
});

test('auc: three players, nobody bids, the first asked gets them; if they left it goes unsold', () => {
  const r = auc(['a', 'b', 'c']);
  pass(r, 'a'); pass(r, 'b');
  assert.equal(pass(r, 'c').g.sold.id, 'a');
  nextUp(r);
  assert.equal(r.at().turn, 'b');
  pass(r, 'b'); r.do('b', 'leave', {}); pass(r, 'c');
  assert.equal(pass(r, 'a').g.sold.id, null);
});

test('auc: no overbidding, no bidding out of turn, no old footballer', () => {
  const r = auc(['a', 'b']);
  assert.equal(bid(r, 'a', 21).g.bid, 0);
  assert.equal(bid(r, 'b', 1).g.bid, 0);
  assert.equal(r.do('a', 'bid', { i:5, n:1 }).g.bid, 0);
});

test('auc: a full squad leaves the rest to get theirs free, then totals decide', () => {
  const r = auc(['a', 'b']);
  for(let i = 0; i < 4; i++){
    const s = r.at();
    if(s.turn === 'b') pass(r, 'b');
    bid(r, 'a', 1);
    if(r.at().phase === 'auc_bid') pass(r, 'b');
    nextUp(r);
  }
  assert.deepEqual(r.at().g.sold, { id:'b', price:0, free:true });
  for(let i = 0; i < 4; i++) nextUp(r);
  const s = r.at();
  assert.equal(s.phase, 'over'); assert.equal(s.result.winner, 'b');
  assert.equal(s.scores.a, 1 + 2 + 3 + 4); assert.equal(s.scores.b, 5 + 6 + 7 + 8);
});

test('auc: running out of time passes, three untouched footballers end it', () => {
  const r = auc(['a', 'b']);
  for(let i = 0; i < 3; i++){ r.wait(AUC.MS.bid); r.wait(AUC.MS.bid); r.wait(AUC.MS.sold); }
  assert.equal(r.at().result.reason, 'idle');
});

test('auc: the bidder leaving voids the bid', () => {
  const r = auc(['a', 'b', 'c']);
  bid(r, 'a', 4);
  const s = r.do('a', 'leave', {});
  assert.equal(s.phase, 'auc_sold'); assert.equal(s.g.sold.id, null);
});

const list = [['Zlatan', ['Ajax', 'Milan', 'PSG']], ['Henry', ['Monaco', 'Arsenal']]];
const jm = names => { const r = room('jm', names, { list }); r.wait(JM.MS.intro); return r; };
const club = (r, who, c) => r.do(who, 'answer', { r:r.at().g.r, c });
const skip = (r, who) => r.do(who, 'giveup', { r:r.at().g.r, n:r.at().g.turnNo });

test('jm: turns go round and a taken club stays taken', () => {
  const r = jm(['a', 'b']);
  assert.equal(r.at().turn, 'a');
  assert.equal(club(r, 'b', 0).g.found[0], null);
  assert.equal(club(r, 'a', 0).turn, 'b');
  const s = club(r, 'b', 0);
  assert.equal(s.g.found[0], 'a'); assert.equal(s.turn, 'b');
});

test('jm: everyone passing ends the round for whoever named most', () => {
  const r = jm(['a', 'b', 'c']);
  club(r, 'a', 1); skip(r, 'b'); skip(r, 'c');
  const s = skip(r, 'a');
  assert.equal(s.phase, 'jm_result'); assert.equal(s.g.winner, 'a'); assert.equal(s.scores.a, 1);
});

test('jm: the next round starts with the next player, and the last round ends the match', () => {
  const r = jm(['a', 'b']);
  club(r, 'a', 0); club(r, 'b', 1); club(r, 'a', 2);
  assert.equal(r.at().phase, 'jm_result');
  r.wait(JM.MS.result);
  assert.equal(r.at().turn, 'b');
  skip(r, 'b'); skip(r, 'a');
  r.wait(JM.MS.result);
  const s = r.at();
  assert.equal(s.phase, 'over'); assert.equal(s.result.winner, 'a');
});

test('jm: a double tap cannot pass two turns, and an empty room stops', () => {
  const r = jm(['a', 'b']);
  const n = r.at().g.turnNo;
  r.do('a', 'giveup', { r:0, n });
  assert.equal(r.do('a', 'giveup', { r:0, n }).turn, 'b');
  r.wait(3600000);
  assert.equal(r.at().phase, 'over');
});

const sxi = (names, mode) => { const r = room('sxi', names, { team:'t', n:11, title:'T', mode }); r.wait(SXI.MS.intro); return r; };
const name11 = (r, who, c) => r.do(who, 'answer', { n:r.at().g.turnNo, c });

test('sxi: a wrong name costs a life and passes the turn; out of lives ends it on names', () => {
  const r = sxi(['a', 'b'], 'lives');
  name11(r, 'a', 0); name11(r, 'b', -1);
  assert.equal(r.at().g.lives.b, 2);
  name11(r, 'a', 1); name11(r, 'b', -1); name11(r, 'a', 2);
  const s = name11(r, 'b', -1);
  assert.equal(s.phase, 'over'); assert.equal(s.result.winner, 'a');
});

test('sxi: on the clock, wrong names are free and a slow turn puts you out', () => {
  const r = sxi(['a', 'b'], 'clock');
  name11(r, 'a', 3);
  assert.equal(name11(r, 'b', -1).turn, 'b');
  r.wait(SXI.MS.turn);
  const s = r.at();
  assert.equal(s.phase, 'over'); assert.equal(s.result.winner, 'a');
});

test('sxi: level when one drops out means name one more to win', () => {
  const r = sxi(['a', 'b'], 'clock');
  r.wait(SXI.MS.turn);
  assert.equal(r.at().g.golden, true); assert.equal(r.at().turn, 'b');
  assert.equal(name11(r, 'b', 4).result.winner, 'b');
});

test('sxi: a named starter cannot be named again, and all eleven ends it', () => {
  const r = sxi(['a', 'b'], 'lives');
  name11(r, 'a', 0);
  assert.equal(name11(r, 'b', 0).turn, 'b');
  for(let c = 1; c < 11; c++) name11(r, c % 2 ? 'b' : 'a', c);
  assert.equal(r.at().phase, 'over');
});

const t10 = names => { const r = room('t10', names, { id:'pl', stat:'goals', n:10, title:'T' }); r.wait(T10.MS.intro); return r; };

test('t10: a right name scores, a wrong one passes the turn', () => {
  const r = t10(['a', 'b']);
  assert.equal(name11(r, 'a', 0).scores.a, 1);
  const s = name11(r, 'b', -1);
  assert.equal(s.turn, 'a'); assert.equal(s.scores.b, 0);
});

test('t10: three empty rounds end it, and only the host can reveal', () => {
  const r = t10(['a', 'b']);
  name11(r, 'a', 0);
  r.wait(T10.MS.turn * 6);
  assert.equal(r.at().phase, 'over'); assert.equal(r.at().result.winner, 'a');
  const q = t10(['a', 'b']);
  assert.equal(q.do('b', 'giveup', { all:true }).phase, 't10_turn');
  assert.equal(q.do('a', 'giveup', { all:true }).phase, 'over');
});

// ── Moneyball and Squad Numbers: the Closest Wins rules with other numbers ──
test('mb: within 2.5 million is two points, sn needs the exact number', () => {
  const play = (game, v) => { const r = room(game, ['a', 'b'], { qs:[['X', 50, 'A', 'B', 'Summer 2020'], ['Y', 7, 'A', 'B', '']] }); r.wait(CW.MS.intro); r.do('a', 'answer', { q:0, v }); return r.do('b', 'answer', { q:0, v:90 }).scores.a; };
  assert.equal(play('mb', 47.5), 2); assert.equal(play('mb', 47), 1);
  assert.equal(play('sn', 50), 2); assert.equal(play('sn', 49), 1);
});

test('one phone: a guess is locked, then the phone is passed, then both show', () => {
  const r = room('mb', ['a', 'b'], { turns:true, qs:[['X', 50], ['Y', 7], ['Z', 9]] });
  r.wait(CW.MS.intro);
  assert.equal(r.at().turn, 'a');
  let s = r.do('b', 'answer', { q:0, v:1 });
  assert.deepEqual(s.g.guesses, {});                                  // not b's go
  s = r.do('a', 'answer', { q:0, v:40 });
  assert.equal(s.phase, 'cw_pass'); assert.equal(s.turn, 'b');
  r.wait(600000); assert.equal(r.at().phase, 'cw_pass');              // no clock while the phone changes hands
  s = r.do('b', 'go'); assert.equal(s.phase, 'cw_guess');
  s = r.do('b', 'answer', { q:0, v:70 });
  assert.equal(s.phase, 'cw_reveal'); assert.deepEqual(s.scores, { a:1, b:0 });
  s = r.do('a', 'go'); assert.equal(s.turn, 'b'); assert.equal(s.round, 2);
});

test('one phone: running out of time counts as no answer and still passes the phone', () => {
  const r = room('sn', ['a', 'b'], { turns:true, qs:[['X', 9], ['Y', 7]] });
  r.wait(CW.MS.intro); r.wait(CW.MS.turn);
  assert.equal(r.at().phase, 'cw_pass');
  r.do('b', 'go');
  const s = r.do('b', 'answer', { q:0, v:3 });
  assert.equal(s.phase, 'cw_reveal'); assert.deepEqual(s.scores, { a:0, b:1 });
});

// ── Guess the Badge ──
const badges = Array.from({ length:20 }, (_, i) => 'Club ' + i);
const gtb = (names, more) => { const r = room('gtb', names, { qs:badges, ...more }); r.wait(GTB.MS.intro); return r; };

test('gtb: the first to name it scores, the others are too late', () => {
  const r = gtb(['a', 'b', 'c']);
  let s = r.do('b', 'answer', { q:0, name:'Club 0' });
  assert.equal(s.phase, 'gtb_reveal'); assert.equal(s.g.winner, 'b');
  s = r.do('a', 'answer', { q:0, name:'Club 0' });
  assert.deepEqual(s.scores, { a:0, b:1, c:0 });
});

test('gtb: three wrong guesses and you are out of that badge only', () => {
  const r = gtb(['a', 'b']);
  for(let i = 0; i < 3; i++) r.do('a', 'answer', { q:0, name:'' });
  let s = r.do('a', 'answer', { q:0, name:'Club 0' });
  assert.equal(s.scores.a, 0); assert.equal(s.phase, 'gtb_guess');
  s = r.do('b', 'giveup', { q:0 });
  assert.equal(s.phase, 'gtb_reveal'); assert.equal(s.g.winner, null);
  r.wait(GTB.MS.reveal);
  assert.equal(r.do('a', 'answer', { q:1, name:'Club 1' }).scores.a, 1);
});

test('gtb: first to five wins', () => {
  const r = gtb(['a', 'b']);
  for(let q = 0; q < 5; q++){ r.do('a', 'answer', { q, name:'Club ' + q }); r.wait(GTB.MS.reveal); }
  const s = r.at();
  assert.equal(s.phase, 'over'); assert.equal(s.result.winner, 'a'); assert.equal(s.scores.a, 5);
});

test('gtb: on one phone five badges each, and level means another pair', () => {
  const r = gtb(['a', 'b'], { turns:true });
  assert.equal(r.do('b', 'answer', { q:0, name:'Club 0' }).phase, 'gtb_guess');     // not b's badge
  for(let q = 0; q < 10; q++){ r.do(q % 2 ? 'b' : 'a', 'answer', { q, name:'Club ' + q }); r.do('a', 'go'); }
  let s = r.at();
  assert.equal(s.phase, 'gtb_guess'); assert.equal(s.g.qi, 10); assert.deepEqual(s.scores, { a:5, b:5 });
  r.do('a', 'answer', { q:10, name:'Club 10' }); r.do('a', 'go');
  r.do('b', 'giveup', { q:11 }); s = r.do('b', 'go');
  assert.equal(s.phase, 'over'); assert.equal(s.result.winner, 'a');
});

test('gtb: a silent lobby ends, and someone leaving does not hold it up', () => {
  const r = gtb(['a', 'b']);
  for(let i = 0; i < 4; i++){ r.wait(GTB.MS.guess); r.wait(GTB.MS.reveal); }
  assert.equal(r.at().result.reason, 'idle');
  const t = gtb(['a', 'b', 'c']);
  t.do('a', 'giveup', { q:0 }); t.do('b', 'giveup', { q:0 });
  assert.equal(t.do('c', 'leave').phase, 'gtb_reveal');
});

// ── Career Path ──
const paths = [['P', 4], ['Q', 3], ['R', 5], ['S', 6]];
const cp = (names, more) => { const r = room('cp', names, { qs:paths, ...more }); r.wait(CP.MS.intro); return r; };

test('cp: naming the player early is worth more', () => {
  const early = cp(['a', 'b']).do('a', 'answer', { q:0, c:1, name:'P' });
  assert.equal(early.scores.a, 4);
  const r = cp(['a', 'b']);
  r.wait(CP.MS.step); r.wait(CP.MS.step);
  assert.equal(r.at().g.shown, 3);
  assert.equal(r.do('b', 'answer', { q:0, c:3, name:'P' }).scores.b, 2);
});

test('cp: one guess per club, and when everyone has tried the next club opens', () => {
  const r = cp(['a', 'b']);
  r.do('a', 'answer', { q:0, c:1, name:'' });
  let s = r.do('a', 'answer', { q:0, c:1, name:'P' });
  assert.equal(s.scores.a, 0); assert.equal(s.g.shown, 1);
  s = r.do('b', 'giveup', { q:0, c:1 });
  assert.equal(s.g.shown, 2); assert.deepEqual(s.g.tried, {});
  assert.equal(r.do('a', 'answer', { q:0, c:2, name:'P' }).scores.a, 3);
});

test('cp: with all clubs open the clock ends it without a point', () => {
  const r = cp(['a', 'b']);
  r.do('a', 'answer', { q:0, c:1, name:'' });
  r.wait(CP.MS.step * 3); r.wait(CP.MS.last);
  const s = r.at();
  assert.equal(s.phase, 'cp_reveal'); assert.equal(s.g.winner, null);
});

test('cp: on one phone a miss opens a club for the other, both get a last go', () => {
  const r = cp(['a', 'b'], { turns:true });
  let s = r.do('a', 'answer', { q:0, c:1, name:'' });
  assert.equal(s.turn, 'b'); assert.equal(s.g.shown, 2);
  s = r.do('b', 'giveup', { q:0, c:2 }); s = r.do('a', 'giveup', { q:0, c:3 });
  assert.equal(s.g.shown, 4); assert.equal(s.turn, 'b');
  s = r.do('b', 'giveup', { q:0, c:4 });
  assert.equal(s.phase, 'cp_guess'); assert.equal(s.turn, 'a');
  s = r.do('a', 'answer', { q:0, c:4, name:'P' });
  assert.deepEqual(s.scores, { a:1, b:0 });
  assert.equal(r.do('a', 'go').turn, 'b');                            // the other one starts the next player
});

test('cp: the match ends at fifteen points or when the players run out', () => {
  const r = cp(['a', 'b']);
  for(let q = 0; q < 4; q++){ r.do('a', 'answer', { q, c:1, name:paths[q][0] }); r.wait(CP.MS.reveal); }
  const s = r.at();
  assert.equal(s.phase, 'over'); assert.equal(s.result.winner, 'a'); assert.equal(s.scores.a, 18);
});

// ── Higher or Lower ──
const line = [['A', 10], ['B', 20], ['C', 15], ['D', 15], ['E', 30], ['F', 5], ['G', 9], ['H', 1]];
const hol = (names, more) => { const r = room('hol', names, { cat:'assists', deck:'modern', ps:line, ...more }); r.wait(HOL.MS.intro); return r; };

test('hol: everyone answers the same pair, a wrong answer or none costs a life', () => {
  const r = hol(['a', 'b', 'c']);
  r.do('a', 'answer', { q:0, up:true });
  r.do('b', 'answer', { q:0, up:false });
  assert.equal(r.at().phase, 'hol_guess');
  r.wait(HOL.MS.guess);
  const s = r.at();
  assert.equal(s.phase, 'hol_reveal'); assert.deepEqual(s.g.lives, { a:3, b:2, c:2 }); assert.equal(s.scores.a, 1);
});

test('hol: an equal number counts as right either way', () => {
  const r = hol(['a', 'b']);
  [[true, true], [false, false]].forEach(([x, y], q) => { r.do('a', 'answer', { q, up:x }); r.do('b', 'answer', { q, up:y }); r.wait(HOL.MS.reveal); });
  r.do('a', 'answer', { q:2, up:true });
  assert.deepEqual(r.do('b', 'answer', { q:2, up:false }).g.lives, { a:3, b:3 });
});

test('hol: the last one left wins, and nobody is out when all fall together', () => {
  const r = hol(['a', 'b']);
  const truth = [true, false, true, true, false, true, false];
  for(let q = 0; q < 3; q++){ if(q === 2) continue; r.do('a', 'answer', { q, up:truth[q] }); r.do('b', 'answer', { q, up:!truth[q] }); r.wait(HOL.MS.reveal); if(q === 1){ r.do('a', 'answer', { q:2, up:true }); r.do('b', 'answer', { q:2, up:true }); r.wait(HOL.MS.reveal); } }
  r.do('a', 'answer', { q:3, up:true });
  let s = r.do('b', 'answer', { q:3, up:false });
  assert.equal(s.g.lives.b, 0); r.wait(HOL.MS.reveal);
  s = r.at(); assert.equal(s.phase, 'over'); assert.equal(s.result.winner, 'a');

  const t = hol(['a', 'b']);
  [0, 1].forEach(q => { ['a', 'b'].forEach(p => t.do(p, 'answer', { q, up:!truth[q] })); t.wait(HOL.MS.reveal); });
  ['a', 'b'].forEach(p => t.do(p, 'answer', { q:2, up:true })); t.wait(HOL.MS.reveal);
  ['a', 'b'].forEach(p => t.do(p, 'answer', { q:3, up:false }));
  s = t.at(); assert.deepEqual(s.g.lives, { a:1, b:1 }); t.wait(HOL.MS.reveal);
  assert.equal(t.at().phase, 'hol_guess');
});

test('hol: on one phone the players take a pair each', () => {
  const r = hol(['a', 'b'], { turns:true });
  assert.equal(r.do('b', 'answer', { q:0, up:true }).phase, 'hol_guess');
  let s = r.do('a', 'answer', { q:0, up:false });
  assert.equal(s.phase, 'hol_reveal'); assert.deepEqual(s.g.lives, { a:2, b:3 });
  s = r.do('a', 'go'); assert.equal(s.turn, 'b');
});

console.log(count + ' tests passed');
