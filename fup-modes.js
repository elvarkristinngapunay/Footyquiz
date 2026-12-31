// Raise or Call and Goal Rush for Football Under Pressure. Last Man Standing stays in index.html,
// which also owns the name matcher, answer cards, sounds and game screen that are reused here.
(function(){
  const E = window.FUPEngine;
  const MODES = {
    lms:   { name:'Last Man Standing', desc:'30 seconds a turn. Name one and pass it on. Last one standing wins.' },
    raise: { name:'Raise or Call',     desc:'Bid how many you can name. Raise it or call the bluff. First to 5 goals.' },
    rush:  { name:'Goal Rush',         desc:'Same category, 60 seconds each, lists kept secret. Most names scores. First to 5 goals.' }
  };
  const RAISE_PAUSE = 4000, RUSH_PAUSE = 5000;
  let mode = null, match = null, used = [], firstKey = null, nextKey = null;
  let clock = null, advance = null, armTimer = null, pick = 1, showLists = false;

  const $ = id => document.getElementById(id);
  const game = () => $('elGrandeGame');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const name = p => esc(egPlayerNames[p]);
  const duel = () => mode === 'raise' || mode === 'rush';
  const keys = () => EG_GROUPS.flatMap(g => g.quizzes).filter(q => q.key && !q.soon && EG_DATASETS[q.key] && EG_DATASETS[q.key].players.length).map(q => q.key);
  const capOf = k => new Set(EG_DATASETS[k].players.map(p => p.name)).size;
  const actor = () => mode === 'raise' ? match.bidder : match.turn;
  const list = p => mode === 'raise' ? match.named : match.lists[p];
  const deadline = () => mode === 'raise' ? match.deadline : match.deadlines[match.turn];
  const live = () => !!match && (mode === 'raise' ? match.phase === 'attempt' : match.phase === 'playing' && !!match.deadlines[match.turn] && !match.done[match.turn]);

  // ── mode menu ──
  function open(){ mode = gamePreset.eg === 1 ? 'lms' : null; }
  function menuSync(){
    const picking = mode === null;
    $('fmModes').style.display = picking ? '' : 'none';
    $('egGroupList').style.display = picking ? 'none' : '';
    const bar = $('fmModeBar');
    bar.style.display = picking || gamePreset.eg === 1 ? 'none' : '';
    if(mode) bar.innerHTML = `<span>${MODES[mode].name}</span><button type="button" data-fm="modes">Change mode</button>`;
    const withCode = window.fupRoom && fupRoom.available()
      ? '<button type="button" class="fm-mode-card fm-code-card" data-fr="open"><b>Make a lobby</b><small>Everyone on their own phone, 2 to 8 players. No account needed.</small></button>' : '';
    $('fmModes').innerHTML = withCode + Object.keys(MODES).map(m => `<button type="button" class="fm-mode-card" data-fm="mode" data-mode="${m}"><b>${MODES[m].name}</b><small>${MODES[m].desc}</small></button>`).join('');
    const sub = $('egMenuSub');
    if(picking) sub.textContent = 'Pick how you want to play';
    else if(duel()) sub.textContent = 'Pick the first category. New ones follow on their own.';
  }

  // ── match ──
  function useCategory(k){ used.push(k); egDataset = EG_DATASETS[k]; egDataset._key = k; }

  function startMatch(){
    clearTimers();
    firstKey = egDataset._key; used = []; useCategory(firstKey);
    match = E.newMatch(mode, capOf(firstKey), 0);
    showLists = false;
    clearLists();
    resetPick();
    render();
  }

  function rematch(){
    egDataset = EG_DATASETS[firstKey]; egDataset._key = firstKey;
    egRunCountdown();
  }

  function resetPick(){ pick = match.bid ? Math.min(match.bid + 1, match.cap) : Math.min(5, match.cap); }
  function clearLists(){ $('egNamedList1').innerHTML = ''; $('egNamedList2').innerHTML = ''; }
  function clearTimers(){ clearInterval(clock); clearTimeout(advance); clearTimeout(armTimer); }

  function stop(){ clearTimers(); match = null; }

  // Puts the shared screen back the way Last Man Standing expects it.
  function reset(){
    stop();
    $('fmPanel').innerHTML = '';
    $('fmPanel').style.display = 'none';
    game().classList.remove('fm-duel','fm-solo1','fm-solo2');
    game().querySelector('.eg-timer-ring').style.visibility = '';
    $('egTurnBadge').style.display = '';
    document.querySelector('.eg-named-cols').style.display = '';
  }

  // ── drawing ──
  function render(){
    const p = mode === 'raise' && match.phase !== 'bidding' ? match.bidder : match.turn;
    const playing = live();
    game().classList.add('fm-duel');
    game().classList.toggle('fm-solo1', playing && p === 0);
    game().classList.toggle('fm-solo2', playing && p === 1);
    $('egCatTitle').textContent = egDataset.title || '';
    [0,1].forEach(i => {
      $('egPlayerLabel' + (i + 1)).textContent = egPlayerNames[i];
      $('egScore' + (i + 1)).textContent = match.scores[i];
    });
    $('egScore2Box').style.display = '';
    const over = match.phase === 'roundOver' || match.phase === 'matchOver';
    $('egScore1Box').className = 'eg-score-box' + (!over && p === 0 ? ' active-player' : '');
    $('egScore2Box').className = 'eg-score-box' + (!over && p === 1 ? ' active-player p2' : '');
    const badge = $('egTurnBadge');
    badge.style.display = over ? 'none' : '';
    badge.textContent = `${egPlayerNames[p].toUpperCase()}'S TURN`;
    badge.className = `eg-turn-badge p${p + 1}`;
    game().querySelector('.eg-timer-ring').style.visibility = playing ? '' : 'hidden';
    $('egGameover').style.display = 'none';
    $('egInputWrap').style.display = playing ? 'flex' : 'none';
    egResetGiveUp();
    const give = $('egGiveUpBtn');
    give.style.display = playing ? 'block' : 'none';
    give.textContent = mode === 'raise' ? 'GIVE UP' : 'DONE EARLY';
    document.querySelector('.eg-named-cols').style.display = playing || over || showLists ? '' : 'none';
    if(!playing){ $('egInput').value = ''; $('egInput').blur(); }
    $('fmPanel').style.display = '';
    $('fmPanel').innerHTML = `<div class="fm-round">Round ${match.round} · first to ${E.GOALS_TO_WIN} goals</div>` + panel(playing);
  }

  function panel(playing){
    if(match.phase === 'matchOver') return resultHtml() + `
      <button type="button" class="fm-btn fm-go" data-fm="rematch">Rematch</button>
      <button type="button" class="fm-btn" data-fm="categories">Categories</button>
      <button type="button" class="fm-btn" data-fm="modes">Change mode</button>`;
    if(match.phase === 'roundOver') return resultHtml() + `
      <div class="fm-next">Next: <b>${esc(EG_DATASETS[nextKey].title)}</b></div>
      <div class="fm-wipe" style="animation-duration:${mode === 'raise' ? RAISE_PAUSE : RUSH_PAUSE}ms"><i></i></div>`;
    if(playing) return `<div class="fm-count" id="fmCount">${countText()}</div>`;
    if(mode === 'rush') return `
      <div class="fm-card">
        <b>${name(match.turn)}, your turn</b>
        <span>${name(1 - match.turn)}, look away.</span>
        <small>Local preview: you play one after the other, not at the same time.</small>
      </div>
      <button type="button" class="fm-btn fm-go" data-fm="start">Start 60 seconds</button>
      ${showLists ? '<div class="fm-last">Last round</div>' : ''}`;
    if(match.phase === 'ready') return `
      <div class="fm-card">
        <b>${name(1 - match.bidder)} calls the bluff</b>
        <span>${name(match.bidder)}, name <em>${match.bid}</em> in 30 seconds.</span>
        <small>Pass the phone to ${name(match.bidder)}.</small>
      </div>
      <button type="button" class="fm-btn fm-go" data-fm="start">Start 30 seconds</button>`;
    const full = match.bid >= match.cap;
    return `
      <div class="fm-bid">${match.bid ? `<span>${name(match.bidder)} says</span><b>${match.bid}</b>` : '<span>How many can you name?</span>'}</div>
      ${full ? '<div class="fm-next">That is every answer there is. Call it.</div>' : `
      <div class="fm-step">
        <button type="button" data-fm="minus" aria-label="One fewer">−</button>
        <output id="fmPick">${pick}</output>
        <button type="button" data-fm="plus" aria-label="One more">+</button>
        <button type="button" data-fm="plus5" aria-label="Five more">+5</button>
      </div>
      <button type="button" class="fm-btn fm-go" data-fm="bid" id="fmBidBtn">${match.bid ? 'Raise to' : 'Bid'} ${pick}</button>`}
      ${match.bid ? '<button type="button" class="fm-btn fm-call" data-fm="call">Call bluff</button>' : ''}
      <div class="fm-note">${match.cap} possible answers</div>`;
  }

  function resultHtml(){
    const r = match.result, w = r.winner;
    const title = w === null ? 'DRAW' : match.phase === 'matchOver' ? `${name(w)} WINS THE MATCH` : `GOAL ${name(w)}`;
    let detail;
    if(mode === 'raise'){
      const did = r.reason === 'target' ? 'named' : r.reason === 'time' ? 'ran out of time at' : 'gave up at';
      detail = `${name(match.bidder)} ${did} ${match.named.length} of ${match.bid}`;
    } else {
      detail = `${name(0)} ${match.lists[0].length} · ${match.lists[1].length} ${name(1)}${w === null ? ' · no goal' : ''}`;
    }
    const score = match.phase === 'matchOver' ? `<div class="fm-score">${match.scores[0]} – ${match.scores[1]}</div>` : '';
    return `<div class="fm-result ${w === null ? '' : 'p' + (w + 1)}"><i class="fm-ball"></i><b>${title}</b><span>${detail}</span></div>${score}`;
  }

  const countText = () => mode === 'raise'
    ? `<b>${match.named.length}</b> of ${match.bid}`
    : `<b>${match.lists[match.turn].length}</b> named`;

  function drawClock(left){
    const total = mode === 'raise' ? E.RAISE_MS : E.RUSH_MS;
    const fill = $('egTimerFill');
    fill.style.strokeDashoffset = CIRCUMFERENCE * (1 - left / total);
    fill.classList.toggle('danger', left <= 10000);
    fill.classList.toggle('warning', left > 10000 && left <= 20000);
    $('egTimerNum').textContent = Math.ceil(left / 1000);
  }

  // ── actions ──
  function start(){
    const ok = mode === 'raise' ? E.startRaise(match, Date.now()) : E.startRush(match, match.turn, Date.now());
    if(!ok) return;
    showLists = false;
    clearLists();
    playWhistle();
    render();
    drawClock(deadline() - Date.now());
    $('egInput').focus();                        // inside the tap, so phones open the keyboard
    clock = setInterval(() => {
      if(game().style.display === 'none'){ stop(); return; }   // left the game some other way
      const left = deadline() - Date.now();
      if(left > 0){ drawClock(left); return; }
      if(mode === 'raise') E.failRaise(match, 'time', Date.now()); else E.finishRush(match, match.turn);
      playWrong();
      settle();
    }, 200);
  }

  // Called after anything that can end an attempt.
  function settle(){
    if(live()){ $('fmCount').innerHTML = countText(); return; }
    clearInterval(clock);
    if(mode === 'rush' && match.phase === 'playing'){ clearLists(); render(); return; }   // second player's turn: hide the first list
    if(mode === 'rush'){ clearLists(); [0,1].forEach(p => match.lists[p].forEach(n => addEgChip(n, p + 1))); }
    if(match.phase === 'matchOver' && window.Stats) Stats.finish();
    if(match.phase === 'roundOver'){
      nextKey = E.nextCategory(keys(), used);
      advance = setTimeout(nextRound, mode === 'raise' ? RAISE_PAUSE : RUSH_PAUSE);
    }
    render();
    if(match.result.winner !== null) playCrowd();
    window.scrollTo({ top:0, behavior:'smooth' });
  }

  function nextRound(){
    if(!match || game().style.display === 'none'){ stop(); return; }
    useCategory(nextKey);
    E.nextRound(match, capOf(nextKey));
    showLists = mode === 'rush';                 // both lists are public now, so they stay up until the next clock starts
    if(mode === 'raise') clearLists();
    resetPick();
    render();
  }

  function flash(cls){
    const wrap = $('egInputWrap');
    wrap.classList.add(cls);
    setTimeout(() => wrap.classList.remove(cls), 400);
  }

  function submit(){
    if(!live()) return;
    const box = $('egInput'), value = box.value.trim();
    if(!value) return;
    if(egDataset._key === 'wc_stadiums' && egStadiumNormalize(value) === 'olympiastadion'){ egShowNote('Which one: Olympiastadion Berlin or Munich?'); return; }
    const p = actor();
    egNamed = list(p).map(n => ({ canonical:n, player:p + 1 }));
    const found = egFindPlayer(value, true);
    if(!found){
      const trap = egFindTrap(value);
      if(trap){ egShowNote(trap.note); box.value = ''; }
      flash('wrong'); playWrong();
    } else {
      const res = mode === 'raise' ? E.answerRaise(match, found.name, Date.now()) : E.answerRush(match, p, found.name, Date.now());
      if(res === 'duplicate'){ flash('wrong'); playWrong(); egBuzzDuplicate(found); box.value = ''; }
      else {
        if(res === 'ok'){ flash('correct'); playCrowd(); addEgChip(found.name, p + 1); box.value = ''; }
        settle();
      }
    }
    if(live()) box.focus();
  }

  function autoSubmit(){
    if(!live()) return;
    const value = $('egInput').value.trim();
    if(!value) return;
    egNamed = list(actor()).map(n => ({ canonical:n }));
    const found = egFindPlayer(value);
    if((found && !egAlreadyNamed(found)) || egFindTrap(value)) submit();
  }

  function giveUp(){
    if(!live()) return;
    const btn = $('egGiveUpBtn');
    if(!btn.classList.contains('armed')){           // two taps, as in Last Man Standing
      btn.classList.add('armed');
      btn.textContent = mode === 'raise' ? 'TAP AGAIN TO GIVE UP' : 'TAP AGAIN TO FINISH';
      armTimer = setTimeout(() => { btn.classList.remove('armed'); btn.textContent = mode === 'raise' ? 'GIVE UP' : 'DONE EARLY'; }, 3000);
      return;
    }
    clearTimeout(armTimer);
    if(mode === 'raise'){ E.failRaise(match, 'gaveup', Date.now()); playWrong(); }
    else E.finishRush(match, match.turn);
    settle();
  }

  function step(by){
    pick = Math.max(match.bid + 1, Math.min(match.cap, pick + by));
    $('fmPick').textContent = pick;
    $('fmBidBtn').textContent = `${match.bid ? 'Raise to' : 'Bid'} ${pick}`;
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-fm]');
    if(!b) return;
    const act = b.dataset.fm;
    if(act === 'mode'){ mode = b.dataset.mode; egRenderGroups(); window.scrollTo(0, 0); return; }
    if(act === 'modes'){ mode = null; showElGrandeMenu(); window.scrollTo(0, 0); return; }
    if(act === 'categories'){ showElGrandeMenu(); return; }
    if(act === 'rematch'){ rematch(); return; }
    if(!match) return;
    if(act === 'start') start();
    else if(act === 'minus') step(-1);
    else if(act === 'plus') step(1);
    else if(act === 'plus5') step(5);
    else if(act === 'bid'){ if(E.bid(match, pick)){ resetPick(); render(); } }
    else if(act === 'call'){ if(E.call(match)) render(); }
  });

  window.fupModes = { kind:() => mode, round:() => match ? match.round : 0, open, menuSync, duel, startMatch, stop, reset, submit, autoSubmit, giveUp };
})();
