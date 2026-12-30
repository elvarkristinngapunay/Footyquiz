// Turns records from stats.js into numbers. No network, no screen: used by the owner's page and by the tests.
//
// Every day is boiled down to totals per country ("days"). They hold no player numbers, so they can be kept when the
// records are deleted, and any range of days can be added up from them:
//   gap  = days since the same player was last here  -> players in a range = those whose earlier visit was before the range
//   age  = days since the player's first visit       -> how many of the new players of a day came back 1, 7 and 30 days later
(function(root){
  const DAY = 86400000, HOUR = 3600000, STILL_PLAYING = 2 * 3600000;
  const dayName = n => new Date(n * DAY).toISOString().slice(0, 10), dayNumber = name => Math.round(Date.parse(name + 'T00:00:00Z') / DAY);
  const bump = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
  const LENGTHS = [60, 180, 300, 600, 1200, 2400];            // visits by length, in seconds

  const daysOf = (records, now = Date.now()) => totals(records, now, DAY, dayName);

  // The same totals for every hour. Here a player counts in each hour they did something.
  function hoursOf(records, now = Date.now()){
    const out = totals(records, now, HOUR, String), here = {};
    for(const e of records) if(e && typeof e.t === 'number') ((here[Math.floor((e.t - (e.a || 0)) / HOUR)] ||= {})[e.c] ||= new Set()).add(e.p);
    for(const [hour, lands] of Object.entries(here)) for(const [c, people] of Object.entries(lands)){
      const o = (out[hour] ||= {})[c] ||= {};
      o.active = people.size; o.gap = { d1:people.size - (o.new || 0) };
    }
    return out;
  }

  function totals(records, now, size, name){
    const out = {}, visits = new Map(), plays = new Map(), ends = new Map(), lobbies = new Map(), signed = new Set();
    const cell = (day, c) => ((out[name(day)] ||= {})[c] ||= {});
    const list = records.filter(e => e && typeof e.t === 'number').map(e => ({ ...e, at:e.t - (e.a || 0) })).sort((x, y) => x.at - y.at);

    for(const e of list){
      const day = Math.floor(e.at / size), c = e.c;
      if(e.k === 'open'){ if(!visits.has(e.s)) visits.set(e.s, { day, c, d:e.d, age:e.age, gap:e.gap, sec:0 }); }
      else if(e.k === 'close'){ const v = visits.get(e.s); if(v) v.sec = Math.max(v.sec, e.sec); }
      else if(e.k === 'start'){ if(!plays.has(e.i)) plays.set(e.i, { ...e, day }); }                        // a lobby game is started by every phone in it, but is one game
      else if(e.k === 'end'){ if(!ends.has(e.i)) ends.set(e.i, []); ends.get(e.i).push(e); }
      else if(e.k === 'login'){ const id = e.s + e.what; if(!signed.has(id)){ signed.add(id); bump(cell(day, c).login ||= {}, e.what); } }
      else if(e.k === 'ad') bump((cell(day, c).ads ||= {})[e.place] ||= {}, e.what);
      else if(e.k === 'lobby'){
        if(e.what === 'fail') bump(cell(day, c).lob ||= {}, 'fail_' + e.why);
        if(e.what === 'join') bump(cell(day, c).lob ||= {}, 'join');
        if(!e.l) continue;
        if(!lobbies.has(e.l)) lobbies.set(e.l, { day, c, n:1, starts:new Map(), overs:new Set(), drop:0, back:0, leave:{} });
        const l = lobbies.get(e.l);
        if(e.n) l.n = Math.max(l.n, e.n);
        if(e.what === 'start'){ const was = l.starts.get(e.i) || {}; l.starts.set(e.i, { n:Math.max(e.n || 0, was.n || 0), rnd:e.rnd || was.rnd }); if(e.rep) l.rep = true; }
        if(e.what === 'over') l.overs.add(e.i);
        if(e.what === 'drop' || e.what === 'back') l[e.what]++;
        if(e.what === 'leave') bump(l.leave, e.where);
      }
    }

    for(const v of visits.values()){
      const o = cell(v.day, v.c);
      bump(o, 'visits'); bump(o, 'sec', v.sec);
      bump(o.len ||= {}, 'b' + LENGTHS.filter(x => v.sec >= x).length);
      if(v.gap === 0) continue;                               // a second visit on the same day
      bump(o, 'active');
      if(v.gap < 0) bump(o, 'new'); else bump(o.gap ||= {}, 'd' + v.gap);
      bump(o.age ||= {}, 'd' + v.age);
      bump(o.dev ||= {}, v.d);
    }
    for(const [i, p] of plays){
      const all = ends.get(i) || [], of = how => all.filter(e => e.how === how), far = a => Math.max(0, ...a.map(e => e.n));
      const g = (cell(p.day, p.c).games ||= {})[`${p.game}|${p.mode}`] ||= {};
      bump(g, 'start'); if(p.re) bump(g, 'again');
      if(p.h !== undefined) bump(g.at ||= {}, 'h' + p.h);                                                    // the hour on the player's own clock
      const sub = p.sub && ((g.sub ||= {})[p.sub] ||= {}); if(sub) bump(sub, 'start');
      if(all.length){ bump(g, 'sec', Math.max(...all.map(e => e.sec))); bump(g, 'timed'); }
      if(of('finish').length){ bump(g, 'finish'); if(sub) bump(sub, 'finish'); }
      else if(of('quit').length){ bump(g, 'quit'); bump(g.quitAt ||= {}, 'r' + far(of('quit'))); }
      else if(now - p.at < STILL_PLAYING) bump(g, 'playing');                                                // too early to say
      else { bump(g, 'gone'); bump(g.goneAt ||= {}, 'r' + far(all)); }
    }
    for(const l of lobbies.values()){
      const o = cell(l.day, l.c).lob ||= {}, first = [...l.starts.values()][0];
      bump(o, 'all');
      if(l.n > 1) bump(o, 'joined');
      if(first){ bump(o, 'played'); bump(o.size ||= {}, 'p' + (first.n || l.n)); if(l.rep) bump(o, 'party'); }
      if(l.overs.size) bump(o, 'finished');
      if(l.starts.size > 1) bump(o, 'another');
      bump(o, 'games', l.starts.size); bump(o, 'random', [...l.starts.values()].filter(x => x.rnd).length);
      bump(o, 'drop', l.drop); bump(o, 'back', Math.min(l.back, l.drop));
      Object.entries(l.leave).forEach(([k, n]) => bump(o.leave ||= {}, k, n));
    }
    return out;
  }

  function merge(into, more){
    for(const [k, v] of Object.entries(more || {})){
      if(typeof v === 'number') into[k] = (into[k] || 0) + v;
      else if(v && typeof v === 'object') merge(into[k] ||= {}, v);
    }
    return into;
  }

  // All the numbers for one range of days (first and last included) with the filters on.
  function view(days, { from, to, country = '', game = '', mode = '', today = Math.floor(Date.now() / DAY) }){
    const added = new Map(), of = n => {
      if(!added.has(n)){ const d = days[dayName(n)] || {}; added.set(n, country ? d[country] || {} : Object.values(d).reduce((a, x) => merge(a, x), {})); }
      return added.get(n);
    };
    const all = {}, perDay = [], countries = {}, games = {}, byGame = {};
    let players = 0;
    const wanted = key => { const [g, m] = key.split('|'); return (!game || g === game) && (!mode || m === mode); };

    for(let n = from; n <= to; n++){
      const d = of(n);
      merge(all, d);
      players += d.new || 0;
      Object.entries(d.gap || {}).forEach(([k, v]) => { if(n - Number(k.slice(1)) < from) players += v; });
      let starts = 0;
      Object.entries(d.games || {}).forEach(([k, g]) => { if(wanted(k)) starts += g.start || 0; });
      perDay.push({ day:dayName(n), players:d.active || 0, fresh:d.new || 0, visits:d.visits || 0, starts });
      Object.entries(days[dayName(n)] || {}).forEach(([c, x]) => bump(countries, c, x.active || 0));
    }
    Object.entries(all.games || {}).filter(([k]) => wanted(k)).forEach(([k, g]) => { merge(games, g); merge(byGame[k.split('|')[0]] ||= {}, g); });

    // Came back on exactly the 1st, 7th or 30th day after the first visit. The day they came back is inside the range and is over.
    const back = [1, 7, 30].map(after => {
      let base = 0, came = 0;
      for(let n = from; n <= to && n < today; n++){ base += of(n - after).new || 0; came += (of(n).age || {})['d' + after] || 0; }
      return { after, base, came, share:base ? came / base : null };
    });
    const weeks = [];
    for(let n = to - 6; n > from - 7; n -= 7){
      const lo = Math.max(n, from), hi = n + 6, w = { from:dayName(lo), to:dayName(hi), fresh:0, back:{} };
      for(let x = lo; x <= hi; x++) w.fresh += of(x).new || 0;
      for(const after of [1, 7, 30]){
        if(hi + after >= today){ w.back[after] = null; continue; }
        let came = 0;
        for(let x = lo; x <= hi; x++) came += (of(x + after).age || {})['d' + after] || 0;
        w.back[after] = w.fresh ? came / w.fresh : null;
      }
      weeks.unshift(w);
    }
    const share = (a, b) => b ? (a || 0) / b : null, settled = g => (g.finish || 0) + (g.quit || 0) + (g.gone || 0), l = all.lob || {};
    const tries = (l.join || 0) + ['full','code','net','short'].reduce((a, k) => a + (l['fail_' + k] || 0), 0);
    const sized = Object.entries(l.size || {}).map(([k, n]) => [Number(k.slice(1)), n]);
    return {
      players, fresh:all.new || 0, visits:all.visits || 0, perVisit:share(all.sec, all.visits), startsPerVisit:share(Object.values(all.games || {}).reduce((a, g) => a + (g.start || 0), 0), all.visits),
      lengths:LENGTHS.concat(0).map((_, i) => (all.len || {})['b' + i] || 0), devices:all.dev || {}, countries, perDay, back, weeks,
      games:{ ...games, finishShare:share(games.finish, settled(games)), againShare:share(games.again, games.finish), average:share(games.sec, games.timed) },
      byGame:Object.entries(byGame).map(([id, g]) => ({ id, ...g, finishShare:share(g.finish, settled(g)), againShare:share(g.again, g.finish), average:share(g.sec, g.timed) })).sort((a, b) => (b.start || 0) - (a.start || 0)),
      lobby:{ ...l, joinShare:share(l.join, tries), tries, partySize:share(sized.reduce((a, [k, n]) => a + k * n, 0), sized.reduce((a, [, n]) => a + n, 0)), backShare:share(l.back, l.drop), partyShare:share(l.party, l.played), sizes:l.size || {} },
      login:all.login || {}, ads:all.ads || {}
    };
  }

  root.StatsCore = { DAY, HOUR, dayName, dayNumber, daysOf, hoursOf, merge, view, LENGTHS };
  if(typeof module !== 'undefined') module.exports = root.StatsCore;
})(typeof window !== 'undefined' ? window : globalThis);
