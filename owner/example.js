// Made-up players, so the owner's page can be looked at before there are real ones. Made fresh in the browser every
// time and never saved or sent anywhere, so they can never mix with real or test records.
(function(root){
const C = typeof module !== 'undefined' ? require('./stats-core.js') : root.StatsCore;

function make({ now = Date.now(), days = 120, seed = 7, daily = 22 } = {}){
  let x = seed >>> 0 || 1;
  const rnd = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
  const hex = n => { let s = ''; while(s.length < n) s += Math.floor(rnd() * 4294967296).toString(16).padStart(8, '0'); return s.slice(0, n); };
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), yes = p => rnd() < p;
  const pick = table => { let r = rnd() * table.reduce((a, [, w]) => a + w, 0); for(const [v, w] of table) if((r -= w) < 0) return v; return table[0][0]; };
  const choose = list => pick(list.map(g => [g, g[1]]));
  const COUNTRY = [['IS',46],['GB',17],['DK',7],['NO',6],['SE',6],['US',5],['DE',4],['ES',3],['PL',3],['PT',2]], DEVICE = [['phone',82],['desktop',13],['tablet',5]];
  // game|mode, how often, rounds, chance to finish, seconds a round
  const GAMES = [['daily|1p',22,0,.82,150],['hol|1p',18,6,.93,14],['gtb|1p',8,10,.74,16],['mb|1p',7,3,.9,35],['cp|1p',4,10,.58,28],['jm|1p',5,5,.55,55],['sxi|1p',6,8,.66,22],['t10|1p',6,6,.71,20],['eg|1p',4,8,.9,10],['ice|1p',5,5,.92,14],['cw|2p',5,5,.8,35],['auc|2p',6,9,.68,40],['jm|2p',2,5,.6,70],['eg|2p',4,14,.86,9],['sxi|2p',2,8,.7,24],['t10|2p',2,7,.76,22]];
  const KIND = { hol:[['career_goals',40],['trophies',18],['assists',16],['intl_goals',11],['career_appearances',9],['intl_caps',6]], daily:[['footle',30],['line',14],['chain',12],['shl',11],['path',11],['fee',9],['stat',7],['yo',6]], eg:[['lms',50],['rush',28],['raise',22]], ice:[['m',60],['g',25],['c',15]] };
  const LOBBY = [['auc',26,12,.7,30],['cw',24,6,.84,22],['eg',22,4,.78,55],['jm',9,5,.68,60],['t10',11,9,.8,20],['sxi',8,9,.72,22]];
  const AHEAD = { DK:1, NO:1, SE:1, DE:1, ES:1, PL:1, US:-5 }, CLOCK = [6,3,1,1,1,1,3,8,12,11,11,14,24,20,15,17,22,27,31,38,47,52,40,19].map((w, h) => [h, w]);
  const today = Math.floor(now / C.DAY), out = [], people = [];

  function visit(person, day){
    const s = hex(12), open = { gap:person.last === undefined ? -1 : day - person.last, age:day - (person.first ??= day) };
    const ahead = AHEAD[person.c] || 0;
    let t = day * C.DAY + Math.floor(((pick(CLOCK) - ahead + 24) % 24 + rnd()) * 3600000), sec = 0;
    if(t > now) return;
    person.last = day;
    const say = (k, data) => { if(t <= now) out.push({ p:person.p, s, c:person.c, d:person.d, v:1, k, t, a:0, ...data }); };
    const pass = n => { t += n * 1000; sec += n; };
    say('open', open);
    if(person.last === person.first && yes(.05)){ say('login', { what:'open' }); if(yes(.5)) say('login', { what:'try' }); }
    pass(int(5, 40));
    const played = (game, mode, i, rounds, finish, each, re) => {
      say('start', { i, game, mode, re, h:(Math.floor(t / 3600000) + ahead + 24) % 24, ...(KIND[game] ? { sub:mode === '1p' && game === 'eg' ? 'lms' : pick(KIND[game]) } : {}) });
      if(yes(finish)){ const n = Math.max(1, Math.round(rounds * (.6 + rnd() * .8))), took = Math.round(Math.max(1, n) * each * (.7 + rnd() * .6)); pass(took); say('end', { i, how:'finish', n, sec:took }); return true; }
      const n = Math.max(rounds ? 1 : 0, Math.round(rounds * rnd() * rnd())), took = Math.round(Math.max(1, n) * each * rnd());
      pass(took); say('end', { i, how:yes(.62) ? 'quit' : 'pause', n, sec:took }); return false;
    };
    if(yes(person.social)){                                   // a lobby
      const l = hex(16), n = yes(.82) ? pick([[2,46],[3,20],[4,17],[5,8],[6,5],[7,2],[8,2]]) : 1;
      if(yes(.14)) say('lobby', { what:'fail', why:pick([['code',55],['short',25],['full',12],['net',8]]) });
      say('lobby', { what:'made', l, n:1 }); pass(int(20, 90));
      for(let k = 2; k <= n; k++){ say('lobby', { what:'size', l, n:k }); say('lobby', { what:'join', l, n:k }); }
      if(n > 1 && yes(.9)) for(let nr = 1; nr <= 8; nr++){
        const [game,, rounds, finish, each] = choose(LOBBY), i = hex(16);
        say('lobby', { what:'start', l, i, n, nr, rep:person.party ? 1 : 0, rnd:yes(.35) ? 1 : 0 });
        if(yes(.07)){ say('lobby', { what:'drop', l }); if(yes(.7)) say('lobby', { what:'back', l }); }
        if(played(game, 'lobby', i, rounds, finish, each, 0)) say('lobby', { what:'over', l, i }); else break;
        if(!yes(.52)) break;
      }
      person.party = n > 1 && yes(.5);
      say('lobby', { what:'leave', l, where:n > 1 ? 'over' : 'gather' });
    }
    let before = '';
    for(let g = int(1, 3); g-- && t < now;){
      const [key,, rounds, finish, each] = before && yes(.38) ? GAMES.find(x => x[0] === before) : choose(GAMES), [game, mode] = key.split('|');
      before = played(game, mode, hex(16), rounds, finish, each, key === before ? 1 : 0) ? key : '';
      pass(int(4, 25));
    }
    say('close', { sec });
  }

  for(let day = today - days + 1; day <= today; day++){
    const weekend = [0, 5, 6].includes(new Date(day * C.DAY).getUTCDay()) ? 1.45 : 1, growth = 1 + (day - today + days) / days;
    for(const person of people){
      const away = day - person.last;
      if(away > 0 && yes(person.keen * weekend * (away === 1 ? 1 : away < 7 ? .8 : .22))) for(let v = yes(.25) ? 2 : 1; v--;) visit(person, day);
    }
    for(let n = Math.round(daily * growth * weekend * (.7 + rnd() * .6)); n--;){
      const person = { p:hex(16), c:pick(COUNTRY), d:pick(DEVICE), keen:pick([[.03,48],[.13,30],[.34,15],[.62,7]]), social:pick([[.05,60],[.3,30],[.6,10]]) };
      visit(person, day); if(person.last !== undefined) people.push(person);
    }
  }
  return out.map(e => [hex(20), e]);
}

// Answers the same questions as stats-store.js.
function open(now = Date.now()){
  const records = make({ now, daily:8 }).map(([, e]) => e), days = C.daysOf(records, now), today = Math.floor(now / C.DAY), first = C.dayNumber(Object.keys(days).sort()[0]);
  return {
    tidy:async () => {}, load:async () => ({ days, today, first, money:{} }),
    hours:async (from, to) => Object.fromEntries(Object.entries(C.hoursOf(records.filter(e => e.t >= (from - 1) * C.DAY && e.t < (to + 2) * C.DAY), now)).filter(([h]) => h >= from * 24 && h < (to + 1) * 24))
  };
}
root.StatsExample = { make, open };
if(typeof module !== 'undefined') module.exports = root.StatsExample;
})(typeof window !== 'undefined' ? window : globalThis);
