// Draws one football per era: badges/ball-*.svg, the pictures for Legends, the decades and Current players. node tools/build-era-balls.mjs
import { writeFileSync } from 'fs';
const r1 = n => +n.toFixed(2), at = (a, r) => [r1(32 + Math.sin(a) * r), r1(32 - Math.cos(a) * r)], T = Math.PI * 2;
const five = (n, r, turn = 0) => Array.from({ length:n }, (_, i) => at((i + turn) * T / n, r));
const poly = pts => 'M' + pts.map(p => p.join(' ')).join('L') + 'Z';
const turn = (n, body) => Array.from({ length:n }, (_, i) => `<g transform="rotate(${i * 360 / n} 32 32)">${body}</g>`).join('');

const BALLS = {
  // stitched leather with laces
  legends:{ from:'#d79a62', to:'#7d4520', edge:'#43230f', art:(() => {
    const seams = 'M2 21Q32 15 62 21M2 43Q32 49 62 43M22 18.500Q20 32 22 45.500M42 18.500Q44 32 42 45.500M22 25.500Q32 24 42 25.500M22 38.500Q32 40 42 38.500M27 2Q24 9 25 17.500M37 2Q40 9 39 17.500M27 62Q24 55 25 46.500M37 62Q40 55 39 46.500M3 28Q12 26 21 27M3 36Q12 38 21 37M61 28Q52 26 43 27M61 36Q52 38 43 37';
    return `<path d="${seams}" transform="translate(0 .9)" fill="none" stroke="#f0bf8e" stroke-opacity=".7" stroke-width="1.100"/><path d="${seams}" fill="none" stroke="#43230f" stroke-width="1.700" stroke-linecap="round"/>
<path d="M26.500 32H37.500" stroke="#43230f" stroke-width="2.200" stroke-linecap="round"/><path d="M28 29.300v5.400M30.700 29.300v5.400M33.400 29.300v5.400M36.100 29.300v5.400" stroke="#fff3df" stroke-width="1.500" stroke-linecap="round"/>`; })() },
  // black and white
  '90':{ from:'#ffffff', to:'#c9d2ce', edge:'#1d2623', art:(() => {
    const mid = five(5, 11), out = five(5, 21.500);
    const patches = out.map((p, i) => { const a = i * T / 5; return poly([p, at(a + .33, 25), at(a + .30, 32), at(a - .30, 32), at(a - .33, 25)]); }).join('');
    const seams = mid.map((p, i) => `M${p.join(' ')}L${out[i].join(' ')}`).join('') + out.map((_, i) => `M${at(i * T / 5 + .33, 25).join(' ')}L${at((i + 1) * T / 5 - .33, 25).join(' ')}`).join('');
    return `<path d="${poly(mid)}${patches}" fill="#1b2320"/><path d="${seams}" stroke="#1b2320" stroke-width="1.700" fill="none"/>`; })() },
  // champagne with gold and red blades
  '00':{ from:'#fffdf4', to:'#d9cda6', edge:'#5b4715', art:`<g fill="none" stroke="#b9a970" stroke-width="1">${turn(3, '<path d="M32 32L58 47M32 2V12"/>')}</g>
${turn(3, `<path d="M32 28C26 22 23 13 32 3.500C41 13 38 22 32 28Z" fill="#c79a2b" stroke="#6d5212" stroke-width="1.200"/><path d="M32 24.500C29 19.500 28 13.500 32 8C36 13.500 35 19.500 32 24.500Z" fill="#d3262f"/><path d="M36.500 23C42 20 47 20 51 23C46 27 40 28 36.500 27Z" fill="#7a6a2c"/>`)}<circle cx="32" cy="32" r="3.200" fill="#6d5212"/>` },
  // ribbons
  '10':{ from:'#ffffff', to:'#cfd9e2', edge:'#1c2c4a', art:turn(3, `<path d="M32 30C22 24 20 10 30 -1L40 1C30 10 30 20 37 27Z" fill="#1f5fc4"/><path d="M33.500 29C27 22 26 11 35 0L38 .6C30 11 31 20 37 27Z" fill="#f07c1e"/><path d="M31 31C20 26 15 14 23 2L27 0C20 12 23 23 32 29Z" fill="#23a05a"/>`) },
  // big waves of colour
  now:{ from:'#ffffff', to:'#d3dade', edge:'#1a2733', art:`${[['#d92b3a', 0], ['#1c66d1', 120], ['#1f9a53', 240]].map(([c, a]) => `<g transform="rotate(${a} 32 32)"><path d="M32 30C24 26 14 24 6 8C16 -6 44 -8 54 6C50 18 42 26 32 30Z" fill="${c}"/><path d="M32 24C27 21 20 18 15 9C22 2 40 1 47 8C44 16 38 21 32 24Z" fill="#fff" fill-opacity=".2"/></g>`).join('')}<g stroke="#fff" stroke-width="3.200" fill="none">${turn(3, '<path d="M32 32C38 28 48 22 56 7"/>')}</g>` }
};
for(const [key, b] of Object.entries(BALLS)) writeFileSync(`badges/ball-${key}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><radialGradient id="b" cx=".38" cy=".32" r=".8"><stop stop-color="${b.from}"/><stop offset="1" stop-color="${b.to}"/></radialGradient><radialGradient id="s" cx=".4" cy=".34" r=".68"><stop offset=".55" stop-opacity="0"/><stop offset="1" stop-opacity=".42"/></radialGradient><clipPath id="c"><circle cx="32" cy="32" r="30"/></clipPath></defs>
<g clip-path="url(#c)"><circle cx="32" cy="32" r="30" fill="url(#b)"/>${b.art}<circle cx="32" cy="32" r="30" fill="url(#s)"/></g><ellipse cx="22" cy="15" rx="8" ry="4.500" transform="rotate(-34 22 15)" fill="#fff" fill-opacity=".45"/><circle cx="32" cy="32" r="30" fill="none" stroke="${b.edge}" stroke-width="1.800"/></svg>\n`);
