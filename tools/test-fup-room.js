// node tools/test-fup-room.js
const assert = require('node:assert/strict');
const E = require('../fup-room-engine.js');
let count = 0;
const test = (title, fn) => { fn(); count++; console.log('ok', title); };

const ANSWERS = { a:['A','B','C','D','E','F'], b:['G','H','I'], c:['J','K'] };
const cat = { cap:k => (ANSWERS[k] || []).length, has:(k, n) => (ANSWERS[k] || []).includes(n) };

// A room where each call appends a move at a chosen time.
function room(mode, names, chosen = 'a'){
  const ev = [];
  const r = {
    ev,
    say(t, player, type, data){ ev.push({ t, player, type, data }); return r; },
    at(t){ return E.replay(ev, t, cat); }
  };
  names.forEach((n, i) => r.say(i, n, 'join', { name:n }));
  r.say(10, names[0], 'setup', { mode, key:chosen });
  r.say(20, names[0], 'start', { keys:['a','b','c'], seed:7 });
  return r;
}
const GO = 20 + E.MS.intro;   // first moment of play

test('lobby: needs two players; a third joins; names are trimmed', () => {
  const r = { ev:[] };
  const s = E.replay([{t:0,player:'x',type:'join',data:{name:'  Anna  '}}, {t:1,player:'x',type:'start',data:{keys:['a'],seed:1}}], 100, cat);
  assert.equal(s.phase, 'lobby');
  assert.equal(s.players[0].name, 'Anna');
});

test('last man standing, two players: turns pass and repeats are ignored', () => {
  const r = room('lms', ['x','y']);
  assert.equal(r.at(GO).phase, 'turn');
  assert.equal(r.at(GO).turn, 'x');
  r.say(GO + 1, 'y', 'answer', { name:'A' });                 // not y's turn
  r.say(GO + 2, 'x', 'answer', { name:'Nope' });
  r.say(GO + 3, 'x', 'answer', { name:'A' });
  r.say(GO + 4, 'y', 'answer', { name:'A' });                 // already named
  const s = r.at(GO + 5);
  assert.deepEqual(s.named, [{ name:'A', by:'x' }]);
  assert.equal(s.turn, 'y');
});

test('last man standing: survivor who is ahead wins; level means golden goal', () => {
  let r = room('lms', ['x','y']);
  r.say(GO + 1, 'x', 'answer', { name:'A' });
  let s = r.at(GO + 1 + E.MS.turn);                            // y runs out
  assert.equal(s.phase, 'over');
  assert.equal(s.result.winner, 'x');
  r = room('lms', ['x','y']);
  s = r.at(GO + E.MS.turn);                                    // x runs out, 0-0
  assert.equal(s.golden, true);
  assert.equal(s.turn, 'y');
  r.say(GO + E.MS.turn + 5, 'y', 'answer', { name:'B' });
  assert.equal(r.at(GO + E.MS.turn + 6).result.winner, 'y');
  r = room('lms', ['x','y']);
  assert.equal(r.at(GO + 2 * E.MS.turn).result.winner, null, 'golden goal missed is a draw');
});

test('last man standing, three players: out players are skipped', () => {
  const r = room('lms', ['x','y','z']);
  r.say(GO + 1, 'x', 'answer', { name:'A' });
  r.say(GO + 2, 'y', 'giveup');
  let s = r.at(GO + 3);
  assert.equal(s.turn, 'z');
  r.say(GO + 4, 'z', 'answer', { name:'B' });
  s = r.at(GO + 5);
  assert.equal(s.turn, 'x', 'y is skipped');
});

test('raise or call, three players: bids go round, caller scores on a miss', () => {
  const r = room('raise', ['x','y','z']);
  r.say(GO + 1, 'x', 'bid', { n:2 }).say(GO + 2, 'y', 'bid', { n:3 }).say(GO + 3, 'z', 'call');
  let s = r.at(GO + 4);
  assert.equal(s.phase, 'ready');
  assert.equal(s.bidder, 'y');
  assert.equal(s.caller, 'z');
  r.say(GO + 5, 'y', 'go').say(GO + 6, 'y', 'answer', { name:'A' });
  s = r.at(GO + 5 + E.MS.attempt);
  assert.equal(s.result.winner, 'z');
  assert.equal(s.scores.z, 1);
});

test('raise or call: cap, success, and the next round opens with the next player', () => {
  const r = room('raise', ['x','y']);
  r.say(GO + 1, 'x', 'bid', { n:7 });                          // over the 6 possible
  r.say(GO + 2, 'x', 'bid', { n:2 }).say(GO + 3, 'y', 'call').say(GO + 4, 'x', 'go');
  r.say(GO + 5, 'x', 'answer', { name:'A' }).say(GO + 6, 'x', 'answer', { name:'A' }).say(GO + 7, 'x', 'answer', { name:'B' });
  let s = r.at(GO + 8);
  assert.equal(s.scores.x, 1);
  s = r.at(GO + 7 + E.MS.raisePause + E.MS.intro);
  assert.equal(s.phase, 'bidding');
  assert.equal(s.turn, 'y');
  assert.notEqual(s.key, 'a', 'a new category');
});

