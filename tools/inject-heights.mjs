#!/usr/bin/env node
// Inject ht (height in cm) into DAILY_CUR entries in daily.js
import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

const heights = JSON.parse(readFileSync(join(import.meta.dirname, 'heights.json'), 'utf8'));
const dailyPath = join(import.meta.dirname, '..', 'data', 'daily.js');
let src = readFileSync(dailyPath, 'utf8');

const curMatch = src.match(/const DAILY_CUR\s*=\s*(\[[\s\S]*?\]);/);
if (!curMatch) { console.error('Cannot find DAILY_CUR'); process.exit(1); }

const players = JSON.parse(curMatch[1]);
let added = 0;
for (const p of players) {
  if (heights[p.n]) {
    p.ht = heights[p.n];
    added++;
  }
}

console.log(`Added ht to ${added}/${players.length} players`);

// Replace DAILY_CUR in source
const newCur = 'const DAILY_CUR = ' + JSON.stringify(players) + ';';
src = src.replace(/const DAILY_CUR\s*=\s*\[[\s\S]*?\];/, newCur);
writeFileSync(dailyPath, src);
console.log('Updated daily.js');
