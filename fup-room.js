// The lobby: make or join with a code, pick a game, play. Under Pressure's screens are here; other games
// bring their own in window.RoomGames (see room-game-cw.js). Rules live in fup-room-engine.js.
// The same games also run on one phone passed between two players (`local`): the moves then stay in this page.
(function(){
  const E = window.FUPRoomEngine;
  const Net = window.FUPRoomNet;
  const available = Net.available;
  const MODES = { lms:'Last Man Standing', raise:'Raise or Call', rush:'Goal Rush' };

  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const store = {
    get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
    set(k, v){ try { localStorage.setItem(k, v); } catch(e){} }
  };
  const net = Net.open();

  // ── category data ──
  const sets = {};
  const namesIn = k => sets[k] || (sets[k] = new Set(EG_DATASETS[k] ? EG_DATASETS[k].players.map(p => p.name) : []));
  const cat = { cap:k => namesIn(k).size, has:(k, n) => namesIn(k).has(n) };
  const RECENT = ['hundred_million','klopp_signings','arteta_signings','pep_signings','solskjaer_signings','ballon_dor_feminin'], ANY_ERA = ['pl_stadiums','wc_stadiums','english_clubs'];
  const inEra = (key, era) => ANY_ERA.includes(key) || (RECENT.includes(key) ? roomEra.has(era, 'modern') : roomEra.has(era, 'legends') || roomEra.has(era, 'era'));
  const playable = () => EG_GROUPS.flatMap(g => g.quizzes).filter(q => q.key && !q.soon && cat.cap(q.key) && inEra(q.key, state && state.era)).map(q => q.key);

  let code = null, me = null, events = [], offset = 0, offline = false, session = 0;
  let stopListening = null, ticker = null, sig = '', state = null, pick = 1, pickFor = '', armed = 0, seen = '', listFor = '', list = [], listSent = false;
  let goBack = null, local = null;                       // local: { key, chosen, variant, names, told } while one phone is passed around

  const now = () => Date.now() + offset;
  const tell = (what, ...args) => { try { if(window.Stats && Stats[what]) Stats[what](...args); } catch(e){} };      // counting must never get in the way of the game

  async function send(type, data){
    if(!code) return null;
    if(local){ events.push({ player:type === 'start' || type === 'setup' ? 'p1' : me, type, data:data || {}, t:Date.now() }); tick(); return true; }
    try { return await net.send(code, type, data); }
    catch(e){ note('No connection. Try again.'); return null; }
  }

  async function enter(roomCode, name, setup, failed){
    stopLoops();
    code = roomCode; events = []; sig = ''; state = null; seen = ''; listFor = ''; me = null; offline = false;
    store.set('fr_name', name);
    $('frPanel').innerHTML = '<div class="fr-turn">One moment</div>';      // nothing to tap while the lobby answers
    const run = session;
    let joined;
    try { joined = await net.send(code, 'join', { name, ...setup }); }
    catch(e){ tell('roomFail', String(e.message).startsWith('server') ? 'code' : 'net'); code = null; if(failed) failed(); else entry('No lobby with that code, or no connection.', roomCode); return; }
    if(run !== session) return;
    me = joined.player;
    store.set('fr_room', code);
    Object.values(window.RoomGames).forEach(g => { if(g.load) g.load().then(() => { if(run === session){ sig = ''; tick(); } }, () => {}); });
    stopListening = net.listen(code,
      all => { if(run === session){ events = all; tick(); } },
      status => { if(run === session){ offline = status.offline; if(typeof status.offset === 'number') offset = status.offset; } });
    ticker = setInterval(tick, 200);
  }

  async function create(){
    const name = $('frName').value.trim(), setup = {};
    if(cap < E.MAX_PLAYERS) setup.cap = cap;
    if(eras.length && eras.length < Object.keys(roomEra.ERAS).length) setup.era = eras.join('+');
    if(!name){
      $('frProblem').textContent = 'Type your name first';
      $('frProblem').hidden = false;
      $('frName').focus();
      return;
    }
    if(making) return;                                  // a double tap must not make two lobbies
    making = true;
    const failed = () => makeScreen(name, 'Could not make a lobby. Check your connection.');
    try { await enter(await net.create(), name, setup, failed); }
    catch(e){ failed(); }
  }

  function stopLoops(){
    session++; local = null;
    if(stopListening) stopListening();
    stopListening = null;
    clearInterval(ticker);
  }

  // ── screen ──
  function shell(){
    const root = $('fmRoom');
    if(root.firstElementChild) return;
    root.innerHTML = `
      <div class="fr-top"><span id="frTag"></span></div>
      <div id="frHead"></div>
      <div id="frClock"><div class="eg-timer-ring"><svg class="eg-timer-svg" viewBox="0 0 90 90"><circle class="eg-timer-track" cx="45" cy="45" r="36"/><circle class="eg-timer-fill" cx="45" cy="45" r="36"/></svg><div class="eg-timer-num"></div></div></div>
      <div id="frPanel"></div>
      <form id="frForm" autocomplete="off"><input id="frInput" type="text" autocomplete="off" autocorrect="off" spellcheck="false"><button type="submit">Submit</button></form>
      <div id="frNote" role="status"></div>
      <div id="frActions"></div>
      <div id="frChips"></div>`;
    $('frForm').addEventListener('submit', e => { e.preventDefault(); answer(true); });
    $('frInput').addEventListener('input', () => answer(false));
  }

  function open(back){
    egStop();
    setBg(false);
    goBack = typeof back === 'function' ? back : showLanding;
    shell();
    ['landingScreen','catScreen','elGrandeMenu','elGrandeGame'].forEach(id => { const el = $(id); if(el) el.style.display = 'none'; });
    $('fmRoom').style.display = 'flex'; $('fmRoom').classList.remove('closest');
    setBackBtn('← Back', goBack);
    entry();
    window.scrollTo(0, 0);
  }

  function hide(){
    if(code && !local){ tell('roomLeave'); send('leave'); }
    else if(local) tell('leave');
    stopLoops();
    code = null;
    document.body.classList.remove('nr-page');
    if($('fmRoom')) $('fmRoom').style.display = 'none';
  }

  function entry(problem, typed){
    stopLoops(); code = null; sig = '';
    const invited = new URLSearchParams(location.search).get('room');
    const linked = (typed || invited || store.get('fr_room') || '').toUpperCase();
    ['frHead','frNote','frActions','frChips','frTag'].forEach(id => { $(id).innerHTML = ''; });
    $('frClock').style.display = 'none';
    $('frForm').style.display = 'none';
    $('frPanel').innerHTML = `
      <div class="fr-title">Join a lobby</div>
      <label class="fr-label">Your name<input id="frName" class="fr-field" maxlength="16" autocomplete="off" value="${esc(store.get('fr_name') || '')}"></label>
      <label class="fr-label">Friend's code<input id="frJoinCode" class="fr-field fr-codein" maxlength="5" autocomplete="off" autocapitalize="characters" value="${esc(linked)}"></label>
      <button type="button" class="fm-btn fm-go" data-fr="join">Join lobby</button>
      ${problem ? `<div class="fr-problem">${esc(problem)}</div>` : ''}`;
  }

  // Making a lobby: your name, whether to limit how many can join, and a normal game or one or two eras.
  let cap = E.MAX_PLAYERS, eras = [], making = false;
  function makeScreen(name, problem){
    stopLoops(); code = null; sig = ''; cap = E.MAX_PLAYERS; eras = []; making = false;
    ['frHead','frNote','frActions','frChips','frTag'].forEach(id => { $(id).innerHTML = ''; });
    $('frClock').style.display = 'none';
    $('frForm').style.display = 'none';
    $('frPanel').innerHTML = `
      <div class="fr-title">Make a lobby</div>
      <label class="fr-label">Your name<input id="frName" class="fr-field" maxlength="16" autocomplete="off" value="${esc(name || '')}"></label>
      <div class="fr-or">Limit how many can join?</div>
      <div class="fr-modes fr-yesno"><button type="button" data-fr="limit" data-on="" class="on">No</button><button type="button" data-fr="limit" data-on="1">Yes</button></div>
      <div id="frCount" class="fr-count" hidden>${Array.from({ length:E.MAX_PLAYERS - 1 }, (_, i) => `<button type="button" data-fr="count" data-n="${i + 2}">${i + 2}</button>`).join('')}</div>
      <div class="fr-or">Which questions?</div>
      <div class="fr-modes fr-yesno fr-which"><button type="button" data-fr="setera" data-on="" class="on">Normal game</button><button type="button" data-fr="setera" data-on="modern">Recent players</button><button type="button" data-fr="setera" data-on="1">Setup</button></div>
      <div id="frEras" class="fr-settings" hidden>
        <div class="fr-modes">${Object.entries(roomEra.ERAS).map(([k, [name, small]]) => `<button type="button" data-fr="era" data-era="${k}" aria-pressed="false">${name}<small>${small}</small></button>`).join('')}</div>
        <div id="frEraSay" class="fr-kind" role="status"></div>
      </div>
      <button type="button" class="fm-btn fm-go" data-fr="create">Create lobby</button>
      <div id="frProblem" class="fr-problem"${problem ? '' : ' hidden'}>${esc(problem || '')}</div>`;
  }

  function setCap(n){
    cap = n;
    $('frCount').querySelectorAll('button').forEach(b => b.classList.toggle('on', Number(b.dataset.n) === n));
  }

  function setEras(list){
    eras = list;
    $('frEras').querySelectorAll('button').forEach(b => { const on = eras.includes(b.dataset.era); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('frEraSay').textContent = !eras.length ? 'Pick one or two' : eras.length === 3 ? 'All three is a normal game' : 'Every question comes from here';
  }

  const player = id => state.players.find(p => p.id === id);
  const who = id => !local && id === me ? 'You' : esc(player(id) ? player(id).name : 'Player');
  const mine = () => player(me);
  const listKey = () => `fr_list_${code}_${state.seed}_${state.round}`;

  function canType(){
    const s = state;
    if(!s || !mine() || !mine().playing) return false;
    if(s.phase === 'turn') return s.turn === me;
    if(s.phase === 'attempt') return s.bidder === me;
    return s.phase === 'rush' && !listSent;
  }

  function loadList(){
    if(state.mode !== 'rush' || !['intro','rush','collect'].includes(state.phase) || listFor === listKey()) return;
    listFor = listKey();
    try { list = JSON.parse(store.get(listFor)) || []; } catch(e){ list = []; }
    listSent = false;
  }

  async function sendList(){
    if(listSent) return;
    listSent = true;
    if(!await send('list', { round:state.round, names:list })) listSent = false;
  }

  function tick(){
    if(!code || $('fmRoom').style.display === 'none') return;
    state = E.replay(events, now(), cat);
    const s = state;
    if(local && s.turn) me = s.turn;                      // whoever holds the phone
    if(!mine()){
      const last = events.filter(e => e.player === me).pop();
      if(last && last.type === 'join'){ tell('roomFail', 'full'); entry(`That lobby is full (${s.cap} players).`); }
      return;
    }
    if(!local) tell('room', code, me, s, events, offline);
    else if(s.phase === 'over' && !local.told){ local.told = true; tell('finish'); }
    if(s.game !== 'fup' && s.phase !== 'lobby') return tickGame(s);
    loadList();
    if(s.mode === 'rush' && s.phase === 'collect' && mine().playing) sendList();
    if(s.mode === 'rush' && s.lists[me]) listSent = true;

    const key = `${s.phase}|${s.round}|${s.turn}`;
    if(key !== seen){
      if((s.phase === 'turn' || s.phase === 'attempt') && canType() || s.phase === 'rush') playWhistle();
      if((s.phase === 'result' || s.phase === 'over') && s.result && s.result.winner === me && !seen.startsWith(s.phase)) playCrowd();
      seen = key;
      armed = 0;
      $('frInput').value = '';
      note('');
    }
    const next = JSON.stringify([s.stage, s.surprise, s.owner, s.variant, s.game, s.phase, s.mode, s.chosen, s.key, s.round, s.players, s.scores, s.turn, s.bid, s.bidder, s.named.length, Object.keys(s.lists), s.golden, s.result, list.length, listSent, offline, armed]);
    if(next !== sig){ sig = next; render(); }
    clockFace();
  }

  // ── games from window.RoomGames ──
  // the first two are the red and blue of the two-player games
  const SEATS = ['#ffb3bc','#aad6ff','#ffd84d','#cdbbff','#ffbd8a','#8ff0d0','#ffa6e0','#ffffff'];
  const ui = {
    get me(){ return me; }, get code(){ return code; }, get local(){ return !!local; }, esc, send, now:() => now(),
    you:id => !local && id === me, left:() => Math.max(0, state.deadline - now()), clear:() => { $('frInput').value = ''; },
    ready:text => `<div class="cw-question-card"><div class="cw-question-player">Get ready</div><div class="cw-question-stat">${text}</div></div>`,
    point:(id, n) => `<div class="cw-round-result${id ? '' : ' tie'}">${id ? `${ui.you(id) ? 'You got it' : `${who(id)} got it`} · ${n} ${n === 1 ? 'point' : 'points'}` : 'Nobody got it'}</div>`,
    won(){
      const w = state.result.winner, why = { left:'Everyone else left', idle:'Nobody was playing' }[state.result.reason] || '';
      return ui.ending(w ? (ui.you(w) ? 'You win the match' : `${who(w)} wins the match`) : 'Match drawn', why);
    },
    next:() => local ? '<button type="button" class="fm-btn fm-go" data-fr="g" data-a="go">Next</button>' : '',      // on one phone nobody has to wait for the clock
    who:id => who(id), note:text => note(text), wrong:() => { wrong(); $('frInput').select(); }, refresh:() => tick(), twoTaps:fn => twoTaps(fn), armed:() => armed,
    toggle:(label, options, chosen) => `<div class="fr-or">${label}</div><div class="fr-modes">${options.map(([v, text]) => `<button type="button" data-fr="variant" data-key="${v}" class="${chosen === v ? 'on' : ''}">${esc(text)}</button>`).join('')}</div>`,
    // options are [value, title], or [value, title, small line, icon html] for the game's own category cards
    picker:(label, options, chosen) => `<div class="fr-or">${label}</div><div class="fr-opts${options.some(o => o[2]) ? ' cards' : ''}">${options.map(([v, text, small, icon]) => `<button type="button" data-fr="cat" data-key="${esc(v)}" class="${small ? 'gc-btn' : ''}${(chosen || '') === v ? ' on' : ''}">${small ? `${icon ? `<span class="gc-ic">${icon}</span>` : ''}<span class="gc-tx"><b>${esc(text)}</b><small>${esc(small)}</small></span>` : esc(text)}</button>`).join('')}</div>`,
    title:(name, tag) => `<div class="eg-ne-title">${name}</div>${tag ? `<div class="cw-round-tag">${tag}</div>` : ''}`,
    seat:id => `--seat:${SEATS[Math.max(0, state.players.findIndex(p => p.id === id)) % SEATS.length]}`,
    turn:(id, mine, other) => `<div class="cw-guesser-badge fr-turnbar${id === me ? ' mine' : ''}"${local ? ` style="${ui.seat(id)}"` : ''}><span class="who">${who(id)}</span><span class="what">${id === me ? mine : other}</span></div>`,
    ending:(title, detail) => `<div class="cw-end-title">${title}</div>${detail ? `<div class="cw-end-sub">${detail}</div>` : ''}`,
    banner:(title, detail) => `<div class="fm-result"><b>${title}</b><span>${detail || ''}</span></div>`
  };

  function tickGame(s){
    const view = window.RoomGames[s.game];
    const key = `${s.game}|${s.phase}|${s.round}|${s.turn}|${s.game === 'cp' ? s.g.shown : ''}`;
    if(key !== seen){
      seen = key; armed = 0;
      $('frInput').value = '';
      note('');
      const sound = s.phase === 'over' ? (s.result.winner && (local || s.result.winner === me) ? 'crowd' : '') : mine().playing ? view.sound(s, ui) : '';
      if(sound === 'whistle') playWhistle();
      if(sound === 'crowd') playCrowd();
      if(sound === 'right') playCorrectTap();
      if(sound === 'wrong') playWrong();
    }
    const next = JSON.stringify([s.game, s.phase, s.round, s.turn, s.players, s.scores, s.g, s.result, offline, armed, view.state ? view.state(s, ui) : '']);
    if(next !== sig){ sig = next; render(); }
    clockFace();
  }

  function renderGame(){
    const s = state, view = window.RoomGames[s.game], playing = mine().playing;
    const out = playing ? view.render(s, ui) : { panel:'<div class="fm-card"><b>Match in progress</b><span>You are in from the next one.</span></div>' };
    const had = document.activeElement && document.activeElement.id;
    $('frHead').innerHTML = (out.head || '') + (view.ownScores && playing ? '' : scoreboard());
    $('frPanel').innerHTML = out.panel || '';
    if(view.mounted && playing) view.mounted($('frPanel'), s, ui);
    $('frActions').innerHTML = out.over ? againButtons() : out.actions || '';
    $('frChips').innerHTML = out.chips || '';
    const box = playing && s.phase !== 'over' && view.input(s, ui);
    $('frForm').style.display = box ? 'flex' : 'none';
    if(box){
      const field = $('frInput');
      field.placeholder = box.placeholder;
      field.inputMode = box.mode;
      $('frForm').querySelector('button').textContent = box.button;
      if(had !== 'frInput' && box.focus !== false) field.focus();
    }
  }

  function clockFace(){
    const s = state, el = $('frClock');
    const total = s.game !== 'fup' ? (s.phase === 'lobby' ? 0 : s.total) : { intro:E.MS.intro, turn:E.MS.turn, bidding:E.MS.bid, ready:E.MS.ready, attempt:E.MS.attempt, rush:E.MS.rush }[s.phase];
    el.style.display = total ? 'flex' : 'none';
    if(!total) return;
    const left = Math.max(0, s.deadline - now());
    const ring = el.querySelector('.eg-timer-fill'), low = s.phase !== 'intro';
    el.querySelector('.eg-timer-num').textContent = Math.ceil(left / 1000);
    ring.style.strokeDashoffset = 226 * (1 - Math.min(1, left / total));
    ring.classList.toggle('danger', low && left <= Math.min(5000, total / 4));
    ring.classList.toggle('warning', low && left > Math.min(5000, total / 4) && left <= Math.min(10000, total / 2));
  }

  function meta(pd, ds){
    if(pd.fee) return `${pd.fee} · ${pd.from} → ${pd.to}`;
    if(pd.value != null && ds.unit) return `${pd.value} ${ds.unit}`;
    if(pd.country && pd.years && pd.years.length) return `${pd.country} · ${pd.years.join(', ')}`;
    return pd.years && pd.years.length ? pd.years.join(', ') : '';
  }

  function chip(name, by){
    const ds = EG_DATASETS[state.key], pd = ds.players.find(p => p.name === name) || {};
    const info = meta(pd, ds);
    return `<div class="fr-chip" data-name="${esc(name)}">${pd.flag ? pd.flag + ' ' : ''}${esc(name)}${pd.clubs ? `<small>${pd.value}</small>${t10WhereHtml(pd, true)}` : info ? `<small>${esc(info)}</small>` : ''}${by ? `<em>${who(by)}</em>` : ''}</div>`;
  }

  function scoreboard(){
    const s = state, there = s.players.filter(p => p.playing);
    if(s.phase !== 'lobby' && there.length === 2){                  // two players: the same score line as pass and play
      const name = p => `<span class="cw-score-name${p.id === s.turn ? ' turn' : ''}" style="${ui.seat(p.id)}">${esc(p.name)}</span>`;
      const [a, b] = there;
      return `<div class="cw-score-strip">${name(a)}<span class="cw-score-num">${s.scores[a.id] || 0}</span><span class="cw-score-sep">–</span><span class="cw-score-num">${s.scores[b.id] || 0}</span>${name(b)}</div>`;
    }
    return `<div class="fr-scores">${s.players.filter(p => !p.gone || s.phase !== 'lobby').map(p => `
      <div class="fr-score${p.id === s.turn ? ' turn' : ''}${p.out || p.gone ? ' out' : ''}">
        <span style="${ui.seat(p.id)}">${esc(p.name)}${p.id === me ? ' <u>you</u>' : ''}</span>
        <b>${p.playing ? (s.scores[p.id] || 0) : '–'}</b>
      </div>`).join('')}</div>`;
  }

  function lists(){
    const s = state;
    return E.active(s).map(p => {
      const got = s.lists[p.id] || [];
      return `<div class="fr-group"><div class="fr-group-name">${who(p.id)} · ${got.length}</div>${got.map(n => chip(n)).join('')}</div>`;
    }).join('');
  }

  function banner(){
    const s = state, r = s.result, w = r.winner;
    const title = s.phase === 'over'
      ? (w ? (w === me ? 'YOU WIN THE MATCH' : `${who(w)} WINS THE MATCH`) : 'MATCH DRAWN')
      : (w ? (w === me ? 'YOUR GOAL' : `GOAL ${who(w)}`) : 'DRAW');
    let detail = '';
    if(r.reason === 'left') detail = E.active(s).length < 2 ? 'Everyone else left' : `${who(s.bidder)} left`;
    else if(s.mode === 'raise' && s.bidder) detail = `${who(s.bidder)} ${r.reason === 'target' ? 'named' : r.reason === 'time' ? 'ran out of time at' : 'stopped at'} ${s.named.length} of ${s.bid}`;
    else if(s.mode === 'rush') detail = w ? 'Most names' : 'No goal';
    else if(s.mode === 'lms') detail = { standing:'Last one standing', 'golden-goal':'Golden goal', golden:'Nobody scored the golden goal', all:'Every answer named' }[r.reason] || '';
    return `<div class="fm-result"><b>${title}</b><span>${detail}</span></div>`;
  }

  const gameList = () => [['fup', { name:'Football Under Pressure', blurb:'Name them before the clock runs out.' }], ...Object.entries(window.RoomGames || {})];

  // The lobby shows the game's own cards: same picture and title as the Multiplayer page.
  const CARDS = { nr:'nr', hol:'hol', fup:'eg', sxi:'sxi', auc:'auc', cw:'cw', mb:'mb', gtb:'gtb', cp:'cp', jm:'jm', t10:'top10', sn:'sn' };
  function cardInner(key){
    if(key === 'random') return '<img class="game-pick-bg" src="cards/random.jpg" alt=""><div class="game-pick-content"><div class="game-pick-badge">Random</div></div>';
    const src = document.querySelector(`#gameMaster .game-pick-card[data-game="${CARDS[key]}"]`).cloneNode(true);
    // the info button and the hidden stat line and Play button go: a button cannot hold another button
    src.querySelectorAll('.game-info-btn, .game-pick-stat, .game-pick-btn').forEach(x => x.remove());
    // the drawn shirts need their own colour ids: ids of a card on a hidden page do not work here
    return src.innerHTML.replace(/(\bid="|url\(&quot;#|url\(#|href="#)/g, '$1fr-');
  }
  const cardName = key => key === 'random' ? 'Random game' : gameList().find(([k]) => k === key)[1].name;
  const cardButton = key => { const why = key === 'random' ? '' : closed(key); return `<button type="button" class="game-pick-card${key === 'random' ? ' fr-random' : ''}${why ? ' fr-off' : ''}" data-fr="game" data-pick="${key}" aria-label="${cardName(key)}"${why ? ' disabled' : ''}>${cardInner(key)}${why ? `<span class="fr-why">${why}</span>` : ''}</button>`; };
  // why a game cannot be played with these people or these eras ('' when it can)
  function closed(key){
    const s = state, view = window.RoomGames[key] || {};
    if(view.max && s.players.filter(p => !p.gone).length > view.max) return `Up to ${view.max} players`;
    return view.enough && !view.enough(s) ? 'Not in this era' : '';
  }

  // Random is the obvious choice; the categories open underneath. Anyone can look, only the host picks.
  let catsOpen = false, catsFor = '';
  function setupOf(s){
    if(s.surprise) return { note:'The game and category are drawn at the start.' };
    if(s.game !== 'fup') return window.RoomGames[s.game].options(s, ui);
    return {
      rules:`<div class="fr-modes">${Object.keys(MODES).map(m => `<button type="button" data-fr="mode" data-mode="${m}" class="${s.mode === m ? 'on' : ''}">${MODES[m]}</button>`).join('')}</div>`,
      label:s.mode === 'lms' ? 'Category' : 'First category', options:[['', 'Random'], ...playable().map(k => [k, EG_DATASETS[k].title])]
    };
  }

  // Everyone sees the same screen; only the host's taps do anything.
  function lobby(){
    const s = state, there = s.players.filter(p => !p.gone), host = isHost();
    const players = `<div class="fr-people">${there.map(p => `<span>${esc(p.name)}${p.id === E.hostOf(s).id ? '<u>host</u>' : ''}${p.id === me ? '<u>you</u>' : ''}</span>`).join('')}</div>${s.era ? `<div class="fr-kind"><span>Questions:</span> <span>${s.era === 'modern' ? 'Recent players' : roomEra.label(s.era)}</span></div>` : ''}`;
    if(s.stage === 'gather') return `
      <div class="fr-bigcode"><small>Lobby code</small><b>${code}</b></div>
      <button type="button" class="fm-btn" data-fr="copy">Copy invite link</button>
      ${players}
      ${s.cap < E.MAX_PLAYERS ? `<div class="fr-kind">${there.length} of ${s.cap} players</div>` : ''}
      ${there.length < 2 ? '<div class="fr-turn">Waiting for friends to join</div>'
        : host ? '<button type="button" class="fm-btn fm-go" data-fr="ready">Everyone in? Choose a game</button>'
        : `<div class="fr-turn">Waiting for ${hostName()} to start</div>`}`;
    if(s.stage === 'games') return `
      ${players}
      <div class="fr-title">${host ? 'Choose a game' : `${hostName()} is choosing a game`}</div>
      <div class="game-pick-grid fr-games">${cardButton('random')}${Object.keys(CARDS).map(cardButton).join('')}</div>`;
    const chosen = s.surprise ? 'random' : s.game;
    if(catsFor !== chosen){ catsFor = chosen; catsOpen = false; }
    const view = setupOf(s), list = view.options || [], why = s.surprise ? '' : closed(s.game);
    const found = list.find(o => o[0] && o[0] === s.chosen), picked = view.picked || (found && (found[4] || found[1])) || '';
    return `
      ${players}
      <div class="game-pick-card fr-chosen" role="img" aria-label="${cardName(chosen)}">${cardInner(chosen)}</div>
      ${view.rules ? `<div class="fr-setup">${view.rules}</div>` : ''}
      <div class="fr-pick"><b>${picked ? esc(picked) : 'Random'}</b><small>${esc(view.note || (picked ? view.label : 'Any category'))}</small></div>
      ${host ? `<button type="button" class="fm-btn fm-go" data-fr="start"${there.length < 2 || why ? ' disabled' : ''}>${there.length < 2 ? 'Waiting for a second player' : why || `Start with ${there.length} players`}</button>` : `<div class="fr-turn">${hostName()} is setting it up</div>`}
      ${list.length ? `<button type="button" class="fm-btn" data-fr="cats">${catsOpen ? 'Hide categories' : 'See categories'}</button>` : ''}
      ${catsOpen && list.length ? `<div class="fr-setup">${ui.picker(view.label, list, s.chosen)}</div>` : ''}
      ${host && picked ? '<button type="button" class="fm-btn" data-fr="cat" data-key="">Back to random</button>' : ''}
      ${host ? '<button type="button" class="fm-btn" data-fr="lobby">Back to games</button>' : ''}`;
  }

  async function startData(){
    const s = state;
    let game = s.game, mode = s.mode;
    if(s.surprise){
      const any = list => list[Math.floor(Math.random() * list.length)];
      game = any(gameList().map(([key]) => key).filter(key => !closed(key)));
      mode = any(Object.keys(MODES));
    }
    const data = game !== 'fup' ? await window.RoomGames[game].startData(s.surprise ? { ...s, chosen:null, variant:null } : s)
      : { keys:playable(), seed:crypto.getRandomValues(new Uint32Array(1))[0] };
    return s.surprise ? { ...data, game, mode } : data;
  }

  const isHost = () => { const h = E.hostOf(state); return !!h && h.id === me; };
  const hostName = () => { const h = E.hostOf(state); return h ? esc(h.name) : 'the host'; };
  const againButtons = () => local
    ? '<button type="button" class="fm-btn fm-go" data-fr="start">Play again</button><button type="button" class="fm-btn" data-fr="setpass">Change category or names</button>'
    : isHost()
    ? '<button type="button" class="fm-btn fm-go" data-fr="start">Play again</button><button type="button" class="fm-btn" data-fr="lobby">Pick another game</button>'
    : `<div class="fm-note">Waiting for ${hostName()}</div>`;

  function render(){
    const s = state, type = canType();
    $('frTag').innerHTML = local ? '' : `${offline ? '<em>Reconnecting…</em> ' : ''}Code <b>${code}</b>`;
    $('fmRoom').dataset.playing = s.phase === 'lobby' ? '' : s.game;
    $('fmRoom').dataset.stage = s.phase === 'lobby' ? s.stage : '';
    $('fmRoom').dataset.phase = s.phase;
    $('fmRoom').classList.toggle('onephone', !!local);
    $('fmRoom').classList.toggle('closest', s.phase !== 'lobby' && ['cw','mb','sn'].includes(s.game));
    document.body.classList.toggle('nr-page', s.phase !== 'lobby' && s.game === 'nr');
    ['auc','jm','t10'].forEach(k => $('fmRoom').classList.toggle('look-' + k, s.phase !== 'lobby' && s.game === k));
    $('frChips').classList.toggle('t10-list', s.phase !== 'lobby' && s.game === 't10');
    $('frChips').classList.toggle('names', s.phase !== 'lobby' && s.game === 'fup');                   // on phones a long list of names scrolls inside itself (fit.js)
    if(s.phase !== 'lobby' && s.game !== 'fup') return renderGame();
    const playing = mine().playing && s.phase !== 'lobby';
    const title = s.phase === 'lobby' ? '' : `<div class="eg-ne-title">Football Under Pressure</div><div class="fr-kind">${MODES[s.mode]}${s.mode === 'lms' ? '' : ` · round ${s.round} · first to ${E.TARGET}`}</div><div class="fr-title">${esc(EG_DATASETS[s.key].title)}</div>`;
    $('frHead').innerHTML = title + (s.phase === 'lobby' ? '' : scoreboard());

    let panel = '', actions = '', chips = '';
    if(s.phase === 'lobby') panel = lobby();
    else if(!playing) panel = '<div class="fm-card"><b>Match in progress</b><span>You are in from the next one.</span></div>';
    else if(s.phase === 'intro') panel = `<div class="fm-card"><b>Get ready</b><span>${s.mode === 'rush' ? 'Everyone names at once. Your list stays secret.' : s.turn === me ? 'You go first.' : `${who(s.turn)} goes first.`}</span></div>`;
    else if(s.phase === 'turn'){
      panel = `<div class="fr-turn${type ? ' you' : ''}">${s.golden ? 'Golden goal · ' : ''}${type ? 'Your turn' : `${who(s.turn)} is answering`}</div>`;
      if(type) actions = `<button type="button" class="fm-btn fm-call" data-fr="giveup">${armed ? 'Tap again to give up' : 'Give up'}</button>`;
    } else if(s.phase === 'bidding'){
      const spot = `${s.round}|${s.bid}|${s.turn}`;
      if(spot !== pickFor){ pickFor = spot; pick = s.bid ? Math.min(s.bid + 1, cat.cap(s.key)) : Math.min(5, cat.cap(s.key)); }
      panel = `<div class="fm-bid">${s.bid ? `<span>${who(s.bidder)} ${s.bidder === me ? 'say' : 'says'}</span><b>${s.bid}</b>` : '<span>How many can you name?</span>'}</div>
        <div class="fr-turn${s.turn === me ? ' you' : ''}">${s.turn === me ? 'Your call' : `${who(s.turn)} is deciding`}</div>`;
      if(s.turn === me){
        if(s.bid < cat.cap(s.key)) actions = `<div class="fm-step"><button type="button" data-fr="step" data-by="-1">−</button><output id="frPick">${pick}</output><button type="button" data-fr="step" data-by="1">+</button><button type="button" data-fr="step" data-by="5">+5</button></div>
          <button type="button" class="fm-btn fm-go" data-fr="bid" id="frBid">${s.bid ? 'Raise to' : 'Bid'} ${pick}</button>`;
        if(s.bid) actions += '<button type="button" class="fm-btn fm-call" data-fr="call">Call bluff</button>';
        actions += `<div class="fm-note">${cat.cap(s.key)} possible answers</div>`;
      }
    } else if(s.phase === 'ready'){
      panel = `<div class="fm-card"><b>${who(s.caller)} ${s.caller === me ? 'call' : 'calls'} the bluff</b><span>${s.bidder === me ? 'Name' : `${who(s.bidder)} must name`} <em>${s.bid}</em> in 30 seconds.</span></div>`;
      if(s.bidder === me) actions = '<button type="button" class="fm-btn fm-go" data-fr="go">Start 30 seconds</button>';
    } else if(s.phase === 'attempt'){
      panel = `<div class="fm-count"><b>${s.named.length}</b> of ${s.bid}</div>`;
      if(type) actions = `<button type="button" class="fm-btn fm-call" data-fr="giveup">${armed ? 'Tap again to give up' : 'Give up'}</button>`;
    } else if(s.phase === 'rush'){
      panel = listSent ? `<div class="fm-card"><b>${list.length} named</b><span>Waiting for the others.</span></div>` : `<div class="fm-count"><b>${list.length}</b> named</div>`;
      if(type) actions = `<button type="button" class="fm-btn" data-fr="done">${armed ? 'Tap again to finish' : 'Done early'}</button>`;
    } else if(s.phase === 'collect') panel = '<div class="fm-card"><b>Time</b><span>Collecting the lists…</span></div>';
    else {
      panel = banner();
      if(s.phase === 'result') actions = '<div class="fm-note">Next category in a moment</div>';
      else actions = againButtons();
    }

    if(playing && s.mode === 'rush'){
      if(s.phase === 'rush' || s.phase === 'collect') chips = [...list].reverse().map(n => chip(n)).join('');
      else if(s.result) chips = lists();
    } else if(s.phase !== 'lobby') chips = [...s.named].reverse().map(n => chip(n.name, n.by)).join('');   // newest first, right under the box

    const had = document.activeElement && document.activeElement.id;
    $('frPanel').innerHTML = panel;
    $('frActions').innerHTML = actions;
    if(s.phase === 'lobby' && !isHost()) $('frPanel').querySelectorAll('.fr-games button, .fr-setup button').forEach(x => { x.disabled = true; });
    $('frChips').innerHTML = chips;
    // In the turn games the box stays up for everyone, so a phone keyboard stays open between turns.
    const box = playing && (['turn','intro','rush'].includes(s.phase) || (s.phase === 'attempt' && s.bidder === me)) && !(s.mode === 'rush' && listSent) && !(s.mode === 'raise' && s.phase === 'intro');
    $('frForm').style.display = box ? 'flex' : 'none';
    $('frInput').placeholder = type ? 'Type your answer…' : s.phase === 'intro' ? 'Tap here to be ready' : 'Wait for your turn';
    $('frInput').inputMode = 'text';
    $('frForm').querySelector('button').textContent = 'Submit';
    if(type && had !== 'frInput') $('frInput').focus();
  }

  let noteTimer = null;
  function note(text){
    const el = $('frNote');
    if(!el) return;
    el.textContent = text;
    clearTimeout(noteTimer);
    if(text) noteTimer = setTimeout(() => { el.textContent = ''; }, 2600);
  }

  function wrong(){
    playWrong();
    const form = $('frForm');
    form.classList.add('wrong');
    setTimeout(() => form.classList.remove('wrong'), 400);
  }

  const pending = new Set();
  function answer(pressed){
    if(state && state.game !== 'fup' && state.phase !== 'lobby'){
      const view = window.RoomGames[state.game], value = $('frInput').value.trim();
      if(!value || !view.input(state, ui)) return;
      if(pressed) view.submit(value, state, ui);
      else if(view.typed) view.typed(value, state, ui);
      return;
    }
    if(!canType()) return;
    const box = $('frInput'), value = box.value.trim();
    if(!value) return;
    const ds = EG_DATASETS[state.key];
    const taken = state.mode === 'rush' ? list : state.named.map(n => n.name);
    if(state.key === 'wc_stadiums' && egStadiumNormalize(value) === 'olympiastadion'){ if(pressed) note('Which one: Olympiastadion Berlin or Munich?'); return; }
    egDataset = ds; ds._key = state.key; egNamed = taken.map(n => ({ canonical:n }));
    const found = egFindPlayer(value, pressed);
    if(!found){
      const trap = egFindTrap(value);
      if(trap){ note(trap.note.replace(/<[^>]*>/g, '')); wrong(); box.value = ''; }
      else if(pressed) wrong();
      return;
    }
    if(taken.includes(found.name) || pending.has(found.name)){
      if(pressed){ wrong(); box.value = ''; note(found.name + ' is already named'); }
      return;
    }
    box.value = '';
    playCrowd();
    if(state.mode === 'rush'){
      list.push(found.name);
      store.set(listFor, JSON.stringify(list));
      if(list.length >= cat.cap(state.key)) sendList();
      tick();
    } else {
      pending.add(found.name);
      send('answer', { name:found.name }).then(() => pending.delete(found.name));
    }
  }

  function twoTaps(fn){
    if(armed){ armed = 0; fn(); return; }
    armed = 1;
    const mark = seen;
    setTimeout(() => { if(seen === mark){ armed = 0; tick(); } }, 3000);
    tick();
  }

  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-fr]');
    if(!b) return;
    const act = b.dataset.fr;
    if(act === 'open') make(showElGrandeMenu);
    else if(act === 'create') create();
    else if(act === 'limit'){
      const on = !!b.dataset.on;
      b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      $('frCount').hidden = !on;
      setCap(on ? Math.min(cap, 4) : E.MAX_PLAYERS);
    }
    else if(act === 'count') setCap(Number(b.dataset.n));
    else if(act === 'setera'){
      b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      $('frEras').hidden = b.dataset.on !== '1';
      setEras(b.dataset.on === 'modern' ? ['modern'] : []);          // one tap for today's football only
    }
    else if(act === 'era'){ const k = b.dataset.era; setEras(eras.includes(k) ? eras.filter(x => x !== k) : [...eras, k]); }
    else if(act === 'join'){
      const c = $('frJoinCode').value.trim().toUpperCase();
      if(c.length === 5) enter(c, $('frName').value.trim() || 'Player'); else { tell('roomFail', 'short'); entry('The code has five characters.'); }
    }
    else if(act === 'copy'){
      const link = `${location.origin}${location.pathname}?room=${code}`;
      (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => note('Link copied'), () => note(link));
    }
    else if(act === 'mode') send('setup', { mode:b.dataset.mode });
    else if(act === 'cats'){ catsOpen = !catsOpen; render(); }
    else if(act === 'cat'){
      if(pass && !code){ pass.chosen = b.dataset.key || null; keepNames(); startPass(); return; }
      if(!isHost()) return;                             // friends can look through the list, the host picks
      // Top 10 and Starting XI go two levels down: stay open on the way in and out, close once something is picked
      const deep = state.game !== 'fup' && window.RoomGames[state.game].deep, key = b.dataset.key;
      catsOpen = !!deep && !!b.closest('.fr-opts') && (key ? !state.chosen : !!state.chosen);
      if(!catsOpen) window.scrollTo(0, 0);
      if((state.chosen || '') === key) render(); else send('setup', { key });
    }
    else if(act === 'variant'){
      if(pass && !code){ pass.variant = b.dataset.key; keepNames(); passScreen(true); return; }
      send('setup', { variant:b.dataset.key });
    }
    else if(act === 'moreppl' || act === 'lessppl'){
      keepNames();
      if(act === 'moreppl') pass.names.push(store.get('fr_pass' + (pass.names.length + 1)) || ''); else pass.names.pop();
      passScreen();
    }
    else if(act === 'ready') send('setup', { ready:true });
    else if(act === 'game') send('setup', { game:b.dataset.pick });
    else if(act === 'start'){ if(local) startPass(); else startData().then(d => send('start', d), () => note('No connection. Try again.')); }
    else if(act === 'passgo'){ pass.chosen = null; keepNames(); startPass(); }
    else if(act === 'passcats'){ $('frPassList').hidden = !$('frPassList').hidden; b.classList.toggle('on', !$('frPassList').hidden); }
    else if(act === 'setpass') passScreen();
    else if(act === 'lobby') send('setup', { stage:'games' });
    else if(act === 'step'){
      pick = Math.max(state.bid + 1, Math.min(cat.cap(state.key), pick + Number(b.dataset.by)));
      $('frPick').textContent = pick;
      $('frBid').textContent = `${state.bid ? 'Raise to' : 'Bid'} ${pick}`;
    }
    else if(act === 'bid') send('bid', { n:pick });
    else if(act === 'call') send('call');
    else if(act === 'go'){ send('go'); $('frForm').style.display = 'flex'; $('frInput').focus(); }
    else if(act === 'giveup') twoTaps(() => send('giveup'));
    else if(act === 'done') twoTaps(sendList);
    else if(act === 'g') window.RoomGames[state.game].action(b.dataset.a, state, ui);
  });

  // Every "Make a lobby" button.
  function make(back){
    open(back || showLanding);
    const name = (store.get('fr_name') || '').trim();
    makeScreen(name);
    if(!name) $('frName').focus();
  }

  // ── one phone, two players (up to view.max where a game takes more) ──
  let pass = null;                                      // what was last set up: { key, names, chosen, variant }
  function openPass(key, back){
    pass = { key, names:[store.get('fr_pass1') || '', store.get('fr_pass2') || ''], chosen:null, variant:null };
    open(back);
    passScreen();
  }
  const passState = () => ({ era:'', chosen:pass.chosen, variant:pass.variant, players:[] });
  function passScreen(choosing){
    stopLoops(); code = null; sig = ''; state = null;
    ['frHead','frNote','frActions','frChips','frTag'].forEach(id => { $(id).innerHTML = ''; });
    $('fmRoom').dataset.playing = $('fmRoom').dataset.stage = $('fmRoom').dataset.phase = '';
    $('fmRoom').classList.remove('closest'); document.body.classList.remove('nr-page');
    $('frClock').style.display = $('frForm').style.display = 'none';
    const view = window.RoomGames[pass.key], set = view.options(passState(), ui), list = (set.options || []).filter(o => o[0]), n = pass.names.length;
    if(view.load && !list.length) view.load().then(() => { if(pass && !code && $('frPass1')){ keepNames(); passScreen(); } }, () => note('No connection. Try again.'));
    $('frHead').innerHTML = ui.title(esc(view.name));
    $('frPanel').innerHTML = `
      <div class="fr-names">${pass.names.map((name, i) => `<input id="frPass${i + 1}" class="eg-ne-input p${i + 1}" maxlength="16" autocomplete="off" placeholder="Player ${i + 1}" aria-label="Player ${i + 1}" value="${esc(name)}">`).join('')}</div>
      ${view.max > 2 ? `<div class="fr-more">${n < view.max ? '<button type="button" class="fm-btn" data-fr="moreppl">Add a player</button>' : ''}${n > 2 ? '<button type="button" class="fm-btn" data-fr="lessppl">Remove a player</button>' : ''}</div>` : ''}
      <div class="go-menu"><button type="button" class="go-btn" data-fr="passgo"><b>Start game</b><small>${list.length ? 'Random' : 'Pass the phone'}</small></button>
      ${list.length ? '<button type="button" class="go-choose" data-fr="passcats">Choose</button>' : ''}</div>
      <div id="frPassList" class="fr-setup"${choosing ? '' : ' hidden'}>${set.rules || ''}${list.length ? ui.picker(set.label, list, 'none') : ''}</div>`;
  }
  function keepNames(){
    pass.names = pass.names.map((_, i) => $('frPass' + (i + 1)).value.trim());
    pass.names.forEach((n, i) => store.set('fr_pass' + (i + 1), n));
  }
  async function startPass(){
    let data;
    try { data = await window.RoomGames[pass.key].startData(passState()); } catch(e){ note('No connection. Try again.'); return; }
    if($('fmRoom').style.display === 'none') return;         // went back while the questions were loading
    stopLoops();
    local = { told:false }; code = 'pass'; me = 'p1'; offset = 0; offline = false; sig = ''; seen = '';
    const t = Date.now(), add = (player, type, data) => events.push({ player, type, data, t });
    events = [];
    pass.names.forEach((n, i) => add('p' + (i + 1), 'join', { name:n || 'Player ' + (i + 1) }));
    add('p1', 'setup', { game:pass.key });
    add('p1', 'start', { ...data, turns:true });
    tell('start', pass.key, '2p', { count:() => state ? state.round : 0 });
    ticker = setInterval(tick, 200);
    tick();
    window.scrollTo(0, 0);
  }

  // From the code box on the front page: someone who has played before goes straight in.
  function quickJoin(value){
    const typed = String(value || '').trim().toUpperCase();
    open(showLanding);
    const name = (store.get('fr_name') || '').trim();
    if(typed.length !== 5){ if(typed) tell('roomFail', 'short'); entry(typed ? 'The code has five characters.' : '', typed); return; }
    if(name){ enter(typed, name); return; }
    entry('Type your name, then tap Join lobby.', typed);
    $('frName').focus();
  }

  window.fupRoom = { available, open, hide, quickJoin, make, pass:openPass };
  if(available()) document.querySelectorAll('.join-code').forEach(b => b.classList.add('on'));

  // An invite link opens straight on the join screen.
  if(new URLSearchParams(location.search).get('room') && available()) setTimeout(open, 0);
})();
