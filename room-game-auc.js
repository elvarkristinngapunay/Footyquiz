// The Auction in a lobby: one footballer comes up at a time and everyone takes turns to raise or pass.
// Once there is a bid, passing drops you out of that footballer; the last bidder left gets them.
// If nobody bids, whoever was asked first gets the footballer for free.
// Everyone starts with 20 coins, squads are four, highest squad total wins.
(function(root){
  const node = typeof module !== 'undefined' && module.exports;
  const E = node ? require('./fup-room-engine.js') : root.FUPRoomEngine;
  const MS = { intro:4000, bid:12000, sold:6000 };
  const COINS = 20, SQUAD = 4;

  const squad = (s, id) => s.g.squads[id] || (s.g.squads[id] = []);
  const total = (s, id) => squad(s, id).reduce((sum, x) => sum + x[1], 0);
  const canBid = (s, p) => p.playing && !p.gone && !p.out && squad(s, p.id).length < SQUAD && s.g.coins[p.id] > s.g.bid;

  function nextBidder(s, from){
    const i = s.players.findIndex(p => p.id === from);
    for(let n = 1; n <= s.players.length; n++){
      const p = s.players[(i + n) % s.players.length];
      if(p.id !== s.g.bidder && canBid(s, p)) return p.id;
    }
    return null;
  }

  function end(s){
    const there = E.active(s);
    there.forEach(p => { s.scores[p.id] = total(s, p.id); });
    const best = Math.max(0, ...there.map(p => s.scores[p.id]));
    const top = there.filter(p => s.scores[p.id] === best);
    E.finish(s, best && top.length === 1 ? top[0].id : null, 'squads');
  }

  function sell(s, t, id, price, free){
    const [name, value] = s.g.items[s.g.i];
    if(id){ squad(s, id).push([name, value, price]); s.g.coins[id] -= price; s.scores[id] = s.g.coins[id]; }
    s.g.sold = { id, price, free:!!free };
    if(free === 'first') s.g.sold.first = true;
    s.idle = s.g.acted || (free && free !== 'first') ? 0 : s.idle + 1;
    s.turn = null; s.phase = 'auc_sold'; s.total = 0; s.deadline = t + MS.sold;
    if(s.idle >= 3) E.finish(s, null, 'idle');
  }

  function nextItem(s, t){
    const there = E.active(s);
    if(there.length < 2) return E.finish(s, there[0] ? there[0].id : null, 'left');
    s.players.forEach(p => { p.out = false; });
    const need = there.filter(p => squad(s, p.id).length < SQUAD);
    if(!need.length || s.g.i + 1 >= s.g.items.length) return end(s);
    if(need.length > 1 && !need.some(p => s.g.coins[p.id] > 0)) return end(s);
    Object.assign(s.g, { bid:0, bidder:null, sold:null, acted:false });
    s.g.i++; s.round++;
    if(need.length === 1) return sell(s, t, need[0].id, 0, true);      // only one squad still has room
    s.g.opener = nextBidder(s, s.g.opener);
    s.turn = s.g.opener; s.phase = 'auc_bid'; s.total = MS.bid; s.deadline = t + MS.bid;
  }

  function move(s, t){
    const id = nextBidder(s, s.turn);
    if(id){ s.turn = id; s.deadline = t + MS.bid; }
    else if(!s.g.bidder && E.active(s).some(p => p.id === s.g.opener)) sell(s, t, s.g.opener, 0, 'first');
    else sell(s, t, s.g.bidder, s.g.bid);
  }

  const rules = {
    valid: d => Array.isArray(d.items) && d.items.length > 0 && d.items.every(x => Array.isArray(x) && typeof x[0] === 'string' && Number.isFinite(x[1])),
    start(s, t, d){
      s.g = { items:d.items, i:-1, cat:String(d.cat || ''), stat:String(d.stat || ''), label:String(d.label || ''), coins:{}, squads:{}, bid:0, bidder:null, opener:null, sold:null, acted:false };
      s.players.forEach(p => { s.g.coins[p.id] = COINS; s.scores[p.id] = COINS; });
      s.phase = 'auc_intro'; s.total = 0; s.deadline = t + MS.intro;
    },
    expire(s, at){
      if(s.phase === 'auc_intro' || s.phase === 'auc_sold') nextItem(s, at);
      else if(s.phase === 'auc_bid'){
        const slow = s.players.find(p => p.id === s.turn);       // out of time counts as a pass
        if(slow) slow.out = true;
        move(s, at);
      } else s.deadline = null;
    },
    apply(s, e, me){
      const d = e.data || {};
      if(s.phase !== 'auc_bid' || s.turn !== me.id || d.i !== s.g.i) return;
      if(e.type === 'bid'){
        if(!Number.isInteger(d.n) || d.n <= s.g.bid || d.n > s.g.coins[me.id]) return;
        if(!s.g.bidder) s.players.forEach(p => { p.out = false; });   // a first bid gets everyone another go
        s.g.bid = d.n; s.g.bidder = me.id; s.g.acted = true;
        move(s, e.t);
      } else if(e.type === 'giveup'){
        me.out = true; s.g.acted = true;
        move(s, e.t);
      }
    },
    leave(s, player, t){
      if(s.phase !== 'auc_bid') return;
      if(s.g.bidder === player.id) sell(s, t, null, 0, true);
      else if(s.turn === player.id) move(s, t);
    }
  };
  E.register('auc', rules);
  if(node){ module.exports = { MS, COINS, SQUAD, rules }; return; }

  // ── screen ──
  const pool = (def, era) => { const ok = new Set(aucPoolOf(def)); return root.roomPool(def, era).filter(p => ok.has(p)); };
  // enough footballers for everyone to fill a squad
  const usable = s => GAME_CATS.filter(d => pool(d, s.era).length >= Math.max(12, SQUAD * s.players.filter(p => !p.gone).length));

  // the footballer's shirt, drawn the same way as in pass and play
  const shirts = {};
  function shirt(cat, name){
    const key = cat + '|' + name;
    if(!(key in shirts)){
      const def = GAME_CATS.find(d => d.id === cat), p = def && gcPoolOf(def).find(x => x.name === name);
      try { shirts[key] = p ? aucAvatarHTML(p) : ''; } catch(e){ shirts[key] = ''; }
    }
    return shirts[key];
  }

  const player = (s, ui, name, line) => `<div class="cw-question-card"><div class="auc-player-avatar">${shirt(s.g.cat, name)}</div><div class="auc-player-text"><div class="cw-question-player">${ui.esc(name)}</div>${line}</div></div>`;

  function bags(s, ui){
    const g = s.g, there = E.active(s);
    return `<div class="auc-coin-row${there.length > 2 ? ' many' : ''}${there.length > 4 ? ' crowd' : ''}">${there.map(p => {
      const got = g.squads[p.id] || [], held = s.phase === 'auc_bid' && g.bidder === p.id ? g.bid : 0;     // a standing bid is out of the bag
      return `<div class="auc-coin-side ${s.turn === p.id ? 'is-turn' : 'not-turn'}" style="${ui.seat(p.id)}"><div class="auc-coin-name">${ui.who(p.id)}</div><div class="auc-coin-amt">${g.coins[p.id] - held}</div>
        <div class="auc-squad-line"><b>${got.length} of ${SQUAD}</b>${there.length > 2 ? '' : got.length ? got.map(x => ui.esc(x[0])).join(', ') : 'No players yet'}</div></div>`;
    }).join('')}</div>`;
  }

  function squads(s, ui){
    return `<div class="auc-squad-final">${E.active(s).slice().sort((a, b) => total(s, b.id) - total(s, a.id)).map(p => {
      const got = s.g.squads[p.id] || [];
      return `<div class="auc-squad-col${s.result && s.result.winner === p.id ? ' winner' : ''}"><div class="auc-squad-col-name" style="${ui.seat(p.id)}">${ui.who(p.id)}</div>${got.length
        ? got.map(x => `<div class="auc-squad-player-row"><span>${ui.esc(x[0])}</span><span>${x[1]}</span></div>`).join('') : '<div class="auc-squad-player-row">No players won</div>'}<div class="auc-squad-total">${total(s, p.id)}</div></div>`;
    }).join('')}</div>`;
  }

  root.RoomGames = root.RoomGames || {};
  root.RoomGames.auc = {
    ownScores:true,
    name:'The Auction',
    blurb:'20 coins each. Bid for the best squad.',
    options:s => ({ label:'Category', options:[['', 'Random', 'a random category', ''], ...usable(s).map(d => [d.id, gcBeside(d)[0], `${gcBeside(d)[1]} · ${pool(d, s.era).length} players`, catIcon(d), d.title])] }),
    startData(s){
      const all = usable(s), def = all.find(d => d.id === s.chosen) || all[Math.floor(Math.random() * all.length)];
      return { cat:def.id, stat:def.stat, label:gcLabel(def), items:shuffle(pool(def, s.era).slice()).slice(0, 80).map(p => [p.name, def.value(p), `${posName(p.pos)} · ${p.nat}`]) };
    },
    input(s, ui){
      if(s.phase !== 'auc_bid' || s.turn !== ui.me || s.g.coins[ui.me] <= s.g.bid + 1) return null;
      return { placeholder:`Or bid more, up to ${s.g.coins[ui.me]}`, mode:'numeric', button:'Bid', focus:false };
    },
    submit(value, s, ui){
      const n = Number(value), coins = s.g.coins[ui.me];
      if(!Number.isInteger(n) || n <= s.g.bid || n > coins){ ui.note(`Bid from ${s.g.bid + 1} to ${coins}`); return; }
      ui.send('bid', { i:s.g.i, n });
    },
    action(name, s, ui){
      if(s.phase !== 'auc_bid' || s.turn !== ui.me) return;
      if(name === 'bid') ui.send('bid', { i:s.g.i, n:s.g.bid + 1 });
      if(name === 'pass') ui.send('giveup', { i:s.g.i });
    },
    sound:(s, ui) => s.phase === 'auc_bid' && s.turn === ui.me ? 'whistle' : s.phase === 'auc_sold' && s.g.sold.id === ui.me ? 'crowd' : '',
    render(s, ui){
      const g = s.g, over = s.phase === 'over', def = GAME_CATS.find(d => d.id === g.cat);
      const head = (over || s.phase === 'auc_intro' ? ui.title('The Auction') : '') + `<div class="auc-category-banner"><div class="auc-cb-icon">${def ? catIcon(def) : ''}</div><div class="auc-cb-text"><div class="lbl">We're hunting for the most</div><div class="val">${ui.esc(def ? gcLabel(def, true) : g.label)}</div></div></div>`;
      if(over){
        const w = s.result.winner;
        return { head, over:true,
          panel:ui.ending(w ? (w === ui.me ? 'You win the match' : `${ui.who(w)} wins the match`) : 'Match drawn', s.result.reason === 'left' ? 'Everyone else left' : '') + squads(s, ui) };
      }
      if(s.phase === 'auc_intro') return { head:head + bags(s, ui), panel:`<div class="fr-turn">Build a squad of ${SQUAD} with ${COINS} coins. Highest total wins.</div>` };
      const [name, value, info] = g.items[g.i];
      const below = E.active(s).length > 2 && E.active(s).some(p => (g.squads[p.id] || []).length) ? squads(s, ui) : '';   // too many bags to list the names under them
      if(s.phase === 'auc_sold'){
        const sold = g.sold;
        return { head:head + bags(s, ui), chips:below,
          panel:player(s, ui, name, `<div class="auc-reveal-stat">${value} ${ui.esc(g.stat)}</div>`)
            + `<div class="cw-round-result${sold.id ? '' : ' tie'}">${sold.id ? (sold.id === ui.me ? 'Yours' : `Sold to ${ui.who(sold.id)}`) + (sold.first ? ' · free, nobody bid' : sold.free ? ' · free, nobody else has room' : ` · ${sold.price} ${sold.price === 1 ? 'coin' : 'coins'}`) : 'Unsold'}</div>` };
      }
      const mine = s.turn === ui.me;
      return { head:head + bags(s, ui), chips:below,
        panel:player(s, ui, name, `<div class="auc-player-meta">${ui.esc(info)}</div>`)
          + ui.turn(s.turn, g.bidder ? 'bid or pass' : 'open the bidding', g.bidder ? 'is deciding' : 'opens the bidding')
          + `<div class="auc-highbid-box"><div class="auc-highbid-label">Current high bid</div><div class="auc-highbid-val">${g.bidder ? `<span class="auc-hb-num">${g.bid}</span><span class="auc-hb-who">${g.bid === 1 ? 'coin' : 'coins'} · ${ui.who(g.bidder)}</span>` : 'No bids yet'}</div></div>`,
        actions:mine ? `<div class="auc-action-row">${g.coins[ui.me] > g.bid ? `<button type="button" class="cw-submit-btn" data-fr="g" data-a="bid">Bid ${g.bid + 1}</button>` : ''}<button type="button" class="auc-pass-action-btn" data-fr="g" data-a="pass">Pass</button></div>` : '' };
    }
  };
})(this);
