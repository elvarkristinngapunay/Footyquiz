// Draws The Auction's pictures: the money bag, the coin and the game's card. node tools/build-auction-art.mjs
import { writeFileSync } from 'fs';
const r1 = n => +n.toFixed(1), at = (a, r) => [r1(Math.sin(a) * r), r1(-Math.cos(a) * r)];
const stops = list => list.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('');

const DEFS = `
<linearGradient id="rim" x2=".7" y2="1">${stops([[0,'#fffbe0'],[.28,'#ffdf6b'],[.62,'#e09a17'],[1,'#8a5208']])}</linearGradient>
<linearGradient id="step" x2=".7" y2="1">${stops([[0,'#8f5607'],[.5,'#c98512'],[1,'#fff0a8']])}</linearGradient>
<radialGradient id="face" cx=".36" cy=".28" r=".85">${stops([[0,'#fff6bd'],[.3,'#ffd84f'],[.7,'#eda41c'],[1,'#b36d0b']])}</radialGradient>
<linearGradient id="side" x2="1">${stops([[0,'#7a4506'],[.14,'#d08a14'],[.3,'#fff1ad'],[.44,'#f5b62c'],[.72,'#b46f0c'],[.9,'#7a4506'],[1,'#c98a20']])}</linearGradient>
<radialGradient id="skin" cx=".34" cy=".3" r=".85">${stops([[0,'#a9774d'],[.45,'#8d5c36'],[1,'#54321b']])}</radialGradient>
<linearGradient id="lip" x2=".25" y2="1">${stops([[0,'#b07f55'],[1,'#6e4526']])}</linearGradient>
<linearGradient id="in" x2="0" y2="1">${stops([[0,'#3d2412'],[1,'#1f1108']])}</linearGradient>
<linearGradient id="cord" x2="0" y2="1">${stops([[0,'#e3bd74'],[1,'#a87632']])}</linearGradient>
<filter id="s3" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="s7" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="7"/></filter>`;

