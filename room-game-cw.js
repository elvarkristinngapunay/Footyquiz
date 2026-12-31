// Everyone guesses the same number in secret, then all guesses show. Closest gets a point (spot on gets two), first to three wins.
// Three games play this way: Closest Wins, Moneyball (transfer fees) and Squad Numbers. In a lobby everyone guesses at once
// on their own phone. Passing one phone, one guess is locked before the phone moves on.
(function(root){
  const node = typeof module !== 'undefined' && module.exports;
  const E = node ? require('./fup-room-engine.js') : root.FUPRoomEngine;
  const MS = { intro:3000, guess:12000, turn:20000, reveal:7000 };
  const TARGET = 3;

  const scoreOf = (s, p) => s.scores[p.id] || 0;
  const leaders = s => {
    const there = E.active(s), top = Math.max(0, ...there.map(p => scoreOf(s, p)));
    return { top, who:there.filter(p => scoreOf(s, p) === top) };
  };

  function question(s, t){
    const there = E.active(s);
    if(there.length < 2) return E.finish(s, there[0] ? there[0].id : null, 'left');
    if(s.g.qi + 1 >= s.g.qs.length){ const l = leaders(s); return E.finish(s, l.who.length === 1 ? l.who[0].id : null, 'questions'); }
    s.g.qi++; s.g.guesses = {}; s.g.winners = [];
    s.round++; s.turn = s.g.turns ? there[s.g.qi % there.length].id : null;
    ask(s, t);
  }
  function ask(s, t){ s.phase = 'cw_guess'; s.total = s.g.turns ? MS.turn : MS.guess; s.deadline = t + s.total; }
  const allIn = s => E.active(s).every(p => p.id in s.g.guesses);
  // one phone: the next player gets it, and the clock waits until they say they are ready
  function pass(s, t){
    if(allIn(s)) return reveal(s, t);
    s.turn = E.active(s).find(p => !(p.id in s.g.guesses)).id;
    s.phase = 'cw_pass'; s.total = 0; s.deadline = null;
  }

  function reveal(s, t){
    const answer = s.g.qs[s.g.qi][1];
    const given = E.active(s).filter(p => p.id in s.g.guesses && s.g.guesses[p.id] !== null).map(p => ({ id:p.id, off:Math.abs(s.g.guesses[p.id] - answer) }));
    s.idle = given.length ? 0 : s.idle + 1;
    if(s.idle >= 3) return E.finish(s, null, 'idle');
    const best = Math.min(...given.map(x => x.off));
    let winners = given.filter(x => x.off === best).map(x => x.id);
    if(given.length > 1 && winners.length === given.length) winners = [];   // all equally close: a new question settles it
    s.g.points = best <= s.g.near ? 2 : 1;
    winners.forEach(id => { s.scores[id] += s.g.points; });
    s.g.winners = winners; s.turn = null;
    s.phase = 'cw_reveal'; s.total = 0; s.deadline = t + MS.reveal;
  }

  const rulesFor = near => ({              // how close counts as spot on
    valid: d => Array.isArray(d.qs) && d.qs.length > 0 && d.qs.every(q => Array.isArray(q) && typeof q[0] === 'string' && Number.isFinite(q[1])),
    start(s, t, d){
      s.g = { qs:d.qs, near, turns:!!d.turns, stat:String(d.stat || ''), label:String(d.label || ''), qi:-1, guesses:{}, winners:[], points:0 };
      s.phase = 'cw_intro'; s.total = 0; s.deadline = t + MS.intro;
    },
    expire(s, at){
      if(s.phase === 'cw_intro') question(s, at);
      else if(s.phase === 'cw_guess'){ if(s.g.turns){ s.g.guesses[s.turn] = null; pass(s, at); } else reveal(s, at); }
      else if(s.phase === 'cw_reveal'){
        const l = leaders(s);
        if(l.top >= TARGET && l.who.length === 1) E.finish(s, l.who[0].id, 'target');
        else question(s, at);
      } else s.deadline = null;
    },
    apply(s, e, me){
      const d = e.data || {};
      if(e.type === 'go' && s.g.turns && s.phase === 'cw_pass') return ask(s, e.t);
      if(e.type === 'go' && s.g.turns && s.phase === 'cw_reveal') return this.expire(s, e.t);
      if(s.g.turns && s.turn !== me.id) return;
      if(e.type !== 'answer' || s.phase !== 'cw_guess' || d.q !== s.g.qi || me.id in s.g.guesses) return;
      if(!Number.isFinite(d.v) || d.v < 0 || d.v > 100000) return;
      s.g.guesses[me.id] = d.v;
      if(s.g.turns) pass(s, e.t);
      else if(allIn(s)) reveal(s, e.t);
    },
    leave(s, player, t){
      if(s.phase === 'cw_guess' && allIn(s)) reveal(s, t);
    }
  });
  const FEE_NEAR = 2.5;                    // the same margin as Moneyball on your own
  E.register('cw', rulesFor(0)); E.register('sn', rulesFor(0)); E.register('mb', rulesFor(FEE_NEAR));
  if(node){ module.exports = { MS, TARGET, FEE_NEAR }; return; }

  // ── screen ──
  // the category's players, narrowed to the eras the lobby asks for. Categories that are one era themselves (cg_leg, cg_era, cg_cur) go with it
  const DECK = { leg:'legends', era:'era', cur:'modern' };
  root.roomPool = (def, era) => { const own = DECK[def.id.split('_')[1]], fits = roomEra.player(era); return own && !roomEra.has(era, own) ? [] : gcPoolOf(def).filter(p => fits(p.name)); };
  const pool = root.roomPool;
  const usable = s => GAME_CATS.filter(d => pool(d, s.era).length >= 12);
  let sent = '';                                    // the question this phone has already locked in
  const mark = (s, ui) => `${ui.code}|${ui.me}|${s.g.qi}|${s.g.qs[s.g.qi][0]}`;
  const logo = name => CLUB_LOGOS[name] ? `<img src="${CLUB_LOGOS[name]}" alt="">` : '';
  const any = list => list[Math.floor(Math.random() * list.length)];

  // say: how a number is written. card: what the question looks like. ask: the line under it.
  function game({ name, blurb, intro, enough, options, startData, card, tag, say = v => v, real = 'THE REAL NUMBER', placeholder = 'Your number', mode = 'numeric', spot = 'exact, two points' }){
    return {
      name, blurb, enough, options, startData,
      input:(s, ui) => s.phase === 'cw_guess' && !(ui.me in s.g.guesses) && sent !== mark(s, ui) ? { placeholder, mode, button:'Lock In Guess' } : null,
      submit(value, s, ui){
        const v = Number(String(value).replace(',', '.'));
        if(!Number.isFinite(v) || v < 0 || v > 100000){ ui.note('Type a number'); return; }
        if(s.game === 'mb' && v >= 1000){ ui.note('Just the millions: 65, not 65000000'); return; }
        const mine = sent = mark(s, ui);
        ui.send('answer', { q:s.g.qi, v }).then(ok => { if(!ok && sent === mine) sent = ''; ui.refresh(); });
        ui.refresh();
      },
      action(what, s, ui){ if(what === 'go') ui.send('go'); },
      sound:(s, ui) => s.phase === 'cw_guess' ? 'whistle' : s.phase === 'cw_reveal' && (ui.local ? s.g.winners.length : s.g.winners.includes(ui.me)) ? 'crowd' : '',
      state:() => sent,
      render(s, ui){
        const g = s.g, label = tag ? tag(s) : ui.esc(g.label);
        const head = ui.title(name, `${g.qi < 0 || s.phase === 'over' ? '' : `Round ${g.qi + 1} · `}first to ${TARGET}${label ? `<br>${label}` : ''}`);
        if(s.phase === 'cw_intro') return { head, panel:ui.ready(g.turns ? 'Both guess in secret. Closest wins the point.' : intro) };
        if(s.phase === 'over') return { head, panel:ui.won(), over:true };
        if(s.phase === 'cw_pass') return { head, panel:`<div class="cw-pass-screen fr-pass"><div class="cw-pass-icon">${gameIcon('lock')}</div><div class="cw-pass-title">Pass to ${ui.who(s.turn)}</div><div class="cw-pass-sub">The guess is locked and hidden until both are in.</div><button type="button" class="cw-pass-btn" data-fr="g" data-a="go">I'm ready</button></div>` };
        const q = g.qs[g.qi], answer = q[1], front = `<div class="cw-question-card">${card(q, s, ui)}</div>`;
        if(s.phase === 'cw_guess'){
          const mine = ui.me in g.guesses;
          return { head, panel:(g.turns ? ui.turn(s.turn, 'your guess') : '') + front + (mine || sent === mark(s, ui) ? `<div class="cw-guesser-badge fr-turnbar"><span class="who">${mine ? say(g.guesses[ui.me]) : 'Locked in'}</span><span class="what">waiting for the others</span></div>` : '') };
        }
        const none = v => v === undefined || v === null;
        const rows = E.active(s).map(p => ({ p, v:g.guesses[p.id] })).sort((a, b) => (none(a.v) ? 1e9 : Math.abs(a.v - answer)) - (none(b.v) ? 1e9 : Math.abs(b.v - answer)));
        const exact = g.winners.length > 0 && g.points === 2;
        const title = !g.winners.length ? (rows.some(r => !none(r.v)) ? 'Tied' : 'No answers')
          : (g.winners.length > 1 ? 'Shared point' : ui.you(g.winners[0]) ? 'Your point' : `Point to ${ui.who(g.winners[0])}`) + (exact ? ` · ${spot}` : '');
        return { head,
          panel:front + `<div class="cw-reveal-answer">${real}</div><div class="cw-reveal-num">${say(answer)}</div>
            <div class="cw-reveal-row">${rows.map(r => `<div class="cw-guess-card${g.winners.includes(r.p.id) ? exact ? ' winner perfect' : ' winner' : ''}"><div class="cw-guess-name" style="${ui.seat(r.p.id)}">${ui.who(r.p.id)}</div><div class="cw-guess-num">${none(r.v) ? '–' : say(r.v)}</div><div class="cw-guess-diff">${none(r.v) ? 'No answer' : r.v === answer ? 'Exact!' : 'off by ' + say(+Math.abs(r.v - answer).toFixed(1))}</div></div>`).join('')}</div>
            <div class="cw-round-result${exact ? ' perfect' : g.winners.length ? '' : ' tie'}">${title}</div>`, actions:ui.next() };
      }
    };
  }
  const line = (big, small) => `<div class="cw-question-player">${big}</div><div class="cw-question-stat">${small}</div>`;

  root.RoomGames = root.RoomGames || {};
  root.RoomGames.cw = game({
    name:'Closest Wins', blurb:'Guess the number. Closest gets the point.', intro:'Everyone guesses at once. Closest wins the point.',
    options:s => ({ label:'Category', options:[['', 'Random', 'a random category', ''], ...usable(s).map(d => [d.id, gcBeside(d)[0], `${gcBeside(d)[1]} · ${pool(d, s.era).length} players`, catIcon(d), d.title])] }),
    startData(s){
      const all = usable(s), def = all.find(d => d.id === s.chosen) || any(all);
      return { stat:def.stat, label:gcLabel(def), qs:shuffle(pool(def, s.era).slice()).slice(0, 40).map(p => [p.name, def.value(p)]) };
    },
    card:(q, s, ui) => line(ui.esc(q[0]), `HOW MANY ${ui.esc(s.g.stat.toUpperCase())}?`)
  });

  // Moneyball: [player, fee, from, to, window].
  const deals = s => MONEYBALL_MANAGERS.flatMap(m => m.transfers).filter(t => roomEra.year(s.era, t.year)).filter(t => !(t.player === MB_EXAMPLE.player && t.to === MB_EXAMPLE.to));
  const clubsIn = s => {
    const n = {};
    deals(s).forEach(t => [t.from, t.to].forEach(c => { n[c] = (n[c] || 0) + 1; }));
    return Object.entries(n).filter(([c, k]) => k >= 12 && CLUB_LOGOS[c]).sort((a, b) => b[1] - a[1]);
  };
  root.RoomGames.mb = game({
    name:'Moneyball', blurb:'Guess the transfer fee. Closest gets the point.', intro:'Everyone guesses the fee at once. Closest wins the point.',
    enough:s => deals(s).length >= 20,
    options:s => ({ label:'Transfers of', options:[['', 'Random', 'transfers from everywhere', ''], ...clubsIn(s).map(([c, n]) => [c, c, `${n} transfers`, logo(c)])] }),
    startData(s){
      const club = clubsIn(s).map(c => c[0]).find(c => c === s.chosen);
      return { label:club || '', qs:shuffle(deals(s).filter(t => !club || t.from === club || t.to === club)).slice(0, 25).map(t => [t.player, t.fee, t.from, t.to, `${t.window} ${t.year}`]) };
    },
    card:(q, s, ui) => `${line(ui.esc(q[0]), ui.esc(q[4].toUpperCase()))}<div class="rm-move">${[q[2], q[3]].map(c => `<span>${logo(c)}<small>${ui.esc(c)}</small></span>`).join('<i>→</i>')}</div>`,
    say:v => `€${v}M`, real:'THE REAL FEE', placeholder:'Millions', mode:'decimal', spot:'within €2.5M, two points'
  });

  // Squad Numbers: [player, number, squad, year]
  const FLAGS = { France:'\u{1F1EB}\u{1F1F7}', Brazil:'\u{1F1E7}\u{1F1F7}', Spain:'\u{1F1EA}\u{1F1F8}', Germany:'\u{1F1E9}\u{1F1EA}' };
  const crest = name => logo(name) || (FLAGS[name] ? `<b class="rm-flag">${FLAGS[name]}</b>` : '');
  const squads = s => SN_SQUADS.filter(q => roomEra.year(s.era, parseInt(q.year, 10)));
  root.RoomGames.sn = game({
    name:'Squad Numbers', blurb:'Guess the shirt number. Closest gets the point.', intro:'Everyone guesses the shirt number at once. Closest wins the point.',
    enough:s => squads(s).length > 0,
    options:s => ({ label:'Squad', options:[['', 'Random', s.era ? 'any of these squads' : 'all twelve squads', ''], ...squads(s).map(q => [`${q.name} ${q.year}`, q.name, q.year, crest(q.name)])] }),
    startData(s){
      const all = squads(s), one = all.filter(q => `${q.name} ${q.year}` === s.chosen);
      return { label:one.length ? s.chosen : '', qs:shuffle((one.length ? one : all).flatMap(q => q.players.map(p => [p.name, p.num, q.name, q.year]))).slice(0, 40) };
    },
    card:(q, s, ui) => `${line(ui.esc(q[0]), 'WHAT NUMBER?')}<div class="rm-move"><span>${crest(q[2])}<small>${ui.esc(q[2])} · ${ui.esc(q[3])}</small></span></div>`,
    placeholder:'Number'
  });
})(this);
