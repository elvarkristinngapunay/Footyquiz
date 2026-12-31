// Kit data and SVG generator for player cards
// Each kit: body colour, accent colour, optional stripe colour + style, shirt number, back name

const KIT_DATA = {
  "Diego Maradona":       { body:"#087cc4", accent:"#ffffff", stripe:null,      num:10, label:"MARADONA" },
  "Johan Cruyff":         { body:"#003da5", accent:"#f5a800", stripe:"#a50044", style:"barca", num:9,  label:"CRUYFF" },
  "Michel Platini":       { body:"#ffffff", accent:"#f5c518", stripe:"#111111", style:"juve",  num:10, label:"PLATINI" },
  "Franz Beckenbauer":    { body:"#dc052d", accent:"#ffffff", stripe:null,      num:5,  label:"BECKENBAUER" },
  "Gerd Müller":          { body:"#dc052d", accent:"#ffffff", stripe:null,      num:13, label:"G. MÜLLER" },
  "Marco van Basten":     { body:"#fb090b", accent:"#ffffff", stripe:"#111111", style:"milan", num:9,  label:"VAN BASTEN" },
  "Ruud Gullit":          { body:"#fb090b", accent:"#ffffff", stripe:"#111111", style:"milan", num:10, label:"GULLIT" },
  "Bobby Charlton":       { body:"#da291c", accent:"#ffffff", stripe:null,      num:9,  label:"CHARLTON" },
  "Ronaldinho":           { body:"#003da5", accent:"#f5a800", stripe:"#a50044", style:"barca", num:10, label:"RONALDINHO" },
  "David Beckham":        { body:"#da291c", accent:"#ffffff", stripe:null,      num:7,  label:"BECKHAM" },
  "Zlatan Ibrahimović":   { body:"#004170", accent:"#ee0000", letterColor:"#ffffff", stripe:null, num:10, label:"IBRAHIMOVIĆ" },
  "Ronaldo Nazário":      { body:"#f5f5f5", accent:"#d4a017", stripe:null,      num:9,  label:"RONALDO" },
  "Zinedine Zidane":      { body:"#f5f5f5", accent:"#d4a017", stripe:null,      num:5,  label:"ZIDANE" },
  "Thierry Henry":        { body:"#ef0107", accent:"#ffffff", stripe:null,      num:14, label:"HENRY" },
  "Steven Gerrard":       { body:"#c8102e", accent:"#ffffff", stripe:null,      num:8,  label:"GERRARD" },
  "Frank Lampard":        { body:"#034694", accent:"#ffffff", stripe:null,      num:8,  label:"LAMPARD" },
  "Paul Scholes":         { body:"#da291c", accent:"#ffffff", stripe:null,      num:18, label:"SCHOLES" },
  "Didier Drogba":        { body:"#034694", accent:"#ffffff", stripe:null,      num:11, label:"DROGBA" },
  "Mohamed Salah":        { body:"#c8102e", accent:"#ffffff", stripe:null,      num:11, label:"SALAH" },
  "Wayne Rooney":         { body:"#da291c", accent:"#ffffff", stripe:null,      num:10, label:"ROONEY" },
  "Diego Costa":          { body:"#034694", accent:"#ffffff", stripe:null,      num:19, label:"D. COSTA" },
  "Samuel Eto'o":         { body:"#003da5", accent:"#f5a800", stripe:"#a50044", style:"barca", num:9,  label:"ETO'O" },
  "Fernando Torres":      { body:"#c8102e", accent:"#ffffff", stripe:null,      num:9,  label:"TORRES" },
  "Rivaldo":              { body:"#003da5", accent:"#f5a800", stripe:"#a50044", style:"barca", num:10, label:"RIVALDO" },
  "Arjen Robben":         { body:"#dc052d", accent:"#ffffff", stripe:null,      num:10, label:"ROBBEN" },
  "Franck Ribéry":        { body:"#dc052d", accent:"#ffffff", stripe:null,      num:7,  label:"RIBÉRY" },
  "David Villa":          { body:"#003da5", accent:"#f5a800", stripe:"#a50044", style:"barca", num:7,  label:"VILLA" },
  "Ruud van Nistelrooy":  { body:"#da291c", accent:"#ffffff", stripe:null,      num:10, label:"VAN NISTELROOY" },
  "Robin van Persie":     { body:"#ef0107", accent:"#ffffff", stripe:null,      num:11, label:"VAN PERSIE" },
  "Dennis Bergkamp":      { body:"#ef0107", accent:"#ffffff", stripe:null,      num:10, label:"BERGKAMP" },
  "Michael Owen":         { body:"#c8102e", accent:"#ffffff", stripe:null,      num:10, label:"OWEN" },
  "Xavi":                 { body:"#003da5", accent:"#f5a800", stripe:"#a50044", style:"barca", num:6,  label:"XAVI" },
  "Andrés Iniesta":       { body:"#003da5", accent:"#f5a800", stripe:"#a50044", style:"barca", num:8,  label:"INIESTA" },
  "Francesco Totti":      { body:"#cc0000", accent:"#f5a800", stripe:null,      num:10, label:"TOTTI" },
  "Alessandro Del Piero": { body:"#ffffff", accent:"#f5c518", stripe:"#111111", style:"juve",  num:10, label:"DEL PIERO" },
  "Gianfranco Zola":      { body:"#034694", accent:"#ffffff", stripe:null,      num:25, label:"ZOLA" },
  "Dani Alves":           { body:"#003da5", accent:"#f5a800", stripe:"#a50044", style:"barca", num:22, label:"DANI ALVES" },
  "Jordi Alba":           { body:"#003da5", accent:"#f5a800", stripe:"#a50044", style:"barca", num:18, label:"JORDI ALBA" },
  "Marcelo":              { body:"#f5f5f5", accent:"#d4a017", stripe:null,      num:12, label:"MARCELO" },
};

