// The owner's page: loads the totals with the owner's key and draws them. All the adding up is in stats-core.js.
(function(){
  const C = StatsCore, local = ['localhost','127.0.0.1'].includes(location.hostname);
  const $ = id => document.getElementById(id), main = $('main'), tip = $('tip');
  const GAMES = { hol:'Higher or Lower', wo:"Who's Older?", wt:"Who's Taller?", mb:'Moneyball', gtb:'Guess the Badge', cp:'Career Path', sn:'Squad Numbers', jm:'Journeyman', eg:'Football Under Pressure', sxi:'Starting XI', t10:'Top 10', cw:'Closest Wins', auc:'The Auction', ice:'Íslenska hornið', daily:'Daily Challenge', nr:'Number Rally' };
  const MODES = { '1p':'Alone', '2p':'Two on one phone', lobby:'In a lobby' };
  const KINDS = {
    hol:{ career_goals:'Career goals', assists:'Assists', trophies:'Trophies', career_appearances:'Career appearances', intl_goals:'International goals', intl_caps:'International caps' },
    daily:{ footle:'Daily Footle', line:'Season Line', chain:'Football Chain', shl:'Season Higher or Lower', path:'Career Path', fee:'Moneyball', stat:'Stat Guess', yo:'Younger / Older' },
    eg:{ lms:'Last Man Standing', raise:'Raise or Call', rush:'Goal Rush' }, ice:{ m:'Goals', g:'Games', c:'Cards' }
  };
  const place = new Intl.DisplayNames(['en'], { type:'region' }), country = c => { try { return c === 'XX' ? 'Unknown' : place.of(c); } catch(e){ return c; } };
  const num = n => Math.round(n || 0).toLocaleString('en-GB'), pct = x => x === null || x === undefined ? '–' : `${Math.round(x * 100)}%`;
  const time = s => s === null || s === undefined ? '–' : (s = Math.round(s)) < 60 ? `${s} sec` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`;
  const day = (d, year) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day:'numeric', month:'short', ...(year ? { year:'numeric' } : {}), timeZone:'UTC' });
  const state = { set:'example', range:'30', from:'', to:'', step:'', game:'', mode:'', country:'' };
  let data = null, store = null, turn = 0, redraw = [];

  // Every number that opens its own line chart: how to read it from a stretch of days.
  // plays = follows the game filter, slow = needs whole days, so not hour by hour
  const COUNT = 'count', SHARE = 'share', LENGTH = 'time', ONE = 'one';
  const CHARTS = {
    players:{ name:'Players', of:v => v.players }, fresh:{ name:'New players', of:v => v.fresh }, visits:{ name:'Visits', of:v => v.visits },
    time:{ name:'Time per visit', kind:LENGTH, of:v => v.perVisit }, started:{ name:'Games started', plays:true, of:v => v.games.start || 0 }, finished:{ name:'Finished', kind:SHARE, plays:true, of:v => v.games.finishShare },
    pervisit:{ name:'Games per visit', kind:ONE, of:v => v.startsPerVisit },
    back1:{ name:'Came back the next day', kind:SHARE, slow:true, of:v => v.back[0].share }, back7:{ name:'Came back after 7 days', kind:SHARE, slow:true, of:v => v.back[1].share }, back30:{ name:'Came back after 30 days', kind:SHARE, slow:true, of:v => v.back[2].share },
    lobbies:{ name:'Lobbies made', of:v => v.lobby.all || 0 }, gotin:{ name:'Got into a lobby', kind:SHARE, of:v => v.lobby.joinShare }, party:{ name:'Players per lobby', kind:ONE, of:v => v.lobby.partySize }, group:{ name:'Same group again', kind:SHARE, of:v => v.lobby.partyShare },
    lost:{ name:'Lost connection', of:v => v.lobby.drop || 0 }, cameback:{ name:'Came back after losing connection', kind:SHARE, of:v => v.lobby.backShare }, random:{ name:'Random games', kind:SHARE, of:v => v.lobby.games ? (v.lobby.random || 0) / v.lobby.games : null }
  };
  const show = (kind, x) => x === null || x === undefined ? '–' : kind === SHARE ? pct(x) : kind === LENGTH ? time(x) : kind === ONE ? x.toFixed(1) : num(x);

  // text always goes in as text, never as code
  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if(cls) e.className = cls; e.append(...kids.filter(k => k !== null && k !== undefined)); return e; };
  const svg = (tag, attrs, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for(const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if(text !== undefined) e.textContent = text; return e; };
  const wide = (node, share) => { node.style.width = `${Math.max(0, share * 100)}%`; return node; };

  function hover(node, text){
    const show = (x, y) => { tip.textContent = text; tip.hidden = false; const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, x + 14))}px`; tip.style.top = `${y + 18 + h > innerHeight ? y - h - 10 : y + 18}px`; };
    node.addEventListener('pointermove', e => show(e.clientX, e.clientY));
    node.addEventListener('pointerleave', () => { tip.hidden = true; });
    node.addEventListener('focus', () => { const r = node.getBoundingClientRect(); show(r.left, r.top + r.height / 2); });
    node.addEventListener('blur', () => { tip.hidden = true; });
    return node;
  }
  const table = (head, rows) => el('div', 'wide', el('table', '', el('thead', '', el('tr', '', ...head.map(h => el('th', '', h)))), el('tbody', '', ...rows.map(r => el('tr', '', ...r.map(c => c instanceof HTMLTableCellElement ? c : el('td', '', c)))))));
  const asTable = (head, rows) => el('details', '', el('summary', '', 'See as a table'), table(head, rows));
  const section = (title, sub, half, ...kids) => { const s = el('section', half ? 'half' : '', el('h2', '', title), el('p', 'sub', sub), ...kids); main.append(s); return s; };
  const legend = (...names) => el('div', 'legend', ...names.map((n, i) => el('span', `k${i + 1}`, n)));

  // sideways bars: [name, value, what to write after it]
  function bars(rows, most = Math.max(1, ...rows.map(r => r[1]))){
    return el('div', 'rows', ...rows.map(([name, n, note]) => hover(el('div', 'row', el('span', '', name), el('div', '', n ? wide(el('u'), n / most * .62) : null, el('em', '', num(n), note ? el('small', '', `  ${note}`) : null))), `${name}\n${num(n)}${note ? ', ' + note : ''}`)));
  }
  const nice = max => { const want = Math.max(1, max / 5), p = 10 ** Math.floor(Math.log10(want)); return [1, 2, 5, 10].map(m => m * p).find(m => m >= want); };

  // one drawing that is redone when the page changes width
  function drawing(height, paint){
    const box = el('div');
    const go = () => { const w = box.clientWidth; if(!w) return; const s = svg('svg', { height, viewBox:`0 0 ${w} ${height}`, role:'img' }); paint(s, w, height); box.replaceChildren(s); };
    redraw.push(go);
    return box;
  }
  function frame(s, w, h, max, kind = COUNT){
    const step = kind === SHARE ? [.02, .05, .1, .25].find(x => x >= max / 4) || .25 : kind === LENGTH ? [15, 30, 60, 120, 300, 600, 1200, 3600].find(x => x >= max / 4) || 7200 : kind === ONE ? [.5, 1, 2, 5].find(x => x >= max / 4) || 10 : nice(max);
    const count = Math.max(1, Math.ceil(max / step - 1e-9)), top = count * step, left = kind === LENGTH ? 58 : 44, bottom = h - 24, y = v => bottom - v / top * (bottom - 10);
    const name = v => kind === SHARE ? pct(v) : kind === LENGTH ? (v < 60 ? `${v} sec` : `${v / 60} min`) : kind === ONE ? String(Math.round(v * 10) / 10) : num(v);
    for(let k = 0; k <= count; k++){ const v = k * step; s.append(svg('line', { class:k ? 'g' : 'a', x1:left, x2:w, y1:y(v), y2:y(v) }), svg('text', { x:left - 8, y:y(v) + 4, 'text-anchor':'end' }, name(v))); }
    return { y, left, bottom };
  }

  // Lines over time. rows = [{ label, tip, values:[…] }]; a point without a number leaves a gap.
  const lines = (rows, kind, height = 230) => drawing(height, (s, w, h) => {
    const most = Math.max(...rows.flatMap(r => r.values.map(v => v || 0))), { y, left, bottom } = frame(s, w, h, most || (kind === SHARE ? .1 : 1), kind);
    const step = (w - left - 14) / Math.max(1, rows.length - 1), x = i => left + 6 + i * step, known = v => v !== null && v !== undefined;
    rows[0].values.forEach((_, k) => {
      s.append(svg('path', { class:`l${k + 1}`, d:rows.map((r, i) => known(r.values[k]) ? `${i && known(rows[i - 1].values[k]) ? 'L' : 'M'}${x(i).toFixed(1)} ${y(r.values[k]).toFixed(1)}` : '').join('') }));
      rows.forEach((r, i) => { if(known(r.values[k]) && !(i && known(rows[i - 1].values[k])) && !(rows[i + 1] && known(rows[i + 1].values[k]))) s.append(svg('circle', { class:`d${k + 1}`, r:5, cx:x(i), cy:y(r.values[k]) })); });      // a point on its own
    });
    const every = Math.ceil(rows.length / Math.max(2, Math.floor((w - left) / 84)));
    rows.forEach((r, i) => { if(i % every === 0) s.append(svg('text', { x:Math.min(x(i), w - 20), y:h - 4, 'text-anchor':i ? 'middle' : 'start' }, r.label)); });
    const cross = svg('line', { class:'a', y1:8, y2:bottom, visibility:'hidden' }), dots = rows[0].values.map((_, k) => svg('circle', { class:`d${k + 1}`, r:5, visibility:'hidden' }));
    s.append(cross, ...dots);
    rows.forEach((r, i) => {
      const hit = hover(svg('rect', { class:'hit', x:x(i) - step / 2, y:0, width:Math.max(2, step), height:bottom }), r.tip);
      hit.addEventListener('pointerenter', () => { cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible'); dots.forEach((d, k) => { if(known(r.values[k])){ d.setAttribute('cx', x(i)); d.setAttribute('cy', y(r.values[k])); d.setAttribute('visibility', 'visible'); } }); });
      hit.addEventListener('pointerleave', () => [cross, ...dots].forEach(n => n.setAttribute('visibility', 'hidden')));
      s.append(hit);
    });
  });
  const perDay = rows => lines(rows.map(r => ({ label:day(r.day), tip:`${day(r.day)}\n${num(r.players)} players\n${num(r.fresh)} new\n${num(r.starts)} games started`, values:[r.players, r.fresh] })), COUNT);

  // standing bars, one or two parts on top of each other: [name, first, second]
  const columns = (rows, words) => drawing(210, (s, w, h) => {
    const { y, left, bottom } = frame(s, w, h, Math.max(1, ...rows.map(r => r[1] + (r[2] || 0)))), slot = (w - left) / rows.length, wideBar = Math.min(24, slot * .6);
    rows.forEach(([name, a, b = 0], i) => {
      const cx = left + slot * (i + .5), x0 = cx - wideBar / 2;
      const block = (cls, from, to, round) => { const hi = y(to), lo = y(from), r = round ? Math.min(4, lo - hi) : 0; if(lo - hi > .5) s.append(svg('path', { class:cls, d:`M${x0} ${lo}V${hi + r}Q${x0} ${hi} ${x0 + r} ${hi}H${x0 + wideBar - r}Q${x0 + wideBar} ${hi} ${x0 + wideBar} ${hi + r}V${lo}Z` })); };
      block('b1', 0, a, !b); if(b) block('b2', a + (y(0) - y(1) ? 2 / (y(0) - y(1)) : 0), a + b, true);
      s.append(svg('text', { x:cx, y:h - 4, 'text-anchor':'middle' }, name), hover(svg('rect', { class:'hit', x:left + slot * i, y:0, width:slot, height:bottom }), words(name, a, b)));
    });
  });

  const clock = h => `${String(h % 24).padStart(2, '0')}:00`;
  const byHour = at => drawing(220, (s, w, h) => {
    const list = Array.from({ length:24 }, (_, k) => at['h' + k] || 0), most = Math.max(...list), all = list.reduce((a, n) => a + n, 0), { y, left, bottom } = frame(s, w, h, Math.max(1, most)), slot = (w - left) / 24, bar = Math.min(24, slot - 2);
    list.forEach((n, k) => {
      const x0 = left + slot * k + (slot - bar) / 2, r = Math.min(4, bar / 2, bottom - y(n));
      if(n) s.append(svg('path', { class:n === most ? 'peak' : 'rest', d:`M${x0} ${bottom}V${y(n) + r}Q${x0} ${y(n)} ${x0 + r} ${y(n)}H${x0 + bar - r}Q${x0 + bar} ${y(n)} ${x0 + bar} ${y(n) + r}V${bottom}Z` }));
      if(k % (w < 560 ? 6 : 3) === 0) s.append(svg('text', { x:left + slot * (k + .5), y:h - 4, 'text-anchor':'middle' }, clock(k)));
      s.append(hover(svg('rect', { class:'hit', x:left + slot * k, y:0, width:slot, height:bottom }), `${clock(k)} to ${clock(k + 1)}\n${num(n)} games started\n${pct(n / all)} of all`));
    });
  });

  // ── the dates ──
  function span(){
    const { today, first } = data, r = state.range;
    if(r === 'pick'){
      const a = C.dayNumber(state.from), b = C.dayNumber(state.to), from = Math.min(a, b), to = Math.min(today, Math.max(a, b)), n = to - from + 1;
      return { from, to, days:n, name:from === to ? day(C.dayName(from)) + (from === today ? ', so far' : '') : `${day(C.dayName(from))} to ${day(C.dayName(to))}` };
    }
    if(r === 'all'){ const to = Math.max(first, today - 1); return { from:first, to, days:to - first + 1, name:`all time, since ${day(C.dayName(first), true)}` }; }
    if(r === '0') return { from:today, to:today, days:1, name:'today, so far' };
    return { from:today - Number(r), to:today - 1, days:Number(r), name:`last ${r} days` };
  }
  const fairToCompare = p => state.range !== 'all' && p.to < data.today && p.from - p.days >= data.first;      // no comparing with days before counting began, or with a day that is not over

  // One number as a line, on its own page. The address ends with its name, so the phone's back button works.
  async function drawChart(key){
    const m = CHARTS[key], p = span(), pick = { country:state.country, game:state.game, mode:state.mode, today:data.today }, mine = turn;
    const canHour = !m.slow && p.days <= 7 && p.from >= data.today - StatsStore.KEEP;
    const steps = [...(canHour ? [['hour', 'An hour']] : []), ['day', 'A day'], ...(p.days >= 14 ? [['week', 'A week']] : []), ...(p.days >= 60 ? [['month', 'A month']] : [])];
    const step = steps.some(([k]) => k === state.step) ? state.step : p.days === 1 && canHour ? 'hour' : 'day';
    const whole = C.view(data.days, { from:p.from, to:p.to, ...pick }), was = fairToCompare(p) ? C.view(data.days, { from:p.from - p.days, to:p.from - 1, ...pick }) : null;
    fillCountries(whole.countries);

    const rows = [];                                          // [short name, long name, numbers]
    if(step === 'hour'){
      let cells;
      try { cells = await store.hours(p.from, p.to); } catch(e){ failed(e); return; }
      if(mine !== turn || current() !== key) return;
      const now = Date.now() / C.HOUR;
      for(let h = p.from * 24; h < (p.to + 1) * 24 && h <= now; h++){
        const d = Math.floor(h / 24), name = C.dayName(d), long = `${p.days > 1 ? day(name) + ', ' : ''}${clock(h % 24)} to ${clock(h % 24 + 1)}`;
        rows.push([p.days > 1 ? (h % 24 ? `${day(name)} ${clock(h % 24)}` : day(name)) : clock(h % 24), long, C.view({ [name]:cells[h] || {} }, { from:d, to:d, ...pick })]);
      }
    } else {
      const parts = [];
      if(step === 'day') for(let n = p.from; n <= p.to; n++) parts.push([n, n]);
      if(step === 'week') for(let n = p.to; n - 6 >= p.from; n -= 7) parts.unshift([n - 6, n]);
      if(step === 'month') for(let n = p.from; n <= p.to;){ const d = new Date(n * C.DAY), end = Math.min(p.to, Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / C.DAY - 1); parts.push([n, end]); n = end + 1; }
      for(const [a, b] of parts) rows.push([step === 'month' ? new Date(a * C.DAY).toLocaleDateString('en-GB', { month:'short', year:'2-digit', timeZone:'UTC' }) : day(C.dayName(a)), a === b ? day(C.dayName(a), true) + (a === data.today ? ', so far' : '') : `${day(C.dayName(a))} to ${day(C.dayName(b), true)}`, C.view(data.days, { from:a, to:b, ...pick })]);
    }

    main.replaceChildren(); redraw = []; tip.hidden = true;
    const back = el('button', '', '‹ All numbers'), choose = el('select'), size = el('select'), filtered = [state.game && GAMES[state.game], state.mode && MODES[state.mode].toLowerCase()].filter(Boolean).join(', ');
    back.type = 'button'; back.onclick = () => { location.hash = ''; };
    options(choose, null, Object.entries(CHARTS).map(([k, x]) => [k, x.name]), key); choose.onchange = () => { location.hash = choose.value; };
    options(size, null, steps, step); size.onchange = () => { state.step = size.value; draw(); };
    const values = rows.map(r => m.of(r[2])), any = values.some(x => x);
    const notes = [];
    if(!m.plays && filtered) notes.push('All games: the game filter does not change this.');
    if(step === 'hour') notes.push(`Hours are Iceland time.${key === 'players' ? ' A player counts in every hour they did something.' : ''}`);
    if(step === 'week' && p.days % 7) notes.push('Only whole weeks are shown.');
    if(step === 'month') notes.push('The first and last month may not be whole.');
    if(p.days === 1 && !canHour) notes.push(m.slow ? 'This one needs whole days: pick more than one day to see a line.' : 'Hours are only kept for 30 days: pick more than one day to see a line.');
    if(key === 'players' && step !== 'hour' && rows.length > 1) notes.push('Somebody who plays on several days counts once in the big number.');
    main.append(el('section', '', el('div', 'bar', back, el('label', '', 'Number ', choose), el('label', '', 'Each point is ', size)),
      fig(show(m.kind, m.of(whole)), `${m.name}${m.plays && filtered ? `, ${filtered}` : ''}: ${p.name}`, was ? change(m.of(whole), m.of(was), m.kind === SHARE, p.days) : null, true),
      el('p', 'sub', notes.join(' ')),
      any ? lines(rows.map((r, i) => ({ label:r[0], tip:`${r[1]}\n${show(m.kind, values[i])}`, values:[values[i]] })), m.kind, 320) : el('p', 'empty', 'Nothing here for these dates and filters.'),
      any ? asTable([{ hour:'Hour', day:'Day', week:'Week', month:'Month' }[step], m.name], rows.map((r, i) => [r[1], show(m.kind, values[i])])) : null));
    redraw.forEach(f => f());
  }

  // ── the page ──
  function change(now, before, asShare, days){
    if(now === null || before === null || before === undefined || !before) return el('i', '', '');
    const d = asShare ? Math.round((now - before) * 100) : Math.round((now / before - 1) * 100);
    return el('i', d > 0 ? 'up' : d < 0 ? 'down' : '', d ? `${d > 0 ? '▲' : '▼'} ${Math.abs(d)}${asShare ? (Math.abs(d) === 1 ? ' point' : ' points') : '%'}${days ? ` on the ${days === 1 ? 'day' : days + ' days'} before` : ''}` : 'No change');
  }
  // a number; with the name of a chart it can be pressed
  const fig = (value, name, note, hero, chart) => { const f = el(chart ? 'a' : 'div', 'fig' + (hero ? ' hero' : ''), el('span', '', name), el('b', '', value), note || el('i', '', '')); if(chart) f.href = '#' + chart; return f; };
  const current = () => Object.hasOwn(CHARTS, location.hash.slice(1)) ? location.hash.slice(1) : '';

  function draw(){
    if(current()) return drawChart(current());
    main.replaceChildren(); redraw = []; tip.hidden = true;
    const today = data.today, p = span(), { from, to } = p, pick = { country:state.country, game:state.game, mode:state.mode, today };
    const v = C.view(data.days, { from, to, ...pick }), compare = fairToCompare(p) ? C.view(data.days, { from:from - p.days, to:from - 1, ...pick }) : null;
    const filtered = [state.game && GAMES[state.game], state.mode && MODES[state.mode].toLowerCase()].filter(Boolean).join(', '), everyGame = filtered ? ' All games: the game filter does not change this.' : '';
    fillCountries(v.countries);
    if(!v.visits){ main.append(el('section', '', el('h2', '', 'Nothing here yet'), el('p', 'sub', state.set === 'test' ? 'Say yes to the question on the front page of the game on this computer, play a game, and press Refresh. Pick Today to see it at once.' : 'No visits for these dates and filters.'))); definitions(); return; }

    const over = (a, k) => a ? a[k] : null, g = v.games, pg = compare && compare.games;
    main.append(el('section', '', el('div', 'top',
      fig(num(v.players), `Players, ${p.name}`, change(v.players, over(compare, 'players')), true, 'players'),
      fig(num(v.fresh), 'New players', change(v.fresh, over(compare, 'fresh')), false, 'fresh'), fig(num(v.visits), 'Visits', change(v.visits, over(compare, 'visits')), false, 'visits'), fig(time(v.perVisit), 'Time per visit', change(v.perVisit, over(compare, 'perVisit')), false, 'time'),
      fig(num(g.start), filtered ? `Games started: ${filtered}` : 'Games started', change(g.start || 0, pg && pg.start), false, 'started'), fig(pct(g.finishShare), 'Finished', change(g.finishShare, pg && pg.finishShare, true), false, 'finished')),
      el('p', 'sub', `Press a number to see it as a line. ${compare ? `The arrows compare with the ${p.days === 1 ? 'day' : p.days + ' days'} before. ` : ''}Counts only players who said yes, so the real number is higher. Games per visit: ${v.startsPerVisit === null ? '–' : v.startsPerVisit.toFixed(1)}.${filtered ? ' Players, visits and time are for all games.' : ''}`)));

    if(p.days > 1) section('Players per day', `Each player counts once a day.${everyGame}`, false, legend('Players', 'New players'), perDay(v.perDay), asTable(['Day', 'Players', 'New', 'Visits', 'Games started'], v.perDay.map(r => [day(r.day), num(r.players), num(r.fresh), num(r.visits), num(r.starts)])));

    const at = g.at || {}, played = Object.values(at).reduce((a, n) => a + n, 0);
    if(played){
      const top = Number(Object.entries(at).sort((a, b) => b[1] - a[1])[0][0].slice(1)), evening = [18, 19, 20, 21, 22, 23].reduce((a, h) => a + (at['h' + h] || 0), 0);
      section(`When people play${filtered ? `: ${filtered}` : ''}`, "Games started in each hour, on the player's own clock: 21:00 is nine in the evening where they are.", false,
        el('div', 'three', fig(`${clock(top)} to ${clock(top + 1)}`, 'Most popular time', el('i', '', `${pct(at['h' + top] / played)} of all games`)), fig(pct(evening / played), 'Played after 18:00')),
        byHour(at), asTable(['Hour', 'Games started', 'Share'], Array.from({ length:24 }, (_, h) => [`${clock(h)} to ${clock(h + 1)}`, num(at['h' + h]), pct((at['h' + h] || 0) / played)])));
    }

    const most = Math.max(1, ...v.byGame.map(x => x.start || 0)), part = (x, k) => { const n = (x.finish || 0) + (x.quit || 0) + (x.gone || 0); return n ? pct((x[k] || 0) / n) : '–'; };
    section('Top games', 'Press a game to see only that one.', false, v.byGame.length ? table(['Game', 'Started', 'Finished', 'Left on purpose', 'Disappeared', 'Played again', 'Average time'], v.byGame.map(x => {
      const b = el('button', '', GAMES[x.id] || x.id); b.type = 'button'; b.onclick = () => { state.game = state.game === x.id ? '' : x.id; $('game').value = state.game; draw(); };
      return [b, el('td', '', el('div', 'cellbar', wide(el('u'), x.start / most * .7), num(x.start))), part(x, 'finish'), part(x, 'quit'), part(x, 'gone'), pct(x.againShare), time(x.average)];
    })) : el('p', 'empty', 'No games with these filters.'));

    const byRound = x => Object.keys({ ...x.quitAt, ...x.goneAt }).some(k => k !== 'r0'), chosen = v.byGame.find(x => x.id === state.game), one = chosen || v.byGame.find(byRound);
    if(one && byRound(one)){
      const left = {}; for(const [k, i] of [['quitAt', 0], ['goneAt', 1]]) for(const [r, n] of Object.entries(one[k] || {})){ const x = Math.min(11, Number(r.slice(1))); (left[x] ||= [0, 0])[i] += n; }
      const last = Math.max(0, ...Object.keys(left).map(Number)), rows = Array.from({ length:last + 1 }, (_, i) => [i === 11 ? '11+' : i ? String(i) : 'Start', ...(left[i] || [0, 0])]).filter((r, i) => i || r[1] + r[2]);
      section(`Where people leave: ${GAMES[one.id] || one.id}`, `By round, or by answers found in Starting XI and Top 10.${state.game ? '' : ' Shows the most played game with rounds. Press another in the table above.'}`, true,
        rows.length ? legend('Left on purpose', 'Disappeared') : null, rows.length ? columns(rows, (n, a, b) => `${n === 'Start' ? 'Before the first round' : 'Round ' + n}\n${num(a)} left on purpose\n${num(b)} disappeared`) : el('p', 'empty', 'Nobody has left this game.'), rows.length ? asTable(['Round', 'Left on purpose', 'Disappeared'], rows.map(r => [r[0], num(r[1]), num(r[2])])) : null);
    }

    const kinds = Object.entries((chosen || v.byGame.find(x => KINDS[x.id]) || {}).sub || {}).sort((a, b) => b[1].start - a[1].start);
    if(kinds.length){
      const id = (chosen || v.byGame.find(x => KINDS[x.id])).id;
      section(`What they pick: ${GAMES[id]}`, `Games started, and how many of them were finished.${state.game ? '' : ' Press another game in the table above.'}`, true, bars(kinds.map(([k, x]) => [(KINDS[id] || {})[k] || k, x.start, `${pct((x.finish || 0) / x.start)} finished`])));
    }

    const heat = x => { const td = el('td', 'heat', pct(x)); if(x !== null && x !== undefined) td.style.background = `var(--h${x >= .3 ? 4 : x >= .2 ? 3 : x >= .1 ? 2 : 1})`; return td; };
    const month = v.weeks.some(w => w.back[30] !== null);
    section('Coming back', `New players who were here again exactly that many days later.${everyGame}`, true,
      el('div', 'three', ...v.back.map(b => fig(b.base ? pct(b.share) : '–', b.after === 1 ? 'Next day' : `After ${b.after} days`, el('i', '', b.base ? `${num(b.came)} of ${num(b.base)}` : 'Too early to say'), false, 'back' + b.after))),
      p.days >= 7 ? el('div', '', el('p', 'sub', ''), table(['First visit', 'New', 'Next day', '7 days', ...(month ? ['30 days'] : [])], v.weeks.map(w => [`${day(w.from)} to ${day(w.to)}`, num(w.fresh), heat(w.back[1]), heat(w.back[7]), ...(month ? [heat(w.back[30])] : [])]))) : null);

    const sizes = [2, 3, 4, 5, 6, 7, 8].map(n => [String(n), v.lobby.sizes['p' + n] || 0]);
    const l = v.lobby, of = (n, all) => all ? `${pct((n || 0) / all)} of lobbies` : '';
    section('From lobby to game', `How far each lobby gets.${everyGame}`, true, l.all ? bars([['Lobbies made', l.all, ''], ['A friend came in', l.joined || 0, of(l.joined, l.all)], ['A game started', l.played || 0, of(l.played, l.all)], ['A game was finished', l.finished || 0, of(l.finished, l.all)], ['Played another game', l.another || 0, of(l.another, l.all)]], l.all) : el('p', 'empty', 'No lobbies yet.'), ...(l.played ? [el('h2', 'inner', 'Players in a lobby'), el('p', 'sub', 'When the first game starts.'), columns(sizes, (n, a) => `${n} players\n${num(a)} lobbies`), asTable(['Players', 'Lobbies'], sizes.map(r => [r[0], num(r[1])]))] : []));
    const why = [['Wrong or old code', l.fail_code], ['Code too short', l.fail_short], ['Lobby was full', l.fail_full], ['No connection', l.fail_net]].map(([a, b]) => [a, b || 0]);
    section('How lobbies go', `Out of everyone who tried to get in with a code.${everyGame}`, true,
      el('div', 'three', fig(pct(l.joinShare), 'Got in', el('i', '', `${num(l.join)} of ${num(l.tries)} tries`), false, 'gotin'), fig(l.partySize ? l.partySize.toFixed(1) : '–', 'Players per lobby', null, false, 'party'), fig(pct(l.partyShare), 'Same group again', el('i', '', 'from an earlier lobby'), false, 'group'),
        fig(num(l.drop), 'Lost connection', null, false, 'lost'), fig(pct(l.backShare), 'Came back after it', null, false, 'cameback'), fig(l.games ? pct((l.random || 0) / l.games) : '–', 'Random games', null, false, 'random')),
      l.tries ? el('h2', 'inner', 'Why some did not get in') : null, l.tries ? bars(why) : null);

    const lands = Object.entries(v.countries).filter(([, n]) => n).sort((a, b) => b[1] - a[1]), rest = lands.slice(8).reduce((a, [, n]) => a + n, 0), all = lands.reduce((a, [, n]) => a + n, 0);
    section('Countries', `Players per day added together, from the phone's time zone.${state.country ? ' The country filter does not change this.' : ''}`, true, bars([...lands.slice(0, 8).map(([c, n]) => [country(c), n, pct(n / all)]), ...(rest ? [['Other countries', rest, pct(rest / all)]] : [])]));
    section('Time per visit', `How long each visit lasts while somebody is playing.${everyGame}`, true, bars(['Under 1 minute', '1 to 3 minutes', '3 to 5 minutes', '5 to 10 minutes', '10 to 20 minutes', '20 to 40 minutes', 'Over 40 minutes'].map((n, i) => [n, v.lengths[i], pct(v.lengths[i] / v.visits)])));
    const dev = ['phone', 'desktop', 'tablet'].map(k => [k, v.devices[k] || 0]), devs = dev.reduce((a, d) => a + d[1], 0);
    section('Phone or computer', `Players per day added together.${everyGame}`, true, bars(dev.map(([k, n]) => [{ phone:'Phone', desktop:'Computer', tablet:'Tablet' }[k], n, devs ? pct(n / devs) : ''])));
    section('Signing in', `Accounts are not open yet, so expect nobody to get through.${everyGame}`, true, bars([['Opened sign in', v.login.open || 0], ['Pressed the button', v.login.try || 0], ['Got in', v.login.ok || 0]]));

    const ads = Object.entries(v.ads), earned = {};
    for(let n = from; n <= to; n++) Object.entries(data.money[C.dayName(n)] || {}).forEach(([p, x]) => { earned[p] = (earned[p] || 0) + Number(x || 0); });
    section('Ads', ads.length ? 'Per place in the game.' : 'There are no ads in the game.', true, ads.length ? table(['Place', 'Shown', 'Closed', 'Left the game after it', 'Earned'], ads.map(([p, a]) => [p, num(a.show), num(a.close), `${num(a.exit)} (${pct(a.show ? (a.exit || 0) / a.show : null)})`, earned[p] === undefined ? '–' : `$${earned[p].toFixed(2)}`])) : el('p', 'empty', 'When there are, this shows how often each one is seen, how many people leave right after it, and what it really earned.'));
    definitions();
    redraw.forEach(f => f());
  }

  function definitions(){
    const list = [['Player', 'One phone or computer that said yes. The same person on two phones counts as two. Clearing the browser makes them new again.'], ['Visit', 'From opening the game until half an hour away from it.'], ['Time', 'Only while the game is showing and somebody touched it in the last two minutes.'], ['Finished', 'The game reached its final screen.'], ['Left on purpose', 'The player pressed a way out before the end.'], ['Disappeared', 'The game stopped without anyone pressing a way out: closed page, dead battery or lost connection. Counted two hours after the start.'], ['Played again', 'The same game started again in the same visit, straight after finishing it. In lobbies this is "Played another game".'], ['Same group again', 'The same players had already played together in another lobby.'], ['Dates', 'Days change at midnight in Iceland. 7, 30 and 90 days and all time end yesterday, because today is not over.'], ['When people play', "The hour on the player's own phone when a game starts. A lobby game counts once, by the first phone."], ['Not counted', 'Names, answers, scores, lobby codes, emails and addresses. Finished games are what phones report, so never use these numbers to decide prizes or winners.']];
    main.append(el('section', '', el('h2', '', 'What the numbers mean'), el('dl', '', ...list.flatMap(([a, b]) => [el('dt', '', a), el('dd', '', b)]))));
  }

  function options(select, first, entries, value){ select.replaceChildren(...[...(first ? [['', first]] : []), ...entries].map(([v, n]) => { const o = el('option', '', n); o.value = v; return o; })); select.value = value; }
  function fillCountries(seen){
    const list = Object.keys(seen); if(state.country && !list.includes(state.country)) list.push(state.country);
    options($('country'), 'All countries', list.map(c => [c, country(c)]).sort((a, b) => a[1].localeCompare(b[1])), state.country);
  }
  const notice = text => { $('notice').textContent = text; $('notice').hidden = !text; };

  async function ask(method, where, query = {}, body){
    const r = await fetch(`${location.origin}/db/${where}.json?${new URLSearchParams({ ...query, auth:'test-owner' })}`, { method, body:body === undefined ? undefined : JSON.stringify(body), cache:'no-store' });
    if(!r.ok) throw new Error(`refused ${r.status}`);
    return r.status === 204 ? null : r.json();
  }

  async function load(){
    const mine = ++turn;
    document.querySelectorAll('#sets button').forEach(b => b.setAttribute('aria-pressed', b.dataset.set === state.set));
    document.querySelectorAll('#ranges button').forEach(b => b.setAttribute('aria-pressed', b.dataset.days === state.range));
    $('dates').hidden = state.range !== 'pick';
    if(!local && state.set !== 'example'){ main.replaceChildren(); notice('Not connected yet. Real numbers come here when the owner can sign in and counting is switched on.'); return; }
    notice(state.set === 'example' ? 'Example numbers. Every player here is made up, to show what the page looks like.' : state.set === 'live' ? 'Counting is not switched on for real players yet.' : '');
    try {
      const fresh = !store || store.set !== state.set;
      if(fresh) store = Object.assign(state.set === 'example' ? StatsExample.open() : StatsStore.open(ask, state.set), { set:state.set });
      await store.tidy();
      const today = Math.floor(Date.now() / C.DAY), a = state.range === 'pick' ? Math.min(C.dayNumber(state.from), C.dayNumber(state.to)) : today - Number(state.range), length = state.range === 'pick' ? Math.abs(C.dayNumber(state.to) - C.dayNumber(state.from)) + 1 : Number(state.range);
      const got = await store.load(state.range === 'all' ? null : a - length - 31);      // the days before are for comparing and for who came back
      if(mine !== turn) return;
      data = got;
      for(const id of ['from', 'to']){ $(id).min = C.dayName(data.first); $(id).max = C.dayName(data.today); }
      draw();
    } catch(e){ if(mine === turn) failed(e); }
  }
  function failed(e){ main.replaceChildren(); notice('The numbers could not be loaded. Press Refresh to try again.'); console.error(e); }

  options($('game'), 'All games', Object.entries(GAMES).sort((a, b) => a[1].localeCompare(b[1])), '');
  options($('mode'), 'Every way', Object.entries(MODES), '');
  options($('country'), 'All countries', [], '');
  for(const id of ['game', 'mode', 'country']) $(id).onchange = e => { state[id] = e.target.value; if(data) draw(); };
  $('sets').onclick = e => { const s = e.target.dataset.set; if(s){ state.set = s; state.country = ''; load(); } };
  $('ranges').onclick = e => {
    const r = e.target.dataset.days; if(!r || !data && r === 'pick') return;
    if(r === 'pick' && !state.from){ const p = span(); state.from = $('from').value = C.dayName(p.from); state.to = $('to').value = C.dayName(p.to); }      // start from the dates on screen
    state.range = r; load();
  };
  for(const id of ['from', 'to']) $(id).onchange = e => { if(!e.target.value) return; state[id] = e.target.value; load(); };
  addEventListener('hashchange', () => { if(data){ draw(); scrollTo(0, 0); } });
  $('refresh').onclick = load;
  let width = innerWidth;
  addEventListener('resize', () => { if(innerWidth !== width){ width = innerWidth; redraw.forEach(f => f()); } });
  load();
})();
