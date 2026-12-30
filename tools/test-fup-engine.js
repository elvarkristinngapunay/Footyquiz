// node tools/test-fup-engine.js
const assert = require('node:assert/strict');
const E = require('../fup-engine.js');
let count = 0;
const test = (title, fn) => { fn(); count++; console.log('ok', title); };

test('raise or call: bidding alternates and only goes up', () => {
  const s = E.newMatch('raise', 20, 0);
  assert.equal(s.turn, 0);
  assert.equal(E.call(s), false, 'nothing to call yet');
  assert.equal(E.bid(s, 0), false);
  assert.equal(E.bid(s, 10), true);
  assert.equal(s.turn, 1);
  assert.equal(E.bid(s, 10), false, 'same number is not a raise');
  assert.equal(E.bid(s, 12), true);
  assert.equal(E.call(s), true);
  assert.equal(s.bidder, 1);
  assert.equal(E.bid(s, 15), false, 'no bids after a call');
});

test('raise or call: bid is capped, call still allowed at the cap', () => {
  const s = E.newMatch('raise', 7, 0);
  assert.equal(E.bid(s, 8), false);
  assert.equal(E.bid(s, 7), true);
  assert.equal(E.bid(s, 8), false);
  assert.equal(E.call(s), true);
});

test('raise or call: reaching the bid scores one goal; duplicates never count', () => {
  const s = E.newMatch('raise', 20, 0);
  E.bid(s, 2); E.call(s);
  assert.equal(E.answerRaise(s, 'A', 0), 'closed', 'clock not started');
  E.startRaise(s, 1000);
  assert.equal(E.answerRaise(s, 'A', 1100), 'ok');
  assert.equal(E.answerRaise(s, 'A', 1200), 'duplicate');
  assert.deepEqual(s.scores, [0, 0]);
  assert.equal(E.answerRaise(s, 'B', 1300), 'ok');
  assert.deepEqual(s.scores, [1, 0]);
  assert.equal(E.answerRaise(s, 'C', 1400), 'closed');
  assert.equal(E.failRaise(s, 'time', 99999), false, 'one result per round');
  assert.deepEqual(s.scores, [1, 0]);
});

test('raise or call: timeout, late answer and give up all give the challenger the goal', () => {
  let s = E.newMatch('raise', 20, 0);
  E.bid(s, 3); E.call(s); E.startRaise(s, 0);
  assert.equal(E.failRaise(s, 'time', 29999), false);
  assert.equal(E.failRaise(s, 'time', 30000), true);
  assert.deepEqual(s.scores, [0, 1]);
  s = E.newMatch('raise', 20, 0);
  E.bid(s, 1); E.call(s); E.startRaise(s, 0);
  assert.equal(E.answerRaise(s, 'A', 30000), 'closed');
  assert.deepEqual(s.scores, [0, 1]);
  s = E.newMatch('raise', 20, 0);
  E.bid(s, 3); E.call(s); E.startRaise(s, 0);
  E.failRaise(s, 'gaveup', 5);
  assert.deepEqual(s.scores, [0, 1]);
});

test('opening bidder alternates each round', () => {
  const s = E.newMatch('raise', 20, 0);
  const openers = [];
  for(let i = 0; i < 4; i++){
    openers.push(s.turn);
    E.bid(s, 1); E.call(s); E.startRaise(s, 0); E.answerRaise(s, 'A', 1);
    E.nextRound(s, 20);
  }
  assert.deepEqual(openers, [0, 1, 0, 1]);
});

test('match ends at five goals and stays ended', () => {
  const s = E.newMatch('raise', 20, 0);
  while(s.phase !== 'matchOver'){
    E.bid(s, 1); E.call(s); E.startRaise(s, 0);
    E.answerRaise(s, 'A', 1);
    E.nextRound(s, 20);
  }
  assert.equal(Math.max(...s.scores), 5);
  assert.equal(E.nextRound(s, 20).phase, 'matchOver');
  assert.equal(E.bid(s, 2), false);
  assert.deepEqual(E.newMatch('raise', 20, 0).scores, [0, 0], 'rematch starts level');
});

test('goal rush: own lists, own duplicates, most names wins', () => {
  const s = E.newMatch('rush', 20, 0);
  E.startRush(s, 0, 0);
  assert.equal(E.answerRush(s, 0, 'A', 1), 'ok');
  assert.equal(E.answerRush(s, 0, 'A', 2), 'duplicate');
  assert.equal(E.answerRush(s, 0, 'B', 3), 'ok');
  E.finishRush(s, 0);
  assert.equal(s.phase, 'playing');
  assert.equal(s.turn, 1);
  assert.equal(E.answerRush(s, 0, 'C', 4), 'closed');
  E.startRush(s, 1, 100000);
  assert.equal(E.answerRush(s, 1, 'A', 100001), 'ok', 'the other player may use the same name');
  E.finishRush(s, 1);
  assert.equal(s.phase, 'roundOver');
  assert.deepEqual(s.scores, [1, 0]);
});

test('goal rush: a tie gives no goal', () => {
  const s = E.newMatch('rush', 20, 0);
  for(const p of [0, 1]){ E.startRush(s, p, 0); E.answerRush(s, p, 'A', 1); E.finishRush(s, p); }
  assert.deepEqual(s.scores, [0, 0]);
  assert.equal(s.result.winner, null);
  assert.equal(E.nextRound(s, 20).turn, 1, 'other player goes first');
});

test('goal rush: both clocks can run at the same time', () => {
  const s = E.newMatch('rush', 20, 0);
  assert.equal(E.startRush(s, 0, 0), true);
  assert.equal(E.startRush(s, 1, 0), true);
  E.answerRush(s, 1, 'A', 10);
  E.answerRush(s, 0, 'A', 11);
  E.answerRush(s, 1, 'B', 12);
  assert.equal(E.answerRush(s, 0, 'Z', 60000), 'closed', 'late answer is refused');
  E.finishRush(s, 1);
  assert.deepEqual(s.scores, [0, 1]);
});

test('goal rush: naming every answer ends that attempt', () => {
  const s = E.newMatch('rush', 2, 0);
  E.startRush(s, 0, 0);
  E.answerRush(s, 0, 'A', 1); E.answerRush(s, 0, 'B', 2);
  assert.equal(s.done[0], true);
  assert.equal(s.turn, 1);
});

test('categories do not repeat until all are used', () => {
  const keys = ['a', 'b', 'c'], used = ['a'];
  for(let i = 0; i < 2; i++) used.push(E.nextCategory(keys, used));
  assert.deepEqual([...used].sort(), keys);
  const last = used[2];
  const next = E.nextCategory(keys, used);
  assert.notEqual(next, last);
  assert.equal(used.length, 0, 'pool starts over');
});

console.log(count + ' tests passed');
