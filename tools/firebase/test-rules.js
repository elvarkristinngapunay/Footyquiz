// Tries to cheat the live database rules. node tools/firebase/test-rules.js <database url>
const base = process.argv[2].replace(/\/$/, '');
const stamp = { '.sv':'timestamp' };
const call = async (method, path, body) => {
  const r = await fetch(`${base}/${path}.json`, { method, body:body === undefined ? undefined : JSON.stringify(body) });
  return { ok:r.ok, body:await r.json() };
};
const code = 'T' + [...Array(4)].map(() => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.random() * 31 | 0]).join('');
const alice = 'alice-secret-0123456789', bob = 'bob-secret-0123456789ab';
const move = (player, secret, key, type = 'join') => call('PATCH', `rooms/${code}`,
  { [`events/${key}`]:{ p:player, t:stamp, type, data:'{"name":"A"}' }, [`proof/${key}`]:secret });
let failed = 0;
async function expect(title, wanted, promise){
  const r = await promise;
  const good = r.ok === wanted;
  if(!good) failed++;
  console.log(good ? 'ok  ' : 'FAIL', title, good ? '' : JSON.stringify(r.body));
  return r;
}
(async () => {
  await expect('a move before the room exists is refused', false, move('alice', alice, 'k0'));
  await expect('a room can be created', true, call('PUT', `rooms/${code}/made`, stamp));
  await expect('a room cannot be taken over', false, call('PUT', `rooms/${code}/made`, stamp));
  await expect('a seat can be claimed', true, call('PUT', `rooms/${code}/seats/alice`, alice));
  await expect('a second seat can be claimed', true, call('PUT', `rooms/${code}/seats/bob`, bob));
  await expect('a claimed seat cannot be re-claimed', false, call('PUT', `rooms/${code}/seats/alice`, bob));
  const first = await expect('a player can move', true, move('alice', alice, 'k1'));
  console.log('    reply carries the server time:', typeof first.body.events?.k1?.t === 'number');
  await expect('nobody can move as someone else', false, move('alice', bob, 'k2'));
  await expect('a move without proof is refused', false, call('PUT', `rooms/${code}/events/k3`, { p:'alice', t:stamp, type:'join', data:'{}' }));
  await expect('an unclaimed seat cannot move', false, move('carol', alice, 'k4'));
  await expect('a move cannot be rewritten', false, move('bob', bob, 'k1'));
  await expect('a made-up time is refused', false, call('PATCH', `rooms/${code}`,
    { 'events/k5':{ p:'alice', t:1, type:'join', data:'{}' }, 'proof/k5':alice }));
  await expect('an unknown kind of move is refused', false, move('alice', alice, 'k6', 'hack'));
  await expect('moves can be read with the code', true, call('GET', `rooms/${code}/events`));
  await expect('secrets cannot be read', false, call('GET', `rooms/${code}/seats`));
  await expect('proofs cannot be read', false, call('GET', `rooms/${code}/proof`));
  await expect('a room cannot be read whole', false, call('GET', `rooms/${code}`));
  await expect('rooms cannot be listed', false, call('GET', 'rooms'));
  await expect('a room cannot be deleted', false, call('DELETE', `rooms/${code}`));
  console.log(failed ? failed + ' FAILED' : 'all rules hold');
  process.exit(failed ? 1 : 0);
})();
