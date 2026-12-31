// Phones: while you play, the whole game fits on the screen, so nobody has to scroll (menus may still scroll).
// The slim layout itself is in mowpop.css under "body.playing"; this file decides when it is on and shrinks the last bit for small phones or an open keyboard.
(function(){
  const phone = window.matchMedia('(max-width:600px)'), body = document.body, vv = window.visualViewport;
  const $ = id => document.getElementById(id), seen = e => !!e && e.getClientRects().length > 0;
  // screen, the thing that is there while you play, parts that may get smaller, list that scrolls inside itself, list that goes in two columns from this many rows (and from how many with the keyboard open), 'width' = a picture that keeps its shape
  const GAMES = [
    ['gameScreen', '#arenaEl .pcard', '#arenaEl'], ['woScreen', '#woArenaEl .pcard', '#woArenaEl'], ['wtScreen', '#wtArenaEl .pcard', '#wtArenaEl'], ['iceGameScreen', '#iceArena .pcard', '#iceArena'],
    ['careerScreen', '#cpClubs>*', '#cpClubs', null, ['cpClubs', 8, 5]],
    ['gtbScreen', '#gtbBadgeWrap', '#gtbBadgeWrap'],
    ['mbScreen', '#mbCard', '#mbCard'],
    ['jmScreen', '#jmClubs>*', '#jmClubs', null, ['jmClubs', 6]],
    ['shirtScreen', '#snCurrentNum', '#snGrid,.sn-shirt', null, ['snGrid', 6]],
    ['sxiScreen', '#sxiPitch', '.sxi-pitch-wrap', null, null, 'width'],
    ['elGrandeGame', '#egInputWrap', '', '.eg-named-col'],
    ['top10Screen', '#t10Slots>*', '#t10Slots', null, ['t10Slots', 10, 5]],
    ['closestWinsScreen', '#cwRoundView,#cwRevealView,#cwPassScreen', '.cw-question-card,.cw-reveal-row'],
    ['auctionScreen', '#aucPersistentHeader', '#aucPersistentHeader,#aucRevealView'],
    ['dailyScreen', '#dcGame:not(:has(.dc-result))', '#dcGame>:not(:has(input))'],
    ['fmRoom', '', '#frPanel,#frChips:not(.names)', '#frChips.names', ['frChips', 6]]                      // the lobby and one-phone versions
  ];
  const PITCH = ['fmRoom', '', '.fr-pitch', null, null, 'width'];           // Starting XI there: the pitch keeps its shape
  let last = null, busy = false;

  function active(){
    if(!phone.matches || body.classList.contains('nr-page')) return null;
    for(const g of GAMES){
      const s = $(g[0]);
      if(!seen(s)) continue;
      if(g[0] === 'fmRoom'){ if(s.dataset.playing && s.dataset.playing !== 'nr' && s.dataset.phase !== 'over') return s.dataset.playing === 'sxi' ? PITCH : g; continue; }
      if([...s.querySelectorAll(g[1])].some(seen)) return g;
    }
    return null;
  }
  const room = () => body.classList.contains('kb-open') && vv ? vv.height : Math.min(window.innerHeight, vv && vv.scale < 1.05 ? vv.height : 1e5);
  function low(s){                                                      // where the last thing on the screen ends
    let m = 0;
    for(const c of s.children){ if(!seen(c)) continue; const p = getComputedStyle(c); if(p.position === 'fixed' || p.position === 'absolute') continue; m = Math.max(m, c.getBoundingClientRect().bottom); }
    return m + window.scrollY;
  }
  function clear(g){
    const s = $(g[0]);
    s.querySelectorAll('[data-fit]').forEach(e => { e.style.zoom = ''; e.style.maxHeight = ''; if(e.dataset.fit === 'width') e.style.width = ''; e.removeAttribute('data-fit'); });
  }
  function fit(){
    const g = active();
    if(last && (!g || g[0] !== last[0])) clear(last);
    body.classList.toggle('playing', !!g);
    if(!g){ body.classList.remove('fits'); last = null; return false; }
    if(!last || last[0] !== g[0]) window.scrollTo(0, 0);
    last = g;
    const s = $(g[0]);
    if(g[4]){ const l = $(g[4][0]); if(l){ const [, many, typing] = l.classList.contains('t10-list') ? ['', 10, 5] : g[4]; l.classList.toggle('two', l.children.length > ((body.classList.contains('kb-open') || (g[0] === 'fmRoom' && room() < 600)) ? typing || 4 : many) && !l.classList.contains('names')); } }
    clear(g);
    const end = room() - 8;
    let over = low(s) - end;
    if(over > 0 && g[3]) s.querySelectorAll(g[3]).forEach(e => {
      if(!seen(e) || over <= 0) return;
      const h = e.getBoundingClientRect().height, to = Math.max(74, h - over);
      e.style.maxHeight = to + 'px'; e.dataset.fit = 'scroll'; over = low(s) - end;
    });
    if(over > 0 && g[2]){
      const parts = [...s.querySelectorAll(g[2])].filter(seen);
      let z = 1;
      for(let i = 0; i < 3 && over > 0; i++){
        const h = parts.reduce((a, e) => a + e.getBoundingClientRect().height, 0);
        if(h < 40) break;
        z = Math.max(g[5] ? .4 : .5, z * Math.max(.3, (h - over - 1) / h));
        parts.forEach(e => { if(g[5]){ e.style.width = (z * 100).toFixed(1) + '%'; e.dataset.fit = 'width'; } else { e.style.zoom = z.toFixed(3); e.dataset.fit = 'zoom'; } });
        over = low(s) - end;
      }
    }
    body.classList.toggle('fits', over <= 1);
    return over <= 1;
  }
  let queued = false;
  const later = () => { if(queued) return; queued = true; requestAnimationFrame(() => { queued = false; run(); }); };
  const mo = new MutationObserver(later);
  function run(){ if(busy) return false; busy = true; let ok = false; try { ok = fit(); } finally { mo.takeRecords(); busy = false; } return ok; }
  mo.observe(body, { subtree:true, childList:true, attributes:true, attributeFilter:['style', 'class', 'hidden', 'data-phase', 'data-playing'] });
  window.addEventListener('resize', later);
  if(vv) vv.addEventListener('resize', later);
  if(phone.addEventListener) phone.addEventListener('change', later);
  document.addEventListener('load', e => { if(e.target.tagName === 'IMG') later(); }, true);
  window.fitGame = run;                                                 // the keyboard code asks: is everything above the keyboard?
  run();
})();