let _kitId = 0;

// What a club's shirt always has, looked up by its shirt colour: Arsenal's white sleeves, PSG's white lettering
const CLUB_SHIRT = { '#ef0107': { sleeves: '#ffffff' }, '#004170': { letterColor: '#ffffff' } };
const kitLight = h => { const m = /^#([0-9a-f]{6})$/i.exec(h || ''); if (!m) return null; const v = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
const kitContrast = (a, b) => { a = kitLight(a); b = kitLight(b); return a === null || b === null ? 9 : (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };

function generateKitSVG(playerName, kitOverride) {
  let k = kitOverride || KIT_DATA[playerName];
  if (!k) return null;
  k = { ...k, ...Object.fromEntries(Object.entries(CLUB_SHIRT[(k.body || '').toLowerCase()] || {}).filter(([key]) => !k[key])) };

  const uid = 'k' + (++_kitId);
  const W = 340, H = 380;
  const bodyPath = "M 125 68 Q 170 88 215 68 L 275 92 L 312 108 L 308 168 L 268 150 L 264 310 Q 264 326 248 326 L 92 326 Q 76 326 76 310 L 72 150 L 28 168 L 24 108 L 65 92 Z";

  let stripesHTML = "";
  if (k.stripe && k.style === "half") {
    stripesHTML = `<g clip-path="url(#${uid}c)"><rect x="170" y="60" width="150" height="280" fill="${k.stripe}"/></g>`;
  } else if (k.stripe && k.style === "national-stripe") {
    stripesHTML = `<g clip-path="url(#${uid}c)">${[20,100,180,260].map(x=>`<rect x="${x}" y="60" width="40" height="280" fill="${k.stripe}"/>`).join("")}</g>`;
  } else if (k.stripe && k.style === "checker") {
    stripesHTML = `<g clip-path="url(#${uid}c)">${Array.from({length:7},(_,y)=>Array.from({length:8},(_,x)=>(x+y)%2===0?`<rect x="${10+x*40}" y="${50+y*40}" width="40" height="40" fill="${k.stripe}"/>`:"").join("")).join("")}</g>`;
  } else if (k.stripe && k.style === "barca") {
    stripesHTML = `<g clip-path="url(#${uid}c)">
      <rect x="26"  y="60" width="27" height="280" fill="${k.stripe}"/>
      <rect x="80"  y="60" width="27" height="280" fill="${k.stripe}"/>
      <rect x="134" y="60" width="27" height="280" fill="${k.stripe}"/>
      <rect x="188" y="60" width="27" height="280" fill="${k.stripe}"/>
      <rect x="242" y="60" width="27" height="280" fill="${k.stripe}"/>
      <rect x="296" y="60" width="27" height="280" fill="${k.stripe}"/>
    </g>`;
  } else if (k.stripe && k.style === "juve") {
    stripesHTML = `<g clip-path="url(#${uid}c)">
      <rect x="22"  y="60" width="40" height="280" fill="${k.stripe}"/>
      <rect x="102" y="60" width="40" height="280" fill="${k.stripe}"/>
      <rect x="182" y="60" width="40" height="280" fill="${k.stripe}"/>
      <rect x="262" y="60" width="40" height="280" fill="${k.stripe}"/>
    </g>`;
  } else if (k.stripe && k.style === "milan") {
    stripesHTML = `<g clip-path="url(#${uid}c)">
      <rect x="22"  y="60" width="38" height="280" fill="${k.stripe}"/>
      <rect x="98"  y="60" width="38" height="280" fill="${k.stripe}"/>
      <rect x="174" y="60" width="38" height="280" fill="${k.stripe}"/>
      <rect x="250" y="60" width="38" height="280" fill="${k.stripe}"/>
    </g>`;
  }

  // This season's club patterns, seen from the back. Each layer is [what, colour, …sizes]; the shirt is 72–268 wide and 68–326 tall.
  if (k.pat) {
    const layer = ([what, c, a = 0, b = 0, d = 0]) => {
      if (what === 'v') return Array.from({ length: 41 }, (_, i) => 170 + d + (i - 20) * b).filter(x => x > 0 && x < 340).map(x => `<rect x="${x - a / 2}" y="50" width="${a}" height="290" fill="${c}"/>`).join('');       // upright stripes: width, distance, shift
      if (what === 'h') return Array.from({ length: 30 }, (_, i) => 60 + d + i * b).filter(y => y < 330).map(y => `<rect x="10" y="${y}" width="320" height="${a}" fill="${c}"/>`).join('');                                  // hoops: height, distance, shift
      if (what === 'band') return `<rect x="66" y="${a}" width="208" height="${b}" fill="${c}"/>`;                              // one band across: top, height
      if (what === 'panel') return `<rect x="${170 + b - a / 2}" y="50" width="${a}" height="290" fill="${c}"/>`;               // one upright band: width, shift
      if (what === 'half') return `<rect x="170" y="50" width="160" height="290" fill="${c}"/>`;                                // right half
      if (what === 'sash') return `<path d="M${84 + b} 40L${84 + b + a} 40L${270 + b + a} 340L${270 + b} 340Z" fill="${c}"/>`;   // sash over the left shoulder: width, shift
      if (what === 'sash2') return `<path d="M${256 - b} 40L${256 - b - a} 40L${70 - b - a} 340L${70 - b} 340Z" fill="${c}"/>`;  // sash over the right shoulder
      if (what === 'diag') return `<path d="M268 40L72 330L330 340L330 40Z" fill="${c}"/>`;                                      // lower right half
      if (what === 'sides') return `<path d="M72 150L${72 + a} 150L${76 + a} 330L70 330ZM268 150L${268 - a} 150L${264 - a} 330L270 330Z" fill="${c}"/>`;
      if (what === 'hem') return `<rect x="70" y="${326 - a}" width="200" height="${a}" fill="${c}"/>`;
      return '';
    };
    stripesHTML = `<g clip-path="url(#${uid}c)">${k.pat.map(layer).join('')}</g>`;
  }

  // PSG 2026/27 from the back: red panel with white bars under the collar, the same at the hem, red piping, red shadow behind the number
  const psg = k.style === "psg";
  if (psg) {
    stripesHTML = `<g clip-path="url(#${uid}c)">
      <path d="M118 60H222V101Q170 113 118 101Z" fill="#fff"/><path d="M134 60H206V104.500Q170 111 134 104.500Z" fill="${k.accent}"/>
      <rect x="120" y="309" width="100" height="20" fill="#fff"/><rect x="135" y="309" width="70" height="20" fill="${k.accent}"/>
      <path d="M118 62Q98 98 81 150Q90 232 82 326M222 62Q242 98 259 150Q250 232 258 326" fill="none" stroke="${k.accent}" stroke-width="2.600"/>
    </g>`;
  }

  const bodyStroke = kitLight(k.body) > .8 ? "#cccccc" : k.body;
  const isLight = (k.body === "#f5f5f5" || k.body === "#ffffff");
  const numColor = k.letterColor || (isLight ? (k.accent === "#d4a017" ? k.accent : "#111111") : k.accent);
  const nameColor = numColor;
  // letters that would melt into the shirt or its stripes get an edge; long names shrink to stay on the back
  const under = (k.pat || []).filter(([what, , a, b]) => what === 'half' || what === 'diag' || what === 'panel' || what.startsWith('sash') || (what === 'v' && a > 8) || (what === 'h' && a > 8));   // what the letters really lie on
  const melts = Math.min(kitContrast(k.body, numColor), k.stripe ? kitContrast(k.stripe, numColor) : 9) < 2.1 || under.some(p => kitContrast(p[1], numColor) < 4.3) || (under.length && kitContrast(k.body, numColor) < 4.3);
  const edge = w => melts ? ` stroke="${kitLight(numColor) > .3 ? '#1a1a1a' : '#ffffff'}" stroke-width="${w}" stroke-linejoin="round" paint-order="stroke"` : '';
  const nameSize = Math.min(24, Math.floor(24 * 178 / (String(k.label || '').length * 18.5 || 1)));

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%">
  <defs>
    <filter id="${uid}ds">
      <feDropShadow dx="0" dy="6" stdDeviation="12" flood-color="#00000045"/>
    </filter>
    <clipPath id="${uid}c">
      <path d="${bodyPath}"/>
    </clipPath>
    <linearGradient id="${uid}side" x1="0%" y1="10%" x2="100%" y2="10%">
      <stop offset="0%" stop-color="#000" stop-opacity=".40"/>
      <stop offset="20%" stop-color="#000" stop-opacity=".12"/>
      <stop offset="45%" stop-color="#fff" stop-opacity=".18"/>
      <stop offset="62%" stop-color="#fff" stop-opacity=".09"/>
      <stop offset="80%" stop-color="#000" stop-opacity=".16"/>
      <stop offset="100%" stop-color="#000" stop-opacity=".38"/>
    </linearGradient>
    <linearGradient id="${uid}ht" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#fff" stop-opacity=".24"/>
      <stop offset="20%" stop-color="#fff" stop-opacity=".06"/>
      <stop offset="70%" stop-color="#000" stop-opacity=".05"/>
      <stop offset="100%" stop-color="#000" stop-opacity=".29"/>
    </linearGradient>
    <pattern id="${uid}weave" width="4" height="4" patternUnits="userSpaceOnUse">
      <path d="M0 0L4 4 M4 0L0 4" stroke="#fff" stroke-opacity=".04" stroke-width=".55"/>
    </pattern>
  </defs>
  <g filter="url(#${uid}ds)">
    <path d="${bodyPath}" fill="${k.body}" stroke="${bodyStroke}" stroke-width="1.5"/>
    ${stripesHTML}
    ${k.sleeves ? `<g clip-path="url(#${uid}c)"><path d="M24 108 L65 92 L105 76 Q95 110 72 150 L28 168 Z" fill="${[].concat(k.sleeves)[0]}"/><path d="M312 108 L275 92 L235 76 Q245 110 268 150 L308 168 Z" fill="${[].concat(k.sleeves).at(-1)}"/></g>` : ''}
    ${k.cuffs ? `<g clip-path="url(#${uid}c)" fill="none" stroke="${k.cuffs}" stroke-width="17"><path d="M22 100L27 172M314 100L309 172"/></g>` : ''}
    <g clip-path="url(#${uid}c)">
      <rect x="10" y="50" width="320" height="285" fill="url(#${uid}side)"/>
      <rect x="10" y="50" width="320" height="285" fill="url(#${uid}ht)"/>
      <rect x="10" y="50" width="320" height="285" fill="url(#${uid}weave)"/>
      <path d="M73 93 Q95 110 76 151 M267 93 Q245 110 264 151" fill="none" stroke="#000" stroke-opacity=".24" stroke-width="3"/>
      <path d="M77 96 Q98 112 80 148 M263 96 Q242 112 260 148" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="1.8"/>
      <path d="M84 175Q91 228 89 301 M256 175Q249 228 251 301" fill="none" stroke="#000" stroke-opacity=".15" stroke-width="4"/>
      <path d="M92 180Q101 237 98 297 M247 180Q239 237 242 297" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="3"/>
      <path d="M27 157L73 140 M267 140L309 157 M81 315Q170 322 259 315" fill="none" stroke="#000" stroke-opacity=".20" stroke-width="4"/>
      <path d="M28 153L72 136 M268 136L310 153 M81 311Q170 318 259 311" fill="none" stroke="#fff" stroke-opacity=".20" stroke-width="2"/>
    </g>
    <path d="${bodyPath}" fill="none" stroke="${bodyStroke}" stroke-width="1.5"/>
    <path d="M 140 68 Q 170 84 200 68 L 197 58 Q 170 72 143 58 Z" fill="${psg ? '#16367c' : k.collar || k.accent}" stroke="${psg ? '#16367c' : (k.collar || k.accent) === "#ffffff" ? "#cccccc" : k.collar || k.accent}" stroke-width="1"/>
  </g>
  <text x="170" y="148" font-family="Arial Black,Arial,sans-serif" font-size="${nameSize}" font-weight="900" fill="${nameColor}"${edge(4)} text-anchor="middle" letter-spacing="1.5">${k.label}</text>
  ${psg && k.num != null ? `<text x="176" y="282" font-family="Arial Black,Arial,sans-serif" font-size="125" font-weight="900" fill="${k.accent}" text-anchor="middle">${k.num}</text>` : ''}
  ${k.num != null ? `<text x="170" y="278" font-family="Arial Black,Arial,sans-serif" font-size="125" font-weight="900" fill="${numColor}"${edge(9)} text-anchor="middle">${k.num}</text>` : ''}
</svg>`;
}
