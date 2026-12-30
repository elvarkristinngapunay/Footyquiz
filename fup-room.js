// Under Pressure with a code: join screen, lobby and game. Rules live in fup-room-engine.js.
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
  const playable = () => EG_GROUPS.flatMap(g => g.quizzes).filter(q => q.key && !q.soon && cat.cap(q.key)).map(q => q.key);

  let code = null, me = null, events = [], offset = 0, offline = false, session = 0;
  let stopListening = null, ticker = null, sig = '', state = null, pick = 1, pickFor = '', armed = 0, seen = '', listFor = '', list = [], listSent = false;
  let goBack = null;

  const now = () => Date.now() + offset;

  async function send(type, data){
    if(!code) return null;
    try { return await net.send(code, type, data); }
    catch(e){ note('No connection. Try again.'); return null; }
  }

  async function enter(roomCode, name){
    stopLoops();
    code = roomCode; events = []; sig = ''; state = null; seen = ''; listFor = ''; me = null; offline = false;
    store.set('fr_name', name);
    const run = session;
    let joined;
    try { joined = await net.send(code, 'join', { name }); }
    catch(e){ code = null; entry('No game with that code, or no connection.', roomCode); return; }
    if(run !== session) return;
    me = joined.player;
    store.set('fr_room', code);
    stopListening = net.listen(code,
      all => { if(run === session){ events = all; tick(); } },
      status => { if(run === session){ offline = status.offline; if(typeof status.offset === 'number') offset = status.offset; } });
    ticker = setInterval(tick, 200);
  }

  async function create(){
    const name = $('frName').value.trim() || 'Player';
    try { await enter(await net.create(), name); }
    catch(e){ entry('Could not create a game. Check your connection.'); }
  }

  function stopLoops(){
    session++;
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
      <div id="frClock"><b></b><span><i></i></span></div>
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
    $('fmRoom').style.display = 'flex';
    setBackBtn('← Back', goBack);
    entry();
    window.scrollTo(0, 0);
  }

  function hide(){
    if(code) send('leave');
    stopLoops();
    code = null;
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
      <div class="fr-title">Play with a code</div>
      <label class="fr-label">Your name<input id="frName" class="fr-field" maxlength="16" autocomplete="off" value="${esc(store.get('fr_name') || '')}"></label>
      <label class="fr-label">Friend's code<input id="frJoinCode" class="fr-field fr-codein" maxlength="5" autocomplete="off" autocapitalize="characters" value="${esc(linked)}"></label>
      <button type="button" class="fm-btn fm-go" data-fr="join">Join game</button>
      <div class="fr-or">or start your own</div>
      <button type="button" class="fm-btn" data-fr="create">Create game</button>
      ${problem ? `<div class="fr-problem">${esc(problem)}</div>` : ''}`;
  }

  const player = id => state.players.find(p => p.id === id);
  const who = id => id === me ? 'You' : esc(player(id) ? player(id).name : 'Player');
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
    if(!mine()){
      const last = events.filter(e => e.player === me).pop();
      if(last && last.type === 'join') entry(`That game is full (${E.MAX_PLAYERS} players).`);
      return;
    }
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
    const next = JSON.stringify([s.phase, s.mode, s.chosen, s.key, s.round, s.players, s.scores, s.turn, s.bid, s.bidder, s.named.length, Object.keys(s.lists), s.golden, s.result, list.length, listSent, offline, armed]);
    if(next !== sig){ sig = next; render(); }
    clockFace();
  }

  function clockFace(){
    const s = state, el = $('frClock');
    const total = { intro:E.MS.intro, turn:E.MS.turn, bidding:E.MS.bid, ready:E.MS.ready, attempt:E.MS.attempt, rush:E.MS.rush }[s.phase];
    el.style.display = total ? 'flex' : 'none';
    if(!total) return;
    const left = Math.max(0, s.deadline - now());
    el.querySelector('b').textContent = Math.ceil(left / 1000);
    el.querySelector('i').style.width = Math.min(100, left / total * 100) + '%';
    el.classList.toggle('low', left <= 10000 && s.phase !== 'intro');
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
    return `<div class="fr-chip" data-name="${esc(name)}">${pd.flag ? pd.flag + ' ' : ''}${esc(name)}${info ? `<small>${esc(info)}</small>` : ''}${by ? `<em>${who(by)}</em>` : ''}</div>`;
  }

  function scoreboard(){
    const s = state;
    return `<div class="fr-scores">${s.players.filter(p => !p.gone || s.phase !== 'lobby').map(p => `
      <div class="fr-score${p.id === s.turn ? ' turn' : ''}${p.out || p.gone ? ' out' : ''}">
        <span>${esc(p.name)}${p.id === me ? ' <u>you</u>' : ''}</span>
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

  function lobby(){
    const s = state, there = s.players.filter(p => !p.gone).length;
    return `
      <div class="fr-bigcode"><small>Game code</small><b>${code}</b></div>
      <button type="button" class="fm-btn" data-fr="copy">Copy invite link</button>
      <div class="fr-modes">${Object.keys(MODES).map(m => `<button type="button" data-fr="mode" data-mode="${m}" class="${s.mode === m ? 'on' : ''}">${MODES[m]}</button>`).join('')}</div>
      <label class="fr-label">${s.mode === 'lms' ? 'Category' : 'First category'}
        <select id="frCat" class="fr-field"><option value="">Surprise us</option>${playable().map(k => `<option value="${k}"${s.chosen === k ? ' selected' : ''}>${esc(EG_DATASETS[k].title)}</option>`).join('')}</select>
      </label>
      <button type="button" class="fm-btn fm-go" data-fr="start"${there < 2 ? ' disabled' : ''}>${there < 2 ? 'Waiting for a second player' : `Start with ${there} players`}</button>`;
  }

  function render(){
    const s = state, type = canType();
    $('frTag').innerHTML = `${offline ? '<em>Reconnecting…</em> ' : ''}Code <b>${code}</b>`;
    const playing = mine().playing && s.phase !== 'lobby';
    const title = s.phase === 'lobby' ? '' : `<div class="fr-kind">${MODES[s.mode]}${s.mode === 'lms' ? '' : ` · round ${s.round} · first to ${E.TARGET}`}</div><div class="fr-title">${esc(EG_DATASETS[s.key].title)}</div>`;
    $('frHead').innerHTML = title + scoreboard();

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
      else actions = '<button type="button" class="fm-btn fm-go" data-fr="start">Rematch</button><button type="button" class="fm-btn" data-fr="lobby">Change mode or category</button>';
    }

    if(playing && s.mode === 'rush'){
      if(s.phase === 'rush' || s.phase === 'collect') chips = list.map(n => chip(n)).join('');
      else if(s.result) chips = lists();
    } else if(s.phase !== 'lobby') chips = s.named.map(n => chip(n.name, n.by)).join('');

    const had = document.activeElement && document.activeElement.id;
    $('frPanel').innerHTML = panel;
    $('frActions').innerHTML = actions;
    $('frChips').innerHTML = chips;
    // In the turn games the box stays up for everyone, so a phone keyboard stays open between turns.
    const box = playing && (['turn','intro','rush'].includes(s.phase) || (s.phase === 'attempt' && s.bidder === me)) && !(s.mode === 'rush' && listSent) && !(s.mode === 'raise' && s.phase === 'intro');
    $('frForm').style.display = box ? 'flex' : 'none';
    $('frInput').placeholder = type ? 'Type your answer…' : s.phase === 'intro' ? 'Tap here to be ready' : 'Wait for your turn';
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
    if(!canType()) return;
    const box = $('frInput'), value = box.value.trim();
    if(!value) return;
    const ds = EG_DATASETS[state.key];
    const taken = state.mode === 'rush' ? list : state.named.map(n => n.name);
    if(state.key === 'stadiums' && egStadiumNormalize(value) === 'olympiastadion'){ if(pressed) note('Which one: Olympiastadion Berlin or Munich?'); return; }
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
    if(act === 'open') open(showElGrandeMenu);
    else if(act === 'create') create();
    else if(act === 'join'){
      const c = $('frJoinCode').value.trim().toUpperCase();
      if(c.length === 5) enter(c, $('frName').value.trim() || 'Player'); else entry('The code has five characters.');
    }
    else if(act === 'copy'){
      const link = `${location.origin}${location.pathname}?room=${code}`;
      (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => note('Link copied'), () => note(link));
    }
    else if(act === 'mode') send('setup', { mode:b.dataset.mode });
    else if(act === 'start') send('start', { keys:playable(), seed:crypto.getRandomValues(new Uint32Array(1))[0] });
    else if(act === 'lobby') send('setup', {});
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
  });
  document.addEventListener('change', ev => { if(ev.target.id === 'frCat') send('setup', { key:ev.target.value }); });

  // From the code box on the front page: someone who has played before goes straight in.
  function quickJoin(value){
    const typed = String(value || '').trim().toUpperCase();
    open(showLanding);
    const name = (store.get('fr_name') || '').trim();
    if(typed.length !== 5){ entry(typed ? 'The code has five characters.' : '', typed); return; }
    if(name){ enter(typed, name); return; }
    entry('Type your name, then tap Join game.', typed);
    $('frName').focus();
  }

  window.fupRoom = { available, open, hide, quickJoin };
  if(available()) document.querySelectorAll('.join-code').forEach(b => b.classList.add('on'));

  // An invite link opens straight on the join screen.
  if(new URLSearchParams(location.search).get('room') && available()) setTimeout(open, 0);
})();