test('raise or call: not answering a bid counts as calling it', () => {
  const r = room('raise', ['x','y']);
  r.say(GO + 1, 'x', 'bid', { n:2 });
  const s = r.at(GO + 1 + E.MS.bid);
  assert.equal(s.phase, 'ready');
  assert.equal(s.caller, 'y');
});

test('goal rush: everyone plays at once, lists count once, most names scores', () => {
  const r = room('rush', ['x','y','z']);
  assert.equal(r.at(GO).phase, 'rush');
  r.say(GO + 100, 'x', 'list', { round:1, names:['A','B','B','Nope'] });
  r.say(GO + 101, 'x', 'list', { round:1, names:['A','B','C','D'] });   // second list ignored
  r.say(GO + 102, 'y', 'list', { round:1, names:['A'] });
  assert.equal(r.at(GO + 103).phase, 'rush');
  r.say(GO + 104, 'z', 'list', { round:1, names:['A'] });
  const s = r.at(GO + 105);
  assert.equal(s.phase, 'result');
  assert.equal(s.result.winner, 'x');
  assert.equal(s.lists.x.length, 2);
});

test('goal rush: a tie gives no goal; a silent phone does not hold the round up', () => {
  const r = room('rush', ['x','y','z']);
  r.say(GO + 100, 'x', 'list', { round:1, names:['A'] }).say(GO + 101, 'y', 'list', { round:1, names:['B'] });
  const s = r.at(GO + E.MS.rush + E.MS.collect);
  assert.equal(s.phase, 'result');
  assert.equal(s.result.winner, null);
});

test('a list for an earlier round is ignored', () => {
  const r = room('rush', ['x','y']);
  r.say(GO + 100, 'x', 'list', { round:9, names:['A'] });
  assert.deepEqual(r.at(GO + 101).lists, {});
});

test('match ends at five goals, then rematch starts level', () => {
  const r = room('rush', ['x','y']);
  let t = GO, s = r.at(t);
  while(s.phase !== 'over'){
    r.say(t + 1, 'x', 'list', { round:s.round, names:[ANSWERS[s.key][0]] });
    r.say(t + 2, 'y', 'list', { round:s.round, names:[] });
    t += 2 + E.MS.rushPause + E.MS.intro;
    s = r.at(t);
  }
  assert.equal(s.scores.x, 5);
  assert.equal(s.result.winner, 'x');
  r.say(t + 10, 'y', 'start', { keys:['a','b','c'], seed:9 });
  assert.equal(r.at(t + 11).phase, 'over');                 // only the host restarts
  r.say(t + 12, 'x', 'start', { keys:['a','b','c'], seed:9 });
  s = r.at(t + 13);
  assert.deepEqual(s.scores, { x:0, y:0 });
  assert.equal(s.round, 1);
});

test('categories: every one is used before any repeats', () => {
  const s = room('rush', ['x','y']).at(GO);
  const seen = [1,2,3].map(n => E.categoryFor(s, n));
  assert.deepEqual([...seen].sort(), ['a','b','c']);
  assert.equal(E.categoryFor(s, 4), seen[0]);
});

test('leaving: the last player left wins; rejoining keeps the same seat', () => {
  const r = room('rush', ['x','y']);
  r.say(GO + 1, 'y', 'leave');
  let s = r.at(GO + 2);
  assert.equal(s.phase, 'over');
  assert.equal(s.result.winner, 'x');
  r.say(GO + 3, 'y', 'join', { name:'y' });
  s = r.at(GO + 4);
  assert.equal(s.players.length, 2);
  assert.equal(s.players[1].gone, false);
});

test('joining mid-game watches until the next match', () => {
  const r = room('lms', ['x','y']);
  r.say(GO + 1, 'w', 'join', { name:'w' }).say(GO + 2, 'x', 'answer', { name:'A' }).say(GO + 3, 'y', 'answer', { name:'B' });
  const s = r.at(GO + 4);
  assert.equal(s.players[2].playing, false);
  assert.equal(s.turn, 'x');
});

test('an abandoned room stops instead of looping for ever', () => {
  assert.equal(room('rush', ['x','y']).at(1e9).phase, 'over');
  assert.equal(room('raise', ['x','y']).at(1e9).phase, 'over');
  assert.equal(room('lms', ['x','y']).at(1e9).phase, 'over');
});

test('two phones replaying the same moves agree, whenever they look', () => {
  const r = room('raise', ['x','y']);
  r.say(GO + 1, 'x', 'bid', { n:3 }).say(GO + 2, 'y', 'call').say(GO + 3, 'x', 'go').say(GO + 9, 'x', 'giveup');
  assert.deepEqual(r.at(GO + 100), r.at(GO + 100));
  assert.deepEqual(r.at(GO + 100).scores, { x:0, y:1 });
});

console.log(count + ' tests passed');
