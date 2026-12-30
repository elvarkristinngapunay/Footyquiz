// Test server for this computer only: serves the site and stands in for the online room store.
// node tools/room-server.js [port]
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.argv[2] || 8797);
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const TYPES = new Set(['join','leave','setup','start','bid','call','go','answer','giveup','list']);
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css', '.json':'application/json',
  '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.svg':'image/svg+xml', '.webp':'image/webp', '.mp3':'audio/mpeg' };
const rooms = new Map();
let seq = 0;

const api = {
  create(){
    let code;
    do code = Array.from({ length:5 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join(''); while(rooms.has(code));
    rooms.set(code, []);
    return { code };
  },
  send({ p_code, p_secret, p_type, p_data }){
    const events = rooms.get(p_code);
    if(!events || !TYPES.has(p_type) || typeof p_secret !== 'string' || p_secret.length < 16 || events.length >= 5000 || JSON.stringify(p_data || {}).length > 8000) return null;
    const player = crypto.createHash('sha256').update(p_secret).digest('hex').slice(0, 16);
    const event = { seq:++seq, t:Date.now(), player, type:p_type, data:p_data || {} };
    events.push(event);
    return { seq:event.seq, player };
  },
  read({ p_code, p_after }){
    const events = rooms.get(p_code);
    return events ? { now:Date.now(), events:events.filter(e => e.seq > Number(p_after || 0)) } : null;
  }
};

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://local');
  if(req.method === 'POST' && url.pathname.startsWith('/api/')){
    const name = url.pathname.slice(5);
    let body = '';
    req.on('data', d => { body += d; if(body.length > 20000) req.destroy(); });
    req.on('end', () => {
      let out = null;
      try { if(Object.hasOwn(api, name)) out = api[name](JSON.parse(body || '{}')); } catch(e){}
      res.writeHead(out ? 200 : 400, { 'Content-Type':'application/json', 'Cache-Control':'no-store' });
      res.end(JSON.stringify(out || { error:'refused' }));
    });
    return;
  }
  let file;
  try { file = path.join(ROOT, decodeURIComponent(url.pathname)); } catch(e){ file = ''; }
  if(file.endsWith(path.sep)) file += 'index.html';
  const inside = file.startsWith(ROOT + path.sep) && !path.relative(ROOT, file).split(path.sep).some(p => p.startsWith('.'));
  fs.readFile(inside ? file : '', (err, data) => {
    if(err){ res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type':MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control':'no-store' });
    res.end(data);
  });
}).listen(PORT, '127.0.0.1', () => console.log(`Room test server on http://localhost:${PORT}`));