// a football stamped into the metal, radius 24
const ball = (() => {
  const five = (r, turn = 0) => Array.from({ length:5 }, (_, i) => at((i + turn) * Math.PI * 2 / 5, r));
  const poly = pts => 'M' + pts.map(p => p.join(' ')).join('L') + 'Z', mid = five(9.5), out = five(18.5);
  const seams = mid.map((p, i) => `M${p.join(' ')}L${out[i].join(' ')}`).join('');
  const patches = out.map((p, i) => { const a = i * Math.PI * 2 / 5, l = at(a - .3, 24), r = at(a + .3, 24), nl = at(a - .36, 20.5), nr = at(a + .36, 20.5); return `M${p.join(' ')}L${nr.join(' ')}L${r.join(' ')}A24 24 0 0 0 ${l.join(' ')}L${nl.join(' ')}Z`; }).join('');
  const joins = out.map((_, i) => { const a = i * Math.PI * 2 / 5, b = (i + 1) * Math.PI * 2 / 5; return `M${at(a + .36, 20.5).join(' ')}L${at(b - .36, 20.5).join(' ')}`; }).join('');
  const art = (c, w) => `<circle r="24" fill="none" stroke="${c}" stroke-width="${w}"/><path d="${poly(mid)}${patches}" fill="${c}"/><path d="${seams}${joins}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  return `<g transform="translate(1.1 1.5)">${art('#fff3b5', 2.6)}</g>${art('#9a5b08', 2.6)}`;
})();
// the flat side of a coin, radius 46
const face = `<circle r="46" fill="url(#rim)"/><circle r="38.5" fill="url(#step)"/><circle r="36" fill="url(#face)"/>
<circle r="42.2" fill="none" stroke="#8a5208" stroke-opacity=".55" stroke-width="3.2" stroke-dasharray="0 5.3" stroke-linecap="round"/><circle cx="-.5" cy="-.7" r="42.2" fill="none" stroke="#fff6c8" stroke-width="2.4" stroke-dasharray="0 5.3" stroke-linecap="round"/>
${ball}
<path d="M-31 -13A34 34 0 0 1 4 -33.500A40 40 0 0 0 -31 -13Z" fill="#fff" opacity=".85"/><path d="M-44.500 -8A45 45 0 0 1 -8 -44.500" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".9"/>`;
// a coin seen from the front with its thick edge below
const coin = (x, y, r, turn = 0, flat = 1) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${r1(r / 46 * 100) / 100} ${r1(r / 46 * flat * 100) / 100})"><g transform="translate(3 8)"><circle r="46" fill="#7a4506"/><circle r="44.500" fill="none" stroke="#e0a02a" stroke-width="3" stroke-dasharray="2.200 2.400"/></g><circle r="46.800" fill="#5d3404"/>${face}</g>`;
// coins lying on top of each other
const pile = (x, y, n, rx, seed = 1) => {
  const ry = rx * .36, h = rx * .27; let out = '';
  for(let i = 0; i < n; i++){
    const dx = r1(Math.sin(i * 2.3 + seed) * rx * .09), cx = r1(x + dx), top = r1(y - (i + 1) * h);
    const ridges = Array.from({ length:23 }, (_, k) => { const a = Math.PI * (k + 1) / 24, px = r1(cx - Math.cos(a) * rx), py = r1(top + Math.sin(a) * ry); return `M${px} ${r1(py + 2)}v${r1(h - 3)}`; }).join('');
    out += `<path d="M${r1(cx - rx)} ${top}v${r1(h)}a${rx} ${r1(ry)} 0 0 0 ${2 * rx} 0v${r1(-h)}z" fill="url(#side)" stroke="#5d3404" stroke-width="1.6"/><path d="${ridges}" stroke="#6b3d04" stroke-opacity=".5" stroke-width="1.4"/>
<g transform="translate(${cx} ${top}) scale(${r1(rx / 46 * 100) / 100} ${r1(ry / 46 * 100) / 100})">${face}</g>`;
  }
  return out;
};

// the bag, 240 x 232, with an empty middle where the game writes how many coins are left
const BODY = 'M82 88C56 108 12 138 12 184C12 217 52 226 120 226C188 226 228 217 228 184C228 138 184 108 158 88Z';
const bag = `<path d="M60 42C54 27 66 20 78 25C88 13 104 16 112 21C122 12 138 14 146 22C158 16 174 20 174 33C184 37 182 47 178 53L156 84H84Z" fill="url(#in)" stroke="#2f1b0d" stroke-width="2.500"/>
${coin(95, 45, 18, -20)}${coin(147, 46, 18, 18)}${coin(121, 40, 20, 4)}
<path d="M56 45C60 56 71 53 77 48C85 60 100 60 108 51C118 62 134 60 142 51C150 60 165 58 169 49C179 53 184 49 185 44C188 58 172 74 158 92H82C68 74 52 60 56 45Z" fill="url(#lip)" stroke="#3a2210" stroke-width="2.500" stroke-linejoin="round"/>
<path d="M78 55C83 68 90 78 95 88M108 58C109 70 111 80 112 88M142 58C140 70 136 80 133 88M167 56C161 68 154 78 148 88" fill="none" stroke="#4a2c16" stroke-opacity=".55" stroke-width="2.500" stroke-linecap="round"/>
<path d="${BODY}" fill="url(#skin)" stroke="#3a2210" stroke-width="3"/>
<clipPath id="body"><path d="${BODY}"/></clipPath><g clip-path="url(#body)">
<path d="M92 92C76 122 52 142 44 176M108 92C102 114 95 126 91 142M132 92C138 114 147 128 151 144M148 92C166 122 190 144 198 178" fill="none" stroke="#3f2411" stroke-opacity=".5" stroke-width="6" stroke-linecap="round" filter="url(#s3)"/>
<path d="M20 208C60 227 180 227 222 206V232H18Z" fill="#2a170a" opacity=".45" filter="url(#s7)"/></g>
<path d="M152 92C163 99 169 110 167 124M157 90C172 93 183 102 186 114" fill="none" stroke="#5a3a14" stroke-width="7" stroke-linecap="round"/><path d="M152 92C163 99 169 110 167 124M157 90C172 93 183 102 186 114" fill="none" stroke="url(#cord)" stroke-width="4.200" stroke-linecap="round"/>
<path d="M80 86Q120 99 160 86" fill="none" stroke="#5a3a14" stroke-width="14" stroke-linecap="round"/><path d="M80 86Q120 99 160 86" fill="none" stroke="url(#cord)" stroke-width="10.500" stroke-linecap="round"/>
<path d="${Array.from({ length:11 }, (_, i) => { const t = (i + .5) / 11, x = 80 + 80 * t, y = 86 + 26 * t * (1 - t); return `M${r1(x - 2)} ${r1(y + 5)}Q${r1(x - 1)} ${r1(y)} ${r1(x + 3)} ${r1(y - 5)}`; }).join('')}" fill="none" stroke="#7d5320" stroke-width="2" stroke-linecap="round"/>`;

const svg = (box, body, more = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"${more}><defs>${DEFS}</defs>${body}</svg>\n`;
writeFileSync('data/auction-coin.svg', svg('0 0 100 100', coin(48.5, 46, 44)));
writeFileSync('data/auction-bag.svg', svg('0 0 240 232', bag));

const shadow = (x, y, rx, ry) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#010a05" opacity=".6" filter="url(#s7)"/>`;
writeFileSync('cards/auction.svg', svg('0 0 800 500', `<defs>
<radialGradient id="bg" cx=".5" cy=".5" r=".75">${stops([[0,'#2b7848'],[.55,'#0d3926'],[1,'#04140d']])}</radialGradient>
<linearGradient id="table" x2=".3" y2="1">${stops([[0,'#3f9152'],[1,'#1f6236']])}</linearGradient><linearGradient id="wood" x2=".3" y2="1">${stops([[0,'#d8b17c'],[1,'#5c361c']])}</linearGradient></defs>
<rect width="800" height="500" fill="url(#bg)"/>
<ellipse cx="400" cy="430" rx="322" ry="76" fill="#020c07" opacity=".5"/><ellipse cx="400" cy="414" rx="318" ry="74" fill="#33190c"/><ellipse cx="400" cy="400" rx="318" ry="74" fill="url(#wood)"/><ellipse cx="400" cy="400" rx="300" ry="65" fill="url(#table)"/><ellipse cx="400" cy="400" rx="282" ry="57" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>
${shadow(402, 424, 170, 24)}${shadow(212, 420, 74, 18)}${shadow(596, 420, 78, 18)}
${pile(222, 412, 4, 58, 1)}
<g transform="translate(248 116) scale(1.32)">${bag}</g>
${pile(584, 416, 6, 60, 3)}
${shadow(300, 446, 52, 10)}${coin(296, 408, 40, -14)}${shadow(500, 450, 40, 9)}${coin(498, 420, 33, 16)}
${coin(176, 226, 31, -24, .82)}${coin(634, 190, 34, 22, .86)}`, ' width="800" height="500"'));
