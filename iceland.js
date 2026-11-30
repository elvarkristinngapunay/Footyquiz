// Icelandic Corner — Higher or Lower with players from Besta deildin (the Icelandic top flight), counted from 1992 on.
// Numbers come from KSÍ (data/iceland.js, built by tools/build-iceland.mjs). Three decks × three categories. The text is English here like everywhere else; i18n.js shows it in the chosen language.
// The game screen is the regular Higher or Lower (same markup and styles as #gameScreen), only without the kit pictures.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ls = {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private window */ } }
  };
  const snd = n => { try { if (typeof window[n] === 'function') window[n](); } catch (e) { /* sound is optional */ } };
  const CATS = {
    m: { name: 'Goals', label: 'Goals in the top flight', icon: '⚽', min: 20 },
    g: { name: 'Games', label: 'Games in the top flight', icon: '👟', min: 100 },
    c: { name: 'Cards', label: 'Cards in the top flight', icon: '🟨', min: 15 }
  };
  const DECKS = {
    legends: { name: 'Legends', sub: 'The top 30 in each category since 1992' },
    era: { name: '20th century', sub: 'Started in the top flight 1992–1999' },
    modern: { name: 'Modern', sub: 'Started in the top flight 2000–2008' }
  };
  const IDX = { g: 1, m: 2, c: 3 };                                         // position of a category in a club row [name, games, goals, cards]
  const clubNames = p => (p.k || []).slice(0, 3).map(x => x[0]).join(' · ');
  const clubItems = (p, cat) => (p.k || []).filter(x => x[IDX[cat]] > 0).sort((a, b) => b[IDX[cat]] - a[IDX[cat]])
    .map(x => `<div style="display:flex;flex-direction:column;align-items:center;gap:2px;min-width:52px;"><div style="font-size:0.95rem;font-weight:900;color:#fff;line-height:1;">${x[IDX[cat]]}</div><div style="font-size:0.5rem;color:#aaa;text-align:center;max-width:62px;line-height:1.2;word-break:break-word;">${esc(x[0])}</div></div>`).join('');
  const bestKey = (d, c) => `ice_best_${d}_${c}`;
  const best = (d, c) => +ls.get(bestKey(d, c)) || 0;
  let S = null;                                                             // the running game

  function pool(deck, cat) {
    const P = ICE_DATA.players, min = CATS[cat].min;
    if (deck === 'legends') return P.slice().sort((a, b) => b[cat] - a[cat]).slice(0, 30);
    const lo = deck === 'era' ? 1992 : 2000, hi = deck === 'era' ? 1999 : 2008;
    return P.filter(p => p.f >= lo && p.f <= hi && p[cat] >= min);
  }
  // the next player: a different number, not asked lately, and within three times the current one — so the pair is never an easy guess
  function pickNext(cur) {
    const v = cur[S.cat], fresh = S.pool.filter(p => p !== cur && p[S.cat] !== v && !S.used.has(p.n));
    const close = fresh.filter(p => Math.max(p[S.cat], v) / Math.max(1, Math.min(p[S.cat], v)) <= 3);
    const from = close.length ? close : fresh.length ? fresh : S.pool.filter(p => p !== cur && p[S.cat] !== v);
    const p = from[Math.floor(Math.random() * from.length)];
    S.used.add(p.n); if (S.used.size >= S.pool.length - 1) S.used = new Set([cur.n, p.n]);
    return p;
  }
  function ensureScreens() {
    if ($('iceScreen')) return;
    const anchor = $('dailyScreen');
    const menu = document.createElement('div'); menu.id = 'iceScreen';
    menu.innerHTML = '<div id="iceBody" style="width:100%;display:flex;flex-direction:column;align-items:center;"></div>';
    const game = document.createElement('div'); game.id = 'iceGameScreen';
    anchor.parentNode.insertBefore(menu, anchor.nextSibling); anchor.parentNode.insertBefore(game, menu.nextSibling);
  }

  // ── the menu: pick a deck and a category ──────────────────────────────────────────────────────────────────────
  function showMenu() {
    if (S) clearTimeout(S.timer); S = null;
    $('iceGameScreen').style.display = 'none'; $('iceScreen').style.display = 'flex';
    setBackBtn('← Back', window.showLanding);
    $('iceBody').innerHTML = `<div class="dc-eyebrow">TOP FLIGHT SINCE ${ICE_DATA.from}</div><div class="dc-title">Icelandic Corner</div>
      <div class="dc-sub">Higher or lower with Icelandic footballers</div>
      ${Object.entries(DECKS).map(([k, d]) => `<div class="dc-card ice-deck"><div class="dc-card-t"><b>${d.name}</b><small>${d.sub}</small></div>
        <div class="ice-cats">${Object.entries(CATS).map(([c, v]) => `<button class="dc-btn" data-d="${k}" data-c="${c}">${v.name}${best(k, c) ? ` · ${best(k, c)}` : ''}</button>`).join('')}</div></div>`).join('')}
      <div class="dc-note">The numbers are from KSÍ: games, goals and cards (yellow and red together) in the men's top flight from ${ICE_DATA.from} to ${ICE_DATA.season}. The number on a button is your best streak.</div>`;
    $('iceBody').querySelectorAll('.ice-cats .dc-btn').forEach(b => { b.onclick = () => { snd('playClick'); startGame(b.dataset.d, b.dataset.c); }; });
    window.scrollTo(0, 0);
  }

  // ── the game: the same screen as the regular Higher or Lower ───────────────────────────────────────────────────
  function startGame(deck, cat) {
    if (S) clearTimeout(S.timer);
    const pl = pool(deck, cat);
    S = { deck, cat, pool: pl, used: new Set(), score: 0, over: false, waiting: false };
    S.left = pl[Math.floor(Math.random() * pl.length)]; S.used.add(S.left.n);
    S.right = pickNext(S.left);
    $('iceScreen').style.display = 'none';
    const g = $('iceGameScreen');
    g.innerHTML = `<div class="mp-eyebrow" style="font-family:'Anton',sans-serif;font-size:0.75rem;color:#555;letter-spacing:4px;margin-bottom:2px;text-align:center;">ICELANDIC CORNER</div>
      <div class="mp-hilo" style="font-family:'Anton',sans-serif;font-size:clamp(2.4rem,10vw,4rem);letter-spacing:2px;line-height:1;text-align:center;margin-bottom:20px;"><span style="color:#4ade80;">HIGHER</span> <span style="color:#888;font-size:0.6em;">or</span> <span style="color:#ef4444;">LOWER</span></div>
      <div style="display:flex;gap:12px;justify-content:center;align-items:stretch;margin-bottom:24px;width:100%;">
        <div class="mb-statbox" style="background:#111;border:1px solid #222;border-radius:12px;padding:12px 28px;text-align:center;flex:2;">
          <div style="font-size:0.6rem;color:#555;letter-spacing:2px;">STREAK</div>
          <div id="iceScore" style="font-family:'Anton',sans-serif;font-size:2.8rem;color:#4ade80;line-height:1;">0</div>
        </div>
        <div class="mb-statbox" style="background:#111;border:1px solid #222;border-radius:12px;padding:12px 20px;text-align:center;flex:1;">
          <div style="font-size:0.6rem;color:#555;letter-spacing:2px;">BEST</div>
          <div id="iceBest" style="font-family:'Anton',sans-serif;font-size:2.8rem;color:#fff;line-height:1;">${best(deck, cat)}</div>
        </div>
      </div>
      <div class="mode-badge" style="margin-bottom:12px;">${CATS[cat].name} · ${DECKS[deck].name}</div>
      <div class="arena" id="iceArena"></div>
      <div id="iceResult"></div>`;
    g.style.display = 'flex';
    setBackBtn('← Back', showMenu);
    renderArena(); window.scrollTo(0, 0);
  }
  function card(p, val, isLeft) {
    const cat = S.cat, clubs = clubNames(p);
    return `<div class="pcard" id="${isLeft ? 'iceLeftCard' : 'iceRightCard'}">
      <div class="pname">${esc(p.n)}</div>
      <div class="ppos">${esc(clubs)}</div>
      <div class="pnat">${p.b ? 'b. ' + p.b : ''}${p.l >= ICE_DATA.season ? (p.b ? ' · ' : '') + 'still playing' : ''}</div>
      <div class="stat-block">
        ${val !== null ? `<div class="stat-num" id="iceLeftNum">${val.toLocaleString('is-IS')}</div>` : `<div class="stat-num hidden-num" id="iceRightNum">?</div>`}
        <div class="stat-lbl">${CATS[cat].label}</div>
      </div>
      ${isLeft && (p.k || []).length > 1 ? `<div style="margin-top:10px;border-top:1px solid #222;padding-top:8px;text-align:center;">
        <button onclick="this.style.display='none';this.nextElementSibling.style.display='flex';" style="background:none;border:1px solid #333;color:#888;font-size:0.65rem;padding:4px 12px;border-radius:20px;cursor:pointer;font-family:inherit;letter-spacing:1px;text-transform:uppercase;">See more</button>
        <div style="display:none;flex-wrap:wrap;gap:8px;justify-content:center;">${clubItems(p, cat)}</div></div>` : ''}
      ${!isLeft ? `<div class="btns"><button class="btn btn-higher" id="iceHigher">▲ Higher</button><button class="btn btn-lower" id="iceLower">▼ Lower</button></div>` : ''}
    </div>`;
  }
  function renderArena() {
    $('iceArena').innerHTML = `${card(S.left, S.left[S.cat], true)}<div class="vs">VS</div>${card(S.right, null, false)}`;
    $('iceHigher').onclick = () => { snd('playClick'); guess('higher'); };
    $('iceLower').onclick = () => { snd('playClick'); guess('lower'); };
  }
  function guess(dir) {
    if (!S || S.waiting) return;
    S.waiting = true;
    const lv = S.left[S.cat], rv = S.right[S.cat];
    $('iceHigher').disabled = true; $('iceLower').disabled = true;
    const num = $('iceRightNum'); num.textContent = rv.toLocaleString('is-IS'); num.classList.remove('hidden-num'); num.classList.add('revealed');
    const correct = rv === lv ? true : dir === 'higher' ? rv > lv : rv < lv;
    const lc = $('iceLeftCard'), rc = $('iceRightCard');
    if (correct) {
      snd('playCrowd'); lc.classList.add('flash-correct'); rc.classList.add('flash-correct'); num.classList.add('correct-num');
      S.score++;
      if (S.score > best(S.deck, S.cat)) ls.set(bestKey(S.deck, S.cat), String(S.score));
      $('iceScore').textContent = S.score; $('iceBest').textContent = best(S.deck, S.cat);
    } else {
      snd('playWrong'); lc.classList.add('flash-wrong'); rc.classList.add('flash-wrong'); num.classList.add('wrong-num');
      S.over = true;
    }
    const me = S; S.timer = setTimeout(() => { if (S === me) showResult(correct, lv, rv); }, 600);
  }
  function showResult(correct, lv, rv) {
    const { cat, left, right, over } = S, b = best(S.deck, cat);
    const cls = over ? 'gameover' : 'correct', icon = over ? '💀' : '✅';
    const head = over ? 'GAME OVER' : 'CORRECT!';
    const years = p => (p.f === p.l ? p.f : p.f + '–' + p.l);
    $('iceResult').innerHTML = `<div class="result-panel ${cls}">
      <span class="result-icon">${icon}</span>
      <div class="result-head">${head}</div>
      <div class="result-score">${S.score}</div>
      <div class="result-score-lbl">${over ? 'Final Streak' : 'Current Streak'}</div>
      ${over ? `<div class="result-score-lbl" style="color:var(--gold);">Best: ${b}</div>` : ''}
      <div class="breakdown">
        <div class="breakdown-title">${CATS[cat].icon} ${CATS[cat].label} by club — ${esc(right.n)}</div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:10px;">${clubItems(right, cat) || '<div class="stat-lbl">no numbers</div>'}</div>
        <div class="stat-lbl" style="text-align:center;margin-top:8px;">${years(right)} · ${esc(left.n)}: ${left[cat]}</div>
      </div>
      <div class="result-btns">${over ? `<button class="rbtn rbtn-restart" id="iceAgain">Play Again</button><button class="rbtn rbtn-back" id="iceToMenu">← Menu</button>` : `<button class="rbtn rbtn-next" id="iceNext">Next →</button>`}</div>
    </div>`;
    if (over) { $('iceAgain').onclick = () => startGame(S.deck, S.cat); $('iceToMenu').onclick = showMenu; }
    else $('iceNext').onclick = nextRound;
    setTimeout(() => { const r = $('iceResult'); if (r) r.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 100);
  }
  function nextRound() {
    S.left = S.right; S.right = pickNext(S.left); S.waiting = false;
    $('iceResult').innerHTML = ''; renderArena(); window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  window.showIceland = function () {
    if (typeof ICE_DATA === 'undefined') { alert('The data did not load.'); return; }
    setBg(false); if (typeof closeAllOverlays === 'function') closeAllOverlays();
    ['landingScreen', 'higherOrLowerSection', 'elGrandeMenu', 'elGrandeGame', 'gameScreen', 'sxiScreen', 'mbScreen', 'top10Screen', 'careerScreen', 'closestWinsScreen', 'auctionScreen', 'dailyScreen', 'catScreen']
      .forEach(id => { const e = $(id); if (e) e.style.display = 'none'; });
    ensureScreens(); showMenu();
  };
  window.iceHideScreen = function () {
    ['iceScreen', 'iceGameScreen'].forEach(id => { const e = $(id); if (e) e.style.display = 'none'; });
    if (S) clearTimeout(S.timer);
  };
})();
