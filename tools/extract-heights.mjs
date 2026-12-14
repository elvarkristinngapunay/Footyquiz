#!/usr/bin/env node
// Extract height from Wikipedia HTML infoboxes for DAILY_CUR players
import { readFileSync, readdirSync, writeFileSync } from 'fs';
import { join } from 'path';

const wikiDir = join(import.meta.dirname, '..', 'data', 'raw', 'wikipedia', 'legends');
const dailyPath = join(import.meta.dirname, '..', 'data', 'daily.js');

// Read DAILY_CUR
const dailySrc = readFileSync(dailyPath, 'utf8');
const curMatch = dailySrc.match(/const DAILY_CUR\s*=\s*(\[[\s\S]*?\]);/);
if (!curMatch) { console.error('Cannot find DAILY_CUR'); process.exit(1); }
const players = JSON.parse(curMatch[1]);

// Build name→filename map from wiki dir using raw filename (lowercased)
const wikiFiles = readdirSync(wikiDir).filter(f => f.endsWith('.html'));
const rawNameToFile = new Map();
for (const f of wikiFiles) {
  rawNameToFile.set(f.replace('.html', '').toLowerCase(), f);
}

// Convert player name to wiki filename style: non-ASCII → _, spaces → _
function toWikiKey(name) {
  return name.replace(/ /g, '_').replace(/[^\x00-\x7F]/g, '_').toLowerCase();
}

// Strip everything to just ascii letters for fuzzy
function alphaOnly(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');
}

function extractHeight(html) {
  // Look for Height row in infobox: "1.87 m" or "187 cm" patterns
  const heightRow = html.match(/Height<\/th>[\s\S]*?<td[^>]*>([\s\S]*?)<\/td>/i);
  if (!heightRow) return null;
  const cell = heightRow[1];

  // Pattern: "1.87 m" or "1.87m"
  const mMatch = cell.match(/(\d+\.\d+)\s*(?:&nbsp;|\s)*m(?:\s|\(|<|&)/);
  if (mMatch) return Math.round(parseFloat(mMatch[1]) * 100);

  // Pattern: "187 cm"
  const cmMatch = cell.match(/(\d{3})\s*(?:&nbsp;|\s)*cm/);
  if (cmMatch) return parseInt(cmMatch[1]);

  // Pattern: just "1.87" in the cell with m context
  const bare = cell.match(/(\d+\.\d{2})/);
  if (bare && parseFloat(bare[1]) > 1.5 && parseFloat(bare[1]) < 2.2) {
    return Math.round(parseFloat(bare[1]) * 100);
  }

  return null;
}

let found = 0, notFound = 0, noHeight = 0;
const missing = [];
const heights = {};

for (const p of players) {
  // Try exact wiki-style key match
  let matched = rawNameToFile.get(toWikiKey(p.n)) || null;

  // Fuzzy: alpha-only match (strips all accents and non-letters)
  if (!matched) {
    const pAlpha = alphaOnly(p.n);
    for (const [rawKey, file] of rawNameToFile) {
      if (alphaOnly(rawKey) === pAlpha) { matched = file; break; }
    }
  }

  // Last resort: first+last name parts match
  if (!matched) {
    const parts = alphaOnly(p.n).match(/.{3,}/g) || [];
    if (parts.length >= 2) {
      const first = parts[0], last = parts[parts.length - 1];
      for (const [rawKey, file] of rawNameToFile) {
        const wAlpha = alphaOnly(rawKey);
        if (wAlpha.includes(last) && wAlpha.includes(first)) { matched = file; break; }
      }
    }
  }

  if (!matched) {
    notFound++;
    missing.push(p.n);
    continue;
  }

  const html = readFileSync(join(wikiDir, matched), 'utf8');
  const ht = extractHeight(html);
  if (ht) {
    found++;
    heights[p.n] = ht;
  } else {
    noHeight++;
    missing.push(p.n + ' (file found, no height)');
  }
}

console.log(`\nResults: ${found} heights found, ${notFound} no wiki file, ${noHeight} no height in file`);
console.log(`Coverage: ${found}/${players.length} = ${(found/players.length*100).toFixed(1)}%`);

if (missing.length) {
  console.log(`\nMissing (${missing.length}):`);
  missing.forEach(m => console.log('  - ' + m));
}

// Show height distribution
const vals = Object.values(heights);
vals.sort((a,b) => a-b);
console.log(`\nHeight range: ${vals[0]}cm - ${vals[vals.length-1]}cm`);
console.log(`Median: ${vals[Math.floor(vals.length/2)]}cm`);

// Output as JSON for use
writeFileSync(join(import.meta.dirname, 'heights.json'), JSON.stringify(heights, null, 2));
console.log(`\nWrote heights.json with ${Object.keys(heights).length} entries`);
