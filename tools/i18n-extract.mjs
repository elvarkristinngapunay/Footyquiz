// Lists the text that the game builds in JavaScript (string and template literals), as candidates for data/i18n-*.js.
// The text that is already in index.html is collected in the browser instead: I18N.collect() on the page lists what a language still lacks.
//   node tools/i18n-extract.mjs [file ...]   (default: the inline scripts of index.html, dailychallenge.js, iceland.js)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = process.argv.slice(2).length ? process.argv.slice(2) : ['index.html', 'dailychallenge.js', 'iceland.js'];
const out = new Map();
const add = (s, f) => {
  s = s.replace(/\\n/g, ' ').replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  if (s.length < 3 || !/[A-Za-z]{3}/.test(s)) return;
  if (/^(https?:|\.{0,2}\/|#|data:|rgba?\(|var\(|[a-z]+[A-Z]\w*$|[\w-]+\.(png|jpg|jpeg|svg|webp|js|css|mp3)$)/.test(s)) return;     // urls, paths, colours, camelCase names, files
  if (/[{};=]|=>|function|\.style|px\b|rem\b|flex|solid|rgba|#[0-9a-f]{3,6}/i.test(s) && !/\s[A-Z][a-z]/.test(s)) return;           // css / code
  if (!/\s/.test(s) && !/^[A-Z][a-zA-Z'’ -]{3,}$/.test(s)) return;                                                                      // one lower-case word is almost never text
  if (!out.has(s)) out.set(s, new Set()); out.get(s).add(f);
};
for (const f of files) {
  let src = fs.readFileSync(path.join(ROOT, f), 'utf8');
  if (f.endsWith('.html')) src = [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
  src = src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');                                            // comments
  for (const m of src.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) add(m[1] ?? m[2], f);
  for (const m of src.matchAll(/`((?:[^`\\]|\\.)*)`/g)) {
    // text between the ${…} parts and between the tags
    const body = m[1].replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, '\u0001');
    for (const piece of body.split(/<[^>]*>|\u0001/)) add(piece, f);
    if (/<(b|i|em|strong|small)>/.test(body) && !/<[a-z]+\s/.test(body.replace(/<(b|i|em|strong|small)>/g, ''))) add(body.replace(/\u0001/g, '{0}'), f + ' (sentence with markup)');
  }
}
const list = [...out.entries()].sort((a, b) => a[0].localeCompare(b[0]));
console.log(`${list.length} candidates`);
for (const [s, f] of list) console.log(s);
