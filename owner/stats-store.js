// Reads and tidies the saved records with the owner's key. Used by the owner's page and by the tests.
//   · a day is closed two days after it ends (a phone without connection may send that late): then its totals are saved
//   · records are deleted after 30 days, and sooner for a player who asked for it
(function(root){
  const C = typeof module !== 'undefined' ? require('./stats-core.js') : root.StatsCore;
  const LATE = 2, KEEP = 30, { DAY, dayName, dayNumber } = C;

  // ask(method, path, query, body) -> what the database answers; it must throw when refused
  function open(ask, set){
    const base = `stats/${set}`;
    const between = async (lo, hi) => Object.values(await ask('GET', `${base}/raw`, { orderBy:'"t"', startAt:lo, endAt:hi }) || {});
    const remove = async ids => { for(let i = 0; i < ids.length; i += 500) await ask('PATCH', `${base}/raw`, {}, Object.fromEntries(ids.slice(i, i + 500).map(id => [id, null]))); };

    async function tidy(now = Date.now()){
      const today = Math.floor(now / DAY), done = { closed:0, deleted:0, forgotten:0 };
      for(const p of Object.keys(await ask('GET', `${base}/forget`) || {})){
        const theirs = Object.keys(await ask('GET', `${base}/raw`, { orderBy:'"p"', equalTo:JSON.stringify(p) }) || {});
        await remove(theirs);
        await ask('DELETE', `${base}/forget/${p}`);
        done.forgotten++; done.deleted += theirs.length;
      }
      const saved = await ask('GET', `${base}/days`, { shallow:true }) || {}, lastClosed = today - 1 - LATE;
      // Nothing is deleted before its totals are saved, however long it is since this last ran.
      const old = await ask('GET', `${base}/raw`, { orderBy:'"t"', endAt:(today - KEEP) * DAY - 1 }) || {}, missing = [];
      const oldest = Object.values(old).reduce((a, e) => Math.min(a, Math.floor((e.t - e.a) / DAY)), today - KEEP);
      for(let n = oldest; n <= lastClosed; n++) if(!saved[dayName(n)]) missing.push(n);
      if(missing.length){
        const from = missing[0], records = await between((from - 1) * DAY, now), totals = C.daysOf(records, now);      // the day before is read too, for lobbies that ran past midnight
        for(const n of missing){ await ask('PUT', `${base}/days/${dayName(n)}`, {}, totals[dayName(n)] || { XX:{ visits:0 } }); done.closed++; }
      }
      await remove(Object.keys(old)); done.deleted += Object.keys(old).length;
      return done;
    }

    // Closed days never change, so the page fetches each of them once. from = null means everything there is.
    let closed = {}, have = Infinity, until = 0;
    async function load(from, now = Date.now()){
      const today = Math.floor(now / DAY), lastClosed = today - 1 - LATE;
      const records = await between(lastClosed * DAY, now), fresh = C.daysOf(records, now), known = Object.keys(await ask('GET', `${base}/days`, { shallow:true }) || {}).concat(Object.keys(fresh)).sort()[0];
      const first = known ? dayNumber(known) : today;
      from = from === null ? first : Math.max(from, first);
      if(until !== lastClosed){ closed = {}; have = lastClosed + 1; until = lastClosed; }
      if(from < have){ Object.assign(closed, await ask('GET', `${base}/days`, { orderBy:'"$key"', startAt:`"${dayName(from)}"`, endAt:`"${dayName(have - 1)}"` })); have = from; }
      const days = { ...closed };
      for(let n = lastClosed + 1; n <= today; n++) if(fresh[dayName(n)]) days[dayName(n)] = fresh[dayName(n)];
      return { days, today, first, money:await ask('GET', `${base}/money`) || {} };
    }
    // Hour by hour, from the records themselves, so only as far back as records are kept.
    async function hours(from, to, now = Date.now()){
      const all = C.hoursOf(await between((from - 1) * DAY, Math.min(now, (to + 1 + LATE) * DAY)), now);
      return Object.fromEntries(Object.entries(all).filter(([h]) => h >= from * 24 && h < (to + 1) * 24));
    }
    return { tidy, load, hours };
  }

  root.StatsStore = { open, LATE, KEEP };
  if(typeof module !== 'undefined') module.exports = root.StatsStore;
})(typeof window !== 'undefined' ? window : globalThis);
