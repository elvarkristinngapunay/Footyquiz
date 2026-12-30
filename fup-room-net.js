// How a code game talks to the server. Both kinds offer the same three calls:
//   create() -> code     send(code, type, data) -> {player, t}     listen(code, onEvents, onState) -> stop()
// With a database address it uses Firebase; without one, this computer's test server.
(function(){
  const cfg = window.FUP_ROOMS || {};
  const store = {
    get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
    set(k, v){ try { localStorage.setItem(k, v); } catch(e){} }
  };
  const random = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2,'0')).join('');
  const kept = key => store.get(key) || (() => { const v = random(); store.set(key, v); return v; })();
  const secret = kept('fr_secret');

  function testServer(){
    const call = async (fn, body) => {
      const r = await fetch(`api/${fn}`, { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(body), cache:'no-store' });
      if(!r.ok) throw new Error('server ' + r.status);
      return r.json();
    };
    return {
      create: async () => (await call('create', {})).code,
      send: (code, type, data) => call('send', { p_code:code, p_secret:secret, p_type:type, p_data:data || {} }),
      listen(code, onEvents, onState){
        let last = 0, stopped = false, timer = null;
        const all = [];
        const poll = async () => {
          try {
            const asked = Date.now(), r = await call('read', { p_code:code, p_after:last });
            if(stopped) return;
            for(const e of r.events) if(e.seq > last){ all.push(e); last = e.seq; }
            onState({ offline:false, offset:r.now - (asked + Date.now()) / 2 });
            onEvents(all);
          } catch(e){ if(!stopped) onState({ offline:true }); }
          if(!stopped) timer = setTimeout(poll, 700);
        };
        poll();
        return () => { stopped = true; clearTimeout(timer); };
      }
    };
  }

  // Players have no accounts. Each device keeps a private secret; the database rules only accept a
  // move that arrives together with the secret its seat was first claimed with, and never shows it.
  function firebase(base){
    const player = kept('fr_player').slice(0, 16);
    const stamp = { '.sv':'timestamp' };
    let offset = null;
    async function write(method, path, body){
      const asked = Date.now();
      const r = await fetch(`${base}/${path}.json`, { method, body:JSON.stringify(body) });
      if(!r.ok) throw new Error('server ' + r.status);
      return { body:await r.json(), middle:(asked + Date.now()) / 2 };
    }
    return {
      async create(){
        const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
        for(let tries = 0; ; tries++){
          const code = [...crypto.getRandomValues(new Uint32Array(5))].map(n => letters[n % letters.length]).join('');
          try { await write('PUT', `rooms/${code}/made`, stamp); return code; }
          catch(e){ if(tries >= 3) throw e; }
        }
      },
      async send(code, type, data){
        if(type === 'join') await write('PUT', `rooms/${code}/seats/${player}`, secret).catch(() => {});  // already claimed on a rejoin
        const key = Date.now().toString(36) + random().slice(0, 8);
        const r = await write('PATCH', `rooms/${code}`, {
          [`events/${key}`]: { p:player, t:stamp, type, data:JSON.stringify(data || {}) },
          [`proof/${key}`]: secret
        });
        const saved = r.body && r.body.events && r.body.events[key];
        if(saved && typeof saved.t === 'number') offset = saved.t - r.middle;
        return { player };
      },
      listen(code, onEvents, onState){
        const all = new Map();
        const add = (key, v) => {
          if(!v || typeof v.t !== 'number') return;
          let data = {};
          try { data = JSON.parse(v.data) || {}; } catch(e){}
          all.set(key, { seq:key, t:v.t, player:v.p, type:v.type, data });
        };
        const source = new EventSource(`${base}/rooms/${code}/events.json`);
        const take = message => {
          const { path, data } = JSON.parse(message.data);
          if(path === '/') Object.entries(data || {}).forEach(([k, v]) => add(k, v));
          else add(path.slice(1), data);
          onState({ offline:false, offset });
          onEvents([...all.values()].sort((a, b) => a.t - b.t || (a.seq < b.seq ? -1 : 1)));
        };
        source.addEventListener('put', take);
        source.addEventListener('patch', take);
        source.addEventListener('open', () => onState({ offline:false, offset }));
        source.addEventListener('error', () => onState({ offline:true }));
        return () => source.close();
      }
    };
  }

  window.FUPRoomNet = {
    available: () => !!cfg.db || ['localhost','127.0.0.1'].includes(location.hostname),
    player: () => cfg.db ? kept('fr_player').slice(0, 16) : null,
    open: () => cfg.db ? firebase(cfg.db.replace(/\/$/, '')) : testServer()
  };
})();
