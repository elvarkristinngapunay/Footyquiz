// Turns the approved Number Rally question deck into the small file the game loads.
// node tools/build-number-rally.mjs <folder with the original deck.js and engine.js>
// Out: data/number-rally.js, one row per question: { name, team, type, context, year, num, kit, level, same }
//   level = Easy | Medium | Hard, same = number shared by every question about the same player, team and year (never asked twice in a match)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const from = process.argv[2];
if(!from) throw new Error('Which folder has deck.js and engine.js?');
const box = vm.createContext({ console });
vm.runInContext('var globalThis = this;' + fs.readFileSync(path.join(from, 'engine.js'), 'utf8'), box);
const deck = vm.runInContext(fs.readFileSync(path.join(from, 'deck.js'), 'utf8').replace(/^const DECK\s*=/, 'DECK =') + ';DECK', box);
const NR = vm.runInContext('NR', box);


const keys = [];
const rows = deck.map(q => {
  const key = NR.questionKey(q);
  if(!keys.includes(key)) keys.push(key);
  if (/^#da291c$/i.test(q.kit.body) && /^#ffe500$/i.test(q.kit.accent)) q.kit.accent = '#FFFFFF';      // United: white trim, not yellow
  const kit = Object.fromEntries(Object.entries(q.kit).filter(([k, v]) => v !== null && !['num', 'country', 'kitAccuracy', 'gkBody', 'gkAccent'].includes(k)));
  return { name:q.name, team:q.team, type:q.type, context:q.context, year:q.year, num:q.num, kit, level:NR.questionDifficulty(q, deck), same:keys.indexOf(key) };
});

const bad = rows.filter(q => !Number.isInteger(q.num) || q.num < 1 || q.num > 99 || !q.name || !q.team || !q.kit.body || !q.kit.label);
if(bad.length) throw new Error('Broken questions: ' + JSON.stringify(bad.slice(0, 3)));
const twoAnswers = new Map();
rows.forEach(q => twoAnswers.set(q.same, new Set([...(twoAnswers.get(q.same) || []), q.num])));
const split = rows.filter(q => twoAnswers.get(q.same).size > 1);
const keepers = deck.filter(q => q.position === 'GK' && q.num === 1);

fs.writeFileSync(new URL('../data/number-rally.js', import.meta.url),
  '// Number Rally questions, made by tools/build-number-rally.mjs from the approved deck. Do not edit by hand.\nwindow.NR_DECK = [\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n];\n');
const by = f => rows.reduce((o, r) => ({ ...o, [f(r)]:(o[f(r)] || 0) + 1 }), {});
console.log(rows.length, 'questions,', keys.length, 'different;', JSON.stringify(by(r => r.type)), JSON.stringify(by(r => r.level)), JSON.stringify(by(r => Math.floor(r.year / 10) * 10)));
console.log('same player, team and year with two numbers:', split.map(q => `${q.name} ${q.team} ${q.context} #${q.num}`));
console.log('goalkeepers with number 1:', keepers.length);
